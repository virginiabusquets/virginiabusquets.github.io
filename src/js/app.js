// Rutas, historial, foco y orden de las transiciones.
(() => {
  const D = VB.datos, G = VB.guion, M = VB.motor, E = VB.E, T = VB.t, vista = document.getElementById('vista'), visor = document.getElementById('visor'), velo = document.getElementById('velo'), cuerpo = document.body.classList;
  const hash = (r) => (r.vista === 'inicio' ? '#/' : r.id ? `#/${r.vista}/${r.id}` : `#/${r.vista}`);
  const leerRuta = () => {
    let a, b; try { [a, b] = decodeURIComponent(location.hash).replace(/^#\/?/, '').split('/'); } catch { return null; }
    if (!a) return { vista: 'inicio' };
    if (a === 'recorrido' || a === 'proyectos' || (a === 'contacto' && D.hayContacto)) return { vista: a };
    if (a === 'area' && D.area(b)) return { vista: a, id: b };
    if (a === 'proyecto' && D.proyecto(b)) return { vista: a, id: b };
    return null;
  };
  const padre = (r) => (r.vista === 'proyecto' ? { vista: 'area', id: D.proyecto(r.id).areaId } : r.vista === 'area' ? { vista: 'proyectos' } : null);
  const nombre = (r) => ({ inicio: '', recorrido: D.menu.recorrido, proyectos: D.menu.proyectos, contacto: D.menu.contacto, area: D.area(r.id)?.nombre, proyecto: D.proyecto(r.id)?.titulo })[r.vista];

  let actual = null, clave = 0, sec = null, entera = true, pin = null, desdeLuz = false, terminado = false;
  const scrolls = new Map();
  try { history.scrollRestoration = 'manual'; } catch { /* algunos visores lo bloquean */ }

  function fantasma() { // la pantalla que sale se desvanece mientras la cámara se mueve
    if (VB.quieto() || cuerpo.contains('viajando') || cuerpo.contains('subiendo') || !vista.firstChild) return;
    const f = vista.cloneNode(true); f.id = ''; f.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); f.className = 'fantasma'; f.inert = true; f.setAttribute('aria-hidden', 'true'); f.style.top = `${-scrollY}px`;
    document.body.append(f); setTimeout(() => f.remove(), 260);
  }
  const mostrar = () => cuerpo.remove('viajando');
  const velar = () => { velo.classList.remove('cubre'); void velo.offsetWidth; velo.classList.add('cubre'); };

  async function relatar(s) {
    const caja = vista.querySelector('.relato'), boton = document.getElementById('pausa');
    for (const f of D.tunel.frases) {
      caja.innerHTML = VB.vistas.frase(f); await s.esperar(T.enfoqueDelTexto + T.relatoBase + f.length * T.relatoPorLetra);
      caja.firstChild.className = caja.firstChild.className.replace('entra', 'sale'); await s.esperar(320);
    }
    caja.innerHTML = ''; boton.hidden = true; vista.querySelector('.lugar-remate').innerHTML = VB.vistas.remate(); G.hablar(); await s.esperar(T.remateDeLaGuia);
    terminado = true; location.replace('#/proyectos'); // reemplaza el túnel en el historial: Atrás no vuelve a disparar el relato
  }

  /** El personaje saluda, ese globo se va y dice el segundo, que trae el botón. La primera vez cae al escalón; al volver ya está parado y va directo a la invitación. */
  let saludo = false;
  async function saludar(s) {
    const caja = vista.querySelector('.inicio'), dice = (n) => { caja.dataset.dice = n; }; if (VB.quieto()) return;
    s.invitar = () => { if (caja.dataset.dice !== '2') { dice(2); G.decir(s, 1300); } };
    if (saludo) { s.invitar(); return; } saludo = true;
    G.caer(s); await s.esperar(430); if (caja.dataset.dice === '2') return;
    dice(1); G.decir(s, 1000); await s.esperar(T.saludo); if (caja.dataset.dice === '2') return;
    dice(0); await s.esperar(260); s.invitar();
  }

  /** Elige la transición entre dos pantallas. Si no hay una propia, o la anterior quedó a medias, corta con un velo suave. */
  async function transicion(antes, r, s, pinch, caja) {
    const de = antes?.vista, a = r.vista, P = r.id && D.proyecto(r.id), luz = desdeLuz; desdeLuz = false; s.mostrar = mostrar;
    if (a === 'recorrido') {
      if (VB.quieto()) { G.ponerTunel(); G.acompanarQuieto(); mostrar(); return; }
      if (de && !luz) velar(); mostrar(); await G.entrarAlTunel(s, luz); return;
    }
    if (de === 'recorrido' && a === 'proyectos' && !VB.quieto()) return G.salirDelTunel(s, !s.guiado);
    if (entera && !VB.quieto()) {
      if (de === 'proyectos' && a === 'area') return G.pinchar(s, D.area(r.id), pinch ?? [0, 0]);
      if (de === 'area' && a === 'proyectos') return G.salirDelArea(s);
      if (de === 'area' && a === 'proyecto' && P.areaId === antes.id) return G.acercar(s, P);
      if (de === 'proyecto' && a === 'area' && D.proyecto(antes.id).areaId === r.id) return G.alejar(s, caja);
    }
    if (de) velar();
    if (a === 'inicio') G.ponerInicio(); else if (a === 'contacto') { G.ponerContacto(); mostrar(); return G.caer(s); } else if (a === 'proyectos') G.ponerAreas(); else if (a === 'area') G.ponerArea(D.area(r.id)); else { G.ponerArea(D.area(P.areaId)); G.ponerFicha(P); }
  }

  async function abrir() {
    let r = leerRuta(), aviso = '';
    if (!r) { aviso = 'Ese trabajo no está disponible. Desde acá podés elegir otro.'; r = { vista: 'proyectos' }; try { history.replaceState(history.state, '', hash(r)); } catch { /* idem */ } }
    if (visor.open) visor.close();
    const antes = actual, guardado = history.state?.k, deVuelta = guardado !== undefined;
    if (!deVuelta) try { history.replaceState({ k: ++clave, desde: antes ? hash(antes) : null }, ''); } catch { /* idem */ } else clave = Math.max(clave, guardado);
    if (antes && hash(antes) === hash(r)) return;
    const k = history.state?.k ?? clave, guiado = terminado; terminado = false;
    const pinch = pin, caja = G.cajaFicha(); pin = null; actual = r;
    if (antes) fantasma();
    G.cortarTodo(); M.reposo = false; E.activo = null; cuerpo.remove('subiendo', 'adentro');
    const s = sec = new G.Secuencia(); s.guiado = guiado;
    cuerpo.add('ocupado'); cuerpo.toggle('viajando', !!antes);
    vista.innerHTML = VB.vistas[r.vista](r); VB.vistaActual = document.body.dataset.vista = r.vista;
    document.title = [nombre(r), D.sitio.tituloPestana].filter(Boolean).join(' · ');
    const seccion = { recorrido: '#/recorrido', proyectos: '#/proyectos', area: '#/proyectos', proyecto: '#/proyectos', contacto: '#/contacto' }[r.vista];
    document.querySelectorAll('.barra nav a').forEach((a) => (a.getAttribute('href') === seccion ? a.setAttribute('aria-current', hash(r) === seccion ? 'page' : 'true') : a.removeAttribute('aria-current')));
    if (aviso) vista.insertAdjacentHTML('beforeend', `<p class="aviso" role="status">${aviso}</p>`);
    scrollTo(0, deVuelta ? scrolls.get(k) ?? 0 : 0);

    const listo = transicion(antes, r, s, pinch, caja); entera = false;
    await listo; if (!s.viva) return; // otra navegación la reemplazó
    entera = true; mostrar(); cuerpo.remove('ocupado'); M.sucio = true; M.reposo = r.vista === 'proyecto' && D.proyecto(r.id).formato !== 'afiche';
    if (antes) { // al subir un nivel el foco vuelve a lo que abrió la pantalla; si no, va al título
      const sube = padre(antes) && hash(padre(antes)) === hash(r), origen = sube && vista.querySelector(`[data-id="${CSS.escape(antes.id)}"]`);
      (origen || vista.querySelector('h1'))?.focus({ preventScroll: true });
    }
    if (r.vista === 'recorrido' && !VB.quieto()) { await relatar(s); }
    if (r.vista === 'inicio') await saludar(s);
  }

  addEventListener('hashchange', abrir);
  addEventListener('scroll', () => { const k = history.state?.k; if (k !== undefined && actual && hash(actual) === (location.hash || '#/')) scrolls.set(k, scrollY); }, { passive: true });
  let medida = 0; addEventListener('resize', () => { cancelAnimationFrame(medida); medida = requestAnimationFrame(() => { M.medir(); if (entera && actual) G.reencuadrar(actual); M.pintar(); }); });

  async function entrar() {
    if (cuerpo.contains('subiendo') || actual.vista !== 'inicio' || !entera) return; // un segundo toque no dispara nada
    if (VB.quieto() || !M.gl) { location.hash = '#/recorrido'; return; }
    G.cortarTodo(); const s = sec = new G.Secuencia(); cuerpo.add('subiendo'); entera = false;
    await G.subir(s); if (s.viva) { desdeLuz = true; location.hash = '#/recorrido'; }
  }

  // Tocar cualquier parte del inicio, o llegar con el teclado, adelanta el saludo
  const adelantar = () => { if (actual?.vista === 'inicio') sec?.invitar?.(); };
  vista.addEventListener('focusin', (e) => e.target.id === 'entrar' && adelantar());
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('a, button')) adelantar();
    const b = e.target.closest?.('a, button'); if (!b) return;
    if (b.id === 'entrar') { entrar(); return; }
    if (b.id === 'pausa') { sec.pausa = !sec.pausa; b.textContent = sec.pausa ? 'Seguir' : 'Pausar'; return; }
    if (b.matches('.toque, .volver') && cuerpo.contains('ocupado')) { e.preventDefault(); return; }
    if (b.matches('.toque') && actual.vista === 'proyectos' && e.detail) { const q = M.proyectar(E.areas.find((a) => a.id === b.dataset.id).pos), a = E.areas.find((x) => x.id === b.dataset.id), r = a.R * q.k, x = (e.clientX - q.x) / r, y = -(e.clientY - q.y) / r, l = Math.hypot(x, y); pin = l > .82 ? [x / l * .82, y / l * .82] : [x, y]; return; }
    if (b.matches('.volver') && !e.metaKey && !e.ctrlKey && !e.shiftKey && history.state?.desde === b.getAttribute('href')) { e.preventDefault(); history.back(); return; }
    if (b.dataset.copiar) {
      const listo = () => { b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 1800); }, marcar = () => getSelection().selectAllChildren(document.getElementById('correo')); // si no deja copiar, lo deja seleccionado
      try { navigator.clipboard.writeText(b.dataset.copiar).then(listo, marcar); } catch { marcar(); } return;
    }
    if (b.dataset.ampliar) {
      visor.innerHTML = '<button type="button" class="boton" data-cerrar>Cerrar</button><div class="lienzo"><button type="button" class="zoom" aria-pressed="false" aria-label="Ver en tamaño real"><img></button></div>';
      const i = visor.querySelector('img'); i.src = b.dataset.ampliar; i.alt = b.dataset.alt; visor.showModal(); return;
    }
    if (b.matches('.zoom')) { b.setAttribute('aria-pressed', visor.classList.toggle('real')); return; }
    if ('cerrar' in b.dataset) visor.close();
  });
  visor.addEventListener('click', (e) => { if (e.target === visor || e.target.className === 'lienzo') visor.close(); });
  visor.addEventListener('close', () => { visor.classList.remove('real'); visor.innerHTML = ''; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !visor.open) vista.querySelector('.volver')?.click(); });

  // Acercar el puntero o llegar con el teclado enciende la burbuja, o endereza y acerca la lámina
  addEventListener('keydown', () => cuerpo.add('teclado'), true); addEventListener('pointerdown', () => cuerpo.remove('teclado'), true);
  const activar = (el) => { const id = el?.dataset.id ?? null; if (id === E.activo) return; vista.querySelector('.toque.activo')?.classList.remove('activo'); el?.classList.add('activo'); E.activo = id; M.sucio = true; };
  const cual = (e) => e.target.closest?.('.toque');
  vista.addEventListener('pointerover', (e) => cual(e) && activar(cual(e)));
  vista.addEventListener('pointerout', (e) => { const a = cual(e); if (a && !a.contains(e.relatedTarget)) activar(document.activeElement?.matches('.toque:focus-visible') ? document.activeElement : null); });
  vista.addEventListener('focusin', (e) => cual(e)?.matches(':focus-visible') && activar(cual(e)));
  vista.addEventListener('focusout', (e) => cual(e) && activar(null));

  M.medir(); abrir(); M.arrancar();
  document.fonts?.ready.then(() => { if (entera && actual) G.reencuadrar(actual); });
})();
