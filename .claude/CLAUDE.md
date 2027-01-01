# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# @rific/feedback-press

Haptic and sound feedback for React Native Paper and built-in pressables, with settings rows, and sound effects, loops and music in `./audio`. The pressables are drop-in replacements that fire `selection` haptics (and, optionally, an app-supplied sound) on touch-down and `notification` feedback on long press, with a single provider to toggle both globally.

Part of the `@rific` package ecosystem. Published at https://www.npmjs.com/package/@rific/feedback-press.

## Commands

```bash
npm run lint         # ESLint check
npm run fix           # Auto-fix lint issues
npm run typecheck    # TypeScript type check (tsc --noEmit)
npm test             # Jest (314 tests)
npm run test:watch   # Jest in watch mode
npm run build        # tsup, outputs CJS + ESM + types to dist/ (two entries: index.ts, audio/index.ts)
npm run build:watch  # tsup in watch mode
npm run verify        # lint + test + typecheck + build, in that order
```

Always run `npm run lint` before finishing any task.

## Release

Tag-based, using npm trusted publishing (OIDC, no token required):

```bash
npm run release:patch   # npm version patch && git push --follow-tags
npm run release:minor   # npm version minor && git push --follow-tags
npm run release:major   # npm version major && git push --follow-tags
```

`prepublishOnly` runs `build` automatically. `preversion` runs `verify` (lint + test + typecheck + build). The `publish.yml` workflow fires on `v*` tags and runs the shared `infinitetoken/Workflows` `npm-publish.yml` job (`id-token: write` for OIDC).

## Architecture

```
src/
  index.ts                    - main public exports (Provider, hooks, wrapper components, redux slices)
  audio/
    index.ts                  - public exports for the optional `./audio` subpath (useAudioPool, useGatedAudioPool, useLoopingAudio, useGatedLoopingAudio, useMusic, PlayOptions/PlayAudio, the rate bounds and loop timings)
    audioLevel.ts              - PlayOptions/PlayAudio, clampVolume/clampRate (0-1, 0.5-2: iOS caps the rate at 2), readPlayOptions (defensive, so `onPress={play}`'s event object plays as a plain play), and applyLevel, which writes a player's volume and rate only when they differ from what it last wrote; players are made with `shouldCorrectPitch = false` so the rate moves the pitch (varispeed on iOS, the pitch follows speed on Android, `preservesPitch` false on the web)
    audioSession.ts            - the process-wide audio session setup every pool and loop shares (prepareAudioSession, first caller wins, `configureAudioSession: false` opts the whole process out), and the test-only reset
    useLoopingAudio.ts         - one looping player driven by setLevel(volume, rate?): writes at most every LEVEL_MIN_INTERVAL_MS (50) and only on a change of 0.01 or more, silence and the first sound after it never held back; volume 0 silences at once and pauses PAUSE_AFTER_SILENCE_MS (250) later; a level set before the deferred player exists applies when it does (2026-11-12, for Labyrinth's marble roll); when the app becomes active, and again RESUME_CHECKS_MS (250, 1000) later, puts the player back as the loop left it (played if it should be heard, paused if it was silenced), since the system pauses players behind its back (2026-11-20, see "Loops after the app comes back" below)
    useGatedLoopingAudio.ts    - useLoopingAudio gated on useSoundSettings; turning sound off silences a playing loop even with no further setLevel
    useMusic.ts                - useMusic(source, volume, { fadeMs }): a music track on useLoopingAudio, gated on useMusicSettings (not sound); a change of volume fades over fadeMs (MUSIC_FADE_MS, 800) in LEVEL_MIN_INTERVAL_MS steps, so two tracks swapping volumes crossfade; Music off is silence at once (2026-11-14, for HexFleet's menu and battle music)
    playerQueue.ts             - the one queue every pool makes its players through, one createAudioPlayer a zero-delay task, the next scheduled only once the last has run (see "Pools that grow, one player a task" below), and its test-only reset
    useAudioPool.ts            - spreads presses across a small pool of expo-audio AudioPlayers so a fast repeat press never races a still-playing seekTo/play; starts with one player and grows (up to `poolSize`) only when a play finds every player busy, and has none at all while `enabled` is false; each player rewinds when its clip finishes (`playbackStatusUpdate`'s `didJustFinish`), pausing before the seek because Android's ExoPlayer stays playWhenReady at a clip's end and a bare `seekTo(0)` restarts it, looping every pooled player forever (found on an Android device 2026-11-14), so a trigger on a rewound player only calls `play()` (a seek on every trigger resolved at uneven times and made a steady run of triggers sound uneven; Solitaire's deal beat, 2026-10-17); each play takes `PlayOptions` (volume, rate), written in the same deferred tick before play() since a player's rate persists between plays; `expo` is a devDependency only so `AudioPlayer`'s `addListener` type-checks (expo-audio 58 takes `SharedObject` from `expo`, no longer `expo-modules-core`); lazily configures the shared (process-wide) audio session on first mount as `{ interruptionMode: 'mixWithOthers', playsInSilentMode: false }` (iOS `.ambient`: mixes with the user's music and is muted by the Ring/Silent switch)
    useGatedAudioPool.ts       - useAudioPool gated on the useSoundSettings `enabled` toggle, for gameplay SFX that play outside the button-press pipeline; the setting is the pool's `enabled`, so it has no players while sound is off
  FeedbackPressProvider.tsx    - Provider: composes HapticSettingsContext + SoundSettingsContext + MusicSettingsContext + PaperContext + SoundContext into one tree; useFeedbackPressContext/useFeedbackPressSoundContext/useFeedbackPressMusicContext read the resolved enabled flags
  MusicSettingsContext.ts      - MusicSettings type ({ enabled }), its own setting apart from sound; defaultMusicSettings is `!__DEV__` like sound's, and its React context
  HapticSettingsContext.ts     - HapticSettings type ({ vibrate }), defaultHapticSettings, and its React context
  SoundContext.ts              - SoundConfig type ({ selection?, notification? }) and its React context - the ambient app-supplied sound callbacks
  SoundSettingsContext.ts      - SoundSettings type ({ enabled }); defaultSoundSettings is `!__DEV__` (sound muted in dev/simulator by default), and its React context
  PaperContext.ts              - local mirrors of react-native-paper's component prop shapes (ButtonProps, CardProps, ChipProps, etc.) plus PaperModuleShape and the PaperContext/useFeedbackPressPaper hook that injects the Paper module without importing its real types (so consumers who never installed react-native-paper aren't forced to resolve it)
  useFeedbackHandlers.ts       - core wiring hook: maps a FeedbackWiring config onto a component's own event props (selection fires on touch-down, notification on long-press); implements `exclusive` mode (defers selection to onPressOut so only one of selection/notification ever fires per gesture) and strips the reserved soundDisabled/hapticDisabled/sound/exclusive props before they reach the underlying component
  useHapticSettings.ts         - useContext(HapticSettingsContext) wrapper
  useSoundSettings.ts          - useContext(SoundSettingsContext) wrapper
  useMusicSettings.ts          - useContext(MusicSettingsContext) wrapper
  useVibration.ts              - low-level haptic primitives (selection/notification/short/medium/long/double/custom + force* variants that ignore the enabled toggle); iOS uses expo-haptics' selection/impact/notification; Android uses expo-haptics' performAndroidHapticsAsync (Android's own View haptic effects: selection and a light impact Clock_Tick, medium Virtual_Key, heavy Long_Press, a success Confirm and a warning or an error Reject on API 30+, Virtual_Key/Long_Press below it, picked from Platform.Version since expo-haptics rejects an effect the API level lacks; every call's promise is caught). Until 2026-11-16 Android ran the motor for a fixed time through RN's Vibration (30ms a selection, 120ms a notification), a dull buzz that blurred into one rumble when a card game fired a dozen a second (CardTastic's deals). Both platforms still use Vibration.vibrate for a duration over 400ms, and the web for everything
  useHoldToRepeat.ts           - useHoldToRepeat / useHoldToRepeatByKey: setInterval-based repeat-while-held hooks with stale-closure-safe refs (latestAction/latestPulse) and idempotent start/stop
  pressOnSpace.ts              - on the web, Space presses a focused radio, checkbox or switch; used by Pressable, TouchableRipple and Checkbox (see "Space on the web" below)
  withFeedback.tsx             - HOC escape hatch: wraps any component with useFeedbackHandlers wiring, for components this package doesn't ship a wrapper for
  globals.d.ts                 - declares the `__DEV__` global (not pulled from @types/react-native since this package's tsconfig doesn't include react-native's own types)
  components/
    native/
      Pressable.tsx             - RN Pressable through useFeedbackHandlers, as withFeedback does, and pressOnSpace
      TouchableHighlight.tsx    - withFeedback(RN TouchableHighlight)
      TouchableOpacity.tsx      - withFeedback(RN TouchableOpacity)
    paper/
      AppbarAction.tsx          - Paper Appbar.Action wrapper, wired on onPress (Paper doesn't expose onPressIn there); plain-RN fallback icon button
      AppbarBackAction.tsx      - Paper Appbar.BackAction wrapper, wired on onPress; plain-RN fallback "←" button
      Button.tsx                - Paper Button wrapper; plain-RN fallback Pressable+Text
      Card.tsx                  - Paper Card wrapper plus Card.Content/Title/Actions/Cover subcomponents; plain-RN fallback (only Pressable-wraps when actually interactive)
      Checkbox.tsx               - Paper Checkbox wrapper, wired on onPress, through pressOnSpace, and saying whether it's ticked on the web; plain-RN fallback checked/indeterminate box
      Chip.tsx                   - Paper Chip wrapper; plain-RN fallback
      FAB.tsx                    - Paper FAB wrapper, wired on onPress (Paper's FAB has no onPressIn); plain-RN fallback
      IconButton.tsx              - Paper IconButton wrapper; plain-RN fallback
      SegmentedButtons.tsx        - Paper SegmentedButtons wrapper, wired on onValueChange; plain-RN fallback (single-select only - can't detect Paper's multi-select mode without Paper); hands Paper `SEGMENT_THEME` under the caller's own `theme`; on the web says which segment is picked (`aria-pressed`, written on the elements, since Paper takes no props for them)
      segmentTheme.ts             - SEGMENT_THEME ({ roundness: 3.8 }), SegmentedButtons' default theme; see "SegmentedButtons' smeared last segment on iOS" below
      SettingsSection.tsx         - a headed group of settings (label drawn in capitals and read as written, caption, icon); see "Settings rows" below
      SettingsToggle.tsx          - an on/off setting as a full-width row, one switch to a screen reader; see "Settings rows" below
      settingsLook.tsx            - what those two draw with: Paper's Text, Icon and theme colors (WithSettingsLook, a component so `paper.useTheme` is only called where Paper was injected), or plain-RN stand-ins
      Switch.tsx                  - Paper Switch wrapper, wired on onValueChange; plain-RN fallback is RN's own Switch, unstyled
      TouchableRipple.tsx          - Paper TouchableRipple wrapper, through pressOnSpace; plain-RN fallback Pressable with android_ripple
      fallbackStyles.ts            - fallbackColors + StyleSheet shared by every plain-RN fallback above (functional, not a Material Design reproduction)
      renderFallbackIcon.tsx        - renders Paper's `icon` prop shape (a name string or render function) without react-native-paper or an icon font installed
      renderWithHitSlop.tsx         - wraps Paper's IconButton (and Appbar.Action/BackAction) in an invisible Pressable that owns `hitSlop`, since Paper clips its own; see "hitSlop on icon buttons" below
  redux/
    hapticSlice.ts              - thin binding over @rific/core's createSettingsSlice('haptic', {initialState: defaultHapticSettings}) factory - no @reduxjs/toolkit dependency, works with RTK, vanilla Redux, or none. Corrected 2026-09-18: this used to be a hand-rolled reducer/actions pair; it was migrated onto the shared factory in an earlier pass but this doc was never updated to match - see @rific/core's own CLAUDE.md for the factory itself
    soundSlice.ts               - same thin binding, createSettingsSlice('sound', {initialState: defaultSoundSettings})
  __mocks__/
    react-native.ts              - jest manual mock: View/Text/Image/Pressable/Switch/Touchable*, Platform (OS: 'ios'), Vibration.vibrate, StyleSheet passthrough, AppState (addEventListener keeps its listeners; `__setState` moves the app between states in a test)
    react-native-paper.ts         - jest manual mock: every Paper component this package wraps, as jest.fn() stubs that capture props for assertions
    expo-haptics.ts               - jest manual mock: selectionAsync/notificationAsync/impactAsync, performAndroidHapticsAsync (resolves) + ImpactFeedbackStyle/NotificationFeedbackType/AndroidHaptics enums (AndroidHaptics only the five effects used)
    expo-audio.ts                 - jest manual mock: useAudioPlayer/createAudioPlayer (play/pause/seekTo/setPlaybackRate/remove/addListener; volume, loop and shouldCorrectPitch are plain properties a test reads back)/setAudioModeAsync stubs
```

## Public API

`src/index.ts` (default entry):
- `FeedbackPressProvider` / `FeedbackPressProviderProps`: composes haptic settings, sound settings, and the optional injected Paper module for the whole tree; props are `children`, `initialValue`, `onChange`, `paper`, `sound`, `soundInitialValue`, `onSoundChange`, `musicInitialValue`, `onMusicChange`
- `HapticSettings`, `defaultHapticSettings`, `HapticSettingsContext`: the `{ vibrate }` settings shape and its context
- `SoundConfig`, `SoundContext`: ambient `{ selection?, notification? }` sound callbacks and their context
- `SoundSettings`, `defaultSoundSettings`, `SoundSettingsContext`: the `{ enabled }` sound-toggle shape (defaults to `!__DEV__`) and its context
- `MusicSettings`, `defaultMusicSettings`, `MusicSettingsContext`: the same for music, a setting of its own
- `PaperModuleShape`, `useFeedbackPressPaper()`: the injected-Paper-module type and the hook that reads it
- `hapticActions`, `hapticReducer` / `soundActions`, `soundReducer` / `musicActions`, `musicReducer`: standalone Redux-shaped reducers for each settings object
- `FeedbackTrigger`, `FeedbackWiring`, `FeedbackWiringEntry`, `PRESS_WIRING`, `useFeedbackHandlers(props, wiring?)`: the core event-wiring hook and its types
- `useHapticSettings()` / `useSoundSettings()` / `useMusicSettings()`: read the current settings + setter from context
- `HoldToRepeatOptions`, `useHoldToRepeat(action, repeatMs, options?)`, `useHoldToRepeatByKey(action, repeatMs, options?)`: repeat-while-held hooks
- `useVibration()`: low-level haptic primitives (`selection`, `notification`, `short`/`medium`/`long`/`double`/`custom`, and `force*` variants that bypass the enabled toggle)
- `withFeedback(Component, wiring?)`: HOC that wires feedback handlers onto an arbitrary component
- Native wrappers: `Pressable`/`PressableProps`, `TouchableHighlight`/`TouchableHighlightProps`, `TouchableOpacity`/`TouchableOpacityProps`
- Paper wrappers (render real Paper components when `paper` is injected, a plain-RN fallback otherwise): `AppbarAction`, `AppbarBackAction`, `Button`, `Card` (with `.Content`/`.Title`/`.Actions`/`.Cover`), `Checkbox`, `Chip`, `FAB`, `IconButton`, `SegmentedButtons`, `Switch`, `TouchableRipple`, each with a matching `*Props` type
- Settings rows (composed, not wrapped): `SettingsToggle`, `SettingsSection`, each with a matching `*Props` type

`src/audio/index.ts` (`@rific/feedback-press/audio` subpath):
- `AudioPoolOptions` (`poolSize`, `enabled`, `configureAudioSession`), `useAudioPool(source, options?)`: pooled expo-audio playback hook that returns a single `PlayAudio` trigger, `(options?: PlayOptions) => void`
- `useGatedAudioPool(source, options?)`: the same, with no players and a no-op play while the sound setting is off
- `PlayOptions` (`volume` 0-1, `rate` 0.5-2), `PlayAudio`, `MIN_PLAYBACK_RATE`, `MAX_PLAYBACK_RATE`
- `LoopingAudioOptions`, `LoopingAudio` (`setLevel(volume, rate?)`), `useLoopingAudio(source, options?)`, `useGatedLoopingAudio(source, options?)`, `LEVEL_MIN_INTERVAL_MS`, `PAUSE_AFTER_SILENCE_MS`
- `MusicOptions`, `useMusic(source, volume, options?)`, `MUSIC_FADE_MS`: a music track gated on the Music setting, fading between volumes

## Peer Dependencies

- `react` (required, >=19.0.0)
- `react-native` (required, >=0.76.0)
- `expo-haptics` (required, >=56.0.0) - drives `useVibration`'s iOS and Android haptics
- `expo-audio` (optional, >=56.0.0) - only needed for the `./audio` subpath's `useAudioPool`
- `react-native-paper` (optional, >=5.0.0) - only needed to render the real Paper look; never auto-detected, injected explicitly via `<FeedbackPressProvider paper={...}>`, and every Paper wrapper renders a working plain-RN fallback when it's omitted

## Testing

- Framework: Jest + ts-jest (via `@infinitetoken/jest-config/react-native`), jsdom environment
- Mocks in `src/__mocks__/` for `react-native`, `react-native-paper`, `expo-haptics`, `expo-audio`
- 314 tests across 21 suites in `src/__tests__/`
- Coverage clears the fleet's 70%×4 default with real margin - measured 94.97/83.15/92.3/96.63% (statements/branches/functions/lines) as of 2026-08-30; no local `coverageThreshold` override

## `hitSlop` on icon buttons (2026-10-15)

**Paper's own `hitSlop` on an IconButton is a no-op on device.** Paper renders the TouchableRipple inside a
Surface with `overflow: 'hidden'` (its `styles.container`, 40x40 at size 24, plus a 6pt margin), and passes
`hitSlop` to the TouchableRipple. React Native's native hit testing won't look past a parent that clips:
iOS Fabric's `RCTViewComponentView betterHitTest` returns nil outside a view's bounds when it clips or has
no overflow inset, and Android's `TouchTargetHelper` returns null outside an `overflow: hidden` view. A
child's `hitSlop` only counts toward its parent's overflow inset while the parent's overflow is visible
(`YogaLayoutableShadowNode::layout`). So the slop stops at 40pt, Paper's own default (6pt, or 10pt where
ripples are supported) included. Appbar.Action and Appbar.BackAction render an IconButton, so they share
it. Paper's Button, Chip, FAB and Checkbox don't clip, so their `hitSlop` already works. Found while
adding a 48pt target to `@tastic/hud`'s CornerActionButtons: Hangman's drawer headers had been passing a
4pt slop to IconButton with no effect.

**The fix (`renderWithHitSlop.tsx`, used by IconButton, AppbarAction and AppbarBackAction) wraps the Paper
button in a plain RN Pressable that owns the slop.** It's only applied when `hitSlop` is set; otherwise the
Paper button renders exactly as before. The wrapper takes the caller's placement style keys (position,
offsets, `margin*`, `inset*`, flex, `alignSelf`, `zIndex`, `display`, `transform`) and Paper's 6pt margin,
and the Paper button gets the rest plus `margin: 0`, so the wrapper's box is the button's box and layout
doesn't move. It's `accessible={false}`, `focusable={false}`, `importantForAccessibility='no'`, and disabled
when the button is disabled or has no touch handler (mirroring Paper's TouchableRipple). Both it and Paper
get the same wired handlers; one gesture only ever reaches one of them, since the deepest responder wins
inside the button. The plain-RN fallbacks for those three forward `hitSlop` directly (nothing clips there).

**Jay wanted a bigger target without showing it (2026-10-15), which is why it's a wrapper and not a style
override.** The obvious alternative, `style={{ overflow: 'visible' }}` on Paper's Surface plus a radius on
the touchable, makes a real `hitSlop` work and keeps the iOS and web press feedback clipped to the circle
(both draw it as a child of the touchable), but not Android's: Paper's borderless ripple is the touchable's
own foreground, `ReactViewGroup` only clips children (`dispatchDraw`), and `clipChildren` is false, so the
ripple would spread to about 57pt (half the box's diagonal). Bounding it means passing Paper a `background`
ripple config with a radius, which means re-deriving Paper's themed ripple color here. Growing the Surface
instead grows a `mode='contained'` button's fill. The wrapper's one cost: a press in the slop band shows no
ripple (haptics, sound and the callback still fire).

## `SegmentedButtons`' smeared last segment on iOS (2026-12-22, released in 0.15.1)

Jay circled a smudge on the last segment of a picker in TiltTastic: its left border drawn as a thin line across the segment at mid-height. Paper rounds the ends at 5 x the theme's roundness (20pt), and React Native draws the border of a view with uneven corners as a stretched image that needs 2 x the corner plus 1pt of height, 41pt, where a segment is 40.33pt on iOS. The web never shows it.

- **The fix:** the wrapper passes Paper `theme={{ roundness: 3.8 }}` (19pt, which needs 39pt), with the caller's own `theme` spread over it, so a caller's `roundness` wins. CardTastic, `@tastic/shell`, HexFleet and TiltTastic had each found this and pass the same value themselves; nothing here conflicts with that.
- **It replaces the app theme's own `roundness`** for this one component, since this package never imports Paper and can't read the theme. Nothing of Jay's sets one and uses this component (Lumber sets one, with a control of its own); the README says to pass it.
- **Never a smaller `density`:** the next one down is 4pt shorter, too short for 19pt corners.
- `theme` is typed `object`, not a mirror of Paper's theme, and the merge is memoized because Paper merges its theme again for every new object.
- `@rific/auto-paper`'s `AppearancePicker` and `HarmonyPicker` carry the same value (its own `segmentTheme.ts`): neither package depends on the other.

Tests: `components.test.tsx`'s `SegmentedButtons` block. README: "`SegmentedButtons` on iOS".

## Settings rows (2026-12-30)

`SettingsToggle` and `SettingsSection` (names and props confirmed by Jay, 2026-12-30) replace the copies the apps wrote by hand. The original look is `@tastic/hud`'s `BaseSettingsDialog` (`toggleButton`, `SettingIcon`, `sectionLabel`), which draws its own rows and never exported them, so the sizes here match it and should change with it.

- **The row is the switch.** It has `role='switch'` and `aria-checked` (react-native-web ignores `accessibilityState`), and no `Switch` inside. They're set after the caller's props, so a caller can't break them. The caption is part of the accessibility label because an explicit label hides the text inside.
- **They compose Paper instead of wrapping one component**, so `PaperModuleShape` gained `Text`, `Icon` and `useTheme`. Every app injects the whole module, so nothing changes for them; a hand-built `paper` object needs all three.
- **The fallback row is the native `Pressable` wrapper**, since `TouchableRipple`'s own fallback forwards only its press handlers and drops `style`, `role` and `disabled`.
- **`labelStyle`** is there for the games' lettering (hud's `useLettering().label`, AlphaTastic's `labelType`): this package can't read hud's context.

Tests: `settings.test.tsx`. README: "Settings rows".

## Icons can be images (2026-12-31, for 0.16.2)

`IconValue` was a name or a function only, so `icon={require('./x.png')}`, which Paper takes, was a type error, and so was handing these wrappers to auto-paper's `pressables`, whose slots have Paper's own types. It now matches Paper's `IconSource`, and the plain fallback draws an image as one (`renderFallbackIcon`). `SettingsToggle`'s array is still always its `[on, off]` pair. `FAB`'s `icon` is optional, as Paper's is (an extended one can be its label alone), `TouchableRipple` takes a function as its content, and `delayLongPress` can be null. `paperTypes.test.tsx` holds the copies in `PaperContext.ts` to Paper's own types (tsc checks it), so add a wrapper there when auto-paper's `Pressables` gets one.

## Space on the web (2026-12-31, for 0.16.2)

react-native-web's `PressResponder` (`isValidKeyPress`) takes Space only for a button, so on a radio, checkbox or switch only Return worked. Found when `@tastic/hud` and `@tastic/profile` gave their pickers' rows real roles.

- **`pressOnSpace` hands the control a Return for each Space**, a real `keydown` and `keyup` on the element, instead of calling the handlers itself. So a Space press is a Return press all the way through: the selection's sound and haptic, `exclusive`, Paper's ripple, `pressed`, and nothing if focus moves before the key comes up.
- **The role and the disabled state are read off the element**, which covers `role`, `accessibilityRole` and Paper disabling a control with no handler.
- **A repeat is never a press**, so a Space held from the button that opened a menu doesn't pick the row that got focus.
- **It stands aside if Space was already prevented**, by the caller's `onKeyDown` or by react-native-web if it ever adds this.
- **`Pressable`, `TouchableRipple` and `Checkbox`.** Paper's Checkbox spreads the props it doesn't know onto its touchable, so `onKeyDown` gets through. So does `aria-checked`, which the wrapper adds on the web only: Paper sets just `accessibilityState`, and react-native-web drops it. Found in Rific-Starter, whose example checkbox never said it was ticked. The fallbacks without Paper have no role, so none of this reaches them. `TouchableOpacity` and `TouchableHighlight` can't be fixed this way: react-native-web drops their `onKeyDown`.
- `@rific/auto-paper`'s `pressRadioOnSpace.ts` is the same fix for its `ColorPicker`, whose swatches aren't this package's. Change both together.

Tests: `pressOnSpace.test.tsx`, the one suite that runs on the real react-native-web (a dev dependency for it), and on Paper's real Checkbox, since what's tested is what those do. README: "Space on the web".

## Code Style

Enforced by ESLint + Prettier, run `npm run lint` before finishing any task.

**Prettier config:**
- Single quotes, JSX single quotes
- No semicolons
- No trailing commas
- Print width: 1000 (effectively disabled)

**ESLint rules (warnings unless noted):**
- `simple-import-sort` - imports and exports must be sorted
- `react-native/no-inline-styles` - no inline style objects
- `react-native/no-unused-styles` - no unused StyleSheet entries
- `no-console` - no console statements
- `react-hooks/rules-of-hooks` - error, not a warning
- `react-hooks/exhaustive-deps`, `react-hooks/refs`, `react-hooks/immutability`, `react-hooks/preserve-manual-memoization`, `react-hooks/set-state-in-effect`
- `@typescript-eslint/no-unused-vars` - `_`-prefixed vars/args/caught errors are exempt
- `src/__mocks__/**` is excluded from linting (its files sit outside `tsconfig.json`'s `include`, so the type-aware parser can't resolve them)

## Loops after the app comes back (2026-11-20)

HexFleet's music stopped for good after Jay pulled down Notification Center on his iPhone mid-game, and didn't come back until the screen changed. `useLoopingAudio` (and so `useGatedLoopingAudio` and `useMusic`) kept its own `playing` flag and only ever called `play()` when that flag said the loop was paused, but the system pauses players without telling it:

- **expo-audio 58** pauses every playing player as the app goes to the background (`OnAppEntersBackground`, unless `shouldPlayInBackground`) and resumes them as it comes back (`OnAppEntersForeground`). That half works, and is all the simulator does.
- **On a device the app is suspended** a few seconds after going to the background, and since iOS 10 the system ends a suspended app's audio session. The interruption saying so (reason `appWasSuspended`) can only arrive once the app runs again, so it can land after expo-audio has resumed its players. expo-audio's `handleInterruptionBegan` doesn't look at the reason: it pauses every playing player and waits for an interruption end that never comes for this kind. The loop's flag still says playing, so every later level only touched the volume.
- **The fix:** an `AppState` listener in `useLoopingAudio` calls `resync` as the app becomes active and again at `RESUME_CHECKS_MS` (250 and 1000 ms), for the late interruption: a loop that should be heard and whose player isn't playing is played again (`play()` on a playing player is harmless on both platforms, and through expo-audio it reactivates the session), and one expo-audio resumed after the loop's silence paused it is paused. A loop being silenced (its pause still pending) is left to that pause. Nothing happens while the app isn't active, so nothing plays in the background, and a real interruption while the app stays active (a call banner) isn't fought, beyond those two checks after it returns.
- **Checked on the iOS 27 simulator** in HexFleet with logging, which can't produce the suspension interruption (the simulator has no audio session daemon, and didn't suspend the app in 20 s): a menu loop sent to the background (the player paused, the loop's flag still playing) came back playing, and with the late interruption simulated (the player paused 100 ms after the app became active), 0.14.4 stayed silent and this resumed it within 250 ms. Not seen: a real device, Notification Center (the simulator's injected touches didn't open it), Android. Android's expo-audio pauses on `onPause` and resumes on `onResume` itself, with no late interruption, so there the listener should only ever find the loop already playing.

## Pools that grow, one player a task (2026-11-29)

Measured on Jay's LG Stylo 6 (Android 10, Helio P35) in PuckTastic: Box Hockey's play screen mounts 9 gated pools (one `poolSize: 8`, the rest 4), and each built its whole pool at mount, sound on or off, so 40 ExoPlayers were made in one go about 5 s into every match, one 2.35 s freeze of the JS thread during the face-off countdown with the player's sound off (Air Hockey's 3 clips, 12 players, 0.6 s). `createAudioPlayer` is synchronous, and expo-audio's Android constructor runs `runBlocking` on the main queue to build the ExoPlayer, about 50 ms apiece there (`remove()` releases on the main thread asynchronously, so a teardown costs the JS thread little).

- **`enabled`** (default true) on `useAudioPool`: while false the pool makes no players, removes any it had and plays nothing; turned on, it makes its first player a tick later. `useGatedAudioPool` passes the Sound setting (and a caller's own `enabled: false` keeps it off). A disabled pool with `configureAudioSession: false` still opts the process out (`prepareAudioSession(false)` in the effect), and a disabled pool never configures the session.
- **Growth:** a pool starts with one player. A play takes the first rewound (`atStart`) player from the round robin's next; if none is ready and the pool has room (`players + growing < poolSize`), it queues a new player for that play, which plays it (at the play's level) as soon as it exists; full and all busy, the player whose turn it is restarts, as before. A player whose rewind seek hasn't landed counts as busy. A `poolSize` change still rebuilds the pool, now from one player.
- **One player a task** (`playerQueue.ts`): every pool's creations, first players and growth alike, go through one module-level queue that runs one creation per zero-delay task and schedules the next only after it ran, so a frame or a touch queued meanwhile runs between two creations. Independent zero-delay timers registered together would have run back to back. A creation that throws is reported as an unhandled rejection (as the old async creation callback's error was) and the queue moves on; the pool is just a player short (with no first player, its plays do nothing). Unmounting, or turning a pool off, takes its queued creations off the queue.
- Tests: `useAudioPool.test.ts` ("growing only when plays overlap", "enabled", and the opt-out while off), using `runPendingTasks` (one `jest.runOnlyPendingTimers()` generation at a time) to show no generation makes more than one player, for nine pools mounting together and for four overlapping plays; with the queue bypassed those tests fail. `useGatedAudioPool.test.tsx` (no players while sound is off, made when it's turned on, removed when it's turned off). Both reset the queue in `beforeEach` (`__resetPlayerCreationQueueForTests`).
- Not changed: `useLoopingAudio` (one player per loop, made in its own deferred task, not through the queue). Not checked on a device yet.
