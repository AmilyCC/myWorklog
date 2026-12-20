/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans TC"', 'system-ui', '-apple-system', '"PingFang TC"', '"Microsoft JhengHei"', 'sans-serif'],
        serif: ['"Noto Serif TC"', '"Songti TC"', 'PMingLiU', 'serif'],
      },
      colors: {
        // 中性色：沿用改版前的 slate 色系
        paper: '#F8FAFC',
        line: '#E2E8F0',
        ink: {
          DEFAULT: '#1E293B',
          soft: '#475569',
          faint: '#94A3B8',
        },
        // 主色與強調色：與改版前完全相同的色碼
        primary: {
          50:  '#ECEFFE',
          100: '#D8DFFD',
          200: '#B5BFFA',
          300: '#8F9CF5',
          400: '#6D7AEF',
          500: '#5565D4',
          600: '#5565D4',
          700: '#4453C0',
          800: '#3340A8',
        },
        accent: {
          50:  '#FEF2EF',
          100: '#FDE3DC',
          200: '#FAC6BC',
          300: '#F3A396',
          400: '#EB8070',
          500: '#E76F5A',
          600: '#E35D43',
          700: '#CB4E35',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(30,41,59,.04), 0 4px 16px rgba(30,41,59,.05)',
        pop: '0 8px 30px rgba(30,41,59,.14)',
      },
    },
  },
  plugins: [],
}
