import { Workspace } from "@/components/archline/Workspace";
import { useArchlineDocument } from "@/hooks/use-archline-document";

/**
 * archline's workspace page: the workspace on the document archline saves in browser storage.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
const Index = () => <Workspace useDocument={useArchlineDocument} documentActions />;

export default Index;
