/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { xs: '400px', sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' },
    extend: {
      colors: {
        brand: { DEFAULT: '#109C55', ink: '#0B7A42', deep: '#075B38', dark: '#063D2C', fresh: '#25B86A', mint: '#E9F8F0', light: '#D8F3E5' },
        uni: '#28A5D5',
        gold: '#D7B66B',
        ink: { DEFAULT: '#102D24', muted: '#526B61' },
        surface: { DEFAULT: '#FFFFFF', alt: '#F7FCF9' },
      },
      fontFamily: {
        display: ['"Sora Variable"', 'Sora', 'system-ui', 'sans-serif'],
        sans: ['"Manrope Variable"', 'Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        node: '0 6px 20px -8px rgba(7, 91, 56, 0.28), 0 1px 2px rgba(7, 91, 56, 0.08)',
        soft: '0 10px 30px -14px rgba(6, 61, 44, 0.25)',
      },
      borderRadius: { arch: '999px 999px 28px 28px' },
      transitionTimingFunction: { out: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      zIndex: { header: '40', overlay: '60', modal: '70', toast: '80' },
    },
  },
  plugins: [],
};
