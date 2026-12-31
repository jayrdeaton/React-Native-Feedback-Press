import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { Platform, Pressable as RNPressable, Vibration } from 'react-native'

import { FeedbackPressProvider } from '../FeedbackPressProvider'
import { Checkbox, Pressable, SettingsToggle, TouchableRipple } from '../index'
import type { PaperModuleShape } from '../PaperContext'
import { pressOnSpace } from '../pressOnSpace'

// The real react-native-web, not the shared stand-in: which keys press what is its code, so a mock would only test itself.
jest.mock('react-native', () => jest.requireActual('react-native-web'))

const click = jest.fn()
const pop = jest.fn()
// Paper's TouchableRipple is a Pressable with a ripple drawn in it, so it's stood in for by the Pressable alone.
const paper = { Portal: { Host: React.Fragment }, TouchableRipple: RNPressable } as unknown as PaperModuleShape
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <FeedbackPressProvider paper={paper} sound={{ selection: click, notification: pop }} soundInitialValue={{ enabled: true }}>
    {children}
  </FeedbackPressProvider>
)

// A key as the browser sends it, down and up. `down` is false when the page was kept from acting on it (scrolling, for Space).
const down = (element: Element, key: string, init = {}) => fireEvent.keyDown(element, { key, ...init })
const up = (element: Element, key: string) => fireEvent.keyUp(element, { key })
const press = (element: Element, key: string) => {
  const allowed = down(element, key)
  up(element, key)
  return allowed
}

const touchables = [
  ['Pressable', Pressable],
  ['TouchableRipple', TouchableRipple]
] as unknown as [string, React.ComponentType<Record<string, unknown>>][]
const roles = ['radio', 'checkbox', 'switch']

beforeEach(() => jest.clearAllMocks())

describe.each(touchables)('%s on the web', (_name, Touchable) => {
  const show = (props: Record<string, unknown> = {}) => {
    const onPress = jest.fn()
    render(<Touchable accessibilityRole='radio' onPress={onPress} testID='control' {...props} />, { wrapper })
    const control = screen.getByTestId('control')
    act(() => control.focus())
    return { control, onPress }
  }

  it.each(roles)('is pressed once by Space as a %s, with one sound, and the page stays put', (accessibilityRole) => {
    const { control, onPress } = show({ accessibilityRole })
    expect(down(control, ' ')).toBe(false)
    expect(click).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
    up(control, ' ')
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)
    expect(pop).not.toHaveBeenCalled()
  })

  it('takes the role from `role` too', () => {
    const { control, onPress } = show({ accessibilityRole: undefined, role: 'switch' })
    press(control, ' ')
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('is the press Return is, in the same order', () => {
    const calls: string[] = []
    const record = (name: string) => () => void calls.push(name)
    const { control } = show({ onLongPress: record('long'), onPress: record('press'), onPressIn: record('in'), onPressOut: record('out') })
    press(control, 'Enter')
    const byReturn = calls.splice(0)
    press(control, ' ')
    expect(calls).toEqual(byReturn)
    expect(calls).toEqual(['in', 'out', 'press'])
  })

  it('is pressed again by the next Space', () => {
    const { control, onPress } = show()
    press(control, ' ')
    press(control, ' ')
    press(control, ' ')
    expect(onPress).toHaveBeenCalledTimes(3)
    expect(click).toHaveBeenCalledTimes(3)
  })

  it('is pressed once by Space held down, which never scrolls', () => {
    const { control, onPress } = show()
    down(control, ' ')
    expect(down(control, ' ', { repeat: true })).toBe(false)
    expect(down(control, ' ', { repeat: true })).toBe(false)
    up(control, ' ')
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it("isn't pressed by a Space already down when it was focused", () => {
    const { control, onPress } = show()
    expect(down(control, ' ', { repeat: true })).toBe(false)
    up(control, ' ')
    expect(onPress).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })

  it("isn't pressed when Space is let go somewhere else", () => {
    const { control, onPress } = show()
    down(control, ' ')
    up(document.body, ' ')
    expect(onPress).not.toHaveBeenCalled()
    press(control, ' ')
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does nothing while disabled, and leaves the page its Space', () => {
    const onPressIn = jest.fn()
    const { control, onPress } = show({ disabled: true, onPressIn })
    expect(press(control, ' ')).toBe(true)
    expect(onPress).not.toHaveBeenCalled()
    expect(onPressIn).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })

  it('adds nothing to a button, a real one that the browser clicks itself', () => {
    const { control, onPress } = show({ accessibilityRole: 'button' })
    expect(control.tagName).toBe('BUTTON')
    press(control, ' ')
    expect(click).toHaveBeenCalledTimes(1)
    // jsdom doesn't turn Space into a click, so a press here would be one of ours on top of the browser's.
    expect(onPress).not.toHaveBeenCalled()
  })

  it.each([undefined, 'link', 'tab'])("doesn't give Space to a control with the role %s", (accessibilityRole) => {
    const { control, onPress } = show({ accessibilityRole })
    expect(press(control, ' ')).toBe(true)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('leaves the other keys alone', () => {
    const { control, onPress } = show()
    expect(press(control, 'a')).toBe(true)
    expect(press(control, 'ArrowDown')).toBe(true)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('leaves Space to a control inside it', () => {
    const { onPress } = show({ children: <input data-testid='inner' role='switch' type='checkbox' /> })
    expect(press(screen.getByTestId('inner'), ' ')).toBe(true)
    expect(onPress).not.toHaveBeenCalled()
  })

  it("runs the caller's own onKeyDown, and leaves Space to it once it has prevented it", () => {
    const heard = jest.fn()
    const { control, onPress } = show({ onKeyDown: heard })
    press(control, ' ')
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ key: ' ' }))
    expect(onPress).toHaveBeenCalledTimes(1)

    cleanup()
    const own = show({ onKeyDown: (event: React.KeyboardEvent) => event.preventDefault() })
    press(own.control, ' ')
    expect(own.onPress).not.toHaveBeenCalled()
  })

  it('fires the haptic Return fires', () => {
    const vibrate = jest.spyOn(Vibration, 'vibrate')
    const { control } = show()
    press(control, 'Enter')
    const byReturn = vibrate.mock.calls.splice(0)
    press(control, ' ')
    expect(byReturn).toHaveLength(1)
    expect(vibrate.mock.calls).toEqual(byReturn)
  })

  it('takes sound and exclusive as any press does', () => {
    const own = jest.fn()
    const { control } = show({ exclusive: true, onLongPress: jest.fn(), sound: { selection: own } })
    down(control, ' ')
    expect(own).not.toHaveBeenCalled()
    up(control, ' ')
    expect(own).toHaveBeenCalledTimes(1)
    expect(click).not.toHaveBeenCalled()
  })
})

describe('Checkbox on the web', () => {
  // Paper's own Checkbox, since it's Paper that has to hand its touchable what this wrapper adds. That file alone: the whole of Paper
  // needs a peer that isn't installed here.
  const { Checkbox: PaperCheckbox } = jest.requireActual('react-native-paper/lib/commonjs/components/Checkbox/Checkbox')
  const paper = { Checkbox: PaperCheckbox, Portal: { Host: React.Fragment } } as unknown as PaperModuleShape
  // Paper warns that there's no icon font here to draw the tick with.
  beforeEach(() => void jest.spyOn(console, 'warn').mockImplementation(() => undefined))
  afterEach(() => jest.restoreAllMocks())

  const show = (props: Partial<React.ComponentProps<typeof Checkbox>> = {}) => {
    const onPress = jest.fn()
    render(
      <FeedbackPressProvider paper={paper} sound={{ selection: click }} soundInitialValue={{ enabled: true }}>
        <Checkbox accessibilityLabel='Walls' onPress={onPress} status='unchecked' {...props} />
      </FeedbackPressProvider>
    )
    const box = screen.getByRole('checkbox', { name: 'Walls' })
    act(() => box.focus())
    return { box, onPress }
  }

  it.each([
    ['checked', 'true'],
    ['unchecked', 'false'],
    ['indeterminate', 'mixed']
  ] as const)('says when it is %s', (status, said) => {
    expect(show({ status }).box.getAttribute('aria-checked')).toBe(said)
  })

  it('is pressed once by Space, with one sound, and the page stays put', () => {
    const { box, onPress } = show()
    expect(press(box, ' ')).toBe(false)
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['disabled', { disabled: true }],
    ['there to look at, with no onPress', { onPress: undefined }]
  ])('does nothing while %s', (_name, props) => {
    const { box, onPress } = show(props)
    expect(press(box, ' ')).toBe(true)
    expect(onPress).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })
})

describe('on the web', () => {
  it.each([true, false])('Space toggles a SettingsToggle at %s', (value) => {
    const onValueChange = jest.fn()
    render(<SettingsToggle icon='label' label='Tips' onValueChange={onValueChange} value={value} />)
    const row = screen.getByRole('switch', { name: 'Tips' })
    act(() => row.focus())
    press(row, ' ')
    expect(onValueChange.mock.calls).toEqual([[!value]])
  })
})

describe('native', () => {
  it.each(['ios', 'android'])('gets its props back untouched on %s', (os) => {
    jest.replaceProperty(Platform, 'OS', os as typeof Platform.OS)
    const props = { accessibilityRole: 'radio', onPress: jest.fn() }
    expect(pressOnSpace(props)).toBe(props)
    jest.restoreAllMocks()
  })
})
