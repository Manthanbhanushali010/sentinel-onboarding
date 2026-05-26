/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#1B2A4A",
        "primary-light": "#3D5A80",
        success: "#2D6A4F",
        warning: "#E09F3E",
        error: "#9B2226",
        neutral: "#6B7280",
        bg: "#F8F9FA",
        card: "#FFFFFF",
        body: "#1F2937",
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      boxShadow: { card: "0 1px 3px rgba(0,0,0,0.08)" },
      borderRadius: { card: "8px" },
    },
  },
  plugins: [],
};
