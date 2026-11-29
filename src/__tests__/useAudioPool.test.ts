import { act, renderHook } from '@testing-library/react'
import * as audio from 'expo-audio'

import { __resetAudioSessionConfiguredForTests } from '../audio/audioSession'
import { __resetPlayerCreationQueueForTests } from '../audio/playerQueue'
import { useAudioPool } from '../audio/useAudioPool'

const mockedCreateAudioPlayer = audio.createAudioPlayer as jest.Mock
const mockedSetAudioModeAsync = audio.setAudioModeAsync as jest.Mock

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  __resetAudioSessionConfiguredForTests()
  __resetPlayerCreationQueueForTests()
})

afterEach(() => {
  jest.useRealTimers()
})

const flush = () => act(() => jest.runAllTimersAsync())

// createAudioPlayer's own mock factory returns a fresh { play, seekTo, remove, addListener } object per call,
// so the Nth entry here is the exact player instance the pool's Nth createAudioPlayer(source)
// call created.
const playersFor = () => mockedCreateAudioPlayer.mock.results.map((r) => r.value)

/**
 * Runs only the timers already pending (one task each, as far as the pool is concerned), then lets
 * their promises settle, and returns how many players that made.
 */
async function runPendingTasks(): Promise<number> {
  const before = mockedCreateAudioPlayer.mock.calls.length
  await act(async () => {
    jest.runOnlyPendingTimers()
    for (let i = 0; i < 10; i++) await Promise.resolve()
  })
  return mockedCreateAudioPlayer.mock.calls.length - before
}

/** The player's clip reaches its end: expo-audio's playbackStatusUpdate with didJustFinish. */
function finish(player: { addListener: jest.Mock }) {
  const [event, listener] = player.addListener.mock.calls[0]
  expect(event).toBe('playbackStatusUpdate')
  listener({ didJustFinish: true })
}

describe('useAudioPool', () => {
  it('starts with one player, whatever its poolSize', async () => {
    renderHook(() => useAudioPool('sound.wav', { poolSize: 6 }))
    await flush()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
  })

  it('grows to the default 4 players when poolSize is omitted, and no further', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav'))
    await flush()

    act(() => {
      for (let i = 0; i < 6; i++) result.current()
    })
    await flush()

    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(4)
  })

  it('passes the same source to every pooled player', async () => {
    const source = 'my-clip.wav'
    const { result } = renderHook(() => useAudioPool(source, { poolSize: 3 }))
    await flush()
    act(() => {
      for (let i = 0; i < 3; i++) result.current()
    })
    await flush()

    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(3)
    mockedCreateAudioPlayer.mock.calls.forEach((call) => expect(call[0]).toBe(source))
  })

  it('clamps a poolSize below 1 up to 1', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 0 }))
    await flush()
    act(() => {
      result.current()
      result.current()
    })
    await flush()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
  })

  it('clamps a poolSize above the max down to 16', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 100 }))
    await flush()
    act(() => {
      for (let i = 0; i < 30; i++) result.current()
    })
    await flush()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(16)
  })

  it('does not allocate any player synchronously on mount', () => {
    renderHook(() => useAudioPool('sound.wav', { poolSize: 4 }))
    expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
  })

  it('round-robins across the requested pool', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 4 }))
    await flush()

    act(() => {
      for (let i = 0; i < 5; i++) result.current()
    })
    await flush()
    const players = playersFor()

    expect(players[0].play).toHaveBeenCalledTimes(2)
    expect(players[1].play).toHaveBeenCalledTimes(1)
    expect(players[2].play).toHaveBeenCalledTimes(1)
    expect(players[3].play).toHaveBeenCalledTimes(1)
  })

  // A seek resolves at uneven times (AVPlayer's completion handler, then the bridge back to JS), so seeking on every trigger
  // turned evenly spaced triggers - a card deal's beat - into unevenly spaced sounds. A player rewinds after its clip instead.
  it('a rewound player just plays: the trigger does not wait on a seek', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav'))
    await flush()
    const players = playersFor()

    act(() => result.current())
    await flush()

    expect(players[0].play).toHaveBeenCalledTimes(1)
    expect(players[0].seekTo).not.toHaveBeenCalled()
  })

  it('rewinds a player as soon as its clip finishes, so its next turn only plays', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
    await flush()
    const [player] = playersFor()

    act(() => result.current())
    await flush()
    await act(async () => finish(player))
    expect(player.seekTo).toHaveBeenCalledTimes(1)
    expect(player.seekTo).toHaveBeenCalledWith(0)

    act(() => result.current())
    await flush()
    expect(player.play).toHaveBeenCalledTimes(2)
    expect(player.seekTo).toHaveBeenCalledTimes(1) // the trigger itself did not seek
  })

  // Android's ExoPlayer stays playWhenReady at the end of a clip, so a seek on its own starts it over: the clip finishes,
  // rewinds, plays again and never stops. The rewind has to pause first.
  it('pauses a finished player before rewinding it, so the rewind does not start the clip over', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
    await flush()
    const [player] = playersFor()

    act(() => result.current())
    await flush()
    await act(async () => finish(player))

    expect(player.pause).toHaveBeenCalledTimes(1)
    expect(player.pause.mock.invocationCallOrder[0]).toBeLessThan(player.seekTo.mock.invocationCallOrder[0])
    expect(player.play).toHaveBeenCalledTimes(1)
  })

  it('seeks to 0 before playing a player that has not rewound yet, so a retriggered clip restarts instead of resuming', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
    await flush()
    const [player] = playersFor()

    act(() => {
      result.current()
      result.current() // still playing the first: no finish yet
    })
    await flush()

    expect(player.seekTo).toHaveBeenCalledTimes(1)
    expect(player.seekTo).toHaveBeenCalledWith(0)
    expect(player.play).toHaveBeenCalledTimes(2)
    expect(player.seekTo.mock.invocationCallOrder[0]).toBeLessThan(player.play.mock.invocationCallOrder[1])
  })

  it('a rewind that resolves after a newer trigger does not mark the player ready', async () => {
    const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
    await flush()
    const [player] = playersFor()
    act(() => result.current())
    await flush()

    let resolveRewind = () => {}
    player.seekTo.mockImplementationOnce(() => new Promise<void>((resolve) => (resolveRewind = resolve)))
    await act(async () => finish(player)) // the rewind's seek is still in flight...
    act(() => result.current()) // ...when the player is triggered again: it seeks and plays
    await flush()
    await act(async () => resolveRewind()) // the old rewind lands while that clip plays
    expect(player.seekTo).toHaveBeenCalledTimes(2)

    act(() => result.current())
    await flush()
    // Not ready: the player is mid-clip, so this trigger has to seek too, or play() would be a no-op on a playing clip.
    expect(player.seekTo).toHaveBeenCalledTimes(3)
    expect(player.play).toHaveBeenCalledTimes(3)
  })

  it('overlapping presses land on different players instead of racing the same one', async () => {
    // The bug useAudioPool exists to fix: two presses close together must never touch the same
    // player, or the second press's seekTo(0) can abort the first press's still-in-flight play().
    const { result } = renderHook(() => useAudioPool('sound.wav'))
    await flush()

    act(() => {
      result.current()
      result.current()
    })
    await flush()
    const players = playersFor()

    expect(players).toHaveLength(2)
    expect(players[0].play).toHaveBeenCalledTimes(1)
    expect(players[1].play).toHaveBeenCalledTimes(1)
    expect(players[1].seekTo).not.toHaveBeenCalled() // a new player starts at 0
  })

  it('removes every pooled player on unmount', async () => {
    const { result, unmount } = renderHook(() => useAudioPool('sound.wav', { poolSize: 3 }))
    await flush()
    act(() => {
      for (let i = 0; i < 3; i++) result.current()
    })
    await flush()
    const players = playersFor()
    expect(players).toHaveLength(3)

    unmount()

    players.forEach((player) => {
      expect(player.remove).toHaveBeenCalledTimes(1)
      expect(player.addListener.mock.results[0].value.remove).toHaveBeenCalledTimes(1)
    })
  })

  it('cancels pending pool creation if unmounted before the deferred timer fires', () => {
    const { unmount } = renderHook(() => useAudioPool('sound.wav', { poolSize: 3 }))

    unmount()
    jest.runAllTimers()

    expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
  })

  it('tears down the old pool and builds a fresh one when poolSize changes', async () => {
    const { result, rerender } = renderHook(({ poolSize }) => useAudioPool('sound.wav', { poolSize }), { initialProps: { poolSize: 2 } })
    await flush()
    act(() => {
      result.current()
      result.current()
    })
    await flush()
    const firstPoolPlayers = playersFor()
    expect(firstPoolPlayers).toHaveLength(2)

    rerender({ poolSize: 5 })
    await flush()

    firstPoolPlayers.forEach((player) => expect(player.remove).toHaveBeenCalledTimes(1))
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(2 + 1)
  })

  describe('per-play volume and rate', () => {
    it('lets every player shift its pitch with its rate, grown ones included', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 2 }))
      await flush()
      act(() => {
        result.current()
        result.current()
      })
      await flush()

      expect(playersFor()).toHaveLength(2)
      playersFor().forEach((player) => expect(player.shouldCorrectPitch).toBe(false))
    })

    it('a play with no options writes no volume or rate: a new player is already at full volume and normal speed', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
      await flush()
      const [player] = playersFor()

      act(() => result.current())
      await flush()

      expect(player.volume).toBeUndefined()
      expect(player.setPlaybackRate).not.toHaveBeenCalled()
      expect(player.play).toHaveBeenCalledTimes(1)
    })

    it("writes a play's volume and rate before it plays", async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
      await flush()
      const [player] = playersFor()

      act(() => result.current({ volume: 0.4, rate: 1.5 }))
      await flush()

      expect(player.volume).toBe(0.4)
      expect(player.setPlaybackRate).toHaveBeenCalledWith(1.5)
      expect(player.setPlaybackRate.mock.invocationCallOrder[0]).toBeLessThan(player.play.mock.invocationCallOrder[0])
    })

    // The rate persists per player, so a later plain play has to put it back.
    it('rewrites a level only when it changes, including back to normal for a plain play', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
      await flush()
      const [player] = playersFor()

      act(() => result.current({ rate: 1.5 }))
      await flush()
      act(() => result.current({ rate: 1.5 }))
      await flush()
      expect(player.setPlaybackRate).toHaveBeenCalledTimes(1)

      act(() => result.current())
      await flush()
      expect(player.setPlaybackRate).toHaveBeenCalledTimes(2)
      expect(player.setPlaybackRate).toHaveBeenLastCalledWith(1)
    })

    it('clamps the volume to 0-1 and the rate to 0.5-2', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 2 }))
      await flush()

      act(() => {
        result.current({ volume: 3, rate: 5 })
        result.current({ volume: -1, rate: 0.1 }) // finds the first busy: played on a new player, at its own level
      })
      await flush()
      const [first, second] = playersFor()

      expect(first.volume).toBeUndefined() // 3 clamps to 1, which the player already has
      expect(first.setPlaybackRate).toHaveBeenCalledWith(2)
      expect(second.volume).toBe(0)
      expect(second.setPlaybackRate).toHaveBeenCalledWith(0.5)
    })

    it('plays a press event handed to it (onPress={play}) as a plain play', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 1 }))
      await flush()
      const [player] = playersFor()
      const play = result.current as unknown as (event: unknown) => void

      act(() => play({ nativeEvent: { pageX: 10 }, type: 'press' }))
      await flush()

      expect(player.play).toHaveBeenCalledTimes(1)
      expect(player.volume).toBeUndefined()
      expect(player.setPlaybackRate).not.toHaveBeenCalled()
    })
  })

  describe('audio session configuration', () => {
    it('configures the session exactly once on mount', async () => {
      renderHook(() => useAudioPool('sound.wav'))
      await flush()

      expect(mockedSetAudioModeAsync).toHaveBeenCalledTimes(1)
      expect(mockedSetAudioModeAsync).toHaveBeenCalledWith({ interruptionMode: 'mixWithOthers', playsInSilentMode: false })
    })

    it('only configures the session once across two separate pools', async () => {
      renderHook(() => useAudioPool('sound.wav'))
      renderHook(() => useAudioPool('other.wav'))
      await flush()

      expect(mockedSetAudioModeAsync).toHaveBeenCalledTimes(1)
    })

    it('skips the call when configureAudioSession is false, but still creates players', async () => {
      renderHook(() => useAudioPool('sound.wav', { configureAudioSession: false, poolSize: 3 }))
      await flush()

      expect(mockedSetAudioModeAsync).not.toHaveBeenCalled()
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
    })

    it('a pool turned off still opts the process out, so a later default pool does not configure the session', async () => {
      renderHook(() => useAudioPool('sound.wav', { configureAudioSession: false, enabled: false }))
      renderHook(() => useAudioPool('other.wav'))
      await flush()

      expect(mockedSetAudioModeAsync).not.toHaveBeenCalled()
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1) // the default pool's
    })

    it('a pool turned off does not configure the session', async () => {
      renderHook(() => useAudioPool('sound.wav', { enabled: false }))
      await flush()

      expect(mockedSetAudioModeAsync).not.toHaveBeenCalled()
    })

    it('poisons the guard process-wide once an opted-out pool mounts, so a later default pool does not override it', async () => {
      renderHook(() => useAudioPool('sound.wav', { configureAudioSession: false }))
      renderHook(() => useAudioPool('other.wav'))
      await flush()

      expect(mockedSetAudioModeAsync).not.toHaveBeenCalled()
    })

    it('cannot undo a configuration a default pool already triggered before the opt-out mounted', async () => {
      renderHook(() => useAudioPool('sound.wav'))
      renderHook(() => useAudioPool('other.wav', { configureAudioSession: false }))
      await flush()

      expect(mockedSetAudioModeAsync).toHaveBeenCalledTimes(1)
    })

    it('still creates players if setAudioModeAsync rejects', async () => {
      mockedSetAudioModeAsync.mockRejectedValueOnce(new Error('boom'))

      renderHook(() => useAudioPool('sound.wav', { poolSize: 2 }))
      await flush()

      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
    })
  })

  describe('growing only when plays overlap', () => {
    it('plays that never overlap stay on the one player', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 6 }))
      await flush()
      const [player] = playersFor()

      for (let i = 0; i < 5; i++) {
        act(() => result.current())
        await flush()
        await act(async () => finish(player))
      }

      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
      expect(player.play).toHaveBeenCalledTimes(5)
    })

    it('a play uses a ready player before growing', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 6 }))
      await flush()
      act(() => {
        result.current()
        result.current()
      })
      await flush()
      const [first, second] = playersFor()
      await act(async () => finish(first)) // the first is ready again, the second still playing

      act(() => {
        result.current() // after the first's turn comes the second's, but it's busy: the first plays
      })
      await flush()

      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(2)
      expect(first.play).toHaveBeenCalledTimes(2)
      expect(second.play).toHaveBeenCalledTimes(1)
    })

    it('makes one player a task as overlapping plays grow it, each playing its own play', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { poolSize: 4 }))
      await flush()

      act(() => {
        result.current()
        result.current({ volume: 0.2 })
        result.current({ volume: 0.4 })
        result.current({ volume: 0.6 })
      })
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1) // a play never makes a player itself
      const made: number[] = []
      for (let i = 0; i < 20; i++) made.push(await runPendingTasks())

      expect(made.filter((count) => count > 1)).toEqual([])
      const players = playersFor()
      expect(players).toHaveLength(4)
      expect(players.map((player) => player.volume)).toEqual([undefined, 0.2, 0.4, 0.6])
      players.forEach((player) => expect(player.play).toHaveBeenCalledTimes(1))
    })

    it('many pools mounted at once make their first players one a task', async () => {
      // Box Hockey's play screen, 2026-11-29: nine clips mounting together made 40 players in one go.
      for (let i = 0; i < 9; i++) renderHook(() => useAudioPool(`clip-${i}.wav`, { poolSize: i === 0 ? 8 : 4 }))

      const made: number[] = []
      for (let i = 0; i < 20; i++) made.push(await runPendingTasks())

      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(9)
      expect(made.filter((count) => count > 1)).toEqual([])
    })

    it('unmounting cancels a player still waiting to be made', async () => {
      const { result, unmount } = renderHook(() => useAudioPool('sound.wav'))
      await flush()
      act(() => {
        result.current()
        result.current()
      })

      unmount()
      await flush()

      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
    })

    it('a player that fails to be made does not hold up the others', async () => {
      // The failure surfaces as an unhandled rejection, which Jest would fail the test on: handle it here.
      const reject = Promise.reject.bind(Promise)
      const rejected = jest.spyOn(Promise, 'reject').mockImplementation((reason) => {
        const promise = reject(reason)
        promise.catch(() => {})
        return promise
      })
      try {
        mockedCreateAudioPlayer.mockImplementationOnce(() => {
          throw new Error('bad source')
        })
        const bad = renderHook(() => useAudioPool('bad.wav'))
        const good = renderHook(() => useAudioPool('good.wav'))
        await flush()

        expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(2)
        expect(rejected).toHaveBeenCalledWith(new Error('bad source'))
        act(() => {
          bad.result.current() // no player: nothing to play
          good.result.current()
        })
        await flush()
        expect(mockedCreateAudioPlayer.mock.results[1].value.play).toHaveBeenCalledTimes(1)
      } finally {
        rejected.mockRestore()
      }
    })
  })

  describe('enabled', () => {
    it('makes no players while off, and plays do nothing', async () => {
      const { result } = renderHook(() => useAudioPool('sound.wav', { enabled: false }))
      await flush()

      act(() => result.current())
      await flush()

      expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
    })

    it('makes its first player once turned on', async () => {
      const { result, rerender } = renderHook(({ enabled }) => useAudioPool('sound.wav', { enabled }), { initialProps: { enabled: false } })
      await flush()

      rerender({ enabled: true })
      await flush()
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)

      act(() => result.current())
      await flush()
      expect(playersFor()[0].play).toHaveBeenCalledTimes(1)
    })

    it('removes its players when turned off, and plays nothing until turned on again', async () => {
      const { result, rerender } = renderHook(({ enabled }) => useAudioPool('sound.wav', { enabled }), { initialProps: { enabled: true } })
      await flush()
      act(() => {
        result.current()
        result.current()
      })
      await flush()
      const players = playersFor()
      expect(players).toHaveLength(2)

      rerender({ enabled: false })
      players.forEach((player) => {
        expect(player.remove).toHaveBeenCalledTimes(1)
        expect(player.addListener.mock.results[0].value.remove).toHaveBeenCalledTimes(1)
      })
      act(() => result.current())
      await flush()
      players.forEach((player) => expect(player.play).toHaveBeenCalledTimes(1))
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(2)

      rerender({ enabled: true })
      await flush()
      expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(3) // one, to start
    })

    it('turned off before its first player is made, makes none', async () => {
      const { rerender } = renderHook(({ enabled }) => useAudioPool('sound.wav', { enabled }), { initialProps: { enabled: true } })
      rerender({ enabled: false })
      await flush()

      expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
    })
  })
})
