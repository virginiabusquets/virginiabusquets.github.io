// Lee y revisa content/portfolio.json. Lo usan "ver", "revisar", "vista-previa" y "publicar".
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ARCHIVO = path.join(RAIZ, 'content', 'portfolio.json');
const MEDIA = path.join(RAIZ, 'public', 'media');
const TIPOS = ['imagen', 'galeria', 'video', 'audio', 'texto', 'enlace'];
const PESO_MAX = 25 * 1024 * 1024; // límite por archivo de Cloudflare Pages

export function leer() {
  const texto = readFileSync(ARCHIVO, 'utf8').replace(/^\uFEFF/, '');
  try {
    return { datos: JSON.parse(texto) };
  } catch (e) {
    const pos = /position (\d+)/.exec(e.message);
    const linea = pos ? texto.slice(0, +pos[1]).split('\n').length
      : /line (\d+)/.exec(e.message)?.[1] ?? texto.trimEnd().split('\n').length;
    return { error: `content/portfolio.json tiene un error de escritura cerca de la línea ${linea}. Suele ser una coma que falta o que sobra, o unas comillas sin cerrar.` };
  }
}

/** Archivos de un proyecto, con el campo donde están escritos. */
export function archivosDe(p, todas = true) {
  const r = [];
  if (p.miniatura) r.push(['miniatura', p.miniatura]);
  if (p.portada) r.push(['portada', p.portada]);
  if (p.tema?.fuente?.archivo) r.push(['tema.fuente.archivo', p.tema.fuente.archivo]);
  (p.piezas ?? []).forEach((z, i) => {
    if (z.oculta && !todas) return;
    if (z.archivo) r.push([`pieza ${i + 1}`, z.archivo]);
    if (z.poster) r.push([`pieza ${i + 1} (poster)`, z.poster]);
    (z.archivos ?? []).forEach((a) => a?.archivo && r.push([`pieza ${i + 1} (galería)`, a.archivo]));
  });
  return r;
}

/** Devuelve { errores, avisos }. Un error frena la publicación. Un aviso solo informa. */
export function revisar(d) {
  const errores = [], avisos = [];
  const areas = new Set(), ids = new Set();

  for (const [i, a] of (d.areas ?? []).entries()) {
    if (!a.id) errores.push(`El área número ${i + 1} no tiene "id".`);
    else if (areas.has(a.id)) errores.push(`Hay dos áreas con el id "${a.id}".`);
    areas.add(a.id);
    if (!/^#[0-9a-f]{6}$/i.test(a.color ?? '')) errores.push(`Área "${a.id}": el color tiene que ser del tipo #BF8C9F.`);
  }

  const archivo = (ruta, donde) => {
    const abs = path.resolve(MEDIA, ruta);
    if (!abs.startsWith(MEDIA + path.sep) || !existsSync(abs) || !statSync(abs).isFile()) errores.push(`${donde}: no encuentro el archivo public/media/${ruta}`);
    else if (statSync(abs).size > PESO_MAX) errores.push(`${donde}: public/media/${ruta} pesa más de 25 MB, el máximo del hosting.`);
  };

  for (const [i, p] of (d.proyectos ?? []).entries()) {
    const n = p.id ? `Proyecto "${p.id}"` : `Proyecto número ${i + 1}`;
    if (!p.id) errores.push(`${n}: falta "id".`);
    else {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) errores.push(`${n}: el id solo puede llevar minúsculas sin tilde, números y guiones.`);
      if (ids.has(p.id)) errores.push(`${n}: el id está repetido. Cada proyecto necesita uno distinto.`);
      ids.add(p.id);
    }
    if (!areas.has(p.areaId)) errores.push(`${n}: el área "${p.areaId}" no existe. Opciones: ${[...areas].join(', ')}.`);
    if (!p.titulo) errores.push(`${n}: falta "titulo".`);
    if (!['publicado', 'borrador'].includes(p.estado)) errores.push(`${n}: "estado" tiene que ser "publicado" o "borrador".`);
    for (const [campo, f] of archivosDe(p)) archivo(`proyectos/${p.id}/${f}`, `${n}, ${campo}`);

    (p.piezas ?? []).forEach((z, k) => {
      if (!TIPOS.includes(z.tipo)) errores.push(`${n}, pieza ${k + 1}: el tipo "${z.tipo}" no existe. Opciones: ${TIPOS.join(', ')}.`);
      if (z.archivo && ['imagen', 'video', 'audio'].includes(z.tipo) && !z.alt) avisos.push(`${n}, pieza ${k + 1}: falta "alt", la descripción para lectores de pantalla.`);
    });

    if (p.estado === 'publicado') {
      const listas = (p.piezas ?? []).filter((z) => z.archivo || z.contenido || z.url || z.archivos?.length);
      const falta = p.formato === 'afiche' ? [!p.portada && 'portada'].filter(Boolean) : [!p.conceptoTexto && !p.objetivo && 'objetivo', !p.conceptoTexto && !p.idea && 'idea', !listas.length && !p.portada && 'una portada o al menos una pieza'].filter(Boolean);
      if (falta.length) errores.push(`${n} está "publicado" pero le falta: ${falta.join(', ')}. Completalo o pasalo a "borrador".`);
      if (p.muestra) errores.push(`${n} es contenido de muestra. Sacale "muestra" o dejalo en "borrador".`);
      if (p.tema?.provisional) avisos.push(`${n}: la estética sigue marcada como provisional ("tema.provisional").`);
      if (!p.miniatura) avisos.push(`${n}: sin miniatura. En el área va a flotar una lámina lisa.`);
    }
  }

  const c = d.contacto ?? {};
  if (!c.correo) avisos.push('Contacto: falta el correo.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo)) errores.push(`Contacto: "${c.correo}" no parece un correo.`);
  if (!c.linkedin) avisos.push('Contacto: falta el link de LinkedIn.');
  else if (!/^https:\/\//.test(c.linkedin)) errores.push('Contacto: el link de LinkedIn tiene que empezar con https://');
  if (c.cv) archivo(`perfil/${c.cv}`, 'Contacto, CV');

  return { errores, avisos };
}

/** Texto de contenido.js, que es lo que lee el sitio. En modo público no salen los borradores. */
export function comoScript(d, { previa, incrustar = false, errores = [], avisos = [] }) {
  let proyectos = (d.proyectos ?? []).filter((p) => previa || p.estado === 'publicado');
  // Una pieza con "oculta": true se ve solo en la vista previa
  if (!previa) proyectos = proyectos.map((p) => (p.piezas ? { ...p, piezas: p.piezas.filter((z) => !z.oculta) } : p));
  // Al abrir con doble clic, el navegador no deja usar imágenes sueltas en 3D: la vista previa las lleva adentro.
  const mini = (p) => { try { return `data:image/${path.extname(p.miniatura).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(path.join(MEDIA, 'proyectos', p.id, p.miniatura)).toString('base64')}`; } catch { return null; } };
  if (incrustar) proyectos = proyectos.map((p) => (p.miniatura ? { ...p, miniaturaDatos: mini(p) } : p));
  // Lo mismo con las tipografías de campaña, que algunos visores bloquean si son un archivo aparte.
  const letra = (p) => { try { return `data:font/woff2;base64,${readFileSync(path.join(MEDIA, 'proyectos', p.id, p.tema.fuente.archivo)).toString('base64')}`; } catch { return null; } };
  if (incrustar) proyectos = proyectos.map((p) => (p.tema?.fuente?.archivo ? { ...p, tema: { ...p.tema, fuente: { ...p.tema.fuente, datos: letra(p) } } } : p));
  const salida = { ...d, proyectos, previa, ...(previa ? { errores, avisos } : {}) };
  return `// Generado desde content/portfolio.json. No editar acá.\nwindow.PORTFOLIO = ${JSON.stringify(salida, null, 1)};\n`;
}

export function mostrar({ errores, avisos }) {
  errores.forEach((e) => console.log(`  ✗ ${e}`));
  avisos.forEach((a) => console.log(`  · ${a}`));
  if (!errores.length && !avisos.length) console.log('  ✓ Todo en orden.');
}
