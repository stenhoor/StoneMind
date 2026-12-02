// Runs a refresh no more often than it can finish: a call while one runs queues one more run after it, and every call
// made meanwhile waits for that one. Adding many files at once (the starter set's 420, an import) then refreshes a few
// times, not once a file. Free of the DOM.

/** `fn`, coalesced: never two runs at once, and at most one queued. Each call settles once a run started after it ends. */
export function coalesced(fn: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let next: Promise<void> | null = null;
  const call = (): Promise<void> => {
    if (!running) {
      running = fn().finally(() => {
        running = null;
      });
      return running;
    }
    next ??= running
      .catch(() => undefined)
      .then(() => {
        next = null;
        return call();
      });
    return next;
  };
  return call;
}
