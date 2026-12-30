// Vista previa en tu compu. Se actualiza sola cuando guardás un archivo.
import http from 'node:http';
import { createReadStream, statSync, watch, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { RAIZ, leer, revisar, mostrar, comoScript } from './contenido.mjs';

const TIPOS = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', pdf: 'application/pdf', txt: 'text/plain' };
const puerto = +(process.env.PORT || 4322);
const abiertos = new Set();
let ultimo = null;

function contenido() {
  const { datos, error } = leer();
  if (error) {
    if (!ultimo) return `document.body.textContent = ${JSON.stringify(error)};`;
    return comoScript(ultimo, { previa: true, errores: [error] });
  }
  ultimo = datos;
  return comoScript(datos, { previa: true, ...revisar(datos) });
}

const RECARGA = `<script>new EventSource('/_cambios').onmessage = () => location.reload();</script>`;

const servidor = http.createServer((req, res) => {
  let ruta;
  try { ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (ruta === '/_cambios') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write(': hola\n\n');
    abiertos.add(res); req.on('close', () => abiertos.delete(res)); return;
  }
  const cab = { 'cache-control': 'no-store' };
  if (ruta === '/contenido.js') { res.writeHead(200, { ...cab, 'content-type': 'text/javascript; charset=utf-8' }).end(contenido()); return; }
  if (ruta === '/') ruta = '/index.html';
  for (const base of ['src', 'public']) {
    const raiz = path.join(RAIZ, base), f = path.join(raiz, ruta);
    if (!f.startsWith(raiz + path.sep)) continue;
    let st; try { st = statSync(f); } catch { continue; }
    if (!st.isFile()) continue;
    const tipo = TIPOS[path.extname(f).slice(1).toLowerCase()] ?? 'application/octet-stream';
    const h = { ...cab, 'content-type': /text|json|javascript/.test(tipo) ? `${tipo}; charset=utf-8` : tipo, 'accept-ranges': 'bytes' };
    if (ruta === '/index.html') { res.writeHead(200, h).end(readFileSync(f, 'utf8').replace('</body>', RECARGA + '</body>')); return; }
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (m && (m[1] || m[2])) {
      const a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      if (a > b) { res.writeHead(416).end(); return; }
      res.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1 });
      createReadStream(f, { start: a, end: b }).pipe(res); return;
    }
    res.writeHead(200, { ...h, 'content-length': st.size }); createReadStream(f).pipe(res); return;
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado');
});

servidor.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `El puerto ${puerto} está ocupado. Cerrá la otra ventana donde esté corriendo la vista previa.` : e.message);
  process.exit(1);
});
servidor.listen(puerto, () => {
  const { datos, error } = leer();
  console.log('\nRevisión del contenido:'); mostrar(error ? { errores: [error], avisos: [] } : revisar(datos));
  console.log(`\nAbrí en esta compu:   http://localhost:${puerto}`);
  for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Desde el celu (mismo wifi): http://${l.address}:${puerto}`);
  console.log('\nPara cerrarla: Ctrl + C\n');
});

let t;
for (const c of ['content', 'src', 'public']) watch(path.join(RAIZ, c), { recursive: true }, () => {
  clearTimeout(t); t = setTimeout(() => {
    const { datos, error } = leer(); console.log('Cambio detectado.'); mostrar(error ? { errores: [error], avisos: [] } : revisar(datos));
    abiertos.forEach((r) => r.write('data: x\n\n'));
  }, 150);
});
