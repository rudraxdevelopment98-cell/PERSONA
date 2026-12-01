# PERSONA 90 — Android & iOS app conversion guide

PERSONA 90 is a installable PWA (manifest + service worker + offline page). That
means it can ship to **both stores by wrapping the same web app** — no rewrite.
This guide is the concrete, start-to-finish path for each store.

> TL;DR
> - **Android:** wrap the PWA as a **TWA** (Trusted Web Activity) with Bubblewrap → signed `.aab` → Play Console. The server already serves `/.well-known/assetlinks.json` and supports a Play-build mode. ~1 day.
> - **iOS:** wrap the PWA with **PWABuilder** (fastest) or **Capacitor** (more control) into a WKWebView app → Xcode → App Store Connect. Needs a Mac + Apple Developer account. ~2–3 days incl. review.
> - **The big catch:** Apple (and Google) take **15–30% of in-app digital purchases** and require their billing for digital goods. Our Pro is sold via Paddle on the web. See "Payments & the store tax" below — this decides your whole store strategy.

---

## 0. What's already done in the codebase

- **PWA**: `src/app/manifest.ts`, service worker (`src/components/service-worker.tsx`), offline page, maskable icons in `/public/icons`.
- **TWA digital asset links**: `src/app/api/assetlinks/route.ts` serves `/.well-known/assetlinks.json`, including extra SHA-256 fingerprints an admin pastes in **Admin → Plans → Android app** (Play's app-signing key).
- **Play-build mode**: a `p90_store=play` cookie puts the app in "store mode" — web (Paddle) checkout is hidden so the build complies with store billing rules (`src/app/(app)/layout.tsx`, `src/app/pricing/page.tsx`, nav "Go Pro" hidden).
- **Package name**: `src/lib/domain/android.ts` (`ANDROID_PACKAGE`, upload-key SHA-256 constant).

So the web side is store-ready. The rest is packaging + store paperwork.

---

## 1. Android (Google Play) — TWA

A TWA runs your real site full-screen with no browser UI, verified by Digital Asset Links. Users get the actual PWA; you get a Play listing.

### 1.1 Prerequisites
- Node 18+ and the JDK (Bubblewrap installs what it needs).
- A **Google Play Developer account** ($25 one-time).
- Production site live on HTTPS with a valid `manifest.webmanifest` (done).

### 1.2 Generate the Android project
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://<your-domain>/manifest.webmanifest
```
Answer the prompts:
- **Application ID / package**: use the value in `src/lib/domain/android.ts` (`ANDROID_PACKAGE`). Keep it stable forever.
- **Host**: your production domain.
- **Launcher name**: `PERSONA 90`.
- **Display mode**: `standalone`; **orientation**: `portrait`.
- **Theme color**: `#26364A` (matches the manifest).
- Let it download the maskable icon and splash.

### 1.3 Build a signed release
```bash
bubblewrap build          # produces app-release-signed.aab + app-release-signed.apk
```
On first build Bubblewrap creates a **signing keystore** — back it up somewhere safe and private (losing it means you can never update the app). **Do not commit it to the repo.**

### 1.4 Wire up Digital Asset Links (removes the browser address bar)
1. Get the signing-key SHA-256:
   ```bash
   keytool -list -v -keystore android.keystore -alias android | grep SHA256
   ```
2. If you let Google **Play App Signing** manage your key (recommended), also copy the **app-signing-key SHA-256** from **Play Console → Setup → App integrity**.
3. Paste **both** fingerprints into **Admin → Plans → Android app** in PERSONA 90. They are now served from `/.well-known/assetlinks.json` — no redeploy of code needed.
4. Verify: `https://<domain>/.well-known/assetlinks.json` lists your package + fingerprints.

### 1.5 Mark the build as a store build
So the APK hides web checkout, set the `p90_store=play` cookie for store traffic. Easiest: in Bubblewrap's `twa-manifest.json`, launch the start URL with a marker (e.g. `/?store=play`) and have the app set the cookie on that param, **or** add `p90_store=play` via the TWA's additional launch config. Confirm "Go Pro" / Paddle checkout is hidden inside the installed app.

### 1.6 Upload to Play Console
- Create the app → upload the `.aab` to the **Internal testing** track first.
- Fill: store listing (title, short + full description, screenshots — see §3), content rating questionnaire, **Data safety** form (we collect email + usage; journals/chats are private; list this accurately), target audience, privacy policy URL (`/privacy`).
- Promote Internal → Closed → Production once tested.

---

## 2. iOS (App Store)

iOS has no TWA. You wrap the PWA in a thin native **WKWebView** shell. Two good routes:

### Route A — PWABuilder (fastest, recommended to start)
1. Go to **pwabuilder.com**, enter your production URL. It scores the PWA and lets you **download an iOS package** (a ready Xcode project wrapping your site in WKWebView, with the icons/splash from your manifest).
2. Open the project in **Xcode** (needs a Mac).
3. Set the **Bundle Identifier** (e.g. `com.yourcompany.persona90`), signing team, app icons.
4. Run on a simulator + a real device; check: login, session flow, voice (mic permission), push (see §2.3).
5. Archive → upload to **App Store Connect**.

### Route B — Capacitor (more native control; do this if you later add native plugins)
```bash
npm i @capacitor/core @capacitor/ios
npx cap init "PERSONA 90" com.yourcompany.persona90
# point the webDir/server at your hosted URL (capacitor.config: server.url = https://<domain>)
npx cap add ios
npx cap open ios   # opens Xcode
```
Capacitor gives you real native plugins (push, haptics, status bar, in-app purchase) when you need them. Same Xcode → App Store Connect finish.

### 2.1 Prerequisites
- A **Mac** with Xcode.
- **Apple Developer Program** ($99/year).
- App icons (1024×1024 + the set Xcode asks for) and screenshots per device size (§3).

### 2.2 iOS review gotchas (plan for these — they cause most rejections)
- **Guideline 4.2 "minimum functionality":** a bare website wrapper can be rejected. Mitigate by shipping real app-like behaviour: offline support (have it), push notifications, home-screen install feel, haptics. Our PWA already feels native — emphasise that in review notes.
- **Account deletion (5.1.1(v)):** apps with accounts **must** offer in-app account deletion. We have it in **Settings → Account / Security** — make sure it's reachable inside the wrapped app.
- **Privacy “nutrition labels”:** declare data collected (email, usage analytics). Keep consistent with `/privacy`.
- **Sign in with Apple:** only *required* if you offer other third-party logins (Google/Facebook). We use email+password only, so it's **not required**. If you ever add Google login, you must add Apple login too.

### 2.3 Push notifications on iOS
- Web Push works in Safari PWAs (iOS 16.4+) only when **installed to Home Screen**. Inside a WKWebView wrapper, web push is unreliable → for real iOS push use **native APNs** via Capacitor's push plugin (Route B) and send through your existing push pipeline. For launch you can ship **without** iOS push and add it later.

---

## 3. Shared store assets (make once, use both)

- **App icon**: 1024×1024 PNG, no transparency, no rounded corners (stores round them).
- **Screenshots** (use the real app at these frames):
  - iPhone 6.7" (1290×2796) and 6.5" (1242×2688) — 3–6 shots.
  - Android phone (1080×1920+) — 2–8 shots.
  - Suggested shots: Today's session, a story, the progress dials, the personality cockpit, a check-in.
- **Copy**: title `PERSONA 90`; subtitle/short: "90-day confidence & communication coach"; keywords: self-improvement, confidence, communication, habits, journaling, AI coach.
- **Privacy policy URL**: `https://<domain>/privacy`. **Support URL**: `/about` or a mailto.
- **Age rating**: 12+ (user-generated text / infrequent mild themes) — answer the questionnaires honestly.

---

## 4. Payments & the store tax (decide before you submit)

Both stores require their **in-app purchase** billing for digital goods and take **15–30%**. Our Pro is Paddle (web).

Your options:
1. **Launch store apps as free, Pro only on the web** (current `p90_store=play` behaviour). Clean, compliant, 0% store tax — but you can't *sell* Pro inside the app, only let already-Pro users sign in. Apple allows a paid tier to exist as long as the app doesn't *link out* to buy it (don't add "Subscribe on our website" buttons in the iOS build).
2. **Add native IAP** (Google Play Billing / StoreKit) for the store builds and reconcile entitlements with your backend. Most revenue-complete, most work, and you pay the store cut.
3. **Reader/"external purchase" entitlements** — narrow, region-specific Apple programs; usually not worth it at launch.

**Recommendation for launch:** ship option 1 (free apps, web-sold Pro, store checkout hidden), get listed and gather installs, then add native IAP later if store conversion matters.

---

## 5. Minimum launch checklist (apps)

- [ ] Production domain live, HTTPS, manifest + SW verified (PWABuilder/Lighthouse PWA audit green).
- [ ] Android: `.aab` built & signed; keystore backed up off-repo; assetlinks fingerprints pasted in Admin; internal-testing install verified (no browser bar, web checkout hidden).
- [ ] iOS: WKWebView/Capacitor build runs on a real device; account deletion reachable; mic permission prompt works; review notes drafted.
- [ ] Store listings: icon, screenshots, descriptions, privacy URL, data-safety/privacy labels.
- [ ] Decide payment strategy (§4) and make sure the store build matches it.
