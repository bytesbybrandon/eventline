/**
 * The one place errors go that the app recovered from or didn't expect. There is no server to send them to, so they are
 * written to the browser console. `what` says what failed, without any of the user's model.
 */
export function reportError(error: unknown, what: string) {
  console.error(`archline: ${what}`, error);
}
