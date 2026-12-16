/* =====================================================================
   BASE EN TIEMPO REAL (Supabase) — versión GitHub
   · Cada cambio se guarda al instante, registro por registro (colaborador,
     labor o documento), no el archivo completo.
   · Todos los equipos abiertos reciben los cambios de los demás en vivo.
   · El acceso usa el mismo usuario y contraseña del sistema: la base valida
     la contraseña y entrega una sesión protegida (nadie sin usuario puede
     leer cédulas ni sueldos).
   · Respaldo diario automático en Dropbox desde el equipo que esté conectado.
   ===================================================================== */
const SB = {
  url: 'https://bsdrmywyipjbazcpwldr.supabase.co', key: 'sb_publishable_LQF94ufFR9GbSLRp3aqTvw_HvNjbeIF',
  on: GH_MODE && !/[?&]dropbox=1/.test(location.search), listo: false, ses: null, refreshing: null,
  dev: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), timer: null, busy: false, again: false,
  ws: null, hb: null, ref: 0, primero: true, ultimo: '', rtTimer: null, rtPend: false, cambiosDe: new Set(),
  snap: { d: new Map(), p: new Map(), l: new Map() }
};
const SB_LS = 'vf_sb_ses';
const SB_SKIP = new Set(['personal', 'labores', '_equipo', '_guardadoPor', 'llaves', 'llavesH', 'modificado']);
const sbLab = l => { const { _a, ...x } = l; return x; };

/* ---------- sesión ---------- */
async function sbAuth(path, body) {
  const r = await fetch(SB.url + '/auth/v1/' + path, { method: 'POST', headers: { apikey: SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error_description || j.msg || j.message || ('Acceso ' + r.status)), { status: r.status }); return j;
}
function sbGuardarSes(j) {
  SB.ses = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 120000 };
  lsSet(SB_LS, JSON.stringify({ rt: j.refresh_token }));
  if (SB.ws && SB.ws.readyState === 1) SB.ws.send(JSON.stringify({ topic: 'realtime:nomina', event: 'access_token', payload: { access_token: j.access_token }, ref: String(++SB.ref) }));
}
async function sbToken() {
  if (SB.ses && Date.now() < SB.ses.exp) return SB.ses.at;
  if (SB.refreshing) return SB.refreshing;
  SB.refreshing = (async () => {
    let rt = SB.ses?.rt; if (!rt) { try { rt = JSON.parse(lsGet(SB_LS) || '{}').rt; } catch (e) { } }
    if (!rt) throw Object.assign(new Error('Sin sesión'), { sinSes: true });
    try { sbGuardarSes(await sbAuth('token?grant_type=refresh_token', { refresh_token: rt })); return SB.ses.at; }
    catch (e) { if (e.status >= 400 && e.status < 500) { lsSet(SB_LS, ''); SB.ses = null; e.sinSes = true; } throw e; }
  })();
  try { return await SB.refreshing; } finally { SB.refreshing = null; }
}
async function sbFetch(path, opt = {}, anon = false) {
  const go = async () => { const h = { apikey: SB.key, ...(opt.headers || {}) }; if (!anon) h.Authorization = 'Bearer ' + await sbToken(); return fetch(SB.url + path, { ...opt, headers: h }); };
  let r = await go(); if (r.status === 401 && !anon && SB.ses) { SB.ses.exp = 0; r = await go(); } return r;
}
async function sbRpc(fn, args, anon) {
  const r = await sbFetch('/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }, anon);
  const t = await r.text(); if (!r.ok) { let m = t; try { m = JSON.parse(t).message || t; } catch (e) { } throw new Error('Base en la nube (' + r.status + '): ' + String(m).slice(0, 200)); }
  return t ? JSON.parse(t) : null;
}
async function sbEnviar(tabla, filasTxt) { // filasTxt: arreglo de JSON ya armados
  let i = 0;
  while (i < filasTxt.length) {
    let n = 0, tam = 0; while (i + n < filasTxt.length && n < 1000 && tam < 3e6) { tam += filasTxt[i + n].length; n++; }
    const r = await sbFetch('/rest/v1/' + tabla, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: '[' + filasTxt.slice(i, i + n).join(',') + ']' });
    if (!r.ok) throw new Error('No se pudo guardar (' + tabla + ' ' + r.status + '): ' + (await r.text()).slice(0, 160));
    i += n; if (SB.progreso) SB.progreso(tabla, i, filasTxt.length);
  }
}
async function sbBorrar(tabla, col, ids) {
  for (let i = 0; i < ids.length; i += 150) {
    const lista = ids.slice(i, i + 150).map(x => '"' + String(x).replace(/["\\]/g, '\\$&') + '"').join(',');
    const r = await sbFetch(`/rest/v1/${tabla}?${col}=in.(${encodeURIComponent(lista)})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    if (!r.ok) throw new Error('No se pudo eliminar (' + tabla + ' ' + r.status + ')');
  }
}

/* ---------- guardado inmediato por registro ---------- */
function sbFoto(st) {
  SB.snap.d = new Map(); for (const k of Object.keys(st)) if (!SB_SKIP.has(k)) SB.snap.d.set(k, JSON.stringify(st[k] ?? null));
  SB.snap.p = new Map((st.personal || []).map(p => [String(p.cedula), JSON.stringify(p)]));
  SB.snap.l = new Map((st.labores || []).map(l => [String(l.id), JSON.stringify(sbLab(l))]));
}
function sbProgramar(ms = 350) { clearTimeout(SB.timer); SB.timer = setTimeout(() => sbSync(), ms); }
function sbEstado(t, err) { const e = $('#saveState'); if (e) e.innerHTML = err ? `<b style="color:#ffb4b4">${esc(t)}</b>` : esc(t); }
/* ---------- usuarios: no perder cambios de contraseña entre equipos ---------- */
function sbMezclarUsuarios(rem) { if (!Array.isArray(rem) || !Array.isArray(DB?.usuarios)) return; const M = new Map(rem.map(r => [r.id, r])); for (const u of DB.usuarios) { const r = M.get(u.id); if (r && (r.pwdTs || 0) > (u.pwdTs || 0)) for (const f of ['salt', 'hash', 'debeCambiar', 'pwdTs', 'intentos', 'bloqueoHasta']) if (f in r) u[f] = r[f]; } let prev = []; try { prev = JSON.parse(SB.snap.d.get('usuarios') || '[]') || []; } catch (e) { } const ya = new Set([...DB.usuarios, ...prev].map(u => u.id)); for (const r of rem) if (!ya.has(r.id)) DB.usuarios.push(r); }
async function sbMezclarRemotoUsuarios() { try { const r = await sbFetch('/rest/v1/docs?select=v&k=eq.usuarios'); const j = r.ok ? await r.json() : []; if (j.length) sbMezclarUsuarios(j[0].v); } catch (e) { console.warn('usuarios', e); } }
async function sbClaveNube(pw) { if (!SB.on || !pw) return; try { const at = await sbToken(); const r = await fetch(SB.url + '/auth/v1/user', { method: 'PUT', headers: { apikey: SB.key, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) }); if (!r.ok) { const j = await r.json().catch(() => ({})); if (!/same/i.test((j.error_code || '') + (j.msg || ''))) throw new Error(j.msg || j.message || ('error ' + r.status)); } } catch (e) { console.warn('clave nube', e); toast('Atención: la nueva contraseña no se pudo registrar en la base en línea (' + (e.message || e) + '). Intente cambiarla de nuevo.'); } }
async function sbSync() {
  if (!SB.on || !SB.listo) return;
  if (typeof USR === 'undefined' || !USR) { sbEstado('Sesión cerrada: ingrese de nuevo para guardar sus cambios', true); return; } // una pestaña sin usuario no escribe en la base
  if (SB.busy) { SB.again = true; return; }
  SB.busy = true; clearTimeout(SB.timer);
  try {
    if (SB.snap.d.get('usuarios') !== JSON.stringify(DB.usuarios ?? null)) await sbMezclarRemotoUsuarios();
    const meta = `,"dev":${JSON.stringify(SB.dev)},"por":${JSON.stringify(USR?.usuario || '')}`;
    const dCh = [], dDel = [], vis = new Set();
    for (const k of Object.keys(DB)) { if (SB_SKIP.has(k)) continue; vis.add(k); if (SB.snap.d.get(k) !== JSON.stringify(DB[k] ?? null)) dCh.push(k); }
    for (const k of SB.snap.d.keys()) if (!vis.has(k)) dDel.push(k);
    const pCh = [], pDel = [], pv = new Set();
    for (const p of DB.personal) { const c = String(p.cedula); pv.add(c); if (SB.snap.p.get(c) !== JSON.stringify(p)) pCh.push(p); }
    for (const c of SB.snap.p.keys()) if (!pv.has(c)) pDel.push(c);
    const lCh = [], lDel = [], lv = new Set();
    for (const l of DB.labores) { const id = String(l.id); lv.add(id); if (SB.snap.l.get(id) !== JSON.stringify(sbLab(l))) lCh.push(l); }
    for (const id of SB.snap.l.keys()) if (!lv.has(id)) lDel.push(id);
    const n = dCh.length + dDel.length + pCh.length + pDel.length + lCh.length + lDel.length;
    if (n) {
      sbEstado('Guardando en la nube…'); let mezclo = false;
      const base = (m, k) => { const t = m.get(k); return t === undefined ? undefined : JSON.parse(t); };
      if (dCh.length) { const R = await sbRemotos('docs', 'k', dCh), up = [], S = [];
        for (const k of dCh) { const loc = DB[k] ?? null, rem = R.has(k) ? R.get(k) : undefined, b = base(SB.snap.d, k); const v = rem === undefined || b === undefined ? loc : sbMerge(b, loc, rem);
          if (!sbEq(v, loc)) { DB[k] = v; mezclo = true; } const t = JSON.stringify(v ?? null); if (rem === undefined || !sbEq(v, rem)) up.push(`{"k":${JSON.stringify(k)},"v":${t}${meta}}`); S.push([k, t]); }
        if (up.length) await sbEnviar('docs', up); S.forEach(([k, t]) => SB.snap.d.set(k, t)); }
      if (dDel.length) { await sbBorrar('docs', 'k', dDel); dDel.forEach(k => SB.snap.d.delete(k)); }
      if (pCh.length) { const R = await sbRemotos('personal', 'cedula', pCh.map(p => String(p.cedula))), up = [], S = [];
        for (const p of pCh) { const c = String(p.cedula), rem = R.get(c), b = base(SB.snap.p, c); const v = rem === undefined || b === undefined ? p : sbMerge(b, p, rem);
          if (!sbEq(v, p)) { sbFijar(p, v); mezclo = true; } const t = JSON.stringify(p); if (rem === undefined || !sbEq(p, rem)) up.push(`{"cedula":${JSON.stringify(c)},"v":${t}${meta}}`); S.push([c, t]); }
        if (up.length) await sbEnviar('personal', up); S.forEach(([c, t]) => SB.snap.p.set(c, t)); }
      if (pDel.length) { await sbBorrar('personal', 'cedula', pDel); pDel.forEach(c => SB.snap.p.delete(c)); }
      if (lCh.length) { const R = await sbRemotos('labores', 'id', lCh.map(l => String(l.id))), up = [], S = [];
        for (const l of lCh) { const id = String(l.id), loc = sbLab(l), rem = R.get(id), b = base(SB.snap.l, id); const v = rem === undefined || b === undefined ? loc : sbMerge(b, loc, rem);
          if (!sbEq(v, loc)) { const a = l._a; sbFijar(l, v); if (a !== undefined) l._a = a; mezclo = true; } const t = JSON.stringify(sbLab(l)); if (rem === undefined || !sbEq(sbLab(l), rem)) up.push(`{"id":${JSON.stringify(id)},"v":${t}${meta}}`); S.push([id, t]); }
        if (up.length) await sbEnviar('labores', up); S.forEach(([id, t]) => SB.snap.l.set(id, t)); }
      if (lDel.length) { await sbBorrar('labores', 'id', lDel); lDel.forEach(id => SB.snap.l.delete(id)); }
      if (mezclo) sbRefrescar(); // se incorporaron cambios de otros usuarios: se recalcula la vista
    }
    if (!SB.again) { _pend = false; sbEstado('Guardado en la nube ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' })); }
  } catch (e) {
    console.error(e); sbEstado(e.sinSes ? 'Sesión vencida: vuelva a ingresar' : 'Sin conexión: se reintentará', true);
    if (!e.sinSes) setTimeout(() => sbSync(), 5000);
    throw e;
  } finally {
    SB.busy = false; if (SB.again) { SB.again = false; setTimeout(() => sbSync().catch(() => { }), 50); }
  }
}

/* ---------- tiempo real ---------- */
function sbRealtime() {
  if (!SB.on) return;
  try { SB.ws && SB.ws.close(); } catch (e) { }
  const ws = new WebSocket(SB.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(SB.key) + '&vsn=1.0.0'); SB.ws = ws;
  const send = (topic, event, payload) => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic, event, payload, ref: String(++SB.ref) })); };
  ws.onopen = async () => {
    let at = ''; try { at = await sbToken(); } catch (e) { }
    send('realtime:nomina', 'phx_join', { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: ['docs', 'personal', 'labores'].map(table => ({ event: '*', schema: 'public', table })) }, access_token: at });
    clearInterval(SB.hb); SB.hb = setInterval(() => send('phoenix', 'heartbeat', {}), 25000);
    if (!SB.primero) sbPonerseAlDia(); SB.primero = false;
  };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.event === 'postgres_changes' && m.payload?.data) sbCambio(m.payload.data); };
  ws.onclose = () => { clearInterval(SB.hb); if (SB.ws === ws) setTimeout(sbRealtime, 3000); };
  ws.onerror = () => { try { ws.close(); } catch (e) { } };
}
function sbFijar(dest, src) { for (const k of Object.keys(dest)) if (!(k in src)) delete dest[k]; Object.assign(dest, src); }
/* ---------- mezcla en 3 vías: base (lo último que este equipo vio en la nube), local (lo de este equipo) y remoto (lo que hay hoy en la nube).
   Solo se aplican los campos que este equipo cambió; lo que otros usuarios guardaron se conserva. Si ambos cambiaron el mismo dato, prevalece el cambio más reciente (local). */
const sbSt = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => (o[q] = x[q], o), {}) : x);
const sbEq = (a, b) => sbSt(a) === sbSt(b);
const sbObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
function sbMerge(b, l, r) {
  if (sbEq(l, b)) return r;                 // este equipo no cambió el dato: vale lo de la nube
  if (sbEq(r, b) || sbEq(l, r)) return l;   // nadie más lo cambió
  if (sbObj(l) && sbObj(r)) { const B = sbObj(b) ? b : {}, o = {}; for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = sbMerge(B[k], l[k], r[k]); if (v !== undefined) o[k] = v; } return o; }
  if (Array.isArray(l) && Array.isArray(r) && [...l, ...r].every(sbObj)) return sbMergeLista(Array.isArray(b) ? b : [], l, r);
  return l;
}
function sbMergeLista(b, l, r) { // listas de registros: por id (o por contenido si no tienen id); se suman los nuevos de ambos lados
  const key = x => x.id != null ? 'i:' + x.id : 'j:' + sbSt(x);
  const mB = new Map(b.filter(sbObj).map(x => [key(x), x])), mL = new Map(l.map(x => [key(x), x])), out = [], vistos = new Set();
  for (const rv of r) { const k = key(rv); if (vistos.has(k)) continue; vistos.add(k); const bv = mB.get(k), lv = mL.get(k);
    if (lv === undefined) { if (bv !== undefined && sbEq(bv, rv)) continue; out.push(rv); continue; } // borrado aquí y sin cambios en la nube: se borra
    out.push(bv === undefined ? lv : sbMerge(bv, lv, rv)); }
  for (const [k, lv] of mL) if (!vistos.has(k) && !mB.has(k)) { out.push(lv); vistos.add(k); } // nuevos de este equipo
  return out;
}
async function sbRemotos(tabla, col, ids) { // valor actual en la nube de los registros que se van a guardar
  const M = new Map();
  for (let i = 0; i < ids.length; i += 120) {
    const lista = ids.slice(i, i + 120).map(x => '"' + String(x).replace(/["\\]/g, '\\$&') + '"').join(',');
    const r = await sbFetch(`/rest/v1/${tabla}?select=${col},v&${col}=in.(${encodeURIComponent(lista)})`); if (!r.ok) throw new Error('No se pudo leer la nube (' + tabla + ' ' + r.status + ')');
    for (const x of await r.json()) M.set(String(x[col]), x.v);
  }
  return M;
}
async function sbCambio(d) {
  const rec = d.record || {}, old = d.old_record || {}, tipo = d.type || d.eventType;
  if (d.commit_timestamp && d.commit_timestamp > SB.ultimo) SB.ultimo = d.commit_timestamp;
  if (tipo !== 'DELETE' && rec.dev === SB.dev) return;            // eco de un cambio propio
  if (rec.por) SB.cambiosDe.add(rec.por);
  if (d.table === 'docs') {
    const k = rec.k || old.k; if (!k || SB_SKIP.has(k)) return;
    if (tipo === 'DELETE') { delete DB[k]; SB.snap.d.delete(k); }
    else {
      let v = rec.v; if (v === undefined || d.errors) { const r = await sbFetch('/rest/v1/docs?select=v&k=eq.' + encodeURIComponent(k)); const j = r.ok ? await r.json() : []; if (!j.length) return; v = j[0].v; }
      const sb0 = SB.snap.d.get(k);
      if (sb0 !== undefined && sb0 !== JSON.stringify(DB[k] ?? null)) { // hay cambios locales sin subir: se combinan con los de la nube
        if (k === 'usuarios') { sbMezclarUsuarios(v); return; }
        DB[k] = sbMerge(JSON.parse(sb0), DB[k] ?? null, v); SB.snap.d.set(k, JSON.stringify(v ?? null)); sbProgramar();
      } else { DB[k] = v; SB.snap.d.set(k, JSON.stringify(v ?? null)); }
    }
  } else if (d.table === 'personal') {
    const c = String(rec.cedula || old.cedula || ''); if (!c) return; const i = DB.personal.findIndex(p => String(p.cedula) === c);
    if (tipo === 'DELETE') { if (i >= 0) DB.personal.splice(i, 1); SB.snap.p.delete(c); }
    else {
      let v = rec.v; if (v === undefined || d.errors) { const r = await sbFetch('/rest/v1/personal?select=v&cedula=eq.' + encodeURIComponent(c)); const j = r.ok ? await r.json() : []; if (!j.length) return; v = j[0].v; }
      const sb0 = SB.snap.p.get(c);
      if (i >= 0 && sb0 !== undefined && sb0 !== JSON.stringify(DB.personal[i])) { sbFijar(DB.personal[i], sbMerge(JSON.parse(sb0), DB.personal[i], v)); SB.snap.p.set(c, JSON.stringify(v)); sbProgramar(); } // cambios locales pendientes: se combinan
      else { if (i >= 0) sbFijar(DB.personal[i], v); else DB.personal.push(v); SB.snap.p.set(c, JSON.stringify(v)); }
    }
  } else if (d.table === 'labores') {
    const id = String(rec.id || old.id || ''); if (!id) return; const i = DB.labores.findIndex(l => String(l.id) === id);
    if (tipo === 'DELETE') { if (i >= 0) DB.labores.splice(i, 1); SB.snap.l.delete(id); }
    else {
      let v = rec.v; if (v === undefined || d.errors) { const r = await sbFetch('/rest/v1/labores?select=v&id=eq.' + encodeURIComponent(id)); const j = r.ok ? await r.json() : []; if (!j.length) return; v = j[0].v; }
      const sb0 = SB.snap.l.get(id);
      if (i >= 0 && sb0 !== undefined && sb0 !== JSON.stringify(sbLab(DB.labores[i]))) { const a = DB.labores[i]._a; sbFijar(DB.labores[i], sbMerge(JSON.parse(sb0), sbLab(DB.labores[i]), v)); if (a !== undefined) DB.labores[i]._a = a; SB.snap.l.set(id, JSON.stringify(v)); sbProgramar(); }
      else { if (i >= 0) sbFijar(DB.labores[i], v); else DB.labores.push(v); SB.snap.l.set(id, JSON.stringify(v)); }
    }
  } else return;
  sbRefrescar();
}
function sbRefrescar() {
  clearTimeout(SB.rtTimer);
  SB.rtTimer = setTimeout(() => {
    try { reindex(); } catch (e) { console.warn(e); }
    const quien = [...SB.cambiosDe].join(', '); SB.cambiosDe.clear();
    sbEstado('Actualizado en vivo ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + (quien ? ' · ' + quien : ''));
    const ae = document.activeElement, escribiendo = ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName) && ae.closest('main');
    if ($('#modal')?.classList.contains('on') || $('#dlg')?.classList.contains('on') || escribiendo) { SB.rtPend = true; return; }
    SB.rtPend = false; if (typeof USR !== 'undefined' && USR && typeof go === 'function') { const y = scrollY; try { NAVH.mov = true; go(CUR); } catch (e) { console.warn(e); } finally { NAVH.mov = false; } scrollTo(0, y); }
  }, 400);
}
setInterval(() => { if (SB.rtPend) sbRefrescar(); }, 2500);
async function sbPonerseAlDia() { // tras una desconexión: trae lo modificado mientras tanto
  if (!SB.ultimo) return;
  const desde = new Date(new Date(SB.ultimo).getTime() - 60000).toISOString();
  try {
    for (const [t, col] of [['docs', 'k'], ['personal', 'cedula'], ['labores', 'id']]) {
      const r = await sbFetch(`/rest/v1/${t}?select=${col},v,dev,por,upd&upd=gt.${encodeURIComponent(desde)}`); if (!r.ok) continue;
      for (const rec of await r.json()) await sbCambio({ type: 'UPDATE', table: t, record: rec, commit_timestamp: rec.upd });
    }
  } catch (e) { console.warn('al día', e); }
}

/* ---------- respaldo diario en Dropbox (si el equipo tiene Dropbox conectado) ---------- */
async function sbRespaldoDropbox() {
  if (!lsGet(DBX_LS)) return; const hoy = todayIso(); if (lsGet('vf_sb_bk') === hoy) return;
  try {
    const o = { ...DB, labores: DB.labores.map(sbLab), _guardadoPor: USR?.usuario || '', _equipo: navegador() }; delete o.llaves; delete o.llavesH;
    const bytes = await gzBytes(JSON.stringify(o));
    for (const path of [`/RESPALDOS BASE/BASE ${hoy}.json.gz`, DBF.name]) {
      const r = await dbxApi('https://content.dropboxapi.com/2/files/upload', { path, mode: 'overwrite', mute: true }, new Blob([bytes]), false); if (!r.ok) throw new Error('Dropbox ' + r.status);
    }
    lsSet('vf_sb_bk', hoy);
  } catch (e) { console.warn('respaldo Dropbox', e); }
}

/* ---------- arranque ---------- */
function sbPantalla(html) { const L = $('#login'); L.classList.add('on'); L.innerHTML = `<div class="lbox" style="max-width:520px"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Base de datos en tiempo real</span></div>${html}</div>`; return L; }
function sbError(msg) { sbPantalla(`<div class="errbox">${esc(msg)}</div><button class="btn pri" style="width:100%;margin-top:10px" onclick="location.reload()">Reintentar</button>`); return new Promise(() => { }); }
async function sbTabla(tabla, filtro = '', aviso) { // lectura por páginas (rápida y sin límite de tiempo)
  const col = tabla === 'docs' ? 'k,v' : 'v', orden = { docs: 'k', personal: 'cedula', labores: 'id' }[tabla], PAG = 1000;
  const pagina = async off => { const r = await sbFetch(`/rest/v1/${tabla}?select=${col}${filtro}&order=${orden}&limit=${PAG}&offset=${off}`); if (!r.ok) throw new Error('Base en la nube (' + r.status + '): ' + (await r.text()).slice(0, 160)); return r.json(); };
  const out = []; let off = 0, fin = false;
  while (!fin) {
    const offs = Array.from({ length: 6 }, (_, i) => off + i * PAG); off += 6 * PAG;
    const res = await Promise.all(offs.map(pagina));
    for (const x of res) { out.push(...x); if (x.length < PAG) fin = true; }
    if (aviso) aviso(out.length);
  }
  return out;
}
async function sbCargar() {
  const ahora = new Date().toISOString();
  let c = null; try { c = await idbGet('sbcache'); } catch (e) { }
  if (c && c.url === SB.url && c.ahora && c.st && c.st.labores) {
    sbPantalla('<p>Trayendo los últimos cambios…</p>');
    try {
      const desde = new Date(new Date(c.ahora).getTime() - 300000).toISOString(), f = '&upd=gt.' + encodeURIComponent(desde), st = c.st;
      const [dd, pp, ll] = await Promise.all([sbTabla('docs', f), sbTabla('personal', f), sbTabla('labores', f)]);
      const rb = await sbFetch('/rest/v1/borrados?select=tabla,pk&ts=gt.' + encodeURIComponent(desde) + '&limit=100000'); const bor = rb.ok ? await rb.json() : [];
      const fuera = { docs: new Set(), personal: new Set(), labores: new Set() };
      for (const x of bor) fuera[x.tabla]?.add(String(x.pk));
      dd.forEach(x => fuera.docs.delete(x.k)); pp.forEach(x => fuera.personal.delete(String(x.v.cedula))); ll.forEach(x => fuera.labores.delete(String(x.v.id)));
      for (const k of fuera.docs) delete st[k];
      if (fuera.personal.size) st.personal = st.personal.filter(p => !fuera.personal.has(String(p.cedula)));
      if (fuera.labores.size) st.labores = st.labores.filter(l => !fuera.labores.has(String(l.id)));
      const ip = new Map(st.personal.map((p, i) => [String(p.cedula), i])), il = new Map(st.labores.map((l, i) => [String(l.id), i]));
      for (const x of dd) st[x.k] = x.v;
      for (const { v } of pp) { const i = ip.get(String(v.cedula)); if (i != null) st.personal[i] = v; else st.personal.push(v); }
      for (const { v } of ll) { const i = il.get(String(v.id)); if (i != null) st.labores[i] = v; else st.labores.push(v); }
      st.labores.forEach(l => { delete l._a; });
      sbFoto(st); SB.ultimo = ahora; sbGuardarCache(st, ahora); return st;
    } catch (e) { console.warn('caché', e); }
  }
  sbPantalla('<p>Cargando la información en tiempo real…</p><p class="small" id="sbProg"></p>');
  const [dd, pp] = await Promise.all([sbTabla('docs'), sbTabla('personal')]);
  const ll = await sbTabla('labores', '', n => { const e = $('#sbProg'); if (e) e.textContent = 'Labores: ' + fmt0(n) + '…'; });
  const st = {}; for (const x of dd) st[x.k] = x.v;
  st.personal = pp.map(x => x.v); st.labores = ll.map(x => x.v).sort((a, b) => (+a.id || 0) - (+b.id || 0));
  sbFoto(st); SB.ultimo = ahora; sbGuardarCache(st, ahora);
  return st;
}
function sbGuardarCache(st, ahora) { try { idbSet('sbcache', { url: SB.url, ahora, st }).catch(() => { }); } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && SB.on && SB.listo && !_pend && DB) sbGuardarCache(DB, SB.ultimo); });
async function supaCargarInicial() {
  try { await dbxVolverDeOAuth(); } catch (e) { }
  let est; try { est = await sbRpc('estado', {}, true); } catch (e) { return sbError('No hay conexión con la base de datos: ' + (e.message || e)); }
  if (!est?.init) return sbMigrar();
  if (lsGet(SB_LS)) { try { await sbToken(); } catch (e) { if (!e.sinSes) return sbError('No hay conexión con la base de datos: ' + (e.message || e)); } }
  if (!SB.ses) await new Promise(res => {
    sbPantalla(`<h3>Iniciar sesión</h3>
      <label class="f">Usuario<input type="text" id="sbU" autocomplete="username"></label>
      <label class="f">Contraseña<input type="password" id="sbW" autocomplete="current-password"></label>
      <button class="btn pri" id="sbGo" style="width:100%;margin:8px 0">Ingresar</button><div id="sbMsg"></div>`);
    const go = async () => {
      const b = $('#sbGo'), usr = $('#sbU').value.trim().toLowerCase(), pw = $('#sbW').value; if (!usr || !pw) return; b.disabled = true; b.textContent = 'Verificando…';
      try {
        const r = await sbRpc('login_sistema', { p_usuario: usr, p_pwd: pw }, true);
        if (!r?.ok) throw new Error(r?.error === 'bloqueado' ? 'Demasiados intentos fallidos. Espere 15 minutos.' : 'Usuario o contraseña incorrectos.');
        sbGuardarSes(await sbAuth('token?grant_type=password', { email: r.email, password: pw }));
        window.__preLogin = { u: usr, w: pw }; res();
      } catch (e) { $('#sbMsg').innerHTML = `<div class="errbox">${esc(e.message || e)}</div>`; b.disabled = false; b.textContent = 'Ingresar'; }
    };
    $('#sbGo').onclick = go; ['#sbU', '#sbW'].forEach(k => $(k).onkeydown = e => { if (e.key === 'Enter') go(); }); setTimeout(() => $('#sbU')?.focus(), 50);
  });
  try { const st = await sbCargar(); $('#login').classList.remove('on'); return st; }
  catch (e) { return sbError('No se pudo cargar la información: ' + (e.message || e)); }
}
async function sbMigrar() { // primera vez: pasa la base de Dropbox a la base en tiempo real
  let st = null;
  if (lsGet(DBX_LS)) { try { await dbxAT(); sbPantalla('<p>Leyendo la base actual desde Dropbox…</p>'); st = await dbfLeer(); } catch (e) { console.warn(e); } }
  if (st && st.labores && st.personal) { // equipo con Dropbox conectado: el traspaso se hace solo, sin pedir contraseña
    try { await sbMigrarAuto(st); } catch (e) { return sbError('No se pudo pasar la información a la base en tiempo real: ' + (e.message || e)); }
    return supaCargarInicial();
  }
  if (!st) st = await new Promise(res => {
    sbPantalla(`<p>Para activar la base en tiempo real se necesita la base actual.</p>
      <button class="btn pri" id="sbDbx" style="width:100%;margin:6px 0">☁️ Traerla desde Dropbox</button>
      <label class="btn" style="width:100%;margin:6px 0;text-align:center">⬆ Cargar respaldo (.zip)<input type="file" id="sbImp" accept=".zip,.json,.gz" hidden></label><div id="sbMsg"></div>`);
    $('#sbDbx').onclick = () => dbxConectar();
    $('#sbImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const o = JSON.parse(await leerArchivoTexto(f)); if (!o.labores || !o.personal) throw new Error('El archivo no es un respaldo del sistema'); res(o); } catch (x) { $('#sbMsg').innerHTML = `<div class="errbox">${esc(x.message || x)}</div>`; } };
  });
  await new Promise(res => {
    sbPantalla(`<h3>Activar base en tiempo real</h3><p class="small">Base encontrada: <b>${fmt0(st.personal.length)}</b> colaboradores y <b>${fmt0(st.labores.length)}</b> labores. Ingrese con un <b>superusuario</b> para pasarla a la base en tiempo real (se hace una sola vez).</p>
      <label class="f">Usuario<input type="text" id="sbU" autocomplete="username"></label>
      <label class="f">Contraseña<input type="password" id="sbW" autocomplete="current-password"></label>
      <button class="btn pri" id="sbGo" style="width:100%;margin:8px 0">Activar y pasar la información</button><div id="sbMsg"></div>`);
    const go = async () => {
      const b = $('#sbGo'), usr = $('#sbU').value.trim().toLowerCase(), pw = $('#sbW').value, msg = t => $('#sbMsg').innerHTML = t;
      const u = (st.usuarios || []).find(x => (x.usuario || '').toLowerCase() === usr);
      if (!u || !u.hash || hashPwd(pw, u.salt) !== u.hash) return msg('<div class="errbox">Usuario o contraseña incorrectos.</div>');
      if (!u.superusuario) return msg('<div class="errbox">Solo un superusuario puede activar la base.</div>');
      b.disabled = true;
      try {
        msg('<p class="small">Creando acceso seguro…</p>');
        const r = await sbRpc('inicializar', { p_usuarios: st.usuarios, p_usuario: usr, p_pwd: pw }, true);
        if (!r?.ok) throw new Error(r?.error === 'ya_inicializada' ? 'La base ya fue activada desde otro equipo. Recargue la página.' : 'No se pudo crear el acceso (' + (r?.error || '?') + ')');
        sbGuardarSes(await sbAuth('token?grant_type=password', { email: r.email, password: pw }));
        SB.progreso = (t, i, n) => msg(`<p class="small">Pasando ${t === 'labores' ? 'labores' : t === 'personal' ? 'colaboradores' : 'parámetros y registros'}: ${fmt0(i)} de ${fmt0(n)}…</p>`);
        SB.snap = { d: new Map([['usuarios', JSON.stringify(st.usuarios)]]), p: new Map(), l: new Map() }; SB.listo = true;
        const prevDB = typeof DB !== 'undefined' ? DB : null; DB = st; USR = u;
        await sbSync(); SB.progreso = null; SB.listo = false; DB = prevDB; USR = null;
        window.__preLogin = { u: usr, w: pw }; res();
      } catch (e) { SB.progreso = null; msg(`<div class="errbox">${esc(e.message || e)}</div>`); b.disabled = false; }
    };
    $('#sbGo').onclick = go; ['#sbU', '#sbW'].forEach(k => $(k).onkeydown = e => { if (e.key === 'Enter') go(); });
  });
  try { const st2 = await sbCargar(); $('#login').classList.remove('on'); setTimeout(() => toast('✔ Base en tiempo real activada: ' + fmt0(st2.personal.length) + ' colaboradores y ' + fmt0(st2.labores.length) + ' labores', 6000), 1500); return st2; }
  catch (e) { return sbError('La información se pasó pero no se pudo abrir: ' + (e.message || e)); }
}
async function sbMigrarAuto(st) {
  const paso = t => sbPantalla(`<h3>Pasando la información a la base en tiempo real</h3><p class="small">No cierre esta ventana.</p><p>${t}</p>`);
  const lote = async (tabla, filas) => {
    let i = 0;
    while (i < filas.length) {
      let n = 0, tam = 0; while (i + n < filas.length && n < 1000 && tam < 2.5e6) { tam += filas[i + n].length; n++; }
      const r = await sbFetch('/rest/v1/rpc/migrar_lote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: `{"p_tabla":${JSON.stringify(tabla)},"p_filas":[${filas.slice(i, i + n).join(',')}]}` }, true);
      if (!r.ok) throw new Error(tabla + ' ' + r.status + ' ' + (await r.text()).slice(0, 160));
      i += n; paso(`${tabla === 'labores' ? 'Labores' : tabla === 'personal' ? 'Colaboradores' : 'Parámetros y registros'}: ${fmt0(i)} de ${fmt0(filas.length)}…`);
    }
  };
  const docs = Object.keys(st).filter(k => !SB_SKIP.has(k) && k !== 'usuarios').map(k => `{"k":${JSON.stringify(k)},"v":${JSON.stringify(st[k] ?? null)}}`);
  paso('Preparando…');
  await lote('docs', docs);
  await lote('personal', st.personal.map(p => `{"cedula":${JSON.stringify(String(p.cedula))},"v":${JSON.stringify(p)}}`));
  await lote('labores', st.labores.map(l => `{"id":${JSON.stringify(String(l.id))},"v":${JSON.stringify(sbLab(l))}}`));
  await lote('docs', [`{"k":"usuarios","v":${JSON.stringify(st.usuarios || [])}}`]);
  const f = await sbRpc('migrar_fin', {}, true); if (!f?.ok) throw new Error('No se pudo cerrar el traspaso');
  setTimeout(() => toast('✔ Toda la información quedó en la base en tiempo real (' + fmt0(st.personal.length) + ' colaboradores, ' + fmt0(st.labores.length) + ' labores)', 7000), 2500);
}
function sbActivar() { // se llama cuando la información ya está en pantalla
  if (!SB.on || SB.listo) return;
  SB.listo = true; sbRealtime();
  setTimeout(() => sbSync().catch(() => { }), 800);
  setTimeout(sbRespaldoDropbox, 60000); setInterval(sbRespaldoDropbox, 3600000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SB.ws && SB.ws.readyState !== 1) sbRealtime(); });
}
