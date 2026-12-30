// Ordena el contenido y define utilidades de uso general.
(() => {
  const P = window.PORTFOLIO;
  const areas = P.areas.map((a, i) => ({ ...a, indice: i, proyectos: P.proyectos.filter((p) => p.areaId === a.id).sort((x, y) => (x.orden ?? 999) - (y.orden ?? 999)) }));
  const proyectos = areas.flatMap((a) => a.proyectos);
  VB.datos = { ...P, areas, area: (id) => areas.find((a) => a.id === id), proyecto: (id) => proyectos.find((p) => p.id === id), media: (p, f) => `media/proyectos/${p.id}/${f}` };
  // Sin ningún dato cargado, el sitio publicado no muestra la sección
  const c = P.contacto ?? {}; VB.datos.hayContacto = !!(P.previa || c.correo || c.linkedin || c.cv);
  VB.t = P.tiempos;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  VB.quieto = () => mq.matches;
  VB.rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  VB.lerp = (a, b, t) => a + (b - a) * t;
  VB.sujetar = (x, a, b) => Math.min(b, Math.max(a, x));
  VB.rampa = (a, b, x) => { const t = VB.sujetar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  VB.curvas = {
    suave: (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), frena: (t) => 1 - (1 - t) ** 3, acelera: (t) => t * t * t, seno: (t) => .5 - .5 * Math.cos(Math.PI * t), lineal: (t) => t,
    elastica: (t) => (t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(9.5 * t)),
  };
  for (const [k, v] of Object.entries({ fondo: '--fondo', profundo: '--profundo', luz: '--luz', texto: '--texto' })) document.documentElement.style.setProperty(v, P.colores[k]);
})();
