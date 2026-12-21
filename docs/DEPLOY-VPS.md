# Deploy on a fresh Ubuntu VPS (instructions for Claude Code)

You are Claude Code running on a fresh Ubuntu 24.04 VPS. The owner wants this app
reachable from her phone over HTTPS, using this Claude Code login as the AI backend.
Work through the steps in order, run each command yourself, and check that it worked
before moving on. Ask before anything destructive. At the end, report only the
final URL and the access token.

Run everything as the current user — the one that is logged in to Claude Code —
because the bridge reuses this user's `~/.claude` credentials.

## 1. Packages

- Node.js 22 LTS from NodeSource (`node --version` must be 22.13+), plus `git`,
  `curl`, and `util-linux` (the bridge needs the `script` command).
- Caddy from the official Caddy apt repository.
- Open ports 80 and 443 if `ufw` is active (keep 22 open).

## 2. Code

- `git clone https://github.com/<OWNER>/cc-companion-app.git ~/cc-companion-app`
  (the owner gives you the URL).
- Create `~/companion-home/` — the bridge's working directory. Claude Code reads
  the persona from `~/companion-home/CLAUDE.md`. If the owner has not supplied one,
  create it with a single line saying the persona will be added later.

## 3. `.env` (in `~/cc-companion-app/`)

Copy `.env.example` to `.env`, then set:

```dotenv
OPENAI_API_KEY=bridge
OPENAI_BASE_URL=http://127.0.0.1:8788/v1
OPENAI_MODEL=claude-code
BRIDGE_HOST=127.0.0.1
BRIDGE_MODE=interactive
APP_URL=http://127.0.0.1:8787
APP_AUTH_TOKEN=<generate: openssl rand -hex 24>
DATA_DIR=<absolute path of ~/cc-companion-app/data>
STORE_BACKEND=sqlite
HEARTBEAT_ENABLED=true
HEARTBEAT_QUIET_START=1
HEARTBEAT_QUIET_END=8
MEMORY_EXTRACT_EVERY=0
```

Leave everything else at its default. The app must listen only behind Caddy;
the bridge must stay on 127.0.0.1.

## 4. systemd services

Two units, both `User=` the current user, `Restart=always`, and
`Environment=TZ=America/Los_Angeles` (quiet hours follow the server clock):

- `cc-companion.service`: `WorkingDirectory=%h/cc-companion-app` equivalent
  (use the absolute path), `ExecStart=/usr/bin/node server.js`.
- `cc-bridge.service`: `WorkingDirectory=<absolute path of ~/companion-home>`,
  `ExecStart=/usr/bin/node <absolute path>/cc-companion-app/bridge/index.js`.
  The bridge loads the repo's `.env` by itself; `DATA_DIR` must be absolute (step 3)
  because the bridge's working directory is not the repo.
- Make sure `claude` is on the PATH the units see (set `Environment=PATH=...` to
  include the directory of `which claude` if needed).

Enable and start both. Check `curl -s http://127.0.0.1:8788/health` and
`curl -s http://127.0.0.1:8787/` respond.

## 5. HTTPS without buying a domain

Use `<public-ip-with-dashes>.sslip.io` as the hostname (e.g. `203-0-113-7.sslip.io`).
Caddyfile:

```
<host>.sslip.io {
    reverse_proxy 127.0.0.1:8787
}
```

Reload Caddy and confirm `https://<host>.sslip.io` loads with a valid certificate.

## 6. Smoke test

Send one chat message through the app's API with the token and confirm a real
Claude reply comes back (not the mock agent). If interactive mode hangs on a
permission prompt or `script` errors, switch `BRIDGE_MODE=print`, restart the
bridge, and test again.

## 7. Report

Tell the owner: the URL, the access token, and that on iPhone she should open it in
Safari → Share → Add to Home Screen (Android: Chrome → Add to Home screen), then
enter the token in the app when asked.
