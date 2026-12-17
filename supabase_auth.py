"""Server-side Supabase Auth client for Deskora's email/password forms."""

import json
import os
import re
import urllib.error
import urllib.request
from http.client import HTTPException
from uuid import UUID


class AuthError(Exception):
    """Only return these local messages to the browser, never the provider's response."""

    def __init__(self, status=503, code="authUnavailable",
                 message="Sign-in is temporarily unavailable. Please try again."):
        super().__init__(message)
        self.status = status
        self.code = code


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class SupabaseAuth:
    def __init__(self, url, key):
        self.url = url.strip().rstrip("/")
        self.key = key.strip()
        self.client = urllib.request.build_opener(_NoRedirect())

    @classmethod
    def from_env(cls):
        url = os.environ.get("SUPABASE_URL")
        key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
        if url is None and key is None:
            return None  # Existing local demo installations
        return cls(url or "", key or "")

    def post(self, path, payload, token=None):
        if not (re.fullmatch(r"https://[a-z0-9]+\.supabase\.co", self.url)
                and re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", self.key)):
            raise AuthError(503, "authConfig", "Check the Supabase URL and publishable key.")
        headers = {"apikey": self.key, "Content-Type": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        request = urllib.request.Request(
            self.url + "/auth/v1/" + path, json.dumps(payload).encode(), headers
        )
        try:
            with self.client.open(request, timeout=10) as response:
                result = json.loads(response.read() or b"{}")
                if not isinstance(result, dict):
                    raise AuthError()
                return result
        except urllib.error.HTTPError as error:
            with error:
                try:
                    body = json.loads(error.read())
                except ValueError:
                    body = {}
            code = body.get("error_code") if isinstance(body, dict) else None
            if error.code == 429:
                raise AuthError(429, "authRateLimit", "Too many attempts. Try again later.")
            if code == "email_not_confirmed":
                raise AuthError(403, "confirmEmail", "Confirm your email before signing in.")
            if code == "invalid_credentials" or (error.code == 400 and path.startswith("token?")):
                raise AuthError(401, "incorrectCredentials", "Email or password is incorrect.")
            if code in ("weak_password", "email_address_invalid", "validation_failed"):
                raise AuthError(400, "signupError", "Check your email and choose a stronger password.")
            if error.code in (401, 403):
                raise AuthError(503, "authConfig", "Check the Supabase URL and publishable key.")
            raise AuthError()
        except (OSError, ValueError, HTTPException):
            raise AuthError()

    def authenticate(self, email, password, signup=None):
        payload = {"email": email, "password": password}
        if signup is not None:
            payload["data"] = signup
            result = self.post("signup", payload)
            if not result.get("access_token") and result.get("id"):
                # Email confirmation is enabled. A returned user is not a session.
                return None
        else:
            result = self.post("token?grant_type=password", payload)

        try:
            user = result["user"]
            uid = str(UUID(user["id"]))
            address = user["email"]
            token = result["access_token"]
            ttl = min(3600, int(result["expires_in"]))
            if (not isinstance(address, str) or not address.strip()
                    or not isinstance(token, str) or not token or ttl <= 0):
                raise AuthError()
        except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
            raise AuthError()

        # Dashboard-created users may lack metadata. Names are display labels only.
        metadata = user.get("user_metadata") or {}
        def label(field, default):
            value = metadata.get(field) if isinstance(metadata, dict) else None
            return (value.strip()[:120] or default) if isinstance(value, str) else default

        profile = {"id": uid, "email": address, "role": "member",
                   "name": label("name", address.split("@")[0]),
                   "company": label("company", "My workspace")}
        scope = f"supabase:{self.url}:{uid}"
        return profile, scope, token, ttl

    def logout(self, token):
        try:
            self.post("logout?scope=local", {}, token)
        except AuthError:
            # The local cookie and server session must still be cleared offline.
            pass
