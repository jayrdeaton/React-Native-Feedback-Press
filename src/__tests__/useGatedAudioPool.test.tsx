import { act, renderHook } from '@testing-library/react'
import * as audio from 'expo-audio'
import React from 'react'

import { __resetAudioSessionConfiguredForTests } from '../audio/audioSession'
import { __resetPlayerCreationQueueForTests } from '../audio/playerQueue'
import { useGatedAudioPool } from '../audio/useGatedAudioPool'
import { FeedbackPressProvider } from '../FeedbackPressProvider'
import { useSoundSettings } from '../useSoundSettings'

const mockedCreateAudioPlayer = audio.createAudioPlayer as jest.Mock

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

// Same trick as useAudioPool.test.ts: the Nth mock result is the exact player instance the pool's
// Nth createAudioPlayer(source) call created.
const playersFor = () => mockedCreateAudioPlayer.mock.results.map((r) => r.value)

describe('useGatedAudioPool', () => {
  it('plays when sound is enabled (the default)', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider>{children}</FeedbackPressProvider>
    const { result } = renderHook(() => useGatedAudioPool('sound.wav'), { wrapper })
    await flush()

    act(() => result.current())
    await flush()

    expect(playersFor()[0].play).toHaveBeenCalledTimes(1)
  })

  it('makes no players and plays nothing while sound is disabled', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider soundInitialValue={{ enabled: false }}>{children}</FeedbackPressProvider>
    const { result } = renderHook(() => useGatedAudioPool('sound.wav', { poolSize: 8 }), { wrapper })
    await flush()

    act(() => result.current())
    await flush()

    expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
  })

  it('makes each pool its first player once sound is turned on, and plays', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider soundInitialValue={{ enabled: false }}>{children}</FeedbackPressProvider>
    const { result } = renderHook(() => ({ goal: useGatedAudioPool('goal.wav', { poolSize: 8 }), bounce: useGatedAudioPool('bounce.wav'), sound: useSoundSettings() }), { wrapper })
    await flush()
    expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()

    act(() => result.current.sound.set({ enabled: true }))
    await flush()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(2)

    act(() => result.current.goal())
    await flush()
    expect(playersFor()[0].play).toHaveBeenCalledTimes(1)
  })

  it('removes its players when sound is turned off, and plays nothing', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider>{children}</FeedbackPressProvider>
    const { result } = renderHook(() => ({ play: useGatedAudioPool('sound.wav'), sound: useSoundSettings() }), { wrapper })
    await flush()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
    const [player] = playersFor()

    act(() => result.current.sound.set({ enabled: false }))
    expect(player.remove).toHaveBeenCalledTimes(1)
    act(() => result.current.play())
    await flush()

    expect(player.play).not.toHaveBeenCalled()
    expect(mockedCreateAudioPlayer).toHaveBeenCalledTimes(1)
  })

  it("stays off with the caller's own enabled: false, whatever the setting", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider>{children}</FeedbackPressProvider>
    const { result } = renderHook(() => useGatedAudioPool('sound.wav', { enabled: false }), { wrapper })
    await flush()

    act(() => result.current())
    await flush()

    expect(mockedCreateAudioPlayer).not.toHaveBeenCalled()
  })
})
