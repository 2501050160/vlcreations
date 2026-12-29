import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-cormorant)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        ivory: {
          50: '#FFFDF9',
          100: '#FBF7F0',
          200: '#F5EDE0',
          300: '#EBE0CE',
        },
        champagne: {
          100: '#F9F1DF',
          200: '#F0DFBA',
          300: '#E3C78A',
          400: '#D2A85B',
          500: '#B8893A',
          600: '#946B27',
        },
        rosewood: {
          100: '#FBECEB',
          200: '#F4D3D0',
          300: '#E6ADA7',
          400: '#C97B73',
          500: '#A6564E',
        },
        ink: {
          900: '#1E1916',
          800: '#2E2622',
          600: '#5C4F47',
          500: '#78695F',
          400: '#9C8D82',
        },
      },
      boxShadow: {
        card: '0 8px 30px -12px rgba(46, 38, 34, 0.10), 0 2px 8px -2px rgba(46, 38, 34, 0.04)',
        'card-hover': '0 24px 54px -16px rgba(148, 107, 39, 0.22), 0 8px 20px -6px rgba(46, 38, 34, 0.08)',
        glass: '0 10px 40px -14px rgba(46, 38, 34, 0.12)',
        gold: '0 10px 30px -10px rgba(184, 137, 58, 0.45)',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-14px) rotate(4deg)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '0.65', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.06)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.8s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 9s ease-in-out infinite',
        'pulse-soft': 'pulse-soft 4s ease-in-out infinite',
        'spin-slow': 'spin-slow 24s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
