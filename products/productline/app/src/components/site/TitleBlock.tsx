import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { ArchDocument, Metrics } from "@/lib/archline";
import { useAppLink } from "@/hooks/use-share-links";

/** The corner every engineering drawing has, following the reader and carrying their design into the app. */
export function TitleBlock({ sheet, doc, stats, parts }: { sheet: string; doc: ArchDocument; stats: Metrics; parts: number }) {
  const link = useAppLink(doc);
  const cells = [
    { label: "Sheet", value: sheet, wide: true },
    { label: "Load", value: stats.traffic },
    { label: "Zones", value: String(Math.max(1, stats.zones)), wide: true },
    { label: "Burst", value: stats.hasQueue ? "Queued" : "Not handled", wide: true },
    { label: "Parts", value: String(parts) },
  ];
  return (
    <div className="al-sheet sticky bottom-0 z-20 border-t border-foreground/30" data-testid="title-block">
      <div className="flex h-16 items-stretch">
        <dl className="flex min-w-0 flex-1 divide-x divide-foreground/20">
          {cells.map((c) => (
            <div
              key={c.label}
              className={`${c.wide ? "hidden lg:flex" : "flex"} flex-col justify-center px-5 sm:px-8 lg:first:pl-[clamp(1.25rem,3.4vw,3.5rem)]`}
            >
              <dt className="text-xs text-muted-foreground">{c.label}</dt>
              <dd className="whitespace-nowrap font-semibold tabular-nums">{c.value}</dd>
            </div>
          ))}
        </dl>
        <Link
          to={link}
          className="al-pencil-button m-2 flex items-center gap-2 rounded-xl px-5 text-sm font-semibold sm:px-7 sm:text-base"
        >
          Open this design
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
