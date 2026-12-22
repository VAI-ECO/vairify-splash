#!/bin/sh
# Forward vairify.io/<V.A.I.> and vairify.io/q/<token> to the app. Run with sudo on the web host.
# Refuses unless the Caddyfile is exactly the one left by ops/join-redirect-20261222.
set -eu
C=${CADDY:-/etc/caddy/Caddyfile}
J=$C.before-join-20261222
B=$C.before-profile-qr-20261222
N=$C.profile-qr-20261222
sed '2a\
 @memberJoin path /join/*\
 redir @memberJoin https://app.vairify.io{uri} 302' "$J" | cmp - "$C" || { echo "Caddyfile changed since review; refusing"; exit 1; }
cp -p "$C" "$B"
sed '4a\
 @memberQr path /q/*\
 redir @memberQr https://app.vairify.io{uri} 302\
 @memberProfile path_regexp ^/[A-Z]{3}[0-9]{5}/?$\
 redir @memberProfile https://app.vairify.io{uri} 302' "$B" > "$N"
diff "$B" "$N" || true
caddy validate --config "$N" --adapter caddyfile
[ "${TEST:-0}" = 1 ] && exit 0
cp "$N" "$C"
systemctl reload caddy || { cp -p "$B" "$C"; systemctl reload caddy; echo "reload failed; rolled back"; exit 1; }
systemctl is-active caddy
# Rollback: cp -p /etc/caddy/Caddyfile.before-profile-qr-20261222 /etc/caddy/Caddyfile && systemctl reload caddy
