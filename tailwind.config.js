export default {
  darkMode: "class",
  content: ["./web/index.html", "./web/src/**/*.{vue,js}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["system-ui", "ui-sans-serif", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"]
      },
      colors: {
        indigo: { 50:"#e7efe8",100:"#dce8df",200:"#c1d5c5",300:"#b0cfb7",400:"#a7c9ad",500:"#397451",600:"#285b43",700:"#234f35",800:"#314c38",900:"#273c2e",950:"#23352a" },
        brand: { 50: "#e7efe8", 100: "#dce8df", 400: "#a7c9ad", 500: "#397451", 600: "#285b43", 700: "#234f35" },
        gold: { 400: "#e6b84a", 500: "#d4a73a" },
        canvas: { DEFAULT: "#f2f3ef", dark: "#171e1a" },
        surface: { DEFAULT: "#ffffff", dark: "#222c26", 2: "#29352d" },
        slate: {
          50: "#f5f6f3", 100: "#ecefe9", 200: "#d9ddd6", 300: "#bec8bd", 400: "#819084",
          500: "#58645e", 600: "#48544c", 700: "#435247", 800: "#29352d", 900: "#202924", 950: "#171e1a"
        }
      },
      borderRadius: { xl: "0.9rem", "2xl": "1.25rem", "3xl": "1.75rem" },
      boxShadow: {
        sm: "0 1px 2px rgba(16,24,40,.05), 0 2px 6px rgba(16,24,40,.05)",
        card: "0 1px 2px rgba(16,24,40,.04), 0 8px 24px -8px rgba(16,24,40,.12)",
        glow: "0 8px 24px -6px rgba(99,102,241,.55)"
      },
      keyframes: {
        tabIn: { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } }
      },
      animation: { "tab-in": "tabIn .28s cubic-bezier(.2,.8,.2,1)" }
    }
  }
};
