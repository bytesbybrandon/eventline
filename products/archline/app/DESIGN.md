# Design

A technical drawing: ink on paper in the workspace, a white-on-blue blueprint for the site.
This file says what the choices are and why.
The values live in [src/styles/theme.css](src/styles/theme.css) (colours, fonts, diagram) and [tailwind.config.ts](tailwind.config.ts) (named sizes), and those win if this file disagrees.

## Colour

- **Light only.** The page declares `color-scheme: light`, so form controls stay light when the system prefers dark.
- **Workspace:** ink on paper, with one blue for actions, selection and focus.
- **Status:** amber (`trace`) marks what an eventline name stands for and warnings, green (`added`) marks what a change did, and red (`destructive`) marks errors.
  Each comes with text or an icon, never colour alone.
- **Node kinds** each have a colour for their stripe and icon, always beside the name of the kind.
- **Blueprint sheets** (`.al-sheet`) redefine the same variables as white on blue, so components inside use `foreground` and `primary` as usual.
  Yellow, the correction pencil, marks what a demand added.

## Type

| Family | Used for |
|---|---|
| IBM Plex Sans | The workspace |
| IBM Plex Mono | Names, code and diagram labels |
| Archivo | The site and docs |

The fonts are served from [public/fonts](public/fonts) with their OFL licenses; the app asks no other host for them.
Text is never smaller than `text-2xs` (11 px at the default size), outside the diagram, which can be zoomed.

## Shape and space

- Rounded corners everywhere: `rounded-xl` for controls, `rounded-2xl` for cards.
- Tailwind's scale for sizes.
  A size of our own gets a name in `tailwind.config.ts`, such as `w-drawer`.
- Phones first.
  The workspace shows the diagram, with the panels as drawers.
  Controls grow to 44 px on touch screens.

## The diagram

- Arrows point the way the data moves.
  A dashed line is pulled by the receiver.
- Columns follow a request: clients, entry, services, queues and caches, stores, read models and workers.

## Motion

Motion shows a change: a part arriving, a revision being circled, traffic moving.
It stops when the system asks for reduced motion.
Motion that keeps going always has a control to stop it: `PauseButton` on the site, the Animate switch in the workspace.
Both use `use-animate-preference`, so one choice holds everywhere.

## Accessibility

WCAG 2.2 AA is the target.
Every page starts with a skip link, everything works from the keyboard, and the Trace panel lists the diagram as text.
[e2e/accessibility.spec.ts](e2e/accessibility.spec.ts) checks each page and panel.

## How it is kept

`eslint.config.js` rejects raw colours, `white` and `black` classes, pixel sizes in components, and an `href` that starts with `/` and so skips the base path.
Files in `src/components/ui` come from shadcn/ui and are left as generated.
