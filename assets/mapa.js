/* Mapa de GTA 6 de Golpe Diario (01/12/2026): fondo y marcadores propios, iconos por tipo, capas por grupos, agrupado al alejar,
   búsqueda, zoom y arrastre, «ya lo tengo» (localStorage). Datos: assets/mapa.json (fichas de la guía) y assets/mapa_extra.json (resto de tipos). */
(() => {
  'use strict';
  const raiz = document.querySelector('[data-mapa]');
  if (!raiz) return;
  const svg = raiz.querySelector('.mapa__svg');
  const capa = raiz.querySelector('[data-marcas]');
  const info = raiz.querySelector('[data-info]');
  const n = raiz.querySelector('[data-n]');
  const q = raiz.querySelector('[data-q]');
  const sug = raiz.querySelector('[data-sug]');
  const exactos = raiz.querySelector('[data-exactos]');
  const verTengo = raiz.querySelector('[data-tengo-ver]');
  const selZona = raiz.querySelector('[data-zona]');
  const selTipo = raiz.querySelector('[data-tipo]');
  const panel = raiz.querySelector('.mapa__panel');
  const checks = [...raiz.querySelectorAll('[data-cap]')];
  const info_cap = {};
  checks.forEach((c) => { info_cap[c.dataset.cap] = { gl: c.dataset.gl, c: c.dataset.c, n: c.dataset.n, g: c.dataset.g }; });
  const quita = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inicial = svg.dataset.vb.split(' ').map(Number);
  let vb = inicial.slice();
  let tengo = new Set();
  try { tengo = new Set(JSON.parse(localStorage.getItem('gd_tengo') || '[]')); } catch (e) { /* sin almacenamiento */ }
  const guarda = () => { try { localStorage.setItem('gd_tengo', JSON.stringify([...tengo])); } catch (e) { /* nada */ } };
  let datos = null;
  let marcas = [];
  let elegida = null;
  let pendiente = 0;
  let movido = 0;
  let ruta = [];
  const capaRuta = raiz.querySelector('[data-ruta]');
  const btnRuta = raiz.querySelector('[data-borra-ruta]');
  const aviso = raiz.querySelector('[data-aviso]');
  const prog = raiz.querySelector('[data-prog]');
  const pista = raiz.querySelector('[data-pista]');
  const smalls = {}; const total_cap = {};
  checks.forEach((c) => { const sm = c.parentElement.querySelector('small'); smalls[c.dataset.cap] = sm; total_cap[c.dataset.cap] = sm ? sm.textContent : ''; });
  let esperaAviso = 0;
  const avisa = (t) => { aviso.textContent = t; aviso.hidden = false; clearTimeout(esperaAviso); esperaAviso = setTimeout(() => { aviso.hidden = true; }, 2800); };

  /* ---------- vista: zoom y arrastre ---------- */
  const proporcion = () => (svg.clientHeight || 600) / (svg.clientWidth || 800);
  const programa = () => { if (!pendiente) pendiente = requestAnimationFrame(() => { pendiente = 0; teselas(); dibuja(); }); };
  /* fondo en alta: teselas de 512 px a 6 y 12 px/unidad (herramientas/teselas.py); debajo siempre está la imagen completa, que cubre mientras cargan */
  const capasT = { 6: svg.querySelector('[data-t="6"]'), 12: svg.querySelector('[data-t="12"]') };
  const activas = new Map();
  let ind = null;
  if (raiz.dataset.tes) {
    fetch(`${raiz.dataset.tes}indice.json?v=${raiz.dataset.tesV}`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j) return;
      ind = { t: j.t, o: j.origen, n: {} };
      for (const S in j.niveles) ind.n[S] = { cols: j.niveles[S].cols, filas: j.niveles[S].filas, hay: new Set(j.niveles[S].hay) };
      programa();
    }).catch(() => {});
  }
  const teselas = () => {
    if (!ind) return;
    const necesita = (svg.clientWidth || 800) / vb[2] * Math.min(window.devicePixelRatio || 1, 2); // píxeles por unidad que hacen falta
    const quiere = new Map();
    for (const S of [6, 12]) {
      if (necesita <= (S === 6 ? 2.2 : 4.5)) continue;
      const lado = ind.t / S; const dat = ind.n[S]; const mg = lado * 0.3;
      const a = Math.max(Math.floor((vb[0] - mg - ind.o[0]) / lado), 0); const b = Math.min(Math.floor((vb[0] + vb[2] + mg - ind.o[0]) / lado), dat.cols - 1);
      const c = Math.max(Math.floor((vb[1] - mg - ind.o[1]) / lado), 0); const d = Math.min(Math.floor((vb[1] + vb[3] + mg - ind.o[1]) / lado), dat.filas - 1);
      for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) if (dat.hay.has(`${x}_${y}`)) quiere.set(`${S}_${x}_${y}`, [S, x, y, lado]);
    }
    for (const [k, im] of activas) if (!quiere.has(k)) { im.remove(); activas.delete(k); }
    for (const [k, [S, x, y, lado]] of quiere) {
      if (activas.has(k)) continue;
      const im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      im.setAttribute('class', 'mapa__tes');
      im.setAttribute('x', ind.o[0] + x * lado); im.setAttribute('y', ind.o[1] + y * lado);
      im.setAttribute('width', lado + 0.04); im.setAttribute('height', lado + 0.04); // solape mínimo: sin rendijas entre teselas
      im.setAttribute('preserveAspectRatio', 'none');
      im.addEventListener('load', () => im.classList.add('listo'));
      im.setAttribute('href', `${raiz.dataset.tes}${S}/${x}_${y}.webp?v=${raiz.dataset.tesV}`);
      capasT[S].appendChild(im);
      activas.set(k, im);
    }
  };
  const pon = () => {
    vb[3] = vb[2] * proporcion();
    svg.setAttribute('viewBox', vb.map((v) => v.toFixed(2)).join(' '));
    const k = vb[2] / (svg.clientWidth || 800);
    svg.style.setProperty('--k', k.toFixed(4));
    const r = inicial[2] / vb[2];
    raiz.dataset.zoom = r < 1.7 ? '0' : r < 3.6 ? '1' : '2';
    programa();
  };
  const todo = () => {
    const p = proporcion();
    const w = Math.max(inicial[2], inicial[3] / p);
    vb = [inicial[0] + inicial[2] / 2 - w / 2, inicial[1] + inicial[3] / 2 - (w * p) / 2, w, w * p];
    pon();
  };
  const zoom = (f, cx, cy) => {
    const w = vb[2];
    const nw = Math.min(Math.max(w / f, inicial[2] / 20), inicial[2] * 2);
    const r = nw / w;
    if (cx === undefined) { cx = vb[0] + w / 2; cy = vb[1] + vb[3] / 2; }
    vb[0] = cx - (cx - vb[0]) * r; vb[1] = cy - (cy - vb[1]) * r; vb[2] = nw;
    pon();
  };
  const aMapa = (x, y) => {
    const r = svg.getBoundingClientRect();
    return [vb[0] + (x - r.left) / r.width * vb[2], vb[1] + (y - r.top) / r.height * vb[3]];
  };
  svg.addEventListener('wheel', (ev) => { ev.preventDefault(); const [x, y] = aMapa(ev.clientX, ev.clientY); zoom(ev.deltaY < 0 ? 1.3 : 0.77, x, y); }, { passive: false });
  const punteros = new Map();
  svg.addEventListener('pointerdown', (ev) => { punteros.set(ev.pointerId, [ev.clientX, ev.clientY]); movido = 0; });
  svg.addEventListener('pointermove', (ev) => {
    if (!punteros.has(ev.pointerId)) return;
    const antes = punteros.get(ev.pointerId);
    const r = svg.getBoundingClientRect();
    if (punteros.size === 1) {
      const dx = ev.clientX - antes[0]; const dy = ev.clientY - antes[1];
      movido += Math.abs(dx) + Math.abs(dy);
      if (movido > 4 && !svg.hasPointerCapture(ev.pointerId)) svg.setPointerCapture(ev.pointerId);
      vb[0] -= dx / r.width * vb[2]; vb[1] -= dy / r.height * vb[3];
      punteros.set(ev.pointerId, [ev.clientX, ev.clientY]);
      pon();
    } else if (punteros.size === 2) {
      const otro = [...punteros.entries()].find(([id]) => id !== ev.pointerId)[1];
      const d0 = Math.hypot(antes[0] - otro[0], antes[1] - otro[1]);
      punteros.set(ev.pointerId, [ev.clientX, ev.clientY]);
      const d1 = Math.hypot(ev.clientX - otro[0], ev.clientY - otro[1]);
      movido += 10;
      const [cx, cy] = aMapa((ev.clientX + otro[0]) / 2, (ev.clientY + otro[1]) / 2);
      zoom(d1 / (d0 || 1), cx, cy);
    }
  });
  const suelta = (ev) => { punteros.delete(ev.pointerId); };
  svg.addEventListener('pointerup', suelta);
  svg.addEventListener('pointercancel', suelta);
  svg.addEventListener('pointerleave', suelta);
  raiz.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
    const z = Number(b.dataset.zoom);
    if (z === 0) todo(); else zoom(z > 0 ? 1.7 : 0.59);
  }));
  let espera = 0;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(pon, 120); });
  const centra = (u, v, ancho) => {
    vb[2] = ancho; vb[3] = vb[2] * proporcion();
    vb[0] = u - vb[2] / 2; vb[1] = v - vb[3] / 2;
    pon();
  };

  /* ---------- marcadores: iconos y agrupado ---------- */
  const COLOR_FALLO = '#ff6b57';
  // icono propio de cada tipo: silueta de color con contorno oscuro (sin círculo detrás); una copia gruesa oscura debajo hace el contorno
  const icono = (gl, t) => `<use class="mp__o" href="#i-${gl}" x="${-t / 2}" y="${-t / 2}" width="${t}" height="${t}"/><use class="mp__f" href="#i-${gl}" x="${-t / 2}" y="${-t / 2}" width="${t}" height="${t}"/>`;
  const pin = (m, k, i) => {
    const ci = info_cap[m.cap] || {};
    const sel = m === elegida;
    return `<g class="mp${m.e === 'e' ? '' : ' mp--z'}${tengo.has(m.id) ? ' es-tengo' : ''}${sel ? ' es-elegida' : ''}" data-i="${i}" transform="translate(${m.u} ${m.v}) scale(${k})" style="--c:${ci.c || COLOR_FALLO}">`
      + `<circle class="mp__h" r="15"/>${icono(ci.gl || 'chincheta', sel ? 30 : 24)}<title>${esc(m.n)}</title></g>`;
  };
  const dibuja = () => {
    if (!datos) return;
    const k = vb[2] / (svg.clientWidth || 800);
    const mx = 30 * k;
    const x0 = vb[0] - mx; const x1 = vb[0] + vb[2] + mx; const y0 = vb[1] - mx; const y1 = vb[1] + vb[3] + mx;
    const vis = [];
    for (let i = 0; i < marcas.length; i++) {
      const m = marcas[i];
      if (m.on && m.u >= x0 && m.u <= x1 && m.v >= y0 && m.v <= y1) vis.push(i);
    }
    const ratio = inicial[2] / vb[2];
    const px = ratio < 2.5 ? 44 : ratio < 5 ? 32 : ratio < 8 ? 22 : 0; // tamaño de la burbuja de agrupado según el zoom
    const agrupa = px > 0;
    let html = '';
    if (!agrupa) {
      for (const i of vis) if (marcas[i] !== elegida) html += pin(marcas[i], k, i);
    } else {
      const celda = px * k;
      const celdas = new Map();
      for (const i of vis) {
        const m = marcas[i];
        if (m === elegida) continue;
        const c = `${Math.floor(m.u / celda)}_${Math.floor(m.v / celda)}`;
        const g = celdas.get(c);
        if (g) g.push(i); else celdas.set(c, [i]);
      }
      for (const g of celdas.values()) {
        if (g.length === 1) { html += pin(marcas[g[0]], k, g[0]); continue; }
        let su = 0; let sv = 0; const cuenta = {};
        for (const i of g) { su += marcas[i].u; sv += marcas[i].v; cuenta[marcas[i].cap] = (cuenta[marcas[i].cap] || 0) + 1; }
        const dom = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
        const col = (info_cap[dom] || {}).c || COLOR_FALLO;
        html += `<g class="mg" data-g="${g.join(',')}" transform="translate(${(su / g.length).toFixed(1)} ${(sv / g.length).toFixed(1)}) scale(${k})" style="--c:${col}">`
          + `<circle class="mg__h" r="18"/>${icono((info_cap[dom] || {}).gl || 'chincheta', 28)}<g class="mg__n" transform="translate(11 10)"><rect x="${g.length > 99 ? -13 : g.length > 9 ? -10 : -7.5}" y="-8" width="${g.length > 99 ? 26 : g.length > 9 ? 20 : 15}" height="15" rx="7.5"/><text y="3.8">${g.length}</text></g></g>`;
      }
    }
    if (elegida && elegida.on) html += pin(elegida, k, marcas.indexOf(elegida));
    capa.innerHTML = html;
    pintaRuta(k);
  };
  /* ruta de recogida: paradas numeradas unidas por una línea */
  const pintaRuta = (k) => {
    if (!ruta.length) { capaRuta.innerHTML = ''; return; }
    const pts = ruta.map((m) => `${m.u},${m.v}`).join(' ');
    capaRuta.innerHTML = `<polyline points="${pts}" fill="none" stroke="#0c1822" stroke-width="${5 * k}" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/>`
      + `<polyline points="${pts}" fill="none" stroke="#fff4a8" stroke-width="${2.4 * k}" stroke-dasharray="${7 * k} ${5 * k}" stroke-linejoin="round" stroke-linecap="round"/>`
      + ruta.map((m, i) => `<g transform="translate(${m.u} ${m.v - 20 * k}) scale(${k})"><circle r="9" fill="#fff4a8" stroke="#0c1822" stroke-width="1.5"/><text y="3.6" text-anchor="middle" font-size="10" font-weight="800" fill="#0c1822" font-family="sans-serif">${i + 1}</text></g>`).join('');
  };
  const trazaRuta = (m) => {
    const cand = marcas.filter((o) => o !== m && o.cap === m.cap && !tengo.has(o.id) && (m.e !== 'e' || o.e === 'e'));
    cand.sort((a, b) => Math.hypot(a.u - m.u, a.v - m.v) - Math.hypot(b.u - m.u, b.v - m.v));
    const resto = cand.slice(0, 14); // las 14 más cercanas; luego, siempre la más próxima a la última parada
    const orden = [m]; let cur = m;
    while (resto.length) {
      let bi = 0; let bd = 1e18;
      resto.forEach((o, i) => { const d = Math.hypot(o.u - cur.u, o.v - cur.v); if (d < bd) { bd = d; bi = i; } });
      cur = resto.splice(bi, 1)[0]; orden.push(cur);
    }
    ruta = orden;
    let a = 1e9; let b = 1e9; let c = -1e9; let d = -1e9;
    for (const o of ruta) { a = Math.min(a, o.u); b = Math.min(b, o.v); c = Math.max(c, o.u); d = Math.max(d, o.v); }
    centra((a + c) / 2, (b + d) / 2, Math.max(Math.max(c - a, (d - b) / proporcion()) * 1.5, inicial[2] / 20));
    btnRuta.hidden = false;
    avisa(`Ruta de ${ruta.length} paradas (${(info_cap[m.cap] || {}).n || 'puntos'} que te faltan, de cerca en cerca).`);
  };
  btnRuta.addEventListener('click', () => { ruta = []; btnRuta.hidden = true; programa(); });
  capa.addEventListener('click', (ev) => {
    if (movido >= 8) return;
    const g = ev.target.closest('[data-g]');
    if (g) {
      const ms = g.dataset.g.split(',').map((i) => marcas[Number(i)]);
      let a = 1e9; let b = 1e9; let c = -1e9; let d = -1e9;
      for (const m of ms) { a = Math.min(a, m.u); b = Math.min(b, m.v); c = Math.max(c, m.u); d = Math.max(d, m.v); }
      centra((a + c) / 2, (b + d) / 2, Math.max(Math.max(c - a, (d - b) / proporcion()) * 1.8, inicial[2] / 20));
      return;
    }
    const p = ev.target.closest('[data-i]');
    if (p) muestra(marcas[Number(p.dataset.i)]);
  });

  /* ---------- ficha de un punto ---------- */
  const copia = (t, ok) => {
    const fin = () => avisa(ok);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(fin, () => avisa('No se pudo copiar: ' + t));
    else avisa('Copia este enlace: ' + t);
  };
  const cercaHtml = (m) => {
    const c = [];
    for (let i = 0; i < marcas.length; i++) {
      const o = marcas[i];
      if (o === m || o.cap === m.cap) continue;
      const d = Math.hypot(o.u - m.u, o.v - m.v);
      if (d < 40) c.push([d, i]);
    }
    c.sort((a, b) => a[0] - b[0]);
    const vistos = new Set(); const sel = [];
    for (const [, i] of c) { if (vistos.has(marcas[i].cap)) continue; vistos.add(marcas[i].cap); sel.push(i); if (sel.length === 4) break; }
    if (!sel.length) return '';
    return `<p class="mapa__cerca"><b>Cerca de aquí:</b>${sel.map((i) => `<button type="button" data-cerca="${i}"><span class="mapa__ico" style="--c:${(info_cap[marcas[i].cap] || {}).c}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${(info_cap[marcas[i].cap] || {}).gl}"/></svg></span>${esc(marcas[i].n)}</button>`).join('')}</p>`;
  };
  const ve = (m) => {
    const c = checks.find((x) => x.dataset.cap === m.cap);
    if (c && !c.checked) { c.checked = true; filtra(); }
    centra(m.u, m.v, Math.min(vb[2], inicial[2] / 8)); muestra(m);
  };
  const muestra = (m) => {
    elegida = m;
    if (!m) { info.hidden = true; programa(); return; }
    const ci = info_cap[m.cap] || {};
    const lo = tengo.has(m.id);
    let host = '';
    try { host = m.url ? new URL(m.url).hostname.replace(/^www\./, '') : ''; } catch (e) { host = ''; }
    info.innerHTML = `<button type="button" class="mapa__cierra" aria-label="Cerrar">×</button>`
      + `<p class="mapa__il"><span class="mapa__ico" style="--c:${ci.c || COLOR_FALLO}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${ci.gl || 'chincheta'}"/></svg></span>${esc(m.g || ci.n || '')}${m.ficha ? ` · ${m.e === 'e' ? 'punto exacto' : 'zona aproximada'}` : ''}</p>`
      + `<h2 class="mapa__it">${esc(m.n)}</h2>`
      + (m.zona ? `<p class="mapa__iz"><b>Zona:</b> ${esc(m.zona)}</p>` : '')
      + (m.d ? `<p class="mapa__id"><b>Cómo llegar:</b> ${esc(m.d)}</p>` : '')
      + (m.ficha && m.e !== 'e' ? '<p class="mapa__iz">Ninguna fuente da sus coordenadas: el punto está en el centro de su barrio.</p>' : '')
      + `<p class="mapa__ib">${m.ruta ? `<a class="btn btn--tinta" href="${m.ruta}">Ver la ficha</a>` : ''}`
      + (host ? `<a class="btn" href="${esc(m.url)}" target="_blank" rel="noopener">Punto en ${esc(host)}</a>` : '')
      + `<button type="button" class="btn mapa__tengo" aria-pressed="${lo}">${lo ? 'Lo tengo' : 'Ya lo tengo'}</button>`
      + `<button type="button" class="btn" data-enlace>Copiar enlace</button>`
      + (!lo && m.e === 'e' && ci.g === 'Coleccionables' ? `<button type="button" class="btn" data-ruta-desde>Ruta desde aquí</button>` : '')
      + (siguiente(m) ? `<button type="button" class="btn" data-sig>Siguiente que me falta</button>` : '') + `</p>`
      + cercaHtml(m)
      + (raiz.dataset.correo ? `<p class="mapa__mal"><a href="mailto:${esc(raiz.dataset.correo)}?subject=${encodeURIComponent(`Mapa: punto mal puesto · ${m.n}`)}&body=${encodeURIComponent(`Punto: ${m.n} (${m.id})\nEnlace: ${location.origin}${location.pathname}#${encodeURIComponent(m.id)}\n\nQué está mal y dónde está de verdad:\n`)}">¿Está mal este punto? Avísanos</a></p>` : '');
    info.hidden = false;
    const bs = info.querySelector('[data-sig]');
    if (bs) bs.addEventListener('click', () => { const s = siguiente(m); if (s) ve(s); });
    info.querySelector('[data-enlace]').addEventListener('click', () => copia(`${location.origin}${location.pathname}#${encodeURIComponent(m.id)}`, 'Enlace del punto copiado.'));
    const rd = info.querySelector('[data-ruta-desde]');
    if (rd) rd.addEventListener('click', () => trazaRuta(m));
    info.querySelectorAll('[data-cerca]').forEach((b) => b.addEventListener('click', () => ve(marcas[Number(b.dataset.cerca)])));
    info.querySelector('.mapa__cierra').addEventListener('click', () => muestra(null));
    info.querySelector('.mapa__tengo').addEventListener('click', () => {
      if (tengo.has(m.id)) tengo.delete(m.id); else tengo.add(m.id);
      guarda(); muestra(m); filtra();
    });
    programa();
  };

  /* ---------- filtros ---------- */
  const filtra = () => {
    if (!datos) return;
    const on = new Set(checks.filter((c) => c.checked).map((c) => c.dataset.cap));
    const ts = quita(q.value).split(/\s+/).filter(Boolean);
    const z = selZona.value === '' ? null : Number(selZona.value);
    const tp = selTipo.value === '' ? null : Number(selTipo.value);
    const vt = verTengo.value;
    let vis = 0;
    for (const m of marcas) {
      const lo = tengo.has(m.id);
      m.on = (ts.length > 0 || on.has(m.cap)) && (!exactos.checked || m.e === 'e') && !(vt === 'falta' && lo) && !(vt === 'tengo' && !lo)
        && (z === null || m.cond === z) && (tp === null || m.tipo === tp) && ts.every((t) => m.t.includes(t));
      vis += m.on;
    }
    n.textContent = `${vis} ${vis === 1 ? 'punto' : 'puntos'} en el mapa${tengo.size ? ` · tienes ${tengo.size}` : ''}`;
    const tot = {}; const lo = {}; let tc = 0; let lc = 0;
    for (const m of marcas) {
      tot[m.cap] = (tot[m.cap] || 0) + 1;
      const t = tengo.has(m.id); if (t) lo[m.cap] = (lo[m.cap] || 0) + 1;
      if ((info_cap[m.cap] || {}).g === 'Coleccionables') { tc++; if (t) lc++; }
    }
    for (const k in smalls) if (smalls[k]) smalls[k].textContent = lo[k] ? `${lo[k]}/${tot[k]}` : total_cap[k];
    if (prog) { prog.hidden = !lc; prog.textContent = lc ? `Coleccionables: tienes ${lc} de ${tc} (${Math.round(lc / tc * 100)} %)` : ''; }
    if (pista) {
      const off = checks.filter((c) => c.dataset.g === 'Coleccionables' && !c.checked);
      pista.hidden = !off.length;
      if (off.length) pista.innerHTML = `${off.length} tipos de coleccionables apagados (${off.slice(0, 3).map((c) => esc(c.dataset.n)).join(', ')}${off.length > 3 ? '…' : ''}). <button type="button" data-pista-on>Mostrarlos</button>`;
    }
    guardaCapas();
    raiz.querySelectorAll('[data-grupo]').forEach((gr) => {
      const cs = [...gr.querySelectorAll('[data-cap]')];
      const act = cs.filter((c) => c.checked).length;
      gr.classList.toggle('mgp--on', act > 0);
      gr.querySelector('[data-ojo]').setAttribute('aria-pressed', act === cs.length ? 'true' : 'false');
    });
    programa();
  };
  if (pista) pista.addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-pista-on]')) return;
    checks.forEach((c) => { if (c.dataset.g === 'Coleccionables') c.checked = true; });
    filtra();
  });
  let esperaQ = 0;
  q.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { const b = sug.querySelector('[data-s]'); if (b) b.click(); }
    if (ev.key === 'Escape') { sug.hidden = true; }
  });
  q.addEventListener('input', () => { clearTimeout(esperaQ); esperaQ = setTimeout(() => { filtra(); sugiere(); }, 150); });
  [exactos, verTengo, selZona, selTipo, ...checks].forEach((el) => el.addEventListener('change', filtra));
  raiz.querySelectorAll('[data-todo]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.todo === '1';
    checks.forEach((c) => { c.checked = v; }); filtra();
  }));
  raiz.querySelectorAll('[data-ojo]').forEach((b) => b.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const cs = [...b.closest('[data-grupo]').querySelectorAll('[data-cap]')];
    const v = !cs.every((c) => c.checked);
    cs.forEach((c) => { c.checked = v; }); filtra();
  }));
  const abre = raiz.querySelector('[data-capas]');
  if (abre) abre.addEventListener('click', () => { const o = panel.classList.toggle('abierto'); abre.setAttribute('aria-expanded', o); });
  const cierraPanel = raiz.querySelector('[data-cerrar-panel]');
  if (cierraPanel) cierraPanel.addEventListener('click', () => { panel.classList.remove('abierto'); abre && abre.setAttribute('aria-expanded', 'false'); });

  /* ---------- capas recordadas y enlace de la vista ---------- */
  const guardaCapas = () => { try { localStorage.setItem('gd_capas', JSON.stringify(checks.filter((c) => c.checked).map((c) => c.dataset.cap))); } catch (e) { /* nada */ } };
  const aplicaCapas = (lista) => { const s = new Set(lista); checks.forEach((c) => { c.checked = s.has(c.dataset.cap); }); };
  const estadoUrl = () => {
    const cx = vb[0] + vb[2] / 2; const cy = vb[1] + vb[3] / 2;
    return `${location.origin}${location.pathname}#v=${cx.toFixed(0)},${cy.toFixed(0)},${vb[2].toFixed(0)}&c=${checks.filter((c) => c.checked).map((c) => c.dataset.cap).join('.')}`;
  };
  raiz.querySelector('[data-compartir]').addEventListener('click', () => copia(estadoUrl(), 'Enlace copiado: abre esta misma vista con tus capas.'));
  const leeEstado = () => {
    const h = location.hash.slice(1);
    if (!h.startsWith('v=')) return false;
    const mv = /v=(-?[\d.]+),(-?[\d.]+),([\d.]+)/.exec(h); const mc = /c=([^&]*)/.exec(h);
    if (mc) aplicaCapas(mc[1].split('.').filter(Boolean));
    filtra();
    if (mv) centra(Number(mv[1]), Number(mv[2]), Math.min(Math.max(Number(mv[3]), inicial[2] / 20), inicial[2] * 2));
    return true;
  };

  /* ---------- sugerencias del buscador ---------- */
  const sugiere = () => {
    const ts = quita(q.value).split(/\s+/).filter(Boolean);
    if (!ts.length) { sug.hidden = true; sug.innerHTML = ''; return; }
    const pt = [];
    for (let i = 0; i < marcas.length; i++) {
      if (!marcas[i].on) continue;
      const nm = quita(marcas[i].n);
      pt.push([nm.startsWith(ts[0]) ? 0 : nm.includes(' ' + ts[0]) ? 1 : 2, nm.length, i]);
    }
    pt.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const r = pt.slice(0, 8).map((x) => x[2]);
    sug.innerHTML = r.map((i) => `<li><button type="button" data-s="${i}"><span class="mapa__ico" style="--c:${(info_cap[marcas[i].cap] || {}).c}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${(info_cap[marcas[i].cap] || {}).gl}"/></svg></span>${esc(marcas[i].n)}<small>${esc((info_cap[marcas[i].cap] || {}).n || '')}${marcas[i].zona ? ' · ' + esc(marcas[i].zona) : ''}</small></button></li>`).join('')
      + (pt.length > 8 ? `<li class="mapa__mas">${pt.length - 8} resultados más: se ven todos en el mapa</li>` : '');
    sug.hidden = !r.length;
  };
  sug.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-s]');
    if (!b) return;
    const m = marcas[Number(b.dataset.s)];
    sug.hidden = true;
    centra(m.u, m.v, inicial[2] / 6); muestra(m);
    panel.classList.remove('abierto');
  });

  /* ---------- enlace directo #id ---------- */
  const ir = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const m = id && marcas.find((o) => o.id === id);
    if (!m) return;
    const c = checks.find((x) => x.dataset.cap === m.cap);
    if (c && !c.checked) { c.checked = true; }
    selZona.value = ''; selTipo.value = ''; verTengo.value = 'todo'; exactos.checked = false; q.value = '';
    filtra();
    centra(m.u, m.v, inicial[2] / 6); muestra(m);
  };
  addEventListener('hashchange', ir);

  /* ---------- carga de datos ---------- */
  const unelos = (d, x) => {
    const f = d.f.map((f) => ({
      id: f[0], cap: `f${f[1]}`, n: f[2], u: f[3], v: f[4], e: f[5], d: f[6], tipo: f[7], cond: f[8], url: f[9], zona: f[10] || '', ficha: true,
      g: d.grupos[f[7]] || d.listas[f[1]].n, ruta: raiz.dataset.raiz + d.listas[f[1]].ruta + '#' + encodeURIComponent(f[0]),
      t: quita(`${f[2]} ${f[6]} ${f[10] || ''} ${d.grupos[f[7]] || ''}`),
    }));
    const g = x ? x.f.map((f) => ({
      id: `x-${f[4]}`, cap: `x${f[0]}`, n: f[1], u: f[2], v: f[3], e: 'e', d: '', tipo: -2, cond: -1, url: `https://gta6map.io/#loc=${f[4]}`, zona: '', ficha: false,
      g: (info_cap[`x${f[0]}`] || {}).n || '', ruta: '', t: quita(`${f[1]} ${(info_cap[`x${f[0]}`] || {}).n || ''}`),
    })) : [];
    return f.concat(g);
  };
  const montaFiltros = (d) => {
    const nz = new Map(); const nt = new Map();
    d.f.forEach((f) => { nz.set(f[8], (nz.get(f[8]) || 0) + 1); nt.set(f[7], (nt.get(f[7]) || 0) + 1); });
    selZona.insertAdjacentHTML('beforeend', d.condados.map((c, i) => `<option value="${i}">${esc(c)} (${nz.get(i) || 0})</option>`).join('')
      + (nz.get(-1) ? `<option value="-1">Sin condado concreto (${nz.get(-1)})</option>` : ''));
    const porLista = new Map();
    d.grupos.forEach((g, i) => {
      const f0 = d.f.find((f) => f[7] === i);
      const ln = f0 ? d.listas[f0[1]].n : '';
      if (!porLista.has(ln)) porLista.set(ln, []);
      porLista.get(ln).push(`<option value="${i}">${esc(g.includes(' · ') ? g.split(' · ').slice(1).join(' · ') : g)} (${nt.get(i) || 0})</option>`);
    });
    selTipo.insertAdjacentHTML('beforeend', [...porLista].map(([ln, ops]) => `<optgroup label="${esc(ln)}">${ops.join('')}</optgroup>`).join(''));
  };
  /* ---------- 03/12: «solo esta capa», ir a una zona, progreso entre aparatos, atajos y pantalla completa ---------- */
  checks.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mc__solo'; b.textContent = 'Solo';
    b.setAttribute('aria-label', `Ver solo «${c.dataset.n}»`);
    b.addEventListener('click', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      checks.forEach((x) => { x.checked = x === c; }); filtra();
      avisa(`Solo se ve «${c.dataset.n}». «Mostrar todo» lo devuelve.`);
    });
    c.parentElement.appendChild(b);
  });
  const selIr = raiz.querySelector('[data-ir]');
  if (selIr) selIr.addEventListener('change', () => {
    if (!selIr.value) return;
    const [u, v, w] = selIr.value.split(',').map(Number);
    centra(u, v, w); muestra(null);
    panel.classList.remove('abierto');
    selIr.value = '';
  });
  // siguiente punto de la misma capa que aún no tienes, el más cercano
  const siguiente = (m) => {
    let mejor = null; let bd = 1e18;
    for (const o of marcas) {
      if (o === m || o.cap !== m.cap || tengo.has(o.id) || !o.on) continue;
      const d = Math.hypot(o.u - m.u, o.v - m.v);
      if (d < bd) { bd = d; mejor = o; }
    }
    return mejor;
  };
  // código de progreso: «GD1.» + ids comprimidos (deflate) en base64url; «GD0.» sin comprimir si el navegador no puede
  const b64 = (bytes) => { let s = ''; bytes.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const deb64 = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (ch) => ch.charCodeAt(0)); };
  const pasa = async (bytes, Clase, modo) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Clase(modo))).arrayBuffer());
  const aCodigo = async (ids) => {
    const plano = new TextEncoder().encode(ids.join('\n'));
    if (window.CompressionStream) { try { return 'GD1.' + b64(await pasa(plano, CompressionStream, 'deflate-raw')); } catch (e) { /* sin comprimir */ } }
    return 'GD0.' + b64(plano);
  };
  const deCodigo = async (cod) => {
    const t = cod.trim().replace(/\s+/g, '');
    const m = /^GD([01])\.([A-Za-z0-9_-]+)$/.exec(t);
    if (!m) throw new Error('formato');
    let bytes = deb64(m[2]);
    if (m[1] === '1') bytes = await pasa(bytes, DecompressionStream, 'deflate-raw');
    return new TextDecoder().decode(bytes).split('\n').filter(Boolean);
  };
  const bExp = raiz.querySelector('[data-exporta]');
  if (bExp) bExp.addEventListener('click', async () => {
    if (!tengo.size) { avisa('Aún no has marcado nada como «Ya lo tengo».'); return; }
    const cod = await aCodigo([...tengo]);
    copia(cod, `Código copiado (${tengo.size} puntos). Pégalo en el mapa del otro aparato.`);
  });
  raiz.querySelectorAll('[data-importa]').forEach((b) => b.addEventListener('click', async () => {
    const caja = raiz.querySelector('[data-cod]');
    let ids;
    try { ids = await deCodigo(caja.value); } catch (e) { avisa('Ese código no vale: cópialo entero, empieza por «GD».'); return; }
    const validos = new Set(marcas.map((o) => o.id));
    const buenos = ids.filter((id) => validos.has(id));
    if (b.dataset.importa === 'pon') tengo = new Set(buenos); else buenos.forEach((id) => tengo.add(id));
    guarda(); filtra(); if (elegida) muestra(elegida);
    caja.value = '';
    avisa(`Progreso cargado: ${buenos.length} puntos${ids.length > buenos.length ? ` (${ids.length - buenos.length} ya no existen en el mapa)` : ''}.`);
  }));
  addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (ev.key === '/') { ev.preventDefault(); panel.classList.add('abierto'); q.focus(); return; }
    if (ev.key === 'Escape' && elegida) { muestra(null); return; }
    if (!elegida) return;
    if (ev.key === 'f' || ev.key === 'F') { const b = info.querySelector('.mapa__tengo'); if (b) b.click(); }
    if (ev.key === 'n' || ev.key === 'N') { const s = siguiente(elegida); if (s) ve(s); else avisa('No te falta ningún otro punto de esta capa a la vista.'); }
  });
  const bPant = raiz.querySelector('[data-pantalla]');
  const app = raiz.querySelector('.mapa__app');
  if (bPant && app && app.requestFullscreen && document.fullscreenEnabled) {
    bPant.hidden = false;
    bPant.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else app.requestFullscreen().catch(() => {}); });
    document.addEventListener('fullscreenchange', () => { bPant.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; setTimeout(pon, 60); });
  }

  const pideJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const vias = raiz.querySelector('[data-vias]');
  if (vias && raiz.dataset.vias) fetch(raiz.dataset.vias).then((r) => (r.ok ? r.text() : '')).then((t) => { vias.innerHTML = t; }).catch(() => {});
  Promise.all([pideJson(raiz.dataset.src), pideJson(raiz.dataset.srcX).catch(() => null)]).then(([d, x]) => {
    datos = d;
    montaFiltros(d);
    marcas = unelos(d, x);
    let g = null; try { g = JSON.parse(localStorage.getItem('gd_capas') || 'null'); } catch (e) { g = null; }
    if (Array.isArray(g) && g.length && !location.hash) aplicaCapas(g);
    todo(); filtra();
    if (!leeEstado()) ir();
  }).catch(() => { n.textContent = 'No se ha podido cargar el mapa. Recarga la página.'; });
})();
