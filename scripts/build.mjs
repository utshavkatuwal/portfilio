// Production build into dist/ using esbuild.
import { cp, readFile, rm, writeFile, readdir, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist');
const esbuild = await import(
  process.env.ESBUILD_PATH ? pathToFileURL(process.env.ESBUILD_PATH).href : 'esbuild'
).then((m) => m.default || m);

await rm(out, { recursive: true, force: true });
await cp(join(root, 'public'), out, { recursive: true });

const result = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { main: 'js/main.js', style: 'css/style.css' },
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2022', 'chrome111', 'firefox113', 'safari16.4'],
  outdir: 'dist/assets',
  entryNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  loader: { '.woff': 'file' },
  metafile: true,
  logLevel: 'warning',
});

const outputs = Object.entries(result.metafile.outputs);
const find = (source) => basename(outputs.find(([, o]) => o.entryPoint === source)[0]);
let html = await readFile(join(root, 'index.html'), 'utf8');
for (const [from, to] of [
  ['/css/style.css', `/assets/${find('css/style.css')}`],
  ['/js/main.js', `/assets/${find('js/main.js')}`],
]) {
  if (!html.includes(from)) throw new Error(`index.html no longer references ${from}`);
  html = html.replace(from, to);
}
await writeFile(join(out, 'index.html'), html);
// The font licences must travel with the fonts.
for (const file of await readdir(join(root, 'assets/fonts'))) {
  if (file.startsWith('OFL')) await cp(join(root, 'assets/fonts', file), join(out, 'assets', file));
}

const report = [join(out, 'index.html'), ...(await readdir(join(out, 'assets'))).map((f) => join(out, 'assets', f))];
for (const file of report.filter((f) => !f.endsWith('.txt'))) {
  const bytes = await readFile(file);
  const size = (await stat(file)).size;
  console.log(`${file.slice(root.length).padEnd(46)} ${(size / 1024).toFixed(1).padStart(7)} kB   gzip ${(gzipSync(bytes).length / 1024).toFixed(1)} kB`);
}
console.log('Build complete: dist/');
