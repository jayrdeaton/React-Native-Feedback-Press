import { type AudioSource, createAudioPlayer } from 'expo-audio'
import { useCallback, useEffect, useRef } from 'react'

import { applyLevel, type LevelledPlayer, type PlayAudio, prepareLevelledPlayer, readPlayOptions } from './audioLevel'
import { prepareAudioSession } from './audioSession'
import { queuePlayerCreation } from './playerQueue'

export type AudioPoolOptions = {
  /**
   * The most players this pool grows to. Clamped to [1, MAX_POOL_SIZE]. Defaults to 4 - enough
   * that a fast double/triple-tap lands on a fresh, idle player instead of racing one still
   * mid-playback. A pool starts with one player and adds another only when a play finds every
   * player it has still busy with its clip, one new player a task, so a sound that never overlaps
   * itself costs one native player however large its `poolSize`.
   */
  poolSize?: number
  /**
   * Whether the pool has any players. While false it makes none (and removes any it had), and its
   * play function does nothing; once it turns true the pool makes its first player a tick later.
   * `useGatedAudioPool` passes the Sound setting here, so a screen full of gameplay sounds costs
   * nothing while sound is off. Default `true`.
   */
  enabled?: boolean
  /**
   * Whether this pool configures the shared expo-audio session for UI sound effects the first
   * time any pool mounts, via `setAudioModeAsync({ interruptionMode: 'mixWithOthers',
   * playsInSilentMode: false })`, which iOS maps to the `.ambient` category: sound effects mix
   * with the user's music/podcast and go quiet when the Ring/Silent switch is on, the standard
   * behavior for game and UI sounds. Without it, iOS defaults to a `.soloAmbient` session that
   * stops the user's music/podcast and pays a session-negotiation delay on every press. Set to `false`
   * on a pool if the host app already manages `setAudioModeAsync` itself elsewhere and no pool
   * should touch it. Because the setting this gates is a process-wide singleton rather than
   * something scoped to one pool, opting out is process-wide too: once any pool mounts with
   * `configureAudioSession: false`, no pool (including ones that omit this option) will call
   * `setAudioModeAsync` for the rest of the app's lifetime. This only protects a session that
   * hasn't been configured yet, though - it can't undo a call that already happened because a
   * default (`true`) pool mounted first, so put the opted-out pool as early in mount order as
   * you can (e.g. alongside `FeedbackPressProvider`) if you rely on this. Default `true`.
   */
  configureAudioSession?: boolean
}

const DEFAULT_POOL_SIZE = 4

// A sanity ceiling, not a technical one - createAudioPlayer is a plain factory (not a hook), so
// nothing structurally caps how many can be created in a loop. This just guards against a typo'd
// or user-input-driven poolSize (e.g. poolSize: 400) accidentally allocating hundreds of native
// players. 16 comfortably covers even an aggressive rapid-fire SFX case with room to spare.
const MAX_POOL_SIZE = 16

function clampPoolSize(size: number): number {
  return Math.min(MAX_POOL_SIZE, Math.max(1, Math.round(size)))
}

/** One pooled player, the level last written to it, and whether it is rewound and ready to play from the start. */
type PooledPlayer = LevelledPlayer & {
  /** True while the player sits at 0 with nothing playing, so a trigger only has to call play(). */
  atStart: boolean
  /** Bumped by every trigger, so a rewind that finishes after a newer trigger can't mark a playing player as ready. */
  plays: number
  finished: { remove(): void }
}

// Rewinds a player whose clip just finished, ready for its next turn. The rewind used to be part of
// every trigger (seekTo(0), then play() once the seek resolved), and a seek resolves at uneven times
// (AVPlayer's completion handler, then the bridge back to JS), so a steady run of triggers - a card
// deal's beat - came out as uneven sounds. Done here, after the clip, it is long finished by the time
// the round robin comes back to this player.
//
// It pauses before it seeks. On Android a finished clip is still playing as far as the player knows:
// expo-audio's ExoPlayer stays playWhenReady at its end, so a bare seekTo(0) starts the clip over, it
// finishes again, rewinds again, and every player that ever played loops for good (Android, 2026-11-14:
// noise that never stopped, even with Sound turned off). iOS and the web already stop at the end, so
// there the pause changes nothing.
function rewind(entry: PooledPlayer) {
  const plays = entry.plays
  entry.player.pause()
  void entry.player.seekTo(0).then(() => {
    if (entry.plays === plays) entry.atStart = true
  })
}

// Deferred a tick via setTimeout - expo-audio's play() blocks the native UI thread synchronously on
// Android, so firing it inline from a press handler adds that round-trip latency to the very state
// update the press triggers. A rewound player (atStart) just plays: no seek, so the sound starts a
// steady delay after its trigger. One that isn't (still playing, or its rewind hasn't resolved - a
// pool too small for how fast it's triggered) seeks to 0 first, which restarts a clip that's already
// playing or finished instead of no-oping. The play's volume and rate are written first, in the same
// deferred tick, and only when they differ from the player's last play.
function triggerPlayback(entry: PooledPlayer, volume: number, rate: number) {
  entry.plays += 1
  const ready = entry.atStart
  entry.atStart = false
  setTimeout(() => {
    applyLevel(entry, volume, rate)
    if (ready) entry.player.play()
    else void entry.player.seekTo(0).then(() => entry.player.play())
  }, 0)
}

// Makes one pooled player. A new player starts at 0, so its first trigger can play straight away.
//
// keepAudioSessionActive: true - without it, expo-audio tears the shared AVAudioSession down (with
// a ~100ms delay) once every pooled player finishes and rebuilds it fresh on the next play(). That
// teardown/rebuild is exactly the kind of per-press latency this pool exists to avoid, and it's
// most visible on short clips (a few tens of ms) where the session's own activation cost can eat
// into or outlast the clip itself. The session is a per-process singleton anyway, so there's no
// isolation benefit to letting each pooled player deactivate it independently - keep it warm for
// as long as the pool is mounted.
function createPooledPlayer(source: AudioSource): PooledPlayer {
  const player = createAudioPlayer(source, { keepAudioSessionActive: true })
  const entry: PooledPlayer = { ...prepareLevelledPlayer(player), atStart: true, plays: 0, finished: { remove() {} } }
  entry.finished = player.addListener('playbackStatusUpdate', (status) => {
    if (status.didJustFinish) rewind(entry)
  })
  return entry
}

/** One mounted pool: the players it has made so far, and the ones it is still making. */
type Pool = {
  source: AudioSource
  poolSize: number
  players: PooledPlayer[]
  /** Where the next play starts looking for a ready player, so turns go round the pool. */
  next: number
  /** Players queued to be made, each for the play that found every player busy. */
  growing: number
  /** Takes each queued creation off the queue, for when the pool goes away first. */
  cancels: (() => void)[]
}

// A play that found every player busy gets a player of its own, made in its own task (see
// playerQueue) and played as soon as it exists: a task or two late rather than cutting off a clip
// still playing. From then on the pool keeps it, so a sound that overlaps itself once has the
// headroom the next time.
function grow(pool: Pool, volume: number, rate: number) {
  pool.growing += 1
  pool.cancels.push(
    queuePlayerCreation(() => {
      pool.growing -= 1
      const entry = createPooledPlayer(pool.source)
      pool.players.push(entry)
      triggerPlayback(entry, volume, rate)
    })
  )
}

function play(pool: Pool, volume: number, rate: number) {
  const { players } = pool
  for (let i = 0; i < players.length; i++) {
    const index = (pool.next + i) % players.length
    if (!players[index].atStart) continue
    pool.next = (index + 1) % players.length
    triggerPlayback(players[index], volume, rate)
    return
  }
  if (players.length + pool.growing < pool.poolSize) {
    grow(pool, volume, rate)
    return
  }
  // Every player is busy and the pool is as big as it gets: the one whose turn it is restarts, as
  // in a pool too small for how fast it's played.
  const entry = players[pool.next]
  pool.next = (pool.next + 1) % players.length
  triggerPlayback(entry, volume, rate)
}

/**
 * A single `AudioPlayer` retriggered rapidly races itself: a second press's `seekTo(0)` can reset
 * playback position out from under the first press's still-in-flight `play()` call, silently
 * aborting it - the sound never plays for that press at all, rather than merely overlapping or
 * cutting short. `useAudioPool` sidesteps this by spreading plays across a small pool of
 * independent players instead of sharing one, so overlapping presses land on different players
 * and never race each other's `seekTo`/`play`. Each player rewinds as soon as its clip finishes,
 * so a trigger normally only calls `play()` and the sound starts a steady delay after it: a run of
 * evenly spaced triggers plays evenly spaced.
 *
 * The pool starts with one player and grows only as plays overlap: a play that finds every player
 * still busy with its clip gets a new one, up to `poolSize`, made in a zero-delay task of its own.
 * Every pool in the app makes its players through one queue, one player a task, because
 * `createAudioPlayer` blocks the JS thread while Android builds each player (about 50 ms apiece on
 * a slow phone): a screen that mounts many sounds at once used to freeze for all of them together.
 * Built on `createAudioPlayer` - a plain factory, not `useAudioPlayer` the hook - since a hook
 * can't be called a variable number of times (rules of hooks).
 *
 * Returns a single play function - call `useAudioPool` once per distinct clip, the same way you'd
 * call `useAudioPlayer` once per clip. Each play can set its own volume and rate (`PlayOptions`):
 * an impact louder the harder it lands, or a clip pitched a little differently each time so a
 * repeated sound doesn't grate.
 *
 * Also configures the shared audio session by default - see `configureAudioSession` on
 * `AudioPoolOptions`.
 */
export function useAudioPool(source: AudioSource, options?: AudioPoolOptions): PlayAudio {
  const poolSize = clampPoolSize(options?.poolSize ?? DEFAULT_POOL_SIZE)
  const enabled = options?.enabled ?? true
  const configureAudioSession = options?.configureAudioSession
  const poolRef = useRef<Pool | undefined>(undefined)

  // The first player is made a tick after mount rather than in the effect itself, after the shared
  // audio session is prepared, and through the creation queue, so a screen that mounts many pools
  // at once finishes mounting first and then makes one player a task. A human tap can't outrace a
  // 0ms timer. Plays before the first player exists do nothing. Rebuilds the pool from scratch on
  // any source/poolSize change rather than adjusting the existing one in place - these are
  // essentially always static requires in practice, and the rebuild costs one player.
  useEffect(() => {
    if (!enabled) {
      // The opt-out is process-wide (see prepareAudioSession), so it holds while this pool has no players too.
      if (configureAudioSession === false) void prepareAudioSession(false)
      return
    }
    const pool: Pool = { source, poolSize, players: [], next: 0, growing: 0, cancels: [] }
    let cancelled = false
    const timer = setTimeout(async () => {
      await prepareAudioSession(configureAudioSession)
      if (cancelled) return
      pool.cancels.push(
        queuePlayerCreation(() => {
          pool.players.push(createPooledPlayer(source))
          poolRef.current = pool
        })
      )
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
      pool.cancels.forEach((cancel) => cancel())
      pool.players.forEach((entry) => {
        entry.finished.remove()
        entry.player.remove()
      })
      pool.players = []
      if (poolRef.current === pool) poolRef.current = undefined
    }
  }, [source, poolSize, enabled, configureAudioSession])

  return useCallback<PlayAudio>((playOptions) => {
    const pool = poolRef.current
    if (!pool) return
    const { volume, rate } = readPlayOptions(playOptions)
    play(pool, volume, rate)
  }, [])
}
