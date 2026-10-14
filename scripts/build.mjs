import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

function getHash(filePath) {
  const content = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(content).digest('hex');
}

function copyFileIfChanged(src, dest) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  if (fs.existsSync(dest)) {
    const srcHash = getHash(src);
    const destHash = getHash(dest);
    if (srcHash === destHash) {
      return false; // unchanged
    }
  }

  fs.copyFileSync(src, dest);
  return true;
}

function syncDirectory(srcDir, destDir, excludeNames = new Set()) {
  let copied = 0;
  if (!fs.existsSync(srcDir)) return copied;
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

  const srcEntries = fs.readdirSync(srcDir, { withFileTypes: true })
    .filter(e => !excludeNames.has(e.name));
  const srcNames = new Set(srcEntries.map(e => e.name));

  // Remove obsolete/stale files in destDir
  if (fs.existsSync(destDir)) {
    const destEntries = fs.readdirSync(destDir, { withFileTypes: true });
    for (const destEntry of destEntries) {
      if (!srcNames.has(destEntry.name)) {
        const toDelete = path.join(destDir, destEntry.name);
        if (destEntry.isDirectory()) {
          fs.rmSync(toDelete, { recursive: true, force: true });
        } else {
          fs.unlinkSync(toDelete);
        }
      }
    }
  }

  for (const entry of srcEntries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copied += syncDirectory(srcPath, destPath);
    } else if (entry.isFile()) {
      if (copyFileIfChanged(srcPath, destPath)) {
        copied++;
      }
    }
  }
  return copied;
}

function runBuild() {
  console.log('==============================================');
  console.log('      B2 LUYEN THI - PRODUCTION BUILD         ');
  console.log('==============================================');

  // 1. Validation Quality Gate
  console.log('\n[1/3] Running Data Quality Validation Gate...');
  try {
    execSync('node scripts/validate-data.mjs', { stdio: 'inherit', cwd: rootDir });
  } catch (err) {
    console.error('\n❌ BUILD ABORTED: Data validation failed. Cannot build with P0 errors.');
    process.exit(1);
  }

  // 2. Deterministic Sync from Root to public/
  console.log('\n[2/3] Synchronizing Canonical Source to public/...');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const rootFilesToSync = [
    'index.html',
    'app.js',
    'styles.css',
    'sw.js',
    'manifest.webmanifest'
  ];

  let syncedRootFiles = 0;
  for (const file of rootFilesToSync) {
    const src = path.join(rootDir, file);
    const dest = path.join(publicDir, file);
    if (fs.existsSync(src)) {
      if (copyFileIfChanged(src, dest)) {
        syncedRootFiles++;
        console.log(`  -> Synced root file: ${file}`);
      }
    }
  }

  // Sync data directory, excluding local backup snapshots (*.bak) which must
  // never ship to hosting.
  const dataCopied = syncDirectory(path.join(rootDir, 'data'), path.join(publicDir, 'data'), new Set(['questions.json.bak']));
  console.log(`  -> Data directory synced: ${dataCopied} file(s) updated (backups excluded).`);

  // Sync assets directory, excluding answer-key evidence crops (kept in repo only,
  // never shipped to production - Wave 1 T1.2). Stale copies in public/ are pruned
  // automatically because excluded names are absent from the source entry list.
  const assetsCopied = syncDirectory(path.join(rootDir, 'assets'), path.join(publicDir, 'assets'), new Set(['source-questions']));
  console.log(`  -> Assets directory synced: ${assetsCopied} file(s) updated (source-questions/ excluded).`);

  // 3. Verification of Checksum Byte-Equivalence
  console.log('\n[3/3] Verifying Single Source of Truth Invariants...');
  const srcDataHash = getHash(path.join(rootDir, 'data', 'questions.json'));
  const pubDataHash = getHash(path.join(publicDir, 'data', 'questions.json'));

  if (srcDataHash !== pubDataHash) {
    console.error('❌ FATAL: Checksum mismatch between source and public data/questions.json!');
    process.exit(1);
  }

  console.log(`  ✓ Checksum verified (SHA-256): ${srcDataHash}`);
  console.log('  ✓ Root and public/ are strictly byte-equivalent.');
  console.log('\n✅ BUILD SUCCESSFUL: public/ is ready for Firebase Hosting deployment.\n');
}

runBuild();
