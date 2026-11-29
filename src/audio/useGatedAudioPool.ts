import { AudioSource } from 'expo-audio'
import { useCallback } from 'react'

import { useSoundSettings } from '../useSoundSettings'
import type { PlayAudio } from './audioLevel'
import { type AudioPoolOptions, useAudioPool } from './useAudioPool'

/**
 * `useAudioPool` gated on the shared `useSoundSettings` toggle - for gameplay SFX that play
 * outside the button-press pipeline, which already gates its own `sound` callbacks on this same
 * setting internally (see `useFeedbackHandlers`' `fire`). Call once per distinct clip, same as
 * `useAudioPool` itself; each play takes the same `PlayOptions`.
 *
 * While sound is off the pool has no players at all (the setting is its `enabled`), so a screen
 * that mounts many gameplay sounds costs nothing then; turning sound on makes each pool's first
 * player a tick later. An `enabled: false` of the caller's own keeps it off whatever the setting.
 */
export function useGatedAudioPool(source: AudioSource, options?: AudioPoolOptions): PlayAudio {
  const { settings } = useSoundSettings()
  const play = useAudioPool(source, { ...options, enabled: settings.enabled && options?.enabled !== false })
  return useCallback<PlayAudio>(
    (playOptions) => {
      if (settings.enabled) play(playOptions)
    },
    [settings.enabled, play]
  )
}
