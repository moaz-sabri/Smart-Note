#!/usr/bin/env bash
# Smoke test of the running site on an empty database: it answers, serves the app and keeps sync closed.
# Usage: tests/e2e.sh http://127.0.0.1:8099   (run by scripts/check.sh)
B="${1:-http://127.0.0.1:8005}"
pass=0; fail=0
ok(){ if [ "$2" = "$3" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $1 (got $2, want $3)"; fi; }
code(){ curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }

# Static files are served by the web server, not by index.php: here they must exist, the deploy asks the live site.
for file in sw.js manifest.webmanifest assets/app.css assets/app.js; do
    ok "public/$file" "$([ -s "public/$file" ] && echo built || echo missing)" built
done
for path in / /api/health /api/auth/me; do
    ok "GET $path" "$(code "$B$path")" 200
done
ok "home loads the app bundle" "$(curl -s "$B/" | grep -c 'assets/app\.js' | sed 's/^[1-9].*/yes/')" yes
ok "database ok" "$(curl -s "$B/api/health" | grep -o '"database":"ok"')" '"database":"ok"'
ok "unknown page" "$(code "$B/nope")" 404
ok "sync needs sign-in" "$(code -H 'Content-Type: application/json' -d '{}' "$B/api/sync")" 401
echo "passed=$pass failed=$fail"; [ "$fail" = 0 ]
