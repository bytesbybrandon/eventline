import { Link } from "react-router-dom";
import { Logo } from "@/components/archline/Logo";
import { EVENTLINE_DOCS, EVENTLINE_REPO } from "./SiteHeader";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="al-wrap flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Logo />
          <p className="text-sm text-muted-foreground">Your work is saved in your browser, not on a server.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium">
          <Link to="/app" className="hover:text-primary">Open archline</Link>
          <Link to="/docs" className="hover:text-primary">Docs</Link>
          <a href={EVENTLINE_DOCS} target="_blank" rel="noreferrer" className="hover:text-primary">eventline docs</a>
          <a href={EVENTLINE_REPO} target="_blank" rel="noreferrer" className="hover:text-primary">eventline on GitHub</a>
        </nav>
      </div>
    </footer>
  );
}
