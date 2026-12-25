#!/usr/bin/env bash
# tools/verify_all.sh — sequential local regression gate.
# Runs the five UI regression suites against a throwaway local preview server
# (site/* plus symlinked papers/ and videos/) and returns non-zero if any fails.
# The JS suites print PASS/FAIL + SUMMARY lines but do not set failing exit
# codes themselves, so their output is inspected explicitly here.
set -u -o pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLS="$ROOT/tools"
PORT=8412
BASE="http://127.0.0.1:${PORT}"
SUMMARY_TESTS=(lang_instant lang_anim_test scroll_lang_test audit2)

for bin in node python3 curl; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "verify_all: missing required command: $bin" >&2
    exit 2
  fi
done

# Refuse to run if something is already listening on 8412: the suites hardcode
# this origin, and reusing a stale server could validate old files unnoticed.
python3 - "$PORT" <<'PY'
import socket, sys
s = socket.socket()
s.settimeout(0.3)
busy = s.connect_ex(("127.0.0.1", int(sys.argv[1]))) == 0
s.close()
sys.exit(1 if busy else 0)
PY
if [ $? -ne 0 ]; then
  echo "verify_all: 127.0.0.1:${PORT} is already in use; stop that server and re-run." >&2
  exit 2
fi

LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/verify_all.XXXXXX")"
PREVIEW="$(mktemp -d "${TMPDIR:-/tmp}/verify_preview.XXXXXX")"
SRV_PID=""
cleanup() {
  if [ -n "$SRV_PID" ]; then
    kill "$SRV_PID" 2>/dev/null || true
    wait "$SRV_PID" 2>/dev/null || true
  fi
  rm -rf "$PREVIEW" "$LOG_DIR"
}
trap cleanup EXIT

# Throwaway preview root: static site files plus hosted media directories.
for entry in "$ROOT/site"/*; do
  [ -e "$entry" ] || continue
  ln -s "$entry" "$PREVIEW/$(basename "$entry")"
done
ln -s "$ROOT/papers" "$PREVIEW/papers"
ln -s "$ROOT/videos" "$PREVIEW/videos"

(cd "$PREVIEW" && exec python3 -m http.server "$PORT" --bind 127.0.0.1) >"$LOG_DIR/http.log" 2>&1 &
SRV_PID=$!
READY=0
for _ in $(seq 1 50); do
  if curl -fsS -o /dev/null "$BASE/index.html" 2>/dev/null; then READY=1; break; fi
  if ! kill -0 "$SRV_PID" 2>/dev/null; then break; fi
  sleep 0.2
done
if [ "$READY" -ne 1 ]; then
  echo "verify_all: preview server failed to start on ${BASE}" >&2
  cat "$LOG_DIR/http.log" >&2 || true
  exit 2
fi

FAILED=0

# Run suites from tools/ so screenshot artifacts land in the gitignored tools/shots/.
mkdir -p "$TOOLS/shots"

run_summary_test() {
  local name="$1"
  local log="$LOG_DIR/$name.log"
  local rc ok
  echo
  echo "===== ${name}.js ====="
  (cd "$TOOLS" && node "$name.js") 2>&1 | tee "$log"
  rc=${PIPESTATUS[0]}
  ok=1
  if [ "$rc" -ne 0 ]; then
    echo "!! ${name}.js exited with code ${rc}" >&2
    ok=0
  fi
  if grep -q '^FAIL ' "$log"; then
    echo "!! ${name}.js reported FAIL:" >&2
    grep '^FAIL ' "$log" >&2
    ok=0
  fi
  if ! grep -qE '^SUMMARY pass=[1-9][0-9]* fail=0$' "$log"; then
    echo "!! ${name}.js did not finish with a clean SUMMARY" >&2
    ok=0
  fi
  if [ "$ok" -eq 1 ]; then
    echo "-- ${name}.js: OK"
  else
    FAILED=1
  fi
}

for t in "${SUMMARY_TESTS[@]}"; do
  run_summary_test "$t"
done

echo
echo "===== sweep.js ====="
(cd "$TOOLS" && node sweep.js) 2>&1 | tee "$LOG_DIR/sweep.log"
SWEEP_RC=${PIPESTATUS[0]}
SWEEP_OK=1
if [ "$SWEEP_RC" -ne 0 ]; then
  echo "!! sweep.js exited with code ${SWEEP_RC}" >&2
  SWEEP_OK=0
fi
if [ "$SWEEP_OK" -eq 1 ]; then
  python3 - "$LOG_DIR/sweep.log" <<'PY'
import json, re, sys

lines = open(sys.argv[1], encoding="utf-8", errors="replace").read().splitlines()
rows = [l for l in lines if re.match(r"^\d+x\d+ ", l)]
if len(rows) != 8:
    print(f"!! sweep.js: expected 8 viewport rows, got {len(rows)}", file=sys.stderr)
    sys.exit(1)
for line in rows:
    m = re.match(r"^(\d+)x(\d+) (\{.*\}) errs=(\d+)$", line.strip())
    if not m:
        print(f"!! sweep.js: unparseable row: {line[:140]}", file=sys.stderr)
        sys.exit(1)
    data = json.loads(m.group(3))
    errs = int(m.group(4))
    checks = {
        "errs": errs == 0,
        "sw<=iw": data.get("sw", 1) <= data.get("iw", 0),
        "brokenImgs": data.get("brokenImgs") == 0,
        "h1": data.get("h1") == 1,
        "imgsMissingAlt": data.get("imgsMissingAlt") == 0,
        "loader": data.get("loader") == "none",
    }
    bad = [k for k, v in checks.items() if not v]
    if bad:
        print(f"!! sweep.js: {m.group(1)}x{m.group(2)} failed {', '.join(bad)}: {line[:160]}", file=sys.stderr)
        sys.exit(1)
print(f"-- sweep.js: OK ({len(rows)} viewports, 0 errors / 0 overflow / 0 broken images)")
PY
  if [ $? -ne 0 ]; then SWEEP_OK=0; fi
fi
if [ "$SWEEP_OK" -ne 1 ]; then FAILED=1; fi

echo
if [ "$FAILED" -eq 0 ]; then
  echo "VERIFY_ALL OK — 5/5 suites passed"
  exit 0
fi
echo "VERIFY_ALL FAILED — see messages above" >&2
exit 1
