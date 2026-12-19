#!/usr/bin/env python3
"""Set or rotate the access key. Usage: python3 set_gate_key.py 'new-key'"""
import grp
import hashlib
import json
import os
import secrets
import sys

if len(sys.argv) != 2 or not sys.argv[1].strip():
    print("usage: set_gate_key.py <key>")
    sys.exit(2)
key = sys.argv[1].strip().lower()
iters = 200000
salt = secrets.token_bytes(16)
dk = hashlib.pbkdf2_hmac("sha256", key.encode("utf-8"), salt, iters)
os.makedirs("/etc/keygate", exist_ok=True)
path = "/etc/keygate/key.json"
with open(path, "w", encoding="utf-8") as f:
    json.dump({"salt": salt.hex(), "hash": dk.hex(), "iters": iters, "updated": __import__("time").strftime("%Y-%m-%d %H:%M:%S")}, f)
os.chmod(path, 0o640)
# keygate runs as its own system user: the key file must stay unreadable to others
# but readable by that group.
try:
    os.chown(path, 0, grp.getgrnam("keygate").gr_gid)
except (KeyError, PermissionError, OSError):
    os.chmod(path, 0o600)
print("access key updated at", path)
