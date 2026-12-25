import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  /** A new value, such as another path, tries the children again. */
  resetKey?: string;
}

/** Shows a way out when rendering or loading a page fails. The error itself is reported by the root in main.tsx. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // Plain links, since the router may be what failed.
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <div role="alert" className="max-w-xl">
          <h1 className="text-3xl font-bold tracking-tight">Something went wrong.</h1>
          <p className="mt-3 text-muted-foreground">
            archline hit an error it didn't expect. Your design is saved in this browser after every change, so reloading
            usually brings it back.
          </p>
        </div>
        <div className="mt-8 flex gap-3">
          <Button className="rounded-xl" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <a href={import.meta.env.BASE_URL}>Home</a>
          </Button>
        </div>
      </main>
    );
  }
}
