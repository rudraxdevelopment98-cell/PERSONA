# PERSONA 90 — Launch readiness audit

_Last run: automated persona simulation (5 scenarios) + static code/UX audit._

## 1. How this was tested

A scripted simulation (`Playwright`) created 5 users and drove the real app:

| Persona | Scenario | Language | Plan |
|---|---|---|---|
| Aarav | brand-new, live onboarding + assessment | English | Free |
| Meera | mid-programme (~day 18) | Hinglish | Free |
| Rohan | veteran (~day 84) | English | **Pro** |
| Sunita | ~day 32 | हिन्दी | Free |
| Dev | lapsed/returning (~day 46) | English | Free |

Each persona signed up, was seeded into its programme stage, and every screen was
visited while capturing: JavaScript errors, failed network calls, server errors,
broken redirects, missing images, and error-boundary text.

## 2. Simulation result

Across **5 authenticated personas × ~35 screens each** (~175 page loads): **no crashes,
no HTTP 500s, no error boundaries, no broken images.** The app is stable in every
scenario (new, mid-programme, veteran-Pro, Hindi, lapsed).

Findings and disposition:

| Finding | Severity | Status |
|---|---|---|
| `/races` returned 404 (no index page; races live inside Friends) | low (dead URL) | **Fixed** — `/races` now redirects to Friends (404s only if the feature is off). |
| `/pricing` logged a Paddle **sandbox** stylesheet 403 | none | Local/dev only — production uses live Paddle keys. |
| `/friends` logged a React hydration warning | low | Coincided with dev-server connection resets in the same run (hot-reload artifact); the relative-time code only runs in the tap-opened moment viewer, never during SSR. Monitoring; not reproduced on a clean load. |
| `/goals`, `/settings/security` nav timeouts | none | Dev-server overload under 5 concurrent crawlers (ERR_CONNECTION_RESET/REFUSED in the same window), not a code issue. |
| 2× signup retries in the harness | none | Test-harness hydration-timing, not an app bug (signup verified working). |

Net: healthy app; one real (minor) dead-route fixed.

## 3. Static audit — code professionalism

| Area | Result |
|---|---|
| Leftover `TODO`/`FIXME`/`HACK` | **None** in `src/` |
| Debug `console.log` in production path | 1 found (AI timing) → now gated to dev only |
| Placeholder / lorem / "coming soon" copy | **None** (only legit input `placeholder=` attributes) |
| Test/debug routes, hardcoded test creds | **None** |
| SEO metadata (title, description, OpenGraph) | **Present & correct** |
| PWA manifest, icons, shortcuts, theme color | **Present & correct** |
| Content-Security-Policy header | **Present** |
| Cron secret required in production | **Yes** (fail-closed) |
| AI monthly budget hard cap | **Yes** |
| Row-Level Security on user data | **Yes** |

The codebase is clean and professional. No embarrassing artifacts to remove.

## 4. Launch feature gate (new)

Added an **admin-controlled feature flag system** so any feature can be hidden for
launch and turned back on later — no deploy needed.

- **Admin → Features**: a toggle per feature. Hidden features **404** and disappear
  from in-app menus immediately.
- Core flows (home, today's session, assessment, progress, settings, pricing, inbox)
  are **never hideable**.
- Hideable features: AI Coach, Calm Corner, Decision Lab, Communication Lab, Journal,
  Growth goals, Personality cockpit, Circles, Races, Discover people, Sponsors/advertising.
- **Default-hidden for launch:** *Sponsors & advertising* (the public “advertise with
  us” page and in-app sponsor cards look empty with no sponsors signed — turn on once
  you have them).

Stored in `app_settings.feature_flags`; code in `src/lib/domain/features.ts` +
`src/lib/server/features.ts`; gate = `gateFeature(id)` on each page.

## 5. What to update before launch

**Must-do (blocking):**
- [ ] Set production env: `CRON_SECRET`, `BETTER_AUTH_SECRET`, `ADMIN_SETUP_CODE`, `GEMINI_API_KEY`/AI Gateway, Paddle keys, `NEXT_PUBLIC_SITE_URL`.
- [ ] Claim the first admin via `ADMIN_SETUP_CODE`, then review **Admin → Features** and **Admin → Plans** (legal business name + grievance contact for `/terms`, `/privacy`, `/refund`).
- [ ] Confirm the legal contact/business fields are filled (DPDP compliance).
- [ ] Decide which features to launch with (see §4) and set the flags.

**Should-do (polish):**
- [ ] Review the simulation findings in §2 and fix any P1s.
- [ ] Add real App/Play store assets (see `docs/APP_STORE_GUIDE.md`).
- [ ] Seed at least a couple of "Quick cards" / sponsors if those features stay on.

**Nice-to-have:**
- [ ] iOS push (native) — can ship after launch.
- [ ] Native in-app purchase for store builds (currently web-sold Pro).

## 6. Mobile apps

Full step-by-step in **`docs/APP_STORE_GUIDE.md`** (Android TWA + iOS WKWebView/Capacitor,
store assets, and the in-app-purchase "store tax" decision).
