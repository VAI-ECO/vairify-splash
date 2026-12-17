"""Reopen VAIRIFY Community Preview preregistration with the Dec 16 countdown.

Run on the web host as root. Website hosts only (vairify.io, www.vairify.io);
app.vairify.io stays on the Coming Soon hold. Guarded: every file is matched by
its November hash before change, and every result must match the tested hash.
Set TEST=1 with ROOT/CADDY env vars to rehearse on copies (skips caddy).
"""
import base64, datetime, hashlib, os, re, shutil, subprocess, sys, urllib.request
from pathlib import Path

TEST = os.environ.get('TEST') == '1'
ROOT = Path(os.environ.get('ROOT', '/srv/recovery/website-finish-20260930/vairify'))
CADDY = Path(os.environ.get('CADDY', '/etc/caddy/Caddyfile'))
BACKUPS = Path(os.environ.get('BACKUPS', '/srv/private-access'))

EXPECT = {  # November hash -> Dec 16 hash
    '13a3740b96594075549c9ff10e1f019c33ec053afc38ed0b01c9f892c31d4cc2': '89c63386711ddd3385e60c55fd6e44c590de97b40ab5a1ebb8f368bf6dd2874d',
    '34f6ba7942b5bb37294ab75860d6a2d0a8515fe7a23b06b626fe6a76e533776c': '8aec73d024dfe02c52689442626984e92ad289a9f21e572d03197365d015a15f',
    'b79229f625e29529a602ee220169cabbf8a2a1ea44d837c240247de418662359': '7e505ee141ab0839247ea6f534201a0b928af8811b2e085824ce3b90de40aa59',
    '32a2932ce6863f2ae7b8afef91501f580ae15cce100fbdce53db8abeea7da670': 'cd96c086df4709dd391387b6ce178fe5a07e7666edf98cd2b8bf23e5f88a011c',
}
REPS = [('2026-11-13T05:00:00Z', '2026-12-16T05:00:00Z'),
        ('Friday, November 13, 2026', 'Wednesday, December 16, 2026'),
        ('FRIDAY, NOVEMBER 13', 'WEDNESDAY, DECEMBER 16'),
        ('November 13, 12 AM EST', 'December 16, 12 AM EST'),
        ('countdown.js?v=20261113-hold1', 'countdown.js?v=20261216-a'),
        ('vairify-share-card-20261113.png', 'vairify-share-card-20261216.jpg')]

PRIV_SHA = '208f0b1beb2dcbd428fbf52286a5ee0f1d1f9f45695f4a947cd1ecb1fd465757'
PRIV_B64 = 'PCFkb2N0eXBlIGh0bWw+CjxodG1sIGxhbmc9ImVuIj48aGVhZD48bWV0YSBjaGFyc2V0PSJ1dGYtOCI+PG1ldGEgbmFtZT0idmlld3BvcnQiIGNvbnRlbnQ9IndpZHRoPWRldmljZS13aWR0aCxpbml0aWFsLXNjYWxlPTEiPjx0aXRsZT5SZXNlcnZhdGlvbiBQcml2YWN5IE5vdGljZSDCtyBWQUlSSUZZPC90aXRsZT48bWV0YSBuYW1lPSJyb2JvdHMiIGNvbnRlbnQ9ImluZGV4LGZvbGxvdyI+PGxpbmsgcmVsPSJpY29uIiB0eXBlPSJpbWFnZS9wbmciIGhyZWY9Ii9zcGxhc2gvYXNzZXRzL3ZhaXJpZnktb2ZmaWNpYWwtbGlnaHQucG5nIj4KPHN0eWxlPip7Ym94LXNpemluZzpib3JkZXItYm94fWJvZHl7bWFyZ2luOjA7YmFja2dyb3VuZDojZmFmOWY1O2NvbG9yOiMxNzE1MWY7Zm9udC1mYW1pbHk6QXJpYWwsSGVsdmV0aWNhLHNhbnMtc2VyaWZ9aGVhZGVyLG1haW4sZm9vdGVye21heC13aWR0aDo3NjBweDttYXJnaW46YXV0bztwYWRkaW5nOjI4cHggMjRweH1oZWFkZXJ7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2RlZGJlNn1oZWFkZXIgaW1ne3dpZHRoOjE1NXB4fWF7Y29sb3I6IzZkMjhkOX1oMXtmb250LXNpemU6Y2xhbXAoMzBweCw1dncsNDJweCk7bGluZS1oZWlnaHQ6MS4xO21hcmdpbjoyOHB4IDAgOHB4fWgye2ZvbnQtc2l6ZToyMHB4O21hcmdpbi10b3A6MzJweH1wLGxpe2xpbmUtaGVpZ2h0OjEuNjU7Y29sb3I6IzNkMzg0OH0ubXV0ZWR7Zm9udC1zaXplOjE0cHg7Y29sb3I6IzZiNjQ3OH1mb290ZXJ7Ym9yZGVyLXRvcDoxcHggc29saWQgI2RlZGJlNjtmb250LXNpemU6MTRweH1hOmZvY3VzLXZpc2libGV7b3V0bGluZTozcHggc29saWQgIzdjM2FlZDtvdXRsaW5lLW9mZnNldDo0cHh9PC9zdHlsZT48L2hlYWQ+Cjxib2R5PjxoZWFkZXI+PGEgaHJlZj0iLyIgYXJpYS1sYWJlbD0iVkFJUklGWSBob21lIj48aW1nIHNyYz0iL3NwbGFzaC9hc3NldHMvdmFpcmlmeS1vZmZpY2lhbC1saWdodC5wbmciIGFsdD0iVkFJUklGWSI+PC9hPjwvaGVhZGVyPgo8bWFpbj4KPGgxPlJlc2VydmF0aW9uIFByaXZhY3kgTm90aWNlPC9oMT4KPHAgY2xhc3M9Im11dGVkIj5FZmZlY3RpdmUgRGVjZW1iZXIgMTYsIDIwMjYuIFRoaXMgbm90aWNlIGNvdmVycyBDb21tdW5pdHkgUHJldmlldyByZXNlcnZhdGlvbnMgb25seS4gVGhlIGZ1bGwgVkFJUklGWSBQcml2YWN5IFBvbGljeSBhbmQgVGVybXMgd2lsbCBhcHBseSB3aGVuIGFwcCByZWdpc3RyYXRpb24gb3BlbnMuPC9wPgoKPGgyPldobyB3ZSBhcmU8L2gyPgo8cD5WQUlSSUZZIGlzIG9wZXJhdGVkIGJ5IFZBSVJJRlkgSW5jLiBDb250YWN0OiA8YSBocmVmPSJtYWlsdG86c3VwcG9ydEB2YWlyaWZ5LmlvIj5zdXBwb3J0QHZhaXJpZnkuaW88L2E+LjwvcD4KCjxoMj5XaGF0IHdlIGNvbGxlY3Q8L2gyPgo8cD5Pbmx5IHRoZSBlbWFpbCBhZGRyZXNzIHlvdSBlbnRlciB0byByZXNlcnZlIHlvdXIgcGxhY2UuPC9wPgoKPGgyPldoeSB3ZSB1c2UgaXQ8L2gyPgo8dWw+CjxsaT5UbyBob2xkIHlvdXIgb3BlbmluZyB0aWVyIGFuZCB5b3VyIGZ1dHVyZSBhY3RpdmF0aW9uIGNvdXBvbi48L2xpPgo8bGk+VG8gZW1haWwgeW91ciByZXNlcnZhdGlvbiBjb25maXJtYXRpb24gYW5kIHRlbGwgeW91IHdoZW4gQ29tbXVuaXR5IFByZXZpZXcgYW5kIHJlZ2lzdHJhdGlvbiBvcGVuLjwvbGk+CjxsaT5UbyBtYXRjaCB5b3VyIHJlc2VydmF0aW9uIHdoZW4geW91IGxhdGVyIHJlZ2lzdGVyIHdpdGggdGhlIHNhbWUgZW1haWwuPC9saT4KPC91bD4KPHA+V2UgZG8gbm90IHNlbGwgeW91ciBlbWFpbCwgdXNlIGl0IGZvciBhZHZlcnRpc2luZywgb3Igc2hhcmUgaXQgd2l0aCBvdGhlciBtZW1iZXJzLjwvcD4KCjxoMj5XaG8gaGFuZGxlcyBpdCBmb3IgdXM8L2gyPgo8cD5TdXBhYmFzZSAoZGF0YWJhc2UpLCBBbWF6b24gV2ViIFNlcnZpY2VzICh3ZWJzaXRlIGhvc3RpbmcpIGFuZCBUZWxueXggKGVtYWlsIGRlbGl2ZXJ5KS4gRWFjaCByZWNlaXZlcyBvbmx5IHdoYXQgaXQgbmVlZHMgdG8gcHJvdmlkZSBpdHMgc2VydmljZS48L3A+Cgo8aDI+SG93IGxvbmcgd2Uga2VlcCBpdDwvaDI+CjxwPlVudGlsIHlvdSBhc2sgdXMgdG8gZGVsZXRlIGl0LCBvciB1bnRpbCB0aGUgcmVzZXJ2YXRpb24gaXMgbWF0Y2hlZCB0byBhbiBhY2NvdW50IG9yIHRoZSByZXNlcnZhdGlvbiBwcm9ncmFtbWUgZW5kcy48L3A+Cgo8aDI+WW91ciBjaG9pY2VzPC9oMj4KPHA+WW91IGNhbiBhc2sgdG8gc2VlLCBjb3JyZWN0IG9yIGRlbGV0ZSB5b3VyIHJlc2VydmF0aW9uIGF0IGFueSB0aW1lIGJ5IGVtYWlsaW5nIDxhIGhyZWY9Im1haWx0bzpzdXBwb3J0QHZhaXJpZnkuaW8iPnN1cHBvcnRAdmFpcmlmeS5pbzwvYT4gZnJvbSB0aGUgcmVzZXJ2ZWQgYWRkcmVzcy4gRGVsZXRpbmcgYSByZXNlcnZhdGlvbiByZWxlYXNlcyBpdHMgdGllciBhbmQgY291cG9uLiBEZXBlbmRpbmcgb24gd2hlcmUgeW91IGxpdmUsIHlvdSBtYXkgYWxzbyBoYXZlIHRoZSByaWdodCB0byBjb21wbGFpbiB0byB5b3VyIGRhdGEgcHJvdGVjdGlvbiBhdXRob3JpdHkuPC9wPgoKPGgyPkNvb2tpZXM8L2gyPgo8cD5UaGUgcmVzZXJ2YXRpb24gcGFnZXMgZG8gbm90IHVzZSBhZHZlcnRpc2luZyBvciB0cmFja2luZyBjb29raWVzLjwvcD4KPC9tYWluPgo8Zm9vdGVyPjxhIGhyZWY9Ii8iPkhvbWU8L2E+IMK3IDxhIGhyZWY9Ii9zcGxhc2gvcHJlcmVnaXN0ZXIuaHRtbCI+UmVzZXJ2ZSB5b3VyIHBsYWNlPC9hPiDCtyA8YSBocmVmPSJtYWlsdG86c3VwcG9ydEB2YWlyaWZ5LmlvIj5TdXBwb3J0PC9hPjxwPsKpIDIwMjYgVkFJUklGWS4gU2FmZXR5IGlzIGFsd2F5cyBmcmVlLjwvcD48L2Zvb3Rlcj4KPC9ib2R5PjwvaHRtbD4K'

def sha(b): return hashlib.sha256(b).hexdigest()

def transform(name, text):
    for a, b in REPS:
        text = text.replace(a, b)
    if name == 'preregister.html':
        assert text.count('<a href="mailto:support@vairify.io">Contact support</a></nav>') == 1, 'footer anchor not found once; refusing'
        text = text.replace('<a href="mailto:support@vairify.io">Contact support</a></nav>', '<a href="mailto:support@vairify.io">Contact support</a><a href="/splash/reservation-privacy.html">Privacy</a></nav>')
    if name == 'preregister.html':
        assert text.count('Your email is used for your reservation and registration instructions.') == 1, 'notice anchor not found once; refusing'
        text = text.replace('Your email is used for your reservation and registration instructions.', 'Your email is used for your reservation and registration instructions. <a href="/splash/reservation-privacy.html">Privacy notice</a>.')
    if name == 'countdown.js':
        assert text.count("'COMMUNITY PREVIEW — OPENING CONFIRMATION PENDING'") == 1, 'zero label not found once; refusing'
        text = text.replace("'COMMUNITY PREVIEW — OPENING CONFIRMATION PENDING'", "'COMMUNITY PREVIEW IS OPEN — RESERVE YOUR PLACE'")
        text = re.sub(r"      if \(!noticedClocks\.has\(clock\)\) \{.*?noticedClocks\.add\(clock\);\n      \}\n", '', text, flags=re.S)
    return text

hold = '''vairify.io, www.vairify.io {
 encode gzip
 # Owner-requested public preview withdrawal, 2026-11-13.
 header Cache-Control "no-store"
 @retained path /vairify-logo.svg /cp-ls-ca.png /favicon.ico /legal/*
 handle @retained {
  reverse_proxy 127.0.0.1:8094
 }
 handle {
  rewrite * /coming-soon-20261113.html
  reverse_proxy 127.0.0.1:8094
 }
}'''
site = '''vairify.io, www.vairify.io {
 encode gzip
 @faq path /faq /faq/
 rewrite @faq /splash/faq.html
 reverse_proxy 127.0.0.1:8094
}'''

# 1. Find the November files by hash.
targets = []
for f in ROOT.rglob('*'):
    if f.is_file() and f.suffix in ('.html', '.js') and 'node_modules' not in f.parts:
        h = sha(f.read_bytes())
        if h in EXPECT:
            targets.append((f, h))
found = {h for _, h in targets}
missing = set(EXPECT) - found
assert not missing, f'November files not found (refusing): {sorted(missing)}'
print('Files to update:'); [print('  ', f) for f, _ in targets]

# 2. Prepare all new contents and check them before touching anything.
new = {}
for f, h in targets:
    out = transform(f.name, f.read_text()).encode()
    assert sha(out) == EXPECT[h], f'Result hash mismatch for {f}; refusing'
    new[f] = out

IMG_SHA = '54d7528275f00255fa20f379254e8f22a1284636c6759dfc65969fb715c05582'
IMG = ROOT / 'splash' / 'assets' / 'vairify-share-card-20261216.jpg'
src = os.environ.get('SHARE_IMG', '')
img = Path(src).read_bytes() if TEST else urllib.request.urlopen(src, timeout=60).read()
assert sha(img) == IMG_SHA, 'Share image hash mismatch; refusing'

PRIV = ROOT / 'splash' / 'reservation-privacy.html'
priv = base64.b64decode(PRIV_B64)
assert sha(priv) == PRIV_SHA, 'Privacy notice hash mismatch; refusing'
assert not PRIV.exists() or sha(PRIV.read_bytes()) == PRIV_SHA, 'A different privacy notice already exists; refusing'

cfg = CADDY.read_text()
assert cfg.count(hold) == 1, 'Website hold block not found exactly once; refusing'
assert cfg.count(site) == 0, 'Website block already restored?'
candidate_cfg = cfg.replace(hold, site)

# 3. Back up, then write.
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
backup = BACKUPS / f'vairify-preview-dec16-{stamp}'
backup.mkdir(mode=0o700, parents=True)
shutil.copy2(CADDY, backup / 'Caddyfile')
for f in new:
    dest = backup / 'files' / f.relative_to(ROOT)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(f, dest)
for f, out in new.items():
    tmp = f.with_name(f'.{f.name}.{stamp}.tmp')
    tmp.write_bytes(out); shutil.copymode(f, tmp); os.replace(tmp, f)
IMG.write_bytes(img); os.chmod(IMG, 0o644)
PRIV.write_bytes(priv); os.chmod(PRIV, 0o644)
print('Pages updated. Backup:', backup)

tmp_cfg = CADDY.with_name(f'Caddyfile.dec16-{stamp}.tmp')
tmp_cfg.write_text(candidate_cfg); shutil.copymode(CADDY, tmp_cfg)
if TEST:
    os.replace(tmp_cfg, CADDY); print('TEST: caddy skipped'); sys.exit(0)
subprocess.run(['caddy', 'validate', '--config', str(tmp_cfg), '--adapter', 'caddyfile'], check=True)
os.replace(tmp_cfg, CADDY)
try:
    subprocess.run(['systemctl', 'reload', 'caddy'], check=True)
    subprocess.run(['systemctl', 'is-active', '--quiet', 'caddy'], check=True)
except Exception:
    shutil.copy2(backup / 'Caddyfile', CADDY)
    subprocess.run(['systemctl', 'reload', 'caddy'], check=True)
    raise SystemExit('Caddy reload failed; config rolled back. Pages were updated but still hidden.')
print('DONE: vairify.io now serves the Dec 16 preview. app.vairify.io unchanged.')
