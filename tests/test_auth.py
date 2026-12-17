"""Run with python3 -m unittest discover -s tests. No provider credentials needed."""

import base64
import hashlib
from contextlib import ExitStack
from http.client import HTTPConnection
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from uuid import uuid4

import server
from supabase_auth import SupabaseAuth


def response(data):
    return BytesIO(json.dumps(data).encode())


def identity(uid, company="Test"):
    return {"access_token": "test-access", "expires_in": 1800, "refresh_token": "test-refresh",
            "user": {"id": uid, "email": "dev@example.org",
                     "user_metadata": {"company": company, "role": "admin"}}}


class AuthTest(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        temp = stack.enter_context(TemporaryDirectory())
        self.auth = SupabaseAuth("https://example.supabase.co", "sb_publishable_dummy")
        self.provider = stack.enter_context(patch.object(self.auth.client, "open"))
        stack.enter_context(patch.object(server, "AUTH", self.auth))
        stack.enter_context(patch.object(server, "DB", Path(temp) / "test.sqlite3"))
        stack.enter_context(patch.object(server, "SESSIONS", {}))
        stack.enter_context(patch.object(server, "RESET_GRANTS", {}))
        server.init()
        self.http = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        stack.callback(self.http.server_close)
        threading.Thread(target=self.http.serve_forever, args=(0.02,), daemon=True).start()
        stack.callback(self.http.shutdown)
        self.credentials = {"email": "dev@example.org", "password": "test-only-password"}
        self.cookie = ""

    def call(self, path, data=None, status=200, method=None):
        conn = HTTPConnection(*self.http.server_address, timeout=3)
        try:
            headers = {"Content-Type": "application/json", "Cookie": self.cookie}
            method = method or ("POST" if data is not None else "GET")
            conn.request(method, path, json.dumps(data) if data is not None else None, headers)
            result = conn.getresponse()
            raw = result.read()
            self.assertEqual(result.status, status, path)
            cookie = result.getheader("Set-Cookie")
            if cookie:
                self.assertIn("HttpOnly", cookie)
                self.assertIn("SameSite=Lax", cookie)
                self.cookie = cookie.split(";")[0]
            for value in ("test-access", "test-refresh", "sb_publishable_dummy", self.credentials["password"]):
                self.assertNotIn(value.encode(), raw)
                self.assertNotIn(value, self.cookie)
            if result.getheader("Content-Type", "").startswith("application/json"):
                return json.loads(raw)
        finally:
            conn.close()

    def test_dashboard_user_and_logout(self):
        result = identity(str(uuid4()))
        del result["user"]["user_metadata"]
        self.provider.return_value = response(result)
        self.call("/workspace.html", status=302)
        self.call("/api/login", self.credentials)
        req = self.provider.call_args[0][0]
        self.assertEqual(req.full_url, self.auth.url + "/auth/v1/token?grant_type=password")
        self.assertEqual(json.loads(req.data), self.credentials)
        self.assertEqual(req.get_header("Apikey"), self.auth.key)
        self.assertEqual(self.call("/api/me")["user"]["name"], "dev")
        self.call("/workspace.html")
        self.assertEqual(self.call("/api/tickets")["tickets"], [])
        old = self.cookie
        self.provider.return_value = BytesIO()
        self.call("/api/logout", {})
        self.assertEqual(self.provider.call_args[0][0].get_header("Authorization"), "Bearer test-access")
        self.cookie = old
        self.call("/api/tickets", status=401)
        self.assertIsNone(self.call("/api/me")["user"])

    def test_scope_is_independent_of_display_names_and_email(self):
        owner = str(uuid4())
        self.provider.side_effect = [response(identity(uid)) for uid in (owner, str(uuid4()), owner)]
        self.call("/api/login", self.credentials)
        ticket = self.call("/api/tickets", {"name": "Example", "email": "customer@example.com",
                          "subject": "Check", "message": "Example message"}, 201)["ticket"]
        self.call("/api/login", self.credentials)
        self.assertEqual(self.call("/api/tickets")["tickets"], [])
        self.call(f"/api/tickets/{ticket['id']}/replies", {"body": "Hello"}, 404)
        self.call("/api/login", self.credentials)
        self.assertEqual(self.call("/api/tickets")["tickets"][0]["id"], ticket["id"])
        with server.connect() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM users").fetchone()[0], 0)

    def test_tone_check_uses_supabase_identity_with_same_company_name(self):
        self.provider.side_effect = [response(identity(str(uuid4()))) for _ in range(2)]
        self.call("/api/login", self.credentials)
        ticket = self.call("/api/tickets", {"name": "Example", "email": "customer@example.com",
                           "subject": "Check", "message": "Example message"}, 201)["ticket"]
        path = f"/api/tickets/{ticket['id']}/tone-check"
        body = {"body": "Thank you for waiting."}
        result = {"tone": "Professional", "explanation": "Clear", "improved_reply": ""}
        payload = {"candidates": [{"content": {"parts": [{"text": json.dumps(result)}]}}]}
        with patch.object(server, "gemini_config", return_value=("test-only", "test-model")), \
             patch.object(server, "gemini_generate", return_value=payload) as generate:
            self.assertEqual(self.call(path, body), result)
            self.call("/api/login", self.credentials)
            self.call(path, body, 404)
            generate.assert_called_once()

    def test_signup_requires_real_session(self):
        details = dict(self.credentials, name="Test", company="Test")
        uid = str(uuid4())
        self.provider.return_value = response({"id": uid})
        self.assertTrue(self.call("/api/signup", details, 202)["confirmation_required"])
        self.assertFalse(self.cookie)
        self.call("/api/tickets", status=401)
        self.provider.return_value = response(identity(uid))
        self.call("/api/signup", details, 201)
        self.assertEqual(self.call("/api/me")["user"]["role"], "member")
        next(iter(server.SESSIONS.values())).expires = 0
        self.call("/api/tickets", status=401)

    def test_no_local_fallback_on_provider_errors(self):
        with patch.object(server, "AUTH", None):
            server.init()
        for code, reason, expected in [(400, "invalid_credentials", 401),
                                       (400, "email_not_confirmed", 403),
                                       (429, "over_request_rate_limit", 429), (500, "other", 503)]:
            self.provider.side_effect = HTTPError(self.auth.url, code, "", {}, response({"error_code": reason}))
            self.call("/api/login", {"email": server.DEMO_EMAIL, "password": server.DEMO_PASSWORD}, expected)
        self.provider.side_effect = TimeoutError()
        self.call("/api/login", self.credentials, 503)
        self.provider.side_effect = None
        self.provider.return_value = response({"user": {"id": "invalid"}})
        self.call("/api/login", self.credentials, 503)
        self.assertFalse(self.cookie)
        self.auth.key = ""
        self.call("/api/login", self.credentials, 503)

    def test_public_assets_only(self):
        self.call("/")
        self.call("/login.html?mode=signup")
        for path in ["/.env", "/server.py", "/deskora.sqlite3", "/.git/config", "/tests/"]:
            self.call(path, status=404)
            self.call(path, method="HEAD", status=404)

    def test_existing_demo_and_local_accounts(self):
        with patch.object(server, "AUTH", None):
            server.init()
            self.call("/api/login", {"email": server.DEMO_EMAIL, "password": server.DEMO_PASSWORD})
            self.assertEqual(len(self.call("/api/tickets")["tickets"]), 4)
            self.call("/api/logout", {})
            self.call("/api/signup", dict(self.credentials, name="Tester", company="Example"), 201)
            self.call("/api/logout", {})
            self.call("/api/login", self.credentials)
            self.assertEqual(self.call("/api/me")["user"]["company"], "Example")
            self.provider.assert_not_called()

    def start_recovery(self):
        self.provider.return_value = response({})
        result = self.call('/api/forgot-password', {'email': self.credentials['email']}, 202)
        self.assertEqual(result, {'ok': True})
        req = self.provider.call_args[0][0]
        self.assertEqual(req.full_url, self.auth.url + '/auth/v1/recover?redirect_to=http%3A%2F%2Flocalhost%3A8000%2Freset-password.html')
        verifier = self.cookie.split('=', 1)[1]
        digest = hashlib.sha256(verifier.encode()).digest()
        self.assertEqual(json.loads(req.data), {
            'email': self.credentials['email'], 'code_challenge_method': 's256',
            'code_challenge': base64.urlsafe_b64encode(digest).decode().rstrip('=')})
        return verifier

    def exchange(self, uid):
        verifier = self.start_recovery()
        self.provider.return_value = response(identity(uid))
        self.call('/api/verify-recovery', {'code': 'valid-code'})
        req = self.provider.call_args[0][0]
        self.assertTrue(req.full_url.endswith('/auth/v1/token?grant_type=pkce'))
        self.assertEqual(json.loads(req.data), {'auth_code': 'valid-code', 'code_verifier': verifier})
        self.assertNotEqual(verifier, self.cookie.split('=', 1)[1])

    def test_reset_is_single_use_and_revokes_matching_sessions(self):
        uid = str(uuid4())
        self.provider.return_value = response(identity(uid))
        self.call('/api/login', self.credentials)
        owner_cookie = self.cookie
        self.cookie = ''
        self.provider.return_value = response(identity(str(uuid4())))
        self.call('/api/login', self.credentials)
        other_cookie = self.cookie
        self.cookie = ''
        self.exchange(uid)
        grant = self.cookie
        self.call('/api/tickets', status=401)
        self.provider.side_effect = [response({'id': uid}), BytesIO()]
        self.call('/api/reset-password', {'password': 'new-password'})
        update, logout = [r[0][0] for r in self.provider.call_args_list[-2:]]
        self.assertEqual(update.full_url, self.auth.url+'/auth/v1/user')
        self.assertEqual(update.get_method(), 'PUT')
        self.assertEqual(update.get_header('Authorization'), 'Bearer test-access')
        self.assertEqual(json.loads(update.data), {'password': 'new-password'})
        self.assertTrue(logout.full_url.endswith('/logout?scope=global'))
        self.cookie = grant
        self.call('/api/reset-password', {'password': 'new-password'}, 400)
        self.cookie = owner_cookie
        self.call('/api/tickets', status=401)
        self.cookie = other_cookie
        self.call('/api/tickets')

    def test_invalid_expired_or_wrong_browser(self):
        self.call('/api/verify-recovery', {'code': 'not-verified'}, 400)
        self.call('/api/reset-password', {'password': 'bad-request'}, 400)
        self.provider.assert_not_called()
        self.start_recovery()
        self.provider.side_effect = HTTPError(self.auth.url, 400, '', {}, response({'error_code': 'bad_code_verifier'}))
        err = self.call('/api/verify-recovery', {'code': 'wrong-code'}, 400)
        self.assertEqual(err['code'], 'invalidLink')
        self.provider.side_effect = None
        self.exchange(str(uuid4()))
        next(iter(server.RESET_GRANTS.values())).expires = 0
        self.call('/api/reset-password', {'password': 'new-password'}, 400)

    def test_password_policy_retry(self):
        uid = str(uuid4())
        self.exchange(uid)
        self.call('/api/reset-password', {'password': 'short'}, 400)
        self.provider.side_effect = [
            HTTPError(self.auth.url, 422, '', {}, response({'error_code': 'same_password'})),
            response({'id': uid}), BytesIO()]
        result = self.call('/api/reset-password', {'password': 'same-password'}, 400)
        self.assertEqual(result['code'], 'changePassword')
        self.call('/api/reset-password', {'password': 'new-password'})

    def test_unknown_address_and_offline_demo(self):
        self.provider.side_effect = HTTPError(self.auth.url, 404, '', {}, response({'error_code': 'user_not_found'}))
        self.assertEqual(self.call('/api/forgot-password', {'email': 'none@example.org'}, 202), {'ok': True})
        self.call('/api/forgot-password', {'email': 'invalid'}, 400)
        self.provider.side_effect = HTTPError(self.auth.url, 429, '', {}, response({}))
        self.call('/api/forgot-password', {'email': 'dev@example.org'}, 429)
        with patch.object(server, 'AUTH', None):
            self.call('/api/forgot-password', {'email': 'dev@example.org'}, 404)
