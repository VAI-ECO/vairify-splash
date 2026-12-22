# vairify.io — what is in production (captured 17 Dec 2026)

This branch (`live-20261217`) is the current public vairify.io site. It replaces the stale
Sept–Oct content of `main`.

- **Served from:** AWS Blank Slate account 989294427864, Frankfurt `i-058f3ad2afef53e22` (63.190.17.27).
  The files are edited directly on that server under `/srv/recovery/website-finish-20260930/`.
- **How this copy was made:** every file the live site serves and references was downloaded over
  HTTPS on 17 Dec 2026 (pages, scripts, styles, images). The server refuses remote commands, so
  the web root could not be copied directly; a file that no page links to would not be captured.
- **Videos** are not in git because they exceed GitHub's file limit. They are kept in
  `~/VAI/landing-media/vairify.io/`, and their checksums are listed in `MEDIA-SHA256.txt`.
- **Rule:** change the site here first, then deploy. Never edit the server copy alone.

## Web server rule: member join links (22 Dec 2026)
The app hands out `https://vairify.io/join/<code>`. The vairify.io block of `/etc/caddy/Caddyfile` forwards
`/join/*` to `https://app.vairify.io` with the code and query string kept (302). Script and rollback:
`ops/join-redirect-20261222/deploy.sh`.

The same block also forwards `/q/*` (profile QR codes) and `/<V.A.I.>` (three capital letters, five digits) to the app:
`ops/profile-qr-redirect-20261222/deploy.sh`. `/trust/<code>.svg` is not forwarded: no trust badge service exists in the
app or database, so there is nothing to forward to.

The same block forwards `/splash/preregister.html` to `https://app.vairify.io/preregister` (live 22 Dec 2026, 16:57 Bangkok), because the old page's reservation service (Supabase byvduhjffsygsubcwlxz) sent no email and its reservations never reached the live app: `ops/preregister-redirect-20261222/deploy.sh`.
