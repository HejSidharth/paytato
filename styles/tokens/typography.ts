export const typography = {
  fontFamily: {
    sans: 'var(--font-inter)',
    display: 'var(--font-space-grotesk)',
    mono: 'var(--font-plex-mono)',
  },

  fontSize: {
    xs: '0.75rem',      // 12px - metadata, captions
    sm: '0.875rem',     // 14px - body small, buttons
    base: '1rem',       // 16px - body
    lg: '1.125rem',     // 18px - lead text
    xl: '1.25rem',      // 20px - small headings
    '2xl': '1.5rem',    // 24px - section headings
    '3xl': '1.875rem',  // 30px - large headings
    '4xl': '2.25rem',   // 36px - hero
    '5xl': '3rem',      // 48px - display
    '6xl': '3.75rem',   // 60px - large display
  },

  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },

  lineHeight: {
    none: '1',
    tight: '1.25',
    snug: '1.375',
    normal: '1.5',
    relaxed: '1.625',
    loose: '2',
  },

  letterSpacing: {
    tighter: '-0.05em',
    tight: '-0.025em',
    normal: '0',
    wide: '0.025em',
    wider: '0.05em',
    widest: '0.1em',
  },
} as const;

export type Typography = typeof typography;
