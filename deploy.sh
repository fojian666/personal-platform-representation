#!/usr/bin/env bash
# One-command deploy for the Research Archive.
#
#   1. rebuild the runtime translation table (when lxml is available)
#   2. rsync site/            -> /var/www/personal
#   3. rsync login page, keygate, systemd unit and nginx vhost
#   4. fix ownership / sandbox the keygate service, reload nginx and keygate
#   5. compare sha256 of every deployed file against the local tree
#   6. smoke-test the public entry points
#
# Requires: ssh key at $DEPLOY_KEY (default ~/.ssh/id_ed25519_personal) and rsync.
# Env: DEPLOY_HOST (default root@47.96.38.154), DEPLOY_KEY, SKIP_I18N=1
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOST="${DEPLOY_HOST:-root@47.96.38.154}"
KEY="${DEPLOY_KEY:-$HOME/.ssh/id_ed25519_personal}"
RSH="ssh -i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10"
PUBLIC_HOST="${HOST#*@}"

[ -f "$KEY" ] || { echo "missing ssh key: $KEY" >&2; exit 1; }
ssh_remote() { ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 "$HOST" "$@"; }

echo "==> 1/6 rebuild translation table + font subset"
if [ "${SKIP_I18N:-0}" != "1" ] && python3 -c 'import lxml' >/dev/null 2>&1; then
  python3 "$ROOT/tools/build_i18n.py"
else
  echo "    skipped (lxml unavailable or SKIP_I18N=1)"
fi
python3 "$ROOT/tools/build_fonts.py" || echo "    font subset skipped (keeping existing woff2)"

echo "==> 2/6 upload static site"
rsync -az --delete --exclude '._*' --exclude '.DS_Store' -e "$RSH" "$ROOT/site/" "$HOST:/var/www/personal/"
if [ -d "$ROOT/papers" ]; then
  echo "    syncing hosted PDFs -> /var/www/personal-papers/"
  ssh_remote 'mkdir -p /var/www/personal-papers'
  rsync -az --delete --exclude '._*' --exclude '.DS_Store' -e "$RSH" "$ROOT/papers/" "$HOST:/var/www/personal-papers/"
fi
if [ -d "$ROOT/videos" ]; then
  echo "    syncing hosted videos -> /var/www/personal-videos/"
  ssh_remote 'mkdir -p /var/www/personal-videos'
  rsync -az --delete --exclude '._*' --exclude '.DS_Store' -e "$RSH" "$ROOT/videos/" "$HOST:/var/www/personal-videos/"
fi

echo "==> 3/6 upload login page, keygate and vhost"
rsync -az -e "$RSH" "$ROOT/server/login.html" "$HOST:/var/www/personal-gate/login.html"
rsync -az -e "$RSH" "$ROOT/server/keygate.py" "$ROOT/server/set_gate_key.py" "$HOST:/opt/keygate/"
rsync -az -e "$RSH" "$ROOT/server/keygate.service" "$HOST:/etc/systemd/system/keygate.service"
rsync -az -e "$RSH" "$ROOT/tools/nginx-personal.conf" "$HOST:/etc/nginx/sites-available/personal"

echo "==> 4/6 permissions, nginx and keygate"
ssh_remote 'bash -s' <<'REMOTE'
set -euo pipefail

# keygate runs as its own unprivileged system user
id -u keygate >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin keygate

chown -R www-data:www-data /var/www/personal
if [ -d /var/www/personal-papers ]; then
  chown -R www-data:www-data /var/www/personal-papers
  chmod 755 /var/www/personal-papers
  find /var/www/personal-papers -type f -exec chmod 644 {} +
  find /var/www/personal-papers -name '._*' -delete 2>/dev/null || true
fi
if [ -d /var/www/personal-videos ]; then
  chown -R www-data:www-data /var/www/personal-videos
  chmod 755 /var/www/personal-videos
  find /var/www/personal-videos -type f -exec chmod 644 {} +
  find /var/www/personal-videos -name '._*' -delete 2>/dev/null || true
fi
find /var/www/personal /var/www/personal-gate -name '._*' -delete 2>/dev/null || true
chown root:root /var/www/personal-gate/login.html
chmod 644 /var/www/personal-gate/login.html

chown root:root /opt/keygate/keygate.py /opt/keygate/set_gate_key.py
chmod 755 /opt/keygate/keygate.py /opt/keygate/set_gate_key.py
chown root:root /etc/systemd/system/keygate.service
chown root:root /etc/nginx/sites-available/personal
chmod 644 /etc/systemd/system/keygate.service /etc/nginx/sites-available/personal
chown root:keygate /etc/keygate
chmod 750 /etc/keygate
for f in /etc/keygate/key.json /etc/keygate/secret; do
  if [ -f "$f" ]; then chown root:keygate "$f"; chmod 640 "$f"; fi
done

nginx -t
systemctl reload nginx
systemctl daemon-reload
systemctl restart keygate
sleep 0.6
systemctl is-active --quiet keygate
curl -sf --max-time 3 http://127.0.0.1:9099/healthz >/dev/null
REMOTE

echo "==> 5/6 verify remote hashes"
REMOTE_FILES="/var/www/personal/index.html /var/www/personal/assets/js/main.js /var/www/personal/assets/css/main.css /var/www/personal-gate/login.html /opt/keygate/keygate.py /etc/nginx/sites-available/personal"
LOCAL_FILES="$ROOT/site/index.html $ROOT/site/assets/js/main.js $ROOT/site/assets/css/main.css $ROOT/server/login.html $ROOT/server/keygate.py $ROOT/tools/nginx-personal.conf"
if command -v shasum >/dev/null 2>&1; then SHA="shasum -a 256"; else SHA="sha256sum"; fi
remote_hashes="$(ssh_remote "sha256sum $REMOTE_FILES" | awk '{print $1}')"
local_hashes="$($SHA $LOCAL_FILES | awk '{print $1}')"
if [ "$remote_hashes" != "$local_hashes" ]; then
  echo "    hash mismatch:" >&2
  paste <(echo "$local_hashes") <(echo "$remote_hashes") >&2
  exit 1
fi
echo "    all 6 deployed files match local sha256"

echo "==> 6/6 smoke test"
code_root=$(curl -s -o /dev/null -w '%{http_code}' "http://$PUBLIC_HOST/")
code_login=$(curl -s -o /dev/null -w '%{http_code}' "http://$PUBLIC_HOST/login")
code_dot=$(curl -s -o /dev/null -w '%{http_code}' "http://$PUBLIC_HOST/._index.html")
code_pdf=$(curl -s -o /dev/null -w '%{http_code}' "http://$PUBLIC_HOST/papers/p1-parcelbridge-ca.pdf")
echo "    /=$code_root  /login=$code_login  /._index.html=$code_dot  /papers/p1=$code_pdf"
if [ "$code_root" != "302" ] || [ "$code_login" != "200" ] || [ "$code_dot" != "404" ] || [ "$code_pdf" != "302" ]; then
  echo "smoke test failed" >&2
  exit 1
fi
echo "deploy OK"
