import { createArchline, systemClock, uuidv7Ids, type Archline } from "archline-axi";

/** Builds the engine with its real clock and ids. Called once, in main.tsx; views get it from `useEngine`. */
export const createEngine = (): Archline => createArchline({ clock: systemClock, ids: uuidv7Ids });
