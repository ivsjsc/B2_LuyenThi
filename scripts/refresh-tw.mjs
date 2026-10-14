/**
 * Regenerates scripts/tw-safelist.json (Wave 1 / T1.3).
 * Scans app.js + index.html for Tailwind utility tokens (including class lists
 * inside ternary string literals) and writes the safelist consumed by
 * tw.config.cjs. Run this whenever template classes change, then rebuild:
 *   node scripts/refresh-tw.mjs
 *   npx -y tailwindcss@3.4.16 -c tw.config.cjs -i assets/tw-input.css -o assets/tw-utils.css --minify
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src =
  fs.readFileSync(path.join(root, 'app.js'), 'utf8') +
  fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Tailwind v3 utility token shapes actually used by this codebase.
const TW =
  /^(?:[a-z-]+:)*(?:flex|inline|inline-flex|block|hidden|grid|items-\S+|justify-\S+|gap-[\d.]+|gap[xy]-\S+|flex-\S+|p[ltrexyb]?-[\d.]+|p[ltrexyb]?-\[[^\]]+\]|m[ltrexyb]?-[\d.]+|m[ltrexyb]?-\[[^\]]+\]|space-[xy]-\S+|w-\S+|h-\S+|max-\S+|min-\S+|basis-\S+|grow(-\S+)?|shrink(-\S+)?|text-(?:xs|sm|base|lg|xl|\dxl|\[[^\]]+\]|slate-\d+|emerald-\d+|rose-\d+|white|center|left|right)|leading-\S+|tracking-\S+|font-(?:medium|semibold|bold|extrabold|\[[^\]]+\])|truncate|overflow-\S+|rounded(?:-[a-z]+)?(?:-\S+)?|border(?:-[a-z]+)?(?:-\S+)?|ring-\S+|ring|shadow(?:-[a-z]+)?|bg-\S+|opacity-\S+|transition-?\S*|duration-\S+|ease-\S+|animate-\S+|cursor-\S+|select-\S+|pointer-events-\S+|z-\S+|inset-\S+|top-\S+|bottom-\S+|object-\S+|transform|scale-\S+|translate-\S+|backdrop-\S+|blur-\S+|invisible|visible|sr-only|appearance-none|underline|no-underline|uppercase|lowercase|capitalize|italic)(?:\/\d+)?$/;

// Project-defined (non-Tailwind) classes that match the utility shape above.
const PROJECT_CLASSES = new Set(['top-actions']);

const tokens = new Set();
const push = (raw) => {
  if (raw && TW.test(raw) && !PROJECT_CLASSES.has(raw)) tokens.add(raw);
};

// 1) class="..." attributes (strip ${...} interpolations first)
for (const m of src.matchAll(/class="([^"]*)"/g)) {
  for (const raw of m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) push(raw);
}
// 2) quoted class lists inside ternaries (may contain nested ${...} which we strip)
for (const m of src.matchAll(/'([^'\n]{4,})'/g)) {
  const cleaned = m[1].replace(/\$\{[^}]*\}/g, ' ');
  if (!/^[a-z][a-z0-9 :/[\].#%()_,-]*$/.test(cleaned.trim())) continue;
  for (const raw of cleaned.split(/\s+/)) push(raw);
}

const sorted = [...tokens].sort();
const outFile = path.join(root, 'scripts', 'tw-safelist.json');
fs.writeFileSync(outFile, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
console.log(`tw-safelist.json regenerated: ${sorted.length} tokens.`);
