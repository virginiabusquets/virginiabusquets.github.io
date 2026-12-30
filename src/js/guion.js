// Guion: cómo se mueve la cámara, la guía y el vidrio en cada pantalla y entre pantallas.
(() => {
  const { E, motor: M, datos: D, lerp, rampa, sujetar, curvas: K, rgb } = VB, T = VB.t, LILA = rgb(D.colores.luz), PI = Math.PI;
  const TONO = [.42, .30, .54];

  // ---------- Secuencias que se pueden cortar ----------
  // Al cambiar de vista se corta la anterior: ninguna espera ni animación vieja sigue viva.
  const vivas = new Set();
  class Secuencia {
    constructor() { this.viva = true; this.tareas = new Set(); vivas.add(this); }
    animar(dur, fn, curva = K.suave) {
      return new Promise((ok) => {
        if (!this.viva) return; if (VB.quieto()) dur = 0; if (dur <= 0) { fn(1, 1); M.sucio = true; ok(); return; }
        let u = 0; const tarea = (t, dt) => { u = Math.min(1, u + dt * 1000 / dur); fn(curva(u), u, dt); M.sucio = true; if (u >= 1) { this.tareas.delete(tarea); ok(); } }; this.tareas.add(tarea);
      });
    }
    esperar(ms) { return new Promise((ok) => { if (!this.viva) return; let r = ms; const tarea = (t, dt) => { if (this.pausa) return; r -= dt * 1000; if (r <= 0 || this.apuro) { this.apuro = false; this.tareas.delete(tarea); ok(); } }; this.tareas.add(tarea); }); }
    cortar() { this.viva = false; this.tareas.clear(); vivas.delete(this); }
  }
  M.alCuadro.push((t, dt) => { M.animando = 0; vivas.forEach((s) => { s.tareas.forEach((f) => { M.animando++; f(t, dt); }); if (!s.tareas.size && s.fin) vivas.delete(s); }); });
  const mezclar = (o, a) => { const de = {}; for (const k in a) de[k] = o[k]; return (e) => { for (const k in a) o[k] = lerp(de[k], a[k], e); }; };

  // ---------- Composición ----------
  const ancho = () => M.W >= 820 || M.W > M.H * 1.15;
  const barra = () => document.querySelector('.barra').offsetHeight;
  const CA = { x: 0, y: 0, z: 0, giro: 0, cabeceo: 0 };

  function armarEscalera() {
    const W = M.W, H = M.H, l = ancho(), C0 = { x: 0, y: 1.2, z: 200 }, n = 9;
    const a = l ? [W * .30, H * .865, 9.2] : [W * .30, H * .90, 9.2], b = l ? [W * .735, H * .400, 40] : [W * .86, H * .385, 40];
    const p0 = M.mundo(...a, C0), p1 = M.mundo(...b, C0), q = [0, 1, 2].map((i) => (p1[i] - p0[i]) / (n + .6));
    const an = (l ? .205 * W : .33 * W) * a[2] / M.f; E.pasoDim = [an, an * .055, an * .42];
    E.pasos = Array.from({ length: n }, (_, i) => ({ x: p0[0] + q[0] * i, y: p0[1] + q[1] * i, z: p0[2] + q[2] * i, g: 0 }));
    const luz = [p1[0] + q[0] * .35, p1[1] + q[1] * .8, p1[2] + q[2] * .6];
    return { C0, luz, q, R: (l ? Math.min(W * .058, H * .092) : Math.min(W * .118, H * .062)) * a[2] / M.f, dist: a[2] };
  }
  let esc = null, ayer = 0;

  const LANDA = [[.150, .555, 1, 9.4], [.385, .470, .84, 12.4], [.620, .520, .91, 11], [.850, .580, 1.03, 8.8]];
  function armarAreas() {
    const W = M.W, H = M.H, l = ancho(), b = barra(), n = D.areas.length;
    E.areas = D.areas.map((a, i) => {
      let x, y, r, d; const q = LANDA[i % 4];
      if (l) { const base = Math.min(W * .094, H * .158); x = W * (n === 4 ? q[0] : (i + .5) / n); y = b + (H - b) * (q[1] - .02); r = base * q[2]; d = q[3]; }
      else if (W < 300) { const alto = (H - b - 120) / n; r = Math.min(30, alto * .36); x = 24 + r; y = b + 120 + alto * (i + .4); d = q[3]; }
      else { const tope = b + Math.max(104, H * .155), filas = Math.ceil(n / 2), alto = (H - tope - 8) / filas; r = Math.min(W * .178, (alto - 92) / 2) * [1, .92, .95, 1.03][i % 4]; x = W * (i % 2 ? .735 : .265); y = tope + alto * (i >> 1) + r + 10 + [0, 14, 4, 12][i % 4]; d = q[3]; }
      return { ...(E.areas[i] ?? { esc: 1, act: 0, hund: 0, roto: 0, pin: [0, 0], alfa: 1 }), id: a.id, sem: 1.3 + i * 2.17, tinte: rgb(a.color), pos: M.mundo(x, y, d, CA), R: r * d / M.f, rpx: r, k: M.f / d };
    });
  }
  const DI = 11;
  let area = null;
  /** Lugar de cada lámina en la pantalla: [centro x, centro y, ancho, distancia]. Con una o dos ocupan casi todo; con más, se achican y se reparten en filas. "r" trae el ancho dividido el alto de cada una. */
  function repartir(r, l, sinNombre, pide = 0) {
    const n = r.length, W = M.W, H = M.H, b = barra(), h1 = document.querySelector('#vista .rotulo')?.getBoundingClientRect(), bajo = l && H <= 520, m = l ? Math.max(20, W * .036) : 20;
    const angostas = n > 3, nom = sinNombre ? 12 : Math.max(pide, bajo ? (angostas ? 52 : 34) : l ? (angostas ? Math.max(78, W * .054) : Math.max(64, W * .043)) : angostas ? 62 : W < 360 ? 70 : 48); // lugar para el nombre: dos renglones si las láminas son angostas
    const titulo = h1?.height ? h1.bottom : b + (l ? 130 : 110), tope = bajo ? Math.max(b + 60, titulo + 14) : titulo + (l ? 26 : 18), fin = H - (bajo ? 8 : l ? 26 : 16);
    if (l && !bajo && n === 1) { const y0 = b + 30, a = Math.min(W * .56, (fin - y0 - nom) * r[0]); return [[Math.min(W * .62, W - m - a / 2), (y0 + fin - nom) / 2, a, 10]]; }
    if (l && !bajo && n === 2) { // la primera adelante, abajo del título; la segunda más lejos, arriba a la derecha
      const a = Math.min(W * .40, (fin - tope - nom) * r[0]), c = Math.min(W * .36, (fin - b - 40 - nom) * r[1]), x = Math.max(m + a / 2, W * .285), xc = Math.min(W - m - c / 2, W * .765);
      return [[x, fin - nom - a / r[0] / 2, a, 8.6], [xc, Math.max(b + 44 + c / r[1] / 2, H * .43), c, 12]];
    }
    if (!l && n === 3 && r.every((x) => x < 1)) { // tres verticales en el celu: zigzag, una al medio entre las otras dos
      const techo = tope + 8, a = (i) => Math.min((W - m * 2 - 12) / 2, ((fin - techo - 14) / 2 - nom) * r[i]), alto = (i) => a(i) / r[i];
      return [[m + a(0) / 2, techo + alto(0) / 2, a(0), 9], [W - m - a(1) / 2, (techo + fin - nom) / 2, a(1), 11], [m + a(2) / 2, fin - nom - alto(2) / 2, a(2), 10]];
    }
    const cols = l ? (n <= 4 ? n : Math.ceil(n / 2)) : n <= 3 ? 1 : 2, filas = Math.ceil(n / cols), alto = (fin - tope) / filas, paso = (W - m * 2) / cols;
    return r.map((ri, i) => {
      const f = Math.floor(i / cols), k = i % cols, enFila = f === filas - 1 ? n - f * cols : cols, sube = cols > 1 ? (l ? .16 : .06) : 0, w = Math.min(cols === 1 ? W * (n === 1 ? .88 : .76) : paso * (l ? .84 : .90), (alto * (1 - sube) - nom) * ri), h = w / ri;
      const x = cols === 1 ? (n === 1 ? W / 2 : k + f & 1 ? W - m - Math.max(w, sinNombre ? 0 : 196) + w / 2 : m + w / 2) : W / 2 + (k - (enFila - 1) / 2) * paso, libre = alto - nom - h;
      return [x, tope + alto * f + h / 2 + libre * (cols > 1 ? (k & 1 ? .08 : .92) : .5), w, [9, 11.4, 10, 12][i % 4]];
    });
  }
  function armarArea(a, conservar) {
    const s = E.areas[a.indice], K0 = [s.pos[0], s.pos[1], s.pos[2] - 17], CI = { x: K0[0], y: K0[1], z: K0[2] + DI, giro: 0, cabeceo: 0 }, l = ancho(), razon = (p) => { const [x, y] = String(p.miniaturaProporcion ?? '4/3').split('/').map(Number); return x / y || 4 / 3; };
    if (!conservar) M.soltarMiniaturas();
    area = { a, CI, cy: M.H * .5 };
    // Si un nombre ocupa más renglones que lo previsto, las láminas le hacen lugar
    const razones = a.proyectos.map(razon), afiches = razones.length > 0 && a.proyectos.every((p) => p.formato === 'afiche'), nombres = afiches ? [] : [...document.querySelectorAll('#vista .interior .toque')];
    let sitios = repartir(razones, l, afiches), pide = 0;
    for (let i = 0; i < 3 && nombres.length === sitios.length; i++) {
      const alto = Math.max(...nombres.map((el, k) => { el.style.setProperty('--w', `${sitios[k][2] * .97}px`); return el.querySelector('.nombre').offsetHeight; })) + (M.H <= 520 && l ? 10 : l ? 26 : 16);
      if (alto <= pide) break; pide = alto; sitios = repartir(razones, l, afiches, pide);
    }
    E.minis = sitios.map(([x, y, w, d], i) => {
      const p = a.proyectos[i], v = conservar ? E.minis[i] : null, mitad = w * d / M.f / 2, lado = x / M.W * 2 - 1;
      return { esc: 1, act: 0, alfa: 1, abre: 0, vaiven: [0, 0], lienzo: {}, ...v, p, id: p.id, color: a.color, sem: 5 + i * 1.93, tinte: s.tinte, fondo: rgb(p.tema?.fondo ?? '#F3E6EC'), pos: M.mundo(x, y, d, CI), w: mitad, h: mitad / razon(p), giro: sujetar(-lado * .34, -.17, .17) || .12, tex: v?.tex ?? M.miniatura(p, a.color) };
    });
    moverLaminas(ayer, 0);
  }
  /** Flotan con un vaivén lento y miran apenas hacia el centro. La que está activa se queda quieta, de frente y un poco más cerca. */
  function moverLaminas(t, dt) {
    E.minis.forEach((m) => {
      if (m.abre) return; const q = VB.quieto() ? 0 : 1 - m.act, f = M.flota(m.sem, t), e = m.esc * (1 + .045 * m.act), s = m.sem;
      m.vaiven = [f[0] * 1.3 * q, f[1] * 1.3 * q];
      Object.assign(m.lienzo, { x: m.pos[0], y: m.pos[1], w: m.w * e, h: m.h * e, radio: Math.min(m.w, m.h) * .055 * e, zoom: 1, mez: 0, giro: [(m.giro + Math.sin(t * .52 + s) * .05 * q) * (1 - m.act), Math.sin(t * .43 + s * 2) * .045 * q, Math.sin(t * .37 + s * 3) * .014 * q] });
    });
  }

  // ---------- Links y textos pegados a la escena ----------
  function acomodarLinks() {
    const lugar = (o, x, y, d) => { const el = document.querySelector(`#vista [data-id="${o.id}"]`); if (el) { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.zIndex = Math.round(200 - d * 5); } return el; };
    const v = VB.vistaActual;
    if (v === 'proyectos') E.areas.forEach((o) => { const s = M.proyectar(o.pos); lugar(o, s.x, s.y, s.d)?.style.setProperty('--r', `${(o.R * s.k).toFixed(1)}px`); });
    if (v === 'area') E.minis.forEach((o) => {
      const s = M.proyectar(o.pos), el = lugar(o, s.x + o.vaiven[0], s.y + o.vaiven[1], s.d); if (!el) return;
      // El nombre cuelga de la esquina de abajo, también cuando la lámina se inclina
      const [g, c, z] = o.lienzo.giro, esquina = (x, y) => { const X = x * Math.cos(z) - y * Math.sin(z), Y = x * Math.sin(z) + y * Math.cos(z), Z = Y * Math.sin(c); return M.proyectar([o.pos[0] + X * Math.cos(g) + Z * Math.sin(g), o.pos[1] + Y * Math.cos(c), o.pos[2] + Z * Math.cos(g) - X * Math.sin(g)]); };
      const i = esquina(-o.lienzo.w, -o.lienzo.h), d = esquina(o.lienzo.w, -o.lienzo.h); el.style.setProperty('--nx', `${(i.x - s.x).toFixed(1)}px`); el.style.setProperty('--ny', `${(Math.max(i.y, lerp(i.y, d.y, .6)) - s.y).toFixed(1)}px`);
      el.style.setProperty('--w', `${(o.w * 2 * s.k).toFixed(1)}px`); el.style.setProperty('--h', `${(o.h * 2 * s.k).toFixed(1)}px`);
    });
  }
  M.antesDeDibujar = (t, dt) => {
    [...E.areas, ...E.minis].forEach((o) => { const a = o.id === E.activo ? 1 : 0; o.act = VB.quieto() ? a : o.act + (a - o.act) * Math.min(1, dt * 9); });
    moverLaminas(t, dt);
    E.gotas = E.gotas.filter((g) => { g.v -= dt; g.vy += 620 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.alfa = rampa(0, .35, g.v); return g.v > 0; }); if (E.gotas.length) M.sucio = true;
    E.pasos.forEach((p) => { p.g *= Math.exp(-dt * 3.4); });
    const G = E.guia;
    if (['inicio', 'contacto'].includes(VB.vistaActual) && !subiendo && esc) { reposo(t); }
    if (VB.vistaActual === 'recorrido' && guiaTunel) acompanar(t, dt);
    if (!M.reposo) acomodarLinks(); ayer = t;
  };

  // ---------- 1. Inicio ----------
  // En Contacto la guía está parada sobre el globo, que es texto fijo en la pantalla: su lugar en la escena se calcula para la cámara actual.
  const apoyoInicial = () => (apoyo0.px ? M.mundo(apoyo0.px, apoyo0.py, esc.dist, M.camara) : apoyo0);
  let subiendo = false, apoyo0 = null, jalea = 0, caida = 0, voz = 0;
  function puntoInicial() { // en el inicio, sobre el primer escalón; en Contacto, sobre el globo con los datos
    const c = document.querySelector('.globo')?.getBoundingClientRect();
    if (VB.vistaActual === 'contacto' && c?.width) return { px: c.left + Math.min(74, c.width * .22), py: c.top + 1 };
    const p = E.pasos[0]; return [p.x, p.y + E.pasoDim[1] / 2, p.z];
  }
  const BASE = .74; // de la panza al centro, en radios
  function pararse(p, sy, extra = {}) { const G = E.guia, s = M.proyectar(p), r = esc.R * s.k; Object.assign(G, { x: s.x, y: s.y - r * sy * BASE, r, sy, apoyo: 1, giro: 0, curva: 0, ...extra }); E.sombra = [p[0], p[1], p[2], esc.R]; }
  function reposo(t) {
    const q = VB.quieto(), hablando = q ? 0 : rampa(0, .25, voz - t), sy = q ? .86 : .86 + .035 * Math.sin(t * 2.1) + jalea + hablando * .055 * Math.sin(t * 17); const m = M.puntero;
    if (VB.vistaActual === 'inicio') { // el globo de diálogo sale de la cabeza del personaje y lo sigue
      const s = M.proyectar(apoyo0), g = document.querySelector('.inicio'); if (g) { g.style.setProperty('--bx', `${s.x.toFixed(1)}px`); g.style.setProperty('--by', `${(s.y - esc.R * s.k * 1.62).toFixed(1)}px`); }
    }
    pararse(apoyoInicial(), sy, { mx: q ? .3 : sujetar(m.sx * .7 + .25, -.8, .8), my: q ? .1 : sujetar(-m.sy * .5 + hablando * .3, -.5, .5), curva: q ? 0 : .10 * Math.sin(t * 1.3), ve: E.guia.ve, apoyo: caida > 1 ? 0 : 1 }); E.guia.y -= caida;
  }
  function ponerInicio() {
    M.salto = true; esc = armarEscalera(); Object.assign(E.cam, { giro: 0, cabeceo: 0, ...esc.C0 }); subiendo = false;
    Object.assign(E, { tun: 0, avVel: 0, sal: 0, escalera: 1, areasA: 0, minisA: 0, panel: 0, luzMundo: esc.luz, tono: TONO, paralaje: .20, foco: null, gotas: [] }); E.luz.i = .92; E.onda.a = 0; E.guia.brilla = .6; E.guia.ve = 1;
    M.enfocarCamara(); apoyo0 = puntoInicial();
  }

  // ---------- Contacto ----------
  function ponerContacto() { // la guía te espera parada sobre el globo con los datos
    M.salto = true; esc = armarEscalera(); esc.R *= .66; Object.assign(E.cam, { giro: 0, cabeceo: 0, ...esc.C0 }); caida = jalea = 0;
    Object.assign(E, { tun: 0, avVel: 0, sal: 0, escalera: 0, areasA: 0, minisA: 0, panel: 0, luzMundo: null, tono: TONO, paralaje: .20, foco: null, gotas: [], sombra: null }); Object.assign(E.guia, { brilla: .6, ve: 1 });
    Object.assign(E.luz, { x: M.W * .5, y: M.H * .5, r: luzR() * 1.2, i: .34 }); M.enfocarCamara(); apoyo0 = puntoInicial();
  }
  /** Habla: se mueve como si dijera el texto y da un saltito al empezar. */
  const decir = (s, ms) => { voz = ayer + ms / 1000; return s.animar(520, (e, u) => { jalea = Math.sin(u * PI * 3) * .16 * (1 - u); }, K.lineal); };
  const caer = (s) => s.animar(820, (e, u) => { const c = .36; caida = u < c ? (1 - (u / c) ** 2) * M.H * .5 : 0; jalea = u < c ? .22 * u / c : -.40 * Math.exp(-(u - c) * 7) * Math.cos((u - c) * 21) * (1 - u); }, K.lineal);

  /** La bolita sube escalón por escalón. Cada salto: se comprime, despega estirada, se redondea arriba y aterriza. */
  async function subir(s) {
    subiendo = true; const h = E.pasoDim[1] / 2, G = E.guia, puntos = E.pasos.map((p) => [p.x, p.y + h, p.z]); const n = puntos.length - 1, camDe = { ...E.cam }, L = esc.luz, par = E.paralaje;
    let total = 0; const dur = (i) => T.salto * (i === 0 ? 1.45 : 1.08 - .20 * i / n), entero = Array.from({ length: n }, (_, i) => dur(i)).reduce((a, b) => a + b, 0);
    const seguir = () => { E.paralaje = par * (1 - total / entero); const e = K.seno(total / entero) * .46; E.cam.x = lerp(camDe.x, L[0], e * .92); E.cam.y = lerp(camDe.y, L[1] + .5, e * .86); E.cam.z = lerp(camDe.z, L[2] + 7, e); E.cam.giro = Math.sin(e * PI) * -.02; E.luz.i = .92 + .28 * total / entero; };
    for (let i = 0; i < n; i++) {
      const a = puntos[i], b = puntos[i + 1], alto = (i === 0 ? .9 : .62) * Math.max(b[1] - a[1], esc.R * 2.2) + esc.R * .7, c = i === 0 ? .36 : .30;
      let u0 = 0, toco = false;
      await s.animar(dur(i), (e, u) => {
        total += (u - u0) * dur(i); u0 = u; seguir(); M.enfocarCamara();
        if (u < c) { const x = u / c, sy = x < .42 ? lerp(i ? 1.22 : .86, .50, K.frena(x / .42)) : lerp(.50, 1.34, ((x - .42) / .58) ** 2.2); pararse(a, sy, { mx: .45, my: .35, curva: -.25 * Math.sin(x * PI) }); }
        else {
          const x = (u - c) / (1 - c), y = 4 * x * (1 - x), p = [lerp(a[0], b[0], x), lerp(a[1], b[1], x) + alto * y, lerp(a[2], b[2], x)], v = 1 - 2 * x;
          const q = M.proyectar(p), q2 = M.proyectar([lerp(a[0], b[0], x + .04), lerp(a[1], b[1], x + .04) + alto * 4 * (x + .04) * (.96 - x), lerp(a[2], b[2], x + .04)]);
          const r = esc.R * q.k, sy = 1.0 + .34 * Math.abs(v) ** 1.3 - .05 * y, an = Math.atan2(q2.x - q.x, q.y - q2.y); // inclinación en el sentido del arco
          const gi = an > PI / 2 ? an - PI : an < -PI / 2 ? an + PI : an, fuerza = Math.min(1, Math.abs(v) * 1.8) * rampa(0, .12, x) * (1 - rampa(.86, 1, x));
          Object.assign(G, { x: q.x, y: q.y - r * lerp(BASE * sy, .92, y), r, sy, apoyo: Math.max(0, 1 - Math.min(x, 1 - x) * 14), giro: -gi * .85 * fuerza, curva: .35 * v * fuerza, mx: .45, my: .30 * v + .1 });
          E.sombra = [p[0], p[1], p[2], esc.R];
          if (x > .97 && !toco) { toco = true; E.pasos[i + 1].g = 1; }
        }
      }, K.lineal);
    }
    // Último impulso: se mete en la luz y la cámara la sigue
    const a = puntos[n], de = { ...E.cam }, i0 = E.luz.i;
    await s.animar(T.entrarALaLuz, (e, u) => {
      const x = Math.min(1, u / .52); E.cam.x = lerp(de.x, L[0], K.seno(Math.min(1, u * 1.25))); E.cam.y = lerp(de.y, L[1], K.seno(Math.min(1, u * 1.25))); E.cam.z = lerp(de.z, L[2] + .18, u < 1 ? u ** 2.3 : 1); M.enfocarCamara();
      const c = .2; if (x < c) { const k = x / c; pararse(a, k < .45 ? lerp(1.22, .5, k / .45) : lerp(.5, 1.36, ((k - .45) / .55) ** 2)); }
      else { const k = (x - c) / (1 - c), p = [0, 1, 2].map((j) => lerp(a[j], L[j], k)); p[1] += Math.sin(k * PI) * esc.R * 2.4; const q = M.proyectar(p), r = esc.R * q.k * (1 - .75 * k); Object.assign(G, { x: q.x, y: q.y - r * .9, r, sy: 1.2 - .2 * k, apoyo: 0, giro: -.5 * (1 - k), curva: 0, ve: 1 - rampa(.72, 1, k) }); }
      E.luz.i = lerp(i0, 1.5, u); E.escalera = 1 - rampa(.45, .85, u);
    });
  }

  // ---------- 2. Túnel ----------
  let guiaTunel = null;
  function ponerTunel() { Object.assign(E, { tun: 1, avVel: 3.1, sal: 0, escalera: 0, areasA: 0, minisA: 0, panel: 0, luzMundo: null, tono: TONO, foco: null, gotas: [], sombra: null }); E.luz.i = .3; M.salto = true; Object.assign(E.cam, { ...CA, z: 60 }); }
  /** Lugar del personaje en el túnel: centrado, debajo del texto. Con movimiento reducido el relato es una lista y va a un costado. */
  function lugarEnElTunel() {
    const l = ancho(), r = l ? Math.min(54, M.H * .066) : Math.min(38, M.H * .052);
    if (VB.quieto()) { const c = l ? 44 : 30; return { r: c, x: l ? Math.max(28 + c, M.W * .075) : 20 + c, y: M.H - (l ? 74 : 92) }; }
    return { r, x: M.W / 2, y: M.H * (l && M.H <= 520 ? .76 : l ? .69 : .66) };
  }
  function acompanar(t, dt) { // viaja con el texto, con un vaivén de peso y un retraso elástico
    const G = E.guia, g = guiaTunel, q = VB.quieto(), { r, x: bx, y: by } = lugarEnElTunel();
    g.e = Math.min(1, g.e + dt * 1.15); const e = K.frena(g.e); document.documentElement.style.setProperty('--guia-y', `${(by - r).toFixed(1)}px`);
    const ox = q ? 0 : Math.sin(t * .9) * 6 + Math.sin(t * 1.7) * 2 - M.puntero.sx * 6, oy = q ? 0 : Math.sin(t * 1.8) * 5;
    const x = lerp(M.W * .5, bx, e) + ox, y = lerp(M.H + r * 3, by, e) + oy - Math.sin(e * PI) * M.H * .10;
    const vx = dt ? (x - G.x) / dt : 0; g.incl = lerp(g.incl, sujetar(vx * .0016, -.35, .35), .12);
    const habla = g.habla ? Math.abs(Math.sin(t * 9)) * .07 * rampa(0, .1, g.hablando = Math.max(0, (g.hablando ?? 1.2) - dt)) : 0;
    if (g.salta === undefined) Object.assign(G, { x, y, r: r * lerp(1.7, 1, e), sy: q ? .95 : .97 + .05 * Math.sin(t * 1.8 + 1.2) + habla, giro: -g.incl, apoyo: 0, curva: .12 * Math.sin(t * 1.1), mx: q ? .3 : .35 + .12 * Math.sin(t * .6), my: .28, ve: 1, brilla: .8 });
  }
  async function entrarAlTunel(s, desdeLuz) {
    ponerTunel(); guiaTunel = { e: 0, incl: 0 }; E.guia.x = M.W / 2; E.guia.y = M.H * 1.2; E.sal = desdeLuz ? 1.25 : .8; E.avVel = desdeLuz ? 7 : 5;
    const de = E.sal; s.animar(1500, (e) => { E.avVel = lerp(desdeLuz ? 7 : 5, 3.1, e); }, K.frena); await s.animar(850, (e) => { E.sal = lerp(de, 0, e); }, K.frena);
  }
  /** El túnel frena, la luz del fondo crece y en esa misma luz aparecen las burbujas. */
  async function salirDelTunel(s, apurado) {
    const G = E.guia, d = T.salidaDelTunel * (apurado ? .62 : 1), v0 = E.avVel, x0 = G.x, y0 = G.y, r0 = G.r; if (guiaTunel) guiaTunel.salta = true;
    await s.animar(d * .55, (e, u) => {
      E.avVel = lerp(v0, 1.0, e); E.sal = rampa(0, 1, u) * .86;
      const k = K.seno(u); G.x = lerp(x0, M.W / 2, k); G.y = lerp(y0, M.H / 2, k) - Math.sin(k * PI) * M.H * .16; G.r = lerp(r0, 3, k ** .8); G.sy = 1 + .3 * Math.sin(k * PI); G.giro = -.7 * Math.sin(k * PI) ; G.ve = 1 - rampa(.82, 1, k);
    }, K.lineal);
    guiaTunel = null; G.ve = 0; ponerAreas(); E.tun = 1; E.sal = .86; E.areasA = 0; E.cam.z = 34; M.salto = true; const L0 = M.H * .30;
    await s.animar(d * .75, (e, u) => { E.tun = 1 - rampa(.02, .55, u); E.avVel = 1; E.areasA = rampa(.04, .30, u); if (u > .36) s.mostrar?.(); E.cam.z = lerp(34, 0, K.frena(u)); luzAreas(lerp(.80, .30, rampa(.1, 1, u)), lerp(L0, luzR(), K.seno(u))); }, K.lineal);
    E.avVel = 0; E.sal = 0;
  }

  // ---------- 3. Áreas ----------
  const luzR = () => Math.min(M.W, M.H) * .075;
  const luzAreas = (i, r = luzR()) => Object.assign(E.luz, { x: M.W * .56, y: M.H * .60, r, i });
  function ponerAreas() {
    armarAreas(); Object.assign(E, { tun: 0, avVel: 0, sal: 0, escalera: 0, areasA: 1, minisA: 0, panel: 0, luzMundo: null, tono: TONO, paralaje: .16, foco: null, sombra: null }); E.guia.ve = 0; area = null;
    E.areas.forEach((a) => Object.assign(a, { hund: 0, roto: 0, esc: 1, alfa: 1 })); luzAreas(.30); Object.assign(E.cam, CA); M.salto = true;
  }

  // ---------- 4. Interior de un área ----------
  function ponerArea(a, conservar) {
    if (!E.areas.length || !conservar) armarAreas(); armarArea(a, conservar);
    Object.assign(E, { tun: 0, avVel: 0, sal: 0, escalera: 0, areasA: 0, minisA: 1, panel: 0, luzMundo: null, tono: rgb(a.color), paralaje: .20, foco: null, sombra: null }); E.guia.ve = 0; Object.assign(E.cam, area.CI); luzArea(1); M.salto = true;
    E.minis.forEach((m) => Object.assign(m, { abre: 0, alfa: 1, esc: 1 })); moverLaminas(ayer, 0);
  }
  const luzArea = (e) => Object.assign(E.luz, { x: lerp(M.W * .56, M.W * .5, e), y: lerp(M.H * .60, area.cy, e), r: luzR() * (1 + .3 * e), i: lerp(.30, .22, e) });

  /** El toque hunde la superficie, la burbuja pierde tensión y se abre desde ese punto mientras la cámara entra. */
  async function pinchar(s, a, pin) {
    const b = E.areas[a.indice], p = M.proyectar(b.pos), r = b.R * p.k; b.pin = pin; const X = p.x + pin[0] * r, Y = p.y - pin[1] * r, d = T.pinchazo;
    armarArea(a); E.minisA = 0;
    await s.animar(d * .55, (e) => { b.hund = e; b.esc = 1 - .02 * e; }, K.frena);
    const n = 11; E.gotas = VB.quieto() ? [] : Array.from({ length: n }, (_, i) => { const an = Math.atan2(-pin[1], pin[0]) + (i / n - .5) * 5.4 + Math.sin(i * 7) * .2, v = 150 + 210 * Math.abs(Math.sin(i * 3.7 + 1)); return { x: X + Math.cos(an) * r * .16, y: Y + Math.sin(an) * r * .16, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 130, r: r * (.022 + .052 * Math.abs(Math.sin(i * 5.3))), v: .55 + .35 * Math.abs(Math.sin(i * 2.9)), alfa: 1, sem: i * 1.7, tinte: b.tinte, act: .5 }; });
    s.animar(d * 1.25, (e) => { b.roto = e; b.hund = 1 - .6 * e; }, K.lineal);
    s.animar(d * 2.7, (e, u) => { Object.assign(E.onda, { x: X, y: Y, r: r * .1 + e * Math.max(r * 3.2, M.W * .30), a: (1 - u) ** 1.6 }); }, K.frena);
    const de = { ...E.cam }, t0 = [...E.tono], t1 = rgb(a.color), C = area.CI; E.minis.forEach((m) => { m.esc = .55; });
    s.animar(T.entrarAlArea * 1.25, (e, u) => { E.minis.forEach((m, i) => { m.esc = lerp(.55, 1, K.frena(sujetar((u - .2 - i * .09) / .66, 0, 1))); }); }, K.lineal);
    await s.animar(T.entrarAlArea, (e, u) => {
      // Primero encara la burbuja, después la atraviesa
      const k = K.seno(Math.min(1, u * 1.7)); E.cam.x = lerp(de.x, C.x, k); E.cam.y = lerp(de.y, C.y, k); E.cam.z = lerp(de.z, C.z, K.suave(u));
      if (u > .62) s.mostrar?.(); E.areasA = 1 - rampa(.35, .75, u); E.minisA = rampa(.28, .7, u); E.tono = t0.map((v, i) => lerp(v, t1[i], u)); luzArea(u);
    }, K.lineal);
    E.areasA = 0; E.onda.a = 0; b.roto = 1;
  }
  async function salirDelArea(s) {
    const i = area.a.indice, b = E.areas[i], de = { ...E.cam }, t0 = [...E.tono]; Object.assign(b, { roto: 0, hund: 0, esc: .01 }); const alfaDe = E.minisA;
    s.animar(T.volver * 1.5, (e, u) => { b.esc = Math.max(.01, K.elastica(sujetar((u - .38) / .62, 0, 1))); }, K.lineal);
    await s.animar(T.volver, (e, u) => { if (u > .55) s.mostrar?.(); E.cam.z = lerp(de.z, 0, K.suave(u)); const k = K.seno(sujetar((u - .3) / .7, 0, 1)); E.cam.x = lerp(de.x, 0, k); E.cam.y = lerp(de.y, 0, k); E.minisA = alfaDe * (1 - rampa(.05, .5, u)); E.areasA = rampa(.25, .7, u); E.tono = t0.map((v, j) => lerp(v, TONO[j], u)); luzArea(1 - u); }, K.lineal);
    ponerAreas();
  }

  // ---------- 5. Ficha ----------
  // La cámara vuela hasta la lámina y sigue de largo: la imagen se funde en el color del trabajo y termina ocupando justo el lugar de la ficha.
  /** Mueve la cámara para que la lámina quede en ese punto de la pantalla (sx, sy) y a esa distancia (d). */
  const encuadrar = (m, sx, sy, d) => { E.cam.x = m.pos[0] - (sx - M.W / 2) * d / M.f; E.cam.y = m.pos[1] + (sy - M.H / 2) * d / M.f; E.cam.z = m.pos[2] + d; };
  const cajaFicha = () => { const afiche = document.querySelector('#vista .afiche .portada'), c = (afiche ?? document.querySelector('#vista .caso'))?.getBoundingClientRect(); if (!c) return null; if (afiche) return { x: c.left + c.width / 2, y: c.top + c.height / 2, w: c.width, h: c.height, r: 10, afiche: true }; const y0 = Math.max(c.top, -30), y1 = Math.min(c.bottom, M.H + 30); return y1 - y0 > 60 ? { x: c.left + c.width / 2, y: (y0 + y1) / 2, w: c.width, h: y1 - y0 } : null; };
  /** u = 0: la lámina flotando. u = 1: la lámina es la ficha. */
  function vuelo(m, c, ini, u) {
    const df = M.f * m.w * 2 / c.w, k = K.suave(u), d = ini.d * (df / ini.d) ** k, forma = rampa(.30, 1, k), alto = c.h * df / M.f / 2;
    encuadrar(m, lerp(ini.x, c.x, k), lerp(ini.y, c.y, k), d); E.paralaje = lerp(.20, 0, Math.min(1, u * 2)); E.panel = c.afiche ? 0 : rampa(.55, .95, k);
    Object.assign(m.lienzo, { x: m.pos[0], y: m.pos[1], w: lerp(ini.w, m.w, k), h: lerp(ini.h, alto, forma), radio: lerp(ini.radio, (c.r ?? 18) * df / M.f, k), zoom: c.afiche ? 1 : 1 + .30 * k, mez: c.afiche ? 0 : rampa(.74, .995, k), giro: ini.giro.map((g) => g * (1 - Math.min(1, k * 1.6))) });
    m.vaiven = ini.vaiven.map((v) => v * (1 - k)); m.abre = 1; m.alfa = 1;
    E.minis.forEach((q) => { if (q !== m) q.alfa = 1 - rampa(.12, .55, k); });
  }
  const partida = (m) => { const s = M.proyectar(m.pos), l = m.lienzo; return { x: s.x, y: s.y, d: s.d, w: l.w, h: l.h, radio: l.radio, giro: l.giro, vaiven: m.vaiven }; };
  async function acercar(s, p) {
    const m = E.minis.find((q) => q.p === p), c = cajaFicha(); if (!m || !c) return ponerFicha(p); E.foco = m; const ini = partida(m); document.body.classList.add('adentro');
    await s.animar(T.abrirProyecto, (e, u) => { vuelo(m, c, ini, u); if (u > .9) s.mostrar?.(); }, K.lineal);
    await Promise.all([s.esperar(c.afiche ? 420 : 60), c.afiche && document.querySelector('#vista .afiche img')?.decode().catch(() => {})]); if (s.viva) m.alfa = 0; // desde acá la ficha es la página, no la escena
  }
  function ponerFicha(p) { const a = D.area(p.areaId); if (area?.a !== a) ponerArea(a); const m = E.minis.find((q) => q.p === p); E.foco = m; Object.assign(E.cam, area.CI); E.minis.forEach((q) => { q.alfa = 0; }); E.minisA = 1; E.areasA = 0; E.panel = 0; }
  async function alejar(s, caja) { // el mismo vuelo, al revés
    const m = E.foco, c = caja ?? { x: M.W / 2, y: M.H / 2, w: M.W, h: M.H }; if (!m) return ponerArea(area.a); const id = m.id; armarArea(area.a, true); const n = E.minis.find((q) => q.id === id); E.foco = n; n.abre = 0; n.act = 0;
    Object.assign(E.cam, area.CI); E.paralaje = 0; M.enfocarCamara(); moverLaminas(ayer, 0); const ini = partida(n); vuelo(n, c, ini, 1); M.enfocarCamara();
    await s.animar(T.abrirProyecto * .9, (e, u) => { vuelo(n, c, ini, 1 - u); if (u > .72) s.mostrar?.(); }, K.lineal);
    n.abre = 0; E.foco = null; E.panel = 0; E.paralaje = .20; E.minis.forEach((q) => { q.alfa = 1; });
  }

  function reencuadrar(r) { // al cambiar el tamaño de la ventana
    if (r.vista === 'inicio' && !subiendo) ponerInicio(); else if (r.vista === 'contacto') ponerContacto(); else if (r.vista === 'proyectos') { armarAreas(); Object.assign(E.cam, CA); luzAreas(.30); }
    else if (r.vista === 'area') { armarAreas(); armarArea(D.area(r.id), true); Object.assign(E.cam, area.CI); luzArea(1); } else if (r.vista === 'proyecto') { armarAreas(); const p = D.proyecto(r.id); armarArea(D.area(p.areaId), true); ponerFicha(p); }
    M.salto = true; M.sucio = true;
  }
  VB.guion = { Secuencia, cortarTodo: () => { [...vivas].forEach((s) => s.cortar()); subiendo = false; guiaTunel = null; E.gotas = []; E.onda.a = 0; caida = jalea = voz = 0; }, ponerInicio, ponerContacto, caer, decir, subir, entrarAlTunel, salirDelTunel, ponerTunel, ponerAreas, pinchar, ponerArea, salirDelArea, acercar, ponerFicha, alejar, cajaFicha, reencuadrar, acomodarLinks,
    hablar: () => { if (guiaTunel) guiaTunel.habla = true; }, acompanarQuieto: () => { guiaTunel = { e: 1, incl: 0 }; }, areaActual: () => area?.a };
})();
