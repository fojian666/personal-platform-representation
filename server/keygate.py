#!/usr/bin/env python3
"""Index key gate: single-passphrase access, no accounts.

Endpoints (called by nginx on 127.0.0.1:9099):
  GET  /verify  -> 200 if the HMAC cookie is valid, else 401
  POST /login   -> JSON {"key": "..."} ; sets HttpOnly cookie on success, 401 otherwise
  GET  /logout  -> clears cookie and redirects to /login
  GET  /healthz -> 200 ok
"""
import hashlib
import hmac
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HOST = os.environ.get("KEYGATE_HOST", "127.0.0.1")
PORT = int(os.environ.get("KEYGATE_PORT", "9099"))
KEY_FILE = os.environ.get("KEYGATE_KEY", "/etc/keygate/key.json")
SECRET_FILE = os.environ.get("KEYGATE_SECRET", "/etc/keygate/secret")
COOKIE_NAME = "index_gate"
COOKIE_TTL = 30 * 24 * 3600
MAX_BODY = 1024
MAX_FAILS = 5
LOCK_SECONDS = 60

_lock = threading.Lock()
_fails = {}  # ip -> [count, lock_until]


def load_key():
    with open(KEY_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def verify_key(candidate: str) -> bool:
    rec = load_key()
    iters = int(rec.get("iters", 200000))
    salt = bytes.fromhex(rec["salt"])
    dk = hashlib.pbkdf2_hmac("sha256", candidate.strip().lower().encode("utf-8"), salt, iters)
    return hmac.compare_digest(dk.hex(), rec["hash"])


def load_secret() -> bytes:
    try:
        with open(SECRET_FILE, "rb") as f:
            data = f.read().strip()
            if data:
                return data
    except FileNotFoundError:
        pass
    os.makedirs(os.path.dirname(SECRET_FILE), exist_ok=True)
    data = os.urandom(32).hex().encode("ascii")
    with open(SECRET_FILE, "wb") as f:
        f.write(data)
    os.chmod(SECRET_FILE, 0o600)
    return data


def make_token() -> str:
    exp = int(time.time()) + COOKIE_TTL
    sig = hmac.new(load_secret(), str(exp).encode("ascii"), hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def valid_token(token: str) -> bool:
    try:
        exp_s, sig = token.split(".", 1)
        exp = int(exp_s)
    except Exception:
        return False
    if exp < int(time.time()):
        return False
    want = hmac.new(load_secret(), exp_s.encode("ascii"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, want)


def read_cookie(header: str, name: str) -> str:
    if not header:
        return ""
    for part in header.split(";"):
        k, _, v = part.strip().partition("=")
        if k == name:
            return v.strip()
    return ""


def client_ip(handler) -> str:
    return (handler.headers.get("X-Real-IP") or handler.client_address[0] or "").strip()


def rate_check(ip: str):
    now = time.time()
    ent = _fails.get(ip)
    if not ent:
        return 0
    if ent[1] > now:
        return int(ent[1] - now) + 1
    return 0


def rate_fail(ip: str):
    now = time.time()
    with _lock:
        ent = _fails.get(ip)
        if not ent or ent[1] <= now and ent[0] >= MAX_FAILS:
            ent = [1, 0]
        else:
            ent = [ent[0] + 1, 0]
        if ent[0] >= MAX_FAILS:
            ent = [ent[0], now + LOCK_SECONDS]
        _fails[ip] = ent
    return now + LOCK_SECONDS if ent[0] >= MAX_FAILS else 0


def rate_ok(ip: str):
    with _lock:
        _fails.pop(ip, None)


class Handler(BaseHTTPRequestHandler):
    server_version = "IndexGate/1.0"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), fmt % args))

    def _send(self, code, body=b"", ctype="application/json; charset=utf-8", extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or []):
            self.send_header(k, v)
        self.end_headers()
        if body and self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/healthz":
            return self._send(200, "ok", "text/plain; charset=utf-8")
        if path == "/verify":
            token = read_cookie(self.headers.get("Cookie", ""), COOKIE_NAME)
            if token and valid_token(token):
                return self._send(200, "ok", "text/plain; charset=utf-8")
            return self._send(401, "unauthorized", "text/plain; charset=utf-8")
        if path == "/logout":
            clear = f"{COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax"
            return self._send(302, b"", "text/plain; charset=utf-8", [("Set-Cookie", clear), ("Location", "/login")])
        return self._send(404, "not found", "text/plain; charset=utf-8")

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/login":
            return self._send(404, '{"ok":false}')
        ip = client_ip(self)
        wait = rate_check(ip)
        if wait:
            return self._send(429, json.dumps({"ok": False, "error": "rate_limited", "retry": wait}),
                              extra=[("Retry-After", str(wait))])
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            return self._send(400, '{"ok":false,"error":"bad_request"}')
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
            key = str(payload.get("key", "")).strip()
        except Exception:
            return self._send(400, '{"ok":false,"error":"bad_request"}')
        if not key:
            return self._send(401, '{"ok":false,"error":"invalid"}')
        try:
            ok = verify_key(key)
        except Exception as exc:
            self.log_message("key file error: %s", exc)
            return self._send(500, '{"ok":false,"error":"server"}')
        if ok:
            rate_ok(ip)
            cookie = f"{COOKIE_NAME}={make_token()}; Max-Age={COOKIE_TTL}; Path=/; HttpOnly; SameSite=Lax"
            return self._send(200, '{"ok":true}', extra=[("Set-Cookie", cookie)])
        time.sleep(0.45)
        locked = rate_fail(ip)
        if locked:
            return self._send(429, json.dumps({"ok": False, "error": "rate_limited", "retry": LOCK_SECONDS}),
                              extra=[("Retry-After", str(LOCK_SECONDS))])
        return self._send(401, '{"ok":false,"error":"invalid"}')


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    load_secret()
    httpd = Server((HOST, PORT), Handler)
    sys.stderr.write(f"keygate listening on {HOST}:{PORT}\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
