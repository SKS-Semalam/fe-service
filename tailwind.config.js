/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0E3E81',
          active: '#28538F',
          dark: '#0A2E61',
          50: '#EEF4FF',
          100: '#DBE7FF',
        },
        gold: {
          DEFAULT: '#F4B400',
          dark: '#9A6A00',
          light: '#FFF7DC',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          bg: '#F5F7FA',
          muted: '#ECEFF4',
          border: 'rgba(17, 24, 39, 0.08)',
        },
        ink: {
          DEFAULT: '#111827',
          secondary: '#4B5565',
          faint: '#6B7487',
        },
        status: {
          pending: { bg: '#FFF7DC', fg: '#855E00' },
          approved: { bg: '#EAF8EF', fg: '#0F6B34', solid: '#16A34A' },
          deleted: { bg: '#ECEFF4', fg: '#4B5565' },
        },
        risk: {
          low: { bg: '#EAF8EF', fg: '#0F6B34' },
          medium: { bg: '#FFF7DC', fg: '#855E00' },
          high: { bg: '#FEF0F0', fg: '#DC2626' },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '12px',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
