/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'Cambria', 'serif'],
      },
      colors: {
        mentor: {
          navy: '#12355B',
          navyLight: '#1B497A',
          teal: '#0E7C86',
          tealDark: '#0A6B74',
          yellow: '#FFB627',
          yellowHover: '#F0A412',
          coral: '#F26B4F',
          coralDark: '#D95338',
          surface: '#F7FAFC',
        },
        brand: {
          blue: '#12355B',       // Bleu marine officiel Je Mentor
          teal: '#0E7C86',       // Turquoise officiel Je Mentor
          tealDark: '#0A6B74',   // Turquoise foncé
          yellow: '#FFB627',     // Jaune boutons principaux
          coral: '#F26B4F',      // Corail accents
          light: '#F8FAFC',      // Fond clair
          dark: '#12355B',       // Surface sombre bleu marine
          surface: '#FFFFFF',    // Cartes claires
          card: '#FFFFFF',
          border: '#E2E8F0',
          accent: '#FFB627',
        }
      }
    },
  },
  plugins: [],
}
