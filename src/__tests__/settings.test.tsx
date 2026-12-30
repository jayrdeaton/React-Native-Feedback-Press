import { render } from '@testing-library/react'
import * as haptics from 'expo-haptics'
import React from 'react'
import { Pressable as RNPressable, StyleSheet, Switch as RNSwitch } from 'react-native'
import * as Paper from 'react-native-paper'

import { FeedbackPressProvider } from '../FeedbackPressProvider'
import { SettingsSection, SettingsToggle } from '../index'
import type { PaperModuleShape } from '../PaperContext'

const mockedHaptics = haptics as jest.Mocked<typeof haptics>
const mockPaper = Paper as unknown as PaperModuleShape

const MockTouchableRipple = Paper.TouchableRipple as unknown as jest.Mock
const MockText = Paper.Text as unknown as jest.Mock
const MockIcon = Paper.Icon as unknown as jest.Mock
const MockSwitch = Paper.Switch as unknown as jest.Mock
const MockPressable = RNPressable as unknown as jest.Mock
const MockRNSwitch = RNSwitch as unknown as jest.Mock

const mockEvent = {} as any
const flush = { marginHorizontal: 0 }
const lettering = { fontFamily: 'Sketch', letterSpacing: 0 }
const click = jest.fn()

const withPaper = ({ children }: { children: React.ReactNode }) => (
  <FeedbackPressProvider initialValue={{ vibrate: true }} paper={mockPaper} sound={{ selection: click }} soundInitialValue={{ enabled: true }}>
    {children}
  </FeedbackPressProvider>
)
const withoutPaper = ({ children }: { children: React.ReactNode }) => <FeedbackPressProvider initialValue={{ vibrate: true }}>{children}</FeedbackPressProvider>

const lastProps = (mock: jest.Mock) => mock.mock.calls[mock.mock.calls.length - 1][0]
// The props of the Paper Text that drew these words.
const textProps = (words: string) => MockText.mock.calls.map(([props]) => props).find((props) => props.children === words)

const icon: [string, string] = ['label', 'label-off']

beforeEach(() => {
  jest.clearAllMocks()
  // The shared mocks draw nothing: these two have to draw the row inside them.
  MockTouchableRipple.mockImplementation(({ children }) => children)
})

describe('SettingsToggle', () => {
  it('is one switch, with no control inside it', () => {
    render(<SettingsToggle icon={icon} label='Place Names' onValueChange={jest.fn()} value />, { wrapper: withPaper })
    expect(lastProps(MockTouchableRipple)).toMatchObject({ role: 'switch', 'aria-checked': true, accessibilityLabel: 'Place Names' })
    expect(MockTouchableRipple).toHaveBeenCalledTimes(1)
    expect(MockSwitch).not.toHaveBeenCalled()
    expect(MockRNSwitch).not.toHaveBeenCalled()
  })

  it.each([true, false])('hands over the opposite value when pressed at %s', (value) => {
    const onValueChange = jest.fn()
    render(<SettingsToggle icon={icon} label='Tips' onValueChange={onValueChange} value={value} />, { wrapper: withPaper })
    expect(lastProps(MockTouchableRipple)['aria-checked']).toBe(value)
    lastProps(MockTouchableRipple).onPress(mockEvent)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith(!value)
  })

  it('draws the on icon in the tertiary colors and the off icon in the muted ones', () => {
    const { rerender } = render(<SettingsToggle icon={icon} label='Tips' onValueChange={jest.fn()} value />, { wrapper: withPaper })
    expect(lastProps(MockIcon)).toMatchObject({ source: 'label', color: 'tertiary' })
    rerender(<SettingsToggle icon={icon} label='Tips' onValueChange={jest.fn()} value={false} />)
    expect(lastProps(MockIcon)).toMatchObject({ source: 'label-off', color: 'onSurfaceVariant' })
  })

  it('keeps a single icon, a name or a function, in both states', () => {
    const draw = () => null
    const { rerender } = render(<SettingsToggle icon='cactus' label='Deserts' onValueChange={jest.fn()} value={false} />, { wrapper: withPaper })
    expect(lastProps(MockIcon).source).toBe('cactus')
    rerender(<SettingsToggle icon={draw} label='Deserts' onValueChange={jest.fn()} value />)
    expect(lastProps(MockIcon).source).toBe(draw)
  })

  it('shows the caption and reads it after the label', () => {
    const { container } = render(<SettingsToggle caption='On in device settings' disabled icon={icon} label='Reduce Motion' onValueChange={jest.fn()} value />, { wrapper: withPaper })
    expect(container.textContent).toBe('Reduce MotionOn in device settings')
    expect(lastProps(MockTouchableRipple)).toMatchObject({ accessibilityLabel: 'Reduce Motion, On in device settings', disabled: true })
  })

  it("lets a caller's accessibilityLabel, testID and style through, but not another role", () => {
    render(<SettingsToggle accessibilityLabel='Tips for the map' icon={icon} label='Tips' onValueChange={jest.fn()} role='button' style={flush} testID='tips' value />, { wrapper: withPaper })
    const props = lastProps(MockTouchableRipple)
    expect(props).toMatchObject({ accessibilityLabel: 'Tips for the map', role: 'switch', testID: 'tips' })
    expect(StyleSheet.flatten(props.style)).toMatchObject({ marginHorizontal: 0, paddingHorizontal: 12 })
  })

  it('reaches 12pt past its content on both sides by default', () => {
    render(<SettingsToggle icon={icon} label='Tips' onValueChange={jest.fn()} value />, { wrapper: withPaper })
    expect(StyleSheet.flatten(lastProps(MockTouchableRipple).style)).toMatchObject({ marginHorizontal: -12, paddingHorizontal: 12 })
  })

  it('fires one selection, haptic and sound, on touch-down', () => {
    render(<SettingsToggle icon={icon} label='Tips' onValueChange={jest.fn()} value />, { wrapper: withPaper })
    lastProps(MockTouchableRipple).onPressIn(mockEvent)
    lastProps(MockTouchableRipple).onPress(mockEvent)
    expect(mockedHaptics.selectionAsync).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('takes hapticDisabled and soundDisabled, and keeps them off the Paper component', () => {
    render(<SettingsToggle hapticDisabled icon={icon} label='Haptics' onValueChange={jest.fn()} soundDisabled value />, { wrapper: withPaper })
    const props = lastProps(MockTouchableRipple)
    props.onPressIn(mockEvent)
    expect(mockedHaptics.selectionAsync).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
    expect(props).not.toHaveProperty('hapticDisabled')
    expect(props).not.toHaveProperty('soundDisabled')
  })

  it('is the same switch without paper injected', () => {
    MockPressable.mockImplementationOnce(({ children }) => children)
    const onValueChange = jest.fn()
    const { container } = render(<SettingsToggle caption='City names' disabled icon={icon} label='Place Names' onValueChange={onValueChange} value={false} />, { wrapper: withoutPaper })
    expect(MockTouchableRipple).not.toHaveBeenCalled()
    expect(MockText).not.toHaveBeenCalled()
    const props = lastProps(MockPressable)
    expect(props).toMatchObject({ role: 'switch', 'aria-checked': false, accessibilityLabel: 'Place Names, City names', disabled: true })
    // The icon's stand-in is its first letter.
    expect(container.textContent).toBe('LPlace NamesCity names')
    props.onPressIn(mockEvent)
    props.onPress(mockEvent)
    expect(mockedHaptics.selectionAsync).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith(true)
  })
})

describe('SettingsSection', () => {
  it('draws the label in capitals and reads it as written, as a heading', () => {
    const { container } = render(<SettingsSection label='Map Type'>rows</SettingsSection>, { wrapper: withPaper })
    expect(container.textContent).toBe('MAP TYPErows')
    expect(textProps('MAP TYPE')).toMatchObject({ accessibilityLabel: 'Map Type', role: 'heading', variant: 'labelMedium' })
    expect(MockIcon).not.toHaveBeenCalled()
  })

  it("lays labelStyle over the label's own type", () => {
    render(<SettingsSection label='Dice' labelStyle={lettering} />, { wrapper: withPaper })
    expect(StyleSheet.flatten(textProps('DICE').style)).toMatchObject({ color: 'onSurfaceVariant', fontFamily: 'Sketch', letterSpacing: 0 })
  })

  it('shows a caption and an icon', () => {
    render(<SettingsSection caption='Applies to next game' icon='cards' label='Rules' />, { wrapper: withPaper })
    expect(textProps('Applies to next game')).toMatchObject({ variant: 'bodySmall' })
    expect(lastProps(MockIcon)).toMatchObject({ source: 'cards', size: 14 })
  })

  it('draws no heading when it has no label or caption', () => {
    const { container } = render(<SettingsSection>rows</SettingsSection>, { wrapper: withPaper })
    expect(container.textContent).toBe('rows')
    expect(MockText).not.toHaveBeenCalled()
  })

  it('works without paper injected', () => {
    const { container } = render(
      <SettingsSection caption='Next game' label='Rules'>
        rows
      </SettingsSection>,
      { wrapper: withoutPaper }
    )
    expect(container.textContent).toBe('RULESNext gamerows')
    expect(MockText).not.toHaveBeenCalled()
  })
})
