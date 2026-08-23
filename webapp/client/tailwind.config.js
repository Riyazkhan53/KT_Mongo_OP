/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  safelist: [
    ...Array.from({ length: 12 }, (_, i) => `col-span-${i + 1}`),
    ...["blue", "indigo", "emerald", "amber", "green", "orange", "purple", "red", "cyan", "gray"].flatMap(c => [
      `bg-${c}-50`, `border-${c}-200`, `text-${c}-500`, `text-${c}-700`,
    ]),
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
