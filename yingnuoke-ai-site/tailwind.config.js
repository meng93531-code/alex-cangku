/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#0F172A',
          100: '#1E293B',
          200: '#334155',
          300: '#475569',
          400: '#64748B',
          500: '#94A3B8',
          600: '#CBD5E1',
          700: '#E2E8F0',
          800: '#F1F5F9',
          900: '#FFFFFF',
          950: '#F8FAFC',
        },
        accent: {
          blue: '#2F6FE4',
          teal: '#0E8F6B',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        card: '12px',
        pill: '999px',
      },
      boxShadow: {
        card: '0 10px 30px -14px rgba(15, 23, 42, 0.22)',
        brick: '0 1px 0 #CBD5E1, 0 2px 0 #CBD5E1, 0 3px 0 #CBD5E1, 0 14px 26px -12px rgba(15, 23, 42, 0.28)',
        'brick-hover': '0 2px 0 #CBD5E1, 0 4px 0 #CBD5E1, 0 6px 0 #CBD5E1, 0 26px 44px -14px rgba(15, 23, 42, 0.32)',
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 320ms ease-out both',
        'fade-in': 'fadeIn 240ms ease-out both',
      },
    },
  },
  plugins: [],
}
