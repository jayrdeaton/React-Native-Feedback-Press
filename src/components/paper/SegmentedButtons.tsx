import { useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'

import { type SegmentedButtonsProps, useFeedbackPressPaper } from '../../PaperContext'
import { useFeedbackHandlers } from '../../useFeedbackHandlers'
import { fallbackStyles } from './fallbackStyles'
import { SEGMENT_THEME } from './segmentTheme'

export type { SegmentedButtonsProps }

export const SegmentedButtons = (props: SegmentedButtonsProps) => {
  const paper = useFeedbackPressPaper()
  const { theme: ownTheme, ...wired } = useFeedbackHandlers(props, { onValueChange: 'selection' })
  // The caller's own values win. Memoized because Paper merges a theme again whenever it's a new object.
  const theme = useMemo(() => (ownTheme ? { ...SEGMENT_THEME, ...ownTheme } : SEGMENT_THEME), [ownTheme])

  if (paper) return <paper.SegmentedButtons {...wired} theme={theme} />

  // No `paper` injected: plain-RN fallback, not a Material Design reproduction. Single-select
  // behavior only in this fallback, since we can't detect Paper's multi-select mode without Paper.
  const { buttons, value } = wired
  return (
    <View style={fallbackStyles.segmentedRow}>
      {buttons.map((button) => {
        const selected = Array.isArray(value) ? value.includes(button.value) : value === button.value
        return (
          <Pressable disabled={button.disabled} key={button.value} onPress={() => wired.onValueChange?.(button.value)} style={[fallbackStyles.segment, selected && fallbackStyles.segmentSelected, button.disabled && fallbackStyles.disabled]}>
            <Text style={[fallbackStyles.segmentText, selected && fallbackStyles.segmentTextSelected]}>{button.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
