import fs from 'node:fs';

const q = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const list = [];
q.forEach(item => {
  item.options.forEach((opt, idx) => {
    const t = opt.trim();
    if (!/[.?!'"]$/.test(t)) {
      list.push({ id: item.id, optIndex: idx, text: t });
    }
  });
});

console.log('Count:', list.length);
console.log(JSON.stringify(list.slice(0, 15), null, 2));
