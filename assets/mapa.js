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

  /* ---------- vista: zoom y arrastre ---------- */
  const proporcion = () => (svg.clientHeight || 600) / (svg.clientWidth || 800);
  const programa = () => { if (!pendiente) pendiente = requestAnimationFrame(() => { pendiente = 0; dibuja(); }); };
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
  };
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
      + `<button type="button" class="btn mapa__tengo" aria-pressed="${lo}">${lo ? 'Lo tengo' : 'Ya lo tengo'}</button></p>`;
    info.hidden = false;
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
    raiz.querySelectorAll('[data-grupo]').forEach((gr) => {
      const cs = [...gr.querySelectorAll('[data-cap]')];
      const act = cs.filter((c) => c.checked).length;
      gr.classList.toggle('mgp--on', act > 0);
      gr.querySelector('[data-ojo]').setAttribute('aria-pressed', act === cs.length ? 'true' : 'false');
    });
    programa();
  };
  let esperaQ = 0;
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

  /* ---------- sugerencias del buscador ---------- */
  const sugiere = () => {
    const ts = quita(q.value).split(/\s+/).filter(Boolean);
    if (!ts.length) { sug.hidden = true; sug.innerHTML = ''; return; }
    const r = [];
    for (let i = 0; i < marcas.length && r.length < 8; i++) if (marcas[i].on) r.push(i);
    sug.innerHTML = r.map((i) => `<li><button type="button" data-s="${i}"><span class="mapa__ico" style="--c:${(info_cap[marcas[i].cap] || {}).c}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${(info_cap[marcas[i].cap] || {}).gl}"/></svg></span>${esc(marcas[i].n)}<small>${esc((info_cap[marcas[i].cap] || {}).n || '')}</small></button></li>`).join('');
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
  const pideJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const vias = raiz.querySelector('[data-vias]');
  if (vias && raiz.dataset.vias) fetch(raiz.dataset.vias).then((r) => (r.ok ? r.text() : '')).then((t) => { vias.innerHTML = t; }).catch(() => {});
  Promise.all([pideJson(raiz.dataset.src), pideJson(raiz.dataset.srcX).catch(() => null)]).then(([d, x]) => {
    datos = d;
    montaFiltros(d);
    marcas = unelos(d, x);
    todo(); filtra(); ir();
  }).catch(() => { n.textContent = 'No se ha podido cargar el mapa. Recarga la página.'; });
})();
