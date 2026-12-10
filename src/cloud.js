/* =====================================================================
   NUBE · base de datos compartida cuando el sistema corre publicado en Claude
   - Los datos se guardan comprimidos en particiones (labores cada 10 días,
     y un bloque por cada tabla). Solo se suben las particiones que cambian.
   - Fusión de 3 vías por registro: si dos usuarios guardan a la vez, se
     conservan los cambios de ambos (gana el último solo si tocan el mismo registro).
   - Un "candado" corto evita que dos guardados se crucen.
   - En archivo local (sin Claude) todo sigue funcionando con IndexedDB.
   ===================================================================== */
const CLOUD = { on: false, db: null, user: null, dl: null, owner: false, ro: false, base: {}, meta: null, sid: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), busy: false, again: false, timer: null, unsub: null, remotePend: false };
const CHUNK = 190000;
const URL_PUBLICADA = '/*__URL__*/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function conTiempo(p, ms, msg) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg || 'tiempo agotado')), ms))]); }
async function gzB64(str) {
  const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close();
  const u = new Uint8Array(await new Response(cs.readable).arrayBuffer()); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
async function unGzB64(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(u); w.close();
  return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer());
}
function hashStr(s) { let a = 0x811c9dc5, b = 7; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 31) + c) | 0; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length.toString(36); }
const partLab = f => { const d = +String(f).slice(8, 10); return 'L' + String(f).slice(0, 7) + '-' + (d <= 10 ? 1 : d <= 20 ? 2 : 3); };
const sinDerivados = (k, v) => k === '_a' ? undefined : v;
function partesDe(D) {
  const P = {};
  for (const k of Object.keys(D)) if (k !== 'labores' && k !== 'respaldos') P['K_' + k] = JSON.stringify(D[k] === undefined ? null : D[k]);
  const gr = {}; for (const r of D.respaldos || []) (gr['R' + r.anio] = gr['R' + r.anio] || []).push(r); for (const n in gr) P[n] = JSON.stringify(gr[n]);
  const g = {}; for (const l of D.labores || []) (g[partLab(l.f)] = g[partLab(l.f)] || []).push(l);
  for (const n in g) P[n] = JSON.stringify(g[n], sinDerivados);
  return P;
}
function aplicarParte(n, val) {
  if (n.startsWith('L')) { DB.labores = DB.labores.filter(l => partLab(l.f) !== n); if (val) for (const l of val) { l._a = areaDe(l.cod); DB.labores.push(l); } }
  else if (/^R\d{4}$/.test(n)) { DB.respaldos = (DB.respaldos || []).filter(r => 'R' + r.anio !== n).concat(val || []); }
  else { const k = n.slice(2); if (val === undefined) delete DB[k]; else DB[k] = val; }
}
/* ---- fusión de 3 vías ---- */
const J = x => JSON.stringify(x === undefined ? null : x);
const esObj = x => x && typeof x === 'object' && !Array.isArray(x);
function claveArr(items) {
  const objs = items.filter(esObj); if (!objs.length) return x => typeof x === 'object' ? J(x) : String(x);
  for (const k of ['id', 'cedula', 'usuario', 'key', 'cod', 'hacienda', 'nombre']) if (objs.every(o => o[k] !== undefined && o[k] !== '')) return x => esObj(x) ? k + ':' + x[k] : J(x);
  return x => J(x);
}
function fusionar(b, l, r) {
  if (J(l) === J(b)) return r; if (J(r) === J(b)) return l; if (J(l) === J(r)) return l;
  if (Array.isArray(l) && Array.isArray(r)) {
    const B0 = Array.isArray(b) ? b : [], kf = claveArr([...B0, ...l, ...r]);
    const mb = new Map(B0.map(x => [kf(x), x])), ml = new Map(l.map(x => [kf(x), x])), mr = new Map(r.map(x => [kf(x), x])), out = [];
    for (const [k, rv] of mr) {
      if (ml.has(k)) { const lv = ml.get(k), bv = mb.get(k); out.push(mb.has(k) ? fusionar(bv, lv, rv) : lv); }
      else if (!mb.has(k) || J(rv) !== J(mb.get(k))) out.push(rv); // borrado local de algo que el otro no tocó → se borra
    }
    for (const [k, lv] of ml) if (!mr.has(k) && (!mb.has(k) || J(lv) !== J(mb.get(k)))) out.push(lv);
    return out;
  }
  if (esObj(l) && esObj(r)) {
    const B0 = esObj(b) ? b : {}, o = {};
    for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
      const v = (k in l) ? ((k in r) ? fusionar(B0[k], l[k], r[k]) : ((k in B0) && J(l[k]) === J(B0[k]) ? undefined : l[k])) : ((k in B0) && J(r[k]) === J(B0[k]) ? undefined : r[k]);
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  return l;
}
/* ---- lectura / escritura de particiones ---- */
async function leerParte(n, info) {
  const docs = await Promise.all(Array.from({ length: info.n }, (_, i) => CLOUD.db.doc('vfp/' + n + '~' + i).get()));
  const b64 = docs.map(d => d.exists ? d.data().s : '').join('');
  const json = await unGzB64(b64); if (hashStr(json) !== info.h) throw new Error('partición incompleta ' + n);
  return json;
}
async function escribirParte(n, json, nPrev) {
  const b64 = await gzB64(json), k = Math.max(1, Math.ceil(b64.length / CHUNK));
  for (let i = 0; i < k; i++) await CLOUD.db.doc('vfp/' + n + '~' + i).set({ s: b64.slice(i * CHUNK, (i + 1) * CHUNK) });
  for (let i = k; i < (nPrev || 0); i++) await CLOUD.db.doc('vfp/' + n + '~' + i).delete();
  return k;
}
async function borrarParte(n, nPrev) { for (let i = 0; i < (nPrev || 0); i++) await CLOUD.db.doc('vfp/' + n + '~' + i).delete(); }
async function guardarCache() { try { const c = {}; for (const n in CLOUD.base) c[n] = CLOUD.base[n]; await idbSet('nubeCache', c); } catch (e) { } }
function estadoNube(t, mal) { const s = $('#saveState'); if (s) s.innerHTML = mal ? `<b style="color:#ffb4b4">${esc(t)}</b>` : '☁ ' + esc(t); }
/* ---- detección e inicio ---- */
async function nubeDetectar() {
  for (let i = 0; i < 30 && !(window.claude && window.claude.use); i++) await sleep(100);
  if (!(window.claude && window.claude.use)) return false;
  try {
    const db = await conTiempo(window.claude.use('db'), 12000, 'sin db'); if (!db) return false;
    CLOUD.db = db; CLOUD.on = true;
    try { CLOUD.user = await window.claude.use('user'); } catch (e) { }
    try { CLOUD.dl = await window.claude.use('downloads'); } catch (e) { }
    try { CLOUD.owner = (await CLOUD.user?.isOwner()) ?? false; } catch (e) { }
    try { const w = await CLOUD.user?.can?.('data.write'); CLOUD.ro = w === false; } catch (e) { }
    return true;
  } catch (e) { console.warn('nube', e); return false; }
}
async function nubeCargar() {
  estadoNube('Conectando con la base compartida…');
  const m = await conTiempo(CLOUD.db.doc('vf/meta').get(), 25000, 'La base compartida no responde');
  if (!m.exists) return null;
  const meta = m.data(); CLOUD.meta = meta;
  let cache = {}; try { cache = (await idbGet('nubeCache')) || {}; } catch (e) { }
  const D = { labores: [] }, nombres = Object.keys(meta.parts || {}); let hechos = 0;
  const cola = [...nombres];
  async function trabajador() {
    while (cola.length) {
      const n = cola.shift(), info = meta.parts[n];
      const json = cache[n]?.h === info.h ? cache[n].json : await leerParte(n, info);
      CLOUD.base[n] = { h: info.h, json };
      const v = JSON.parse(json);
      if (n.startsWith('L')) { for (const l of v) l._a = areaDe(l.cod); D.labores.push(...v); } else if (/^R\d{4}$/.test(n)) { (D.respaldos = D.respaldos || []).push(...v); } else D[n.slice(2)] = v;
      estadoNube(`Descargando datos ${++hechos}/${nombres.length}…`);
    }
  }
  await Promise.all([1, 2, 3, 4, 5, 6].map(trabajador));
  D.labores.sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : (a.id > b.id ? 1 : -1));
  guardarCache();
  return D;
}
function nubeSuscribir() {
  if (CLOUD.unsub) return;
  CLOUD.unsub = CLOUD.db.doc('vf/meta').onSnapshot(s => {
    if (!s.exists || s.metadata?.hasPendingWrites) return; const m = s.data();
    if (m.sid === CLOUD.sid || (CLOUD.meta && m.rev === CLOUD.meta.rev)) return;
    nubeTraer(m);
  }, e => console.warn('suscripción', e));
}
function puedeRefrescar() { const a = document.activeElement; return !$('#modal')?.classList.contains('on') && !$('#dlg')?.classList.contains('on') && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); }
function refrescarVista(quien) {
  if (!USR || typeof CUR === 'undefined' || !CUR) return;
  if (!puedeRefrescar()) { CLOUD.remotePend = true; clearTimeout(CLOUD._rf); CLOUD._rf = setTimeout(() => refrescarVista(quien), 4000); return; }
  CLOUD.remotePend = false; const y = window.scrollY; try { go(CUR); } catch (e) { console.warn(e); } window.scrollTo(0, y);
  if (quien) toast('Datos actualizados por ' + quien, 2500);
}
async function nubeTraer(m) {
  if (CLOUD.busy) { CLOUD.again = true; return; }
  const local = partesDe(DB), sucio = Object.keys(local).some(n => hashStr(local[n]) !== CLOUD.base[n]?.h) || Object.keys(CLOUD.base).some(n => !(n in local));
  if (sucio) return nubeGuardar();
  CLOUD.busy = true;
  try {
    for (const n of new Set([...Object.keys(m.parts || {}), ...Object.keys(CLOUD.base)])) {
      const info = m.parts[n]; if ((info?.h || null) === (CLOUD.base[n]?.h || null)) continue;
      if (!info) { aplicarParte(n, undefined); delete CLOUD.base[n]; continue; }
      const json = await leerParte(n, info); aplicarParte(n, JSON.parse(json)); CLOUD.base[n] = { h: info.h, json };
    }
    CLOUD.meta = m; reindex(); if (USR) USR = DB.usuarios.find(u => u.id === USR.id) || USR; guardarCache();
    estadoNube('Actualizado ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }));
    refrescarVista(m.by);
  } catch (e) { console.warn(e); } finally { CLOUD.busy = false; if (CLOUD.again) { CLOUD.again = false; setTimeout(nubeGuardar, 300); } }
}
function nubeProgramar(ms = 1500) { if (!CLOUD.on || CLOUD.ro) return; clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(nubeGuardar, ms); }
async function nubeGuardar() {
  if (!CLOUD.on || CLOUD.ro || !DB) return; clearTimeout(CLOUD.timer);
  if (CLOUD.busy) { CLOUD.again = true; return; }
  CLOUD.busy = true; let cambioLocal = false;
  try {
    let local = partesDe(DB);
    const sucias = new Set([...Object.keys(local).filter(n => hashStr(local[n]) !== CLOUD.base[n]?.h), ...Object.keys(CLOUD.base).filter(n => !(n in local))]);
    if (!sucias.size) { estadoNube('Guardado'); _pend = false; return; }
    estadoNube('Guardando en la nube…');
    const lk = CLOUD.db.doc('vf/lock'); let ok = false;
    for (let t = 0; t < 20 && !ok; t++) { const r = await lk.acquire({ holder: CLOUD.sid, ttlMs: 9000 }); ok = r.acquired; if (!ok) { estadoNube('Esperando a otro usuario…'); await sleep(1200 + Math.random() * 1000); } }
    if (!ok) throw new Error('Otro usuario está guardando'); CLOUD._lk = Date.now();
    const mr = await CLOUD.db.doc('vf/meta').get(), rm = mr.exists ? mr.data() : { rev: 0, parts: {} }; rm.parts = rm.parts || {};
    for (const n of new Set([...Object.keys(rm.parts), ...sucias])) {
      const info = rm.parts[n], b = CLOUD.base[n]; if ((info?.h || null) === (b?.h || null)) continue;
      const rjson = info ? await leerParte(n, info) : null;
      if (sucias.has(n)) {
        const v = fusionar(b ? JSON.parse(b.json) : undefined, n in local ? JSON.parse(local[n]) : undefined, rjson ? JSON.parse(rjson) : undefined);
        aplicarParte(n, v === null && !n.startsWith('L') ? null : v); cambioLocal = true;
      } else { aplicarParte(n, rjson ? JSON.parse(rjson) : undefined); cambioLocal = true; }
      if (info) CLOUD.base[n] = { h: info.h, json: rjson }; else delete CLOUD.base[n];
    }
    if (cambioLocal) local = partesDe(DB);
    const parts = { ...rm.parts };
    for (const n of new Set([...Object.keys(local), ...Object.keys(parts)])) {
      if (!(n in local)) { await borrarParte(n, parts[n]?.n); delete parts[n]; delete CLOUD.base[n]; continue; }
      const h = hashStr(local[n]);
      if (h !== parts[n]?.h) { if (Date.now() - CLOUD._lk > 4000) { await lk.acquire({ holder: CLOUD.sid, ttlMs: 9000 }); CLOUD._lk = Date.now(); } const k = await escribirParte(n, local[n], parts[n]?.n); parts[n] = { h, n: k }; }
      CLOUD.base[n] = { h, json: local[n] };
    }
    const meta = { rev: (rm.rev || 0) + 1, ts: new Date().toISOString(), by: USR ? USR.nombre : 'sistema', sid: CLOUD.sid, parts };
    await CLOUD.db.doc('vf/meta').set(meta); CLOUD.meta = meta; _pend = false;
    estadoNube('Guardado en la nube ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }));
    guardarCache();
    if (cambioLocal) { reindex(); if (USR) USR = DB.usuarios.find(u => u.id === USR.id) || USR; refrescarVista(); }
  } catch (e) {
    console.warn('guardar nube', e);
    if (e?.code === 'invalid_argument' && !CLOUD.ro) { CLOUD.ro = true; estadoNube('Su acceso en Claude es de solo lectura: no se guardan cambios', true); }
    else if (e?.code === 'quota_exceeded') estadoNube('La base compartida está llena: avise al administrador', true);
    else { estadoNube('Sin conexión con la nube; se reintentará', true); clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(nubeGuardar, 8000); }
  } finally { CLOUD.busy = false; if (CLOUD.again) { CLOUD.again = false; setTimeout(nubeGuardar, 300); } }
}
