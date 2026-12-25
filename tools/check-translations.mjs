// Compares the translations with the texts in the code. Build first: it reads the built files.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LANGUAGES = ['hi', 'ml'];
const SETS = [
  {
    name: 'layout library',
    built: 'dist/byh/layout/fesm2022',
    files: 'projects/byh/layout/locales',
  },
];

const placeholders = (text) => [...new Set(text.match(/\{\$[^}]+\}/g))].sort().join();
const read = (path) => JSON.parse(readFileSync(path, 'utf8')).translations;

let wrong = 0;
const problem = (text) => {
  wrong++;
  console.error(text);
};

for (const { name, built, files } of SETS) {
  const out = join(mkdtempSync(join(tmpdir(), 'texts-')), 'en.json');
  const args = ['--root', built, '--source', '*.mjs', '--format', 'json', '--outputPath', out];
  execFileSync('npx', ['localize-extract', '--locale', 'en', ...args], { stdio: 'inherit' });
  const english = read(out);
  for (const language of LANGUAGES) {
    const file = join(files, `${language}.json`);
    const translated = read(file);
    for (const [id, text] of Object.entries(english)) {
      if (!translated[id]) problem(`${file}: "${id}" is missing: ${text}`);
      else if (placeholders(translated[id]) !== placeholders(text))
        problem(`${file}: "${id}" needs the same placeholders as: ${text}`);
    }
    for (const id of Object.keys(translated))
      if (!Object.hasOwn(english, id)) problem(`${file}: "${id}" is not used any more`);
  }
  console.log(`${name}: ${Object.keys(english).length} texts in ${LANGUAGES.length} languages`);
}
if (wrong) {
  console.error(`${wrong} problems`);
  process.exit(1);
}
