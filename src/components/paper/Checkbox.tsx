import { Platform, Pressable, Text, View } from 'react-native'

import { type CheckboxProps, useFeedbackPressPaper } from '../../PaperContext'
import { pressOnSpace } from '../../pressOnSpace'
import { useFeedbackHandlers } from '../../useFeedbackHandlers'
import { fallbackStyles } from './fallbackStyles'

export type { CheckboxProps }

export const Checkbox = (props: CheckboxProps) => {
  const paper = useFeedbackPressPaper()
  const { status, ...wired } = pressOnSpace(useFeedbackHandlers(props, { onPress: 'selection' }))
  // Paper gives its touchable the role and hands it the props it doesn't know, but says whether it's ticked only through
  // accessibilityState, which react-native-web drops. Native hears that one, so it's left to it.
  const ticked = Platform.OS === 'web' ? { 'aria-checked': status === 'indeterminate' ? 'mixed' : status === 'checked' } : undefined

  if (paper) return <paper.Checkbox {...wired} {...ticked} status={status} />

  // No `paper` injected: plain-RN fallback, not a Material Design reproduction.
  return (
    <Pressable onPress={wired.onPress}>
      <View style={fallbackStyles.checkboxBox}>
        {status === 'checked' ? <Text style={fallbackStyles.checkboxMark}>✓</Text> : null}
        {status === 'indeterminate' ? <Text style={fallbackStyles.checkboxMark}>-</Text> : null}
      </View>
    </Pressable>
  )
}
