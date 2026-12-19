# Exposphere Admin — Administration Application

The separate administration application for authorised ExpoSphere staff: sign-in, enquiries and (for ADMIN) user accounts (Phase 4).

Built with Next.js 16, React 19, TypeScript and Tailwind CSS 4. Part of the ExpoSphere workspace, alongside
the public website (`Exposphere-web`, port 3000) and the Spring Boot API (`Exposphere-Backend-Java`, port 8080).

> Next.js 16 differs from earlier versions. Before changing Next.js code, read the bundled guides in
> `node_modules/next/dist/docs/` (see `AGENTS.md`).

## Prerequisites

- Node.js 24 LTS (24.15 or later in the 24 line); npm comes with it.

## Install

```powershell
npm install
```

## Run

```powershell
npm run dev
```

Opens on http://localhost:3001. The port is set in the `dev` and `start` scripts in `package.json`.

## Configuration

Copy `.env.example` to `.env.local` (git-ignored) before the first run:

```powershell
Copy-Item .env.example .env.local
```

| Variable | Example | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8080` | Yes | Backend base URL (no trailing slash, no `/api/v1`). Built into the browser bundle: never put secrets in `NEXT_PUBLIC_` variables. |
| `NEXT_PUBLIC_WEBSITE_URL` | `http://localhost:3000` | No | Public website address, used by "Preview on the website" in the project editor. |
| `API_PROXY_TARGET` | (unset) | No | Hosted demo only: backend address. The admin forwards `/api/v1` and `/media` to it; set `NEXT_PUBLIC_API_BASE_URL` to the admin's own address. Server-side, read at build time. |

It is read only in [`src/lib/config.ts`](src/lib/config.ts); a missing or invalid value gives a clear error.

## Sign-in and security (4.3)

- Accounts are created on the backend: the first ADMIN with the backend's `create-admin` command (backend README), the
  rest on the Users page. New accounts get a temporary password that must be changed at the first sign-in.
- The backend's session cookie `EXPOSPHERE_SESSION` is sent with every API call (`src/lib/admin-api.ts`, with the CSRF
  token for changes). `src/proxy.ts` sends visitors without that cookie to `/sign-in`; every page also asks the backend
  (`/auth/me`), which decides. Locally the cookie is shared because cookies ignore ports; in production admin and API
  must share the cookie's domain (Phase 7).
- Every page: `noindex`, `Cache-Control: no-store`, no framing, no referrer, and a content security policy in
  production builds (`src/lib/security-headers.ts`, `next.config.ts`).
- UI primitives in `src/components/ui` are copies of the web app's: edit them there first, then copy them here.
  `identical.test.ts` fails while the copies differ (it runs when `exposphere-web` sits next to this folder).

## Content screens (5.3)
- **Projects:** list in website order (filters; ADMIN reorders with Move up / down / to position), editor with the
  case-study sections, cover and image pickers from the media library, related services and projects, the client
  permission record, a "Before publishing" checklist and the workflow steps the backend allows (STAFF submits for
  review; ADMIN approves, publishes, unpublishes, archives, deletes offline projects). Preview opens a signed
  30-minute link on the website.
- **Gallery:** add images from the library, category, linked project, featured, permission record, workflow steps,
  order and removal (ADMIN). A live image is unpublished before it changes.
- **Media:** upload (several files, progress per file), alt text, caption, credit, stock flag, delete.
- **Publishing a project, step by step (staff guide, draft):**
  1. *Media:* upload the photos and give each one alt text (what the picture shows) and the photographer's credit.
     Mark stock photos as stock: they cannot be published as ExpoSphere work.
  2. *Projects → New project:* title, address (slug), category, short description, the case-study sections you have,
     cover and photos, related services, and the client's permission (who agreed, when, how).
  3. *Preview on the website* (a link valid for 30 minutes), then *Submit for review*.
  4. An ADMIN checks "Before publishing", then *Approve* and *Publish*. The website shows it within 5 minutes (Our
     Work, its service pages and, if featured, the homepage). Our Work appears once 3 projects are published, the
     Gallery once 12 images are.
  5. Later edits stay private until published again; *Unpublish* takes it off the website.
- The E2E spec `e2e/content.spec.ts` uploads one test image and takes one test project through the workflow on the
  development backend, then deletes both (also after a failed run).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3001 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3001 |
| `npm run lint` | ESLint |
| `npm test` | Unit tests once (Vitest + React Testing Library) |
| `npm run test:watch` | Unit tests in watch mode |
| `npm run test:e2e` | Browser tests (Playwright): builds and serves the app on 3001 against a running backend |

### Browser tests

1. Start a backend for the tests on port 8081 (so it does not clash with one on 8080), from the backend folder, with its
   `.env` loaded: `SERVER_PORT=8081 java -jar target/exposphere-backend-0.0.1-SNAPSHOT.jar`.
2. Create two fake accounts with the backend's `create-admin` command (`--role=ADMIN` and `--role=STAFF`, `example.com`
   addresses) and put them in `.env.e2e.local` (git-ignored, never commit it):
   `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_STAFF_EMAIL`, `E2E_STAFF_PASSWORD`.
3. `npm run test:e2e`. Without `.env.e2e.local` the tests are skipped. `E2E_API_BASE_URL` changes the backend address.

Tests sit next to the code they test, named `*.test.tsx`.

## Styling and design tokens

- Brand tokens live in [`src/styles/tokens.css`](src/styles/tokens.css), imported by `src/app/globals.css`.
- **Do not edit it here.** The master copy is `exposphere-web/src/styles/tokens.css`; copy it over after changing it there.
  `src/styles/tokens.test.ts` is copied the same way.
- Fonts: Manrope (headings) and Inter (body) via `next/font/google`. Token usage and colour rules: see the web README.
