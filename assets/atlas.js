/* ---------- buscador (25/11): sin servicios externos, todo en el navegador */
(() => {
  'use strict';
  const quita = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const VACIAS = new Set('el la los las lo de del al en y o u a un una unos unas por para con sin que como donde estan esta son es se mi tu su todos todas todo toda hay ver quiero buscar encontrar cuales cual cuantos cuantas'.split(' '));
  const SIN = { cromo: ['carta', 'coleccion'], cromos: ['cartas', 'coleccion'], carta: ['cromo'], cartas: ['cromos'], bichos: ['animales'], bicho: ['animal'], fauna: ['animales'], coche: ['vehiculo', 'coches'], coches: ['vehiculos'], carro: ['coche'], auto: ['coche'], vehiculos: ['coches'], moto: ['motos'], avion: ['aviones'], barco: ['barcos'], heli: ['helicoptero'], dinero: ['dolares', 'efectivo'], pasta: ['dinero'], logro: ['trofeo'], logros: ['trofeos'], platino: ['trofeo'], flamenco: ['flamencos'], coleccionable: ['coleccionables', 'coleccion'], secreto: ['secretos', 'easter'], secretos: ['easter', 'eggs'], truco: ['trucos', 'codigos'], tanque: ['bunker'], pajaro: ['ave', 'aves'], pajaros: ['aves'], pez: ['peces'], peces: ['pez'], perro: ['perros'], gato: ['gatos'] };
  const terminos = (q) => quita(q).split(/[^a-z0-9ñ]+/).filter((t) => t && !VACIAS.has(t) && (t.length > 1 || /\d/.test(t)));
  const alternativas = (t) => [t, ...(SIN[t] || [])];

  // 1) Caja de búsqueda global: capítulos, apartados, artículos, animales y vehículos.
  document.querySelectorAll('[data-buscar]').forEach((caja) => {
    const entrada = caja.querySelector('input');
    const lista = caja.querySelector('[data-resultados]');
    const estado = caja.querySelector('[data-estado]');
    const borrar = caja.querySelector('[data-limpiar]');
    const raiz = caja.dataset.raiz || './';
    let indice = null;
    let cargando = null;
    const cargar = () => cargando || (cargando = fetch(caja.dataset.idx).then((r) => r.json()).then((j) => {
      indice = j.map((x) => ({ ...x, nt: quita(x.t), nx: quita(x.x + ' ' + x.k) }));
    }).catch(() => { estado.textContent = 'No se pudo cargar el buscador. Recarga la página.'; }));
    const puntua = (x, ts) => {
      let total = 0;
      for (const t of ts) {
        let mejor = 0;
        for (const a of alternativas(t)) {
          if (x.nt.includes(a)) mejor = Math.max(mejor, x.nt.startsWith(a) || x.nt.includes(' ' + a) ? 12 : 8);
          else if (x.nx.includes(a)) mejor = Math.max(mejor, 3);
        }
        if (!mejor) return 0;
        total += mejor;
      }
      if (/^(Lista|Buscador|Código)/.test(x.k)) total += 2; // las listas completas, por delante en empates
      return total;
    };
    const pinta = (res) => {
      lista.replaceChildren(...res.map((x) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = raiz + x.u;
        const k = document.createElement('span'); k.className = 'busca__k'; k.textContent = x.k;
        const t = document.createElement('span'); t.className = 'busca__t'; t.textContent = x.t;
        a.append(k, t);
        if (x.x) { const d = document.createElement('span'); d.className = 'busca__x'; d.textContent = x.x.length > 150 ? x.x.slice(0, 150).replace(/\s\S*$/, '') + '…' : x.x; a.append(d); }
        li.append(a);
        return li;
      }));
    };
    const busca = async () => {
      const q = entrada.value;
      borrar.hidden = !q;
      const ts = terminos(q);
      if (!ts.length) { lista.replaceChildren(); estado.textContent = q.trim() ? 'Escribe alguna palabra más concreta.' : ''; return; }
      await cargar();
      if (!indice || entrada.value !== q) return;
      let res = indice.map((x) => ({ x, p: puntua(x, ts) })).filter((r) => r.p > 0).sort((a, b) => b.p - a.p).map((r) => r.x);
      let parcial = false;
      if (!res.length && ts.length > 1) {
        // sin coincidencia con todas las palabras: enseña lo que acierta con alguna, mejor que nada
        res = indice.map((x) => ({ x, p: Math.max(...ts.map((t) => puntua(x, [t]))) })).filter((r) => r.p > 0).sort((a, b) => b.p - a.p).map((r) => r.x);
        parcial = res.length > 0;
      }
      estado.textContent = res.length ? `${res.length > 30 ? 'Más de 30' : res.length} resultado${res.length === 1 ? '' : 's'}${parcial ? ' (coinciden con alguna de tus palabras)' : ''}` : 'Sin resultados. Prueba con otra palabra: «tanque», «cartas», «animales»…';
      pinta(res.slice(0, caja.closest('.paso') ? 6 : 30));
    };
    let t0;
    entrada.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(busca, 120); });
    entrada.addEventListener('focus', cargar, { once: true });
    borrar.addEventListener('click', () => { entrada.value = ''; busca(); entrada.focus(); });
    const q0 = new URLSearchParams(location.search).get('q');
    if (q0 && caja.closest('.p-buscar')) { entrada.value = q0; busca(); }
  });

  // 2) Catálogos (animales, vehículos, listas): filtro por texto, grupo y zona sobre fichas ya escritas en el HTML.
  //    Se enseñan de 24 en 24 para que la página no sea interminable; sin JavaScript se ven todas.
  document.querySelectorAll('[data-cat]').forEach((cat) => {
    const fichas = [...cat.querySelectorAll('.ficha')].map((li) => ({ li, t: quita(li.textContent), g: li.dataset.g, s: li.dataset.s }));
    const q = cat.querySelector('[data-q]');
    const sel = cat.querySelector('select[data-s]');
    const gsel = cat.querySelector('select[data-gs]');
    const chips = [...cat.querySelectorAll('.chip[data-g]')];
    const n = cat.querySelector('[data-n]');
    const vacio = cat.querySelector('[data-vacio]');
    const mas = cat.querySelector('[data-mas]');
    const sufijo = n.textContent.replace(/^\d+ /, '');
    // 06/12: «Ya lo tengo» compartido con el mapa (misma clave gd_tengo y mismos ids)
    let tengo = new Set();
    try { tengo = new Set(JSON.parse(localStorage.getItem('gd_tengo') || '[]')); } catch (e) { /* sin almacenamiento */ }
    const guarda = () => { try { localStorage.setItem('gd_tengo', JSON.stringify([...tengo])); } catch (e) { /* nada */ } };
    const falta = cat.querySelector('[data-falta]');
    const llevas = cat.querySelector('[data-llevas]');
    const barraL = cat.querySelector('[data-llevas-b]');
    const marca = (f) => {
      const b = f.li.querySelector('[data-tengo]');
      const si = tengo.has(f.li.id);
      f.li.classList.toggle('es-tengo', si);
      if (b) { b.setAttribute('aria-pressed', String(si)); b.textContent = si ? 'Lo tengo ✓' : 'Ya lo tengo'; }
    };
    const cuenta = () => {
      const k = fichas.filter((f) => tengo.has(f.li.id)).length;
      if (llevas) llevas.textContent = `Llevas ${k} de ${fichas.length}`;
      if (barraL) barraL.style.width = `${fichas.length ? Math.round(100 * k / fichas.length) : 0}%`;
    };
    const PASO = 24;
    let grupo = '';
    let limite = PASO;
    let coinciden = [];
    const pinta = () => {
      const visibles = new Set(coinciden.slice(0, limite));
      for (const f of fichas) f.li.hidden = !visibles.has(f);
      const quedan = coinciden.length - visibles.size;
      if (mas) {
        mas.hidden = quedan <= 0;
        mas.textContent = `Mostrar ${Math.min(PASO, quedan)} más (quedan ${quedan})`;
      }
    };
    const aplica = (reinicia = true) => {
      const ts = terminos(q.value);
      const z = sel ? sel.value : '';
      if (gsel) grupo = gsel.value;
      coinciden = fichas.filter((f) => (!falta || !falta.checked || !tengo.has(f.li.id)) && (!grupo || f.g === grupo) && (!z || f.s.split('|').includes(z)) && ts.every((t) => alternativas(t).some((a) => f.t.includes(a))));
      if (reinicia) limite = PASO;
      n.textContent = coinciden.length === fichas.length ? `${coinciden.length} ${sufijo}` : `${coinciden.length} de ${fichas.length} ${sufijo}`;
      vacio.hidden = coinciden.length > 0;
      pinta();
    };
    let espera = 0; // 29/11: filtra 150 ms después de la última tecla, no en cada una
    q.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(aplica, 150); });
    if (sel) sel.addEventListener('change', () => aplica());
    if (gsel) gsel.addEventListener('change', () => aplica());
    chips.forEach((c) => c.addEventListener('click', () => {
      grupo = c.dataset.g;
      chips.forEach((o) => o.setAttribute('aria-pressed', String(o === c)));
      aplica();
    }));
    if (mas) mas.addEventListener('click', () => { limite += PASO; pinta(); });
    if (falta) falta.addEventListener('change', () => aplica());
    cat.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-tengo]');
      if (!b) return;
      const f = fichas.find((x) => x.li.id === b.dataset.tengo);
      if (!f) return;
      if (tengo.has(f.li.id)) tengo.delete(f.li.id); else tengo.add(f.li.id);
      guarda(); marca(f); cuenta();
    });
    fichas.forEach(marca);
    cuenta();
    // enlace directo a una ficha (#id): se abre aunque haya filtros o quede más abajo del límite
    const ir = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const i = id ? coinciden.findIndex((x) => x.li.id === id) : -1;
      if (i >= 0) { limite = Math.max(limite, i + 1); pinta(); fichas.find((x) => x.li.id === id).li.scrollIntoView({ block: 'center' }); }
    };
    addEventListener('hashchange', ir);
    aplica();
    ir();
  });
  // 3) (06/12) Progreso del jugador en la portada y en «Coleccionables»: cuántas tiene de cada lista (mismo gd_tengo que el mapa).
  //    Solo pide assets/listas_ids.json si hay algo marcado.
  const tarjetasL = [...document.querySelectorAll('[data-lista]')];
  const sigue = document.querySelector('[data-sigue]');
  if (tarjetasL.length || sigue) {
    let mias = [];
    try { mias = JSON.parse(localStorage.getItem('gd_tengo') || '[]'); } catch (e) { /* sin almacenamiento */ }
    if (mias.length) {
      const set = new Set(mias);
      if (sigue) {
        sigue.hidden = false;
        const t = sigue.querySelector('[data-sigue-t]');
        if (t) t.textContent = `Llevas ${mias.length} ${mias.length === 1 ? 'cosa marcada' : 'cosas marcadas'}`;
      }
      const raiz = document.querySelector('.brand') ? document.querySelector('.brand').getAttribute('href') : './';
      if (tarjetasL.length) {
        fetch(`${raiz.replace(/\/?$/, '/')}assets/listas_ids.json`).then((r) => r.json()).then((ids) => {
          for (const a of tarjetasL) {
            const lista = ids[a.dataset.lista] || [];
            const k = lista.filter((id) => set.has(id)).length;
            if (!k) continue;
            const yo = a.querySelector('[data-yo]');
            const b = a.querySelector('[data-yo-b]');
            if (yo) { yo.hidden = false; yo.textContent = `Tú: ${k} de ${lista.length}`; }
            if (b) b.style.width = `${Math.round(100 * k / (lista.length || 1))}%`;
          }
        }).catch(() => { /* sin progreso visible */ });
      }
    }
  }
})();

/* ---------- tema atlas: copiar códigos y filtro de /codigos/ */
(() => {
  'use strict';
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-copia]');
    if (!b) return;
    const r = b.querySelector('.cod__c');
    try { await navigator.clipboard.writeText(b.dataset.copia); r.textContent = 'Copiado'; } catch (e) { r.textContent = 'No se pudo'; }
    b.classList.add('es-ok');
    clearTimeout(b._t);
    b._t = setTimeout(() => { r.textContent = 'Copiar'; b.classList.remove('es-ok'); }, 1600);
  });
  const caja = document.querySelector('[data-codigos]');
  if (!caja) return;
  const quita = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = caja.querySelector('[data-q]');
  const bts = [...caja.querySelectorAll('[data-f]')];
  const estado = caja.querySelector('[data-estado]');
  const grupos = [...caja.querySelectorAll('[data-grupo-c]')].map((el) => ({
    el, id: el.dataset.grupoC, nom: quita(el.querySelector('h2').textContent),
    filas: [...el.querySelectorAll('.fila')].map((f) => ({ f, t: quita(f.textContent), c: f.querySelector('[data-copia]').dataset.copia, s: f.querySelector('h3').textContent })),
  }));
  let sel = '', num = '';
  const aplica = () => {
    const ts = quita(q.value).split(/\s+/).filter(Boolean).map((t) => (t.length > 4 ? t.replace(/s$/, '') : t));
    let n = 0;
    grupos.forEach((g) => {
      let k = 0;
      g.filas.forEach((x) => {
        const si = (!num || x.c.startsWith(num)) && (!sel || sel === g.id) && ts.every((t) => x.t.includes(t) || g.nom.includes(t));
        x.f.hidden = !si; if (si) k += 1;
      });
      g.el.hidden = !k; n += k;
    });
    caja.querySelector('[data-vacio]').hidden = n > 0;
    estado.textContent = `${n} códigos`;
  };
  // teclado de la caja fuerte
  const te = caja.querySelector('[data-caja]');
  if (te) {
    const v = te.querySelector('[data-num]'), si = te.querySelector('[data-sitio]'), todas = grupos.flatMap((g) => g.filas);
    const muestra = () => {
      const h = todas.filter((x) => x.c.startsWith(num)), ex = todas.find((x) => x.c === num);
      v.textContent = num; si.textContent = !num ? '¿De dónde es tu código?' : ex ? ex.s : h.length ? `${h.length} ${h.length === 1 ? 'código empieza' : 'códigos empiezan'} así` : 'No es un código fijo';
    };
    const pulsa = (k) => {
      const b = te.querySelector(`[data-t="${k}"]`); b.classList.add('es-pulsa'); setTimeout(() => b.classList.remove('es-pulsa'), 130);
      if (k === 'c') num = ''; else if (k === 'ok') { const x = todas.find((y) => y.c === num); if (x) { x.f.querySelector('[data-copia]').click(); si.textContent = 'Copiado'; } else si.textContent = 'Teclea un código entero'; return; } else if (num.length < 6) num += k;
      muestra(); aplica();
    };
    te.addEventListener('click', (ev) => { const b = ev.target.closest('[data-t]'); if (b) pulsa(b.dataset.t); });
    te.addEventListener('keydown', (ev) => { if (/^[0-9]$/.test(ev.key)) pulsa(ev.key); else if (ev.key === 'Backspace') { num = num.slice(0, -1); muestra(); aplica(); } });
  }
  q.addEventListener('input', aplica);
  bts.forEach((b) => b.addEventListener('click', () => {
    sel = b.dataset.f;
    bts.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    aplica();
  }));
})();
/* ---------- portada: vuelo sobre Leonida en 3D (WebGL2, sin librerías).
   Costa, carreteras y puntos salen de nuestro mapa; edificios, árboles y tráfico son decorado. Datos: Leonida_noche/web3d/prep_web.py */
(() => {
  'use strict';
  const caja = document.querySelector('[data-vuelo]');
  if (!caja) return;
  const cv = caja.querySelector('canvas'), raiz = caja.dataset.src;
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;   // sin 3D se queda la imagen, con los textos y los códigos en lista
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = matchMedia('(max-width: 899px)');
  const X0 = 495, Z0 = 700, doc = document.documentElement;

  // Paradas: ojo (u, v, altura), mira (u, v, altura), focal, noche, radio de sombra
  const TOMAS = {
    inicio: { o: [905, 935, 66], m: [724, 712, 3], f: 40, n: 0, r: 150, mo: [905, 915, 92], mf: 46 },
    joyerias: { o: [585, 940, 62], m: [742, 756, 0], f: 40, n: .55, r: 160, mo: [560, 965, 105], mm: [735, 740, 0], mf: 46 },
    gellhorn: { o: [286, 580, 30], m: [309, 476, 0], f: 38, n: .8, r: 78, mo: [288, 592, 48], mm: [308, 478, 0], mf: 42 },
    bunker: { o: [775, 497, 22], m: [736, 446, 0], f: 38, n: 1, r: 70, mo: [785, 515, 38], mf: 42 },
    mapa: { o: [660, 1440, 690], m: [505, 730, 0], f: 40, n: .95, r: 330, mo: [560, 1500, 960], mf: 48 },
  };

  // ---- matrices
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const uni = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mult = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) { let s = 0; for (let k = 0; k < 4; k += 1) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
  const mira = (o, m) => { const z = uni(resta(o, m)), x = uni(cruz([0, 1, 0], z)), y = cruz(z, x); return { v: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -pto(x, o), -pto(y, o), -pto(z, o), 1]), x, y, z }; };
  const persp = (f, a, n, l, sx, sy) => new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]);
  const orto = (r, p) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / p, 0, 0, 0, 0, 1]);
  const mez = (a, b, t) => a + (b - a) * t;
  const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  // ---- sombreadores
  const COMUN = `#version 300 es
precision highp float; precision highp sampler2DShadow;
uniform mat4 VP, LVP; uniform vec3 eye, L; uniform float N, T, sb; uniform sampler2D datos, suelo, urbano; uniform sampler2DShadow som; uniform vec2 px;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ru(p)*.5+ru(p*2.03+7.)*.25+ru(p*4.1+3.)*.15+ru(p*8.3)*.1; }
vec2 uvm(vec2 p){ return (p+vec2(405.5,600.5))/vec2(810.,1200.); }
float alt(vec2 p){ float r=textureLod(datos,uvm(p),0.).r; return r*r*40.; }
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
vec3 solc(){ return mix(vec3(2.9,1.72,.92),vec3(.115,.18,.36),smoothstep(.0,.62,N)); }
vec3 ambi(float y){ return mix(mix(vec3(.30,.24,.27),vec3(.50,.52,.70),y),mix(vec3(.016,.017,.036),vec3(.026,.041,.10),y),smoothstep(.0,.75,N)); }
vec3 cielo(vec3 d){
  float y=max(d.y,0.), s=max(dot(d,normalize(vec3(-.93,.05,-.36))),0.); float n=smoothstep(0.,.8,N);
  vec3 a=mix(vec3(.80,.33,.20),vec3(.42,.24,.38),smoothstep(0.,.15,y)); a=mix(a,vec3(.085,.13,.36),smoothstep(.07,.55,y)); a+=vec3(.75,.22,.04)*pow(s,6.)*exp(-y*7.);
  vec3 b=mix(vec3(.085,.055,.125),vec3(.016,.024,.066),smoothstep(0.,.24,y)); b=mix(b,vec3(.004,.007,.024),smoothstep(.2,.9,y)); b+=vec3(.30,.07,.10)*pow(s,3.)*exp(-y*13.)*(1.-smoothstep(.75,1.,N)*.65);
  return mix(a,b,n); }
vec3 fin(vec3 c,vec3 p){
  vec3 v=p-eye; float d=length(v); float k=mix(.00036,.00040,N); float f=1.-exp(-max(d-60.,0.)*k*exp(-max(p.y,0.)*.012)); vec3 dir=v/d; dir.y=max(dir.y,.015); c=mix(c,cielo(dir),clamp(f,0.,.9)); return c; }
float sombra(vec3 p,vec3 n){ vec4 q=LVP*vec4(p+n*.06,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; s.z-=sb; vec2 e=1./vec2(textureSize(som,0)); float r=0.;
  r+=texture(som,s+vec3(-.7*e.x,-.4*e.y,0.)); r+=texture(som,s+vec3(.7*e.x,-.7*e.y,0.)); r+=texture(som,s+vec3(-.4*e.x,.8*e.y,0.)); r+=texture(som,s+vec3(.6*e.x,.5*e.y,0.)); r*=.25;
  float b=max(abs(q.x),abs(q.y)); return mix(r,1.,smoothstep(.85,1.,b)); }
`;
  const SOLO_F = `vec3 tono(vec3 c){ c*=mix(1.02,1.5,N); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h1(gl_FragCoord.xy+fract(T))-.5)*.012; return c; }
`;
  const FS = {
    cielo: [`out vec2 q; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,.99999,1.); }`,
      `in vec2 q; out vec4 o; uniform vec3 cx,cy,cz; uniform vec4 lente; void main(){ vec3 d=normalize(cx*(q.x+lente.z)*lente.x+cy*(q.y+lente.w)*lente.y-cz); vec3 c=cielo(d);
       if(d.y>0.){ vec2 p=d.xz/(d.y+.12); float nu=smoothstep(.48,.78,fb(p*vec2(.9,1.7)+vec2(T*.004,0.)))*smoothstep(.0,.12,d.y)*(1.-smoothstep(.45,.9,d.y)); vec3 cn=mix(vec3(1.1,.42,.30),vec3(.055,.045,.095),smoothstep(0.,.75,N)); c=mix(c,cn,nu*.6);
         vec2 g=vec2(atan(d.x,d.z)*180.,d.y*220.); vec2 i=floor(g); float e=h1(i); vec2 f=fract(g)-.5; c+=step(.986,e)*exp(-dot(f,f)*26.)*(e-.98)*60.*smoothstep(.6,1.,N)*smoothstep(.05,.3,d.y)*(1.-nu); }
       o=vec4(tono(c),1.); }`],
    suelo: [`layout(location=0) in vec2 a; out vec3 w; void main(){ w=vec3(a.x,0.,a.y); if(abs(a.x)<405.&&abs(a.y)<600.) w.y=alt(a); gl_Position=VP*vec4(w,1.); }`,
      `in vec3 w; out vec4 o;
float ola(vec2 p){ return fb(p*.55+vec2(T*.11,T*.05))+fb(p*1.3-vec2(T*.13,-T*.09))*.45; }
void main(){ vec2 uv=uvm(w.xz); vec3 dt=texture(datos,uv).rgb; float sd=(dt.g-.5)*24.; float fw=max(fwidth(sd),.02); vec3 V=normalize(eye-w); float dis=length(eye-w); vec3 tx=lin(texture(suelo,uv).rgb); float bor=step(abs(w.x),405.)*step(abs(w.z),600.); vec3 c;
  float sdr=sd+(ru(w.xz*1.3)-.5)*.5; float tierra=smoothstep(-fw,fw,sdr)*bor;
  vec3 ct=vec3(0.),ca=vec3(0.);
  if(tierra>0.){ float ur=smoothstep(.35,.65,texture(urbano,uv).r); float e=.9; vec3 n=normalize(vec3(alt(w.xz-vec2(e,0.))-alt(w.xz+vec2(e,0.)),2.*e,alt(w.xz-vec2(0.,e))-alt(w.xz+vec2(0.,e))));
    float de=1.-smoothstep(120.,520.,dis); float gr=ru(w.xz*2.7)*.6+ru(w.xz*6.1)*.4; n=normalize(n+vec3(ru(w.xz*1.9)-.5,0.,ru(w.xz*1.9+9.)-.5)*(1.-ur)*.9);
    vec3 al=tx*mix(1.15,mix(.62,1.55,gr),de*(1.-ur)); al=mix(al,vec3(.60,.47,.31),smoothstep(1.7,.5,sdr)*.85);
    vec2 g=w.xz+vec2(405.,600.); vec2 c1=vec2(7.,5.); vec2 l=abs(fract(g/c1+.5)-.5)*c1; vec2 fl=max(fwidth(g),vec2(.01)); vec2 ca2=1.-smoothstep(vec2(.36)-fl*.5,vec2(.36)+fl*.5,l); vec2 ac=1.-smoothstep(vec2(.55)-fl*.5,vec2(.55)+fl*.5,l); float le=smoothstep(3.,.9,max(fl.x,fl.y)); float calle=mix(.24,max(ca2.x,ca2.y),le), acera=mix(.3,max(ac.x,ac.y),le);
    float man=h1(floor(g/c1+.0)); vec3 parc=mix(vec3(.30,.31,.27),vec3(.16,.23,.09),smoothstep(.35,.6,gr*.6+man*.4)); vec3 cu=mix(parc,vec3(.44,.42,.39),acera); cu=mix(cu,vec3(.085,.088,.1),calle);
    float dash=(step(l.x,.035)*step(.5,fract(g.y*1.4))*step(.6,l.y)+step(l.y,.035)*step(.5,fract(g.x*1.4))*step(.6,l.x))*smoothstep(.14,.04,max(fl.x,fl.y)); cu+=dash*.35; al=mix(al,cu,ur);
    float s=sombra(w,vec3(0.,1.,0.)); ct=al*(solc()*max(dot(n,L),0.)*s+ambi(n.y*.5+.5));
    vec2 fa=vec2(fract(g.x/1.75)-.5,fract(g.y/1.25)-.5)*vec2(1.75,1.25); float po=max(exp(-dot(vec2(fa.x,l.y-.45),vec2(fa.x,l.y-.45))*9.),exp(-dot(vec2(l.x-.45,fa.y),vec2(l.x-.45,fa.y))*9.)); po=mix(.13,po,smoothstep(1.1,.35,max(fl.x,fl.y)));
    float en=smoothstep(.22,.62,N); ct+=ur*en*vec3(1.,.50,.17)*po*(.35+.9*dt.b)*(cu*2.4+.10); ct+=al*vec3(1.,.55,.25)*dt.b*en*.22; }
  if(tierra<1.){ float k=1./(1.+dis*.011); vec2 p=w.xz; float e=.18; float o0=ola(p); vec3 n=normalize(vec3((o0-ola(p+vec2(e,0.)))*1.5*k,1.,(o0-ola(p+vec2(0.,e)))*1.5*k)); 
    vec3 hondo=mix(tx*vec3(.9,1.05,1.1),tx*vec3(1.,1.15,1.1),smoothstep(-9.,-1.,sd)); hondo*=.85+.3*fb(p*.06); float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y)+.01; float s=sombra(vec3(p.x,.05,p.y),vec3(0.,1.,0.));
    ca=hondo*(solc()*max(L.y,0.)*1.5*mix(.45,1.,s)+ambi(1.)*1.1); ca=mix(ca,cielo(normalize(R)),clamp(fr*.85,0.,.72)); float g=pow(max(dot(normalize(R),L),0.),260.); ca+=solc()*g*3.2*s;
    float en=smoothstep(.25,.7,N); vec2 dv=normalize(w.xz-eye.xz); float lu=0.; float jt=ru(p*vec2(2.6))*2.; for(int i=1;i<6;i++) lu+=texture(datos,uvm(p+dv*(float(i)*3.2+jt)+n.xz*9.)).b*step(.5,texture(datos,uvm(p+dv*(float(i)*3.2+jt))).g)*(1.05-float(i)*.16); float ch=smoothstep(.45,.95,ru(p*vec2(1.6)+n.xz*7.)); ca+=vec3(1.,.50,.20)*lu*(.10+.42*ch)*en*bor;
    ca+=vec3(0.,.10,.115)*smoothstep(-5.,0.,sd)*en*.30;
    float es=smoothstep(.55,.0,abs(sdr+.35+sin(T*.7+ru(p*.4)*7.)*.22))*smoothstep(.35,.7,ru(p*2.2+T*.12)); ca+=es*(solc()*.28*s+ambi(1.)*.6)*bor; }
  c=mix(ca,ct,tierra); o=vec4(tono(fin(c,w)),1.); }`],
    via: [`layout(location=0) in vec3 p; layout(location=1) in vec3 e; out vec3 w; out vec3 q; void main(){ w=vec3(p.x,p.z,p.y)/vec3(32.,256.,32.); q=vec3(e.x,e.y/32.,e.z); gl_Position=VP*vec4(w,1.); gl_Position.z-=.00012*gl_Position.w; }`,
      `in vec3 w; in vec3 q; out vec4 o; void main(){ float a=abs(q.x), f=max(fwidth(q.x),.001), cu=1.-smoothstep(.667-f,.667+f,a), en=smoothstep(.2,.6,N); float ln=step(1.5,q.z);
       vec3 al=mix(vec3(.30,.28,.26),vec3(.115,.115,.125),ln*.75); float ra=smoothstep(.05+f,.05,a)*step(.45,fract(q.y*.8))*ln*smoothstep(.25,.05,f); al=mix(al,vec3(.75,.68,.5),ra); al=mix(al,vec3(.55),smoothstep(.06+f,.03,abs(a-.6))*ln*.6*smoothstep(.3,.08,f));
       float s=sombra(w,vec3(0.,1.,0.)); vec3 c=al*(solc()*max(L.y,0.)*s+ambi(1.));
       float fq=fwidth(q.y); float fa=mix(.42,exp(-pow((fract(q.y/2.2)-.5)*2.2,2.)*2.6),smoothstep(1.6,.5,fq)); float hal=exp(-a*a*3.2); c+=vec3(1.,.47,.15)*en*(cu*(.05+fa*.62)*(.45+.22*q.z)); 
       vec3 g=vec3(1.,.42,.12)*en*fa*hal*.34; float op=cu; vec3 r=fin(c,w); o=vec4(tono(mix(g,r,cu)),max(op,en*fa*hal*(1.-smoothstep(.75,1.,a))*.5)); if(o.a<.01) discard; }`],
    edif: [`layout(location=0) in vec3 v; layout(location=1) in vec3 p; layout(location=2) in vec4 d; layout(location=3) in float t; out vec3 w; out vec3 k; flat out vec4 i; flat out vec3 dm;
       void main(){ vec3 m=vec3(d.x,d.z,d.y)/1000.; float s=d.w/30000.; vec3 q=v; if(q.y>1.5){ q.y=1.; if(t<.5) q.xz*=mix(vec2(.62),vec2(.05),step(m.xz,m.zx)); } else if(q.y>.5) q.y=t<.5?.6:1.; vec3 b=vec3(p.x/32.,p.z/256.-.12*step(t,2.5),p.y/32.); w=b+vec3(q.x*m.x,q.y*m.y+step(q.y,.01)*0.,q.z*m.z); k=vec3(q.xz*m.xz,q.y*m.y); i=vec4(s,t,h1(p.xy*.013+s),v.y); dm=m; gl_Position=VP*vec4(w,1.); }`,
      `in vec3 w; in vec3 k; flat in vec4 i; flat in vec3 dm; out vec4 o;
       void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); vec3 V=normalize(eye-w); float t=i.y,s=i.x,r=i.z; float en=smoothstep(.24,.72,N); vec3 al; vec3 em=vec3(0.);
       if(t>2.5){ al=vec3(.3); em=vec3(1.6,.10,.05)*smoothstep(.55,1.,k.z/dm.y)*(.45+.55*step(.5,fract(T*.45+s)))*en*1.6; }
       else{ vec3 pal=r<.16?vec3(.92,.55,.47):r<.30?vec3(.95,.80,.55):r<.43?vec3(.50,.78,.72):r<.54?vec3(.94,.66,.66):r<.63?vec3(.52,.68,.82):vec3(.86,.83,.77); 
       bool te=n.y>.35&&(t<.5||n.y>.9); vec2 q=vec2(abs(n.x)>abs(n.z)?k.y:k.x,k.z); float lado=abs(n.x)>abs(n.z)?1.:0.;
       if(te){ if(t<.5) al=s<.45?vec3(.62,.27,.16):s<.75?vec3(.42,.38,.36):vec3(.72,.68,.62); else{ al=mix(vec3(.46,.45,.44),vec3(.62,.60,.57),s); vec2 a=abs(k.xy)/dm.xz; float bo=step(.44,max(a.x,a.y)); al=mix(al,al*1.35,bo); al*=.85+.3*step(.62,h1(floor(k.xy*4.)+s)); if(r>.9&&t>.5&&t<1.5) al=mix(al,vec3(.06,.55,.6),step(max(a.x*1.4,a.y*1.8),.42)); } }
       else{ bool cr=t>1.5&&r>.38; al=cr?mix(vec3(.16,.25,.33),vec3(.36,.44,.5),s):pal*mix(.8,1.,s); 
         vec2 tam=cr?vec2(.20,.26):vec2(.27,.30); if(t<.5) tam=vec2(.36,.6); vec2 g=q/tam+vec2(s*17.,0.); vec2 ce=floor(g), f=fract(g); vec2 fw=max(fwidth(g),vec2(.001)); float cer=smoothstep(1.3,.45,max(fw.x,fw.y)); vec2 me=cr?vec2(.44,.37):vec2(.27,.25); vec2 a=1.-smoothstep(me-fw*.6,me+fw*.6,abs(f-.5)); float ve=a.x*a.y; float cob=cr?.64:.27; float dentroV=step(.1,q.y)*step(q.y,dm.y-.06); ve*=dentroV; 
         float az=h1(ce+vec2(s*91.,lado*13.+r*7.)); float piso=h1(vec2(ce.y,s*51.+lado)); float on=step(cr?.66:.7,az*.75+piso*.25+.1); float med=cr?.30:.32; float luz=mix(med*cob,on*ve,cer); vec3 cl=az>.93?vec3(.45,.85,1.):s>.88?vec3(.7,.85,1.):mix(vec3(1.,.55,.22),vec3(1.,.78,.48),h1(ce+3.)); if(cer<.5) cl=mix(vec3(1.,.66,.36),cl,cer*2.);
         vec3 vid=vec3(.045,.06,.085); al=mix(al,vid,mix(cob,ve,cer)*.86); vec3 R=reflect(-V,n); R.y=abs(R.y); float fr=.06+.7*pow(1.-max(dot(n,V),0.),4.); em+=cielo(normalize(R))*mix(cob,ve,cer)*(cr?.42+fr:.2)*mix(.8,.5,en); 
         em+=cl*luz*en*(cr?1.05:1.2)*(t<.5?.8:1.);
         if(t>1.5&&s>.42){ float ba=smoothstep(.2,.14,abs(k.z-dm.y+.16)); vec3 ne=r<.45?vec3(1.,.10,.36):r<.72?vec3(.08,.85,.86):vec3(1.,.48,.10); em+=ne*ba*en*2.1; } 
         em+=vec3(1.,.48,.16)*exp(-k.z*2.1)*en*.34*pal; } }
       float s0=sombra(w,n); float ao=mix(.5,1.,smoothstep(0.,1.3,k.z+n.y*2.)); vec3 c=al*(solc()*max(dot(n,L),0.)*s0+ambi(n.y*.5+.5)*ao)+em; o=vec4(tono(fin(c,w)),1.); }`],
    arbol: [`layout(location=0) in vec3 v; layout(location=1) in vec3 p; layout(location=2) in vec2 d; out vec3 w; out vec3 nn; flat out vec4 i; void main(){ float r=d.x/1000.; float a=h1(p.xy*.017)*6.28; vec3 q=v; q.xz*=1.+.35*(h1(p.xy*.01+v.xz)-.5); q=vec3(q.x*cos(a)-q.z*sin(a),q.y,q.x*sin(a)+q.z*cos(a)); vec3 b=vec3(p.x/32.,p.z/256.,p.y/32.); w=b+q*vec3(r,r*mix(1.05,1.5,d.y),r); w.x+=sin(T*.9+b.x*.6+b.z*.3)*.03*q.y; nn=vec3(q.x,q.y*.9+.1,q.z); i=vec4(textureLod(suelo,uvm(b.xz),2.).rgb,h1(p.xy*.03)); i.rgb=mix(i.rgb,vec3(.33,.45,.20),d.y*.9+.1); gl_Position=VP*vec4(w,1.); }`,
      `in vec3 w; in vec3 nn; flat in vec4 i; out vec4 o; void main(){ vec3 n=normalize(normalize(cross(dFdx(w),dFdy(w)))*.55+normalize(nn)*.6); vec3 al=lin(i.rgb)*mix(.8,1.5,i.a)*vec3(1.1,1.12,.8); float s=sombra(w,n); float lu=texture(datos,uvm(w.xz)).b; vec3 c=al*(solc()*(max(dot(n,L),0.)*.9+.12)*s+ambi(n.y*.5+.5)*mix(.5,1.,smoothstep(-.2,.7,nn.y))); c+=al*vec3(1.,.5,.2)*lu*smoothstep(.25,.7,N)*.5; o=vec4(tono(fin(c,w)),1.); }`],
    coche: [`layout(location=0) in vec3 v; layout(location=1) in vec4 p; layout(location=2) in float c; out vec3 w; flat out float s; out vec3 k; void main(){ vec3 m=vec3(.30,.13,.15)*(c>.965?vec3(1.9,2.,1.2):vec3(1.)); vec3 q=v; q.y=min(q.y,1.); if(v.y>1.5) q.xz*=.6; else if(v.y>.5) q.y=.55; q*=m; k=q/m; float a=cos(p.w),b=sin(p.w); w=p.xyz+vec3(q.x*a-q.z*b,q.y+.02,q.x*b+q.z*a); s=c; gl_Position=VP*vec4(w,1.); }`,
      `in vec3 w; flat in float s; in vec3 k; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); vec3 al=s<.3?vec3(.85):s<.5?vec3(.05,.05,.06):s<.65?vec3(.7,.08,.06):s<.8?vec3(.05,.42,.5):s<.9?vec3(.9,.55,.08):vec3(.75,.3,.42); if(k.y>.58&&n.y<.9) al=vec3(.03); vec3 c=al*(solc()*max(dot(n,L),0.)*sombra(w,n)+ambi(n.y*.5+.5)); o=vec4(tono(fin(c,w)),1.); }`],
    faro: [`layout(location=1) in vec4 p; layout(location=2) in float c; out vec4 k; void main(){ vec3 d=vec3(cos(p.w),0.,sin(p.w)); vec3 V=normalize(eye-p.xyz); float f=dot(d,V); vec3 w=p.xyz+d*.15*sign(f)+vec3(0.,.09,0.); gl_Position=VP*vec4(w,1.); gl_Position.z-=.0004*gl_Position.w; float z=length(eye-w); gl_PointSize=clamp(px.y*1.5/z,2.2,26.); k=vec4(f>0.?vec3(1.,.86,.62):vec3(1.,.06,.04),smoothstep(.2,.6,N)*(f>0.?1.:.8)*exp(-z*.0016)); }`,
      `in vec4 k; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); float a=exp(-d*7.)*1.5+exp(-d*2.2)*.28*(1.-d); o=vec4(k.rgb*max(a,0.)*k.a,1.); }`],
    haz: [`layout(location=0) in vec2 v; layout(location=1) in vec3 p; layout(location=2) in float t; uniform float capa[10]; uniform vec3 col[10]; uniform float alto, luz; out vec2 q; flat out vec4 k; void main(){ int i=int(t); float f=h1(p.xy*.021); float a=clamp(capa[i]*1.6-f*.6,0.,1.); a=a*a*(3.-2.*a); vec3 b=vec3(p.x/32.,p.z/256.,p.y/32.); vec4 c=VP*vec4(b,1.); vec4 e=VP*vec4(b+vec3(0.,alto*(.75+.5*f)*a,0.),1.); vec4 r=mix(c,e,v.y); r.x+=v.x*max(luz>1.?4.2:2.6,px.y*(luz>1.?1.1:.5)/c.w)*2./px.x*r.w; gl_Position=r; q=v; k=vec4(col[i],a*luz*(.8+.2*sin(T*2.+f*40.))); }`,
      `in vec2 q; flat in vec4 k; out vec4 o; void main(){ if(k.a<.01) discard; float x=1.-abs(q.x); float a=pow(1.-q.y,1.7)*x*.85+smoothstep(.09,.0,q.y)*x*1.2; o=vec4(mix(k.rgb,vec3(1.),smoothstep(.25,0.,q.y)*.35)*a*k.a,1.); }`],
  };
  const prog = (n) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, 0], [gl.FRAGMENT_SHADER, 1]].forEach(([t, i]) => { const s = gl.createShader(t); gl.shaderSource(s, COMUN + (i ? SOLO_F : '') + FS[n][i]); gl.compileShader(s); gl.attachShader(p, s); p[`s${i}`] = s; }); gl.linkProgram(p); return p; };
  const P = {}; Object.keys(FS).forEach((n) => { P[n] = prog(n); });
  const NEGRO = `#version 300 es\nprecision mediump float; void main(){}`;
  const profundo = (n) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, COMUN + FS[n][0]], [gl.FRAGMENT_SHADER, NEGRO]].forEach(([t, c]) => { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s); }); gl.linkProgram(p); return p; };
  P.sEdif = profundo('edif'); P.sArbol = profundo('arbol');
  const listo = (p) => { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return; throw new Error(`3D: ${gl.getProgramInfoLog(p)} ${p.s0 ? gl.getShaderInfoLog(p.s0) + gl.getShaderInfoLog(p.s1) : ''}`); };
  const U = (p, n) => { p.u = p.u || {}; if (!(n in p.u)) p.u[n] = gl.getUniformLocation(p, n); return p.u[n]; };

  const bufer = (d, t = gl.ARRAY_BUFFER, uso = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, uso); return b; };
  const atr = (i, n, t, paso, des, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, false, paso, des); gl.vertexAttribDivisor(i, div || 0); };
  const textura = (img, u, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const imagen = (f) => new Promise((ok, mal) => { fetch(raiz + f).then((r) => { if (!r.ok) throw new Error(f); return r.blob(); }).then((b) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 5000); }; i.onerror = mal; i.src = u; }).catch(mal); });

  const M = {};   // mallas
  let nSom = 2048, somT, somF;
  const monta = (bin, datos, suelo, urbano) => {
    const c = new Uint32Array(bin, 0, 7); let o = 28;
    const ind = new Uint32Array(bin, o, c[3]); o += c[3] * 4;
    const corta = (n, k) => { const r = new Int16Array(bin, o, n * k); o += n * k * 2; return r; };
    const E = corta(c[0], 8), A = corta(c[1], 5), V = corta(c[2], 6), H = corta(c[4], 4), R = corta(c[5], 3), RL = corta(c[6], 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); textura(datos, 0); textura(suelo, 1, true); textura(urbano, 2);
    const S = gl.SHORT;
    // suelo: rejilla de 2 unidades más un faldón de mar hasta el horizonte
    const paso = movil.matches ? 4 : 2, nx = Math.floor(808 / paso) + 3, ny = Math.floor(1198 / paso) + 3, g = new Float32Array(nx * ny * 2), gi = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) { const k = (j * nx + i) * 2; g[k] = i === 0 ? -9000 : i === nx - 1 ? 9000 : (i - 1) * paso - 404; g[k + 1] = j === 0 ? -9000 : j === ny - 1 ? 9000 : (j - 1) * paso - 599; }
    let q = 0; for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) { const a = j * nx + i; gi.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], q); q += 6; }
    const vao = (n, f) => { M[n] = { v: gl.createVertexArray() }; gl.bindVertexArray(M[n].v); f(M[n]); gl.bindVertexArray(null); };
    vao('suelo', (m) => { bufer(g); atr(0, 2, gl.FLOAT, 0, 0); bufer(gi, gl.ELEMENT_ARRAY_BUFFER); m.n = gi.length; });
    vao('via', (m) => { bufer(V); atr(0, 3, S, 12, 0); atr(1, 3, S, 12, 6); bufer(ind, gl.ELEMENT_ARRAY_BUFFER); m.n = ind.length; });
    // caja con alero: tres anillos (suelo, alero, remate) y tapa
    const cj = [], es = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], pon = (a, y) => cj.push(es[a][0], y, es[a][1]);
    for (let k = 0; k < 4; k += 1) { const l = (k + 1) % 4; [0, 1].forEach((y) => { pon(k, y); pon(l, y); pon(l, y + 1); pon(k, y); pon(l, y + 1); pon(k, y + 1); }); }
    [0, 1, 2, 0, 2, 3].forEach((a) => pon(a, 2)); const cubo = bufer(new Float32Array(cj));
    vao('edif', (m) => { gl.bindBuffer(gl.ARRAY_BUFFER, cubo); atr(0, 3, gl.FLOAT, 0, 0); bufer(E); atr(1, 3, S, 16, 0, 1); atr(2, 4, S, 16, 6, 1); atr(3, 1, S, 16, 14, 1); m.n = cj.length / 3; m.i = c[0]; });
    const ar = [], an = (k, r, y) => [Math.cos(k / 6 * 6.2832) * r, y, Math.sin(k / 6 * 6.2832) * r]; for (let k = 0; k < 6; k += 1) { const a = an(k, .42, .05), b = an(k + 1, .42, .05), d = an(k + .5, .62, .55), e = an(k + 1.5, .62, .55), f = [0, 1.05, 0]; ar.push(...a, ...d, ...b, ...b, ...d, ...e, ...d, ...f, ...e); }
    vao('arbol', (m) => { bufer(new Float32Array(ar)); atr(0, 3, gl.FLOAT, 0, 0); bufer(A); atr(1, 3, S, 10, 0, 1); atr(2, 2, S, 10, 6, 1); m.n = ar.length / 3; m.i = Math.round(c[1] * (movil.matches ? .5 : 1)); });
    vao('haz', (m) => { bufer(new Float32Array([-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1])); atr(0, 2, gl.FLOAT, 0, 0); bufer(H); atr(1, 3, S, 8, 0, 1); atr(2, 1, S, 8, 6, 1); m.n = 6; m.i = c[4]; });
    // tráfico
    const cam = []; let k = 0; RL.forEach((n) => { const p = [], s = [0]; for (let i = 0; i < n; i += 1, k += 1) { p.push([R[k * 3] / 32, R[k * 3 + 2] / 256, R[k * 3 + 1] / 32]); if (i) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); } cam.push({ p, s, l: s[n - 1] }); });
    const tot = cam.reduce((a, x) => a + x.l, 0), nc = movil.matches ? 380 : 900; M.coches = []; const cc = [];
    cam.forEach((x) => { const n = Math.round(x.l / tot * nc); for (let i = 0; i < n; i += 1) { M.coches.push({ x, s: Math.random() * x.l, v: 1.5 + Math.random() * 1.3, d: i % 2 ? 1 : -1, i: 0 }); cc.push(Math.random()); } });
    M.pos = new Float32Array(M.coches.length * 4); M.posB = bufer(M.pos, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); const cB = bufer(new Float32Array(cc));
    vao('coche', (m) => { gl.bindBuffer(gl.ARRAY_BUFFER, cubo); atr(0, 3, gl.FLOAT, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, M.posB); atr(1, 4, gl.FLOAT, 0, 0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, cB); atr(2, 1, gl.FLOAT, 0, 0, 1); m.n = cj.length / 3; m.i = cc.length; });
    vao('faro', (m) => { gl.bindBuffer(gl.ARRAY_BUFFER, M.posB); atr(1, 4, gl.FLOAT, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, cB); atr(2, 1, gl.FLOAT, 0, 0); m.n = cc.length; });
    vao('nada', () => {});
    // sombras
    if (movil.matches) nSom = 1024;
    somT = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, somT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, nSom, nSom);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    somF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, somF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, somT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    Object.values(P).forEach(listo);
  };
  const mueve = (dt) => {
    M.coches.forEach((c, i) => {
      const { p, s, l } = c.x; c.s += c.v * c.d * dt; if (c.s > l) { c.s = 0; c.i = 0; } else if (c.s < 0) { c.s = l; c.i = p.length - 2; }
      while (c.i < p.length - 2 && s[c.i + 1] < c.s) c.i += 1; while (c.i > 0 && s[c.i] > c.s) c.i -= 1;
      const a = p[c.i], b = p[c.i + 1], f = (c.s - s[c.i]) / ((s[c.i + 1] - s[c.i]) || 1), dx = (b[0] - a[0]) * c.d, dz = (b[2] - a[2]) * c.d, m = Math.hypot(dx, dz) || 1, k = i * 4;
      M.pos[k] = mez(a[0], b[0], f) - dz / m * .2; M.pos[k + 1] = mez(a[1], b[1], f); M.pos[k + 2] = mez(a[2], b[2], f) + dx / m * .2; M.pos[k + 3] = Math.atan2(dz, dx);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, M.posB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, M.pos);
  };

  // ---- cámara, según lo que hay en pantalla
  const pasos = [...caja.querySelectorAll('[data-toma]')], marcas = [...caja.querySelectorAll('[data-pt]')].map((el) => { const [u, v, h] = el.dataset.pt.split(',').map(Number); return { el, paso: pasos.indexOf(el.closest('[data-toma]')), p: [u - X0, h || 2, v - Z0] }; });
  const capas = Array.from({ length: 10 }, () => 0), COL = new Float32Array([1, .55, .06, 1, .12, .38, .12, .62, 1, 1, .8, .2, .4, 1, .25, .6, .35, 1, 1, .32, .08, .15, 1, .5, 1, .85, .12, .30, .38, 1]);
  let deriva = 0, encima = false, inicio = 0, W = 0, H = 0, asp = 1, esc = 1, giro = 0, giroV = 0, ultimaZona = '', s = -1, raton = [0, 0], rs = [0, 0], sel = null, visto = false, corre = false, ant = 0, T = 0, lento = 0, cuenta = 0;
  const progreso = () => {   // 0 = primera parada; 1.5 = a medio camino entre la segunda y la tercera
    const c = innerHeight / 2, q = pasos.map((p, i) => { const b = p.getBoundingClientRect(); return i ? b.top + b.height / 2 - c : b.top; });
    let i = 0; while (i < q.length - 1 && q[i + 1] <= 0) i += 1;
    return i === q.length - 1 ? i : i + Math.max(0, Math.min(1, -q[i] / (q[i + 1] - q[i])));
  };
  const camara = () => {
    const mv = movil.matches, i = Math.min(pasos.length - 1, Math.max(0, Math.floor(s))), j = Math.min(pasos.length - 1, i + 1);
    let f = s - i; f = suave(Math.max(0, Math.min(1, (f - .1) / .8)));   // cada parada se queda quieta mientras se lee
    const a = TOMAS[pasos[i].dataset.toma], b = TOMAS[pasos[j].dataset.toma], o1 = (mv && a.mo) || a.o, o2 = (mv && b.mo) || b.o;
    const lejos = Math.hypot(a.m[0] - b.m[0], a.m[1] - b.m[1]), arco = Math.sin(f * Math.PI) * lejos * .2;
    const m1 = (mv && a.mm) || a.m, m2 = (mv && b.mm) || b.m, o = [mez(o1[0], o2[0], f) - X0, mez(o1[2], o2[2], f) + arco, mez(o1[1], o2[1], f) - Z0], m = [mez(m1[0], m2[0], f) - X0, mez(m1[2], m2[2], f), mez(m1[1], m2[1], f) - Z0];
    const fin = pasos[i].dataset.toma === 'mapa' ? 1 : j === pasos.length - 1 ? f : 0, an = (quieto ? 0 : Math.sin(deriva * .09) * .045 + rs[0] * .05) + giro * fin, d = resta(o, m), ca = Math.cos(an), sa = Math.sin(an);
    const oj = [m[0] + d[0] * ca - d[2] * sa, m[1] + d[1] * (1 - (quieto ? 0 : rs[1] * .07)), m[2] + d[0] * sa + d[2] * ca];
    return { o: oj, m, f: mez((mv && a.mf) || a.f, (mv && b.mf) || b.f, f), n: mez(a.n, b.n, f), r: mez(a.r, b.r, f) + arco * .8, i, j, k: f, fin };
  };
  const ZONAS = JSON.parse(caja.dataset.zonas), zEl = caja.querySelector('[data-zona]'), rad = caja.querySelector('[data-radar]'), radM = rad && rad.querySelector('i');

  const usa = (n, c) => {
    const p = P[n]; gl.useProgram(p); gl.uniformMatrix4fv(U(p, 'VP'), false, c.vp); gl.uniformMatrix4fv(U(p, 'LVP'), false, c.lvp); gl.uniform3fv(U(p, 'eye'), c.o); gl.uniform3fv(U(p, 'L'), c.L); gl.uniform1f(U(p, 'N'), c.n); gl.uniform1f(U(p, 'T'), T); gl.uniform1f(U(p, 'sb'), c.sb); gl.uniform2f(U(p, 'px'), W, H);
    gl.uniform1i(U(p, 'datos'), 0); gl.uniform1i(U(p, 'suelo'), 1); gl.uniform1i(U(p, 'urbano'), 2); gl.uniform1i(U(p, 'som'), 3); return p;
  };
  const pinta = () => {
    const c = camara(), mv = movil.matches, foc = 1 / Math.tan(c.f * Math.PI / 360) * (asp < .8 ? .78 : 1), v = mira(c.o, c.m);
    const sx = mv ? 0 : (pasos[c.i].dataset.toma === 'mapa' ? .32 : .30) * Math.min(1, (asp - .9) / .6), sy = mv ? .24 : pasos[c.i].dataset.toma === 'inicio' ? mez(.16, 0, c.k) : 0;
    c.vp = mult(persp(foc, asp, .8, 6000, sx, sy), v.v);
    const tl = suave(Math.min(1, c.n / .62)); c.L = uni([mez(-.80, -.35, tl), mez(.36, .72, tl), mez(.40, .5, tl)]);
    const lv = mira([c.m[0] + c.L[0] * 400, c.L[1] * 400, c.m[2] + c.L[2] * 400], [c.m[0], 0, c.m[2]]), paso = 2 * c.r / nSom; lv.v[12] = Math.round(lv.v[12] / paso) * paso; lv.v[13] = Math.round(lv.v[13] / paso) * paso; lv.v[14] = 0;
    const pr = c.r * 1.25 + 40, lz = mult(orto(c.r, pr), lv.v); lz[14] += (c.L[0] * c.m[0] + c.L[2] * c.m[2]) / pr; c.lvp = lz; c.sb = (.05 + c.r * .0016) / (2 * pr);
    const cam = { ...c, vp: c.lvp }; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, somF); gl.viewport(0, 0, nSom, nSom); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    usa('sEdif', cam); gl.bindVertexArray(M.edif.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.edif.n, M.edif.i);
    if (c.r < 260) { usa('sArbol', cam); gl.bindVertexArray(M.arbol.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.arbol.n, M.arbol.i); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, somT); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
    usa('edif', c); gl.bindVertexArray(M.edif.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.edif.n, M.edif.i);
    usa('arbol', c); gl.bindVertexArray(M.arbol.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.arbol.n, M.arbol.i);
    usa('coche', c); gl.bindVertexArray(M.coche.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.coche.n, M.coche.i);
    usa('suelo', c); gl.bindVertexArray(M.suelo.v); gl.drawElements(gl.TRIANGLES, M.suelo.n, gl.UNSIGNED_INT, 0);
    let p = usa('cielo', c); gl.uniform3fv(U(p, 'cx'), v.x); gl.uniform3fv(U(p, 'cy'), v.y); gl.uniform3fv(U(p, 'cz'), v.z); gl.uniform4f(U(p, 'lente'), asp / foc, 1 / foc, -sx, -sy); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(M.nada.v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); usa('via', c); gl.bindVertexArray(M.via.v); gl.drawElements(gl.TRIANGLES, M.via.n, gl.UNSIGNED_INT, 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (c.n > .2) { usa('faro', c); gl.bindVertexArray(M.faro.v); gl.drawArrays(gl.POINTS, 0, M.faro.n); }
    if (capas.some((x) => x > .01)) { p = usa('haz', c); gl.uniform1fv(U(p, 'capa'), capas); gl.uniform3fv(U(p, 'col'), COL); gl.uniform1f(U(p, 'alto'), sel ? 78 : 34); gl.uniform1f(U(p, 'luz'), sel ? 1.15 : .42); gl.bindVertexArray(M.haz.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, M.haz.n, M.haz.i); }
    // carteles pegados a su sitio
    const w = cv.clientWidth, h = cv.clientHeight, act = c.k < .5 ? c.i : c.j, cerca = Math.abs(c.k - Math.round(c.k)) < .1 && Math.abs(s - Math.round(s)) < (mv ? .17 : .3);
    marcas.forEach((m) => {
      const vis = m.paso === act && cerca; m.el.classList.toggle('es-vista', vis); if (!vis && !m.on) return; m.on = vis;
      const q = c.vp, [x, y, z] = m.p, k = q[3] * x + q[7] * y + q[11] * z + q[15]; const xx = ((q[0] * x + q[4] * y + q[8] * z + q[12]) / k * .5 + .5) * w; if (vis && !m.a) m.a = m.el.firstElementChild.offsetWidth;
      if (!m.el.classList.contains('pin--2')) m.el.style.setProperty('--dx', `${Math.round(Math.min(0, w - 10 - (xx - 18 + (m.a || 0))))}px`);   // que no se salga por la derecha
      m.el.style.transform = `translate(${xx}px, ${(.5 - (q[1] * x + q[5] * y + q[9] * z + q[13]) / k * .5) * h}px)`;
    });
    if (rad && !mv) {
      const u = c.o[0] + X0, vv = c.o[2] + Z0, tx = c.m[0] + X0, tz = c.m[2] + Z0, ang = Math.atan2(tx - u, -(tz - vv)), e = 1.15 / Math.max(1, c.o[1] / 170);
      radM.style.transform = `rotate(${-ang}rad) scale(${e}) translate(${405 - (u * .35 + tx * .65 - 90)}px, ${600 - (vv * .35 + tz * .65 - 100)}px)`;
    }
    let mej = null, dm = 1e9; ZONAS.forEach((z) => { const d = Math.hypot(z[1] - c.m[0] - X0, z[2] - c.m[2] - Z0); if (d < dm) { dm = d; mej = z[0]; } }); if (c.o[1] > 260) mej = 'Leonida'; const fijo = pasos[c.k < .5 ? c.i : c.j].dataset.lugar; if (fijo) mej = fijo;
    if (mej !== ultimaZona && zEl) { ultimaZona = mej; zEl.classList.remove('es-nueva'); void zEl.offsetWidth; zEl.textContent = mej; zEl.classList.add('es-nueva'); }
    return c;
  };
  const talla = () => { const b = caja.querySelector('.vuelo__e'); W = Math.round(b.clientWidth * Math.min(devicePixelRatio || 1, movil.matches ? 1.6 : 1.5) * esc); H = Math.round(b.clientHeight * Math.min(devicePixelRatio || 1, movil.matches ? 1.6 : 1.5) * esc); cv.width = W; cv.height = H; asp = W / H; };
  const bucle = (t) => {
    if (!corre) return;
    const ms = t - ant, dt = Math.min(.1, ms / 1000); ant = t; T += dt;
    const meta = progreso(); s = s < 0 ? meta : quieto ? Math.round(meta) : s + (meta - s) * (1 - Math.exp(-dt * 5));
    if (quieto) s = Math.round(meta);
    if (!encima) { deriva += dt; rs = rs.map((x, i) => x + (raton[i] - x) * (1 - Math.exp(-dt * 3))); }   // con el ratón o el foco en un cartel, la cámara espera giro += giroV; giroV *= .93;
    const enM = s > pasos.length - 1.45; doc.classList.toggle('en-vuelo', caja.getBoundingClientRect().bottom > 90);
    for (let i = 0; i < 10; i += 1) { const m = enM && (sel === null || sel.includes(i)) ? 1 : 0; capas[i] += (m - capas[i]) * (quieto ? 1 : 1 - Math.exp(-dt * 3.2)); }
    mueve(quieto ? 0 : dt); const c = pinta(); caja.classList.toggle('es-mapa', c.fin > .9); caja.classList.toggle('es-inicio', s < .5); caja.classList.toggle('es-parada', Math.abs(c.k - Math.round(c.k)) < .12);
    // si el equipo va justo, menos resolución antes que tirones
    if (ms < 400 && t - inicio > 2500) { lento += ms; cuenta += 1; if (cuenta === 50) { const m = lento / 50; if (m > 27 && esc > .55) { esc *= .8; talla(); } lento = 0; cuenta = 0; } }
    if (quieto) { corre = false; return; }
    requestAnimationFrame(bucle);
  };
  const arranca = () => { if (corre || !M.edif || !visto) return; corre = true; ant = performance.now(); inicio = ant; requestAnimationFrame(bucle); };

  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') raton = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
  marcas.forEach((m) => { [['pointerenter', 1], ['pointerleave', 0], ['focusin', 1], ['focusout', 0]].forEach(([n, v]) => m.el.addEventListener(n, () => { encima = !!v; })); });
  let tira = null; const lienzo = caja.querySelector('[data-gira]');
  if (lienzo) {
    lienzo.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; tira = e.clientX; lienzo.setPointerCapture(e.pointerId); });
    lienzo.addEventListener('pointermove', (e) => { if (tira === null) return; giroV = (e.clientX - tira) * .0022; tira = e.clientX; giro += giroV; giroV *= .5; if (quieto) arranca(); });
    ['pointerup', 'pointercancel'].forEach((n) => lienzo.addEventListener(n, () => { tira = null; }));
  }
  const bs = [...caja.querySelectorAll('[data-capa]')];
  bs.forEach((b) => b.addEventListener('click', () => { sel = b.dataset.capa === '' ? null : b.dataset.capa.split(',').map(Number); bs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); if (quieto) arranca(); }));
  addEventListener('resize', () => { if (M.edif && cv.isConnected) { talla(); if (quieto) arranca(); } });
  if (quieto) addEventListener('scroll', arranca, { passive: true });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); corre = false; caja.classList.remove('es-3d'); });
  new IntersectionObserver((es) => { visto = es[0].isIntersecting; if (visto) arranca(); else { corre = false; doc.classList.remove('en-vuelo'); marcas.forEach((m) => m.el.classList.remove('es-vista')); } }).observe(caja);

  Promise.all([fetch(`${raiz}escena.bin`).then((r) => { if (!r.ok) throw new Error('escena'); return r.arrayBuffer(); }), imagen('datos.png'), imagen('suelo.webp'), imagen('urbano.webp')])
    .then(async (x) => { const kp = gl.getExtension('KHR_parallel_shader_compile'); while (kp && !Object.values(P).every((p) => gl.getProgramParameter(p, kp.COMPLETION_STATUS_KHR))) await new Promise((r) => { setTimeout(r, 40); }); return x; })
    .then(([b, d, su, ur]) => { monta(b, d, su, ur); caja.classList.add('es-3d'); talla(); caja.vuelo = { TOMAS, get c() { return camara(); }, get esc() { return esc; } }; arranca(); })
    .catch((e) => { caja.classList.remove('es-3d'); console.warn(e); });
})();
