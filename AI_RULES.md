# AI Rules

This repository is an npm workspace monorepo, not a single React app.
[AGENTS.md](AGENTS.md) holds the repository rules and says what to read before each kind of change; read it first.

## Tech stack

- **Monorepo**: npm workspaces covering `products/*`, `products/productline/app` and `packages/*`.
- **eventline** (`products/eventline`): a plain JavaScript (CommonJS) parser, diagram renderer and `eventline-axi` CLI, plus a static site in `site/`.
- **archline engine** (`products/archline`): plain JavaScript ES modules on Node 22 or later, with a pure domain core.
- **archline app** (`products/productline/app`): React 19 and TypeScript, built with Vite.
- **App UI**: Tailwind CSS 3, shadcn/ui on Radix UI primitives, and lucide-react icons.
- **App routing**: React Router 6, served below a base path on GitHub Pages.
- **Shared kernel** (`packages/kernel`): `@productline/kernel`, pure CommonJS code that also runs in the browser.
- **Docs site** (`docs-site`): Astro with Starlight, outside the npm workspaces.
- **Tests**: Node's built-in test runner for the packages, Playwright with axe for the app.
- **No backend**: there is no server, database, authentication or AI provider.

## Which library to use

| Need | Use | Do not use |
|---|---|---|
| App UI controls | shadcn/ui components in `app/src/components/ui/` | Another component library |
| App styling | Tailwind classes with the tokens in `app/src/styles/theme.css` | CSS-in-JS, hex colors, `bg-white` or `text-black`, pixel values such as `w-[13px]` |
| Conditional class names | `cn` from `@/lib/utils` | String concatenation |
| Component variants | `class-variance-authority` | Hand-written variant maps |
| Icons | `lucide-react` | Another icon package |
| Toasts | `toast` from `sonner` | The Radix toast files for new code |
| App routing | `react-router-dom`, with `Link` for internal links | An `href` that starts with `/`, which skips the base path |
| App state | React hooks in `app/src/hooks/` | A state management library |
| App access to the engine | `@/lib/archline`; for storage, sharing and the engine instance, the hooks | Importing `archline` directly in components |
| Parsing eventline models | `eventline-axi` | A copied or second parser |
| Extensions, diagnostics and ids | `@productline/kernel` | A copy inside a product |
| eventline CLI commands | `commander` | Another argument parser |
| Package tests | `node:test` and `node:assert` | Jest or Vitest |
| App browser tests | `@playwright/test`, with `@axe-core/playwright` for accessibility | Cypress or another runner |

## App rules

These paths are inside `products/productline/app/`.

- Keep each build's routes in `src/route-tables/` (`archline.tsx` and `productline.tsx`), and add every new route to `src/routes.ts` too.
- Put pages in `src/pages/`, components in `src/components/`, hooks in `src/hooks/` and helpers in `src/lib/`.
- In archline's build the landing page is `src/pages/Landing.tsx` (`/`), and the workspace is `src/pages/Index.tsx` (`/app`).
- productline's build (`vite build --mode productline`) has one page, `src/pages/Project.tsx` (`/`).
- Do not edit the generated files in `src/components/ui/`; wrap them in a new component instead.
- Only the shadcn/ui components present in that folder are installed, so check before importing one.
- Read `DESIGN.md` before changing how the app looks.

## Boundaries

- Products share code only through package names, never by path into another package.
- `products/eventline/lib/index.js` and everything it loads must stay free of file system and network access.
- `products/archline/src/domain/` must have no I/O, clock or randomness, and may import only `@productline/kernel`.
- Return archline business errors as typed results; do not throw them.

## Dependencies

- Prefer what is already installed, and Node built-ins in the packages and scripts.
- The archline engine may have only `eventline-axi` and `@productline/kernel` as runtime dependencies, pinned to exact versions.
- The app must pin the same `eventline-axi` version as the engine.

## Before finishing

- Run `npm test` from the root.
- For app changes, also run `lint`, `typecheck` and `e2e` in `products/productline/app`.
- After changing `products/eventline/lib/` or its examples, run `node products/eventline/scripts/build-site.js`.
- Write docs with one sentence per line and no em dashes.
