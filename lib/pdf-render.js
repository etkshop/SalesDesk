// Рендер страниц PDF в PNG: сначала системный pdftoppm (если есть), иначе pdfjs + canvas.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

function pdftoppmPath() {
  if (process.platform === 'win32') return 'pdftoppm.exe';
  return ['/opt/homebrew/bin/pdftoppm', '/usr/local/bin/pdftoppm', '/usr/bin/pdftoppm'].find((p) => fs.existsSync(p)) || 'pdftoppm';
}

async function viaPdftoppm(buffer, maxPages) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sd-pdf-'));
  try {
    const input = path.join(dir, 'input.pdf');
    await fs.promises.writeFile(input, buffer);
    const prefix = path.join(dir, 'page');
    await promisify(execFile)(pdftoppmPath(), ['-f', '1', '-l', String(maxPages), '-r', '200', '-png', input, prefix], { maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
    const names = (await fs.promises.readdir(dir)).filter((n) => n.startsWith('page') && n.endsWith('.png')).sort();
    const out = [];
    for (const n of names) out.push(await fs.promises.readFile(path.join(dir, n)));
    return out;
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function viaPdfjs(buffer, maxPages, scale) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  try {
    const pkg = require.resolve('pdfjs-dist/package.json');
    pdfjs.GlobalWorkerOptions.workerSrc = path.join(path.dirname(pkg), 'legacy', 'build', 'pdf.worker.mjs');
  } catch {}
  const { createCanvas } = require('@napi-rs/canvas');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: true }).promise;
  const total = Math.min(doc.numPages, maxPages);
  const out = [];
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: scale });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
    out.push(canvas.toBuffer('image/png'));
  }
  return out;
}

async function renderPdfPages(buffer, options) {
  const opts = options || {};
  const maxPages = opts.maxPages || 2;
  const scale = opts.scale || 2;
  try {
    const pages = await viaPdftoppm(buffer, maxPages);
    if (pages.length) return pages;
  } catch {}
  return viaPdfjs(buffer, maxPages, scale);
}

module.exports = { renderPdfPages };
