import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractVisual } from './crop-visuals.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

console.log(`Loaded ${questions.length} questions for visual processing.`);

// Visual requirement definition
const ltVisualIds = {
  72: 'police-signals',
  73: 'police-signals',
  74: 'police-signals',
  75: 'police-signals',
  82: 'police-signals',
  83: 'police-signals',
  188: 'cargo-symbols',
  189: 'cargo-symbols',
  190: 'cargo-symbols',
  191: 'cargo-symbols',
  192: 'cargo-symbols',
  235: 'dashboard-icons',
  236: 'dashboard-icons',
  237: 'dashboard-icons',
  238: 'dashboard-icons',
  239: 'dashboard-icons',
  292: 'dashboard-icons',
  293: 'dashboard-icons',
  294: 'dashboard-icons',
  295: 'dashboard-icons',
  296: 'dashboard-icons',
  301: 'dashboard-icons',
  302: 'equipment',
  303: 'equipment',
  304: 'equipment'
};

let generatedCount = 0;
let updatedRecords = 0;

for (const q of questions) {
  let requires = false;
  let vType = null;

  if (ltVisualIds[q.id]) {
    requires = true;
    vType = ltVisualIds[q.id];
  } else if (q.group === 'Biển báo & vạch kẻ đường') {
    requires = true;
    vType = q.id < 480 ? 'traffic-signs' : 'road-markings';
  } else if (q.group === 'Sa hình & tình huống') {
    requires = true;
    vType = 'scenario';
  }

  q.requiresVisual = requires;
  q.visualType = vType;

  if (requires) {
    // Check if visual already exists physically
    let hasPhysicalVisual = false;
    if (q.visual) {
      const fullPath = path.join(rootDir, q.visual);
      if (fs.existsSync(fullPath)) {
        hasPhysicalVisual = true;
      }
    }

    // If Q305, always regenerate clean visual as requested
    if (!hasPhysicalVisual || q.id === 305) {
      const croppedRelPath = extractVisual(q.id, q.question);
      if (croppedRelPath) {
        q.visual = croppedRelPath;
        generatedCount++;
      } else {
        console.warn(`WARNING: Failed to extract visual for Q${q.id}`);
      }
    }
  } else {
    q.visual = null;
  }
}

fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');
console.log(`Finished visual processing. Generated/Extracted: ${generatedCount} visuals.`);
console.log(`Saved updated dataset to ${DATA_FILE}`);
