'use strict';
// Membangun versi HTML statis ke folder demo-html/ (dapat dibuka langsung, di-hosting di GitHub Pages, atau di-embed).
const path = require('node:path');
const fs = require('node:fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'demo-html');
const shim = (n) => path.join(__dirname, 'shims', n);

const swapServerModules = {
  name: 'swap-server-modules',
  setup(build) {
    build.onResolve({ filter: /(^|\/)(db|security)$/ }, (args) => {
      if (!args.importer.includes(`${path.sep}server${path.sep}`) && !args.importer.includes(`${path.sep}demo${path.sep}`)) return null;
      if (args.importer.includes(`${path.sep}shims${path.sep}`)) return null;
      return { path: shim(args.path.endsWith('security') ? 'security.js' : 'db.js') };
    });
  },
};

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await esbuild.build({
    entryPoints: [path.join(__dirname, 'entry.js')],
    bundle: true, format: 'iife', platform: 'browser', target: 'es2020', minify: true, legalComments: 'none',
    outfile: path.join(OUT, 'app.js'),
    loader: { '.wasm': 'binary' },
    define: { 'process.env': '{}', 'process.env.NODE_ENV': '"production"', 'process.env.WB_DEMO': '"1"' /* halaman masuk menampilkan akun demo */ },
    alias: { express: shim('express.js'), 'node:events': shim('events.js'), 'node:fs': shim('fs.js'), fs: shim('fs.js'), 'node:path': shim('path.js'), path: shim('path.js'), 'node:crypto': shim('crypto.js'), crypto: shim('crypto.js') },
    plugins: [swapServerModules],
    logLevel: 'warning',
  });
  const pub = path.join(ROOT, 'public');
  fs.cpSync(path.join(pub, 'css'), path.join(OUT, 'css'), { recursive: true });
  fs.cpSync(path.join(pub, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'vendor'));
  fs.copyFileSync(path.join(ROOT, 'node_modules/chart.js/dist/chart.umd.min.js'), path.join(OUT, 'vendor/chart.umd.min.js'));
  fs.appendFileSync(path.join(OUT, 'css/app.css'), `
/* Penanda versi demo */
.demo-badge { position: fixed; left: 12px; bottom: 12px; z-index: 90; border: 0; border-radius: 99px; padding: 6px 12px; font: 700 .72rem var(--font); background: var(--orange); color: #fff; cursor: pointer; box-shadow: var(--shadow); opacity: .92; }
@media (max-width: 960px) { .demo-badge { bottom: 78px; } }
@media (min-width: 961px) { .demo-badge { left: 280px; } }
`);
  let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  fs.copyFileSync(path.join(pub, 'manifest.webmanifest'), path.join(OUT, 'manifest.webmanifest'));
  // Penanda versi (hash isi) agar browser tidak memakai CSS/JS lama dari cache setelah deploy baru.
  const hash = (f) => require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(OUT, f))).digest('hex').slice(0, 10);
  html = html
    .replace('<script type="module" src="js/app.js"></script>', `<script src="app.js?v=${hash('app.js')}" defer></script>`)
    .replace('href="css/app.css"', `href="css/app.css?v=${hash('css/app.css')}"`)
    .replace('<title>BRIVANA — Your Journey to Better Living</title>', '<title>BRIVANA (Demo)</title>');
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  const size = (fs.statSync(path.join(OUT, 'app.js')).size / 1024).toFixed(0);
  console.log(`Versi HTML statis dibuat di demo-html/ (app.js ${size} KB). Buka demo-html/index.html di browser.`);
})().catch((e) => { console.error(e); process.exit(1); });
