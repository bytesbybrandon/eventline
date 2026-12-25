import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import type { ArchDocument, Result } from "@/lib/archline";

interface Props {
  value: string;
  placeholder: string;
  onSave: (value: string) => Result<ArchDocument>;
  id?: string;
  /** Needed when no visible label points at the field. */
  label?: string;
}

/** Saves on Enter or when the field loses focus. A load that can't be read stays in the field with the reason. */
export function LoadField({ value, placeholder, onSave, id, label }: Props) {
  const errorId = useId();
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(value);
    setError(null);
  }, [value]);

  const save = () => {
    if (text.trim() === value) {
      setText(value);
      return setError(null);
    }
    const r = onSave(text.trim());
    setError(r.ok ? null : r.error!.message);
  };

  return (
    <div className="space-y-1">
      <Input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="h-9 rounded-xl bg-background font-mono text-xs"
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
