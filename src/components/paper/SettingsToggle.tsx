import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

import type { IconValue } from '../../PaperContext'
import type { SoundConfig } from '../../SoundContext'
import { WithSettingsLook } from './settingsLook'

export type SettingsToggleProps = {
  // A line under the label. It's read out after the label too, so it can say why a row is disabled.
  caption?: string
  disabled?: boolean
  // Opts this instance out of haptics while keeping its sound.
  hapticDisabled?: boolean
  // One icon for both states, or [on, off]. Always a pair when it's an array, so an image given as a list of sizes goes in one.
  icon: Exclude<IconValue, unknown[]> | [on: IconValue, off: IconValue]
  label: string
  onValueChange: (value: boolean) => void
  // Overrides the provider's ambient `sound` config for just this instance.
  sound?: SoundConfig
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  style?: StyleProp<ViewStyle>
  value: boolean
  [prop: string]: unknown
}

// How far the row reaches past its icon and its words on each side.
const ROW_REACH = 12

// An on/off setting as a full-width row: a rounded icon badge, filled while it's on, and a label over a caption. The whole row
// is the control, so there's no Switch inside it: a screen reader finds one switch, not a button around another control.
// `role` and `aria-checked` rather than accessibilityRole/accessibilityState, since react-native-web ignores the state.
export const SettingsToggle = ({ caption, icon, label, onValueChange, style, value, ...rest }: SettingsToggleProps) => {
  const [onIcon, offIcon] = Array.isArray(icon) ? icon : [icon, icon]
  return (
    <WithSettingsLook>
      {({ colors, Icon, Text, Touchable }) => (
        <Touchable accessibilityLabel={caption ? `${label}, ${caption}` : label} {...rest} aria-checked={value} onPress={() => onValueChange(!value)} role='switch' style={[styles.row, style]}>
          <View style={styles.content}>
            <View style={[styles.badge, { backgroundColor: value ? colors.tertiaryContainer : colors.surfaceVariant }]}>
              <Icon color={value ? colors.tertiary : colors.onSurfaceVariant} size={18} source={value ? onIcon : offIcon} />
            </View>
            <View style={styles.text}>
              <Text style={{ color: colors.onSurface }} variant='bodyLarge'>
                {label}
              </Text>
              {caption ? (
                <Text numberOfLines={1} style={{ color: colors.onSurfaceVariant }} variant='bodySmall'>
                  {caption}
                </Text>
              ) : null}
            </View>
          </View>
        </Touchable>
      )}
    </WithSettingsLook>
  )
}

// @tastic/hud's own Settings rows (BaseSettingsDialog's toggleButton and SettingIcon), so a row here sits among them unnoticed.
const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12
  },
  // The negative margin gives the press and hover highlight room around the icon while the icon stays lined up with the
  // section labels. The parent needs 12pt of side padding for it to reach into.
  row: {
    borderRadius: 12,
    marginHorizontal: -ROW_REACH,
    overflow: 'hidden',
    paddingHorizontal: ROW_REACH,
    paddingVertical: 10
  },
  text: {
    flexShrink: 1
  }
})
