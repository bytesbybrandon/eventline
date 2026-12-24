import { RULES } from "@/lib/archline";
import { C, H2, P, Table } from "@/components/docs/DocBlocks";

const CATEGORIES = [...new Set(Object.values(RULES).map((r) => r.category))];

export default function Rules() {
  return (
    <>
      <P>
        Rules read the architecture text against the imported model. Each finding appears under the text in the{" "}
        <strong>Arch</strong> tab, with its line; select it to jump there. Errors in the text stop it from being applied.
        Findings about the design never do: they tell you what a choice requires, so you can decide.
      </P>
      <Table
        head={["Severity", "Means"]}
        rows={[
          [<C key="e">error</C>, "The text can't be read. Fix it before applying."],
          [<C key="w">warn</C>, "A choice needs something it doesn't have yet, or has no effect."],
          [<C key="i">info</C>, "Worth knowing, such as sizes that come from a guess."],
        ]}
      />

      {CATEGORIES.map((category) => (
        <section key={category} className="mt-16">
          <H2>{category.charAt(0).toUpperCase() + category.slice(1)}</H2>
          <div className="mt-6 max-w-3xl border-t-2 border-foreground">
            {Object.entries(RULES)
              .filter(([, r]) => r.category === category)
              .map(([id, r]) => (
                <article key={id} id={id} className="scroll-mt-8 border-b border-foreground/20 py-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="mr-1 text-xl font-semibold">{r.title}</h3>
                    <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-2xs text-muted-foreground">{id}</span>
                    <span
                      className={
                        r.severity === "warn"
                          ? "rounded-full bg-[var(--al-trace-bg)] px-2 py-0.5 text-2xs font-medium text-[var(--al-trace)]"
                          : "rounded-full bg-accent px-2 py-0.5 text-2xs font-medium text-accent-foreground"
                      }
                    >
                      {r.severity}
                    </span>
                  </div>
                  <dl className="mt-3 grid gap-x-2 gap-y-1 leading-relaxed sm:grid-cols-[4rem_1fr] sm:gap-y-2">
                    <dt className="font-semibold">Why</dt>
                    <dd>{r.why}</dd>
                    <dt className="font-semibold">Fix</dt>
                    <dd>{r.fix}</dd>
                  </dl>
                </article>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
