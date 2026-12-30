// Motor 3D. Dibuja lo que dice VB.E (el estado de la escena). No sabe nada de rutas ni de contenido.
(() => {
  const { lerp, sujetar, rampa, rgb } = VB, C = VB.datos.colores;
  const lienzo = document.getElementById('escena'), TAU = Math.PI * 2;

  // Estado de la escena: lo mueve guion.js, lo dibuja este archivo
  const E = VB.E = {
    cam: { x: 0, y: 0, z: 0, giro: 0, cabeceo: 0 }, polvo: { x: 0, y: 0, z: 0 }, vel: 0,
    luz: { x: 0, y: 0, r: 60, i: 1 }, luzMundo: null, tun: 0, av: 0, avVel: 0, sal: 0, tono: [.4, .3, .5],
    escalera: 0, pasos: [], pasoDim: [2, .14, 1], sombra: null,
    guia: { ve: 0, x: 0, y: 0, r: 40, sy: 1, giro: 0, apoyo: 1, curva: 0, mx: 0, my: 0, brilla: 0 },
    areas: [], areasA: 0, minis: [], minisA: 0, panel: 0, gotas: [], onda: { x: 0, y: 0, r: 0, a: 0 }, activo: null, foco: null,
  };
  const M = VB.motor = { W: 0, H: 0, f: 1, E, gl: null, alCuadro: [], animando: 0 };

  M.medir = () => { M.W = document.documentElement.clientWidth; M.H = document.documentElement.clientHeight; M.f = M.H * 1.15; lienzos(); M.sucio = true; };
  const v3 = [0, 0, 0];
  const rot = (c) => { const a = Math.cos(c.giro), b = Math.sin(c.giro), d = Math.cos(c.cabeceo), e = Math.sin(c.cabeceo); return [a, 0, -b, -e * b, d, -e * a, d * b, e, d * a]; }; // filas
  let R = rot(E.cam);
  /** Punto del mundo → píxeles de pantalla. k: píxeles por unidad a esa distancia. */
  M.proyectar = (p) => { const c = M.camara; const x = p[0] - c.x, y = p[1] - c.y, z = p[2] - c.z; const X = R[0] * x + R[1] * y + R[2] * z, Y = R[3] * x + R[4] * y + R[5] * z, Z = -(R[6] * x + R[7] * y + R[8] * z), k = Z > .05 ? M.f / Z : 0; return { x: M.W / 2 + X * k, y: M.H / 2 - Y * k, k, d: Z }; };
  /** Píxeles de pantalla → mundo, a una distancia de una cámara de frente. */
  M.mundo = (px, py, d, c) => [c.x + (px - M.W / 2) * d / M.f, c.y - (py - M.H / 2) * d / M.f, c.z - d];
  M.camara = { ...E.cam };

  // ---------- WebGL ----------
  let gl, prog = {}, escTex, escFbo, msFbo, msRbo, nieTex, nieFbo, w = 0, h = 0, nw = 0, nh = 0, quad, cubo, polvoVao, nPolvo = 0, dpr = 1;
  let calidad = VB.calidadFija ?? 1;
  try { gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); } catch { /* sin 3D */ }

  const compilar = ([v, f]) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); p[t] = o; }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p;
  };
  const enlazar = (p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) + gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const buffer = (d, tipo = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, tipo); return b; };

  function preparar() {
    const crudos = Object.fromEntries(Object.entries(VB.materiales).map(([k, s]) => [k, compilar(s)]));
    for (const k in crudos) prog[k] = enlazar(crudos[k]);
    quad = gl.createVertexArray(); gl.bindVertexArray(quad); const qb = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const caras = []; const cara = (n, u, v) => { const c = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; c.forEach(([s, t]) => caras.push(...[0, 1, 2].map((i) => (n[i] + u[i] * s + v[i] * t) / 2), ...n)); };
    cara([0, 0, 1], [1, 0, 0], [0, 1, 0]); cara([1, 0, 0], [0, 0, -1], [0, 1, 0]); cara([-1, 0, 0], [0, 0, 1], [0, 1, 0]); cara([0, 1, 0], [1, 0, 0], [0, 0, -1]); cara([0, -1, 0], [1, 0, 0], [0, 0, 1]);
    cubo = gl.createVertexArray(); gl.bindVertexArray(cubo); buffer(new Float32Array(caras)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    nPolvo = 1500; let s = 11; const az = () => ((s = s * 16807 % 2147483647) - 1) / 2147483646;
    polvoVao = gl.createVertexArray(); gl.bindVertexArray(polvoVao); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buffer(new Float32Array(Array.from({ length: nPolvo * 4 }, az))); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.enable(gl.BLEND); w = 0;
  }
  const textura = (a, b) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return [t, f]; };

  function lienzos() {
    if (!gl || gl.isContextLost()) return;
    dpr = Math.max(VB.calidadFija ? .3 : .7, Math.min(devicePixelRatio || 1, M.W < 820 ? 2 : 1.75) * calidad);
    const a = Math.max(2, Math.round(M.W * dpr)), b = Math.max(2, Math.round(M.H * dpr)); if (a === w && b === h) return;
    w = lienzo.width = a; h = lienzo.height = b; nw = Math.ceil(w / 6 / calidad); nh = Math.ceil(h / 6 / calidad);
    for (const t of [escTex, nieTex]) t && gl.deleteTexture(t); for (const f of [escFbo, nieFbo, msFbo]) f && gl.deleteFramebuffer(f); if (msRbo) gl.deleteRenderbuffer(msRbo);
    [escTex, escFbo] = textura(w, h); [nieTex, nieFbo] = textura(nw, nh); msFbo = msRbo = null;
    if (calidad > .7) { msRbo = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msRbo); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, w, h); msFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msRbo); }
  }

  const usar = (n) => { gl.useProgram(prog[n].p); return prog[n].u; };
  const tex = (u, t, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, k); };
  const normal = () => gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const FONDO = rgb(C.fondo), PROF = rgb(C.profundo), LILA = rgb(C.luz);
  const camU = (u) => { gl.uniform3f(u.uCam, M.camara.x, M.camara.y, M.camara.z); gl.uniform4f(u.uOjo, 2 * M.f / M.W, 2 * M.f / M.H, 0, 0); gl.uniformMatrix3fv(u.uRot, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]); };
  const px = (x, y) => [x * dpr, (M.H - y) * dpr];

  function polvo(capa, t) {
    const u = usar('polvo'); gl.bindVertexArray(polvoVao); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniform3f(u.uOff, E.polvo.x, E.polvo.y, -E.polvo.z + E.av * 1.6); gl.uniform3f(u.uCaja, 22, 13, 34); gl.uniform4f(u.uOjo, 2 * M.f / M.W, 2 * M.f / M.H, 0, 0); gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uCapa, capa); gl.uniform1f(u.uTun, E.tun); gl.uniform1f(u.uVel, sujetar(E.vel + E.avVel * (.05 + .05 * E.tun), 0, 2.4)); gl.uniform1f(u.uT, t); gl.uniform3fv(u.uLila, LILA); gl.uniform1f(u.uAlfa, (1 - .85 * E.sal) * (1 - E.panel) * (capa ? 1 - .6 * E.minisA : 1));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((620 + (nPolvo - 620) * E.tun) * (calidad > .7 ? 1 : .5) * (M.W < 820 ? .7 : 1))); normal();
  }

  // Flotación: 4 a 10 px por eje, ciclos de 6 a 10 s, cada una con su fase
  const flota = (s, t) => (VB.quieto() ? [0, 0] : [Math.sin(t * TAU / (7.4 + (s * 1.7) % 2.6) + s * 2.1) * 4.5, Math.sin(t * TAU / (6 + (s * 2.3) % 3.4) + s * 4.7) * 7.5]);
  M.flota = flota;

  function dibujar(t) {
    const cristales = [];
    const esfera = (o, alfa) => {
      const s = M.proyectar(o.pos); if (s.k <= 0 || alfa < .005) return; const [fx, fy] = flota(o.sem, t), cerca = rampa(.5, 2.4, s.d);
      const c = { x: s.x + fx, y: s.y + fy, r: o.R * s.k * o.esc * (1 + .035 * o.act), d: s.d, o, alfa: alfa * cerca * (o.alfa ?? 1), fx: fx / s.k, fy: -fy / s.k };
      if (c.r > Math.max(M.W, M.H) * 2.2 || c.alfa < .005) return; cristales.push(c); return c;
    };
    E.areas.forEach((a) => esfera(a, E.areasA));

    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(quad);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nieFbo); gl.viewport(0, 0, nw, nh); let u = usar('niebla'); gl.uniform2f(u.uRes, nw, nh); gl.uniform1f(u.uT, t); gl.uniform2f(u.uDes, E.polvo.x * .045 + E.polvo.z * .012, E.polvo.y * .045); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo ?? escFbo); gl.viewport(0, 0, w, h);
    if (E.luzMundo) { const s = M.proyectar(E.luzMundo); Object.assign(E.luz, { x: s.x, y: s.y, r: s.k * .30 }); }
    u = usar('fondo'); tex(u.uNiebla, nieTex, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uT, t); gl.uniform1f(u.uTun, E.tun); gl.uniform1f(u.uSal, E.sal); gl.uniform1f(u.uNie, 1);
    gl.uniform4f(u.uLuz, ...px(E.luz.x, E.luz.y), E.luz.r * dpr, E.luz.i); gl.uniform3fv(u.uFondo, FONDO); gl.uniform3fv(u.uProf, PROF); gl.uniform3fv(u.uLila, LILA); gl.uniform3fv(u.uTono, E.tono); gl.uniform2f(u.uMira, puntero.sx, -puntero.sy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); normal(); polvo(0, t);

    if (E.escalera > .005 && E.pasos.length) {
      gl.enable(gl.CULL_FACE); u = usar('paso'); gl.bindVertexArray(cubo); camU(u);
      const l = new Float32Array(48); E.pasos.forEach((p, i) => l.set([p.x, p.y, p.z, p.g], (E.pasos.length - 1 - i) * 4));
      gl.uniform4fv(u.uPaso, l); gl.uniform3f(u.uDim, ...E.pasoDim); gl.uniform3fv(u.uLila, LILA); gl.uniform3fv(u.uProf, PROF); gl.uniform3fv(u.uFoco, E.luzMundo ?? v3); gl.uniform1f(u.uAlfa, E.escalera); const q = E.sombra ?? [0, -99, 0, 1]; gl.uniform4f(u.uSombra, ...q);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, E.pasos.length); gl.disable(gl.CULL_FACE);
    }
    if (E.minisA > .005) {
      u = usar('lamina'); gl.bindVertexArray(quad); camU(u); normal();
      E.minis.map((m) => ({ m, s: M.proyectar(m.pos) })).filter(({ m, s }) => s.d > .1 && m.alfa > .005).sort((a, b) => b.s.d - a.s.d).forEach(({ m, s }) => {
        const l = m.lienzo, x = l.x + m.vaiven[0] / s.k, y = l.y - m.vaiven[1] / s.k, alfa = E.minisA * m.alfa * (m.abre ? 1 : rampa(.3, 1.6, s.d));
        // La imagen siempre cubre la lámina, sin deformarse
        const a = l.w / l.h, b = m.tex.ancho / m.tex.alto, z = 1 / l.zoom;
        gl.uniform3f(u.uPos, x, y, m.pos[2]); gl.uniform2f(u.uTam, l.w, l.h); gl.uniform3f(u.uGiro, ...l.giro); gl.uniform1f(u.uRadio, l.radio); tex(u.uTex, m.tex.t, 0);
        gl.uniform2f(u.uUv, z * Math.min(1, a / b), z * Math.min(1, b / a));
        if (l.mez < 1) { gl.uniform1f(u.uHalo, l.h * .55); gl.uniform3fv(u.uCol, m.tinte); gl.uniform1f(u.uAlfa, alfa * (.13 + .15 * m.act) * (1 - l.mez)); gl.uniform1f(u.uMez, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.uniform1f(u.uHalo, 0); gl.uniform3fv(u.uCol, m.fondo); gl.uniform1f(u.uMez, l.mez); gl.uniform1f(u.uAlfa, alfa); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }
    if (msFbo) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, escFbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.bindVertexArray(quad); gl.disable(gl.BLEND);
    u = usar('copia'); tex(u.uEsc, escTex, 0); gl.uniform2f(u.uRes, w, h); gl.uniform4f(u.uOnda, ...px(E.onda.x, E.onda.y), E.onda.r * dpr, Math.max(20, E.onda.r * .22 + 24) * dpr); gl.uniform1f(u.uOndaA, E.onda.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND);

    if (cristales.length || E.gotas.length) {
      u = usar('vidrio'); tex(u.uEsc, escTex, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uT, t);
      const uno = (x, y, r, o, alfa) => { gl.uniform2f(u.uC, ...px(x, y)); gl.uniform1f(u.uR, r * dpr); gl.uniform1f(u.uSem, o.sem); gl.uniform2f(u.uPin, o.pin?.[0] ?? 0, o.pin?.[1] ?? 0); gl.uniform1f(u.uHund, o.hund ?? 0); gl.uniform1f(u.uRoto, o.roto ?? 0); gl.uniform1f(u.uAlfa, alfa); gl.uniform1f(u.uAct, o.act ?? 0); gl.uniform3fv(u.uTinte, o.tinte); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      cristales.sort((a, b) => b.d - a.d).forEach((c) => c.o.roto < 1 && uno(c.x, c.y, c.r, c.o, c.alfa));
      E.gotas.forEach((g) => uno(g.x, g.y, g.r, g, g.alfa));
    }
    polvo(1, t);
    const G = E.guia; if (G.ve > .005 && G.r > .6) {
      gl.bindVertexArray(quad); u = usar('gel'); tex(u.uEsc, escTex, 0); gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uC, ...px(G.x, G.y)); gl.uniform1f(u.uR, G.r * dpr);
      const par = VB.quieto() ? 9 : t % 4.3; gl.uniform1f(u.uPest, Math.min(1, Math.abs(par - .12) / .09));
      gl.uniform2f(u.uMira, G.mx, G.my); gl.uniform1f(u.uT, t); gl.uniform1f(u.uSy, G.sy); gl.uniform1f(u.uGiro, G.giro); gl.uniform1f(u.uApoyo, G.apoyo); gl.uniform1f(u.uCurva, G.curva); gl.uniform1f(u.uAlfa, G.ve); gl.uniform1f(u.uBrilla, G.brilla); gl.uniform3fv(u.uLila, LILA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  // ---------- Miniaturas ----------
  M.miniatura = (p, color) => {
    const r = { ancho: 4, alto: 3, t: null }; if (!gl) return r;
    r.t = gl.createTexture();
    const subir = (img, a, b) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); r.ancho = a; r.alto = b; M.sucio = true; };
    const provisoria = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 480; const k = rgb(color).map((v) => v * 255), m = (q, z) => `rgb(${k.map((v) => Math.round(lerp(v, z, q))).join()})`;
      const d = g.createLinearGradient(0, 0, 640, 480); d.addColorStop(0, m(.42, 255)); d.addColorStop(1, m(.05, 40)); g.fillStyle = d; g.fillRect(0, 0, 640, 480);
      g.fillStyle = g.strokeStyle = '#2A1830';
      if (p.miniaturaTexto) { g.font = '700 128px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = Math.min(1, 540 / g.measureText(p.miniaturaTexto).width); g.font = `700 ${128 * f}px "Space Grotesk", sans-serif`; g.fillText(p.miniaturaTexto, 320, 246); }
      else { g.globalAlpha = .62; g.lineWidth = 20; g.lineCap = 'round'; for (const [y, l] of [[170, 380], [240, 300], [310, 200]]) { g.beginPath(); g.moveTo(130, y); g.lineTo(130 + l, y); g.stroke(); } }
      subir(c, 4, 3);
    };
    provisoria(); if (p.miniaturaTexto) document.fonts?.load('700 40px "Space Grotesk"').then(provisoria, () => {});
    if (p.miniatura) { const i = new Image(); i.onload = () => { try { subir(i, i.naturalWidth, i.naturalHeight); } catch { /* el navegador no deja leerla: queda la provisoria */ } }; i.src = p.miniaturaDatos ?? VB.datos.media(p, p.miniatura); }
    return r;
  };
  M.soltarMiniaturas = () => { if (gl) E.minis.forEach((m) => m.tex.t && gl.deleteTexture(m.tex.t)); };

  // ---------- Puntero: paralaje suave ----------
  const puntero = M.puntero = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && M.W) { puntero.x = e.clientX / M.W * 2 - 1; puntero.y = e.clientY / M.H * 2 - 1; } }, { passive: true });

  M.enfocarCamara = () => { const c = E.cam, p = E.paralaje ?? .22; M.camara = { ...c, x: c.x + puntero.sx * p, y: c.y - puntero.sy * p * .6 }; R = rot(M.camara); };

  // ---------- Bucle ----------
  const reloj = () => performance.now() / 1000;
  let antes = 0, cuadro = 0, suma = 0, cuenta = 0, camAntes = null;
  function tic() {
    cuadro = requestAnimationFrame(tic); const t = reloj(), dt = Math.min(.05, Math.max(.001, t - antes)), crudo = t - antes; antes = t;
    const quieto = VB.quieto();
    const k = quieto ? 1 : 1 - Math.exp(-dt * 3.2); puntero.sx += ((quieto ? 0 : puntero.x) - puntero.sx) * k; puntero.sy += ((quieto ? 0 : puntero.y) - puntero.sy) * k;
    M.alCuadro.forEach((f) => f(t, dt));
    if ((M.reposo || quieto) && !M.animando && !M.sucio) return; M.sucio = false;
    M.enfocarCamara();
    if (camAntes && !M.salto) { const d = ['x', 'y', 'z'].map((q) => M.camara[q] - camAntes[q]); E.polvo.x += d[0]; E.polvo.y += d[1]; E.polvo.z += d[2]; E.vel = lerp(E.vel, sujetar(-d[2] / dt * .035, 0, 2.4), .3); } M.salto = false; camAntes = { ...M.camara };
    if (!quieto) { E.av += E.avVel * dt; if (!E.tun) { E.polvo.x += dt * .05; E.polvo.y += dt * .025; } }
    M.antesDeDibujar?.(t, dt);
    if (gl && !gl.isContextLost()) dibujar(t);
    // Si el equipo es lento, baja la resolución de los efectos antes que el texto
    if (gl && VB.calidadFija === undefined && crudo < .25) { suma += crudo; if (++cuenta >= 45) { const m = suma / cuenta; suma = cuenta = 0; if (m > .0235 && calidad > .45) { calidad = calidad > .9 ? .78 : calidad > .7 ? .6 : .45; lienzos(); dibujar(t); /* cambiar el tamaño borra el lienzo: se repinta en el mismo cuadro */ } } }
  }
  M.arrancar = () => { antes = reloj(); cuadro ||= requestAnimationFrame(tic); };
  M.calidad = () => calidad;
  M.pintar = () => { if (gl && !gl.isContextLost() && antes) { M.enfocarCamara(); M.antesDeDibujar?.(reloj(), 0); dibujar(reloj()); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(cuadro); cuadro = 0; } else M.arrancar(); });

  if (gl) try { preparar(); } catch (e) { console.error(e); gl = null; }
  if (!gl) document.documentElement.classList.add('sin-3d');
  M.gl = gl;
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.add('sin-3d'); });
  lienzo.addEventListener('webglcontextrestored', () => { preparar(); lienzos(); document.documentElement.classList.remove('sin-3d'); E.minis.forEach((m) => { m.tex = M.miniatura(m.p, m.color); }); M.sucio = true; });
})();
