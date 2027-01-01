import { AsyncLocalStorage } from "node:async_hooks";

// Most page reads fail soft: when the database hiccups they log it and return
// an empty list, so the page still opens with a gap in it instead of an error.
// That is right for a page that is read once. It is wrong for a read whose
// answer is about to be SAVED, because the empty answer would be saved too and
// every visitor would be served the gap until the copy expired.
//
// readStrictly() marks everything it runs as "about to be saved". Inside it,
// the soft-failing readers (safeQuery, getLiveSiteStats, getActiveBusinessMap)
// throw instead of returning their empty answer, which is what makes
// unstable_cache keep its last good copy. Outside it nothing changes.
//
// This is a scope rather than a flag on each reader because the readers call
// each other (the thread page reads the business map, the homepage reads the
// thread page), and a flag would have to be threaded through every one of them.
const scope = new AsyncLocalStorage();

export class StrictReadError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "StrictReadError";
    this.cause = cause;
  }
}

export function readStrictly(run) {
  return scope.run(true, run);
}

// Called by a soft-failing reader at the point where it would return its empty answer.
export function failIfStrict(message, cause) {
  if (scope.getStore()) throw new StrictReadError(message, cause);
}
