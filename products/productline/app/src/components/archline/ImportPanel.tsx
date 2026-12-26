import { useId, useRef, useState } from "react";
import { AlertCircle, FileUp, Import, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EXAMPLES, importEventline, type ImportedDraft, type SourceInfo } from "@/lib/archline";
import { reportError } from "@/lib/report-error";
import { ImportIllustration } from "./ImportIllustration";

interface Props {
  /** The imported model, if any. Its text (when kept) fills the editor so it can be changed and updated. */
  current: SourceInfo | null;
  onImport: (imported: ImportedDraft) => void;
  onUpdate: (imported: ImportedDraft) => void;
}

export function ImportPanel({ current, onImport, onUpdate }: Props) {
  const [text, setText] = useState(current?.text ?? "");
  const [name, setName] = useState<string | undefined>(current?.text ? current.name : undefined);
  const [example, setExample] = useState(EXAMPLES[0].id);
  const [error, setError] = useState<{ message: string; line?: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const setSource = (value: string, sourceName?: string) => {
    setText(value);
    setName(sourceName);
    setError(null);
  };

  const loadExample = () => {
    const ex = EXAMPLES.find((e) => e.id === example)!;
    setSource(ex.text, ex.id);
  };

  const openFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setSource(await file.text(), file.name.replace(/\.(dsl|txt)$/i, ""));
    } catch (error) {
      reportError(error, "an eventline file couldn't be read");
      setError({ message: `Couldn't read ${file.name}.` });
    }
  };

  const submit = (update: boolean) => {
    if (!text.trim()) {
      setError({ message: "Paste an eventline model, open a .dsl file or load an example first." });
      return;
    }
    // An update keeps the model's name unless another file or example was loaded.
    const r = importEventline(text, name ?? (update ? current?.name : undefined));
    if (!r.ok) {
      const m = /\(line (\d+)\)/.exec(r.error.message);
      setError({ message: r.error.message, line: m ? Number(m[1]) : undefined });
      return;
    }
    setError(null);
    if (update) onUpdate(r.value);
    else onImport(r.value);
  };

  const errorLineText = error?.line ? text.split(/\r?\n/)[error.line - 1] : undefined;

  return (
    <div className="flex grow flex-col space-y-4" data-testid="import-panel">
      <p className="text-sm text-muted-foreground">
        Start from an{" "}
        <a
          href="https://bytesbybrandon.github.io/productline/eventline/"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary underline underline-offset-2"
        >
          eventline
        </a>{" "}
        event model. Actors, commands, events, read models, policies and workers become architecture you can trace.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor={`${id}-example`}>Bundled example</Label>
          <Select value={example} onValueChange={setExample}>
            <SelectTrigger id={`${id}-example`} className="h-10 rounded-xl bg-card font-mono text-sm" data-testid="example-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {EXAMPLES.map((ex) => (
                <SelectItem key={ex.id} value={ex.id} className="rounded-lg font-mono">
                  {ex.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="secondary" className="h-10 rounded-xl" onClick={loadExample}>
          <Sparkles className="mr-1.5 h-4 w-4" />
          Load
        </Button>
        <Button variant="outline" className="h-10 rounded-xl" onClick={() => fileRef.current?.click()}>
          <FileUp className="mr-1.5 h-4 w-4" />
          Open .dsl
        </Button>
        <input ref={fileRef} type="file" accept=".dsl,.txt,text/plain" className="sr-only" tabIndex={-1} onChange={openFile} aria-hidden="true" />
      </div>

      <div className="flex grow flex-col space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor={`${id}-text`}>eventline model</Label>
          {name && <span className="font-mono text-2xs text-muted-foreground">{name}</span>}
        </div>
        {!text && <ImportIllustration className="mx-auto h-24 w-full max-w-illustration" />}
        <Textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setSource(e.target.value, undefined)}
          placeholder={"actor User { auth: session }\n\nuser -> placeOrder(orderId)\n  --[default]--> [order-placed { orderId }]"}
          spellCheck={false}
          rows={text ? 14 : 6}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="shrink-0 grow rounded-xl bg-card font-mono text-xs leading-relaxed"
          data-testid="eventline-text"
        />
      </div>

      {error && (
        <div
          id={`${id}-error`}
          role="alert"
          className="space-y-1 rounded-xl border border-destructive/30 bg-[var(--al-error-bg)] px-3 py-2 text-sm text-destructive"
          data-testid="import-error"
        >
          <div className="flex gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs">{error.message}</span>
          </div>
          {errorLineText !== undefined && (
            <pre tabIndex={0} role="group" aria-label="The line with the error" className="overflow-x-auto rounded-lg bg-card px-2 py-1 font-mono text-2xs text-foreground">
              <span className="text-muted-foreground">{error.line} │ </span>
              {errorLineText}
            </pre>
          )}
        </div>
      )}

      {current ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-11 rounded-xl font-semibold" onClick={() => submit(true)}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Update model
            </Button>
            <Button variant="outline" className="h-11 rounded-xl" onClick={() => submit(false)}>
              <Import className="mr-1.5 h-4 w-4" />
              Import as new
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            <strong className="font-medium text-foreground">Update</strong> keeps manual positions and the choices in the Load, Services and Data tabs.{" "}
            <strong className="font-medium text-foreground">Import as new</strong> clears them.
            {!current.text && " This model was imported before its text was kept, so the editor starts empty."}
          </p>
        </>
      ) : (
        <>
          <Button className="h-11 w-full rounded-xl font-semibold" onClick={() => submit(false)}>
            <Import className="mr-1.5 h-4 w-4" />
            Import model
          </Button>
          <p className="text-xs text-muted-foreground">Importing replaces the current model and clears manual positions and the choices in the Load, Services and Data tabs.</p>
        </>
      )}
    </div>
  );
}
