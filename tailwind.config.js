/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        slateink: '#1E293B',
        amberfleet: '#D97706',
        goldfleet: '#F59E0B'
      }
    }
  },
  plugins: []
}
