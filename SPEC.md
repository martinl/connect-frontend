# Specification: `connect-frontend`

- **Status:** Draft (Planning)
- **Target API:** `connect-backend API` v2.0.0 (`https://api-test.muuga.casa/openapi.json`, OpenAPI 3.1.0)
- **Companion Plan:** [PLAN.md](./PLAN.md)
- **Priority Notation:** `P0` = MVP (Phases 1–2), `P1` = Core Ops (Phase 3), `P2` = Extended (Phases 4–6)

---

## 1. Scope & Out of Scope

**In scope:** Browser-based SPA (Vue 3) plus planned native **iOS (SwiftUI + CarPlay)** and **Android (Kotlin/Compose + Android Auto)** companion apps for authenticating via GitHub OAuth, managing paired openpilot devices, viewing/sharing drives and media, inspecting telemetry/logs, issuing Athena RPC commands, managing navigation destinations, and (for superusers) viewing platform admin data.

**Out of scope:** Device-side endpoints (`/v2/pilotauth`, `/v2/pilotpair`, `/connectincoming/*`, `/v1.4/{dongleId}/upload_url`, `/v1/{dongleId}/upload_urls`, device WebSocket ingress `/ws/v2/{dongleId}`), backend storage/database administration, and server-side billing/prime subscription management.

---

## 2. Actors & Authorization Matrix

| Actor | Definition | Capabilities |
| --- | --- | --- |
| **Anonymous** | Unauthenticated visitor | View login screen; view shared routes only if a valid share signature is supported by the backend |
| **Authenticated User** | Valid JWT from `/v2/auth` or `/v1/me/jwt` | View own profile (`/v1/me`), list accessible devices (`/v1/me/devices`), manage own session |
| **Shared Device Viewer** | User in device's user list with `is_owner: false` | Read-only access to device details, stats, location, routes, media, and logs (per backend permission) |
| **Device Owner** | User with `is_owner: true` | Full device access: alias edit, route preserve/rename/delete, user management, navigation, Athena RPC, firehose, unpair, data deletion |
| **Superuser** | `Profile.superuser === true` | All above plus `/v1/admin/*` platform views |

> Note: Frontend gating is strictly for UX; authorization enforcement MUST live in `connect-backend`.

---

## 3. User Stories (`US`)

| ID | Priority | User Story | Related FRs |
| --- | --- | --- | --- |
| `US-01` | P0 | **As a** user, **I want to** sign in with GitHub and return to the page I was trying to visit, **so that** I can access my devices securely without managing a separate password. | `FR-AUTH-01`–`03` |
| `US-02` | P0 | **As a** developer/CLI user, **I want to** open `/jwt` and copy a fresh 24h JWT, **so that** I can authenticate API requests and scripts against `connect-backend`. | `FR-AUTH-05` |
| `US-03` | P0 | **As a** user on a shared computer, **I want to** sign out and have my session and cached device data wiped immediately, **so that** the next user cannot see my drives or location. | `FR-AUTH-04` |
| `US-04` | P0 | **As a** multi-device user, **I want to** switch between my devices from anywhere in the app and see whether each is online, **so that** I always know which car/device I am viewing. | `FR-ACC-02` |
| `US-04b` | P0 | **As a** user, **I want to** select metric (`km`, `km/h`, `m`) or imperial (`mi`, `mph`, `ft`) units and **dark or light theme** (dark by default) in User Settings, **so that** the UI and telemetry match my preference. | `FR-ACC-03` |
| `US-05` | P0 | **As a** device owner, **I want to** view driving stats, openpilot version, and my car's last GPS location (with timestamp/accuracy), **so that** I can quickly check its status and where it is parked. | `FR-DEV-01`–`03` |
| `US-06` | P0 | **As a** device owner, **I want to** rename my device alias, **so that** I can easily tell my vehicles apart instead of memorizing `dongle_id`s. | `FR-DEV-04` |
| `US-07` | P0 | **As a** driver, **I want to** browse and filter my routes by date and preserved status, **so that** I can quickly find a specific drive. | `FR-RTE-01`–`02` |
| `US-08` | P0 | **As a** driver, **I want to** watch a route's HLS video while scrubbing thumbnail previews and seeing event markers synced to a map, **so that** I can review exactly what happened and where. | `FR-MED-01`–`03` |
| `US-09` | P0 | **As a** device owner, **I want to** preserve important routes and generate a share link or download the MP4/raw files, **so that** I don't lose footage and can share incidents easily. | `FR-RTE-04`, `06`, `FR-MED-04` |
| `US-10` | P0 | **As a** device owner, **I want to** delete an unwanted route after a confirmation prompt, **so that** I can free up storage and avoid accidental deletions. | `FR-RTE-07` |
| `US-11` | P0 | **As a** shared device viewer, **I want to** view drives, maps, and stats in read-only mode with clear indicators for owner-only actions, **so that** I know what I can and cannot change. | `FR-DEV-01`, `FR-RTE-01`, `SEC-ASVS-4.1` |
| `US-12` | P1 | **As a** developer/tuner, **I want to** inspect paginated decoded `qlog` Cap'n Proto events filtered by segment and event type, **so that** I can debug openpilot behavior without downloading raw logs manually. | `FR-LOG-01` |
| `US-13` | P1 | **As a** device owner, **I want to** view cloudlogs and download bootlogs, **so that** I can troubleshoot crashes or connectivity issues. | `FR-LOG-02`–`03` |
| `US-14` | P1 | **As a** device owner, **I want to** run Athena RPC commands (version, SIM/network info, upload queue, snapshot, reboot) and inspect the offline queue when my device is asleep, **so that** I can manage my device remotely. | `FR-ATH-01`–`02`, `FR-DEV-05` |
| `US-15` | P1 | **As a** device owner, **I want to** grant or revoke shared access for another user by email, **so that** family members or teammates can view drives. | `FR-USR-01`–`02` |
| `US-16` | P1 | **As a** device owner, **I want to** unpair my device or permanently delete all its stored data only after explicit confirmation (typed `dongle_id` for full deletion), **so that** I can safely retire or wipe a device. | `FR-DEV-06`–`07` |
| `US-17` | P2 | **As a** driver, **I want to** manage saved/favorite locations and send or clear a navigation destination on my device from a map, **so that** my route is ready when I get in the car. | `FR-NAV-01`–`02` |
| `US-18` | P2 | **As a** superuser, **I want to** view platform-wide stats, devices, users, and recent cloudlogs in an Admin area, **so that** I can monitor and support the self-hosted instance. | `FR-ADM-01` |
| `US-19` | P2 | **As a** mobile user, **I want to** sign in via GitHub on iOS/Android with tokens stored in secure platform storage, **so that** I stay signed in safely on my phone. | `FR-MOB-01` |
| `US-20` | P2 | **As a** mobile user parked/stopped in my car, **I want to** browse routes, stream HLS video smoothly with map sync, and preserve or share drives from a native app, **so that** I can review footage without using a cramped mobile web view. | `FR-MOB-02`–`03` |
| `US-21` | P2 | **As a** driver using CarPlay (future), **I want to** view saved/favorite locations, parked location, and glanceable device status and send or clear a navigation destination on my openpilot device, **so that** I can operate safely while driving. | `FR-CAR-01` |
| `US-22` | P2 | **As a** driver using Android Auto (future), **I want to** view saved/favorite locations, parked location, and glanceable device status and send or clear a navigation destination on my openpilot device, **so that** I can stay focused on the road. | `FR-CAR-02` |

---

## 4. Functional Requirements

### 4.1 Authentication & Account (`FR-AUTH`, `FR-ACC`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-AUTH-01` | P0 | Users can sign in via GitHub OAuth redirecting through the backend callback and exchanging the authorization code for a session JWT. | `GET /v2/auth/h/redirect`, `GET/POST /v2/auth` |
| `FR-AUTH-02` | P0 | The app attaches `Authorization: JWT <token>` (or `Bearer <token>`) to all authenticated API requests. | `AuthUser` security scheme |
| `FR-AUTH-03` | P0 | On `401 Unauthorized`, the app clears the invalid session, prompts re-authentication, and preserves a validated in-app return path. | — |
| `FR-AUTH-04` | P0 | Users can sign out, revoking the current session server-side and clearing local auth state and query caches. | `POST /auth/logout` |
| `FR-AUTH-05` | P0 | Provide a `/jwt` route allowing an authenticated user to mint/copy a fresh 24h JWT (referenced by the API docs) with a clear copy action and security warning. | `GET /v1/me/jwt` |
| `FR-AUTH-06` | P0 | (Dev only) Support pasting a JWT from `https://connect-test.muuga.casa/jwt` when running in local dev (`import.meta.env.DEV` or explicit `VITE_ALLOW_DEV_JWT=true`), verified via `GET /v1/me` and never exposed in production builds by default. | `GET /v1/me` (verify) |
| `FR-ACC-01` | P0 | Display signed-in user profile (email, user ID, registration date, superuser badge). | `GET /v1/me` |
| `FR-ACC-02` | P0 | List all devices accessible to the user in a persistent device switcher showing alias, `dongle_id`, device type, and online status indicator derived from `last_athena_ping`. | `GET /v1/me/devices` |
| `FR-ACC-03` | P0 | Provide a **User Settings** view/menu for: (1) units — **metric** (`km`, `km/h`, `m`, default) vs. **imperial** (`mi`, `mph`, `ft`), applied across stats, routes, speeds, and GPS accuracy; and (2) theme — **dark** (default) vs. **light**, syncing UI tokens and OpenFreeMap style. Both persisted locally in the Pinia preferences store. | Client preference (`localStorage`) |

### 4.2 Devices & Stats (`FR-DEV`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-DEV-01` | P0 | Display device details (alias, `dongle_id`, serial, device type, `openpilot_version`, `is_paired`, `is_owner`, `prime`/`prime_type`, `sim_id`, `last_athena_ping`). | `GET /v1.1/devices/{dongleId}` |
| `FR-DEV-02` | P0 | Display driving statistics (distance, minutes, route count) formatted in user-selected units (`km`/`mi`). | `GET /v1.1/devices/{dongleId}/stats` |
| `FR-DEV-03` | P0 | Display last known GPS location on a map with accuracy radius, speed, bearing, and timestamp/age indicator. | `GET /v1/devices/{dongleId}/location` |
| `FR-DEV-04` | P0 | Owners can rename/update the device alias with optimistic feedback. | `PATCH /v1.1/devices/{dongleId}` |
| `FR-DEV-05` | P1 | Owners can toggle device firehose mode with clear current state display. | `POST /v1/devices/{dongleId}/firehose` |
| `FR-DEV-06` | P1 | Owners can unpair a device after explicit confirmation. | `POST /v1/devices/{dongleId}/unpair` |
| `FR-DEV-07` | P1 | Owners can permanently delete all stored device data after typing the exact `dongle_id` to confirm. | `DELETE /connectdata/delete/{dongleId}` |

### 4.3 Routes, Media & Playback (`FR-RTE`, `FR-MED`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-RTE-01` | P0 | List device routes with date-range filtering, pagination/incremental loading, and segment metadata. | `GET /v1/devices/{dongleId}/routes_segments`, `.../routes` |
| `FR-RTE-02` | P0 | Provide a filter/view for preserved routes only. | `GET /v1/devices/{dongleId}/routes/preserved` |
| `FR-RTE-03` | P0 | View route details (start/end time, length, device type, log/camera processing status, VIN if present, segment list). | `GET /v1/route/{routeName}`, `.../segments` |
| `FR-RTE-04` | P0 | Owners can preserve or unpreserve a route. | `POST/DELETE /v1/route/{routeName}/preserve` |
| `FR-RTE-05` | P0 | Owners can update editable route metadata. | `PATCH /v1/route/{routeName}` |
| `FR-RTE-06` | P0 | Generate and copy a shareable route link/signature. | `GET /v1/route/{routeName}/share_signature` |
| `FR-RTE-07` | P0 | Owners can delete a route and its stored objects after explicit confirmation. | `DELETE /connectdata/delete/{dongleId}/{routeId}` |
| `FR-MED-01` | P0 | Play road camera HLS video (`qcamera.m3u8`) using `hls.js` with native HLS fallback (Safari), play/pause, seek, mute, playback speed, and fullscreen controls. | `GET /v1/route/{routeName}/qcamera.m3u8` |
| `FR-MED-02` | P0 | Render a timeline scrubber synchronized with video playback, displaying `sprite.jpg` hover thumbnails and `events.json` markers. | `/connectdata/{dongleId}/{routeId}/{segment}/sprite.jpg`, `events.json` |
| `FR-MED-03` | P0 | Render the route polyline on a map using `coords.json`, synchronized bidirectionally with the playback cursor (click map to seek; playback moves marker). | `/connectdata/{dongleId}/{routeId}/{segment}/coords.json` |
| `FR-MED-04` | P0 | List raw uploaded log/camera files per route and allow downloading individual segment files and stitched MP4 route videos. | `GET /v1/route/{routeName}/files`, `GET /connectdata/download/{dongleId}/{routeId}/{fileType}` |

### 4.4 Telemetry, Logs & User Management (`FR-LOG`, `FR-USR`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-LOG-01` | P1 | Inspect decoded Cap'n Proto events from a segment `qlog` with segment selector, event-type filter, and `limit`/`offset` pagination. | `GET /v1/route/{routeName}/qlog` |
| `FR-LOG-02` | P1 | List and download device bootlogs. | `GET /v1/devices/{dongleId}/bootlogs`, `GET /connectdata/bootlog/{dongleId}/{file}` |
| `FR-LOG-03` | P1 | View recent device cloudlogs with manual refresh and level/text filtering. | `GET /v1/devices/{dongleId}/cloudlogs` |
| `FR-USR-01` | P1 | List users with access to a device and their permission level. | `GET /v1/devices/{dongleId}/users` |
| `FR-USR-02` | P1 | Owners can grant or revoke device access for another user by email. | `POST .../add_user`, `POST .../del_user` |

### 4.5 Athena Remote RPC (`FR-ATH`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-ATH-01` | P1 | Owners can invoke typed JSON-RPC methods defined in the spec (e.g., `getVersion`, `getNetworks`, `getSimInfo`, `getNetworkType`, `getNetworkMetered`, `getPublicKey`, `getSshAuthorizedKeys`, `listUploadQueue`, `getMessage`, `takeSnapshot`, `uploadFilesToUrls`, `reboot`) and inspect formatted responses. | `POST /{dongleId}` (or `/ws/{dongleId}`) |
| `FR-ATH-02` | P1 | Display pending Athena offline queue entries and clearly indicate when a device is offline before sending RPCs. | `GET /v1/devices/{dongleId}/athena_offline_queue` |

### 4.6 Navigation, Admin & Optional WebRTC (`FR-NAV`, `FR-ADM`, `FR-RTC`)
| ID | Priority | Requirement | API |
| --- | --- | --- | --- |
| `FR-NAV-01` | P2 | List, create/update, and delete saved navigation locations (including favorite labels). | `GET/PUT/DELETE /v1/navigation/{dongleId}/locations`, `POST .../set_favorite` |
| `FR-NAV-02` | P2 | View, set (via map click or coordinate/place input), and clear the device's active next destination. | `GET/DELETE .../next`, `POST .../set_destination`, `POST .../clear_destination` |
| `FR-ADM-01` | P2 | Superusers can view aggregate platform stats, all devices, all users, and global cloudlogs. | `GET /v1/admin/{stats,devices,users,cloudlogs}` |
| `FR-RTC-01` | P2 | (Optional) Retrieve ICE/TURN configuration to establish live WebRTC media sessions if supported by devices. | `GET /v1/ice_servers`, `GET /v1/me/turn` |

### 4.7 Native Mobile & In-Car Companions (`FR-MOB`, `FR-CAR`)
| ID | Priority | Requirement | Platform / API |
| --- | --- | --- | --- |
| `FR-MOB-01` | P2 | Authenticate via GitHub OAuth using `ASWebAuthenticationSession` (iOS) / Custom Tabs + App Links (Android), persisting JWTs only in iOS Keychain / Android Keystore-backed storage (with optional biometric unlock). | iOS, Android · `/v2/auth`, `/auth/logout` |
| `FR-MOB-02` | P2 | Prioritize **video playback while stopped**: native device switcher, route list/filter, HLS playback (`AVPlayer` / Media3 `ExoPlayer`) with timeline scrubbing & **MapLibre Native** route polyline sync, and preserve/share/delete generated from the shared OpenAPI 3.1 spec. | iOS, Android · `v1`/`v1.1` endpoints |
| `FR-MOB-03` | P2 | Cache recent route metadata locally for quick launch while stopped, warn/guard against video playback while driving, and clear local cache on logout. | iOS, Android |
| `FR-CAR-01` | P2 (Future) | **CarPlay extension:** Distraction-safe templates (`CPListTemplate` / `CPMapTemplate`) for devices, saved/favorite locations, parked location, glanceable status, and sending/clearing navigation destinations. No video playback while driving. | iOS CarPlay (requires Apple entitlement) · `/v1/me/devices`, `/v1/navigation/*` |
| `FR-CAR-02` | P2 (Future) | **Android Auto extension:** Distraction-safe `androidx.car.app` templates (`ListTemplate`, `PlaceListMapTemplate`, `PaneTemplate`) for devices, saved/favorite locations, parked location, glanceable status, and sending/clearing navigation destinations. No video playback while driving. | Android Auto · `/v1/me/devices`, `/v1/navigation/*` |

---

## 5. Non-Functional Requirements (`NFR`)

| ID | Category | Requirement / Target |
| --- | --- | --- |
| `NFR-PERF-01` | Performance | Target Core Web Vitals on desktop broadband: **LCP ≤ 2.5s**, **INP ≤ 200ms**, **CLS ≤ 0.1**. |
| `NFR-PERF-02` | Bundle size | Initial JS bundle (excluding lazy-loaded chunks for `hls.js`, MapLibre, and `qlog` viewer) **≤ 250 KB gzipped**. |
| `NFR-PERF-03` | Large datasets | Paginate or virtualize route lists, `qlog` streams, and cloudlogs so UI stays responsive with 1,000+ entries. |
| `NFR-PERF-04` | Caching | Use TanStack Query with differentiated stale times (completed route metadata/coords cached longer; device location/Athena ping polled only while tab is visible). |
| `NFR-REL-01` | Resilience | Wrap major views in Vue error boundaries (`onErrorCaptured` + global `app.config.errorHandler`); distinguish offline device, missing media segment, auth expiry, and transient network errors with retry actions. |
| `NFR-UX-01` | UX & URL state | Encode active `dongleId`, `routeName`, `segment`, `?t=`, and filters in URL params; provide layout-matched skeleton loaders, optimistic UI with rollback, and actionable empty states (see [PLAN.md](./PLAN.md#5-uiux-best-practices)). |
| `NFR-UX-02` | Telemetry clarity | Minimal `commaai/connect`-inspired UI, dark-by-default with user-selectable light theme, `tabular-nums` for dynamic numbers/timestamps, monospace for IDs/JSON/logs, explicit relative age for last GPS / ping. |
| `NFR-A11Y-01` | Accessibility | Conform to **WCAG 2.1 Level AA** (color contrast ≥ 4.5:1 text / 3:1 UI, visible focus rings, keyboard-operable player & dialogs, `aria-label` on icon buttons, `prefers-reduced-motion`). |
| `NFR-COMP-01` | Compatibility | Support last 2 major versions of Chrome, Firefox, Safari (desktop & iOS), and Edge. HLS playback must work on both MSE browsers (`hls.js`) and Safari (native HLS). |
| `NFR-RESP-01` | Responsiveness | Usable layouts from **360px** mobile width to **1920px+** widescreen; touch targets ≥ `40–44px` on coarse-pointer devices. |
| `NFR-MAINT-01` | Maintainability | TypeScript `strict: true` with `vue-tsc`; generate API types/client directly from `openapi.json`; enforce ESLint + automated typecheck & build in CI. |
| `NFR-PRIV-01` | Privacy | Do not integrate third-party analytics/trackers by default; avoid storing raw GPS history or route payloads in persistent browser storage beyond memory cache. |

---

## 6. Security Requirements — OWASP ASVS Level 1 (`SEC-ASVS`)

Aligned with **OWASP ASVS v4.0.3 Level 1** requirements applicable to a single-page web application (note: backend-only controls such as password hashing, DB encryption, and server-side RBAC enforcement must be verified in `connect-backend`).

| ASVS Chapter | ID | Requirement |
| --- | --- | --- |
| **V1 Architecture** | `SEC-ASVS-1.1` | Document and enforce trust boundaries: all data from `connect-backend`, URL params, `localStorage`, and Athena RPC responses is treated as untrusted input. |
| **V2 Authentication** | `SEC-ASVS-2.1` | Delegate authentication to GitHub OAuth via the backend (`/v2/auth/h/redirect` → `/v2/auth`); the frontend MUST NOT collect, store, or transmit user passwords. |
| **V2 Authentication** | `SEC-ASVS-2.2` | Never persist OAuth authorization `code` values after exchanging them for a JWT; immediately strip `code`/`state` from the browser URL via `history.replaceState`. |
| **V3 Session Management** | `SEC-ASVS-3.1` | Store session JWT in memory (preferred) or `sessionStorage`/`localStorage` only with strict XSS mitigations (see V5 & V14); **never** pass JWTs in URL query strings, path segments, or `Referer` headers. *(Prefer `HttpOnly` cookie session if/when backend supports it.)* |
| **V3 Session Management** | `SEC-ASVS-3.2` | Validate OAuth `state` parameter on callback (matching a CSPRNG nonce generated client-side if initiated by the frontend) to prevent login CSRF. |
| **V3 Session Management** | `SEC-ASVS-3.3` | Logout (`POST /auth/logout`) MUST immediately clear the token, wipe TanStack Query cache, and reset auth state even if the network request fails. |
| **V4 Access Control** | `SEC-ASVS-4.1` | Gate write controls on `Device.is_owner` and admin routes on `Profile.superuser`. Handle `403 Forbidden` responses gracefully without leaking restricted data. |
| **V4 Access Control** | `SEC-ASVS-4.2` | On `/jwt`, display a clear warning that the 24h JWT grants full account access and avoid auto-copying without explicit user interaction. |
| **V5 Validation & Encoding** | `SEC-ASVS-5.1` | Rely on Vue's default template text interpolation escaping. **Do NOT use** `v-html`, `innerHTML`, `eval`, or `new Function`. |
| **V5 Validation & Encoding** | `SEC-ASVS-5.2` | Validate dynamic URLs (downloads, share links, external links) against an explicit protocol allowlist (`https:`, `http:` only in local dev) to block `javascript:` / `data:` URLs. |
| **V5 Validation & Encoding** | `SEC-ASVS-5.3` | Validate all user inputs client-side (email format for `add_user`, lat/lng bounds `[-90,90]`/`[-180,180]` for navigation, typed JSON-RPC payloads for Athena, strict `dongle_id`/route name formats in URL params). |
| **V5 Validation & Encoding** | `SEC-ASVS-5.4` | Sanitize downloaded filenames and render decoded `qlog` / cloudlog / Athena JSON output strictly as text (never executed or rendered as raw HTML). |
| **V6 Cryptography** | `SEC-ASVS-6.1` | Do not implement custom cryptography or embed private keys/secrets in the frontend bundle. Use `crypto.getRandomValues` / Web Crypto API only if client-side nonces are needed. |
| **V7 Error Handling & Logging** | `SEC-ASVS-7.1` | Display generic, actionable error messages to users; never surface raw stack traces, server internals, or auth headers in UI. |
| **V7 Error Handling & Logging** | `SEC-ASVS-7.2` | Never write JWTs, OAuth codes, `share_sig`, user emails, or precise GPS coordinates to `console.log` or client-side error reporting tools. |
| **V8 Data Protection** | `SEC-ASVS-8.1` | Clear sensitive in-memory caches (devices, routes, locations, cloudlogs, admin views) on logout or account switch so data does not bleed across users on shared machines. |
| **V9 Communications** | `SEC-ASVS-9.1` | Require `https://` (and `wss://` for WebSockets) for all API/media calls in production builds; fail fast or warn loudly if `VITE_API_BASE_URL` uses plaintext `http://` outside `localhost`. |
| **V12 Files & Resources** | `SEC-ASVS-12.1` | Validate post-login return/redirect URLs to be strictly same-origin relative paths (starting with `/` and not `//`) to prevent open redirects. |
| **V12 Files & Resources** | `SEC-ASVS-12.2` | Add `rel="noopener noreferrer"` to any external `target="_blank"` link (e.g., OpenAPI docs, GitHub, share targets). |
| **V13 API & Web Service** | `SEC-ASVS-13.1` | Enforce the generated OpenAPI 3.1 contract for API calls and handle unexpected/malformed JSON responses defensively without crashing. |
| **V13 API & Web Service** | `SEC-ASVS-13.2` | Require explicit confirmation for state-changing destructive API calls (`DELETE /connectdata/...`, `unpair`, Athena `reboot`). |
| **V14 Configuration & Supply Chain** | `SEC-ASVS-14.1` | Document and configure deployment HTTP security headers: strict **Content-Security-Policy (CSP)** (restricting `script-src`, `connect-src`, `media-src`, `img-src`, `worker-src` to app origin, API origin, and `https://tiles.openfreemap.org`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), and restrictive `Permissions-Policy`. |
| **V14 Configuration & Supply Chain** | `SEC-ASVS-14.2` | Commit `package-lock.json`, run `npm audit` (and Trivy FS/image scans in CI) before releases, and never place secrets in `VITE_*` environment variables (they are public in the built bundle). |

---

## 7. Verification & Acceptance Criteria

| Area | Verification Method |
| --- | --- |
| **Functional (`FR-*`)** | End-to-end smoke checks against `https://api-test.muuga.casa` for auth, device switcher, route list/filter, HLS playback, map/timeline sync, preserve/rename, and (in Phase 3–4) `qlog`, Athena, nav, admin. |
| **Contract & CI** | GitHub Actions passes all stages: `lint` (`eslint` + `vue-tsc --noEmit`), `trivy` (filesystem + secrets + container image), `unit tests` (`vitest`), `build` (`vite build`), and `publish-image` (GHCR on `main`/tags). `openapi-typescript` codegen matches latest `openapi.json`. |
| **Performance & UX (`NFR-*`)** | Production build bundle size check; Lighthouse audit on desktop/mobile (LCP, CLS, Accessibility ≥ 90); keyboard-only navigation check across login, route list, player, and modals. |
| **Security (`SEC-ASVS-*`)** | Static scan confirming zero `v-html`/`innerHTML`/`eval`/hardcoded secrets; manual check of OAuth URL cleanup, logout cache wipe, open-redirect rejection, `is_owner`/`superuser` UI gating, CSP header verification in staging/prod, and lockfile dependency audit. |
