# TODO

## The plain stand-ins drop a control's name (2026-12-31)

Found while testing the shell. Without `paper`, `Button`, `IconButton`, `Chip`, `FAB`, `Checkbox`, `Switch`, `TouchableRipple` and the app bar's buttons pass on only their presses: `accessibilityLabel`, `accessibilityRole`, `accessibilityHint` and `testID` are lost, so an icon button has no name for a screen reader, and all but `Button` and a segment ignore `disabled`. Every one of Jay's apps passes `paper`, so none of them shows this. Passing those props on would settle it.

## React Native 0.88 strict types

This package's own source passes them since 0.15.2 (2026-12-30). The fleet's state is in TSConfig's TODO.md.

## Code review of the apps (2026-12-24)

From the 2026-12-24 review of the eleven released apps: this is the share of it that lands in this package. Each app's TODO.md has its own half under "Code review (2026-12-24)". Found by reading the apps' code and checked against this repo's `src` the same day. Nothing was run on a device.

- **Adoption gaps: done 2026-12-30.** AlphaTastic's and Swirlio's sounds go through `useGatedAudioPool` (not listened to on a phone yet), and neither CardTastic nor HexFleet defines a `SEGMENT_THEME` any more.
- **`FeedbackBridge` is defined in five apps.** Crumby, HexFleet, HowBig and Lumber follow the pattern `src/useFeedbackBridgeProps.ts` documents since 2026-12-30. SlingScan is left: the order of its props and two old comments, once its 1.0.2 update is out.
- **Lint rule in two apps only.** AtlasTastic and Lumber ban the raw pressables in favor of this package's wrappers, each in its own `eslint.config.cjs`. Moving the rule into `@infinitetoken/eslint-config` is recorded in ESLint-Config's TODO.md.
- **Settings rows are hand-written per app.** CardTastic (`src/components/SettingsSections.tsx`), HexFleet (`src/components/SettingsDialog.tsx`) and HowBig (`src/components/SettingsDialog.tsx`) each build the on/off row, and so do FreeRide, ShiftingBorders and TiltTastic (found 2026-12-30). CardTastic's lack the press reach HowBig's `Toggle` has, and CardTastic's and TiltTastic's have no switch role. `SettingsSection` is confirmed as a duplicate in AlphaTastic, CardTastic and Crumby. The original of both is `@tastic/hud`'s `BaseSettingsDialog`, which doesn't export them; `@tastic/shell` has neither. Built here on 2026-12-30, see below.

### Decided by Jay (2026-12-27)

- **No ready-made `FeedbackBridge`.** The five copies were compared on 2026-12-24 and aren't alike: each reads a different part of its app's store, and Crumby's isn't a Redux selector at all. `useFeedbackBridgeProps` stays the shared part.
- **The settings row and `SettingsSection` go here, beside the Paper wrappers.** Jay confirmed the names on 2026-12-30: `SettingsToggle` and `SettingsSection`.
  - **Released in 0.16.0 (2026-12-30):** both components, their tests and the README. Checked on the web in ShiftingBorders and CardTastic, not on a device yet.
  - **Moved 2026-12-30:** AlphaTastic, CardTastic, Crumby, HexFleet, FreeRide, ShiftingBorders and TiltTastic.
  - **Left:** HowBig, once its uncommitted work is settled, then see whether `@tastic/hud`'s own rows should use them.
