/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./*.{js,jsx}",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#09090B',
        card: '#18181B',
        cardHover: '#27272A',
        primary: '#2563EB',
        text: '#FFFFFF',
        muted: '#A1A1AA',
      },
    },
  },
  plugins: [],
}
