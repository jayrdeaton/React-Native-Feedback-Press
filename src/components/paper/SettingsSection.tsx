import type { ReactNode } from 'react'
import { type StyleProp, StyleSheet, type TextStyle, View, type ViewStyle } from 'react-native'

import type { IconValue } from '../../PaperContext'
import { WithSettingsLook } from './settingsLook'

export type SettingsSectionProps = {
  // A line under the label, about the whole section.
  caption?: string
  // Left out for a heading on its own.
  children?: ReactNode
  // A small icon before the label.
  icon?: IconValue
  // Written in Title Case and drawn in capitals, so a screen reader reads words. Left out for content that needs no heading.
  label?: string
  // Laid over the label's own type, for an app with its own lettering.
  labelStyle?: StyleProp<TextStyle>
  style?: StyleProp<ViewStyle>
  [prop: string]: unknown
}

// A group of settings under a small, spaced-out heading, as @tastic/hud's Settings sheet heads its own.
export const SettingsSection = ({ caption, children, icon, label, labelStyle, style, ...rest }: SettingsSectionProps) => (
  <WithSettingsLook>
    {({ colors, Icon, Text }) => (
      <View {...rest} style={[styles.section, style]}>
        {label || caption ? (
          <View style={styles.heading}>
            {label ? (
              <View style={styles.labelRow}>
                {icon ? <Icon color={colors.onSurfaceVariant} size={14} source={icon} /> : null}
                <Text accessibilityLabel={label} role='heading' style={[styles.label, { color: colors.onSurfaceVariant }, labelStyle]} variant='labelMedium'>
                  {label.toUpperCase()}
                </Text>
              </View>
            ) : null}
            {caption ? (
              <Text style={{ color: colors.onSurfaceVariant }} variant='bodySmall'>
                {caption}
              </Text>
            ) : null}
          </View>
        ) : null}
        {children}
      </View>
    )}
  </WithSettingsLook>
)

const styles = StyleSheet.create({
  heading: {
    gap: 2
  },
  label: {
    flexShrink: 1,
    letterSpacing: 2
  },
  labelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6
  },
  section: {
    gap: 12
  }
})
