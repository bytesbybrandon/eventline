import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

/**
 * productline's page for an address it does not know, with one link back to the app's root.
 * archline's NotFound is not used: it brings the site header and a link to archline's docs.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
const ProductlineNotFound = () => (
  <div className="min-h-screen bg-background">
    <main id="content" className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-semibold text-primary">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">This page isn't on the map.</h1>
      <p className="mt-3 text-muted-foreground">
        <span className="font-mono">{useLocation().pathname}</span> doesn't exist.
      </p>
      <Button asChild className="mt-8 rounded-xl">
        <Link to="/">Open productline</Link>
      </Button>
    </main>
  </div>
);

export default ProductlineNotFound;
