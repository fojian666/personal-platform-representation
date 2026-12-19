#!/bin/bash
H="Host: 47.96.38.154"
KEY="${GATE_KEY:?set GATE_KEY to the current access key}"
echo "1 root no cookie:"; curl -s -o /dev/null -w "%{http_code} loc=%{redirect_url}\n" -H "$H" http://127.0.0.1/
echo "2 asset no cookie:"; curl -s -o /dev/null -w "%{http_code} loc=%{redirect_url}\n" -H "$H" http://127.0.0.1/assets/css/main.css
echo "3 login page:"; curl -s -o /dev/null -w "%{http_code} size=%{size_download}\n" -H "$H" http://127.0.0.1/login
echo "4 login wrong:"; curl -s -o /dev/null -w "%{http_code}\n" -H "$H" -H "Content-Type: application/json" -d '{"key":"wrong-key-123"}' http://127.0.0.1/api/login
echo "5 login right:"; rm -f /tmp/cj.txt; curl -s -o /tmp/loginresp.txt -w "%{http_code} body=" -c /tmp/cj.txt -H "$H" -H "Content-Type: application/json" -d "{\"key\":\"$KEY\"}" http://127.0.0.1/api/login; cat /tmp/loginresp.txt; echo; grep index_gate /tmp/cj.txt | awk '{print "cookie stored, expires",$5}'
echo "6 root with cookie:"; curl -s -o /tmp/root.html -w "%{http_code} size=%{size_download}\n" -b /tmp/cj.txt -H "$H" http://127.0.0.1/; grep -o "<title>[^<]*</title>" /tmp/root.html
echo "7 asset with cookie:"; curl -s -o /dev/null -w "%{http_code}\n" -b /tmp/cj.txt -H "$H" http://127.0.0.1/assets/js/main.js
echo "8 logout:"; curl -s -o /dev/null -w "%{http_code} loc=%{redirect_url}\n" -b /tmp/cj.txt -c /tmp/cj2.txt -H "$H" http://127.0.0.1/logout
echo "9 root after logout (old cookie only):"; curl -s -o /dev/null -w "%{http_code}\n" -b /tmp/cj.txt -H "$H" http://127.0.0.1/
echo "10 uppercase key should also work:"; curl -s -o /dev/null -w "%{http_code}\n" -H "$H" -H "Content-Type: application/json" -d "{\"key\":\"$(printf '%s' "$KEY" | tr '[:lower:]' '[:upper:]')\"}" http://127.0.0.1/api/login
echo "11 brute force lock (6 wrong from same IP):"; for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w "%{http_code} " -H "$H" -H "X-Real-IP: 203.0.113.9" -H "Content-Type: application/json" -d '{"key":"nope-nope-nope"}' http://127.0.0.1/api/login; done; echo
echo "12 service logs tail:"; journalctl -u keygate -n 5 --no-pager | tail -5
