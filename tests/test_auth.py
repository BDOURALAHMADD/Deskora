"""Run with python3 -m unittest discover -s tests. No provider credentials needed."""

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
