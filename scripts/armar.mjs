// Arma la carpeta lista para abrir o subir.
//   vista-previa → vista-previa/  con borradores y muestras, para revisar
//   publicar     → dist/          solo lo publicado, para subir al hosting
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, leer, revisar, mostrar, comoScript, archivosDe } from './contenido.mjs';

const previa = process.argv[2] !== 'publicar';
const destino = path.join(RAIZ, previa ? 'vista-previa' : 'dist');
const { datos, error } = leer();
if (error) { console.error(`\n✗ ${error}`); process.exit(1); }
const r = revisar(datos);
console.log('\nRevisión del contenido:'); mostrar(r);
if (r.errores.length && !previa) { console.error('\nNo armé dist/. Corregí los errores marcados con ✗ y volvé a probar.'); process.exit(1); }

rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });
cpSync(path.join(RAIZ, 'src'), destino, { recursive: true });
const media = path.join(RAIZ, 'public', 'media');
cpSync(path.join(RAIZ, 'public'), destino, { recursive: true, filter: (f) => f !== media && !path.basename(f).startsWith('.') });

// Solo viajan los archivos que usa algún proyecto visible: los borradores no se filtran al sitio público.
const usados = [];
for (const p of datos.proyectos) if (previa || p.estado === 'publicado') for (const [, f] of archivosDe(p, previa)) usados.push(`proyectos/${p.id}/${f}`);
if (datos.contacto?.cv) usados.push(`perfil/${datos.contacto.cv}`);
for (const u of new Set(usados)) try { cpSync(path.join(media, u), path.join(destino, 'media', u)); } catch { /* ya está avisado arriba */ }

writeFileSync(path.join(destino, 'contenido.js'), comoScript(datos, { previa, incrustar: previa, ...r }));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
// Lo que se ve al mandar el link por WhatsApp, LinkedIn o correo. La imagen necesita la dirección completa del sitio.
function alCompartir() {
  const s = datos.sitio, url = (process.env.SITIO_URL || s.url || '').replace(/\/*$/, '/'), m = (p, v) => `<meta property="${p}" content="${esc(v)}">`;
  const r = [m('og:type', 'website'), m('og:locale', 'es_AR'), m('og:title', s.tituloPestana), m('og:description', s.descripcion)];
  if (/^https:/.test(url)) r.push(`<link rel="canonical" href="${esc(url)}">`, m('og:url', url), ...(s.imagenAlCompartir ? [m('og:image', url + s.imagenAlCompartir), m('og:image:width', 1200), m('og:image:height', 630), '<meta name="twitter:card" content="summary_large_image">'] : []));
  return r.join('\n');
}
const html = readFileSync(path.join(destino, 'index.html'), 'utf8')
  .replace(/<title>.*?<\/title>/, () => `<title>${esc(datos.sitio.tituloPestana)}</title>`)
  .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(datos.sitio.descripcion))
  .replace('<!-- robots -->', () => (previa ? '<meta name="robots" content="noindex">' : alCompartir()));
writeFileSync(path.join(destino, 'index.html'), html);

const visibles = datos.proyectos.filter((p) => previa || p.estado === 'publicado').length;
console.log(`\n✓ Listo: ${path.relative(RAIZ, destino)}/ con ${visibles} proyecto${visibles === 1 ? '' : 's'}.`);
if (!previa && !visibles) console.log('  Ojo: no hay ningún proyecto en "publicado", así que las áreas van a salir vacías.');
