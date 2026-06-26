import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B0B0E',
        surface: '#141419',
        'surface-2': '#1B1B22',
        hairline: 'rgba(255,255,255,0.06)',
        ink: {
          DEFAULT: '#ECECEF',
          secondary: '#9A9AA2',
          tertiary: '#6A6A72',
        },
        accent: {
          DEFAULT: '#E0B16A',
          soft: 'rgba(224,177,106,0.14)',
          dim: '#B68C4E',
        },
        subject: {
          acc: '#5EA4A0',
          bst: '#C98A6B',
          eco: '#7C8FB8',
          eng: '#8FA67E',
          math: '#9B7FA6',
        },
        ok: '#79B287',
        warn: '#D6A55C',
        risk: '#C97B72',
      },
      fontFamily: {
        sans: ['Geist', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['Geist Mono', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 20px 60px rgba(0,0,0,0.45)',
        lift: '0 8px 30px rgba(0,0,0,0.35)',
        ring: '0 0 0 1px rgba(255,255,255,0.06)',
      },
      backdropBlur: {
        glass: '20px',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        'fade-rise': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-rise': 'fade-rise 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
