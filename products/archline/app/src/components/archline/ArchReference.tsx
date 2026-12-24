import { useId, useMemo, useRef, useState } from "react";
import { BookOpen, ExternalLink, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface Statement {
  code: string;
  note: string;
}

const GROUPS: { title: string; statements: Statement[] }[] = [
  {
    title: "Style and services",
    statements: [
      { code: "style eda event-sourced monolith", note: "Or request-response, state, microservices and serverless. An axis left out keeps its default." },
      { code: "group Social { services: A, B }", note: "Services that share one store." },
      { code: "unit Social { services: A, B }", note: "Services that deploy as one." },
      { code: "scale TweetFeed fixed 3", note: "A fixed instance count." },
      { code: "run TweetFeed on functions { max: 100 }", note: "Or on containers. API names a monolith's API." },
    ],
  },
  {
    title: "Availability",
    statements: [
      { code: "target 99.99%", note: "The availability of the whole system. From 99.99% everything runs at least twice." },
      { code: "zones 3", note: "Runs an instance in each zone, with a copy of every store." },
    ],
  },
  {
    title: "Data",
    statements: [
      { code: "store Feeds { readmodels: A, B; kind: key-value; shard: userId; replicas: 2 }", note: "A store for read models." },
      { code: "primary TweetFeed { kind: document; replicas: 2 }", note: "The store a service writes to. Leave out the name for a monolith's." },
      { code: "primary { relay: cdc }", note: "How its outbox relay reads it: polling or cdc. Left open without it." },
      { code: "cache UserTimeline redis ttl 5m", note: "Or memcache, bergcache or none. Wins over the model's annotation." },
      { code: "cdn UserProfile ttl 60s", note: "Answered at the edge. hit 95% sets the share it answers." },
      { code: "tenancy shared by tenantId", note: "Or per-tenant, or hybrid with { dedicated: Acme, Globex }." },
    ],
  },
  {
    title: "Loads and promises",
    statements: [
      { code: "default (50 rps) -> <100ms p99", note: "The load and response time of operations without their own. Either can be left out." },
      { code: "C: postTweet (2k rps, burst x3) -> <100ms ack p99 | PA/EL idempotent(tweetId)", note: "A command's load. Everything after the load is optional." },
      { code: "Q: UserTimeline (50k rps) -> <200ms p95 | PA/EL cache", note: "A read model's load. PC/EC rules out caches and replicas." },
      { code: "S: UserTimeline (10k msg/s) | PA/EL ephemeral", note: "A stream of a read model or an event to clients." },
      { code: "Q: UserTimeline (50k rps) timeout(200ms) fail-open limit(100 rps per userId)", note: "When it fails: also fail-closed or degrades(\"...\")." },
      { code: "dead-letter after 5", note: "Where workers put a message that keeps failing." },
    ],
  },
  {
    title: "Workflows",
    statements: [
      { code: "workflow placeOrder orchestrated", note: "Or choreographed. Workflows come from the model's policies." },
      { code: "undo reserveStock with releaseStock", note: "What takes back a step. none if it should stand." },
    ],
  },
];

interface Props {
  services: string[];
  /** Adds a line to the text. The flyout closes, and `onAdded` runs once focus can go back to the text. */
  onAdd: (code: string) => void;
  onAdded: () => void;
}

export function ArchReference({ services, onAdd, onAdded }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const added = useRef(false);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GROUPS.map((g) => ({
      ...g,
      statements: g.statements.filter((s) => !q || `${g.title} ${s.code} ${s.note}`.toLowerCase().includes(q)),
    })).filter((g) => g.statements.length);
  }, [query]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs [@media(pointer:coarse)]:h-11" data-testid="arch-reference-open">
          <BookOpen className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          Statements
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl"
        onCloseAutoFocus={(e) => {
          if (!added.current) return;
          added.current = false;
          e.preventDefault();
          onAdded();
        }}
        data-testid="arch-reference"
      >
        <SheetHeader className="space-y-1 border-b px-5 pb-4 pt-5 pr-12 text-left">
          <SheetTitle>Statements</SheetTitle>
          <SheetDescription>
            Every line the architecture text understands. Add puts an example at the end of the text, selected, for you to edit.
          </SheetDescription>
          <div className="relative pt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter, such as cache or zones"
              aria-label="Filter statements"
              className="h-10 rounded-xl pl-9"
            />
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <p className="rounded-2xl border bg-card px-4 py-3 text-xs text-muted-foreground">
            {services.length ? (
              <>
                Services in the model: <span className="font-mono text-foreground">{services.join(", ")}</span>
              </>
            ) : (
              "Import an eventline model with contexts or boundaries to get services to group and scale."
            )}
          </p>

          {groups.map((g, gi) => (
            <section key={g.title} aria-labelledby={`${id}-${gi}`} className="space-y-2">
              <h3 id={`${id}-${gi}`} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {g.title}
              </h3>
              <ul className="divide-y rounded-2xl border bg-card">
                {g.statements.map((s) => (
                  <li key={s.code} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <code className="block whitespace-pre-wrap break-words font-mono text-xs text-foreground">{s.code}</code>
                      <p className="text-xs text-muted-foreground">{s.note}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 shrink-0 rounded-xl text-xs text-primary [@media(pointer:coarse)]:h-11"
                      aria-label={`Add ${s.code}`}
                      onClick={() => {
                        added.current = true;
                        onAdd(s.code);
                        setOpen(false);
                      }}
                      data-testid="arch-reference-add"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {groups.length === 0 && <p className="text-sm text-muted-foreground">No statement matches “{query.trim()}”.</p>}

          <a
            href={`${import.meta.env.BASE_URL}docs/arch-language`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Every form and limit in the .arch language docs
            <span className="sr-only">(opens in a new tab)</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}
