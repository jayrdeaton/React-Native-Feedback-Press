import { Pressable } from 'react-native'

import { type TouchableRippleProps, useFeedbackPressPaper } from '../../PaperContext'
import { pressOnSpace } from '../../pressOnSpace'
import { useFeedbackHandlers } from '../../useFeedbackHandlers'
import { fallbackColors } from './fallbackStyles'

export type { TouchableRippleProps }

// What a child drawn by state reads where React Native doesn't say: only the web reports these two. Spread, not written out beside the
// real state: Expo's web types make both of them certain, and an app on those types then fails its type check.
const NO_POINTER = { focused: false, hovered: false }

export const TouchableRipple = (props: TouchableRippleProps) => {
  const paper = useFeedbackPressPaper()
  const { children, ...wired } = pressOnSpace(useFeedbackHandlers(props))

  if (paper) return <paper.TouchableRipple {...wired}>{children}</paper.TouchableRipple>

  // No `paper` injected: plain-RN fallback, not a Material Design reproduction.
  // TouchableRipple doesn't impose its own visual style in Paper either, so there's no
  // wrapper style here, just a real ripple on Android via android_ripple. onPressOut/
  // delayLongPress forwarded alongside onLongPress/onPress/onPressIn - see Button.tsx's own
  // comment for why (useHoldToRepeat's onPressOut is what stops its repeat interval on release).
  return (
    <Pressable android_ripple={{ color: fallbackColors.tint }} delayLongPress={wired.delayLongPress} onLongPress={wired.onLongPress} onPress={wired.onPress} onPressIn={wired.onPressIn} onPressOut={wired.onPressOut}>
      {typeof children === 'function' ? (state) => children({ ...NO_POINTER, ...state }) : children}
    </Pressable>
  )
}
