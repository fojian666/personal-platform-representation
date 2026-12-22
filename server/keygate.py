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
COOKIE_SECURE = os.environ.get("KEYGATE_SECURE", "").strip().lower() in ("1", "true", "yes")
COOKIE_NAME = "index_gate"
COOKIE_TTL = 30 * 24 * 3600
MAX_BODY = 1024
MAX_FAILS = 5
LOCK_SECONDS = 60
MAX_FAIL_ENTRIES = 10000

_lock = threading.Lock()
_fails = {}  # ip -> [count, lock_until, last_seen]

_cache_lock = threading.Lock()
_key_cache = {"mtime_ns": None, "data": None}
_secret_cache = {"mtime_ns": None, "data": None}


def load_key():
    st = os.stat(KEY_FILE)
    with _cache_lock:
        if _key_cache["mtime_ns"] == st.st_mtime_ns and _key_cache["data"] is not None:
            return _key_cache["data"]
    with open(KEY_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    with _cache_lock:
        _key_cache["mtime_ns"] = st.st_mtime_ns
        _key_cache["data"] = data
    return data


def key_fingerprint() -> str:
    return str(load_key().get("hash", ""))[:16]


def verify_key(candidate: str) -> bool:
    rec = load_key()
    iters = int(rec.get("iters", 200000))
    salt = bytes.fromhex(rec["salt"])
    dk = hashlib.pbkdf2_hmac("sha256", candidate.strip().lower().encode("utf-8"), salt, iters)
    return hmac.compare_digest(dk.hex(), rec["hash"])


def load_secret() -> bytes:
    try:
        st = os.stat(SECRET_FILE)
        with _cache_lock:
            if _secret_cache["mtime_ns"] == st.st_mtime_ns and _secret_cache["data"]:
                return _secret_cache["data"]
        with open(SECRET_FILE, "rb") as f:
            data = f.read().strip()
            if data:
                with _cache_lock:
                    _secret_cache["mtime_ns"] = st.st_mtime_ns
                    _secret_cache["data"] = data
                return data
    except FileNotFoundError:
        pass
    os.makedirs(os.path.dirname(SECRET_FILE), exist_ok=True)
    data = os.urandom(32).hex().encode("ascii")
    fd = os.open(SECRET_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(data)
    st = os.stat(SECRET_FILE)
    with _cache_lock:
        _secret_cache["mtime_ns"] = st.st_mtime_ns
        _secret_cache["data"] = data
    return data


def _sign_exp(exp_s: str) -> str:
    msg = f"{exp_s}:{key_fingerprint()}".encode("ascii")
    return hmac.new(load_secret(), msg, hashlib.sha256).hexdigest()


def make_token() -> str:
    exp_s = str(int(time.time()) + COOKIE_TTL)
    return f"{exp_s}.{_sign_exp(exp_s)}"


def valid_token(token: str) -> bool:
    if not token or len(token) > 128:
        return False
    try:
        exp_s, sig = token.split(".", 1)
        exp = int(exp_s)
    except Exception:
        return False
    if exp < int(time.time()):
        return False
    try:
        want = _sign_exp(exp_s)
    except Exception:
        return False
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


def _cookie_flags(handler) -> str:
    proto = (handler.headers.get("X-Forwarded-Proto") or "").strip().lower()
    secure = "; Secure" if (COOKIE_SECURE or proto == "https") else ""
    return f"Path=/; HttpOnly; SameSite=Lax{secure}"


def _prune_fails(now: float):
    if len(_fails) < MAX_FAIL_ENTRIES:
        return
    expired = [k for k, v in _fails.items() if (v[1] and v[1] <= now) or (now - v[2] > LOCK_SECONDS * 2)]
    for k in expired:
        _fails.pop(k, None)
    if len(_fails) >= MAX_FAIL_ENTRIES:
        oldest = sorted(_fails.items(), key=lambda kv: kv[1][2])[: len(_fails) - MAX_FAIL_ENTRIES + 1]
        for k, _ in oldest:
            _fails.pop(k, None)


def rate_check(ip: str):
    now = time.time()
    with _lock:
        ent = _fails.get(ip)
        if not ent:
            return 0
        if ent[1] > now:
            return int(ent[1] - now) + 1
        return 0


def rate_fail(ip: str):
    now = time.time()
    with _lock:
        _prune_fails(now)
        ent = _fails.get(ip)
        if not ent or (ent[1] <= now and ent[0] >= MAX_FAILS):
            ent = [1, 0, now]
        else:
            ent = [ent[0] + 1, 0, now]
        if ent[0] >= MAX_FAILS:
            ent = [ent[0], now + LOCK_SECONDS, now]
        _fails[ip] = ent
    return now + LOCK_SECONDS if ent[0] >= MAX_FAILS else 0


def rate_ok(ip: str):
    with _lock:
        _fails.pop(ip, None)


class Handler(BaseHTTPRequestHandler):
    server_version = "IndexGate/1.0"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    timeout = 10.0

    def setup(self):
        super().setup()
        self.request.settimeout(self.timeout)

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
            fetch_site = (self.headers.get("Sec-Fetch-Site") or "").strip().lower()
            if fetch_site == "cross-site":
                return self._send(403, "forbidden", "text/plain; charset=utf-8")
            clear = f"{COOKIE_NAME}=; Max-Age=0; {_cookie_flags(self)}"
            return self._send(302, b"", "text/plain; charset=utf-8", [("Set-Cookie", clear), ("Location", "/login")])
        return self._send(404, "not found", "text/plain; charset=utf-8")

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/login":
            return self._send(404, '{"ok":false}')
        fetch_site = (self.headers.get("Sec-Fetch-Site") or "").strip().lower()
        if fetch_site == "cross-site":
            return self._send(403, '{"ok":false,"error":"forbidden"}')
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
            if not isinstance(payload, dict) or not isinstance(payload.get("key"), str):
                return self._send(400, '{"ok":false,"error":"bad_request"}')
            key = payload["key"].strip()
        except Exception:
            return self._send(400, '{"ok":false,"error":"bad_request"}')
        if not key or len(key) > 256:
            return self._send(401, '{"ok":false,"error":"invalid"}')
        try:
            ok = verify_key(key)
        except Exception as exc:
            self.log_message("key file error: %s", exc)
            return self._send(500, '{"ok":false,"error":"server"}')
        if ok:
            rate_ok(ip)
            cookie = f"{COOKIE_NAME}={make_token()}; Max-Age={COOKIE_TTL}; {_cookie_flags(self)}"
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
