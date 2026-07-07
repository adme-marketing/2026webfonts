import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dfe9ff',
          200: '#c5d6ff',
          300: '#a2baff',
          400: '#7d94fb',
          500: '#5e6ff4',
          600: '#4549e8',
          700: '#3a3acd',
          800: '#3133a5',
          900: '#2e3282',
          950: '#1c1d4c',
        },
      },
      fontFamily: {
        sans: ['Helvetica Neue', 'Helvetica', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
