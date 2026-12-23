// Puts the page, its styles and its code into one file, dist/index.html, so a browser
// can never mix files from two versions after an update.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Each file comes after the ones it uses.
const SCRIPTS = [
  'utils/dom.js', 'utils/drafts.js', 'utils/gemini.js', 'utils/github.js', 'example.js',
  'components/settings.js', 'components/repoFetcher.js', 'components/outputRenderer.js', 'components/explainer.js',
  'app.js'
];

const code = SCRIPTS.map((path) => read(`src/${path}`)).join('\n')
  .replace(/^import .*;\n/gm, '')
  .replace(/^export /gm, '');
new Script(`'use strict';${code}`); // stops here if two files use the same name

export const page = read('index.html')
  .replace(/<link rel="stylesheet" href="(.+?)" \/>/g, (_, path) => `<style>\n${read(path)}</style>`)
  .replace(/<script type="module" src=".+?"><\/script>/, () => `<script type="module">\n${code}</script>`);

mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/index.html', import.meta.url), page);
