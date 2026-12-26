/// <reference types="vite/client" />

// archline's address from pages.json, set by vite.config.ts in both builds (spec 071 FR-050).
declare const __ARCHLINE_BASE__: string;
declare const __EVENTLINE_BASE__: string;
// What frontline-axi prints for `help` and `--version`, in frontline's build only (spec 077).
declare const __FRONTLINE_HELP__: string;
declare const __FRONTLINE_VERSION__: string;
