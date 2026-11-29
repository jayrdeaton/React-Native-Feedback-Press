// Every pool makes its players through this one queue, one player a task. createAudioPlayer is
// synchronous and, on Android, waits for the main thread to build an ExoPlayer: about 50 ms each on
// a slow phone (an LG Stylo 6, 2026-11-29), where a screen that mounted nine pools at once froze its
// JS thread for 2.35 s making 40 players. Each creation here runs in a zero-delay task of its own,
// and the next one is only scheduled once it has run, so a frame, a touch or a game's step that
// came up meanwhile runs between two creations rather than after all of them. Pools mounted
// together still each get their first player in turn, one a task, not all in one go.

type Creation = { run: () => void }

const creations: Creation[] = []
let timer: ReturnType<typeof setTimeout> | undefined

function runNext() {
  timer = undefined
  const creation = creations.shift()
  try {
    creation?.run()
  } catch (error) {
    // A player that can't be made leaves its pool a player short, nothing worse. The error surfaces
    // as an unhandled rejection, as it did when each pool made its players in an async callback of
    // its own, rather than as an error thrown from a timer, which reaches React Native's global
    // error handler.
    void Promise.reject(error)
  }
  if (creations.length > 0) timer = setTimeout(runNext, 0)
}

/**
 * Queues one player's creation behind every other pool's. `run` makes exactly one player. Returns
 * a function that takes it off the queue again, if it hasn't run yet (a pool unmounting, or
 * turned off, before its turn).
 */
export function queuePlayerCreation(run: () => void): () => void {
  const creation: Creation = { run }
  creations.push(creation)
  if (timer === undefined) timer = setTimeout(runNext, 0)
  return () => {
    const index = creations.indexOf(creation)
    if (index !== -1) creations.splice(index, 1)
  }
}

// Test-only escape hatch: a test that switches timers out from under a queued creation would leave
// the queue waiting on a timer that never fires.
export function __resetPlayerCreationQueueForTests() {
  creations.length = 0
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
}
