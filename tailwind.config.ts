import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./components/**/*.{ts,tsx}', './app/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // The tokens from globals.css, so one-off utilities match the design in both themes.
      colors: {
        ground: 'var(--ground)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        mute: 'var(--mute)',
        line: 'var(--line)',
        fill: 'var(--fill)',
        live: 'var(--live)',
        you: 'var(--you)',
      },
    },
  },
}
export default config
