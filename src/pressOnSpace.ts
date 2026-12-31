import { Platform } from 'react-native'

// The parts of React's keyboard event this reads. React Native's own types have no key events on a pressable.
type KeyDownEvent = {
  currentTarget: EventTarget
  defaultPrevented: boolean
  key: string
  preventDefault: () => void
  repeat: boolean
  stopPropagation: () => void
  target: EventTarget
}

// Controls the browser's own versions of which are pressed with Space.
const SPACE_ROLES = ['checkbox', 'radio', 'switch']

const isPressedWithSpace = (element: Element) => SPACE_ROLES.includes(element.getAttribute('role') ?? '') && element.getAttribute('aria-disabled') !== 'true'

const sendReturn = (type: 'keydown' | 'keyup', target: EventTarget) => target.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, code: 'Enter', key: 'Enter' }))

// On the document, as react-native-web's own is, since focus can move while the key is down. Return let go on another control
// presses nothing, so it's sent to wherever Space was let go. One function for every control, so listening twice is listening once.
const releaseSpace = (event: KeyboardEvent) => {
  if (event.key !== ' ' || !event.target) return
  document.removeEventListener('keyup', releaseSpace)
  sendReturn('keyup', event.target)
}

// react-native-web presses a focused control with Return whatever its role, but with Space only when it's a button, so a radio,
// checkbox or switch ignored the key browsers press them with. On the web this hands such a control Return for Space, down and up, so
// Space is the same press: one selection, Paper's ripple, `pressed` and all. Native gets its props back untouched.
//
// A caller's own onKeyDown runs first, and Space is left alone if that (or react-native-web, should it learn to) has prevented it.
export const pressOnSpace = <P extends object>(props: P): P => {
  if (Platform.OS !== 'web') return props
  const { onKeyDown } = props as { onKeyDown?: (event: KeyDownEvent) => void }
  return {
    ...props,
    onKeyDown: (event: KeyDownEvent) => {
      onKeyDown?.(event)
      // Only the control itself: a control inside it (React Native Web's Switch is a real checkbox) has its own Space.
      if (event.key !== ' ' || event.defaultPrevented || event.target !== event.currentTarget || !isPressedWithSpace(event.target as Element)) return
      // Or the page scrolls.
      event.preventDefault()
      event.stopPropagation()
      // Held down it repeats, and it can arrive held, from the control that opened this one's menu: neither is a press.
      if (event.repeat) return
      document.addEventListener('keyup', releaseSpace)
      sendReturn('keydown', event.target)
    }
  }
}
