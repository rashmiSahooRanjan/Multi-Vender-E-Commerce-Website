/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        canvas: '#F7F5F0',
        obsidian: '#0A0A0C',
        ink: '#0E1116',
        muted: '#64748B',
        line: '#E7E4DC',
        accent: {
          DEFAULT: '#059669',
          light: '#10B981',
          soft: '#D1FAE5',
          dark: '#047857',
        },
        ai: {
          DEFAULT: '#4F46E5',
          light: '#818CF8',
          soft: '#EEF2FF',
        },
        amber: {
          warm: '#F59E0B',
        },
      },
      boxShadow: {
        soft: '0 2px 10px rgba(10, 10, 12, 0.04), 0 12px 32px rgba(10, 10, 12, 0.05)',
        card: '0 1px 2px rgba(10, 10, 12, 0.04), 0 8px 24px rgba(10, 10, 12, 0.04)',
        lift: '0 20px 50px rgba(10, 10, 12, 0.12)',
        glow: '0 0 40px rgba(16, 185, 129, 0.25)',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        marquee: 'marquee 32s linear infinite',
        float: 'floatSlow 5s ease-in-out infinite',
        'float-delayed': 'floatSlow 6s ease-in-out 1.4s infinite',
        'fade-up': 'fadeUp 0.55s ease-out both',
      },
    },
  },
  plugins: [],
};
