// Chakra Petch only for Latin letters and digits: its Thai has looped heads, and the
// game reads better with loopless Thai, which comes from Kanit (next in the stack).
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/kanit/600.css';
import '@fontsource/kanit/700.css';

/**
 * Ball Clash look: a night arena in deep indigo, warm gold highlights, and two
 * clearly different team colours (sunset orange vs. aqua). Chakra Petch (SIL OFL)
 * gives sporty, techy Latin letters and numbers; Thai is set in loopless Kanit.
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
  // Minimal surfaces: soft glass panels and hairlines instead of heavy outlines.
  panel: 'rgba(255,255,255,0.05)',
  panelStrong: '#1c1840',
  line: 'rgba(255,255,255,0.09)',
  text: 'rgba(255,255,255,0.94)',
  muted: 'rgba(255,255,255,0.56)',
} as const;

/** Side 0 (bottom) and side 1 (top). */
export const SIDE_COLORS = ['#ff7a3d', '#22d3c5'] as const;
export const SIDE_DARK = ['#c2410c', '#0f766e'] as const;
