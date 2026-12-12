# Exposphere Admin — Administration Application

The separate administration application for authorised ExpoSphere staff. It currently contains only the foundation page; admin features arrive in Phase 4.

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

It is read only in [`src/lib/config.ts`](src/lib/config.ts); a missing or invalid value gives a clear error.
The admin app makes no API calls yet (Phase 4).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3001 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3001 |
| `npm run lint` | ESLint |
| `npm test` | Unit tests once (Vitest + React Testing Library) |
| `npm run test:watch` | Unit tests in watch mode |

Tests sit next to the code they test, named `*.test.tsx`.

## Styling and design tokens

- Brand tokens live in [`src/styles/tokens.css`](src/styles/tokens.css), imported by `src/app/globals.css`.
- **Do not edit it here.** The master copy is `exposphere-web/src/styles/tokens.css`; copy it over after changing it there.
  `src/styles/tokens.test.ts` is copied the same way.
- Fonts: Manrope (headings) and Inter (body) via `next/font/google`. Token usage and colour rules: see the web README.
