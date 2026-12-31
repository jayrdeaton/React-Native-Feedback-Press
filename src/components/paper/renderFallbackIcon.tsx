import type { ReactNode } from 'react'
import { Image, type ImageSourcePropType, Text } from 'react-native'

import type { IconValue } from '../../PaperContext'
import { fallbackColors, fallbackStyles } from './fallbackStyles'

const isDirectional = (icon: object): icon is { source: string | ImageSourcePropType } => 'source' in icon

// Best-effort rendering for react-native-paper's `icon` prop shape (a vector-icon name
// string, an image, or a render function) without react-native-paper or any icon font installed.
export const renderFallbackIcon = (icon: IconValue, color: string = fallbackColors.text, size = 20): ReactNode => {
  if (typeof icon === 'function') return icon({ color, size })
  if (typeof icon === 'string') return <Text style={[fallbackStyles.iconText, { color, fontSize: size * 0.75 }]}>{icon.slice(0, 1).toUpperCase()}</Text>
  if (typeof icon === 'object' && isDirectional(icon)) return renderFallbackIcon(icon.source, color, size)
  // Paper tints an image icon with the icon's color too.
  return <Image source={icon as ImageSourcePropType} style={{ height: size, tintColor: color, width: size }} />
}
