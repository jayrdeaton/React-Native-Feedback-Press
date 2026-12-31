import type { ComponentProps, ComponentType } from 'react'
import type { TouchableOpacityProps } from 'react-native'
import type * as RNPaper from 'react-native-paper'

import { Button, Chip, FAB, IconButton, TouchableOpacity, TouchableRipple } from '../index'

// A wrapper goes wherever Paper's own component would (auto-paper's `pressables` has Paper's types), so it has to take
// everything Paper's takes. PaperContext.ts copies Paper's props by hand, and tsc checks the copy here.
type Slots = {
  Button: ComponentType<RNPaper.ButtonProps>
  Chip: ComponentType<RNPaper.ChipProps>
  FAB: ComponentType<RNPaper.FABProps>
  IconButton: ComponentType<RNPaper.IconButtonProps>
  TouchableOpacity: ComponentType<TouchableOpacityProps>
  TouchableRipple: ComponentType<RNPaper.TouchableRippleProps>
}

const slots: Slots = { Button, Chip, FAB, IconButton, TouchableOpacity, TouchableRipple }

// An icon, a label or both, but not neither.
const label: ComponentProps<typeof FAB> = { label: 'Add' }
// @ts-expect-error Paper's draws nothing without one of them.
const neither: ComponentProps<typeof FAB> = { onPress: () => {} }

it("fits Paper's own types", () => {
  expect(Object.values(slots).every(Boolean)).toBe(true)
  expect([label, neither]).toHaveLength(2)
})
