import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ShareState = { kind: "too-long"; length: number; limit: number } | { kind: "manual-copy"; url: string } | null;

export function ShareDialog({ state, onClose, onExport }: { state: ShareState; onClose: () => void; onExport: () => void }) {
  return (
    <Dialog open={state !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl" data-testid="share-dialog">
        {state?.kind === "too-long" && (
          <>
            <DialogHeader>
              <DialogTitle>This document is too big for a link</DialogTitle>
              <DialogDescription>
                The share link would be {state.length.toLocaleString()} characters; links are limited to{" "}
                {state.limit.toLocaleString()}. Export the document as a JSON file and send that instead.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" className="rounded-xl" onClick={onClose}>
                Close
              </Button>
              <Button
                className="rounded-xl"
                onClick={() => {
                  onExport();
                  onClose();
                }}
              >
                <Download className="mr-1.5 h-4 w-4" />
                Export JSON
              </Button>
            </DialogFooter>
          </>
        )}
        {state?.kind === "manual-copy" && (
          <>
            <DialogHeader>
              <DialogTitle>Copy the share link</DialogTitle>
              <DialogDescription>
                The clipboard isn't available here, so copy the link yourself (Ctrl+C or ⌘C). Anyone who opens it sees this
                document.
              </DialogDescription>
            </DialogHeader>
            <Input
              readOnly
              value={state.url}
              aria-label="Share link"
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              className="rounded-xl font-mono text-xs"
              data-testid="share-url"
            />
            <DialogFooter>
              <Button className="rounded-xl" onClick={onClose}>
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
