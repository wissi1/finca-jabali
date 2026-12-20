// Long builds as generators: they stop now and then (yield), so that a caller can spread the work over several frames and
// the page stays responsive while a large scene is built; finish() runs one to the end in one go.
// meadowSteps and eucalyptusForestSteps are such builds; meadow() and eucalyptusForest() run them through finish().

/** Runs a build generator to its end and returns what it returns. */
export function finish(it) { let r; do r = it.next(); while (!r.done); return r.value; }
