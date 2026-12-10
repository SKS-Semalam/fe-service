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
          bg: '#F7F9FC',
          muted: '#F5F7FA',
          border: '#E2E8F0',
        },
        ink: {
          DEFAULT: '#0F172A',
          secondary: '#64748B',
          faint: '#94A3B8',
        },
        status: {
          pending: { bg: '#FFF7DC', fg: '#855E00' },
          approved: { bg: '#EAF8EF', fg: '#0F6B34', solid: '#12813D' },
          deleted: { bg: '#ECEFF3', fg: '#5B6678' },
        },
        risk: {
          low: { bg: '#EAF8EF', fg: '#0F6B34' },
          medium: { bg: '#FFF7DC', fg: '#855E00' },
          high: { bg: '#FEF0F0', fg: '#B91C1C' },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
      },
    },
  },
  plugins: [],
};
