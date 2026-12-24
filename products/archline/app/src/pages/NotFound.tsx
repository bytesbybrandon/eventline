import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { SkipLink } from "@/components/SkipLink";
import { SiteHeader } from "@/components/site/SiteHeader";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <SkipLink target="content" />
      <SiteHeader />
      <main id="content" tabIndex={-1} className="outline-none mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <p className="font-mono text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">This page isn't on the map.</h1>
        <p className="mt-3 text-muted-foreground">
          <span className="font-mono">{location.pathname}</span> doesn't exist.
        </p>
        <div className="mt-8 flex gap-3">
          <Button asChild className="rounded-xl">
            <Link to="/">Home</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/docs">Docs</Link>
          </Button>
        </div>
      </main>
    </div>
  );
};

export default NotFound;
