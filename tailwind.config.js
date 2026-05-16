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
        bg: "var(--bg)",
        card: "var(--card)",
        surface: "var(--surface-1)",
        elevated: "var(--surface-3)",
        "app-text": "var(--text)",
        muted: "var(--text-muted)",
        border: "var(--border)",
        accent: "var(--accent)",
        primary: "var(--primary)",
        success: "var(--success)",
        warning: "var(--warning)",
        danger: "var(--danger)",
      },
      borderColor: {
        DEFAULT: "var(--border)",
      },
      boxShadow: {
        ambient: "0 24px 80px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 48px rgba(255, 106, 61, 0.10)",
        glow: "0 12px 32px rgba(255, 106, 61, 0.26), 0 0 0 1px rgba(255, 106, 61, 0.12)",
      },
      transitionProperty: {
        theme: "color, background-color, border-color, fill, stroke",
      },
    },
  },
  plugins: [],
};