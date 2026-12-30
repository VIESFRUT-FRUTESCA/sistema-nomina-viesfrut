'use strict';
/* =====================================================================
   VIESFRUT · Sistema de Nómina 2026 — núcleo (estado, utilidades, Excel)
   ===================================================================== */
const VERSION = 'VF-NOMINA-1.10';
const CARGOS = ['BOMBERO','CONTROLADOR DE MALEZA','DESCHANTADOR','DESHOJADOR','GUARDIA','LOTERO','LOTERO POLIVALENTE','REGADOR','SELECTOR'];
const DIAS = ['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
const DIAS3 = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const TIPOS_MOV = {
  egreso: ['MULTAS','COMEDOR (DESAYUNOS/MERIENDAS)','ANTICIPOS','ANTICIPO DECIMO TERCERO','ANTICIPO DECIMO CUARTO','ANTICIPO UTILIDADES','PREST. QUIROGRAFARIO','PREST. HIPOTECARIO','EXT. CONYUGE','PENSION ALIMENTICIA','IMP. A LA RENTA','PAGO DE MAS / DUPLICADO','FALTA INJUSTIFICADA','OTROS DESCUENTOS'],
  ingreso: ['HORAS EXTRAS','BONIFICACION','MOVILIZACION','ALIMENTACION','REEMBOLSOS','AJUSTES DE SUELDOS PENDIENTES','OTROS INGRESOS']
};
const DEF_CONFIG = {
  empresa:'VIESFRUT S.A.', sbu:482, valorDiaGanado:15.667, iess:0.0945, iessDirectivo:0.176,
  racimosPersonaDia:90, costoCaja:0.43, adicEspecialista:6, integral:6.267,
  tarifaCosechaContratista:0.275, bonoCosechaFinde:10,
  semVerde:[0.95,1.05], semAmarillo:[0.90,1.10],
  ganados5:2, ganados4:1, diasMesCompleto:20, usarRegistroManual:false, inicioAprob:'2026-11-16', urlSistema:'', empresaHac:{ 'SAN JUAN 2':'FRUTESCA' }, progCampo:{}
};

/* ---------------- utilidades ---------------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; };
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const fmt = (n, d=2) => (n == null || !isFinite(n)) ? '' : Number(n).toLocaleString('es-EC', {minimumFractionDigits:d, maximumFractionDigits:d});
const fmt0 = n => fmt(n, 0);
const fmtP = n => (n == null || !isFinite(n)) ? '—' : (n*100).toLocaleString('es-EC', {maximumFractionDigits:1}) + '%';
const money = n => '$ ' + fmt(n);
const uniq = a => [...new Set(a)];
const sum = (a, f = x => x) => a.reduce((s, x) => s + N(f(x)), 0);
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const DAY = 864e5;
const isoToT = iso => Date.parse(iso + 'T00:00:00Z');
const tToIso = t => new Date(t).toISOString().slice(0, 10);
const addDays = (iso, n) => tToIso(isoToT(iso) + n * DAY);
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const dowIdx = iso => (new Date(isoToT(iso)).getUTCDay() + 6) % 7; // 0 = lunes
const fmtDate = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms); }
/* nombre propio: "PEREZ DE LA CRUZ JUAN" → "Perez de la Cruz Juan" (solo presentación) */
const NP_MIN = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
function nomP(s) { return String(s || '').toLowerCase().split(/(\s+)/).map((w, i) => /^\s+$/.test(w) || (i && NP_MIN.has(w)) ? w : w.replace(/^(\p{L})/u, c => c.toUpperCase())).join(''); }
function opt(v, label, sel) { return `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label ?? v)}</option>`; }
function opts(list, sel, all) { return (all ? opt('', all, !sel) : '') + list.map(x => typeof x === 'object' ? opt(x.v, x.l, x.v == sel) : opt(x, x, x == sel)).join(''); }
function cedulaValida(c) {
  if (!/^\d{10}$/.test(c)) return false;
  const p = +c.slice(0, 2); if (p < 1 || (p > 24 && p !== 30)) return false;
  let s = 0; for (let i = 0; i < 9; i++) { let d = +c[i] * (i % 2 ? 1 : 2); if (d > 9) d -= 9; s += d; }
  return (10 - s % 10) % 10 === +c[9];
}

/* ---------------- calendario operativo ---------------- */
const _opCache = new Map();
function opInfo(iso) {
  let r = _opCache.get(iso); if (r) return r;
  const t = isoToT(iso); const cal = [...DB.calendario].sort((a, b) => b.inicio.localeCompare(a.inicio));
  let c = cal.find(c => t >= isoToT(c.inicio)) || cal[cal.length - 1];
  let sem = Math.floor((t - isoToT(c.inicio)) / DAY / 7) + 1;
  if (c.semanas && sem > c.semanas) { sem = c.semanas; }
  r = { anio: c.anio, semana: sem, periodo: Math.min(13, Math.ceil(sem / 4)), mes: +iso.slice(5, 7), anioCal: +iso.slice(0, 4), dow: dowIdx(iso) };
  _opCache.set(iso, r); return r;
}
function weekRange(anio, sem) {
  const c = DB.calendario.find(c => c.anio == anio); if (!c) return null;
  const ini = addDays(c.inicio, (sem - 1) * 7); return { ini, fin: addDays(ini, 6) };
}
function weeksOfYear(anio) { const c = DB.calendario.find(c => c.anio == anio); return c ? (c.semanas || 52) : 52; }
function corteRange(anio, corte, desde, hasta) {
  desde = +desde; hasta = +hasta || desde; if (hasta < desde) [desde, hasta] = [hasta, desde];
  if (corte === 'Semana') return { ini: weekRange(anio, desde).ini, fin: weekRange(anio, hasta).fin };
  if (corte === 'Periodo') return { ini: weekRange(anio, (desde - 1) * 4 + 1).ini, fin: weekRange(anio, Math.min(weeksOfYear(anio), hasta === 13 ? weeksOfYear(anio) : hasta * 4)).fin };
  const ini = `${anio}-${String(desde).padStart(2, '0')}-01`;
  const fin = tToIso(Date.UTC(anio, hasta, 0)); return { ini, fin };
}

/* ---------------- clasificación ---------------- */
function areaDe(cod) {
  cod = String(cod || '').toUpperCase();
  if (cod.startsWith('CO')) return 'COSECHA';
  if (cod.startsWith('EM') || cod === 'SA17') return 'EMPAQUE';
  if (cod.startsWith('CI') || cod === 'SA14' || cod === 'AJCN') return 'NOVEDAD';
  return 'CAMPO';
}
const esContratista = col => /^CONTRATISTA/.test(col || '');

/* ---------------- estado / persistencia ---------------- */
let DB = null;
const IDB_NAME = 'viesfrut_nomina', IDB_STORE = 'state';
function idbOpen() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('IndexedDB no disponible'));
    const rq = indexedDB.open(IDB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(IDB_STORE);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function idbGet(k) { const db = await idbOpen(); return new Promise((res, rej) => { const rq = db.transaction(IDB_STORE).objectStore(IDB_STORE).get(k); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); }
async function idbSet(k, v) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
let _saveH = null, persistOK = true;
let _pend = false;
function navegador() { const u = navigator.userAgent; return /Edg\//.test(u) ? 'Microsoft Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Google Chrome' : /Safari\//.test(u) ? 'Safari' : 'este navegador'; }
async function saveNow() { if (typeof SB !== 'undefined' && SB.on && SB.listo) { clearTimeout(SB.timer); DB.modificado = new Date().toISOString(); _pend = true; return sbSync(); } if (typeof GH_MODE !== 'undefined' && GH_MODE && DBF.dir) { clearTimeout(DBF.timer); DB.modificado = new Date().toISOString(); _pend = true; /* avisa si se cierra o recarga antes de terminar de subir a Dropbox */ try { await idbSet('db', DB); } catch (e) { } return dbfEscribir(); } if (typeof CLOUD !== 'undefined' && CLOUD.on) return nubeGuardar(); clearTimeout(_saveH); _pend = false; try { await idbSet('db', DB); persistOK = true; $('#saveState').textContent = 'Guardado ' + new Date().toLocaleTimeString('es-EC', {hour:'2-digit', minute:'2-digit'}); } catch (e) { persistOK = false; $('#saveState').innerHTML = '<b style="color:#ffb4b4">No se pudo guardar en el navegador.</b> Use Datos → Respaldo.'; console.error(e); } }
window.addEventListener('beforeunload', e => { if (_pend) { saveNow(); e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && _pend) saveNow(); });
function save() {
  DB.modificado = new Date().toISOString(); _pend = true;
  if (typeof CLOUD !== 'undefined' && CLOUD.on) { if (!CLOUD.ro) { estadoNube('Cambios por guardar…'); nubeProgramar(); } return; }
  if (typeof SB !== 'undefined' && SB.on) { if (SB.listo) { $('#saveState').textContent = 'Guardando en la nube…'; sbProgramar(); } return; }
  if (typeof GH_MODE !== 'undefined' && GH_MODE && DBF.dir) { $('#saveState').textContent = 'Guardando en Dropbox…'; dbfProgramar(); return; }
  $('#saveState').textContent = 'Guardando…';
  clearTimeout(_saveH);
  _saveH = setTimeout(async () => { _pend = false;
    try { await idbSet('db', DB); persistOK = true; $('#saveState').textContent = 'Guardado ' + new Date().toLocaleTimeString('es-EC', {hour:'2-digit', minute:'2-digit'}); }
    catch (e) { persistOK = false; $('#saveState').innerHTML = '<b style="color:#ffb4b4">No se pudo guardar en el navegador.</b> Use Datos → Respaldo.'; console.error(e); }
  }, 600);
}

function buildFromBase() {
  const B = BASE;
  const pk = B.laboresPack, D = pk.dicts, d0 = isoToT(pk.d0);
  const labores = pk.rows.map((r, i) => ({
    id: i + 1, f: tToIso(d0 + r[0] * DAY), col: D.col[r[1]], ced: D.ced[r[2]], nom: D.nom[r[3]], cod: D.cod[r[4]], lab: D.lab[r[5]],
    cant: r[6], rac: r[7], ratio: r[8], cajas: r[9], uni: D.uni[r[10]], vu: r[11], tot: r[12], tipo: D.tipo[r[13]], cta: D.cta[r[14]], sg: D.sg[r[15]],
    hac: D.hac[r[16]], est: D.est[r[17]], lote: D.lote[r[18]], obs: D.obs[r[19]], src: D.src[r[20]]
  }));
  const conv = p => { const o = {}; for (const [k, v] of Object.entries(p || {})) o[`2026-${String(k).padStart(2, '0')}`] = v; return o; };
  const prestamos = B.prestamos.map(p => {
    const pagos = conv(p.pagos2026); const vals = Object.values(pagos).filter(v => v > 0);
    const freq = {}; vals.forEach(v => freq[v] = (freq[v] || 0) + 1);
    const cuota = vals.length ? +Object.entries(freq).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0] : 0;
    return { id: p.id, razon: p.razon, semana: p.semana, finca: p.finca, cedula: p.cedula, nombre: p.nombre, valor: p.valor, saldoAnt: p.saldoAnt, cuota, inicio: '', pagos, estado: p.estado };
  });
  const epps = B.epps.map(e => {
    const sn = +(String(e.semana).replace(/\D/g, '')) || 1;
    return { id: e.id, semana: e.semana, inicio: `2026-${String(sn).padStart(2, '0')}`, cedula: e.cedula, nombre: e.nombre, valor: e.valor, cuotas: e.cuotas, detalle: e.detalle, pagos: conv(e.pagos) };
  });
  const _st = {
    version: VERSION, creado: new Date().toISOString(), modificado: null, seq: labores.length + 1,
    config: structuredClone(DEF_CONFIG),
    calendario: B.calendario.filter(c => c.inicio),
    personal: (P => (pasivarNoListado(P), P))(B.personal.map(p => ({ ...p, horas: p.horas || 1, sueldo: p.sueldo || 482, estado: p.estado || 'A' }))),
    tarCampo: agregarGuardia(B.tarCampo.map(t => ({ ...t }))), tarContr: B.tarContr, empAut: B.empAut, fla: B.fla.map(f => f.hacienda === 'TRES MARIAS' ? { ...f, sector: 'SECTOR I' } : f), laboresCargo: B.laboresCargo, lotes: B.lotes,
    registro: B.registro, labores, prestamos, epps, movimientos: [], cierres: {}, procesos: [], cortesPago: cortesIniciales(), respaldos: [], ...extrasVacaciones(), ...extrasBase(), ...extrasSeguridad(), ...extrasEmpaque(), cuadrillas: ['VIESFRUT', 'FRUTESCA', 'CONTRATISTA PARRALES', 'CONTRATISTA VARGAS', 'CONTRATISTA RODRIGUEZ', 'CONTRATISTA OCHOA'],
  };
  unificarRecibidor(_st); return _st;
}

function extrasBase() {
  const B = BASE, ud = B.utilDias2025 || {};
  return { cargas: (B.cargas || []).map(c => ({ ...c })), sriCargas: B.sriCargas || {},
    util: { 2025: { monto: 0, dias: Object.fromEntries(Object.entries(ud).map(([c, o]) => [c, o.dias])) } },
    utilNombres: Object.fromEntries(Object.entries(ud).map(([c, o]) => [c, o.nom])) };
}
function extrasEmpaque() { return { tiposCaja: [{ nombre: 'CAJA 43 LB', peso: 43 }, { nombre: 'CAJA 44 LB', peso: 44 }, { nombre: 'CAJA 41.5 LB', peso: 41.5 }], empacadoras: ['FRUTA DE PAN', 'MARIA AUXILIADORA', 'PAULITA', 'PORVENIR', 'PREVISORA 1-2', 'PREVISORA 3', 'SAN JUAN 3', 'TRES MARIAS', 'SAN JUAN 2'] }; }
function agregarGuardia(T) { if (!T.some(t => t.cod === 'GU01')) T.push({ cod: 'GU01', contab: '', grupo: 'GUARDIANIA', cc: '', labor: 'Guardianía / vigilancia (jornal)', status: 'activo', cuenta: 'Labores de Campo', subgrupo: 'GUARDIANIA', unidad: 'JORNAL', jornal: 15.43, integral: 6.267, diario: 21.697 }); return T; }
function unificarRecibidor(st) { (st.personal || []).forEach(p => { if (/ANOTADOR|RECIBIDOR DE FRUTA/.test(norm(p.subcargo))) p.subcargo = 'ANOTADORA DE CINTA'; if (/ANOTADOR/.test(norm(p.cargoFinca))) p.cargoFinca = 'RECIBIDOR DE FRUTA'; if (/ANOTADOR|RECIBIDOR DE FRUTA/.test(norm(p.cargo))) p.cargo = 'ANOTADORA DE CINTA'; }); const f = (st.empAut?.filas || []).find(x => x.cod === 'EM13'); if (f) f.labor = 'Recibidor de fruta (anotadora de cinta)'; return st; }
/* calendario de pagos 2026 tomado de CORTES DE NOMINA 2026.xlsx (fechas con año corregido) */
function cortesIniciales() { const T = [[1, 1, 4, 2, '2026-01-16', 4, '2026-01-30'], [2, 5, 8, 6, '2026-02-13', 8, '2026-02-27'], [3, 9, 13, 10, '2026-03-13', 12, '2026-03-27'], [4, 14, 17, 15, '2026-04-17', 17, '2026-05-01'], [5, 18, 21, 19, '2026-05-15', 21, '2026-05-29'], [6, 22, 25, 23, '2026-06-12', 25, '2026-06-26'], [7, 26, 30, 28, '2026-07-18', 30, '2026-07-31'], [8, 31, 34, 32, '2026-08-14', 34, '2026-08-28'], [9, 35, 39, 36, '2026-09-11', 39, '2026-10-02'], [10, 40, 43, 41, '2026-10-16', 43, '2026-10-30'], [11, 44, 47, 45, '2026-11-13', 47, '2026-11-27'], [12, 48, 52, 49, '2026-12-11', 52, '2027-01-01']];
  return { 2026: T.map(([m, sIni, sFin, qSem, qPago, fSem, fPago]) => ({ m, sIni, sFin, qSem, qPago, fSem, fPago })) }; }
function extrasVacaciones() { const V = BASE.vac || { iess: {}, ing: {}, desc: [] }; return { vacIESS: JSON.parse(JSON.stringify(V.iess)), vacIng: JSON.parse(JSON.stringify(V.ing)), vacDesc: JSON.parse(JSON.stringify(V.desc)), consec: {} }; }
function extrasSeguridad() { return { usuarios: [], perfiles: perfilesBase(), aprob: {}, aprobNomina: {}, auditoria: [] }; }
/* quien no consta en el listado vigente pasa a pasivo (se conserva para el historial de labores) */
function pasivarNoListado(P) { const enL = new Set(BASE.personal.filter(p => p.enListado).map(p => p.cedula)); for (const p of P) if (!enL.has(p.cedula) && !p._mod && !p.enListado && p.estado !== 'I') { p.estado = 'I'; p.motivoSalida = p.motivoSalida || 'NO CONSTA EN LISTADO VIGENTE'; } }
/* migra datos guardados de la versión 1.0 conservando lo ingresado */
function fixCal2027(st) {
  if (!st.calendario || (st.config || {}).cal2027) return false;
  { // 2026 cierra el 27/12/2026; 2027 inicia el 28/12/2026 y los años siguientes continúan semana a semana
    const C = st.calendario, c26 = C.find(c => c.anio == 2026);
    if (c26 && c26.inicio === '2025-12-29') { c26.semanas = 52; c26.fin = '2026-12-27'; let ini = '2026-12-28';
      for (const a of [2027, 2028, 2029, 2030]) { let c = C.find(x => x.anio == a); if (!c) { c = { anio: a }; C.push(c); } c.inicio = ini; c.semanas = 52; c.fin = addDays(ini, 52 * 7 - 1); ini = addDays(c.fin, 1); }
      C.sort((a, b) => a.anio - b.anio); if (st.cortesPago) { delete st.cortesPago[2027]; delete st.cortesPago[2028]; } if (st.cortesEstado) { delete st.cortesEstado[2027]; delete st.cortesEstado[2028]; } }
    st.config = st.config || {}; st.config.cal2027 = true; }
  typeof _opCache !== 'undefined' && _opCache.clear?.(); return true;
}
function migrar(st) {
  if (st.version === 'VF-NOMINA-1.0') {
    const bp = new Map(BASE.personal.map(p => [p.cedula, p]));
    for (const p of st.personal) { const b = bp.get(p.cedula); if (!b) continue; for (const [k, v] of Object.entries(b)) if (v !== '' && v != null && (!p._mod || p[k] === undefined || p[k] === '')) p[k] = v; }
    const have = new Set(st.personal.map(p => p.cedula)); BASE.personal.forEach(b => { if (!have.has(b.cedula)) st.personal.push({ ...b }); });
    Object.assign(st, extrasBase()); st.version = 'VF-NOMINA-1.1';
  }
  if (st.version === 'VF-NOMINA-1.1') { pasivarNoListado(st.personal); st.version = 'VF-NOMINA-1.2'; }
  if (st.version === 'VF-NOMINA-1.2') { Object.assign(st, extrasSeguridad()); (st.fla || []).forEach(f => { if (f.hacienda === 'TRES MARIAS') f.sector = 'SECTOR I'; }); st.version = 'VF-NOMINA-1.3'; }
  if (st.version === 'VF-NOMINA-1.3') { Object.assign(st, extrasEmpaque()); st.version = 'VF-NOMINA-1.4'; }
  if (st.version === 'VF-NOMINA-1.4') { agregarGuardia(st.tarCampo); if (st.config) st.config.usarRegistroManual = false; st.version = 'VF-NOMINA-1.5'; }
  if (st.version === 'VF-NOMINA-1.5') { unificarRecibidor(st); if (st.config) st.config.tarifaCosechaContratista = 0.275; const pj = (st.perfiles || []).find(p => p.id === 'JEFE_COSECHA'), pb = perfilesBase().find(p => p.id === 'JEFE_COSECHA'); if (pj) { pj.nombre = pb.nombre; pj.desc = pb.desc; } st.procesos = st.procesos || []; st.version = 'VF-NOMINA-1.6'; }
  if (st.version === 'VF-NOMINA-1.6') { Object.assign(st, extrasVacaciones()); st.version = 'VF-NOMINA-1.7'; }
  if (st.version === 'VF-NOMINA-1.7') { (st.perfiles || []).forEach(darReportes); st.version = 'VF-NOMINA-1.8'; }
  if (st.version === 'VF-NOMINA-1.8') { (st.perfiles || []).forEach(darReportes); st.cortesPago = st.cortesPago || cortesIniciales(); st.respaldos = st.respaldos || []; st.version = 'VF-NOMINA-1.9'; }
  if (st.version === 'VF-NOMINA-1.9') { st.config = st.config || {}; st.config.quincenaPct = 0.5; st.version = VERSION; }
  unificarRecibidor(st);
  fixCal2027(st);
  if (st.empAut?.filas) st.empAut.filas.forEach(f => { f.req = (f.req || []).map(v => Math.max(0, Math.trunc(+v || 0))); });
  if (st.perfiles && !st.perfiles.some(p => p.id === 'MAYORDOMO_EMP')) { const pm = perfilesBase().find(p => p.id === 'MAYORDOMO_EMP'); if (pm) st.perfiles.push(pm); }
  if (st.perfiles && !st.perfiles.some(p => p.id === 'TRAB_SOCIAL')) { const pm = perfilesBase().find(p => p.id === 'TRAB_SOCIAL'); if (pm) st.perfiles.push(pm); }
  return st;
}
/* índices derivados (se reconstruyen tras cambios) */
let IX = {};
/* asignación estándar de labores culturales por cargo (RRHH) */
const LC_ESTANDAR = [['Enfunde - Proteccion', 'LOTERO'], ['Ensunche (Tarifa Nueva)', 'LOTERO'], ['Ensunche (1 Vuelta)', 'LOTERO'], ['Deshoje (Tarifa Nueva)', 'DESHOJADOR'], ['Desvío de Hijos (Tarifa Nueva)', 'DESHOJADOR'], ['Destalle (Tarifa Nueva)', 'DESHOJADOR'], ['Aplicar Selección-Calostro-Condon-Sacar Hijos de Agua', 'SELECTOR'], ['Control Quimico (Aplicar herbicida Tarifa Nueva)', 'CONTROLADOR DE MALEZA'], ['Limpieza de Matas o Deschante', 'DESCHANTADOR'], ['Riego Gran Cañon (Tarifa Nueva)', 'REGADOR'], ['Riego Subfoliar (Tarifa Nueva)', 'REGADOR'], ['Precalibrando', 'LOTERO POLIVALENTE'], ['Cosecha', 'LOTERO POLIVALENTE']];
const lcK = s => String(norm(s)).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '');
function aplicarLcEstandar() { const T = DB.tarCampo || [], ok = [], pend = []; let LC = DB.laboresCargo || []; for (const [lab, cargo] of LC_ESTANDAR) { const k = lcK(lab), M = T.filter(x => lcK(x.labor) === k); if (!M.length) { pend.push(lab); continue; } for (const t of M) { const cod = String(t.cod).toUpperCase(); LC = LC.filter(x => String(x.cod || '').toUpperCase() !== cod); LC.push({ cod, labor: t.labor, cargo }); ok.push(cod); } } DB.laboresCargo = LC; DB.config.lcEstandar = { ts: new Date().toISOString(), ok: ok.length, pend }; return { ok, pend }; }
function reindex() {
  try { aplicarEmpresas(); } catch (e) { }
  IX.pByCed = new Map(DB.personal.map(p => [p.cedula, p]));
  IX.pByNom = new Map(DB.personal.map(p => [norm(p.nombre), p]));
  IX.tar = new Map(DB.tarCampo.map(t => [t.cod.toUpperCase(), t]));
  IX.tarC = new Map(DB.tarContr.map(t => [t.cod.toUpperCase(), t]));
  IX.fla = new Map(DB.fla.map(f => [f.hacienda, f]));
  if (DB.config && !DB.config.lcEstandar && (DB.tarCampo || []).length) aplicarLcEstandar(); // asignación estándar de labores por cargo (una sola vez)
  if (!DB.config?.destalleSeparado) (DB.laboresCargo || []).forEach(x => { if (norm(x.cargo) === 'DESTALLADOR') x.cargo = 'DESHOJADOR'; }); // el destalle es otra labor del deshojador (Parámetros › Labores por cargo)
  IX.codCargo = new Map(DB.laboresCargo.filter(x => x.cod && x.cargo !== 'DESTALLADOR').map(x => [x.cod.toUpperCase(), x.cargo]));
  ['LC17D', 'LC17B'].forEach(c => IX.codCargo.set(c, 'BOMBERO'));
  IX.empCod = new Map(DB.empAut.filas.map(f => [f.cod, f]));
  IX.haciendas = DB.fla.map(f => f.hacienda);
  { const zh = new Map(); DB.fla.forEach(f => { const z = zonaTxt(f.sector); if (z !== f.sector) f.sector = z; zh.set(f.hacienda, z); });
    DB.lotes.forEach(l => { const z = zh.get(l.hacienda) || zonaTxt(l.sector); if (z && z !== l.sector) l.sector = z; });
    (DB.usuarios || []).forEach(u => { if (Array.isArray(u.sectores) && u.sectores.some(x => zonaTxt(x) !== x)) u.sectores = u.sectores.map(zonaTxt); }); }
  IX.sectores = uniq(DB.fla.map(f => f.sector));
  IX.maxFecha = DB.labores.reduce((m, l) => l.f > m ? l.f : m, '');
  const wk = {};
  for (const l of DB.labores) { l._a = areaDe(l.cod); if (l._a !== 'NOVEDAD') { const o = opInfo(l.f), k = o.anio * 100 + o.semana; const w = wk[k] || (wk[k] = { n: 0, f: '' }); w.n++; if (l.f > w.f) w.f = l.f; } }
  const ks = Object.keys(wk).map(Number).sort((a, b) => b - a); const k = ks.find(k => wk[k].n >= 300) ?? ks[0];
  IX.refFecha = k ? wk[k].f : (IX.maxFecha || todayIso());
}
function personaDe(l) { return (l.ced && IX.pByCed.get(l.ced)) || IX.pByNom.get(norm(l.nom)) || null; }
/* ---------- Zonas (grupos de haciendas, antes «sector») y sectores A/B/C dentro de cada hacienda (antes «área» del lote) ----------
   Los cambios rigen desde una fecha de corte (inicio de mes o de año): los cortes anteriores conservan la estructura con que se trabajaron. */
const zonaTxt = s => String(s || '').trim().toUpperCase().replace(/^SECTOR\s+(I{1,3}|IV|V)$/, 'ZONA $1');
const secLote = a => { const s = String(a || '').trim().toUpperCase().replace(/^SECTOR\s+/, ''); if (!s) return 'A'; if (/^PREVISORA\s*1$/.test(s)) return 'A'; if (/^PREVISORA\s*2$/.test(s)) return 'B'; return s; };
const ZONAS_BASE = ['ZONA I', 'ZONA II', 'ZONA III'], SECTORES_LOTE = ['A', 'B', 'C', 'D', 'E'];
function vigenteEn(tipo, clave, actual, fecha) { // valor que regía en la fecha según el historial de cambios
  if (!fecha) return actual; let v = actual;
  const H = (DB.config.histEstructura || []).filter(h => h.tipo === tipo && h.clave === clave).sort((a, b) => b.desde.localeCompare(a.desde) || String(b.ts).localeCompare(String(a.ts)));
  for (const h of H) if (fecha < h.desde) v = h.antes;
  return v;
}
function regCambioEstructura(tipo, clave, antes, despues, desde) {
  const H = (DB.config.histEstructura = DB.config.histEstructura || []), h0 = H.find(h => h.tipo === tipo && h.clave === clave && h.desde === desde);
  if (h0) { h0.despues = despues; h0.ts = new Date().toISOString(); h0.u = USR?.usuario || ''; if (h0.antes === despues) H.splice(H.indexOf(h0), 1); } // varios ajustes en el mismo corte quedan como un solo cambio
  else H.push({ tipo, clave, antes, despues, desde, u: USR?.usuario || '', ts: new Date().toISOString() });
  audit(tipo === 'ZONA' ? 'Zona de hacienda cambiada' : 'Sector de lote cambiado', `${clave}: ${antes || '—'} → ${despues} · rige desde ${fmtDate(desde)}`);
}
function sectorDe(h, fecha) { // zona de la hacienda en la fecha (por defecto hoy: los cambios programados rigen desde su corte)
  fecha = fecha || todayIso();
  let f = IX.fla.get(h); if (!f) { const first = IX.haciendas.find(x => String(h || '').startsWith(x) || String(h || '').includes(x)); f = first ? IX.fla.get(first) : null; }
  if (!f) return 'OTROS'; return vigenteEn('ZONA', f.hacienda, zonaTxt(f.sector), fecha);
}
const zonaDe = sectorDe;
/* Sector de un lote: solo existe cuando la hacienda está dividida entre dos o más administradores (Parámetros › Administradores por sector):
   cada administrador es un sector (A, B, C… en el orden de la división). Con un solo administrador toda la hacienda es Sector A.
   El personal operativo se sigue asignando por lotes. */
function sectorActualLote(l) {
  const A = typeof adminsHac === 'function' ? adminsHac(l.hacienda) : []; if (A.length <= 1) return 'A';
  const k = typeof loteKey === 'function' ? loteKey(l.lote) : String(l.lote), i = A.findIndex(a => (a.lotes || []).includes(k));
  return i < 0 ? 'SIN ASIGNAR' : (SECTORES_LOTE[i] || String(i + 1));
}
const sectorLoteDe = (l, fecha) => vigenteEn('SECTOR', l.hacienda + '|' + String(l.lote).toUpperCase(), sectorActualLote(l), fecha || todayIso());
const cambiosProgramados = () => (DB.config.histEstructura || []).filter(h => h.desde > todayIso()).sort((a, b) => a.desde.localeCompare(b.desde));
function pedirVigencia(txt) {
  return new Promise(res => {
    const hoy = todayIso(), y = +hoy.slice(0, 4), m = +hoy.slice(5, 7), p2 = n => String(n).padStart(2, '0');
    const m0 = hoy.slice(0, 7) + '-01', nx = m === 12 ? `${y + 1}-01-01` : `${y}-${p2(m + 1)}-01`, a0 = `${y}-01-01`, a1 = `${y + 1}-01-01`;
    modal(`<h3>¿Desde qué corte rige el cambio?</h3><p class="sub">${txt}</p><p class="small">Los cortes anteriores (meses o años ya trabajados) conservan la estructura con que se registraron; reportes, cumplimiento y responsabilidades de esos periodos no cambian.</p>
     <div class="fgrid"><label class="f w2">Vigente desde<select id="vgS">${opts([{ v: m0, l: 'Inicio de este mes · ' + fmtDate(m0) }, { v: nx, l: 'Inicio del próximo mes · ' + fmtDate(nx) }, { v: a0, l: 'Inicio de este año · ' + fmtDate(a0) }, { v: a1, l: 'Inicio del próximo año · ' + fmtDate(a1) }], m0)}</select></label></div>
     <div class="row" style="margin-top:12px"><button class="btn pri" id="vgOk">Aplicar cambio</button><button class="btn" id="vgNo">Cancelar</button></div>`, () => {
      $('#vgOk').onclick = () => { const v = $('#vgS').value; closeModal(); res(v); }; $('#vgNo').onclick = () => { closeModal(); res(null); };
    });
  });
}
function hacBase(h) { if (IX.fla.has(h)) return h; return IX.haciendas.find(x => String(h || '').startsWith(x)) || h; }
function esAfiliado(p, est) {
  const c = norm(p?.contrato);
  if (c.includes('EVENTUAL') || c.includes('FACTURACI')) return false;
  if (c.includes('INDEFINIDO') || c.includes('PARCIAL') || c.includes('FIJO') || c.includes('PRUEBA')) return true;
  return norm(est) === 'AFILIADO';
}
/* Décimos pagados en el rol. Contrato eventual o de facturación, en las dos nóminas: siempre, sin excepción (RRHH, 29/12/2026). Afiliado: según ficha (SI) */
const decEnRol = (p, k) => esEvDec(p) || (p?.[k] === 'SI' && (esAfiliado(p) || norm(p?.nomina) === 'ADMINISTRATIVA'));
const decSem = (p, k, afil, fin) => afil ? p?.[k] === 'SI' : fin >= heOperDesde() && esEvDec(p); // operativa: a eventuales y facturación desde el corte de diciembre 2026; los anteriores no cambian
const decFila = (r, k) => r.dRol ? (r.dRol[k] || 'NO') : decTxt(r.p, k); // mes entregado: la condición con la que se pagó
const decTxt = (p, k) => esEvDec(p) ? 'SI' : p?.[k] || ''; // lo que se muestra en nóminas, listados y fichas
const TIPO_SUBS = 'SUBSIDIOS VIVIENDA CS'; // ingreso no aportable, solo nómina administrativa
const TIPOS_ADM_EG = ['PRESTAMOS EMPRESARIALES', 'EPPs Y UNIFORMES', 'DIAS NO LABORADOS', 'SUBSIDIO IESS']; // descuentos que se registran como rubro solo en la nómina administrativa
let _ultId = 0;
function nuevoId() { let x = Date.now() * 1000 + Math.floor(Math.random() * 1000); if (x <= _ultId) x = _ultId + 1; _ultId = x; DB.seq = (DB.seq || 0) + 1; return x; }
function nuevaLabor(o) {
  const l = { id: nuevoId(), f: o.f, col: o.col || 'VIESFRUT', ced: o.ced || '', nom: o.nom || '', cod: o.cod, lab: o.lab || '', cant: N(o.cant), rac: N(o.rac), ratio: N(o.ratio), cajas: N(o.cajas),
    uni: o.uni || '', vu: N(o.vu), tot: r2(N(o.tot)), tipo: o.tipo || '', cta: o.cta || '', sg: o.sg || '', hac: o.hac || '', est: o.est || '', lote: o.lote || '', obs: o.obs || '', src: o.src || 'SISTEMA', grp: o.grp || '', usr: (typeof USR !== 'undefined' && USR) ? USR.usuario : '' };
  l._a = areaDe(l.cod); DB.labores.push(l); if (l.f > IX.maxFecha) IX.maxFecha = l.f; return l;
}
/* Historial de contratos: condición vigente en una fecha (eventual → indefinido, cambios de sueldo/jornada) */
const COND_KEYS = ['contrato', 'nomina', 'sueldo', 'horas', 'd13', 'd14', 'fr', 'relacionTrabajo', 'codSectorial'];
function condEn(p, f) { if (!p || !f || !Array.isArray(p.histCont) || !p.histCont.length) return p; const h = p.histCont.find(x => x.desde <= f && f <= x.hasta); if (!h) return p; const o = { ...p, _hist: h }; for (const k of COND_KEYS) if (k in h) o[k] = h[k]; return o; }
function migrarFIess(st) { let n = 0; for (const p of st.personal || []) if (!p.fIess && p.fIngreso && /INDEFINIDO|PARCIAL|FIJO|PRUEBA/.test(norm(p.contrato))) { p.fIess = p.fIngreso; n++; } return n; }
function migrarHistCont() { // arma el historial de contratos con las nóminas entregadas (cambios eventual ↔ afiliado)
  if (DB.config.histContMig || !DB.nomHist || typeof histRows !== 'function') return 0; const ks = Object.keys(DB.nomHist).sort(), afilC = c => /INDEFINIDO|PARCIAL|FIJO|PRUEBA/.test(norm(c)); let n = 0;
  const porCed = new Map(); for (const k of ks) for (const r of histRows(k)) { if (!r.ced) continue; (porCed.get(String(r.ced)) || porCed.set(String(r.ced), []).get(String(r.ced))).push({ k, r }); }
  for (const p of DB.personal) { if (p.histCont?.length || p.nomina === 'CONTRATISTA') continue; const L = porCed.get(String(p.cedula)); if (!L || L.length < 2) continue;
    const blocks = []; for (const x of L) { const a = afilC(x.r.contrato); const b = blocks[blocks.length - 1]; if (b && b.a === a) b.k2 = x.k, b.r2 = x.r; else blocks.push({ a, k1: x.k, k2: x.k, r1: x.r, r2: x.r }); }
    if (blocks.length < 2 || blocks[blocks.length - 1].a !== afilC(p.contrato)) continue;
    const H = []; let desde = p.fIngreso && p.fIngreso.slice(0, 7) <= blocks[0].k1 ? p.fIngreso : blocks[0].k1 + '-01';
    for (let i = 0; i < blocks.length - 1; i++) { const b = blocks[i], nx = blocks[i + 1]; let ini2 = nx.k1 + '-01'; if (i === blocks.length - 2 && p.fIess && p.fIess.slice(0, 7) >= b.k2 && p.fIess.slice(0, 7) <= nx.k1) ini2 = p.fIess;
      if (ini2 <= desde) continue; const h = { desde, hasta: addDays(ini2, -1), contrato: b.r2.contrato || (b.a ? 'CONTRATO INDEFINIDO' : 'CONTRATO EVENTUAL'), nomina: b.r2.nomina || p.nomina, sueldo: N(b.r2.sueldo) || p.sueldo, horas: N(b.r2.horas) || 1, d13: b.a ? (b.r2.d13 || 'NO') : 'NO', d14: b.a ? (b.r2.d14 || 'NO') : 'NO', fr: b.a ? (b.r2.fr || 'NO') : 'NO', u: 'nóminas entregadas', ts: '' }; H.push(h); desde = ini2; }
    if (H.length) { p.histCont = H; p.contDesde = desde; n++; } }
  DB.config.histContMig = true; if (n) audit('Historial de contratos', `${n} colaborador(es) con cambio de contrato tomado de las nóminas entregadas`); return n; }
/* Fecha del contrato (aviso de entrada al IESS): es la fecha legal para todos los archivos y cálculos (IESS, SUT, décimos, fondos de reserva, vacaciones, roles, estudio actuarial).
   La fecha de ingreso real es solo una referencia histórica y no se usa en reportes legales. */
/* ---------- Empresas del grupo (Parámetros › Configuración › Empresas del grupo) ----------
   estado: ACTIVA = opera en el sistema (personal, nómina, reportes) · HISTÓRICA = sin personal actual: aparece en historial, nóminas cerradas y reportes, no para nuevos ingresos · NO APLICA = solo registrada (no se usa).
   tipo: SOCIEDAD y PERSONA NATURAL llevan RUC de 13 dígitos (termina en 001); EMPLEADOR DOMÉSTICO se registra con la cédula (10 dígitos). */
const EMP_TIPOS = ['SOCIEDAD', 'PERSONA NATURAL', 'EMPLEADOR DOMÉSTICO'], EMP_ESTADOS = ['ACTIVA', 'HISTÓRICA', 'NO APLICA'];
const EMP_DEF = [
  { cod: 'VIESFRUT', razon: 'VIESFRUT S.A.', ruc: '0992556978001', tipo: 'SOCIEDAD', estado: 'ACTIVA', contableEn: '' },
  { cod: 'FRUTESCA', razon: 'FRUTESCA S.A.', ruc: '0992617632001', tipo: 'SOCIEDAD', estado: 'ACTIVA', contableEn: '' },
  { cod: 'XIMENA VITERI', razon: 'XIMENA VITERI', ruc: '0703735498', tipo: 'EMPLEADOR DOMÉSTICO', estado: 'ACTIVA', contableEn: 'VIESFRUT' },
  { cod: 'RODRIGO VITERI', razon: 'RODRIGO VITERI', ruc: '0701102618001', tipo: 'PERSONA NATURAL', estado: 'ACTIVA', contableEn: 'VIESFRUT' },
  { cod: 'PRODUBAVI', razon: 'PRODUBAVI S.A.', ruc: '0993399236001', tipo: 'SOCIEDAD', estado: 'HISTÓRICA', contableEn: '' },
  { cod: 'IOSPA', razon: 'IOSPA S.A.', ruc: '0993390307001', tipo: 'SOCIEDAD', estado: 'NO APLICA', contableEn: '' }];
const empresasGrupo = () => (Array.isArray(DB?.config?.empresasGrupo) && DB.config.empresasGrupo.length ? DB.config.empresasGrupo : EMP_DEF);
const empDe = c => empresasGrupo().find(e => e.cod === c);
const empRuc = c => String(empDe(c)?.ruc || DB?.config?.rucEmpresa?.[c] || '');
const empRazon = c => empDe(c)?.razon || c;
/* Representantes legales (Parámetros › Configuración › Empresas del grupo). Es la fuente única para décimos, utilidades, estudio actuarial y
   aporte IESS de directivos, y vale SOLO en la empresa que representan:
   · SOCIEDAD: gerente general (e.gerente) y presidente (e.presidente).
   · PERSONA NATURAL / EMPLEADOR DOMÉSTICO: un solo representante, su titular (cédula = RUC), sin registro manual.
   Con el registro completo nadie más se considera representante; mientras falte alguno se evalúa además por cargo. */
const REP_CARGO = { gerente: 'Gerente general', presidente: 'Presidente', titular: 'Titular' };
const RE_REP = /GERENTE GENERAL|^PRESIDENT|REPRESENTANTE LEGAL/;
let _repDef = { ix: null };
function repDefecto() { // VIESFRUT S.A. (indicado el 28/12/2026): gerente general Ximena Viteri, presidente Paula Viteri
  if (_repDef.ix !== IX.pByCed) _repDef = { ix: IX.pByCed, gerente: empRuc('XIMENA VITERI').slice(0, 10), presidente: (DB?.personal || []).find(p => /^VITERI ESPINOZA PAULA/.test(norm(p.nombre)))?.cedula || '' };
  return _repDef;
}
function repsDe(cia) {
  const e = empDe(cia); if (!e) return { lista: [], completo: false };
  if (e.tipo !== 'SOCIEDAD') { const t = empRuc(cia).slice(0, 10); return { titular: t, lista: t ? [t] : [], completo: !!t }; }
  const d = e.cod === 'VIESFRUT' ? repDefecto() : {}, gerente = String(e.gerente ?? d.gerente ?? ''), presidente = String(e.presidente ?? d.presidente ?? ''), completo = !!(gerente && presidente);
  return { gerente, presidente, completo, lista: uniq([gerente, presidente, ...(completo ? [] : e.repLegales || [])].map(String).filter(Boolean)) };
}
const repLegalesDe = c => repsDe(c).lista;
const esRepLegalCed = (ced, cia) => !!ced && (cia ? repLegalesDe(cia).includes(String(ced)) : empresasGrupo().some(e => repLegalesDe(e.cod).includes(String(ced))));
const repCargo = (ced, cia) => { const r = repsDe(cia), k = ['gerente', 'presidente', 'titular'].find(x => r[x] && r[x] === String(ced)); return k ? REP_CARGO[k] : ''; };
const esDirectivo = p => { if (!p) return false; const cia = p.empresa || 'VIESFRUT'; return esRepLegalCed(p.cedula, cia) || (!repsDe(cia).completo && RE_REP.test(norm(p.cargo))); };
const empEnUso = (incluirHist = true) => empresasGrupo().filter(e => e.estado === 'ACTIVA' || (incluirHist && e.estado === 'HISTÓRICA')).map(e => e.cod);
function empValidaRuc(e) { const r = String(e.ruc || '').replace(/\D/g, ''); if (!r) return 'Falta el RUC'; if (e.tipo === 'EMPLEADOR DOMÉSTICO') return /^\d{10}$/.test(r) || /^\d{13}$/.test(r) ? '' : 'Empleador doméstico: cédula de 10 dígitos'; return /^\d{10}001$/.test(r) ? '' : 'El RUC debe tener 13 dígitos y terminar en 001'; }
function aplicarEmpresas() { // actualiza en el sitio las listas de empresas que usan las pantallas y reportes
  const todas = empEnUso(true), act = empEnUso(false), put = (A, L) => { if (Array.isArray(A)) A.splice(0, A.length, ...L); };
  if (typeof EMPRESAS_NOM !== 'undefined') put(EMPRESAS_NOM, todas);
  if (typeof EMPRESAS_ADM !== 'undefined') put(EMPRESAS_ADM, todas);
  if (typeof EMPRESAS_GRUPO !== 'undefined') put(EMPRESAS_GRUPO, act);
}
/* Inicio real del servicio vigente: si solo cambió el contrato (tramos seguidos en histCont), no es un ingreso nuevo */
function inicioServicio(p, base) { let s = base || p?.fIess || p?.fIngreso || ''; for (const h of [...(p?.histCont || [])].sort((a, b) => b.desde.localeCompare(a.desde))) if (s && h.desde < s && h.hasta >= addDays(s, -1)) s = h.desde; return s; }
/* Ingresos y salidas dentro del mes: desde diciembre 2026 quien sale sigue en el rol de su último mes, con el proporcional. Los meses anteriores no cambian */
const PROP_DESDE = '2026-12-01', enUltimoRol = (p, fin) => fin >= PROP_DESDE && !!p.fSalida && p.fSalida >= PROP_DESDE;
const fechaContrato = p => p?.fIess || p?.fIngreso || '';
const fIngresoSistema = p => (p?.histCont?.length && p.histCont[0].desde < (p.fIngreso || '9')) ? p.histCont[0].desde : p?.fIngreso;
function diasNoPagados(p, ini, fin) { const fs = fIngresoSistema(p); if (!p?.fIngresoReal || !fs || p.fIngresoReal >= fs || fs < ini || fs > fin) return 0; return Math.round((isoToT(fs) - isoToT(p.fIngresoReal)) / DAY); }
function estatusDe(p, fallback) { return esAfiliado(p, fallback) ? 'AFILIADO' : (norm(fallback) === 'CONTRATISTA' ? 'CONTRATISTA' : 'EVENTUAL'); }

/* ---------------- semáforo ---------------- */
function semaforo(real, aut) {
  if (!aut) return { cls: 'nd', txt: real ? 'SIN ESQUEMA' : 'SIN DATOS', p: null };
  const p = real / aut, c = DB.config, [v1, v2] = c.semVerde, [a1, a2] = c.semAmarillo;
  if (p >= v1 && p <= v2) return { cls: 'ok', txt: 'EN RANGO', p };
  if (p >= a1 && p <= a2) return { cls: 'wa', txt: p < 1 ? 'DÉFICIT' : 'EXCESO', p };
  return { cls: 'cr', txt: p < 1 ? 'DÉFICIT CRÍTICO' : 'EXCESO CRÍTICO', p };
}
const pill = s => `<span class="pill ${s.cls}">${s.txt}</span>`;
const pctCell = s => `<span class="c-${s.cls}">${fmtP(s.p)}</span>`;

/* ---------------- tabla genérica ordenable ---------------- */
function tableHTML(cols, rows, opt = {}) {
  const id = opt.id || ('t' + Math.random().toString(36).slice(2, 8));
  const head = cols.map((c, i) => `<th class="${c.n ? 'n ' : ''}s" data-i="${i}" title="Ordenar">${esc(c.h)}</th>`).join('');
  const body = rows.map(r => `<tr${r._attr ? ' ' + r._attr : ''}>` + cols.map(c => {
    const v = c.f ? c.f(r) : r[c.k];
    const html = c.html ? c.html(r) : (c.n ? (c.d === 0 ? fmt0(v) : fmt(v, c.d ?? 2)) : esc(v));
    return `<td class="${c.n ? 'n' : ''}${c.wrap ? ' wrap' : ''}">${html}</td>`;
  }).join('') + '</tr>').join('');
  const foot = opt.foot ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.n ? 'n' : ''}">${opt.foot[i] ?? ''}</td>`).join('')}</tr></tfoot>` : '';
  return `<div class="tw" ${opt.h ? `style="max-height:${opt.h}px"` : ''}><table class="t" id="${id}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>`;
}
document.addEventListener('click', e => {
  const th = e.target.closest('table.t th.s'); if (!th) return;
  const table = th.closest('table'), i = +th.dataset.i, tb = table.tBodies[0];
  const dir = th.dataset.dir === 'asc' ? 'desc' : 'asc'; $$('th', table).forEach(x => delete x.dataset.dir); th.dataset.dir = dir;
  const val = td => { const t = td.textContent.trim(); const n = parseFloat(t.replace(/[$\s%]/g, '').replace(/\./g, '').replace(',', '.')); return /^[-$\s\d.,%]+$/.test(t) && !isNaN(n) ? n : t.toLowerCase(); };
  const rows = [...tb.rows].sort((a, b) => { const x = val(a.cells[i]), y = val(b.cells[i]); return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'asc' ? 1 : -1); });
  rows.forEach(r => tb.appendChild(r));
});

/* ---------------- modal ---------------- */
function modal(html, onReady) {
  const bg = $('#modal'); $('#modalBody').innerHTML = html; bg.classList.add('on');
  if (onReady) onReady($('#modalBody'));
}
function closeModal() { $('#modal').classList.remove('on'); }
/* diálogos propios (el marco de Claude bloquea confirm/prompt/alert) */
function dialogo({ msg, input = false, def = '', ok = 'Aceptar', cancel = 'Cancelar', peligro = false, alt = '' }) {
  return new Promise(res => {
    let bg = document.getElementById('dlg'); if (!bg) { bg = document.createElement('div'); bg.id = 'dlg'; document.body.appendChild(bg); }
    bg.innerHTML = `<div class="dlgBox" role="dialog" aria-modal="true"><div class="dlgMsg"></div>${input ? '<textarea class="dlgIn" rows="2"></textarea>' : ''}<div class="dlgBtns">${cancel ? `<button class="btn" data-r="0">${esc(cancel)}</button>` : ''}${alt ? `<button class="btn" data-r="alt">${esc(alt)}</button>` : ''}<button class="btn ${peligro ? 'dan' : 'pri'}" data-r="1">${esc(ok)}</button></div></div>`;
    bg.querySelector('.dlgMsg').textContent = msg; const ti = bg.querySelector('.dlgIn'); if (ti) ti.value = def ?? '';
    bg.classList.add('on'); const fin = r => { bg.classList.remove('on'); bg.innerHTML = ''; document.removeEventListener('keydown', kd, true); res(r); };
    const kd = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(input ? null : false); } else if (e.key === 'Enter' && !(ti && e.shiftKey)) { e.preventDefault(); e.stopPropagation(); fin(input ? ti.value : true); } };
    document.addEventListener('keydown', kd, true);
    bg.querySelectorAll('[data-r]').forEach(b => b.onclick = () => fin(b.dataset.r === 'alt' ? 'alt' : b.dataset.r === '1' ? (input ? ti.value : true) : (input ? null : false)));
    setTimeout(() => (ti || bg.querySelector('[data-r="1"]')).focus(), 30);
  });
}
/* impresión: en archivo local abre ventana; publicado en Claude descarga un .html listo para imprimir / guardar PDF */
async function ventanaImpresion(titulo) {
  if (typeof CLOUD === 'undefined' || !CLOUD.on) { const w = window.open('', '_blank'); if (!w) { await avisar('Permita ventanas emergentes para imprimir.'); return null; } return w; }
  let buf = ''; const nombre = String(titulo || 'reporte').replace(/[^\w\-áéíóúñÁÉÍÓÚÑ ]+/g, ' - ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').slice(0, 80) + '.html';
  return { document: { write: h => { buf += h; }, close: () => download(new Blob([buf], { type: 'text/html' }), nombre) } };
}
async function imprimirVista(v) {
  const sec = document.getElementById('v-' + v); if (!sec) return;
  if (typeof CLOUD === 'undefined' || !CLOUD.on) return window.print();
  const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(DB.config.empresa || 'VIESFRUT')} · ${esc(v)}</title><style>${css}</style><style>body{background:#fff}main{padding:12px}.btn,.seg,select,input{display:none!important}</style></head><body><main>${sec.innerHTML}</main><script>setTimeout(()=>window.print(),500)<\/script></body></html>`;
  const w = await ventanaImpresion(document.querySelector('h1.vt')?.textContent || v); w.document.write(html); w.document.close();
}
/* código correlativo para el documento físico: PREFIJO-AÑO-00001 */
function genCodigo(pref, fecha) { const y = String(fecha || todayIso()).slice(0, 4), k = pref + '-' + y; DB.consec = DB.consec || {};
  let mx = N(DB.consec[k]); const re = new RegExp('^' + k + '-(\\d+)$'); for (const l of DB.labores) { const m = l.codDoc && re.exec(l.codDoc); if (m && +m[1] > mx) mx = +m[1]; } for (const v of DB.vacDesc || []) { const m = v.cod && re.exec(v.cod); if (m && +m[1] > mx) mx = +m[1]; }
  DB.consec[k] = mx + 1; return k + '-' + String(mx + 1).padStart(5, '0'); }
const confirmar = msg => dialogo({ msg, peligro: /eliminar|descartar|revocar|quitar/i.test(msg) });
const pedir = (msg, def = '') => dialogo({ msg, input: true, def });
const avisar = msg => dialogo({ msg, cancel: null });

/* ---------------- gráficos SVG ---------------- */
function barChart(cats, series, o = {}) {
  const W = Math.max(o.minW || 600, cats.length * (o.bw || 46) + 70), H = o.h || 240, pl = 46, pb = 46, pt = 12, pr = 10;
  const max = Math.max(1, ...series.flatMap(s => s.values.map(v => N(v)))) * 1.1;
  const iw = W - pl - pr, ih = H - pt - pb, gw = iw / Math.max(1, cats.length), bw = Math.min(28, (gw * 0.75) / series.length);
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-size="11" fill="currentColor">`;
  for (let k = 0; k <= 4; k++) { const y = pt + ih - ih * k / 4; s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--grid)"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" fill="var(--muted)">${o.pct ? Math.round(max * k / 4 * 100) + '%' : fmt0(max * k / 4)}</text>`; }
  if (o.ref != null) { const y = pt + ih - ih * o.ref / max; s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--ink2)" stroke-dasharray="4 3"/>`; }
  cats.forEach((c, i) => {
    const x0 = pl + gw * i + (gw - bw * series.length) / 2;
    series.forEach((se, j) => {
      const v = N(se.values[i]), h = ih * v / max, col = typeof se.color === 'function' ? se.color(i, v) : se.color;
      s += `<rect x="${x0 + j * bw}" y="${pt + ih - h}" width="${bw - 2}" height="${Math.max(0, h)}" rx="2" fill="${col}"><title>${esc(c)} · ${esc(se.name)}: ${o.pct ? fmtP(v) : fmt(v, o.dec ?? 1)}</title></rect>`;
    });
    const lbl = String(c); s += `<text x="${pl + gw * i + gw / 2}" y="${H - pb + 14}" text-anchor="middle" fill="var(--ink2)">${esc(lbl.length > 12 ? lbl.slice(0, 11) + '…' : lbl)}</text>`;
    if (o.sub) s += `<text x="${pl + gw * i + gw / 2}" y="${H - pb + 27}" text-anchor="middle" fill="var(--muted)" font-size="10">${esc(o.sub[i] || '')}</text>`;
  });
  return `<div class="legend">${series.map(se => `<span style="--c:${typeof se.color === 'function' ? 'var(--s1)' : se.color}">${esc(se.name)}</span>`).join('')}</div><div class="chart">${s}</svg></div>`;
}
const semColor = p => p == null ? 'var(--ref)' : (p >= DB.config.semVerde[0] && p <= DB.config.semVerde[1]) ? 'var(--good)' : (p >= DB.config.semAmarillo[0] && p <= DB.config.semAmarillo[1]) ? '#e0a100' : 'var(--crit)';

/* ---------------- Excel (XLSX) con JSZip ---------------- */
/* Estilos adicionales (índice 4 en adelante): celda = {v|f, s: XS.nombre}. [fuente, relleno, formato, borde, alineación] */
const XS = {}, XS_FONT = ['<sz val="11"/>', '<b/><sz val="36"/><color rgb="FFED7D31"/>', '<sz val="20"/><color rgb="FF70AD47"/>', '<b/><sz val="18"/><color rgb="FFFFFFFF"/>', '<sz val="11"/><color rgb="FFED7D31"/>', '<b/><sz val="11"/>', '<b/><sz val="11"/><color rgb="FFFFFFFF"/>', '<b/><sz val="20"/><color rgb="FF1F3864"/>', '<sz val="12"/><color rgb="FF595959"/>', '<sz val="10"/>', '<b/><sz val="10"/>', '<b/><sz val="10"/><color rgb="FFFFFFFF"/>', '<b/><sz val="13"/><color rgb="FF1F3864"/>', '<sz val="9"/><color rgb="FF7F7F7F"/>', '<b/><sz val="16"/><color rgb="FF1F3864"/>', '<b/><sz val="18"/><name val="Times New Roman"/>', '<b/><sz val="16"/>', '<sz val="12"/>'],
  XS_FILL = ['DBDBDB', 'B4C7E7', '8FAADC', '996600', 'FFFF00', 'A9D18E', 'C5E0B4', 'ADB9CA', '2F5597', '548235', '1F3864', 'EAF0FA', 'C55A11', 'FDF0E7', '375623', 'E2EFDA', 'F2F2F2'], XS_DEF = [];
{ const def = (k, font, fill, fmtN = 0, borde = 0, al = '') => { XS[k] = 4 + XS_DEF.length; XS_DEF.push(`<xf fontId="${2 + font}" fillId="${fill == null ? 0 : 3 + fill}" numFmtId="${fmtN}" borderId="${borde}" applyFont="1" applyFill="1" applyNumberFormat="1" applyBorder="1"${al ? ' applyAlignment="1"' : ''}>${al}</xf>`); };
  const vert = '<alignment horizontal="center" vertical="center" textRotation="90" wrapText="1"/>', cen = '<alignment horizontal="center" vertical="center"/>';
  def('titulo', 1); def('subt', 2); def('texto', 0); def('num', 0, null, 2); def('ent', 0, null, 1); def('money', 0, null, 165); def('fecha', 0, null, 14); def('etq', 0, 1); def('etqF', 4, 1, 14); def('suma', 5, null, 4);
  def('gIng', 3, 8, 0, 0, cen); def('gEgr', 3, 9, 0, 0, cen);
  ['gris', 'azul', 'azul2', 'cafe', 'amar', 'verde', 'verde2', 'plomo'].forEach((k, i) => def('h_' + k, k === 'cafe' ? 6 : 5, i, 0, 1, vert));
  // nómina para análisis: n_ = nómina · N = azul marino, I = ingresos, E = descuentos, L = líquido
  const med = '<alignment vertical="center"/>', ind = '<alignment horizontal="left" vertical="center" indent="1"/>', env = '<alignment horizontal="center" vertical="center" wrapText="1"/>', wr = '<alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>';
  def('n_tit', 7, null, 0, 0, med); def('n_sub', 8, null, 0, 0, med); def('n_nota', 13); def('n_sec', 12, null, 0, 0, med);
  def('n_hN', 11, 10, 0, 2, env); def('n_hI', 11, 8, 0, 2, env); def('n_hE', 11, 12, 0, 2, env); def('n_hL', 11, 14, 0, 2, env);
  def('n_t', 9, null, 0, 2, ind); def('n_f', 9, null, 168, 2, cen); def('n_e', 9, null, 1, 2, cen); def('n_v', 9, null, 166, 2, med); def('n_vI', 10, 11, 166, 2, med); def('n_vE', 10, 13, 166, 2, med); def('n_vL', 10, 15, 166, 2, med); def('n_p', 9, null, 167, 2, cen);
  def('n_TT', 10, 16, 0, 2, med); def('n_TE', 10, 16, 1, 2, cen); def('n_TV', 10, 16, 166, 2, med); def('n_TP', 10, 16, 167, 2, cen); def('n_kL', 13, 16, 0, 0, cen); def('n_kV', 14, 16, 166, 0, cen); def('n_kE', 14, 16, 1, 0, cen); def('n_fir', 10, null, 0, 3, cen); def('n_fic', 13, null, 0, 0, cen); def('n_w', 9, null, 0, 2, wr);
  // formato de Cooperco (co_), igual al archivo original
  def('co_tit', 15); def('co_sub', 16); def('co_hC', 16, null, 0, 1, '<alignment horizontal="center" vertical="center" wrapText="1"/>'); def('co_hL', 16, null, 0, 1, '<alignment horizontal="left" vertical="center"/>'); def('co_t', 17, null, 0, 1); def('co_c', 17, null, 49, 1, '<alignment horizontal="left"/>'); def('co_v', 17, null, 2, 1); def('co_T', 10, null, 2); }
const XL = {
  colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; },
  xmlEsc: s => String(s).replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''),
  /* sheets: [{name, rows:[[...]], widths?:[]}] — primera fila = encabezado (negrita) */
  async write(filename, sheets) {
    const zip = new JSZip(), ss = [], ssMap = new Map();
    const si = v => { if (!ssMap.has(v)) { ssMap.set(v, ss.length); ss.push(v); } return ssMap.get(v); };
    sheets.forEach((sh, n) => {
      let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + (sh.landscape ? '<sheetPr>' + (sh.tono ? `<tabColor rgb="FF${sh.tono}"/>` : '') + '<pageSetUpPr fitToPage="1"/></sheetPr>' : '') + '<sheetViews><sheetView workbookViewId="0"' + (sh.sinRejilla ? ' showGridLines="0"' : '') + (sh.zoom ? ` zoomScale="${sh.zoom}"` : '') + (sh.sinPanel ? '>' : '><pane' + (sh.colFija ? ` xSplit="${sh.colFija}"` : '') + ' ySplit="' + (sh.headerRow || 1) + '" topLeftCell="' + XL.colName(sh.colFija || 0) + ((sh.headerRow || 1) + 1) + '" activePane="' + (sh.colFija ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/>') + '</sheetView></sheetViews>';
      const ncol = Math.max(...sh.rows.map(r => r.length));
      xml += '<cols>' + Array.from({length: ncol}, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${(sh.widths && sh.widths[i]) || 14}" customWidth="1"/>`).join('') + '</cols><sheetData>';
      sh.rows.forEach((r, ri) => {
        xml += `<row r="${ri + 1}"${sh.heights?.[ri] ? ` ht="${sh.heights[ri]}" customHeight="1"` : ''}>`;
        r.forEach((v, ci) => {
          if (v === null || v === undefined || v === '') return;
          const ref = XL.colName(ci) + (ri + 1), bold = ri < (sh.headerRow || 1);
          if (typeof v === 'object' && v.s != null) { const x = v.v, st = ` s="${v.s}"`; // celda con estilo
            if (v.f) xml += `<c r="${ref}"${st}><f>${XL.xmlEsc(v.f)}</f>${typeof x === 'number' ? `<v>${x}</v>` : ''}</c>`; else if (x === null || x === undefined || x === '') xml += `<c r="${ref}"${st}/>`; else if (x instanceof Date) xml += `<c r="${ref}"${st}><v>${(x.getTime() / DAY) + 25569}</v></c>`; else if (typeof x === 'number') xml += `<c r="${ref}"${st}><v>${x}</v></c>`; else xml += `<c r="${ref}" t="s"${st}><v>${si(String(x))}</v></c>`;
            return; }
          if (typeof v === 'object' && v && v.f) { xml += `<c r="${ref}" s="2"><f>${XL.xmlEsc(v.f)}</f></c>`; return; }
          if (typeof v === 'number' && isFinite(v)) xml += `<c r="${ref}"${bold ? ' s="1"' : ' s="2"'}><v>${v}</v></c>`;
          else if (v instanceof Date) xml += `<c r="${ref}" s="3"><v>${(v.getTime() / DAY) + 25569}</v></c>`;
          else xml += `<c r="${ref}" t="s"${bold ? ' s="1"' : ''}><v>${si(String(v))}</v></c>`;
        });
        xml += '</row>';
      });
      xml += '</sheetData>' + (sh.filtro ? `<autoFilter ref="${sh.filtro}"/>` : sh.filtro !== '' && sh.rows.length > 1 ? `<autoFilter ref="A${sh.headerRow || 1}:${XL.colName(ncol - 1)}${sh.rows.length}"/>` : '') + (sh.merges ? `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '') + (sh.landscape ? '<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="' + (sh.papel || 8) + '" orientation="landscape" fitToWidth="1" fitToHeight="' + (sh.una ? 1 : 0) + '"/>' + (sh.pie ? `<headerFooter><oddFooter>${XL.xmlEsc(sh.pie)}</oddFooter></headerFooter>` : '') : '') + '</worksheet>';
      zip.file(`xl/worksheets/sheet${n + 1}.xml`, xml);
    });
    zip.file('xl/sharedStrings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${ss.length}" uniqueCount="${ss.length}">` + ss.map(s => `<si><t xml:space="preserve">${XL.xmlEsc(s)}</t></si>`).join('') + '</sst>');
    zip.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="5"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="&quot;$&quot;\\ #,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.00;[Red]\\-#,##0.00;&quot;–&quot;"/><numFmt numFmtId="167" formatCode="0.0%"/><numFmt numFmtId="168" formatCode="dd/mm/yyyy"/></numFmts><fonts count="' + (2 + XS_FONT.length) + '"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' + XS_FONT.map(f => `<font>${f}${/<name/.test(f) ? '' : '<name val="Calibri"/>'}</font>`).join('') + '</fonts><fills count="' + (3 + XS_FILL.length) + '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1C5CAB"/></patternFill></fill>' + XS_FILL.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`).join('') + '</fills><borders count="4"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border><border>' + ['left', 'right', 'top', 'bottom'].map(b => `<${b} style="thin"><color rgb="FFD0D5DD"/></${b}>`).join('') + '</border><border><left/><right/><top style="thin"/><bottom/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="' + (4 + XS_DEF.length) + '"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/>' + XS_DEF.join('') + '</cellXfs></styleSheet>');
    zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => `<sheet name="${XL.xmlEsc(s.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets>' + (sheets.some(s => s.titulos) ? '<definedNames>' + sheets.map((s, i) => s.titulos ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${XL.xmlEsc(s.name)}'!$${s.titulos.replace(':', ':$')}</definedName>` : '').join('') + '</definedNames>' : '') + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${sheets.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>');
    const blob = await zip.generateAsync({type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE'});
    download(blob, filename);
  },
  /* lee la primera hoja (o la indicada) -> arreglo de filas */
  async read(file, sheetIndex = 0) {
    const zip = await JSZip.loadAsync(file);
    const P = new DOMParser();
    const ssx = zip.file('xl/sharedStrings.xml') ? P.parseFromString(await zip.file('xl/sharedStrings.xml').async('string'), 'application/xml') : null;
    const ss = ssx ? [...ssx.getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
    const wb = P.parseFromString(await zip.file('xl/workbook.xml').async('string'), 'application/xml');
    const rels = P.parseFromString(await zip.file('xl/_rels/workbook.xml.rels').async('string'), 'application/xml');
    const sheetsEl = [...wb.getElementsByTagName('sheet')];
    const names = sheetsEl.map(s => s.getAttribute('name'));
    const rid = sheetsEl[sheetIndex].getAttribute('r:id') || sheetsEl[sheetIndex].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let target = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid).getAttribute('Target');
    target = target.replace(/^\/?xl\//, ''); const path = 'xl/' + target.replace(/^\//, '');
    const sx = P.parseFromString(await zip.file(path).async('string'), 'application/xml');
    const out = [];
    for (const row of sx.getElementsByTagName('row')) {
      const ri = +row.getAttribute('r') - 1, arr = [];
      for (const c of row.getElementsByTagName('c')) {
        const ref = c.getAttribute('r'), col = ref.replace(/\d+/g, '').split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent;
        let val = v;
        if (t === 's') val = ss[+v]; else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map(x => x.textContent).join(''); else if (t === 'b') val = v === '1'; else if (t === 'str' || t === 'e') val = v; else if (v != null) val = +v;
        arr[col] = val;
      }
      out[ri] = arr;
    }
    return { names, rows: out.map(r => r || []) };
  }
};
function download(blob, name) { if (typeof CLOUD !== 'undefined' && CLOUD.dl) return CLOUD.dl.save({ filename: name, data: blob }).then(() => toast('Archivo guardado: ' + name)).catch(e => { if (e?.code !== 'declined') toast('No se pudo descargar (' + (e?.code || e) + ')', 4000); }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function serialToIso(v) {
  if (typeof v === 'number') return tToIso(Math.round((v - 25569) * DAY));
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
