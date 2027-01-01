import { useEffect, useMemo, useRef } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'

import { type SegmentedButtonsProps, useFeedbackPressPaper } from '../../PaperContext'
import { useFeedbackHandlers } from '../../useFeedbackHandlers'
import { fallbackStyles } from './fallbackStyles'
import { SEGMENT_THEME } from './segmentTheme'

export type { SegmentedButtonsProps }

const isPicked = (value: SegmentedButtonsProps['value'], own: string) => (Array.isArray(value) ? value.includes(own) : value === own)

// Paper says which segment is picked only through accessibilityState, which react-native-web drops, and it takes no props for a
// segment's touchable. So on the web it's written on the buttons themselves, as `aria-pressed`, which is what a button that stays
// down has. After every render, since Paper may have drawn a button anew. Native hears Paper's own.
const usePickedOnWeb = ({ buttons, value }: SegmentedButtonsProps) => {
  const row = useRef<View>(null)
  useEffect(() => {
    if (Platform.OS !== 'web') return
    const segments = (row.current as unknown as HTMLElement | null)?.querySelectorAll('[role="button"]') ?? []
    segments.forEach((segment, i) => buttons[i] && segment.setAttribute('aria-pressed', String(isPicked(value, buttons[i].value))))
  })
  return row
}

export const SegmentedButtons = (props: SegmentedButtonsProps) => {
  const paper = useFeedbackPressPaper()
  const { theme: ownTheme, ...wired } = useFeedbackHandlers(props, { onValueChange: 'selection' })
  // The caller's own values win. Memoized because Paper merges a theme again whenever it's a new object.
  const theme = useMemo(() => (ownTheme ? { ...SEGMENT_THEME, ...ownTheme } : SEGMENT_THEME), [ownTheme])

  const row = usePickedOnWeb(wired)

  if (paper) {
    const segments = <paper.SegmentedButtons {...wired} theme={theme} />
    if (Platform.OS !== 'web') return segments
    // No box of its own, so the row is laid out as if this weren't here.
    return (
      <View ref={row} style={styles.contents}>
        {segments}
      </View>
    )
  }

  // No `paper` injected: plain-RN fallback, not a Material Design reproduction. Single-select
  // behavior only in this fallback, since we can't detect Paper's multi-select mode without Paper.
  const { buttons, value } = wired
  return (
    <View style={fallbackStyles.segmentedRow}>
      {buttons.map((button) => {
        const selected = isPicked(value, button.value)
        return (
          <Pressable disabled={button.disabled} key={button.value} onPress={() => wired.onValueChange?.(button.value)} style={[fallbackStyles.segment, selected && fallbackStyles.segmentSelected, button.disabled && fallbackStyles.disabled]}>
            <Text style={[fallbackStyles.segmentText, selected && fallbackStyles.segmentTextSelected]}>{button.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  contents: { display: 'contents' }
})
