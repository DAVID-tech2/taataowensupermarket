/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: '#F68B1E',
          orangeDark: '#E0780E',
          green: '#00875A',
          greenDark: '#166534',
          blue: '#1D4ED8',
          slate: '#1E293B',
          bg: '#F5F7FA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 4px rgba(15, 23, 42, 0.06)',
        cardHover: '0 8px 24px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
