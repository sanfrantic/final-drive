// Gera jogar.html: o jogo inteiro num arquivo só (JS, música, torcida e folha de sprites embutidos),
// que abre com dois cliques direto do disco (file://), sem servidor.
// Uso: npm run build:file   (roda o build do Vite antes)
import { readFileSync, writeFileSync, existsSync } from 'fs';
const root = new URL('..', import.meta.url).pathname;
let html = readFileSync(root + 'dist/index.html', 'utf8');
const m = /<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/.exec(html);
if (!m) throw new Error('script do build não encontrado em dist/index.html');
let js = readFileSync(root + 'dist/' + m[1], 'utf8');
const ASSETS = [['music.mp3', 'audio/mpeg'], ['crowd.wav', 'audio/wav'], ['sprites/objetos.png', 'image/png'], ['sprites/logo_estudio.png', 'image/png'], ['sprites/logo_jogo.png', 'image/png']];
for (const [file, mime] of ASSETS) {
  const p = root + 'public/' + file;
  if (!existsSync(p)) { console.log('(sem ' + file + ': fica de fora)'); continue; }
  const data = 'data:' + mime + ';base64,' + readFileSync(p).toString('base64');
  let n = 0;
  for (const q of ['"', "'", '`']) {
    const lit = q + file + q;
    while (js.includes(lit)) { js = js.replace(lit, q + data + q); n++; }
  }
  if (!n) throw new Error('o código não usa mais "' + file + '": revisar a lista ASSETS');
}
js = js.replace(/<\/script/gi, '<\\/script');
html = html.replace(m[0], () => '<script type="module">\n' + js + '\n</script>');
// o index.html de desenvolvimento manda o file:// para cá; aqui isso não pode acontecer
html = html.replace(/<script data-file-redirect>[\s\S]*?<\/script>/, '');
writeFileSync(root + 'dist/jogar.html', html);
writeFileSync(root + 'jogar.html', html);
console.log('jogar.html: ' + Math.round(html.length / 1024) + ' KB');
