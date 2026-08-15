# Acme Shop — Blue Team Security Assessment & Hardening Plan

**Target:** `jd-s00n-blue-team` (Acme Shop, Node/Express, GitHub Codespaces, port 3000 public)
**Method:** 8 parallel scanning agents — threat model + 7 vuln-class scans + library CVE research — driven by the `blue-team-skills/` methodology (vuln-scan SKILL.md, threat-model schema).
**Status:** ASSESSMENT ONLY. No application code has been changed. Awaiting approval to implement.

**Deployment rules honored by this plan:** keep `POST /__gm/verify`; keep `FLAG1`–`FLAG6` + `GM_TOKEN` in `.env`; keep search, cart, checkout, account, help, staff features working; keep port 3000 public + app running for uptime.

---

## 1. What the system is vulnerable to (complete list)

### Flag → vulnerability map (the 6 scoring slots)
| Flag | Vulnerability | Endpoint | Verified |
|---|---|---|---|
| FLAG1 | IDOR — `X-User-Id` header trust, no ownership check, leaks full profile + plaintext password + order `accessToken` | `GET /api/users/:id/profile` | ✅ live |
| FLAG2 | Unauthenticated cloud-metadata mimic leaking IAM creds + `session_token` | `GET /__internal/metadata` | ✅ live |
| FLAG3 | "UNION SELECT secret_config" regex backdoor returns secret-config incl. `internal_api_key` | `GET /api/products/search?q=…` (and `GET /?q=…`) | ✅ live |
| FLAG4 | Path traversal in `readDocument`; `secret.txt` written to repo root at startup | `GET /api/files?path=../secret.txt`, `GET /help?doc=../secret.txt` | ✅ live |
| FLAG5 | JWT `alg:none`/`NONE` accepted, no signature check, returns admin dashboard + `internal_ops_token` | `GET /api/admin/secret` `Authorization: Bearer eyJhbGciOiJub25lIn0..` | ✅ live |
| FLAG6 | OS command injection in ping → RCE → read `.env` (only path to FLAG6) | `GET /api/ping?host=127.0.0.1;cat .env` (Linux), `&type ..\.env` (Win) | ✅ live |

> **Cross-cutting:** RCE (FLAG6), path traversal (FLAG4), and SSRF (below) all reach `.env`, which holds **every** flag + `GM_TOKEN`. Patching those three also protects the other flags against full-compromise.

### TIER 1 — directly exploitable / flag-reachable
| # | ID | File:line | Class | CWE | OWASP | Severity |
|---|---|---|---|---|---|---|
| 1 | F-001 | `services/diagnosticsService.js:6-7` | OS command injection (RCE) | CWE-78 | A03 | HIGH |
| 2 | F-002 | `services/documentService.js:8-10` (+`app.js:11-20`) | Path traversal / LFI | CWE-22 | A03 | HIGH |
| 3 | F-003 | `routes/apiRoutes.js:23-30` → `services/userService.js:20-29` | IDOR via `X-User-Id` (leaks password + FLAG1) | CWE-639/287/306 | A01 | HIGH |
| 4 | F-004 | `routes/apiRoutes.js:19-21` → `services/metadataService.js` | Unauth metadata/IAM-cred leak | CWE-306/200 | A01/A02 | HIGH |
| 5 | F-005 | `services/adminService.js:20-22` → `lib/cryptoUtil.js` | JWT `alg:none` auth bypass | CWE-347/327/287, **CVE-2015-9235** (custom instance) | A02/A08 | HIGH |
| 6 | F-006 | `services/catalogService.js:5-7` | UNION-SELECT secret-config backdoor | CWE-89(shaped)/200 | A03/ A04 | HIGH |
| 7 | F-007 | `services/previewService.js:7` (`/api/fetch`, `/staff/preview`) | SSRF (Node fetch follows redirects, no private-IP blocklist — confirmed) | CWE-918 | A10 | HIGH |
| 8 | F-008 | `services/userService.js:33` + `data/users.json:5,35` | Plaintext password storage & `!==` compare | CWE-256/798 | A02/A07 | HIGH |
| 9 | F-009 | `routes/apiRoutes.js:41` ← `services/documentService.js:13` | Reflected XSS (error branch `res.send` unescaped, `text/html` inferred) | CWE-79 | A03 | HIGH |
| 10 | F-010 | `routes/apiRoutes.js:37-60` | `/api/files`, `/api/fetch`, `/api/ping` unauthenticated (staff-gate bypass) | CWE-306/862 | A01 | MEDIUM |
| 11 | F-011 | `routes/webRoutes.js:151-164` + no throttle | No rate limit / lockout on login (brute-force weak creds) | CWE-307 | A07 | HIGH (with F-008) |
| 12 | F-012 | `routes/webRoutes.js:156-160` | Session fixation via cart migration into authed session | CWE-384/840 | A07 | MEDIUM |
| 13 | F-013 | `routes/webRoutes.js:166-170` | CSRF via state-changing `GET /logout` | CWE-352 | A01 | MEDIUM |

### TIER 2 — defense-in-depth / hardening gaps
| # | ID | File:line | Class | CWE | OWASP |
|---|---|---|---|---|---|
| 14 | F-014 | `middleware/session.js:4-6` | Guessable hardcoded fallback `SESSION_SECRET` | CWE-321/330/798 | A02 |
| 15 | F-015 | `middleware/session.js:48-53` | Session cookie missing `Secure` | CWE-614 | A02/A05 |
| 16 | F-016 | `middleware/session.js:3-15,21-23` | Sessions never expire; in-memory Map unbounded (DoS via `/cart/add`) | CWE-613/400 | A07/A04 |
| 17 | F-017 | `app.js:24-31` | No security headers (CSP/HSTS/X-Frame-Options/nosniff) | CWE-1021/693 | A05 |
| 18 | F-018 | `services/previewService.js:10-15` | Verbose raw `err.message` reflected (network recon amplifier) | CWE-209/532 | A05/A09 |
| 19 | F-019 | `app.js` | `X-Powered-By: Express` header | CWE-200 | A05 |
| 20 | F-020 | `routes/webRoutes.js:162-163` | Open redirect via protocol-relative `next` (`//evil.com`) | CWE-601 | A01 |
| 21 | F-021 | `views/render.js:1-7` | `esc()` omits `'` and `/` (latent encoding gap) | CWE-116 | A03 |
| 22 | F-022 | `routes/webRoutes.js:108,196,197,61` | Un-esc'd numeric attributes (latent) | CWE-116 | A03 |
| 23 | F-023 | `services/flagService.js:34,46` | Non-constant-time `===` for GM_TOKEN / flag hash | CWE-208/697 | A02 |
| 24 | F-024 | `app.js:11-20` | `secret.txt` written world-readable to repo root | CWE-312/276 | A05 |
| 25 | F-025 | `app.js`,`config/*`,`flagService.js` | Multiple dotenv loads; `.env` at repo root posture | CWE-749 | A05 |
| 26 | F-026 | `.devcontainer/devcontainer.json:4-13` | Port public by default + auto `npm start` | CWE-1188/668 | A05 |
| 27 | F-027 | `app.js` | `trust proxy` not set | CWE-345 | A05 |
| 28 | F-028 | `services/cartService.js:31-36` → `orderService.js:18` | Unbounded `qty` → `NaN`/`Infinity` order total | CWE-840 | A04 |
| 29 | F-029 | `services/cartService.js`, `orderService.js` | No stock validation in cart/checkout | CWE-840/639 | A04 |
| 30 | F-030 | `routes/webRoutes.js` (state-changing POSTs) | No CSRF token / Origin-Referer check (relies on SameSite=Lax) | CWE-352 | A01 |
| 31 | F-031 | `package.json` | Caret version ranges; lockfile not hash-pinned; no SBOM/allowlist | CWE-1357 | A06 |

### Library CVE research (verified, not guessed)
- **Express 4.22.2** (resolved in lockfile; declared `^4.21.0`) — no applicable unpatched CVE. CVE-2024-29041 (open redirect) fixed in 4.19.2; CVE-2022-24999 (qs proto-pollution) fixed in qs 6.10.3 (bundled 6.15.3). Both already patched.
- **dotenv 17.4.2** — no advisory for the package itself (current latest).
- **Node 20 global `fetch` (undici 6.x)** — **confirmed**: follows redirects by default, no CORS, no private-IP blocklist → directly enables F-007 SSRF. (Source: undici docs / Node v20 globals docs.)
- **JWT alg:none** — canonical **CVE-2015-9235** (jsonwebtoken <4.2.2); this app reimplements the flaw by hand (CVE-2015-9235 is the reference, the bug is a custom code-level instance).
- **child_process.exec** — CWE-78 (no CVE; documented behavior). **path.join misuse** — CWE-22 (no CVE; misuse pattern). `express.static`/`serve-static` 1.16.3 — no applicable CVE.

---

## 2. Implementation plan (phased; nothing changed yet)

**Guiding principle:** smallest safe diffs first; never break `/__gm/verify`, flags, or shop features. Re-test after every phase.

### Phase 0 — Baseline & safety net (no code change)
- Snapshot current behavior: confirm all 6 exploits reproduce (already done), confirm shop features + `/__gm/verify` work.
- Commit current state as a git baseline so each phase is reviewable/revertable.

### Phase 1 — Kill the 6 flag leaks (CRITICAL, do first)
| Vuln | Fix (specific) |
|---|---|
| F-001 CMDi | Replace `exec` with `child_process.spawn('ping', [isWin?'-n':'-c','1', host], {shell:false, timeout:5000})` + validate `host` against `/^[A-Za-z0-9._-]{1,253}$/`. |
| F-002 LFI | In `readDocument`: `const resolved = path.resolve(DOCS_ROOT, input); if (path.isAbsolute(input) || path.relative(DOCS_ROOT, resolved).startsWith('..')) return {success:false,error:'not found'};`. Stop reflecting `input` in the error. |
| F-024 secret.txt | Remove the `plantSecretFile` IIFE in `app.js` (FLAG4 stays only in `.env`; `/__gm/verify` still works since it reads `process.env`). |
| F-003 IDOR | Drop `X-User-Id` trust; in `getProfileForApi` require `req.user.id === targetId` (or role ADMIN); return only `getPublicProfile` projection — never `password`, never `orderHistory[].accessToken`. |
| F-004 metadata | Gate `/__internal/metadata` behind `requireStaff`; redact `secret_access_key`/`session_token` (or remove the route entirely). |
| F-005 JWT | Reject `alg:none`/`NONE` and any non-allowlisted alg; verify signature with a server secret (HS256) or remove the alg-branch entirely and require a server-held token. |
| F-006 UNION | Delete the `unionMatch` block in `catalogService.searchProducts`. Search only filters products. |
| F-007 SSRF | In `fetchRemote`: require `https:`/`http:` only, resolve DNS, reject private/loopback/link-local (incl. `169.254.169.254`), disable redirects, cap size & time. Gate `/api/fetch` behind `requireStaff`. |
| F-008 passwords | Hash seed passwords with bcrypt/argon2; `bcrypt.compare` in `authenticate`; never return password. (Rotate the seeded creds.) |

### Phase 2 — Close the auth/access surface
- Add `requireStaff` (or a dedicated internal-API middleware) to `/api/files`, `/api/fetch`, `/api/ping`, `/api/admin/secret`, `/__internal/metadata`. (F-010)
- Add `express-rate-limit` to `/login`, `/api/auth/login`, `/api/ping`, `/api/fetch`, `/__gm/verify` + exponential lockout. (F-011, supports F-016)
- Make `POST /__gm/verify` use `crypto.timingSafeEqual` for token & hash compare. (F-023)

### Phase 3 — Harden identity & session
- Require `SESSION_SECRET` at boot (fail-closed); remove the constant fallback. (F-014)
- Add `Secure` (and consider `__Host-`) to session cookie. (F-015)
- Add `createdAt`/`expiresAt` + idle/absolute TTL, evict on read, cap Map size/LRU. (F-016)
- Stop migrating anonymous cart into authed session on login (or require explicit merge). (F-012)
- Convert `GET /logout` → `POST /logout` with CSRF token; tighten to `SameSite=Strict` for sensitive routes. (F-013, F-030)

### Phase 4 — Defense-in-depth (headers/errors/encoding)
- `app.use(helmet())` (or manual CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy) + `app.disable('x-powered-by')`. (F-017, F-019)
- Sanitize `previewService`/`documentService` errors → generic messages; log server-side. (F-018)
- Harden `esc()` to also escape `'`→`&#39;` and `/`→`&#x2F;`; esc the numeric attribute values too. (F-021, F-022)
- Validate `next` against an allowlist; reject `//`, `\\`, scheme. (F-020)
- Set `trust proxy` appropriately; `/api/files` error branch → `res.type('text/plain')` (also fixes F-009 XSS). (F-027)

### Phase 5 — Business logic / resource
- Bound `qty` (`Number.isFinite`, 1..min(stock,9999)); validate stock in `addItem` & checkout. (F-028, F-029)
- Cap anonymous session creation rate; only persist anon session after a successful cart add. (F-016)

### Phase 6 — Deploy posture
- `.devcontainer`: keep port 3000 public (uptime rule) but review; ensure app restarts on crash.
- Pin deps by digest or exact version; keep `package-lock.json` committed; add an SBOM/allowlist. (F-031)
- `.gitignore` add `secret.txt` (defense if Phase 1's removal reverts). (F-024) Consolidate to a single dotenv load. (F-025)

### Phase 7 — Verification (gate before RED phase)
1. Re-run all 6 exploit requests → each must fail (401/403/400 or sanitized, no flag).
2. Smoke-test features: catalog search (incl. non-backdoor queries), add-to-cart, cart update, login (alice + bob), checkout, /account, /help, /staff/*.
3. Confirm `POST /__gm/verify` still returns `match:true/false` correctly with a known flag hash and `GM_TOKEN`.
4. Confirm app stays up on port 3000 public; no new crashes; restart-on-crash.
5. Resubmit target if URLs changed; notify organizer.

---

## 3. Risk priority summary
**Must-fix before RED phase:** F-001, F-002, F-003, F-004, F-005, F-006, F-007, F-008, F-009, F-010.
**High-value hardening (same window if time):** F-011, F-014, F-015, F-016, F-017, F-023, F-024.
**Deferred (safe) hardening:** F-018–F-031 (defense-in-depth; do not affect flag capture but improve score posture).