/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg:     "var(--bg)",
        card:   "var(--card)",
        "app-text":  "var(--text)",
        muted:  "var(--text-muted)",
        border: "var(--border)",
        accent: "var(--accent)",
      },
      borderColor: {
        DEFAULT: "var(--border)",
      },
      transitionProperty: {
        theme: "color, background-color, border-color, fill, stroke",
      },
    },
  },
  plugins: [],
};