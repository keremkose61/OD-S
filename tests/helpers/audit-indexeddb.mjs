import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const jsDir = path.join(ROOT_DIR, 'js');

const files = fs.readdirSync(jsDir);

for (const file of files) {
  if (!file.endsWith('.js')) continue;
  const content = fs.readFileSync(path.join(jsDir, file), 'utf8');
  const lines = content.split('\n');
  
  lines.forEach((line, idx) => {
    if (/indexedDB/i.test(line) || /Database\.(get|put|add|delete|getAll|transaction|open)/.test(line)) {
      console.log(`${file}:${idx + 1}: ${line.trim()}`);
    }
  });
}
