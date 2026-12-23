// SegmentedButtons' default `theme`, so Paper's draws clean on iOS. Paper rounds the end segments at 5 x the theme's
// roundness (20pt at its default of 4) and lets the label set a segment's height, which on iOS comes out at 40.33pt. React
// Native draws the border of a view whose corners differ (an end segment) as a small image stretched to fit, and with a
// 20pt corner that image needs 41pt: at any less, the last segment's left border is smeared across it as a thin line. A
// 19pt corner needs 39pt, so it fits, and the ends still look fully round. It needs the regular `density`: a smaller one
// is too short for 19pt too. The web never shows any of this.
export const SEGMENT_THEME = { roundness: 3.8 }
