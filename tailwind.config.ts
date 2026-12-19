import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bone: "#FAF7F2",
        paper: "#FFFFFF",
        ink: "#14110F",
        muted: "#5A534A",
        line: "#E2DAD0",
        claret: { DEFAULT: "#6E1428", dark: "#4B0D1B", tint: "#F7EAEF" },
        ok: "#1F5B40",
        warn: "#9C6200",
        danger: "#A81E23",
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
