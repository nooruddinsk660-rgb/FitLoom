import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bone: "#F3EFE6", paper: "#FFFFFF", ink: "#1D1B19", muted: "#6B665D", line: "#DCD5C7",
        claret: { DEFAULT: "#5E1A2B", dark: "#451220", tint: "#F1E4E7" },
        ok: "#2F6B3F", warn: "#8A5A00", danger: "#A32222",
      },
      fontFamily: {
        serif: ['"Newsreader Variable"', "Georgia", "serif"],
        sans: ['"Instrument Sans Variable"', "system-ui", "sans-serif"],
      },
      maxWidth: { page: "76rem", prose: "38rem" },
    },
  },
  plugins: [],
} satisfies Config;
