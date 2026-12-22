#!/bin/sh
# Forward the vairify.io reservation page to the app's own form (the old form's service sends no email and
# its reservations never reach the live app). Run with sudo on the web host.
set -eu
C=${CADDY:-/etc/caddy/Caddyfile}
B=$C.before-preregister-20261222
N=$C.preregister-20261222
[ "$(head -n1 "$C")" = "vairify.io, www.vairify.io {" ] || { echo "unexpected first line; refusing"; exit 1; }
grep -q '@memberProfile' "$C" || { echo "unexpected Caddyfile; refusing"; exit 1; }
grep -q '@reserveForm' "$C" && { echo "already installed"; exit 0; }
cp -p "$C" "$B"
sed '2a\
 @reserveForm path /splash/preregister.html /splash/preregister\
 redir @reserveForm https://app.vairify.io/preregister?{query} 302' "$B" > "$N"
diff "$B" "$N" || true
caddy validate --config "$N" --adapter caddyfile
[ "${TEST:-0}" = 1 ] && exit 0
cp "$N" "$C"
systemctl reload caddy || { cp -p "$B" "$C"; systemctl reload caddy; echo "reload failed; rolled back"; exit 1; }
systemctl is-active caddy
# Rollback: cp -p /etc/caddy/Caddyfile.before-preregister-20261222 /etc/caddy/Caddyfile && systemctl reload caddy
