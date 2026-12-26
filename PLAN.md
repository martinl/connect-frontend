# Plan: New `connect-frontend`

Build a new frontend in `/Users/martinl/src/connect-frontend` targeting the self-hosted **openpilot Connect** backend (`connect-backend API` v2.0.0).

- **OpenAPI spec:** `https://api-test.muuga.casa/openapi.json` (OpenAPI 3.1.0, 61 paths, 44 schemas)
- **Auth:** GitHub OAuth redirect (`/v2/auth/h/redirect` → `/v2/auth` returning `access_token`) + JWT via `Authorization: JWT <token>` or `Bearer <token>`; token refresh via `GET /v1/me/jwt`; logout via `POST /auth/logout`
- **Local toolchain available:** Node `v24.15.0`, `npm`, `bun 1.4.4`

---

## 1. API Capability Map

Grouping the frontend-relevant endpoints (excluding device-only upload/pilotauth/WS ingress endpoints):

| Domain | Key Endpoints | Frontend Capability |
| --- | --- | --- |
| **Auth & Account** | `GET/POST /v2/auth`, `GET /v2/auth/h/redirect`, `GET /v1/me/jwt`, `POST /auth/logout`, `GET /v1/me`, `GET /v1/me/devices` | GitHub sign-in, session management, `/jwt` helper page (referenced by backend docs!), user profile, device switcher |
| **Devices & Stats** | `GET/PATCH /v1(.1)/devices/{dongleId}`, `GET /v1.1/devices/{dongleId}/stats`, `GET /v1/devices/{dongleId}/location`, `POST .../unpair`, `POST .../firehose`, `DELETE /connectdata/delete/{dongleId}` | Device overview, alias editing, driving stats, live/last GPS location, online ping status, firehose toggle, unpair/delete |
| **Routes & Drives** | `GET /v1/devices/{dongleId}/routes`, `.../routes/preserved`, `.../routes_segments`, `GET/PATCH /v1/route/{routeName}`, `POST/DELETE .../preserve`, `GET .../share_signature`, `DELETE /connectdata/delete/{dongleId}/{routeId}` | Drive timeline, route list/filtering, preserve/unpreserve, share links, rename/update, delete |
| **Media & Telemetry** | `GET /v1/route/{routeName}/qcamera.m3u8`, `GET /v1/route/{routeName}/files`, `GET /v1/route/{routeName}/segments`, `GET /v1/route/{routeName}/qlog`, `GET /connectdata/download/{dongleId}/{routeId}/{fileType}`, `/connectdata/.../{coords.json,events.json,sprite.jpg}` | HLS video playback (`qcamera.m3u8`), timeline scrubbing with `sprite.jpg`, route map (`coords.json`), event markers (`events.json`), raw file listing & MP4 downloads, Cap'n Proto `qlog` event inspector |
| **User Management** | `GET /v1/devices/{dongleId}/users`, `POST .../add_user`, `POST .../del_user` | Shared access management (grant/revoke per device) |
| **Athena (Live RPC)** | `POST /{dongleId}`, `POST /ws/{dongleId}`, `GET /v1/devices/{dongleId}/athena_offline_queue`, `GET /v1/devices/{dongleId}/bootlogs`, `GET /v1/devices/{dongleId}/cloudlogs`, `GET /connectdata/bootlog/...` | Remote device RPC (`getVersion`, `getNetworks`, `getSimInfo`, `listUploadQueue`, `takeSnapshot`, `reboot`, `uploadFilesToUrls`, etc.), offline queue viewer, bootlog & cloudlog viewer |
| **Navigation** | `GET/PUT/DELETE /v1/navigation/{dongleId}/locations`, `GET/DELETE .../next`, `POST .../set_destination`, `POST .../clear_destination`, `POST .../set_favorite` | Map search/pinning, saved locations & favorites, send/clear destination on device |
| **WebRTC (Optional)** | `GET /v1/ice_servers`, `GET /v1/me/turn` | Live camera streaming / remote view (if supported by devices) |
| **Admin (Superuser)** | `GET /v1/admin/stats`, `GET /v1/admin/devices`, `GET /v1/admin/users`, `GET /v1/admin/cloudlogs` | Superuser dashboard gated on `Profile.superuser` |

---

## 2. Recommended Stack

- **Framework:** Vue 3 (`<script setup lang="ts">`) + TypeScript + Vite (SPA — matches client-side JWT auth, HLS streaming, maps, and static hosting)
- **Package manager:** `npm` (with committed `package-lock.json`)
- **Routing:** Vue Router 4
- **Client state:** Pinia (auth session, active UI preferences such as units & theme)
- **Server state:** TanStack Vue Query (`@tanstack/vue-query`) (caching, polling for device location/athena status, optimistic updates for preserve/alias/locations)
- **API client & types:** Generated directly from `https://api-test.muuga.casa/openapi.json` via `openapi-typescript` + `openapi-fetch` (single source of truth, zero hand-written DTO drift)
- **Styling & UI:** Tailwind CSS + **`shadcn-vue`** (Reka UI headless primitives + `lucide-vue-next` icons, copied into `src/components/ui/`), minimal UI inspired by `commaai/connect`, **dark mode by default** with a user-selectable light mode
- **Media:** `hls.js` for `/v1/route/{routeName}/qcamera.m3u8` (with native Safari fallback)
- **Maps:** **MapLibre GL JS** (`maplibre-gl`) with **OpenFreeMap** vector tiles (dark/light styles matching theme preference, e.g., `https://tiles.openfreemap.org/styles/dark` / `positron`, configurable via `VITE_MAP_STYLE_URL` and shared across web, iOS, and Android) for route polylines (`coords.json`), device location, and navigation destination picker

---

## 3. Proposed Monorepo Structure

```text
connect-frontend/
├── openapi/                  # Shared OpenAPI 3.1 snapshot + codegen scripts
├── apps/
│   ├── web/                  # Vue 3 + Vite + TS + shadcn-vue SPA (Phases 1–4)
│   │   ├── src/
│   │   │   ├── api/
│   │   │   │   ├── schema.d.ts   # Generated from ../../openapi/openapi.json
│   │   │   │   ├── client.ts     # openapi-fetch client + auth header & 401 handling
│   │   │   │   └── queries/      # TanStack Vue Query composables per domain
│   │   │   ├── stores/           # Pinia stores (auth, preferences: units & theme)
│   │   │   ├── router/           # Vue Router routes & navigation guards
│   │   │   ├── components/
│   │   │   │   ├── ui/           # shadcn-vue primitives (Dialog, AlertDialog, Sheet, Table, etc.)
│   │   │   │   └── ...           # Shared UI shell, video player, map, timeline (.vue)
│   │   │   ├── views/            # Dashboard, Drives, RouteDetail, Device, Nav, Logs, Admin, Settings, Jwt
│   │   │   └── lib/              # Route name parsing, units (mi/km, m/s), formatting
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   └── vite.config.ts
│   ├── ios/                  # Swift 6 + SwiftUI + CarPlay (Phases 5–6)
│   └── android/              # Kotlin + Jetpack Compose + Android Auto (Phases 5–6)
├── .github/workflows/        # Path-filtered CI per app (web, ios, android)
├── .pre-commit-config.yaml   # Shared repo-wide pre-commit hooks
├── AGENTS.md
├── PLAN.md
└── SPEC.md
```

---

## 4. Phased Implementation Plan

### Phase 1 — Foundation & Auth
1. Scaffold project (Vite + Vue 3 + TS + Vue Router + Pinia + Tailwind + `shadcn-vue` + TanStack Vue Query).
2. Add OpenAPI codegen script (`openapi-typescript`) pulling from `api-test.muuga.casa/openapi.json` (or local snapshot) into `src/api/schema.d.ts`.
3. Build `api/client.ts` with configurable `VITE_API_BASE_URL` (default `https://api-test.muuga.casa`), `Authorization: JWT <token>` interceptor, and 401 redirect.
4. Implement GitHub OAuth flow (`/v2/auth/h/redirect` → callback handler calling `/v2/auth`), logout (`POST /auth/logout`), Vue Router auth guards, the `/jwt` copy-token helper view, and a **minimal dev-only pasted-JWT login** (gated on `import.meta.env.DEV` / `VITE_ALLOW_DEV_JWT=true`) using tokens from `https://connect-test.muuga.casa/jwt`.
5. Build app shell: sidebar/top bar with user profile (`/v1/me`), device selector (`/v1/me/devices`), **User Settings** view/menu (metric/imperial units + dark/light theme defaulting to dark, persisted locally in Pinia), and responsive layout.

### Phase 2 — Device Dashboard & Drives (Core MVP)
1. **Device Overview:** driving stats (`/v1.1/devices/{dongleId}/stats`), device metadata & online status (`last_athena_ping`), last GPS location map (`/v1/devices/{dongleId}/location`), alias editing (`PATCH`).
2. **Route List / Timeline:** paginated/date-filtered routes via `routes_segments` and `routes` (plus `preserved` filter), route metadata badges, quick preserve/delete actions.
3. **Route Detail View:**
   - HLS road camera player (`qcamera.m3u8` via `hls.js`)
   - Segment scrubber with `sprite.jpg` thumbnails & `events.json` markers
   - Synchronized route map from `coords.json`
   - Route actions: preserve/unpreserve, rename/update, share link (`share_signature`), MP4 download (`/connectdata/download/...`), delete
   - Raw files list (`/v1/route/{routeName}/files`) and segment breakdown (`/v1/route/{routeName}/segments`)

### Phase 3 — Logs, Telemetry & Device Management
1. **Decoded `qlog` Inspector:** interactive event viewer backed by `GET /v1/route/{routeName}/qlog` (`segment`, `event`, `limit`, `offset`).
2. **Athena Console:** typed JSON-RPC action panels (version, network/SIM info, upload queue, snapshot, reboot, firehose toggle) + offline queue viewer.
3. **Bootlogs & Cloudlogs:** list/filter/download bootlogs and live-refresh device cloudlogs.
4. **Device Users & Danger Zone:** list/add/remove shared users (`add_user`/`del_user`), unpair device, delete all device data.

### Phase 4 — Navigation, Admin & Extras
1. **Navigation:** saved locations CRUD (`locations`), favorite toggling, destination search/picker (`set_destination`, `clear_destination`), active next destination display.
2. **Admin Panel** (visible only when `Profile.superuser === true`): platform stats, all devices, all users, global cloudlogs.
3. **Optional WebRTC Live View:** integrate `/v1/ice_servers` + `/v1/me/turn` if live camera streaming is desired.

### Phase 5 — Native Mobile Apps (iOS & Android): Video Playback While Stopped
Target the same `connect-backend API` v2.0.0 OpenAPI 3.1 spec (shared `openapi/openapi.json` snapshot):
- **Primary focus:** Smooth, native **video playback while parked/stopped** (route browsing, HLS `qcamera.m3u8` streaming, scrubbing with thumbnail previews, route map sync, preserve/share/delete, and device switcher).
- **iOS (`apps/ios`):** Swift 6 + SwiftUI + `swift-openapi-generator` + `AVPlayer` (native HLS) + **MapLibre Native iOS** (shared style URL with web/Android) + Keychain for JWT storage + `ASWebAuthenticationSession` for GitHub OAuth.
- **Android (`apps/android`):** Kotlin + Jetpack Compose + Retrofit/Ktor with OpenAPI Generator + Media3 `ExoPlayer` (HLS playback) + **MapLibre Native Android** (shared style URL with web/iOS) + Android Keystore-backed storage for JWT + Custom Tabs / App Links for GitHub OAuth.
- **Safety & offline UX:** Prompt/gate against viewing video while driving (and keep background audio/PiP opt-in only); cache recent route metadata locally for quick browsing while stopped.

### Phase 6 — Future: Navigation, CarPlay & Android Auto
Deferred until the navigation experience matures:
- **Navigation handoff (phone + in-car):** Saved/favorite locations CRUD, parked car location, and send/clear active destination on the openpilot device (`/v1/navigation/{dongleId}/*`).
- **Apple CarPlay (`CPTemplateApplicationScene`):** Request a dedicated CarPlay entitlement for this app's Bundle ID (Navigation / Driving Task category; note: existing CarPlay entitlements are scoped per app/category and cannot simply be reused across unrelated Bundle IDs). Focus on distraction-safe templates (`CPListTemplate` / `CPMapTemplate`) for destination handoff and glanceable device status.
- **Android Auto (`androidx.car.app` Car App Library):** Follow Play Store **Navigation / POI / IoT** distraction-optimization rules (`ListTemplate`, `PlaceListMapTemplate`, `PaneTemplate`).
- **Video policy note:** Both CarPlay and Android Auto restrict video playback heavily (strictly prohibited while moving); keep recorded drive video playback on the phone/tablet while stopped unless an approved parked-video policy applies at implementation time.

---

## 5. UI/UX Best Practices

Design principles tailored to a driving-telemetry, video-playback, and device-management app:

### Visual Design & Readability
- **Minimal `commaai/connect`-inspired UI, dark by default:** Use a clean neutral dark palette by default (with a **dark/light theme setting** in User Settings, syncing both `shadcn-vue` CSS tokens and the OpenFreeMap map style) so road-camera video and map overlays stand out; keep semantic accent colors reserved for status (online/offline, preserved, errors, driving events).
- **Typography for telemetry:** Use `font-variant-numeric: tabular-nums` for speeds, distances, durations, timestamps, and segment counters so values don't jitter during updates or playback. Use a monospace font for `dongle_id`, route names, JSON/RPC payloads, and `qlog` data.
- **Scannable hierarchy:** Surface the key drive facts first (date/time, duration, distance, route preview/status) and tuck raw metadata (`serial`, `init_logmonotime`, `public_key`, raw log URLs) behind collapsible sections or detail tabs.

### Information Architecture & Navigation
- **URL as source of truth:** Encode active `dongleId`, `routeName`, `segment`, playback timestamp (`?t=`), and list filters (e.g., preserved-only, date range) in the URL so views are shareable, bookmarkable, and browser Back/Forward works naturally.
- **Always-visible device context:** Keep a compact device switcher in the shell header/sidebar showing alias, `dongle_id`, and live connectivity dot derived from `last_athena_ping` (with relative time tooltip).
- **Progressive disclosure:** Keep the primary workflow uncluttered (Dashboard → Drives → Route Detail). Place power-user tools (`qlog` inspector, Athena RPC console, bootlogs, cloudlogs) in dedicated tabs/routes; show Admin only when `Profile.superuser` is `true`.

### Video Player, Timeline & Map UX
- **Synchronized triad:** Keep the HLS player (`qcamera.m3u8`), timeline scrubber, and route map (`coords.json`) locked to a single playback time cursor. Clicking the map or an event marker seeks the video; scrubbing updates the map marker.
- **Responsive scrubbing & previews:** Show `sprite.jpg` hover previews along the scrubber, render color-coded `events.json` markers with a legend, and support keyboard shortcuts (`Space` play/pause, `←`/`→` or `J`/`L` skip, `F` fullscreen, `M` mute).
- **Graceful media handling:** Reserve fixed aspect-ratio containers (`16:9` / device ratio) to prevent layout shift (CLS). Clearly distinguish buffering, missing/not-yet-uploaded segments, and fatal HLS/CORS errors with retry actions.
- **Clear spatial indicators:** Auto-fit route map bounds on load, display GPS accuracy/age on the device location pin so users never mistake a stale location for live tracking, and keep map controls minimal and non-overlapping.

### Loading, Empty, Error & Feedback States
- **Layout-matched skeletons:** Use skeleton placeholders for route cards, stats, and metadata instead of blocking full-page spinners.
- **Optimistic & reversible actions:** Update preserve/unpreserve, alias edits, and navigation favorites optimistically with inline toast confirmation and automatic rollback on failure.
- **Actionable empty states:** Provide clear guidance when a user has no paired devices, no routes in the selected date window, or no preserved routes (with one-click filter reset).
- **Clear error taxonomy:** Differentiate auth expiry (prompt re-login cleanly without losing the return URL), offline device (explain Athena requests will queue in `athena_offline_queue`), and API/network errors (surface status + retry button).

### Safety, Permissions & Accessibility
- **Guard destructive actions:** Require explicit confirmation dialogs for route deletion and device unpairing; require typing the `dongle_id` or route name for irreversible actions like `DELETE /connectdata/delete/{dongleId}`.
- **Permission clarity:** Disable or hide write actions when `Device.is_owner` is `false`, with a brief explanation (read-only shared access).
- **Accessibility & keyboard support:** Meet WCAG AA contrast, provide visible focus rings, add `aria-label` to all icon-only controls (preserve star, download, play/pause, delete), label form inputs, and respect `prefers-reduced-motion`.
- **Responsive & touch-friendly:** Collapse the sidebar on small screens, stack video/timeline/map cleanly on mobile viewports, and ensure scrubber/button hit targets are at least `40–44px` on touch devices.

### Perceived Performance
- **Code-split heavy views:** Lazy-load `hls.js`, MapLibre GL JS, and the `qlog` inspector so the login screen and dashboard load quickly.
- **Handle large datasets:** Paginate or virtualize long route lists, cloudlogs, and `qlog` event streams; debounce search, filter, and rapid scrubber inputs.
- **Cache smartly:** Use TanStack Query stale-times appropriately (longer for completed routes/coords/events, shorter polling for live device location/Athena ping).

---

## 6. CI/CD Pipeline (GitHub Actions)

Single workflow (`.github/workflows/ci.yml`) with least-privilege `permissions:` and pinned action versions:

```text
lint ──┐
trivy ─┼──> build ──> publish-image (main / tags only)
test ──┘
```

| Stage | Trigger | Checks / Output |
| --- | --- | --- |
| **1. Lint** | PR & push | `eslint`, `vue-tsc --noEmit`, and format check (fail on warnings/errors) |
| **2. Trivy (FS & secrets)** | PR & push | `aquasecurity/trivy-action` filesystem scan (`vuln,secret,misconfig`) failing on `HIGH,CRITICAL` with SARIF upload to GitHub Security tab |
| **3. Unit Tests** | PR & push | `vitest run` (formatting, route-name parsing, URL/redirect validation, Pinia stores, API client/auth helpers) |
| **4. Build** | After lint + trivy + test | `vite build`, verify bundle size against the `≤ 250 KB` gzipped initial-JS target, upload `dist/` artifact |
| **5. Publish Image** | `main` & version tags (`v*`) | Build multi-stage Docker image (build stage → hardened unprivileged nginx/caddy serving SPA with `SPEC.md` security headers), run Trivy **image** scan (`HIGH,CRITICAL`), push to GHCR (`ghcr.io/<owner>/connect-frontend`) with `sha`/semver/`latest` tags |

### Pre-Commit Hooks
Keep commits clean locally using `.pre-commit-config.yaml` (or `lefthook` / `husky` + `lint-staged`), keeping checks fast so devs don't bypass them:
- **Hygiene:** trailing whitespace, EOF newline, valid JSON/YAML, block large files, prevent committing `.env*` / private keys.
- **Secrets:** lightweight secret scan (e.g., `gitleaks` or `trivy fs --scanners secret`).
- **Lint & Format:** `eslint --fix` + formatter on staged files.
- **Typecheck:** `vue-tsc --noEmit` (or on `pre-push` if too slow as the repo grows).
- **Unit Tests:** `vitest related --run` for changed files (full suite runs in CI).

### Container & CI Notes
- Use a multi-stage `Dockerfile` (non-root static server, SPA fallback to `index.html`, immutable cache headers for hashed assets, `no-cache` for `index.html`, and CSP / `X-Content-Type-Options` / `Referrer-Policy` / `Permissions-Policy` headers).
- Support runtime-configurable `API_BASE_URL` (or build-time `VITE_API_BASE_URL` clearly documented as public non-secret config).
- Keep `packages: write` scoped strictly to the `publish-image` job.
- **Mobile CI (Phases 5–6):**
  - **iOS:** separate workflow on `macos-*` runners (`xcodebuild` lint/test/archive, Fastlane/TestFlight publish on tags).
  - **Android:** separate workflow on `ubuntu-latest` (`./gradlew ktlintCheck detekt testDebugUnitTest bundleRelease`, Trivy scan, Play Internal Testing publish on tags).

---

## 7. Verification Plan

- Typecheck (`vue-tsc --noEmit`) + lint + unit tests (`vitest run`) + production build (`vite build`) on each phase.
- Verify CORS and OAuth redirect allowlist behavior against `https://api-test.muuga.casa` (when testing full OAuth flow).
- Smoke-test authenticated flows (profile, devices, routes, HLS playback, qlog pagination) against the test API.

---

## 8. Confirmed Decisions

1. **Scope for v1:** Phase 1 + Phase 2 (Auth + Device Dashboard + Route List/Playback/Map) first, then iterate into Phases 3–6.
2. **Tech stack:** **Vue 3 + Vite + TypeScript + Vue Router + Pinia + TanStack Vue Query + Tailwind + `shadcn-vue` + `npm`**.
3. **Local dev auth:** Minimal local dev with dev-only pasted JWT from `https://connect-test.muuga.casa/jwt`.
4. **Maps:** **MapLibre + OpenFreeMap** across web, iOS, and Android (configurable style URL).
5. **Visual style & settings:** Minimal UI inspired by `commaai/connect`, **dark by default** with **dark/light theme** and **metric/imperial units** selectable in User Settings.
6. **Monorepo layout:** `apps/web`, `apps/ios`, `apps/android` sharing `openapi/`, `.pre-commit-config.yaml`, and path-filtered `.github/workflows/`.
7. **CarPlay / Android Auto entitlement:** Apple Developer account available (prior CarPlay Parking entitlement experience); request a dedicated entitlement for this app's Bundle ID in Phase 6.
