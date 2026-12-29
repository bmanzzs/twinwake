import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const read = (p) => readFileSync(p, 'utf8');
const pages = process.argv.includes('--pages');
const folder = pages ? 'release/pages' : 'release';
mkdirSync(folder, { recursive: true });

function emit(name, ext, bytes) {
  const rev = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const file = name + '.' + rev + '.' + ext;
  writeFileSync(folder + '/' + file, bytes);
  return './' + file;
}

const assets = {};
for (const dir of ['art', 'sound']) {
  for (const f of readdirSync(dir).sort()) {
    if (!/\.(mp3|webp)$/.test(f)) continue;
    const type = dir === 'art' ? 'image/webp' : 'audio/mpeg';
    const bytes = readFileSync(dir + '/' + f);
    const [key, ext] = f.split('.');
    assets[key] = pages ? emit(key, ext, bytes) : 'data:' + type + ';base64,' + bytes.toString('base64');
  }
}

const js =
  'const asset=' +
  JSON.stringify(assets) +
  ';\n' +
  ['sea', 'net', 'paint', 'audio', 'game'].map((p) => read('src/' + p + '.js')).join('\n');
new Function(js);
const html = read('src/index.html');
const css = read('src/style.css');
if (pages) {
  const { transform } = await import('esbuild');
  const options = { minify: true, legalComments: 'none', target: 'es2020' };
  const script = (await transform(js, options)).code;
  const styles = (await transform(css, { loader: 'css', minify: true })).code;
  const game = emit('game', 'js', script);
  const url = 'https://bmanzzs.github.io/twinwake/';
  const metadata = [
    '<meta name="description" content="Play Twinwake, a two-player co-op adventure. Swim as two koi and use the golden thread between you to bring the moon home.">',
    '<meta property="og:title" content="Twinwake">',
    '<meta property="og:description" content="Take one end of the golden thread and swim together. Play in your browser.">',
    '<meta property="og:image" content="' + new URL(assets.cover, url) + '">',
    '<link rel="preload" as="image" href="' + assets.cover + '">',
  ].join('\n');
  writeFileSync(
    folder + '/index.html',
    html
      .replace('</head>', metadata + '\n</head>')
      .replace('/*CSS*/', () => styles)
      .replace('<script>/*JS*/</script>', '<script src="' + game + '"></script>'),
  );
  console.log('Built release/pages/index.html and ' + game);
} else {
  const out = html
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => js.replaceAll('</script', '<\\/script'));
  writeFileSync('release/Twinwake.html', out);
  console.log('Built release/Twinwake.html (' + (Buffer.byteLength(out) / 1e6).toFixed(1) + ' MB)');
}
