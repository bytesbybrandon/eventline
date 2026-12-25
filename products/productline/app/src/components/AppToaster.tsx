import { Toaster } from "sonner";

/** Toasts in the app's colours. The theme is fixed because archline is light only. */
export const AppToaster = () => (
  <Toaster
    theme="light"
    position="bottom-right"
    closeButton
    className="toaster group"
    toastOptions={{
      classNames: {
        toast:
          "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
        description: "group-[.toast]:text-muted-foreground",
        actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
        cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
      },
    }}
  />
);
