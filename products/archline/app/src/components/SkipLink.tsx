/** The first stop for the keyboard on every page: jumps past the header to the element with this id. */
export function SkipLink({ target, children = "Skip to content" }: { target: string; children?: string }) {
  return (
    <a
      href={`#${target}`}
      className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
    >
      {children}
    </a>
  );
}
