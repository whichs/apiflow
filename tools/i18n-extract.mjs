import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';

const SRC = path.resolve('src');
const CJK = /[\u3400-\u9fff]/;
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(p);
  }
}
walk(SRC);

function cleanJSXText(value) {
  const lines = value.split(/\r\n|\n|\r/);
  let lastNonEmptyLine = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/[^ \t]/.test(lines[i])) lastNonEmptyLine = i;
  }
  let str = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isFirstLine = i === 0;
    const isLastLine = i === lines.length - 1;
    const isLastNonEmptyLine = i === lastNonEmptyLine;
    let trimmedLine = line.replace(/\t/g, ' ');
    if (!isFirstLine) trimmedLine = trimmedLine.replace(/^ +/, '');
    if (!isLastLine) trimmedLine = trimmedLine.replace(/ +$/, '');
    if (trimmedLine) {
      if (!isLastNonEmptyLine) trimmedLine += ' ';
      str += trimmedLine;
    }
  }
  return str;
}

const strings = new Map();
const report = [];
for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parse(code, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  } catch (e) {
    console.warn('parse failed', file, e.message);
    continue;
  }
  const rel = path.relative(process.cwd(), file);
  const add = (value, kind) => {
    if (!value || !CJK.test(value)) return;
    const v = value.replace(/\s+/g, ' ').trim();
    if (!v) return;
    strings.set(v, (strings.get(v) || 0) + 1);
    report.push({ file: rel, kind, value: v });
  };
  traverse.default(ast, {
    JSXText(p) {
      const v = cleanJSXText(p.node.value);
      if (v) add(v, 'jsx-text');
    },
    StringLiteral(p) {
      // Only Chinese literals; avoid import paths etc. (they don't contain CJK anyway).
      add(p.node.value, 'string-literal');
    },
    TemplateElement(p) {
      if (!p.parent || !p.parent.expressions || p.parent.expressions.length === 0) {
        add(p.node.value.cooked ?? p.node.value.raw, 'template-no-expr');
      }
    },
  });
}
strings.set('APIFLOW · 统一 AI 资源交易前台', 1);
const sorted = [...strings.keys()].sort((a, b) => a.localeCompare(b, 'zh-CN'));
fs.writeFileSync('src/i18n/source-strings.json', JSON.stringify(sorted, null, 2));
fs.writeFileSync('docs/i18n-strings-report.json', JSON.stringify(report, null, 2));
console.log('files', files.length, 'unique CJK strings', sorted.length);
console.log('first 15:', sorted.slice(0, 15));
