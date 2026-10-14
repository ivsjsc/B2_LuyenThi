// One-shot scanner: extract every Tailwind-looking class token from app.js + index.html
import fs from 'node:fs';

const src = fs.readFileSync('app.js', 'utf8') + fs.readFileSync('index.html', 'utf8');
const tokens = new Set();
const TW = /^(?:[a-z-]+:)*(?:flex|inline|inline-flex|block|hidden|grid|table|contents|items-\S+|justify-\S+|content-\S+|self-\S+|place-\S+|gap-\S+|gap[xy]-\S+|row-\S+|col-\S+|grid-\S+|flex-\S+|order-\S+|p[ltrexyb]?-\S+|m[ltrexyb]?-\S+|space-[xy]-\S+|w-\S+|h-\S+|max-\S+|min-\S+|basis-\S+|grow|grow-\S+|shrink|shrink-\S+|text-(?:xs|sm|base|lg|xl|\dxl|\[.*\]|slate-\S+|emerald-\S+|rose-\S+|white|center|left|right|justify)\S*|leading-\S+|tracking-\S+|font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[.*\]|\d+)|italic|uppercase|lowercase|capitalize|normal-case|truncate|whitespace-\S+|break-\S+|overflow-\S+|rounded(?:-[a-z]+)?(?:-\S+)?|border(?:-[a-z]+)?(?:-\S+)?|divide-\S+|ring-\S+|ring|outline-\S+|shadow(?:-[a-z]+)?|bg-\S+|from-\S+|via-\S+|to-\S+|opacity-\S+|hover:\S+|focus:\S+|active:\S+|disabled:\S+|sm:\S+|md:\S+|lg:\S+|transition-?\S*|duration-\S+|ease-\S+|animate-\S+|cursor-\S+|select-\S+|pointer-events-\S+|z-\S+|inset-\S+|top-\S+|right-\S+|bottom-\S+|left-\S+|absolute|relative|fixed|sticky|top-0|object-\S+|overflow-hidden|overflow-auto|overflow-scroll|overflow-visible|scroll-\S+|scale-\S+|rotate-\S+|translate-\S+|transform|origin-\S+|backdrop-\S+|blur-\S+|brightness-\S+|grayscale|invisible|visible|sr-only|not-sr-only|appearance-none|list-\S+|underline|no-underline|antialiased|subpixel-antialiased|tabular-nums|diagonal-fractions|slashed-zero|align-\S+|float-\S+|clear-\S+|isolate|isolation-\S+|mix-blend-\S+|bg-blend-\S+|filter|filter-none|box-border|box-content|snap-\S+|touch-\S+|caret-\S+|accent-\S+|placeholder-\S+|fill-\S+|stroke-\S+|will-change-\S+|content-\[.*\]|-?space-y-\S+|first:\S+|last:\S+|odd:\S+|even:\S+|group-hover:\S+|peer-checked:\S+|file:\S+|marker:\S+|selection:\S+|placeholder-shown:\S+|focus-visible:\S+|focus-within:\S+|open:\S+|checked:\S+)(?:\/\d+)?$/;
const CAMELISH = /^[a-z][a-z0-9]*(?:[-:\[].*)?$/;
for (const m of src.matchAll(/class="([^"]*)"/g)) {
  for (const raw of m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) {
    if (raw && CAMELISH.test(raw) && TW.test(raw)) tokens.add(raw);
  }
}
// capture ternary branch strings inside ${...} that hold class lists
for (const m of src.matchAll(/'([a-z][a-z0-9 :/\[\].#%()_-]{3,})'/g)) {
  for (const raw of m[1].split(/\s+/)) {
    if (raw && CAMELISH.test(raw) && TW.test(raw)) tokens.add(raw);
  }
}
console.log([...tokens].sort().join('\n'));
console.log('TOTAL:', tokens.size);
