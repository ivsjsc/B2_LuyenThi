import fs from 'node:fs';

async function fetchAndParse() {
  console.log('Fetching MinhMVP script.js...');
  const res = await fetch('https://raw.githubusercontent.com/MinhMVP/GPLX-600/main/GPLX600/script.js');
  const text = await res.text();
  console.log(`Fetched text size: ${text.length} chars`);
  
  // Find where `const QUESTIONS = ` starts
  const startIdx = text.indexOf('const QUESTIONS = [');
  if (startIdx === -1) {
    console.error('Could not find start of QUESTIONS');
    return;
  }
  
  // Find matching bracket
  let openBrackets = 0;
  let endIdx = -1;
  const jsonStart = text.indexOf('[', startIdx);
  
  for (let i = jsonStart; i < text.length; i++) {
    if (text[i] === '[') openBrackets++;
    else if (text[i] === ']') {
      openBrackets--;
      if (openBrackets === 0) {
        endIdx = i + 1;
        break;
      }
    }
  }
  
  if (endIdx === -1) {
    console.error('Could not find matching bracket for QUESTIONS');
    return;
  }
  
  const jsonStr = text.slice(jsonStart, endIdx);
  console.log(`Extracted JSON string length: ${jsonStr.length}`);
  const list = JSON.parse(jsonStr);
  console.log(`Parsed ${list.length} questions successfully!`);
  
  fs.writeFileSync('reports/external-minhmvp-600.json', JSON.stringify(list, null, 2), 'utf8');
  console.log('Saved to reports/external-minhmvp-600.json');
}

fetchAndParse().catch(console.error);
