import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/700.css';

/**
 * Ball Clash look: a night arena in deep indigo, warm gold highlights, and two
 * clearly different team colours (sunset orange vs. aqua). Chakra Petch (Thai +
 * Latin, SIL OFL) gives the sporty, techy lettering; Kanit is the fallback.
 */
export const THEME = {
  ink: '#1d1537',
  bgTop: '#2a1d5c',
  bgBottom: '#0e0a24',
  floorTop: '#231a52',
  floorBottom: '#160f38',
  gold: '#ffd166',
  goldDeep: '#f4a52a',
  cream: '#fff8ec',
  hpHigh: '#4ade80',
  hpMid: '#facc15',
  hpLow: '#f43f5e',
  font: "'Chakra Petch', Kanit, sans-serif",
} as const;

/** Side 0 (bottom) and side 1 (top). */
export const SIDE_COLORS = ['#ff7a3d', '#22d3c5'] as const;
export const SIDE_DARK = ['#c2410c', '#0f766e'] as const;
