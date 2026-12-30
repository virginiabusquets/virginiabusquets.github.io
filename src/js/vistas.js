// HTML de cada pantalla. Todo el texto viene de content/portfolio.json.
(() => {
  const D = VB.datos, previa = D.previa;
  const t = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const parrafos = (s) => t(s).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const seguro = (u) => (/^(https?:|mailto:)/i.test(u ?? '') ? t(u) : '#');
  const hex = (x) => /^#[0-9a-f]{6}$/i.test(x ?? '');
  const FLECHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8.5 3.5 13 8l-4.5 4.5"/></svg>', ATRAS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3m4.5-4.5L3 8l4.5 4.5"/></svg>';
  const volver = (href, texto) => `<a class="volver" href="${href}">${ATRAS}${t(texto)}</a>`;
  // "Nombre - De dónde viene": el nombre va grande y lo que sigue al guion, más chico y en otro renglón
  const partes = (s) => { const i = String(s ?? '').indexOf(' - '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 3)]; };
  const conOrigen = (s) => { const [n, o] = partes(s); return o ? `${t(n)}<span class="solo-lector"> - </span><small class="origen">${t(o)}</small>` : t(n); };
  const negritas = (s) => t(s.replace(/\[/g, '\u0001').replace(/\]/g, '\u0002')).replace(/\u0001/g, '<strong>').replace(/\u0002/g, '</strong>');

  const inicio = () => `<section class="inicio" data-dice="${VB.quieto() ? 2 : 0}">${VB.quieto() ? '' : `<div class="globo hola"><h1 tabindex="-1">${t(D.inicio.saludo)}</h1></div>`}<div class="globo invita">${VB.quieto() ? `<h1 tabindex="-1">${t(D.inicio.saludo)}</h1>` : ''}<p>${t(D.inicio.invitacion)}</p><button type="button" class="boton principal" id="entrar">${t(D.inicio.boton)}${FLECHA}</button></div></section>`;

  // Con movimiento reducido el relato se lee entero y avanza cuando la persona quiere
  const recorrido = () => (VB.quieto()
    ? `<section class="relato"><div class="lista-relato"><h1 class="solo-lector" tabindex="-1">${t(D.menu.recorrido)}</h1>${D.tunel.frases.map((f) => `<p>${negritas(f)}</p>`).join('')}<p class="solo-lector">${t(D.tunel.remate)}</p><a class="boton principal" href="#/proyectos">${t(D.menu.proyectos)}${FLECHA}</a></div></section><p class="remate costado" aria-hidden="true">${t(D.tunel.remate)}</p>`
    : `<h1 class="solo-lector" tabindex="-1">${t(D.menu.recorrido)}</h1><section class="relato" aria-live="polite"></section><div class="lugar-remate" aria-live="polite"></div><button type="button" class="boton pausa" id="pausa">Pausar</button>`);
  const frase = (f) => `<p class="frase entra${f.length > 62 ? ' larga' : ''}">${negritas(f)}</p>`;
  const remate = () => `<p class="remate">${t(D.tunel.remate)}</p>`;

  const toque = (href, id, nombre, color, foto, mudo) => `<li><a class="toque${mudo ? ' mudo' : ''}" href="${href}" data-id="${t(id)}" style="--tinte:${hex(color) ? color : '#B994DC'}"><span class="disco">${foto ? `<img src="${t(foto)}" alt="" loading="lazy">` : ''}</span><span class="nombre"><span>${conOrigen(nombre)}</span></span></a></li>`;
  const proyectos = () => `<header class="cabeza"><h1 tabindex="-1">${t(D.proyectosTitulo)}</h1></header><nav aria-label="Áreas"><ul class="toques">${D.areas.map((a) => toque(`#/area/${t(a.id)}`, a.id, a.nombre, a.color)).join('')}</ul></nav>`;
  const area = (a) => `<section class="interior">${volver('#/proyectos', 'Volver a las áreas')}<header class="rotulo"><h1 tabindex="-1"${(a.tituloInterior || a.nombre).length > 40 ? ' class="larga"' : ''}>${t(a.tituloInterior || a.nombre)}</h1>${a.subtitulo ? `<p>${t(a.subtitulo)}</p>` : ''}</header>${a.proyectos.length ? `<ul class="toques">${a.proyectos.map((p) => toque(`#/proyecto/${t(p.id)}`, p.id, p.titulo, a.color, p.miniatura && D.media(p, p.miniatura), p.formato === 'afiche')).join('')}</ul>` : `<p class="vacia">${t(D.areaVacia)}</p>`}</section>`;

  const contacto = () => {
    const c = D.contacto ?? {}, li = (n, valor, falta) => (valor || (previa && falta) ? `<li><h2>${n}</h2>${valor || `<p class="falta">${falta}</p>`}</li>` : '');
    return `<section class="inicio contacto"><div class="globo"><h1 tabindex="-1">${t(c.titulo || D.menu.contacto)}</h1><ul class="datos">
      ${li('Correo', c.correo && `<a href="mailto:${t(c.correo)}" id="correo">${t(c.correo).replace('@', '<wbr>@')}</a><button type="button" class="boton" data-copiar="${t(c.correo)}">Copiar</button>`, 'Falta cargar tu correo')}
      ${li('LinkedIn', c.linkedin && `<a href="${seguro(c.linkedin)}" target="_blank" rel="noopener">${t(c.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>`, 'Falta cargar tu perfil')}
      ${li('CV', c.cv && (/\.(webp|png|jpe?g)$/i.test(c.cv) ? `<button type="button" class="enlace" data-ampliar="media/perfil/${t(encodeURI(c.cv))}" data-alt="CV de ${t(D.sitio.nombre)}">Ver CV</button>` : `<a href="media/perfil/${t(encodeURI(c.cv))}" target="_blank" rel="noopener">Abrir CV en PDF</a>`))}</ul></div></section>`;
  };

  // ---------- Ficha ----------
  const NOMBRES = { imagen: 'Imagen', galeria: 'Galería', video: 'Video', audio: 'Audio', texto: 'Texto', enlace: 'Enlace' };
  const img = (p, archivo, alt) => `<button type="button" class="ampliar" data-ampliar="${t(D.media(p, archivo))}" data-alt="${t(alt)}" aria-label="Ampliar: ${t(alt || 'pieza')}"><img src="${t(D.media(p, archivo))}" alt="${t(alt)}" loading="lazy"></button>`;
  const medida = (x) => { const m = /^(\d+)\s*\/\s*(\d+)$/.exec(x ?? ''); return m ? ` style="--prop:${m[1]}/${m[2]};--r:${m[1] / m[2]}"` : ''; };
  const pieza = (p, z) => {
    let c, pie = [z.pie, z.creditos].filter(Boolean).map(t).join(' · ');
    if (!(z.archivo || z.contenido || z.url || z.archivos?.length)) { if (!previa) return ''; c = `<div class="hueco"><b>${t(z.pie || NOMBRES[z.tipo] || 'Pieza')}</b>Falta el material</div>`; pie = ''; }
    else if (z.tipo === 'imagen') c = img(p, z.archivo, z.alt);
    else if (z.tipo === 'galeria') c = `<div class="galeria" tabindex="0" role="group" aria-label="${t(z.alt || 'Galería')}">${z.archivos.map((a) => img(p, a.archivo, a.alt)).join('')}</div>`;
    else if (z.tipo === 'video') c = `<video controls playsinline preload="none" src="${t(D.media(p, z.archivo))}"${z.poster ? ` poster="${t(D.media(p, z.poster))}"` : ''} aria-label="${t(z.alt)}"></video>`;
    else if (z.tipo === 'audio') c = `<audio controls preload="none" src="${t(D.media(p, z.archivo))}" aria-label="${t(z.alt)}"></audio>`;
    else if (z.tipo === 'texto') c = `<blockquote>${parrafos(z.contenido)}</blockquote>`;
    else if (z.tipo === 'enlace') c = `<a class="boton" href="${seguro(z.url)}" target="_blank" rel="noopener">${t(z.contenido || 'Ver pieza')}</a>`;
    return `<figure class="pieza ${t(z.tipo)}"${medida(z.proporcion)}>${c}${pie ? `<figcaption>${pie}</figcaption>` : ''}</figure>`;
  };
  const proyecto = (p) => {
    // Formato "afiche": solo la imagen, grande y suelta en el espacio
    if (p.formato === 'afiche') return `<article class="caso afiche">${volver(`#/area/${t(p.areaId)}`, 'Volver a los proyectos')}<h1 class="solo-lector" tabindex="-1">${t(p.titulo)}</h1><figure class="portada"${medida(p.portadaProporcion)}>${img(p, p.portada, p.portadaAlt).replace(' loading="lazy"', '')}</figure></article>`;
    const m = p.tema ?? {}, v = (n, x) => (hex(x) ? `--${n}:${x};` : ''), fam = m.fuente?.nombre ? `--fuente:'${m.fuente.nombre.replace(/[^\w ]/g, '')}';` : '';
    const marca = p.muestra ? 'Contenido de muestra' : m.provisional ? 'Contenido y estética provisionales' : p.estado === 'borrador' ? 'Borrador' : '';
    const bloque = (n, x, guia) => (x || previa ? `<section class="bloque"><h2>${n}</h2><div>${x ? parrafos(x) : `<p class="pendiente">Texto pendiente. ${t(guia)}</p>`}</div></section>` : '');
    // La portada es lo primero que se ve: concept board, logotipo o placa de título
    const portada = p.portada ? `<figure class="portada"${medida(p.portadaProporcion)}>${img(p, p.portada, p.portadaAlt).replace(' loading="lazy"', '')}</figure>` : previa ? '<figure class="portada hueco" style="--prop:16/9"><b>Concept board o logotipo</b>Falta el material</figure>' : '';
    const marcaria = !!p.conceptoTexto, arriba = p.portadaEncabezado && p.portada; // marcaria: ficha de marca, con su nombre de título y el concepto después del logotipo
    const texto = marcaria ? `<section class="bloque concepto"><h2>${t(p.concepto || 'Concepto')}</h2><div>${parrafos(p.conceptoTexto)}</div></section>` : bloque('Idea', p.idea, 'Cómo se tradujo el concepto en una propuesta.');
    const objetivo = p.objetivo || !marcaria ? bloque('Objetivo', p.objetivo, 'Contexto del trabajo y lo que se buscaba resolver.') : '';
    const creditos = [['Tipo de proyecto', p.tipoProyecto], ['Mi aporte', p.aporte], ['Equipo y créditos', p.creditos]].filter(([, x]) => x);
    // Las piezas de tamaño "media" van de a pares, con la misma altura
    const filas = []; (p.piezas ?? []).forEach((z) => { const h = pieza(p, z), u = filas.at(-1); if (!h) return; if (z.tamano !== 'media') filas.push([h]); else if (u?.par && u.length < 2) u.push(h); else filas.push(Object.assign([h], { par: true })); });
    const piezas = filas.map((f) => (f.par ? `<div class="par${f.length < 2 ? ' sola' : ''}">${f.join('')}</div>` : f[0])).join('');
    return `<article class="caso" style="${v('f', m.fondo)}${v('t', m.texto)}${v('a', m.acento)}${v('ti', m.titulo)}${fam}${m.fuente?.mayusculas ? '--caja:uppercase;' : ''}"><div class="regreso">${volver(`#/area/${t(p.areaId)}`, 'Volver a los proyectos')}</div>
      ${marca && previa ? `<span class="chip">${marca}</span>` : ''}<h1 tabindex="-1"${arriba ? ' class="solo-lector"' : ''}>${conOrigen(p.titulo)}</h1>${arriba ? portada + (partes(p.titulo)[1] ? `<p class="origen" aria-hidden="true">${t(partes(p.titulo)[1])}</p>` : '') : ''}${p.bajada ? `<p class="bajada">${t(p.bajada)}</p>` : ''}
      ${objetivo}${p.portadaTamano === 'media' && !arriba ? `<div class="lado">${portada}${texto}</div>` : `${arriba ? '' : portada}${texto}`}
      ${creditos.length ? `<dl class="creditos">${creditos.map(([n, x]) => `<div><dt>${n}</dt><dd>${t(x)}</dd></div>`).join('')}</dl>` : ''}
      ${piezas || (previa && !p.portada) ? `<section class="piezas"><h2>${t(p.piezasTitulo || 'Piezas')}</h2><div class="grilla">${piezas || '<p class="pendiente">Todavía no hay piezas cargadas.</p>'}</div></section>` : ''}
      ${D.hayContacto ? `<p class="cierre"><a class="boton" href="#/contacto">${t(D.contacto?.titulo || D.menu.contacto)}${FLECHA}</a></p>` : ''}</article>`;
  };

  VB.vistas = { inicio, recorrido, proyectos, contacto, area: (r) => area(D.area(r.id)), proyecto: (r) => proyecto(D.proyecto(r.id)), frase, remate };
  document.getElementById('menu-recorrido').textContent = D.menu.recorrido; document.getElementById('menu-proyectos').textContent = D.menu.proyectos;
  const [pila, ...resto] = D.sitio.nombre.split(' '); document.querySelector('.marca').innerHTML = `${t(pila)} <span>${t(resto.join(' '))}</span>`; // en pantallas angostas queda solo el nombre de pila
  const mc = document.getElementById('menu-contacto'); mc.textContent = D.menu.contacto; mc.hidden = !D.hayContacto;
  document.documentElement.style.setProperty('--enfoque', `${VB.t.enfoqueDelTexto}ms`);

  // Fuentes propias de cada campaña
  D.proyectos.forEach((p) => { const f = p.tema?.fuente; if (f?.archivo && f.nombre) document.fonts.add(new FontFace(f.nombre.replace(/[^\w ]/g, ''), `url("${f.datos ?? encodeURI(D.media(p, f.archivo))}")`, { display: 'swap', weight: '100 900' })); });

  if (previa) {
    const n = D.errores.length, d = document.createElement('details'); d.className = `cinta${n ? ' con-errores' : ''}`;
    d.innerHTML = `<summary>Vista previa${n ? ` · ${n} error${n > 1 ? 'es' : ''}` : ''}</summary><div><p>Incluye borradores y contenido de muestra.</p><ul>${D.errores.map((e) => `<li class="error">${t(e)}</li>`).join('')}${D.avisos.map((e) => `<li>${t(e)}</li>`).join('')}</ul></div>`;
    document.body.append(d);
  }
})();
