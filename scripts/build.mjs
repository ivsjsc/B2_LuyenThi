import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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

function syncDirectory(srcDir, destDir) {
  let copied = 0;
  if (!fs.existsSync(srcDir)) return copied;

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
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

function build() {
  console.log('--- B2 LuyenThi Build / Sync to public/ ---');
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

  let syncedFiles = 0;
  for (const file of rootFilesToSync) {
    const src = path.join(rootDir, file);
    const dest = path.join(publicDir, file);
    if (fs.existsSync(src)) {
      if (copyFileIfChanged(src, dest)) {
        syncedFiles++;
        console.log(`Updated: ${file}`);
      }
    }
  }

  // Sync data directory
  const dataSrc = path.join(rootDir, 'data');
  const dataDest = path.join(publicDir, 'data');
  const dataCopied = syncDirectory(dataSrc, dataDest);
  if (dataCopied > 0) {
    console.log(`Synced ${dataCopied} file(s) in data/`);
    syncedFiles += dataCopied;
  }

  // Sync assets directory
  const assetsSrc = path.join(rootDir, 'assets');
  const assetsDest = path.join(publicDir, 'assets');
  const assetsCopied = syncDirectory(assetsSrc, assetsDest);
  if (assetsCopied > 0) {
    console.log(`Synced ${assetsCopied} file(s) in assets/`);
    syncedFiles += assetsCopied;
  }

  console.log(`Build complete. Total files updated/synced: ${syncedFiles}`);
}

build();
