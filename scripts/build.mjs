import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const readText = path => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');

function replaceOnce(text, marker, value) {
  if (text.indexOf(marker) === -1 || text.indexOf(marker) !== text.lastIndexOf(marker)) {
    throw new Error(`Expected one ${marker}`);
  }
  return text.replace(marker, () => value);
}

const icons = readFileSync(new URL('assets/christmas-studio-icons.webp', root)).toString('base64');
const styles = replaceOnce(readText('src/styles.css').trimEnd(), '../assets/christmas-studio-icons.webp', `data:image/webp;base64,${icons}`);
const script = readText('src/christmas-tree.js').trimEnd();
const template = readText('src/index.html');

const page = replaceOnce(template, '<link rel="stylesheet" href="styles.css">', `<style>\n${styles}\n  </style>`);
const output = replaceOnce(page, '<script src="christmas-tree.js"></script>', `<script>\n${script}\n  </script>`);

writeFileSync(new URL('index.html', root), output);
console.log('已生成 index.html');
