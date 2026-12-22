#!/bin/sh
# Forward vairify.io/join/<code> to the app, keeping the code and query string.
# Run with sudo on the web host. Refuses if the Caddyfile is not the one reviewed.
set -eu
C=${CADDY:-/etc/caddy/Caddyfile}
BEFORE=${BEFORE:-805f705908811070acc6aa74a251686bd84f60fe8a4ec3918f05f4b9b8709d51}
B=$C.before-join-20261222
[ "$(sha256sum "$C" | cut -d' ' -f1)" = "$BEFORE" ] || { echo "Caddyfile changed since review; refusing"; exit 1; }
[ "$(head -n1 "$C")" = "vairify.io, www.vairify.io {" ] || { echo "unexpected first line; refusing"; exit 1; }
cp -p "$C" "$B"
sed '2a\
 @memberJoin path /join/*\
 redir @memberJoin https://app.vairify.io{uri} 302' "$B" > "$C.new"
diff "$B" "$C.new" || true
caddy validate --config "$C.new" --adapter caddyfile
[ "${TEST:-0}" = 1 ] && exit 0
cat "$C.new" > "$C" && rm "$C.new"
systemctl reload caddy || { cp -p "$B" "$C"; systemctl reload caddy; echo "reload failed; rolled back"; exit 1; }
systemctl is-active caddy
# Rollback: cp -p /etc/caddy/Caddyfile.before-join-20261222 /etc/caddy/Caddyfile && systemctl reload caddy
