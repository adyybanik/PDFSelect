/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ai: '#fde047',      // yellow-300
        aiStrong: '#eab308', // yellow-500
        manual: '#60a5fa',  // blue-400
        manualStrong: '#2563eb', // blue-600
      },
      keyframes: {
        flash: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(250, 204, 21, 0)' },
          '50%': { boxShadow: '0 0 0 6px rgba(250, 204, 21, 0.55)' },
        },
      },
      animation: {
        flash: 'flash 1.1s ease-out 2',
      },
    },
  },
  plugins: [],
};
