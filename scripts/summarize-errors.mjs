import fs from 'node:fs';

const md = fs.readFileSync('reports/data-validation.md', 'utf8');
const lines = md.split('\n').filter(l => l.startsWith('- ❌'));
console.log('Total errors:', lines.length);

const categories = {};
for (const line of lines) {
  let text = line.replace(/^- ❌ Q#\d+(\s*\[Option \d+\])?:\s*/, '');
  text = text.replace(/"[^"]*"/g, '"..."');
  categories[text] = (categories[text] || 0) + 1;
}

for (const [k, count] of Object.entries(categories)) {
  console.log(`${count.toString().padStart(4)} | ${k}`);
}
