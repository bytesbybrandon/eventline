import { useEffect } from "react";
import { Link, Navigate, NavLink, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SkipLink } from "@/components/SkipLink";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { DOC_PAGES } from "@/docs/pages";
import { cn } from "@/lib/utils";
import NotFound from "./NotFound";

const SECTIONS = [...new Set(DOC_PAGES.map((p) => p.section))];

/** The index of the drawing set: every page is a numbered sheet. */
function DocsNav() {
  return (
    <nav aria-label="Docs" className="space-y-8">
      {SECTIONS.map((section) => (
        <div key={section}>
          <p className="px-3 font-semibold">{section}</p>
          <ul className="mt-2 border-t-2 border-foreground pt-2">
            {DOC_PAGES.map((p, i) => p.section === section && (
              <li key={p.slug}>
                <NavLink
                  to={`/docs/${p.slug}`}
                  className={({ isActive }) =>
                    cn(
                      "flex gap-3 rounded-xl px-3 py-2 transition-colors",
                      isActive ? "bg-primary font-semibold text-primary-foreground" : "text-foreground/80 hover:bg-accent hover:text-foreground",
                    )
                  }
                >
                  <span className="w-3 shrink-0 tabular-nums" aria-hidden="true">{i + 1}</span>
                  {p.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * One docs page by its slug; /docs goes to the first page and an unknown slug is not found.
 * Below 360 px the title block's cells tighten their padding, so the last one fits 320 px (#289).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(P) per render where P = docs pages
 * - Cyclomatic Complexity (CC): 5 counted by hand; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e site.spec.ts and smoke.spec.ts open /docs and every docs page, and reflow.spec.ts every page at 320 px; target >= 70%
 * - CRAP Score: 5.0 if every branch runs, 30.0 if none do; threshold <= 25
 * - Caching: none
 */
const Docs = () => {
  const { slug } = useParams();
  const index = DOC_PAGES.findIndex((p) => p.slug === slug);
  const page = DOC_PAGES[index];

  useEffect(() => {
    if (!page) return;
    document.title = `${page.title} · archline docs`;
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [page]);

  if (!slug) return <Navigate to={`/docs/${DOC_PAGES[0].slug}`} replace />;
  if (!page) return <NotFound />;
  const prev = DOC_PAGES[index - 1];
  const next = DOC_PAGES[index + 1];
  const { Component } = page;

  return (
    <div className="al-site min-h-screen overflow-x-clip bg-background">
      <SkipLink target="content" />
      <div className="al-sheet al-sheet-grid">
        <SiteHeader wide />
        {/* Small screens: the sheets as a scrollable row */}
        <nav aria-label="Docs pages" className="overflow-x-auto border-b border-foreground/25 lg:hidden">
          <ul className="flex w-max gap-2 px-5 py-3">
            {DOC_PAGES.map((p) => (
              <li key={p.slug}>
                <NavLink
                  to={`/docs/${p.slug}`}
                  className={({ isActive }) =>
                    cn(
                      "block whitespace-nowrap rounded-full border px-4 py-1.5 text-sm",
                      isActive ? "border-primary bg-primary font-semibold text-primary-foreground" : "border-foreground/40",
                    )
                  }
                >
                  {p.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col justify-between lg:flex-row lg:items-end">
          <div className="al-wrap !mx-0 py-12 lg:py-20">
            <h1 className="al-display text-[clamp(3rem,7.4vw,7.5rem)]">{page.title}</h1>
            <p className="mt-5 max-w-2xl text-xl leading-relaxed text-muted-foreground">{page.summary}</p>
          </div>
          {/* The title block, in the corner every drawing keeps it */}
          <dl className="flex shrink-0 divide-x divide-foreground/30 border-t border-foreground/30 bg-background lg:border-l" data-testid="doc-title-block">
            {[["Set", "archline docs"], ["Part", page.section], ["Sheet", `${index + 1} of ${DOC_PAGES.length}`]].map(([label, value]) => (
              <div key={label} className="flex-1 px-5 py-3 max-xs:px-3 lg:flex-none lg:px-7 lg:py-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="whitespace-nowrap font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="al-wrap flex gap-16">
        <aside className="sticky top-0 hidden max-h-screen w-60 shrink-0 self-start overflow-y-auto py-14 lg:block">
          <DocsNav />
        </aside>
        <main id="content" tabIndex={-1} className="min-w-0 outline-none flex-1 py-10 lg:py-14">
          <article data-testid="doc-article">
            <Component />
          </article>
        </main>
      </div>

      <div className="al-sheet al-sheet-grid mt-10 lg:mt-20">
        <nav aria-label="Previous and next" className="al-wrap grid gap-10 py-14 sm:grid-cols-2 lg:py-20">
          {prev ? (
            <Link to={`/docs/${prev.slug}`} className="group justify-self-start rounded-lg">
              <span className="flex items-center gap-2 text-muted-foreground">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Previous sheet
              </span>
              <span className="al-display mt-2 block text-3xl transition-colors group-hover:text-primary lg:text-5xl">{prev.title}</span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next && (
            <Link to={`/docs/${next.slug}`} className="group justify-self-end rounded-lg text-right">
              <span className="flex items-center justify-end gap-2 text-muted-foreground">
                Next sheet <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="al-display mt-2 block text-3xl transition-colors group-hover:text-primary lg:text-5xl">{next.title}</span>
            </Link>
          )}
        </nav>
        <SiteFooter />
      </div>
    </div>
  );
};

export default Docs;
