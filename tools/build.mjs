import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (p) => readFileSync(p, 'utf8'),
  files = {};
for (const folder of ['art', 'sound'])
  for (const f of readdirSync(folder)) {
    if (!/\.(mp3|webp)$/.test(f)) continue;
    let type = folder === 'art' ? 'image/webp' : 'audio/mpeg';
    files[f.split('.')[0]] = 'data:' + type + ';base64,' + readFileSync(folder + '/' + f).toString('base64');
  }
const js =
  'const asset=' +
  JSON.stringify(files) +
  ';\n' +
  ['sea', 'net', 'paint', 'audio', 'game'].map((p) => read('src/' + p + '.js')).join('\n');
new Function(js);
const out = read('src/index.html')
  .replace('/*CSS*/', () => read('src/style.css'))
  .replace('/*JS*/', () => js.replaceAll('</script', '<\\/script'));
mkdirSync('release', { recursive: true });
writeFileSync('release/Twinwake.html', out);
console.log('Built release/Twinwake.html (' + (Buffer.byteLength(out) / 1e6).toFixed(1) + ' MB)');
