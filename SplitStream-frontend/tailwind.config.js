/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Base surfaces & layout
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        border: 'var(--border)',
        text: 'var(--text)',
        muted: 'var(--muted)',

        // Primary brand
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          solid: 'var(--primary-solid)',
        },

        // Status colors
        spam: {
          DEFAULT: 'var(--spam)',
          bg: 'var(--spam-bg)',
        },
        notspam: {
          DEFAULT: 'var(--notspam)',
          bg: 'var(--notspam-bg)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          bg: 'var(--warning-bg)',
        },
        info: {
          DEFAULT: 'var(--info)',
          bg: 'var(--info-bg)',
        },

        // Accessibility
        'focus-ring': 'var(--focus-ring)',
      },
      boxShadow: {
        theme: 'var(--shadow)',
      },
      fontFamily: {
        ui: ['Noto Sans', 'Noto Sans Bengali', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
