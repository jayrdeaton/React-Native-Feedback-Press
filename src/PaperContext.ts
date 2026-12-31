import { type ComponentType, createContext, type ReactNode, useContext } from 'react'
import type { GestureResponderEvent, ImageSourcePropType, StyleProp, TextStyle } from 'react-native'

import type { SoundConfig } from './SoundContext'

// Local mirrors of react-native-paper's component prop shapes, limited to what this
// package's wrappers touch plus a pass-through index signature. This intentionally avoids
// `typeof import('react-native-paper')`, which would force TypeScript to resolve the
// peer's real type declarations even for consumers who never installed it. Paper is a
// genuinely optional injection now (see `FeedbackPressProvider`'s `paper` prop), not a hard
// or auto-detected dependency, and every wrapper renders a working plain-RN fallback when
// it's omitted rather than throwing.

// What Paper takes as an icon: a name, an image (`require('./x.png')` or `{ uri }`), an image or name with the direction it
// flips in, or a function that draws one.
export type IconValue = string | ImageSourcePropType | { source: string | ImageSourcePropType; direction: 'auto' | 'ltr' | 'rtl' } | ((props: { color: string; size: number }) => ReactNode)

export type ButtonProps = {
  children: ReactNode
  mode?: 'contained' | 'contained-tonal' | 'elevated' | 'outlined' | 'text'
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number
  onLongPress?: (e: GestureResponderEvent) => void
  onPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

export type IconButtonProps = {
  icon: IconValue
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number | null
  onLongPress?: (e: GestureResponderEvent) => void
  onPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

export type TouchableRippleProps = {
  // Paper hands a function `hovered` and `focused` too, which only the web sets.
  children: ReactNode | ((state: { focused: boolean; hovered: boolean; pressed: boolean }) => ReactNode)
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number | null
  onLongPress?: (e: GestureResponderEvent) => void
  onPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

export type CardProps = {
  children: ReactNode
  // Paper's real type discriminates 'outlined' as required-with-mode vs optional for
  // 'elevated'/'contained', simplified to a plain optional union here, same tradeoff as
  // onLongPress below, to avoid mirroring the full discriminated-union shape.
  mode?: 'contained' | 'elevated' | 'outlined'
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number
  // Paper's Card.onLongPress is () => void (no event arg)
  onLongPress?: () => void
  onPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

export type CardContentProps = { children: ReactNode; [prop: string]: unknown }

export type CardTitleProps = {
  left?: (props: { size: number }) => ReactNode
  right?: (props: { size: number }) => ReactNode
  subtitle?: ReactNode
  title: ReactNode
  [prop: string]: unknown
}

export type CardActionsProps = { children: ReactNode; [prop: string]: unknown }

export type CardCoverProps = { source: ImageSourcePropType; [prop: string]: unknown }

export type ChipProps = {
  children: ReactNode
  mode?: 'flat' | 'outlined'
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number
  // Paper's Chip.onLongPress is () => void (no event arg)
  onLongPress?: () => void
  onPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

// An icon, a label or both, as Paper has it: an extended FAB can be its label alone.
export type FABProps = ({ icon: IconValue; label?: string } | { icon?: IconValue; label: string }) & {
  mode?: 'elevated' | 'flat'
  // Both released-early opt-outs of a still-running onLongPress: onPressOut on release, or
  // delayLongPress to tune how long a press must hold before onLongPress fires at all (see
  // useHoldToRepeat, which wires both of these directly).
  delayLongPress?: number
  onLongPress?: (e: GestureResponderEvent) => void
  // FAB does not expose onPressIn, so the haptic fires on onPress instead
  onPress?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  size?: 'large' | 'medium' | 'small'
  // Swaps the default "selection fires on touch-down, notification separately on a completed
  // long-press" (so both can fire on one gesture) for "exactly one fires per gesture, never
  // both": selection is deferred to release and only actually fires if the press never escalated
  // to a long-press. See useFeedbackHandlers's own comment for the mechanics.
  exclusive?: boolean
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  variant?: 'primary' | 'secondary' | 'surface' | 'tertiary'
  [prop: string]: unknown
}

export type CheckboxProps = {
  // Fires on onPress: Paper's Checkbox doesn't declare an onPressIn of its own (unlike
  // Button/IconButton/TouchableRipple), so the haptic lands on release rather than touch-down.
  onPress?: (e: GestureResponderEvent) => void
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  status: 'checked' | 'indeterminate' | 'unchecked'
  [prop: string]: unknown
}

export type SwitchProps = {
  // Switch has no onPress/onPressIn at all, just a value-change callback, so the haptic
  // fires the moment the toggle actually flips, on onValueChange.
  onValueChange?: (value: boolean) => void
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  value?: boolean
  [prop: string]: unknown
}

export type SegmentedButtonsProps = {
  buttons: { disabled?: boolean; icon?: IconValue; label?: string; value: string }[]
  // SegmentedButtons has no onPress/onPressIn of its own: each internal button is Paper's
  // own private implementation detail, so the haptic fires the moment the selected value
  // actually changes, on onValueChange. Typed as accepting either shape Paper's own
  // single-select/multi-select discriminated union produces, rather than mirroring that
  // full union, same simplification tradeoff Card/Chip's onLongPress takes.
  onValueChange?: (value: string | string[]) => void
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  // Paper's theme overrides, laid over this wrapper's own default (see segmentTheme.ts), so a
  // `roundness` given here wins. `object` rather than a mirror of Paper's deep-partial theme type.
  theme?: object
  value: string | string[]
  [prop: string]: unknown
}

export type AppbarActionProps = {
  icon: IconValue
  // Fires on onPress, not onPressIn, same as AppbarBackAction and for the same reason:
  // Appbar.BackAction is itself built on top of Appbar.Action internally in Paper's own
  // source (they share one underlying implementation).
  onPress?: () => void
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

export type AppbarBackActionProps = {
  // Optional param so this wrapper can invoke `onPress()` without an event.
  onPress?: (e?: GestureResponderEvent) => void
  // Opts this instance out of the provider's `sound` callback while keeping its haptic.
  soundDisabled?: boolean
  // Opts this instance out of haptics while keeping its sound - the independent counterpart to
  // soundDisabled above.
  hapticDisabled?: boolean
  // Overrides the provider's ambient `sound` config for just this instance, e.g. a distinct
  // sound for one particular button, without needing a second provider.
  sound?: SoundConfig
  [prop: string]: unknown
}

// The parts SettingsToggle and SettingsSection compose, rather than wrap: Paper's Text and Icon, and the theme colors they use.
export type PaperTextProps = { children?: ReactNode; style?: StyleProp<TextStyle>; variant: 'bodyLarge' | 'bodySmall' | 'labelMedium'; [prop: string]: unknown }

export type PaperIconProps = { color?: string; size: number; source: unknown }

export type PaperThemeColors = { onSurface: string; onSurfaceVariant: string; surfaceVariant: string; tertiary: string; tertiaryContainer: string }

export type PaperModuleShape = {
  Appbar: {
    Action: ComponentType<AppbarActionProps>
    BackAction: ComponentType<AppbarBackActionProps>
  }
  Button: ComponentType<ButtonProps>
  Card: ComponentType<CardProps> & {
    Actions: ComponentType<CardActionsProps>
    Content: ComponentType<CardContentProps>
    Cover: ComponentType<CardCoverProps>
    Title: ComponentType<CardTitleProps>
  }
  Checkbox: ComponentType<CheckboxProps>
  Chip: ComponentType<ChipProps>
  FAB: ComponentType<FABProps>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Icon: ComponentType<any>
  IconButton: ComponentType<IconButtonProps>
  // Only `.Host` is actually used internally (FeedbackPressProvider wraps its own children in it -
  // see that file's comment for why), but the bare component is included too so this type matches
  // Paper's real module shape exactly, the same completeness every other entry here aims for.
  Portal: ComponentType<{ children: ReactNode }> & {
    Host: ComponentType<{ children: ReactNode }>
  }
  // Paper's real SegmentedButtons type is a multiSelect-discriminated union (single-select:
  // `{ value: string; onValueChange: (v: string) => void }`, multi-select:
  // `{ value: string[]; multiSelect: true; onValueChange: (v: string[]) => void }`) that the
  // flat SegmentedButtonsProps above can't satisfy structurally, same tradeoff Card.tsx's
  // `props as any` spread takes for its own mode-discriminated union. Only this internal slot
  // is loosened; the public SegmentedButtonsProps type stays precise.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  SegmentedButtons: ComponentType<any>
  Switch: ComponentType<SwitchProps>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Text: ComponentType<any>
  TouchableRipple: ComponentType<TouchableRippleProps>
  useTheme: () => { colors: PaperThemeColors }
}

// react-native-paper is no longer auto-detected via require() - Metro doesn't rewrite a
// require()-in-try/catch call into its module graph inside an ESM (.mjs) build, so the
// module-level auto-detection this package used to do silently broke as soon as consumers'
// bundlers resolved this package's ESM entry point. <FeedbackPressProvider paper={...}> now
// receives the already-imported module directly instead, and every wrapper renders a plain
// bare-RN fallback rather than throwing when it's omitted.
export const PaperContext = createContext<PaperModuleShape | null>(null)

export const useFeedbackPressPaper = () => useContext(PaperContext)
