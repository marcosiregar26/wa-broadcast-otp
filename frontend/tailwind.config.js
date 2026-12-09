/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        wa: {
          green: '#25D366',
          dark: '#111B21',
          panel: '#1F2C34',
          teal: '#128C7E',
        },
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(37, 211, 102, 0.35)',
      },
    },
  },
  plugins: [],
};
