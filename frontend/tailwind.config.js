// Preserve opacity modifiers on semantic utilities, including gradients.
const color = name => `rgb(from var(--${name}) r g b / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  future: { hoverOnlyWhenSupported: true },
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          base: color('page'), raised: color('surface'), card: color('surface'),
          elevated: color('secondary'), inset: color('inset'), search: color('search'),
          border: color('border'), strong: color('border-strong'),
        },
        content: {
          primary: color('text'), secondary: color('secondary-text'),
          muted: color('muted'), subtle: color('subtle'),
        },
        accent: {
          DEFAULT: color('accent'), hover: color('accent-hover'), fill: color('accent-fill'),
          muted: color('accent-soft'), border: color('accent-border'), on: color('on-accent'),
        },
        status: {
          info: color('info'), review: color('review'), success: color('success-ink'),
          warning: color('warning'), danger: color('danger'), active: color('active'),
        },
      },
      borderRadius: { DEFAULT: '6px', lg: '8px', control: '10px', xl: '12px', search: '14px', '2xl': '16px' },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace']
      },
      fontSize: {
        'page': ['24px', { lineHeight: '32px', fontWeight: '600' }],
        'section': ['1.125rem', { lineHeight: '1.75rem', fontWeight: '600' }],
        'card-title': ['0.9375rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        'body': ['0.875rem', { lineHeight: '1.5rem', fontWeight: '400' }],
        'secondary': ['0.8125rem', { lineHeight: '1.25rem', fontWeight: '400' }],
        'caption': ['0.75rem', { lineHeight: '1rem', fontWeight: '400' }],
      },
      spacing: {
        'sidebar': 'var(--sidebar-width)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-hover)',
        accent: '0 0 0 3px var(--accent-soft)',
        danger: '0 0 0 3px var(--danger-soft)',
      }
    },
  },
  plugins: [],
}
