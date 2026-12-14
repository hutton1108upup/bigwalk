/**
 * Render the engine artifacts into plain HTML files for offline visual review.
 * This mirrors what the engine does: layout.html + page body + style.css + script.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const out = path.join(dist, 'preview');

const pages = JSON.parse(fs.readFileSync(path.join(dist, 'pages.json'), 'utf8'));
const layout = fs.readFileSync(path.join(dist, 'layout.html'), 'utf8');
const style = fs.readFileSync(path.join(dist, 'style.css'), 'utf8');
const script = fs.readFileSync(path.join(dist, 'script.js'), 'utf8');

fs.mkdirSync(out, { recursive: true });

for (const page of pages) {
  const head = [
    '<meta charset="utf-8"/>',
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
    `<title>${page.title}</title>`,
    `<meta name="description" content="${page.description.replace(/"/g, '&quot;')}"/>`,
    `\n  <style>\n${style}\n  </style>`,
  ].join('\n  ');

  // Use function replacements: `$$` in the script body would otherwise be
  // collapsed to `$` by String.replace's replacement-pattern syntax.
  let html = layout
    .replace('{{@head}}', () => head)
    .replace('{{@content}}', () => page.body)
    .replace('{{@body_end}}', () => `<script>\n${script}\n</script>`)
    .replace(/\{\{ page\.locale \}\}/g, () => 'en');

  const name = page.path === '/'
    ? 'index.html'
    : path.join(page.path.replace(/^\//, ''), 'index.html');
  fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
  fs.writeFileSync(path.join(out, name), html);
}

console.log(`preview files: ${pages.length} -> ${path.relative(root, out)}`);
