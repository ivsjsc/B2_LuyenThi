import fs from 'node:fs';

const questions = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));

console.log('Searching for junk explanation leaks in options...');

const leaked = [];

for (const q of questions) {
  if (!q.explanation) continue;
  
  q.options.forEach((opt, idx) => {
    // Check if option contains phrases commonly found in explanations
    const cleanOpt = opt.trim().toLowerCase();
    const cleanExp = q.explanation.trim().toLowerCase();

    // If more than 20 characters of option match explanation substring
    if (cleanOpt.length > 20 && cleanExp.includes(cleanOpt)) {
      leaked.push({
        id: q.id,
        optIdx: idx,
        optionText: opt,
        explanation: q.explanation
      });
    }

    // Check explanation keywords in option
    if (
      cleanOpt.startsWith('thì ưu tiên') ||
      cleanOpt.startsWith('theo quy tắc') ||
      cleanOpt.startsWith('áp dụng quy tắc') ||
      cleanOpt.startsWith('đáp án đúng') ||
      cleanOpt.startsWith('bạn lưu ý') ||
      cleanOpt.startsWith('thứ tự ưu tiên') ||
      cleanOpt.includes('1. xe con (a):') ||
      cleanOpt.includes('xe ưu tiên;')
    ) {
      leaked.push({
        id: q.id,
        optIdx: idx,
        keywordMatch: true,
        optionText: opt
      });
    }
  });
}

console.log(`Found ${leaked.length} explanation leaks in options:`);
console.log(JSON.stringify(leaked, null, 2));
