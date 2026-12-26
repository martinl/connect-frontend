# AGENTS.md

Instructions for AI coding agents working in `connect-frontend`.

## Project Overview

- **Purpose:** Monorepo for the self-hosted openpilot Connect clients targeting `connect-backend API` v2.0.0:
  - `apps/web/` — Vue 3 web SPA (Phases 1–4)
  - `apps/ios/` — Swift 6 + SwiftUI + future CarPlay (Phases 5–6, video playback while stopped first)
  - `apps/android/` — Kotlin + Jetpack Compose + future Android Auto (Phases 5–6, video playback while stopped first)
- **OpenAPI Spec:** `https://api-test.muuga.casa/openapi.json` (OpenAPI 3.1.0, 61 paths, 44 schemas), shared under `openapi/`.
- **Source of Truth Docs:**
  - [PLAN.md](./PLAN.md) — architecture, monorepo layout, phased roadmap, UI/UX best practices, CI/CD & pre-commit
  - [SPEC.md](./SPEC.md) — user stories (`US-*`), functional requirements (`FR-*`), non-functional requirements (`NFR-*`), OWASP ASVS Level 1 security requirements (`SEC-ASVS-*`)

## Web Stack & Conventions (`apps/web`)

- **Framework:** Vue 3 (`<script setup lang="ts">`) + Vite + TypeScript (`strict: true`)
- **Package Manager:** `npm` (commit `package-lock.json`)
- **Routing:** Vue Router 4 (`apps/web/src/router/`)
- **Client State:** Pinia (`apps/web/src/stores/`) for auth session and User Settings (metric/imperial units, dark/light theme defaulting to dark)
- **Server State:** TanStack Vue Query (`@tanstack/vue-query`) in `apps/web/src/api/queries/`
- **API Client:** Generated types via `openapi-typescript` → `apps/web/src/api/schema.d.ts`, consumed through `openapi-fetch` in `apps/web/src/api/client.ts`. Do **not** hand-write duplicate backend DTO interfaces.
- **Styling & UI:** Tailwind CSS + `shadcn-vue` (`apps/web/src/components/ui/`), minimal `commaai/connect`-inspired UI, **dark by default** with user-selectable light theme. Use `tabular-nums` for dynamic telemetry/timestamps and monospace for `dongle_id`, route names, logs, and JSON.
- **Media & Maps:** Lazy-load `hls.js`, **MapLibre GL JS + OpenFreeMap** (`https://tiles.openfreemap.org/styles/dark` / `positron`, configurable via `VITE_MAP_STYLE_URL`), and the `qlog` inspector so the initial bundle stays lean (`≤ 250 KB` gzipped target).

## Monorepo Layout

```text
openapi/                  # Shared OpenAPI 3.1 snapshot + codegen scripts
apps/web/                 # Vue 3 + Vite + TS + shadcn-vue SPA
apps/ios/                 # Swift 6 + SwiftUI + CarPlay (future)
apps/android/             # Kotlin + Jetpack Compose + Android Auto (future)
.github/workflows/        # Path-filtered CI (lint, trivy, unit tests, build, publish-image)
.pre-commit-config.yaml   # Shared repo-wide pre-commit hooks
```

## Security Rules (OWASP ASVS Level 1)

Always enforce these when writing code (full list in [SPEC.md](./SPEC.md#6-security-requirements--owasp-asvs-level-1-sec-asvs)):

- **No unsafe HTML/eval:** Never use `v-html`, `innerHTML`, `eval`, or `new Function`.
- **No secrets in frontend:** Never commit secrets or put sensitive values in `VITE_*` env vars (they are exposed in the client bundle).
- **Safe logging:** Never log JWTs, OAuth codes, `share_sig`, emails, or precise GPS coordinates to `console.*` or telemetry.
- **Auth & redirects:** Strip OAuth `code`/`state` from the URL immediately after exchange; validate post-login redirect paths to be same-origin relative (`/` and not `//`); gate pasted-JWT login strictly to dev (`import.meta.env.DEV` / `VITE_ALLOW_DEV_JWT=true`); wipe auth state and TanStack Query cache on logout and `401`.
- **External links & URLs:** Validate dynamic URLs against `https:` (allow `http:` only for local dev); add `rel="noopener noreferrer"` on `target="_blank"`.
- **Permissions & destructive actions:** Gate write UI on `Device.is_owner` and admin UI on `Profile.superuser`. Require explicit confirmation dialogs (`AlertDialog`) for deletes/unpair/reboot (and typed confirmation for `DELETE /connectdata/delete/{dongleId}`).
- **CSP:** Keep `https://tiles.openfreemap.org` (and `worker-src` for MapLibre GL) in the deployment CSP allowlist alongside the API origin.

## UX & Accessibility Rules

- Keep active `dongleId`, `routeName`, `segment`, playback timestamp (`?t=`), and filters in the URL.
- Use layout-matched skeletons (avoid CLS), optimistic updates with rollback for preserve/alias/favorites, and clear empty/offline/error states.
- Meet WCAG 2.1 AA: proper contrast in both dark and light themes, visible focus rings, `aria-label` on icon-only buttons, keyboard controls for video player/modals, and `prefers-reduced-motion`.

## Workflow, CI & Verification

- Keep changes scoped to the current phase/task in `PLAN.md`.
- CI runs: `lint` (`eslint` + `vue-tsc --noEmit`), `trivy` (FS + secrets + image), `unit tests` (`vitest run`), `build` (`vite build`), and `publish-image` (GHCR on `main`/tags).
- Before finishing code changes, run typecheck (`vue-tsc --noEmit`), lint, unit tests (`vitest run`), and build (`vite build`) in `apps/web/` once configured.
- When backend API endpoints change, refresh `openapi/openapi.json` and regenerate client types before updating queries/views.
- Commit lockfiles and avoid adding unnecessary dependencies.
