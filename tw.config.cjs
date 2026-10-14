/**
 * Tailwind AOT build config (Wave 1 / T1.3).
 * Replaces the runtime cdn.tailwindcss.com JIT with a compiled static stylesheet.
 * The safelist is the exact token set extracted from app.js + index.html by
 * scripts/refresh-tw.mjs. If you add new utility classes to templates,
 * re-run: node scripts/refresh-tw.mjs
 */
const safelist = require('./scripts/tw-safelist.json');

module.exports = {
  content: [],
  safelist,
  theme: {
    extend: {}
  },
  corePlugins: {
    // Preflight disabled: styles.css owns the base reset. assets/tw-input.css
    // supplies only the minimal border/variable defaults utilities depend on.
    preflight: false
  }
};
