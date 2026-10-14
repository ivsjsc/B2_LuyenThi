import fs from 'node:fs';

const issues = JSON.parse(fs.readFileSync('reports/audit-structural-issues.json', 'utf8'));
const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const qMap = new Map(questions.map(q => [q.id, q]));

console.log('Categorizing issues...');

const leaks = [];
const splitOptions = [];
const pureTruncations = [];

for (const item of issues) {
  const hasLeak = item.issues.some(i => i.includes('leaked from explanation'));
  const hasLowercase = item.issues.some(i => i.includes('starts with lowercase'));
  const hasTruncated = item.issues.some(i => i.includes('truncated'));

  if (hasLeak) leaks.push(item);
  else if (hasLowercase) splitOptions.push(item);
  else if (hasTruncated) pureTruncations.push(item);
}

console.log(`Leaks: ${leaks.length}`);
console.log(`Split options (starts with lowercase): ${splitOptions.length}`);
console.log(`Pure truncations: ${pureTruncations.length}`);

console.log('\n--- LEAKS DETAIL ---');
leaks.forEach(l => console.log(`Q${l.id}: ${l.issues.filter(i => i.includes('leaked')).join('; ')}`));

console.log('\n--- SPLIT OPTIONS DETAIL ---');
splitOptions.forEach(s => console.log(`Q${s.id}: ${s.issues.filter(i => i.includes('lowercase')).join('; ')}`));
