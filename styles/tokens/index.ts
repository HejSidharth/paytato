import { colors } from './colors';
import { typography } from './typography';
import { spacing, radius } from './spacing';
import { shadows, transitions } from './elevation';

export const tokens = {
  colors,
  typography,
  spacing,
  radius,
  shadows,
  transitions,
} as const;

export type Tokens = typeof tokens;

// Re-export individual tokens
export { colors } from './colors';
export { typography } from './typography';
export { spacing, radius } from './spacing';
export { shadows, transitions } from './elevation';
