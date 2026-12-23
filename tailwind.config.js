/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./frontend/index.html", "./frontend/*.js"],
  corePlugins: { preflight: false }, // style.css gère déjà la base
  theme: {
    extend: {
      colors: { accent: "var(--accent)" },
      backdropBlur: { glass: "var(--blur)" },
      boxShadow: {
        glass: "inset 0 1px 0 rgba(255,255,255,.35), inset 0 -1px 0 rgba(255,255,255,.06)",
      },
    },
  },
};
