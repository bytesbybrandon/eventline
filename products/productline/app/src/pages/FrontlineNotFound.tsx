import { Link, useLocation } from "react-router-dom";

/**
 * A path below frontline's address that is not a page, in frontline's look (spec 075 Edge Cases).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
const FrontlineNotFound = () => (
  <main id="content" className="fl-missing">
    <h1>This page isn't on the board.</h1>
    <p>
      <code>{useLocation().pathname}</code> doesn't exist.
    </p>
    <Link className="btn btn--ink" to="/">
      Open frontline
    </Link>
  </main>
);

export default FrontlineNotFound;
