/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
        display: ["'Space Grotesk'", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "#0f1115",
        paper: "#faf8f5",
        coral: "#e85d4a",
        coralDark: "#c94a3a",
        mint: "#2a9d7a",
        sand: "#efe9e1",
        line: "#e6dfd6",
      },
      boxShadow: {
        soft: "0 8px 30px rgba(15,17,21,0.06)",
        card: "0 2px 12px rgba(15,17,21,0.05)",
      },
    },
  },
  plugins: [],
};
