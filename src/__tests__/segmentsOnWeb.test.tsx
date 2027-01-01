import { render, screen } from '@testing-library/react'
import React from 'react'
import { Platform, Pressable as RNPressable, Text, View } from 'react-native'

import { FeedbackPressProvider } from '../FeedbackPressProvider'
import { SegmentedButtons } from '../index'
import type { PaperModuleShape, SegmentedButtonsProps } from '../PaperContext'

// The real react-native-web: what it drops (accessibilityState) is why this is needed.
jest.mock('react-native', () => jest.requireActual('react-native-web'))

// What Paper's draws: a row of touchables that say which is picked through accessibilityState alone.
const PaperSegments = ({ buttons, value }: SegmentedButtonsProps) => (
  <View testID='row'>
    {buttons.map((button) => (
      <RNPressable accessibilityRole='button' accessibilityState={{ checked: value === button.value }} key={button.value}>
        <Text>{button.label}</Text>
      </RNPressable>
    ))}
  </View>
)
const paper = { Portal: { Host: React.Fragment }, SegmentedButtons: PaperSegments } as unknown as PaperModuleShape
const buttons = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' }
]
const Segments = (props: Partial<SegmentedButtonsProps>) => (
  <FeedbackPressProvider paper={paper}>
    <SegmentedButtons {...({ buttons, onValueChange: () => undefined, value: 'light', ...props } as SegmentedButtonsProps)} />
  </FeedbackPressProvider>
)
const said = () => screen.getAllByRole('button').map((button) => button.getAttribute('aria-pressed'))

afterEach(() => jest.restoreAllMocks())

describe('SegmentedButtons on the web', () => {
  it('says which segment is picked, and keeps up with it', () => {
    const { rerender } = render(<Segments />)
    expect(said()).toEqual(['true', 'false'])
    rerender(<Segments value='dark' />)
    expect(said()).toEqual(['false', 'true'])
  })

  it('says every one that is picked where there can be several', () => {
    render(<Segments {...({ multiSelect: true, value: ['light', 'dark'] } as Partial<SegmentedButtonsProps>)} />)
    expect(said()).toEqual(['true', 'true'])
  })

  it('covers a segment added later', () => {
    const { rerender } = render(<Segments />)
    rerender(<Segments buttons={[...buttons, { label: 'System', value: 'system' }]} />)
    expect(said()).toEqual(['true', 'false', 'false'])
  })

  it('leaves the row laid out as if nothing were round it', () => {
    render(<Segments />)
    expect(getComputedStyle(screen.getByTestId('row').parentElement as Element).display).toBe('contents')
  })

  it.each(['ios', 'android'])("is Paper's own and nothing else on %s", (os) => {
    jest.replaceProperty(Platform, 'OS', os as typeof Platform.OS)
    const { container } = render(<Segments />)
    expect(container.firstElementChild).toBe(screen.getByTestId('row'))
    expect(said()).toEqual([null, null])
  })
})
