/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF8F5',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#1F2421',
          soft: '#4A524C',
          muted: '#6B726C',
        },
        forest: {
          DEFAULT: '#1F4E3D',
          deep: '#173B2E',
          soft: '#EAF1EC',
          mist: '#F3F7F4',
        },
        gold: {
          DEFAULT: '#A98B54',
          deep: '#7A5E2E',
        },
        line: '#E7E2D9',
        danger: '#B3453D',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '12px',
        '2xl': '16px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31, 36, 33, 0.04), 0 8px 24px rgba(31, 36, 33, 0.06)',
        lift: '0 2px 4px rgba(31, 36, 33, 0.05), 0 18px 40px rgba(31, 36, 33, 0.12)',
        float: '0 12px 40px rgba(31, 36, 33, 0.16)',
      },
      transitionDuration: {
        150: '150ms',
        250: '250ms',
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 250ms ease-out both',
        'fade-in': 'fadeIn 200ms ease-out both',
      },
    },
  },
  plugins: [],
};
