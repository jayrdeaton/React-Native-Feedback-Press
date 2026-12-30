import type { ComponentType, ReactNode } from 'react'
import { Text, type TextStyle } from 'react-native'

import { type IconValue, type PaperIconProps, type PaperTextProps, type PaperThemeColors, type TouchableRippleProps, useFeedbackPressPaper } from '../../PaperContext'
import { Pressable } from '../native/Pressable'
import { fallbackColors } from './fallbackStyles'
import { renderFallbackIcon } from './renderFallbackIcon'
import { TouchableRipple } from './TouchableRipple'

// What SettingsToggle and SettingsSection draw with. Unlike the wrappers here they have no Paper component of their own to
// render, so they compose Paper's Text, Icon and theme colors, or plain-RN stand-ins when `paper` isn't injected.
export type SettingsLook = {
  colors: PaperThemeColors
  Icon: ComponentType<PaperIconProps>
  Text: ComponentType<PaperTextProps>
  Touchable: ComponentType<TouchableRippleProps>
}

const fallbackText: Record<PaperTextProps['variant'], TextStyle> = {
  bodyLarge: { fontSize: 16 },
  bodySmall: { fontSize: 12 },
  labelMedium: { fontSize: 12, fontWeight: '600' }
}

const FallbackText = ({ children, style, variant, ...rest }: PaperTextProps) => (
  <Text {...rest} style={[fallbackText[variant], style]}>
    {children}
  </Text>
)

const FallbackIcon = ({ color, size, source }: PaperIconProps) => renderFallbackIcon(source as IconValue, color, size)

const FALLBACK_LOOK: SettingsLook = {
  colors: {
    onSurface: fallbackColors.text,
    onSurfaceVariant: fallbackColors.tint,
    surfaceVariant: fallbackColors.background,
    // On has to differ from off without Paper too: dark with a light icon.
    tertiary: '#ffffff',
    tertiaryContainer: fallbackColors.tint
  },
  Icon: FallbackIcon,
  Text: FallbackText,
  // The native wrapper, not TouchableRipple: that one's own fallback forwards its press handlers only, and a row needs its
  // style, role and disabled state too.
  Touchable: Pressable as unknown as ComponentType<TouchableRippleProps>
}

type LookProps = { children: (look: SettingsLook) => ReactNode }

const PaperLook = ({ children, paper }: LookProps & { paper: NonNullable<ReturnType<typeof useFeedbackPressPaper>> }) => {
  const { colors } = paper.useTheme()
  return children({ colors, Icon: paper.Icon, Text: paper.Text, Touchable: TouchableRipple })
}

// A component rather than a hook, so Paper's useTheme is only ever called where Paper was injected.
export const WithSettingsLook = ({ children }: LookProps) => {
  const paper = useFeedbackPressPaper()
  return paper ? <PaperLook paper={paper}>{children}</PaperLook> : children(FALLBACK_LOOK)
}
