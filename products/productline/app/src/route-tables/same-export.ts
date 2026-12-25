// tsc reads @/route-table as the archline table (tsconfig.app.json), so this fails the typecheck
// when the tables stop exporting the same thing (spec 071 research R2). Nothing imports this file.
import type { RouteTable as Archline } from "./archline";
import type { RouteTable as Productline } from "./productline";
import type { RouteTable as Frontline } from "./frontline";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const sameExport: Same<typeof Archline, typeof Productline> = true;
export const sameFrontline: Same<typeof Archline, typeof Frontline> = true;
