/* =====================================================================
   ACCESOS Y SEGURIDAD: usuarios, perfiles, permisos, alcance, aprobaciones,
   aprobación de nómina, análisis de pagos y auditoría
   ===================================================================== */
/* ---------- SHA-256 (sin dependencias, funciona en file://) ---------- */
function sha256(str) {
  const b = new TextEncoder().encode(str), K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const l = b.length, nb = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(nb); m.set(b); m[l] = 0x80; const dv = new DataView(m.buffer); dv.setUint32(nb - 4, l * 8); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
  let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; const w = new Uint32Array(64), ro = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = ro(w[i - 15], 7) ^ ro(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = ro(w[i - 2], 17) ^ ro(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const t1 = (h + (ro(e, 6) ^ ro(e, 11) ^ ro(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((ro(a, 2) ^ ro(a, 13) ^ ro(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0; }
    H = H.map((x, i) => (x + [a, bb, c, d, e, f, g, h][i]) | 0);
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const hashPwd = (pwd, salt) => { let h = salt + '|' + pwd; for (let i = 0; i < 500; i++) h = sha256(h + salt); return h; };
const randStr = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');

/* ---------- módulos, acciones y perfiles ---------- */
const MODS = [
  ['dash', 'Cumplimiento (dashboard)', ['ver']], ['pagos', 'Análisis de pagos', ['ver']], ['aprob', 'Bandeja de aprobaciones', ['ver', 'aprobar']],
  ['registro', 'Registro diario FLA', ['ver', 'crear', 'editar']], ['campo', 'Ingreso campo', ['ver', 'crear', 'editar', 'aprobar']], ['cosecha', 'Ingreso cosecha', ['ver', 'crear', 'editar', 'aprobar']], ['empaque', 'Ingreso empaque', ['ver', 'crear', 'editar', 'aprobar']], ['novedades', 'Novedades', ['ver', 'crear', 'editar']],
  ['personal', 'Personal', ['ver', 'crear', 'editar']], ['prestamos', 'Préstamos y anticipos (sin abrir Otros ingresos y descuentos)', ['ver', 'crear']], ['cargas', 'Cargas y utilidades', ['ver', 'crear', 'editar']], ['descuentos', 'Otros ingresos y descuentos', ['ver', 'crear', 'editar']], ['nomina', 'Nóminas', ['ver', 'calcular', 'cerrar', 'aprobar']], ['reportes', 'Reportes de nómina', ['ver', 'exportar']], ['cierres', 'Cierres y respaldos de pago', ['ver', 'cerrar']],
  ['param', 'Parámetros', ['ver', 'editar']], ['datos', 'Datos y reportes', ['ver', 'exportar', 'importar']], ['accesos', 'Accesos y seguridad', ['ver', 'editar']]
];
const ACT_LBL = { ver: 'Ver', crear: 'Ingresar', editar: 'Modificar / eliminar', aprobar: 'Aprobar', calcular: 'Calcular y exportar', cerrar: 'Cerrar semana', exportar: 'Exportar', importar: 'Importar / eliminar / restaurar' };
const ALC_LBL = { TODO: 'Toda la empresa', SECTOR: 'Zonas asignadas', HACIENDA: 'Haciendas asignadas', EMPAQUE: 'Empaques asignados' };
function darReportes(p) { if (p.permisos?.nomina?.includes('ver') || p.id === 'GG') p.permisos.reportes = ['ver', 'exportar']; if (p.permisos?.nomina?.includes('ver')) p.permisos.cierres = p.permisos.nomina.includes('cerrar') ? ['ver', 'cerrar'] : ['ver']; return p; }
function perfilesBase() {
  const all = Object.fromEntries(MODS.map(([k, , a]) => [k, [...a]]));
  const P = (id, nombre, desc, alcance, verAdmin, permisos, privilegiado = false) => ({ id, nombre, desc, alcance, verAdmin, privilegiado, permisos });
  const L = [
    P('ADMIN', 'Administrador del sistema', 'Control total: usuarios, perfiles, parámetros, respaldos y auditoría. Debe ser una sola persona de confianza (TI o Gerencia de RRHH).', 'TODO', true, all, true),
    P('GG', 'Gerencia General', 'Solo consulta: dashboard de cumplimiento e informes de análisis de pagos (incluye personal administrativo). No ingresa ni modifica datos.', 'TODO', true, { dash: ['ver'], pagos: ['ver'], nomina: ['ver'] }),
    P('GRRHH', 'Gerencia de Recursos Humanos', 'Ve toda la información de nómina operativa y administrativa. Aprueba la nómina para pago y las excepciones (días sin aprobar, correcciones, líquidos negativos). No digita datos.', 'TODO', true,
      { dash: ['ver'], pagos: ['ver'], aprob: ['ver', 'aprobar'], registro: ['ver'], campo: ['ver', 'aprobar'], cosecha: ['ver', 'aprobar'], empaque: ['ver', 'aprobar'], novedades: ['ver'], personal: ['ver'], cargas: ['ver'], descuentos: ['ver'], nomina: ['ver', 'aprobar'], param: ['ver'], datos: ['ver', 'exportar'], accesos: ['ver'] }),
    P('ANALISTA', 'Analista de nómina / Asistente de RRHH', 'Registra y corrige todas las aplicaciones (incluso días ya aprobados, que vuelven a aprobación), mantiene personal, tarifarios y esquemas, calcula y cierra la nómina. No aprueba el pago (segregación de funciones).', 'TODO', true,
      { dash: ['ver'], pagos: ['ver'], aprob: ['ver'], registro: ['ver', 'crear', 'editar'], campo: ['ver', 'crear', 'editar'], cosecha: ['ver', 'crear', 'editar'], empaque: ['ver', 'crear', 'editar'], novedades: ['ver', 'crear', 'editar'], personal: ['ver', 'crear', 'editar'], cargas: ['ver', 'crear', 'editar'], descuentos: ['ver', 'crear', 'editar'], nomina: ['ver', 'calcular', 'cerrar'], param: ['ver', 'editar'], datos: ['ver', 'exportar', 'importar'] }, true),
    P('ASIST_NOM', 'Asistente de nómina', 'Accesos operativos de ingreso de campo, cosecha, empaque y novedades de todas las haciendas (temporalmente, hasta capacitar a los jefes de área) y nómina operativa. No ve ni ingresa personal administrativo.', 'TODO', false,
      { dash: ['ver'], aprob: ['ver'], registro: ['ver', 'crear', 'editar'], campo: ['ver', 'crear', 'editar'], cosecha: ['ver', 'crear', 'editar'], empaque: ['ver', 'crear', 'editar'], novedades: ['ver', 'crear', 'editar'], personal: ['ver'], descuentos: ['ver', 'crear'], nomina: ['ver', 'calcular'], datos: ['ver', 'exportar'] }),
    P('ASIST_ADM', 'Asistente administrativo', 'Ingresa datos de colaboradores operativos, cargas familiares, novedades y descuentos, pero no puede modificar ni eliminar lo ya registrado.', 'TODO', false,
      { personal: ['ver', 'crear'], cargas: ['ver', 'crear'], novedades: ['ver', 'crear'], descuentos: ['ver', 'crear'] }),
    { ...P('TRAB_SOCIAL', 'Trabajador social', 'Consulta el listado de personal activo y pasivo de las dos nóminas, sin sueldos, valores ni cuentas bancarias. Registra solicitudes de anticipo y novedades de personal. No modifica fichas ni ve nóminas.', 'TODO', false,
      { personal: ['ver'], prestamos: ['ver', 'crear'], novedades: ['ver', 'crear'] }), verPersAdm: true, sinSueldo: true }, // pedido del usuario, 29/12/2026
    P('JEFE_CAMPO', 'Jefe de área · Campo (Administrador de finca)', 'Registra las labores de campo, novedades y el registro diario FLA de su(s) hacienda(s). Puede corregir mientras el supervisor no apruebe el día.', 'HACIENDA', false,
      { dash: ['ver'], registro: ['ver', 'crear', 'editar'], campo: ['ver', 'crear', 'editar'], novedades: ['ver', 'crear'], personal: ['ver'] }),
    P('JEFE_COSECHA', 'Recibidor de fruta (anotadora de cinta) · Cosecha', 'Toma los procesos abiertos por el jefe de empaque, elige el contratista, arma las palancas y registra el ratio real y los racimos del día de su(s) hacienda(s).', 'HACIENDA', false,
      { dash: ['ver'], cosecha: ['ver', 'crear', 'editar'], personal: ['ver'] }),
    P('JEFE_EMPAQUE', 'Jefe de área · Empaque (Jefe de empaque)', 'Registra a su gente en la plantilla de su empaque (A, B o C), asigna la labor del día y sus novedades.', 'EMPAQUE', false,
      { dash: ['ver'], empaque: ['ver', 'crear', 'editar'], novedades: ['ver', 'crear'], personal: ['ver'] }),
    P('MAYORDOMO_EMP', 'Mayordomo de empaque', 'Registra a la gente de su empaque (A, B o C), la labor del día y sus novedades, igual que el jefe de empaque.', 'EMPAQUE', false,
      { dash: ['ver'], empaque: ['ver', 'crear', 'editar'], novedades: ['ver', 'crear'], personal: ['ver'] }),
    P('SUPERVISOR', 'Supervisor de área', 'Revisa y aprueba (u observa) los días de campo, cosecha y empaque de su zona. Solo lectura del resto.', 'SECTOR', false,
      { dash: ['ver'], aprob: ['ver', 'aprobar'], registro: ['ver'], campo: ['ver', 'aprobar'], cosecha: ['ver', 'aprobar'], empaque: ['ver', 'aprobar'], novedades: ['ver'], personal: ['ver'] })
  ];
  L.forEach(darReportes); return L;
}
const SUGERIR_PERFIL = [[/TRABAJADOR\w* SOCIAL|TRABAJO SOCIAL/, 'TRAB_SOCIAL'], [/GERENTE GENERAL|PRESIDENTE/, 'GG'], [/GERENTE.*(RECURSOS|TALENTO|RRHH)|JEFE.*(RECURSOS|TALENTO)/, 'GRRHH'], [/ANALISTA.*NOMINA|ASISTENTE.*(RECURSOS|RRHH|TALENTO)/, 'ANALISTA'], [/ASISTENTE.*NOMINA/, 'ASIST_NOM'], [/ASISTENTE.*ADMIN/, 'ASIST_ADM'], [/SUPERVISOR/, 'SUPERVISOR'], [/JEFE.*EMPAQUE|JEFE DE PLANTA/, 'JEFE_EMPAQUE'], [/ANOTADOR|CINTA|RECIBIDOR/, 'JEFE_COSECHA'], [/ADMINISTRADOR(?!.*SISTEMA)|MAYORDOMO/, 'JEFE_CAMPO'], [/SISTEMAS|TECNOLOG|INFORMATIC/, 'ADMIN']];

/* ---------- sesión y permisos ---------- */
let USR = null;
const perfilDe = u => DB.perfiles.find(p => p.id === u?.perfil);
const PERF = () => perfilDe(USR);
// Modificar una ficha ya registrada: solo Analista de nómina, Administrador y Gerencia de RRHH (el resto de perfiles con acceso solo ingresa personal nuevo).
const PERF_EDITA_PERSONAL = ['ADMIN', 'ANALISTA', 'GRRHH'];
const editaPersonal = () => !!USR?.superusuario || PERF_EDITA_PERSONAL.includes(PERF()?.id);
function can(mod, act = 'ver') { const p = PERF(); if (!p) return false; if (mod === 'personal' && act === 'editar') return editaPersonal(); if (mod === 'prestamos') return verPrestamosMod(); if (mod === 'vacaciones') return verVacMod(); if (mod === 'bancos') return can('cierres') && !oculto('cierres'); if (mod === 'bi') mod = 'registro'; if (mod === 'contrat') { if (oculto('operativa')) return false; mod = 'operativa'; } if (mod === 'operativa' || mod === 'beneficios') return (p.permisos.nomina || []).includes({ ver: 'ver', editar: 'calcular', crear: 'calcular', cerrar: 'cerrar' }[act] || act); if (mod === 'administrativo') return !!p.verAdmin && (p.permisos.nomina || []).includes({ ver: 'ver', editar: 'calcular', crear: 'calcular', cerrar: 'cerrar' }[act] || act); return !!(p.permisos[mod] || []).includes(act) || !!(restrPerfil().permisos?.[mod] || []).includes(act); }
const reabreProc = () => !!USR?.superusuario; // mes operativo y demás cierres generales: solo el superusuario (pedido del usuario, 29/12/2026)
const reabreAdm = () => reabreProc() || (verAdmin() && (PERF()?.id === 'GRRHH' || /^GEREN\S* .*(RRHH|TALENTO|RECURSOS HUMANOS)/.test(norm(PERF()?.nombre || '')))); // nómina administrativa y beneficios: también la Gerencia de Talento Humano
const REAB_TH = ['QUINCENA', 'ADMINISTRATIVA', 'DECIMO TERCERO', 'DECIMO CUARTO', 'BONIFICACION', 'UTILIDADES']; // beneficios: misma regla que la administrativa
const puedeReabrir = R => REAB_TH.includes(R?.tipo) ? reabreAdm() : reabreProc();
const reabreSem = () => reabreProc() || PERF()?.id === 'ADMIN'; // semana operativa cerrada: administrador y superusuario
const reabreDia = () => reabreSem() || ['ASIST_NOM', 'ANALISTA'].includes(PERF()?.id || USR?.perfil); // día de Campo, Cosecha o Empaque con la semana abierta: también Asistente y Analista de nómina
const sinSueldo = () => !USR?.superusuario && !!PERF()?.sinSueldo; // el perfil no ve sueldos, valores ni cuentas bancarias
const sinVal = cols => sinSueldo() ? cols.filter(c => !/valor|remuner|salario|sueldo|banco|cuenta|\$/i.test(c.h)) : cols;
const esPriv = () => !!PERF()?.privilegiado;
const verAdmin = () => !!PERF()?.verAdmin;
function personaUsuario(u) { return IX.pByCed.get(u.cedula); }
function estadoUsuario(u) {
  if (u && u.superusuario) { if (u.activo === false) return { ok: false, txt: 'DESACTIVADO', cls: 'nd' }; if (u.bloqueoHasta && u.bloqueoHasta > Date.now()) return { ok: false, txt: 'BLOQUEADO POR INTENTOS', cls: 'wa' }; return { ok: true, txt: 'SUPERUSUARIO', cls: 'ok' }; }
  const p = personaUsuario(u);
  if (!p) return { ok: false, txt: 'NO CONSTA EN NÓMINA', cls: 'cr' };
  if (esPasivo(p)) return { ok: false, txt: 'BLOQUEADO POR SALIDA' + (p.fSalida ? ' ' + fmtDate(p.fSalida) : ''), cls: 'cr' };
  if (!u.activo) return { ok: false, txt: 'DESACTIVADO', cls: 'nd' };
  if (u.bloqueoHasta && u.bloqueoHasta > Date.now()) return { ok: false, txt: 'BLOQUEADO POR INTENTOS', cls: 'wa' };
  return { ok: true, txt: 'ACTIVO', cls: 'ok' };
}
function scopeHacs() {
  const p = PERF(); if (!p || p.alcance === 'TODO') return IX.haciendas;
  if (p.alcance === 'SECTOR') return IX.haciendas.filter(h => (USR.sectores || []).map(zonaTxt).includes(sectorDe(h)));
  if (p.alcance === 'HACIENDA') return IX.haciendas.filter(h => (USR.haciendas || []).includes(h));
  return [];
}
function scopeCC() { const p = PERF(); if (!p) return []; if (p.alcance === 'EMPAQUE') return (USR.ccEmp || []).slice(); return EMP_CC.slice(); }
function enScopeHac(h) { const p = PERF(); if (!p || p.alcance === 'TODO') return true; if (p.alcance === 'EMPAQUE') return true; return scopeHacs().includes(hacBase(h)); }
function enScopeLabor(l) {
  const p = PERF(); if (!p || p.alcance === 'TODO') return true;
  if (p.alcance === 'EMPAQUE') return l._a === 'EMPAQUE' ? (USR.ccEmp || []).includes(l.cc) : false;
  return scopeHacs().includes(hacBase(l.hac));
}
function verPersona(p) {
  if (!p) return false; const pf = PERF(); if (!pf) return false;
  if (p.nomina === 'ADMINISTRATIVA' && !pf.verAdmin && !pf.verPersAdm) return false;
  if (pf.alcance === 'TODO') return true;
  if (pf.alcance === 'EMPAQUE') return (USR.ccEmp || []).includes(p.cc);
  return scopeHacs().includes(hacBase(p.cc));
}
const verPersonaCed = ced => { const p = IX.pByCed.get(ced); return p ? verPersona(p) : verAdmin() || PERF()?.alcance === 'TODO'; };
function audit(accion, detalle = '') { DB.auditoria = DB.auditoria || []; DB.auditoria.push({ ts: new Date().toISOString(), u: USR?.usuario || 'sistema', n: USR?.nombre || '', accion, detalle: String(detalle).slice(0, 300) }); if (DB.auditoria.length > 6000) DB.auditoria.splice(0, DB.auditoria.length - 6000); }

/* ---------- aprobación de días (campo / cosecha / empaque) ---------- */
const areaAprob = l => (l._a === 'CAMPO' || l.cod === 'CO05A') ? 'CAMPO' : (l._a === 'COSECHA' || l._a === 'EMPAQUE') ? l._a : null;
const unidadAprob = l => areaAprob(l) === 'EMPAQUE' ? (l.cc || hacBase(l.hac)) : hacBase(l.hac);
const aprobKey = (area, fecha, unidad) => `${area}|${fecha}|${unidad}`;
function estadoDia(area, fecha, unidad) { const r = (DB.aprob || {})[aprobKey(area, fecha, unidad)]; if (r) return r; if (DB.config.inicioAprob && fecha < DB.config.inicioAprob) return { estado: 'APROBADO', nombre: 'Carga histórica (antes del ' + fmtDate(DB.config.inicioAprob) + ')', u: 'sistema', ts: DB.config.inicioAprob + 'T00:00:00', hist: true }; return { estado: 'PENDIENTE' }; }
/* lo guardado en una semana cerrada no se abre desde Campo, Cosecha ni Empaque: primero el administrador o el superusuario reabre la semana (pedido del usuario, 29/12/2026) */
function semanaGuardada(fecha, silencioso) { if (!fecha || !semCerrada(fecha)) return false; if (!silencioso) toast(`La semana ${opInfo(fecha).semana} está cerrada en nómina y no se puede modificar. Solo el administrador o el superadministrador pueden reabrirla.`, 4500); return true; }
async function puedeModificarDia(area, fecha, unidad, silencioso) {
  if (semanaGuardada(fecha, silencioso)) return false;
  const st = estadoDia(area, fecha, unidad);
  if (st.estado !== 'APROBADO') return true;
  if (esPriv() || reabreDia()) { if (silencioso || await confirmar(`El día ${fmtDate(fecha)} de ${unidad} (${area}) ya fue APROBADO por ${st.nombre || st.u}. Si continúa, el día vuelve a revisión del supervisor. ¿Continuar con la corrección?`)) { DB.aprob[aprobKey(area, fecha, unidad)] = { ...st, estado: 'REABIERTO', reab: USR.usuario, reabTs: new Date().toISOString() }; audit('Corrección en día aprobado', `${area} ${fecha} ${unidad}`); return true; } return false; }
  if (!silencioso) toast(`Día aprobado por ${st.nombre || st.u}: solo el Asistente o el Analista de nómina pueden corregirlo.`, 3500); return false;
}
function aprobarDia(area, fecha, unidad, estado, obs) {
  DB.aprob[aprobKey(area, fecha, unidad)] = { estado, u: USR.usuario, nombre: USR.nombre, ts: new Date().toISOString(), obs: obs || '' };
  audit(estado === 'APROBADO' ? 'Aprobación de día' : 'Observación de día', `${area} ${fecha} ${unidad}${obs ? ' · ' + obs : ''}`);
}
function unidadesSemana(anio, sem) {
  const R = weekRange(anio, sem), m = new Map();
  for (const l of DB.labores) {
    if (l.f < R.ini || l.f > R.fin) continue; const a = areaAprob(l); if (!a) continue;
    const u = unidadAprob(l), k = aprobKey(a, l.f, u); let o = m.get(k);
    if (!o) { o = { k, area: a, f: l.f, unidad: u, hac: hacBase(l.hac), n: 0, pers: new Set(), tot: 0, usrs: new Set() }; m.set(k, o); }
    o.n++; o.pers.add(l.ced || l.nom); o.tot += N(l.tot); if (l.usr) o.usrs.add(l.usr);
  }
  return [...m.values()].map(o => ({ ...o, pers: o.pers.size, usrs: [...o.usrs].join(', '), st: estadoDia(o.area, o.f, o.unidad), sector: o.area === 'EMPAQUE' ? sectorDe(o.hac, o.f) : sectorDe(o.unidad, o.f) }));
}
function enScopeUnidad(o) {
  const p = PERF(); if (!p || p.alcance === 'TODO') return true;
  if (p.alcance === 'SECTOR') return (USR.sectores || []).map(zonaTxt).includes(zonaTxt(o.sector));
  if (p.alcance === 'EMPAQUE') return o.area === 'EMPAQUE' && (USR.ccEmp || []).includes(o.unidad);
  return (USR.haciendas || []).includes(o.unidad);
}

/* ---------- BANDEJA DE APROBACIONES ---------- */
const AP = { area: '', est: 'PENDIENTES' };
function renderAprob() {
  if (!AP.anio) { const d = defaultPeriodo(); AP.anio = d.anio; AP.sem = d.desde; }
  const puede = a => can('aprob', 'aprobar') && can(a.toLowerCase(), 'aprobar');
  const st = statsDiarios(weekRange(AP.anio, AP.sem).ini, weekRange(AP.anio, AP.sem).fin), stM = new Map(st.map(s => [s.f + '|' + s.hac, s]));
  const pct = o => { const s = stM.get(o.f + '|' + o.hac); if (!s) return null; return o.area === 'CAMPO' ? semaforo(s.campoReal, s.campoAut) : o.area === 'COSECHA' ? semaforo(s.cosReal, s.cosAut) : semaforo(s.empReal, s.empAut); };
  let U = unidadesSemana(AP.anio, AP.sem).filter(enScopeUnidad).filter(o => !AP.area || o.area === AP.area);
  const cuenta = e => U.filter(o => e === 'PENDIENTES' ? o.st.estado !== 'APROBADO' : o.st.estado === e).length;
  U = U.filter(o => AP.est === 'TODOS' || (AP.est === 'PENDIENTES' ? o.st.estado !== 'APROBADO' : o.st.estado === AP.est)).sort((a, b) => a.f.localeCompare(b.f) || a.area.localeCompare(b.area) || a.unidad.localeCompare(b.unidad));
  const pillE = s => `<span class="pill ${s.estado === 'APROBADO' ? 'ok' : s.estado === 'OBSERVADO' ? 'cr' : 'wa'}">${s.estado}</span>`;
  const semList = Array.from({length: weeksOfYear(AP.anio)}, (_, i) => ({v: i + 1, l: 'Sem ' + (i + 1) + ' · ' + fmtDate(weekRange(AP.anio, i + 1).ini).slice(0, 5)}));
  const nomPend = Object.entries(DB.cierres).filter(([k]) => (DB.aprobNomina || {})['SEM|' + k]?.estado !== 'APROBADA');
  $('#v-aprob').innerHTML = `<h1 class="vt">Aprobaciones</h1><p class="vs">Flujo: el jefe de área (o asistente de nómina) ingresa → el <b>supervisor del sector</b> revisa y aprueba cada día por hacienda / empaque → el analista corrige lo observado → la <b>Gerencia de RRHH</b> aprueba la nómina para pago.</p>
  ${can('nomina', 'aprobar') && nomPend.length ? `<div class="warnbox"><b>Nóminas cerradas pendientes de aprobación para pago:</b> ${nomPend.map(([k]) => `<a href="#" data-gn="${k}">Semana ${+k.slice(5)} (${k.slice(0, 4)})</a>`).join(' · ')}</div>` : ''}
  <div class="card"><div class="row"><label class="f">Año<select id="apA">${opts(DB.calendario.map(c => c.anio), AP.anio)}</select></label><label class="f">Semana<select id="apS">${opts(semList, AP.sem)}</select></label>
   <label class="f">Área<select id="apAr">${opts(['CAMPO', 'COSECHA', 'EMPAQUE'], AP.area, 'TODAS')}</select></label>
   <div class="seg">${['PENDIENTES', 'OBSERVADO', 'APROBADO', 'TODOS'].map(e => `<button data-e="${e}" class="${AP.est === e ? 'on' : ''}">${e === 'PENDIENTES' ? 'Pendientes' : e === 'OBSERVADO' ? 'Observados' : e === 'APROBADO' ? 'Aprobados' : 'Todos'} (${e === 'TODOS' ? unidadesSemana(AP.anio, AP.sem).filter(enScopeUnidad).filter(o => !AP.area || o.area === AP.area).length : cuenta(e)})</button>`).join('')}</div></div>
   <p class="small muted" style="margin:8px 0 0">Alcance de su usuario: ${esc(ALC_LBL[PERF().alcance])}${PERF().alcance === 'SECTOR' ? ': ' + esc((USR.sectores || []).join(', ')) + ' (' + esc(scopeHacs().join(', ')) + ')' : PERF().alcance === 'HACIENDA' ? ': ' + esc((USR.haciendas || []).join(', ')) : PERF().alcance === 'EMPAQUE' ? ': ' + esc((USR.ccEmp || []).join(', ')) : ''}</p></div>
  <div class="card">${U.some(o => puede(o.area) && o.st.estado !== 'APROBADO') ? `<div class="row" style="margin-bottom:10px"><button class="btn pri" id="apAll">Aprobar seleccionados</button><span class="small muted">Marque los días revisados y apruébelos en bloque.</span></div>` : ''}
  ${tableHTML([{h: '', html: o => puede(o.area) && o.st.estado !== 'APROBADO' ? `<input type="checkbox" class="apChk" value="${esc(o.k)}">` : ''}, {h: 'Fecha', f: o => fmtDate(o.f)}, {h: 'Día', f: o => DIAS3[dowIdx(o.f)]}, {h: 'Área', k: 'area'}, {h: 'Hacienda / empaque', k: 'unidad'}, {h: 'Sector', k: 'sector'}, {h: 'Registros', k: 'n', n: 1, d: 0}, {h: 'Personas', k: 'pers', n: 1, d: 0}, {h: 'Total $', k: 'tot', n: 1}, {h: 'Cumplimiento', html: o => { const s = pct(o); return s ? pctCell(s) : '—'; }}, {h: 'Ingresado por', k: 'usrs'}, {h: 'Estado', html: o => pillE(o.st)}, {h: 'Revisó', f: o => o.st.nombre ? o.st.nombre + ' · ' + fmtDate(o.st.ts.slice(0, 10)) : ''}, {h: 'Observación', f: o => o.st.obs || '', wrap: 1},
    {h: '', html: o => `<button class="btn sm" data-det="${esc(o.k)}">Detalle</button>${puede(o.area) && o.st.estado !== 'APROBADO' ? ` <button class="btn sm pri" data-ok="${esc(o.k)}">Aprobar</button> <button class="btn sm dan" data-obs="${esc(o.k)}">Observar</button>` : ''}`}], U, {h: 600})}</div>`;
  $('#apA').onchange = e => { AP.anio = +e.target.value; renderAprob(); };
  $('#apS').onchange = e => { AP.sem = +e.target.value; renderAprob(); };
  $('#apAr').onchange = e => { AP.area = e.target.value; renderAprob(); };
  $$('#v-aprob [data-e]').forEach(b => b.onclick = () => { AP.est = b.dataset.e; renderAprob(); });
  $$('#v-aprob [data-gn]').forEach(a => a.onclick = e => { e.preventDefault(); const k = a.dataset.gn; NM.anio = +k.slice(0, 4); NM.sem = +k.slice(5); NM.modo = 'semanal'; go('nomina'); });
  const parse = k => { const [a, f, ...u] = k.split('|'); return [a, f, u.join('|')]; };
  $$('#v-aprob [data-ok]').forEach(b => b.onclick = () => { const [a, f, u] = parse(b.dataset.ok); aprobarDia(a, f, u, 'APROBADO'); save(); toast('Día aprobado'); renderAprob(); });
  $$('#v-aprob [data-obs]').forEach(b => b.onclick = async () => { const [a, f, u] = parse(b.dataset.obs); const o = await pedir('Observación para el responsable del ingreso (qué debe corregirse):'); if (!o) return; aprobarDia(a, f, u, 'OBSERVADO', o); save(); renderAprob(); });
  if ($('#apAll')) $('#apAll').onclick = () => { const ks = $$('.apChk:checked').map(c => c.value); if (!ks.length) return toast('Marque al menos un día'); ks.forEach(k => { const [a, f, u] = parse(k); aprobarDia(a, f, u, 'APROBADO'); }); save(); toast(`${ks.length} día(s) aprobados`); renderAprob(); };
  $$('#v-aprob [data-det]').forEach(b => b.onclick = () => {
    const [a, f, u] = parse(b.dataset.det); const L = DB.labores.filter(l => l.f === f && areaAprob(l) === a && unidadAprob(l) === u);
    modal(`<h3>${a} · ${esc(u)} · ${fmtDate(f)}</h3>${tableHTML([{h: 'Colaborador', k: 'nom'}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Lote', k: 'lote'}, {h: 'Cant.', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: 'Total', k: 'tot', n: 1}, {h: 'Cuadrilla', k: 'col'}, {h: 'Ingresó', k: 'usr'}], L, {h: 460, foot: ['', '', '', '', '', '', fmt(sum(L, l => l.tot))]})}<div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
  });
}

/* ---------- aprobación de nómina (Gerencia RRHH) ---------- */
function excepcionesNomina(weeks, rows) {
  const U = weeks.flatMap(([a, s]) => unidadesSemana(a, s)), E = [];
  const pend = U.filter(o => o.st.estado !== 'APROBADO');
  if (pend.length) E.push({ tipo: 'Días de labores sin aprobación del supervisor', n: pend.length, det: uniq(pend.map(o => `${o.area} ${o.unidad}`)).slice(0, 12).join(', ') + (pend.length > 12 ? '…' : '') });
  const reab = U.filter(o => o.st.estado === 'REABIERTO'); if (reab.length) E.push({ tipo: 'Días corregidos después de aprobados', n: reab.length, det: reab.map(o => `${o.area} ${o.unidad} ${fmtDate(o.f)}`).slice(0, 8).join(', ') });
  const neg = rows.filter(r => r.liquido < -0.009); if (neg.length) E.push({ tipo: 'Trabajadores con líquido negativo', n: neg.length, det: neg.slice(0, 8).map(r => r.nom).join(', ') });
  const sinCed = rows.filter(r => !r.ced); if (sinCed.length) E.push({ tipo: 'Trabajadores sin cédula', n: sinCed.length, det: sinCed.slice(0, 8).map(r => r.nom).join(', ') });
  const sinCta = rows.filter(r => r.ced && !(r.cuenta || r.p?.cuenta) && r.liquido > 0); if (sinCta.length) E.push({ tipo: 'Sin cuenta bancaria (pago en efectivo/cheque)', n: sinCta.length, det: sinCta.slice(0, 8).map(r => r.nom).join(', ') });
  return E;
}
/* o = { key:'SEM|2026-44' | 'MES|2026|40-43', label, cerrada:bool|null, weeks:[[anio,sem]], archivo } */
function panelAprobNomina(o, rows, onDone) {
  const an = (DB.aprobNomina || {})[o.key];
  let h = '';
  if (an?.estado === 'APROBADA') h = `<div class="note" style="border-left:4px solid var(--good)"><b class="c-ok">✔ APROBADA PARA PAGO</b> por ${esc(an.nombre)} el ${new Date(an.ts).toLocaleString('es-EC')} · total ${money(an.total)}${an.excepciones?.length ? ` · con ${an.excepciones.length} excepción(es) justificadas: ${esc(an.just || '')}` : ''}
    <div class="row noprint" style="margin-top:6px">${can('nomina', 'calcular') || can('nomina', 'aprobar') ? '<button class="btn sm pri" id="anBanco">Archivo de pago (banco)</button>' : ''}${can('nomina', 'aprobar') ? '<button class="btn sm dan" id="anRev">Revocar aprobación</button>' : ''}</div></div>`;
  else if (an?.estado === 'DEVUELTA') h = `<div class="errbox"><b>DEVUELTA</b> por ${esc(an.nombre)}: ${esc(an.obs)}. El analista debe corregir${o.cerrada !== null ? ', reabrir y volver a cerrar' : ''}.${can('nomina', 'aprobar') && (o.cerrada === null || o.cerrada) ? ' <button class="btn sm pri" id="anOk">Revisar y aprobar</button>' : ''}</div>`;
  else if (o.cerrada === null || o.cerrada) h = `<div class="warnbox"><b>${esc(o.label)}${o.cerrada ? ' cerrada' : ''}: pendiente de aprobación para pago de la Gerencia de RRHH.</b>${can('nomina', 'aprobar') ? ' <button class="btn sm pri" id="anOk">Revisar y aprobar para pago</button> <button class="btn sm dan" id="anDev">Devolver</button>' : ''}</div>`;
  setTimeout(() => {
    if ($('#anOk')) $('#anOk').onclick = () => {
      const E = excepcionesNomina(o.weeks, rows), total = r2(sum(rows, r => r.liquido));
      modal(`<h3>Aprobar ${esc(o.label)} para pago</h3><div class="kpis"><div class="kpi"><div class="l">Trabajadores</div><div class="v">${rows.length}</div></div><div class="kpi"><div class="l">Total líquido</div><div class="v">${money(total)}</div></div></div>
       ${E.length ? `<h3>Excepciones encontradas</h3><table class="t"><thead><tr><th>Excepción</th><th class="n">Casos</th><th>Detalle</th></tr></thead><tbody>${E.map(e => `<tr><td>${esc(e.tipo)}</td><td class="n">${e.n}</td><td class="wrap">${esc(e.det)}</td></tr>`).join('')}</tbody></table>
       <label class="f" style="margin-top:10px">Justificación de la aprobación con excepciones (obligatoria)<textarea id="anJ"></textarea></label>` : '<div class="note c-ok">Sin excepciones: todos los días están aprobados por los supervisores y no hay líquidos negativos.</div>'}
       <div class="row" style="margin-top:12px"><button class="btn pri" id="anGo">${E.length ? 'Aprobar con excepciones' : 'Aprobar para pago'}</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
        $('#anGo').onclick = () => { const j = $('#anJ')?.value.trim() || ''; if (E.length && j.length < 10) return toast('Escriba la justificación de las excepciones'); DB.aprobNomina[o.key] = { estado: 'APROBADA', u: USR.usuario, nombre: USR.nombre, ts: new Date().toISOString(), total, trabajadores: rows.length, excepciones: E, just: j }; audit('Aprobación de nómina para pago', `${o.label} · ${money(total)}${E.length ? ' · con excepciones: ' + j : ''}`); save(); closeModal(); toast('Nómina aprobada para pago'); onDone(); };
      });
    };
    if ($('#anDev')) $('#anDev').onclick = async () => { const m = await pedir('Motivo de la devolución al analista:'); if (!m) return; DB.aprobNomina[o.key] = { estado: 'DEVUELTA', u: USR.usuario, nombre: USR.nombre, ts: new Date().toISOString(), obs: m }; audit('Nómina devuelta', `${o.label}: ${m}`); save(); onDone(); };
    if ($('#anRev')) $('#anRev').onclick = async () => { if (!await confirmar('¿Revocar la aprobación de pago?')) return; delete DB.aprobNomina[o.key]; audit('Aprobación de nómina revocada', o.label); save(); onDone(); };
    if ($('#anBanco')) $('#anBanco').onclick = () => { const P = rows.filter(r => r.liquido > 0.009); audit('Archivo de pago generado', `${o.label} · ${P.length} pagos`); XL.write(`ARCHIVO DE PAGO ${o.archivo}.xlsx`, [{ name: 'PAGOS', rows: [['N°', 'CEDULA', 'NOMBRE', 'EMPRESA', 'BANCO / FORMA DE PAGO', 'CUENTA', 'VALOR'], ...P.map((r, i) => [i + 1, r.ced, r.nom, r.cia, r.pago || r.p?.tipoPago || 'EFECTIVO', r.cuenta || r.p?.cuenta || '', r2(r.liquido)]), ['', '', 'TOTAL', '', '', '', r2(sum(P, r => r.liquido))]], widths: [5, 12, 36, 12, 18, 16, 11] }]); };
  });
  return h;
}

/* ---------- ANÁLISIS DE PAGOS (Gerencia General) ---------- */
const PG = { n: 12 };
function renderPagos() {
  if (!PG.anio) { const d = defaultPeriodo(); PG.anio = d.anio; PG.fin = d.desde; }
  const semIni = Math.max(1, PG.fin - PG.n + 1), W = [];
  for (let s = semIni; s <= PG.fin; s++) {
    const R = weekRange(PG.anio, s), L = laboresCosto(R.ini, R.fin);
    const rows = calcRolSemanal(PG.anio, s).filter(r => verAdmin() || !soloAdm(r));
    const o = { s, ini: R.ini, trab: rows.length, ingreso: sum(rows, r => r.ingreso), iess: sum(rows, r => r.iess), desc: sum(rows, r => r.desc), liq: sum(rows, r => r.liquido), contr: sum(L.filter(l => esContratista(l.col)), l => l.tot), est: (DB.aprobNomina || {})['SEM|' + wkKey(PG.anio, s)]?.estado || (DB.cierres[wkKey(PG.anio, s)] ? 'CERRADA' : 'ABIERTA') };
    ['CAMPO', 'COSECHA', 'EMPAQUE', 'NOVEDAD'].forEach(a => o[a] = sum(L.filter(l => l._a === a && !esContratista(l.col)), l => l.tot));
    o.costo = o.ingreso + o.contr; W.push(o);
  }
  const last = W[W.length - 1] || {}, prev = W[W.length - 2] || {}, var_ = (a, b) => b ? (a - b) / b : null;
  const R1 = weekRange(PG.anio, semIni), R2 = weekRange(PG.anio, PG.fin);
  const LH = laboresCosto(R1.ini, R2.fin);
  const byH = [...groupBy(LH, l => hacBase(l.hac))].map(([h, L]) => ({ h, sector: sectorDe(h), ha: IX.fla.get(h)?.ha || 0, tot: sum(L, l => l.tot), contr: sum(L.filter(l => esContratista(l.col)), l => l.tot), pers: uniq(L.map(l => l.ced || l.nom)).length })).sort((a, b) => b.tot - a.tot);
  const sems = Array.from({length: weeksOfYear(PG.anio)}, (_, i) => ({v: i + 1, l: 'Sem ' + (i + 1)}));
  const k = (l, v, d, cl = '') => `<div class="kpi ${cl}"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const vv = x => x == null ? '' : `<span class="${x > 0.05 ? 'c-cr' : x < -0.05 ? 'c-ok' : ''}">${x > 0 ? '▲' : '▼'} ${fmtP(Math.abs(x))} vs semana anterior</span>`;
  $('#v-pagos').innerHTML = `<h1 class="vt">Análisis de pagos</h1><p class="vs">Evolución del costo de mano de obra y de la nómina semanal ${verAdmin() ? '' : '(solo nómina operativa)'}: semanas ${semIni}–${PG.fin} (${fmtDate(R1.ini)} al ${fmtDate(R2.fin)}).</p>
  <div class="card noprint"><div class="row"><label class="f">Año<select id="pgA">${opts(DB.calendario.map(c => c.anio), PG.anio)}</select></label><label class="f">Hasta semana<select id="pgS">${opts(sems, PG.fin)}</select></label><label class="f">Semanas a mostrar<select id="pgN">${opts([4, 8, 12, 26, 52], PG.n)}</select></label><button class="btn" id="pgPrint">Imprimir</button><button class="btn" id="pgXls">Exportar Excel</button></div></div>
  <div class="kpis">${k('Costo mano de obra · sem ' + PG.fin, money(last.costo || 0), vv(var_(last.costo, prev.costo)))}${k('Líquido pagado a trabajadores', money(last.liq || 0), `${fmt0(last.trab || 0)} trabajadores · IESS ${money(last.iess || 0)}`)}${k('Contratistas', money(last.contr || 0), vv(var_(last.contr, prev.contr)))}${k('Costo promedio por trabajador', money(last.trab ? last.ingreso / last.trab : 0), 'ingreso semanal por persona')}${k('Acumulado del periodo', money(sum(W, w => w.costo)), `${W.length} semanas · promedio ${money(sum(W, w => w.costo) / (W.length || 1))}`)}</div>
  <div class="card"><h3>Costo semanal por área</h3>${barChart(W.map(w => 'S' + w.s), [{name: 'Campo', values: W.map(w => w.CAMPO), color: '#2a78d6'}, {name: 'Cosecha', values: W.map(w => w.COSECHA), color: '#0c8f6b'}, {name: 'Empaque', values: W.map(w => w.EMPAQUE), color: '#b5602b'}, {name: 'Contratistas', values: W.map(w => w.contr), color: '#9aa0a6'}], {h: 280, bw: 90, dec: 0})}</div>
  <div class="card"><h3>Resumen por semana</h3>${tableHTML([{h: 'Semana', f: w => 'Sem ' + w.s}, {h: 'Desde', f: w => fmtDate(w.ini)}, {h: 'Trabajadores', k: 'trab', n: 1, d: 0}, {h: 'Campo', k: 'CAMPO', n: 1}, {h: 'Cosecha', k: 'COSECHA', n: 1}, {h: 'Empaque', k: 'EMPAQUE', n: 1}, {h: 'Novedades', k: 'NOVEDAD', n: 1}, {h: 'Ingreso semana (incl. ganados)', k: 'ingreso', n: 1}, {h: 'IESS', k: 'iess', n: 1}, {h: 'Descuentos', k: 'desc', n: 1}, {h: 'Líquido', k: 'liq', n: 1}, {h: 'Contratistas', k: 'contr', n: 1}, {h: 'Costo total', k: 'costo', n: 1}, {h: 'Estado nómina', html: w => `<span class="pill ${w.est === 'APROBADA' ? 'ok' : w.est === 'CERRADA' ? 'wa' : w.est === 'DEVUELTA' ? 'cr' : 'nd'}">${w.est}</span>`}], W, {foot: ['TOTAL', '', '', ...['CAMPO', 'COSECHA', 'EMPAQUE', 'NOVEDAD', 'ingreso', 'iess', 'desc', 'liq', 'contr', 'costo'].map(x => fmt(sum(W, w => w[x]))), '']})}</div>
  <div class="card"><h3>Costo por hacienda en el periodo</h3>${tableHTML([{h: 'Hacienda', k: 'h'}, {h: 'Zona', k: 'sector'}, {h: 'Hectáreas', k: 'ha', n: 1}, {h: 'Personas', k: 'pers', n: 1, d: 0}, {h: 'Contratistas $', k: 'contr', n: 1}, {h: 'Costo total $', k: 'tot', n: 1}, {h: '$ por ha', f: x => x.ha ? x.tot / x.ha : 0, n: 1}, {h: '$ por ha/semana', f: x => x.ha ? x.tot / x.ha / (W.length || 1) : 0, n: 1}], byH, {foot: ['TOTAL', '', fmt(sum(byH, x => x.ha)), '', fmt(sum(byH, x => x.contr)), fmt(sum(byH, x => x.tot)), '', '']})}</div>`;
  $('#pgA').onchange = e => { PG.anio = +e.target.value; renderPagos(); };
  $('#pgS').onchange = e => { PG.fin = +e.target.value; renderPagos(); };
  $('#pgN').onchange = e => { PG.n = +e.target.value; renderPagos(); };
  $('#pgPrint').onclick = () => imprimirVista(CUR);
  $('#pgXls').onclick = () => XL.write(`ANALISIS DE PAGOS SEM ${semIni}-${PG.fin}.xlsx`, [{ name: 'Por semana', rows: [['Semana', 'Desde', 'Trabajadores', 'Campo', 'Cosecha', 'Empaque', 'Novedades', 'Ingreso semana', 'IESS', 'Descuentos', 'Líquido', 'Contratistas', 'Costo total', 'Estado'], ...W.map(w => [w.s, fmtDate(w.ini), w.trab, r2(w.CAMPO), r2(w.COSECHA), r2(w.EMPAQUE), r2(w.NOVEDAD), r2(w.ingreso), r2(w.iess), r2(w.desc), r2(w.liq), r2(w.contr), r2(w.costo), w.est])] }, { name: 'Por hacienda', rows: [['Hacienda', 'Sector', 'Hectáreas', 'Personas', 'Contratistas', 'Costo total', '$/ha'], ...byH.map(x => [x.h, x.sector, x.ha, x.pers, r2(x.contr), r2(x.tot), x.ha ? r2(x.tot / x.ha) : ''])] }]);
}

/* ---------- ACCESOS Y SEGURIDAD (configuración) ---------- */
const AC = { tab: 'usr', q: '' };
function renderAccesos() {
  const tabs = [['usr', 'Usuarios'], ['perf', 'Perfiles y permisos'], ['flujo', 'Flujo de trabajo y zonas'], ['aud', 'Auditoría']];
  $('#v-accesos').innerHTML = `<h1 class="vt">Accesos y seguridad</h1><p class="vs">Solo se pueden crear usuarios para colaboradores registrados y activos en el sistema de nómina. Al procesar la salida del colaborador su acceso se bloquea automáticamente.</p>
  <div class="tabs2">${tabs.map(([k, l]) => `<button data-t="${k}" class="${AC.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="acBody"></div>`;
  $$('#v-accesos [data-t]').forEach(b => b.onclick = () => { AC.tab = b.dataset.t; renderAccesos(); });
  const ed = can('accesos', 'editar'), B = $('#acBody');
  if (AC.tab === 'usr') {
    const L = DB.usuarios.filter(u => !AC.q || norm(u.usuario + ' ' + u.nombre + ' ' + u.cedula).includes(norm(AC.q)));
    const alc = u => { const p = perfilDe(u); return !p ? '' : p.alcance === 'SECTOR' ? (u.sectores || []).join(', ') : p.alcance === 'HACIENDA' ? (u.haciendas || []).join(', ') : p.alcance === 'EMPAQUE' ? (u.ccEmp || []).join(', ') : 'Toda la empresa'; };
    B.innerHTML = `<div class="note small">💾 Los usuarios y datos de este sistema están guardados en <b>${esc(navegador())}</b> de esta computadora (${DB.usuarios.length} usuario(s) registrados). Otra computadora, otro navegador o una ventana privada/incógnito tienen su propia información: para llevarla use Datos y reportes → Descargar respaldo y, en el otro equipo, Restaurar respaldo.</div>
    <div class="kpis"><div class="kpi ok"><div class="l">Usuarios activos</div><div class="v">${DB.usuarios.filter(u => estadoUsuario(u).ok).length}</div></div><div class="kpi ${DB.usuarios.filter(u => estadoUsuario(u).txt.startsWith('BLOQUEADO POR SALIDA')).length ? 'cr' : ''}"><div class="l">Bloqueados por salida</div><div class="v">${DB.usuarios.filter(u => estadoUsuario(u).txt.startsWith('BLOQUEADO POR SALIDA')).length}</div></div><div class="kpi"><div class="l">Perfiles</div><div class="v">${DB.perfiles.length}</div></div></div>
    <div class="card"><div class="row" style="margin-bottom:10px">${ed ? `<label class="f w2">Link de ingreso al sistema (carpeta compartida o dirección web)<input type="text" id="uUrl" value="${esc(DB.config.urlSistema || '')}" placeholder="${esc(location.href.split('#')[0])}"></label>` : ''}</div><div class="row" style="margin-bottom:10px">${ed ? '<button class="btn pri" id="uNew">+ Nuevo usuario</button>' : ''}${GH_MODE && USR?.superusuario ? ' <button class="btn" id="uLlave" title="Genera la llave cifrada para conectar equipos nuevos con la clave de empresa">🔑 Llave de empresa</button> <button class="btn" id="uPub" title="Publica solo las llaves de acceso en el sitio">🌐 Publicar accesos</button>' : ''}<label class="f w2">Buscar<input type="search" id="uQ" value="${esc(AC.q)}"></label></div>
    ${tableHTML([{h: 'Usuario', k: 'usuario'}, {h: 'Colaborador', k: 'nombre'}, {h: 'Cédula', k: 'cedula'}, {h: 'Cargo en nómina', f: u => { const p = personaUsuario(u); return p ? (p.cargo || '') + ' · ' + (p.cc || '') : '—'; }}, {h: 'Perfil', f: u => (u.superusuario ? '★ SUPERUSUARIO · ' : '') + (perfilDe(u)?.nombre || u.perfil)}, {h: 'Alcance', f: alc, wrap: 1}, {h: 'Estado', html: u => { const s = estadoUsuario(u); return `<span class="pill ${s.cls}">${s.txt}</span>`; }}, {h: 'Último acceso', f: u => u.ultimo ? new Date(u.ultimo).toLocaleString('es-EC') : 'nunca'}, {h: '', html: u => ed ? `<button class="btn sm" data-uc="${u.id}" title="Copiar accesos y link de ingreso">📋 Accesos</button> <button class="btn sm" data-ue="${u.id}">Editar</button> <button class="btn sm" data-ur="${u.id}">Restablecer clave</button>${u.id !== USR.id ? ` <button class="btn sm dan" data-ux="${u.id}" title="Eliminar usuario">🗑 Eliminar</button>` : ''}` : ''}], L)}</div>`;
    $('#uQ').onchange = e => { AC.q = e.target.value; renderAccesos(); };
    if ($('#uNew')) $('#uNew').onclick = () => editUsuario(null);
    if ($('#uPub')) $('#uPub').onclick = () => (lsGet('vf_gh_pat') ? llavesPublicar(true) : configurarPublicacion()).catch(e => avisar(e.message || e));
    if ($('#uLlave')) $('#uLlave').onclick = () => generarLlaveEmpresa().catch(e => avisar(e.message || e));
    $$('[data-ux]').forEach(b => b.onclick = () => eliminarUsuario(DB.usuarios.find(u => u.id === b.dataset.ux)));
    $$('[data-ue]').forEach(b => b.onclick = () => editUsuario(DB.usuarios.find(u => u.id === b.dataset.ue)));
    $$('[data-uc]').forEach(b => b.onclick = () => mostrarCredenciales(DB.usuarios.find(u => u.id === b.dataset.uc), null));
    if ($('#uUrl')) $('#uUrl').onchange = e => { DB.config.urlSistema = e.target.value.trim(); audit('Link de ingreso modificado', DB.config.urlSistema); save(); toast('Link de ingreso guardado'); };
    $$('[data-ur]').forEach(b => b.onclick = () => { const u = DB.usuarios.find(x => x.id === b.dataset.ur); const t = randStr(8); u.salt = randStr(12); u.hash = hashPwd(t, u.salt); u.pwdTs = Date.now(); llaveUsuario(u.usuario, t); u.debeCambiar = true; u.intentos = 0; u.bloqueoHasta = 0; audit('Clave restablecida', u.usuario); save(); renderAccesos(); mostrarCredenciales(u, t); });
  } else if (AC.tab === 'perf') {
    const P = DB.perfiles;
    B.innerHTML = `<div class="card"><h3>Matriz de permisos por perfil</h3><p class="sub">✔ = permitido. Personal administrativo: solo lo ven los perfiles marcados en “Ve personal administrativo”. Los demás solo ven nómina operativa (campo, cosecha y empaque).</p>
    <div class="tw" style="max-height:none"><table class="t"><thead><tr><th>Módulo / acción</th>${P.map(p => `<th style="white-space:normal;min-width:92px;font-size:11.5px">${esc(p.nombre)}</th>`).join('')}</tr></thead><tbody>
    <tr><td><b>Alcance de datos</b></td>${P.map(p => `<td class="small">${esc(ALC_LBL[p.alcance])}</td>`).join('')}</tr>
    <tr><td><b>Oculta sueldos y cuentas</b></td>${P.map(p => `<td>${p.sinSueldo ? '<span class="c-ok">✔</span>' : '<span class="muted">—</span>'}</td>`).join('')}</tr>
    <tr><td><b>Ve personal administrativo</b></td>${P.map(p => `<td>${p.verPersAdm ? '<span class="small">solo listado</span>' : p.verAdmin ? '<span class="c-ok">✔</span>' : '<span class="muted">—</span>'}</td>`).join('')}</tr>
    <tr><td><b>Corrige días aprobados</b></td>${P.map(p => `<td>${p.privilegiado ? '<span class="c-ok">✔</span>' : '<span class="muted">—</span>'}</td>`).join('')}</tr>
    ${MODS.map(([m, l, acts]) => acts.map((a, i) => `<tr><td>${i === 0 ? `<b>${esc(l)}</b> · ` : '<span style="padding-left:14px"></span>'}${ACT_LBL[a]}</td>${P.map(p => `<td>${(p.permisos[m] || []).includes(a) ? '<span class="c-ok">✔</span>' : '<span class="muted">·</span>'}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table></div></div>
    <div class="pgrid">${P.map(p => `<div class="pcard" style="cursor:default"><div class="pn"><b>${esc(p.nombre)}</b><span>${esc(p.id)} · ${esc(ALC_LBL[p.alcance])} · ${DB.usuarios.filter(u => u.perfil === p.id).length} usuario(s)</span></div><div class="small">${esc(p.desc)}</div>${ed && p.id !== 'ADMIN' ? `<div><button class="btn sm" data-pe="${p.id}">Editar permisos</button></div>` : ''}</div>`).join('')}</div>
    ${ed ? '<div class="row" style="margin-top:12px"><button class="btn" id="pfRes">Restablecer perfiles recomendados</button></div>' : ''}`;
    $$('[data-pe]').forEach(b => b.onclick = () => editPerfil(DB.perfiles.find(p => p.id === b.dataset.pe)));
    if ($('#pfRes')) $('#pfRes').onclick = async () => { if (!await confirmar('¿Volver a los permisos recomendados de todos los perfiles?')) return; DB.perfiles = perfilesBase(); audit('Perfiles restablecidos'); save(); renderAccesos(); };
  } else if (AC.tab === 'flujo') {
    const paso = (n, t, q, d) => `<div class="pcard" style="cursor:default"><div class="ph"><div class="av" style="background:var(--accent)">${n}</div><div class="pn"><b>${t}</b><span>${q}</span></div></div><div class="small">${d}</div></div>`;
    B.innerHTML = `<div class="card"><h3>Flujo de trabajo de la nómina</h3><div class="pgrid">
     ${paso(1, 'Ingreso diario', 'Jefe de área · Anotadora de cinta · Jefe de empaque · (Asistente de nómina temporalmente)', 'Cada responsable registra solo su hacienda o su empaque: labores de campo, cosecha (racimos y cuadrillas) y la plantilla de empaque con la labor del día. Puede corregir mientras el día no esté aprobado.')}
     ${paso(2, 'Revisión y aprobación', 'Supervisor de área (por sector)', 'En “Aprobaciones” revisa cada día por hacienda/empaque con su % de cumplimiento contra el esquema. Aprueba o devuelve con observación. Un día aprobado queda bloqueado para el jefe de área.')}
     ${paso(3, 'Correcciones y novedades', 'Analista de nómina / Asistente de RRHH', 'Corrige lo observado o errores en días aprobados (el día vuelve a revisión del supervisor), registra novedades, descuentos, préstamos, EPPs y mantiene personal y tarifarios.')}
     ${paso(4, 'Cálculo y cierre', 'Analista de nómina', 'Calcula el rol semanal, revisa líquidos negativos y cierra la semana (se aplican cuotas de préstamos y EPPs).')}
     ${paso(5, 'Aprobación para pago', 'Gerencia de Recursos Humanos', 'Aprueba la nómina cerrada. Si hay excepciones (días sin aprobar, correcciones, líquidos negativos, sin cuenta) debe justificarlas. Puede devolverla al analista. Con la aprobación se habilita el archivo de pago al banco.')}
     ${paso(6, 'Análisis', 'Gerencia General', 'Consulta el dashboard de cumplimiento y el análisis de pagos (costo por semana, área y hacienda).')}
    </div><div class="note">Buenas prácticas aplicadas: segregación de funciones (quien registra no aprueba, quien calcula no aprueba el pago), mínimo privilegio por alcance (hacienda, empaque o sector), bloqueo automático por salida, contraseñas cifradas (SHA-256 con sal), bloqueo por 5 intentos fallidos, cierre de sesión por 30 minutos de inactividad y auditoría de acciones. Los días anteriores al ${fmtDate(DB.config.inicioAprob)} (inicio del flujo de aprobación, configurable en Parámetros) se consideran carga histórica aprobada.</div>
    <div class="warnbox"><b>Limitación importante:</b> este sistema funciona como un archivo en el navegador de cada computadora. Los usuarios, datos y aprobaciones se guardan en esa computadora y navegador; no se sincronizan solos entre equipos (use Datos → Respaldo para trasladarlos). El control de accesos protege el uso normal, pero una persona con conocimientos técnicos y acceso al archivo podría saltarlo. Para trabajo simultáneo de varios usuarios en distintos equipos y seguridad completa se requiere llevar el sistema a un servidor con base de datos.</div></div>
    <div class="card"><h3>Zonas de supervisión</h3><p class="sub">Cada supervisor aprueba los días de las haciendas de su(s) zona(s). El empaque se asigna a la zona de la hacienda de donde viene la fruta. Un cambio de zona rige desde el corte que elija (mes o año); los cortes anteriores conservan la zona anterior.</p>
     <table class="t"><thead><tr><th>Hacienda</th><th>Zona</th><th>Supervisores asignados</th></tr></thead><tbody>${DB.fla.map((f, i) => `<tr><td>${esc(f.hacienda)}</td><td>${ed ? `<select class="secSel" data-i="${i}">${opts(uniq([...DB.fla.map(x => zonaTxt(x.sector)), ...ZONAS_BASE]).sort(), zonaTxt(f.sector))}</select>` : esc(f.sector)}</td><td>${esc(DB.usuarios.filter(u => u.perfil === 'SUPERVISOR' && (u.sectores || []).map(zonaTxt).includes(zonaTxt(f.sector))).map(u => u.nombre).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div>`;
    $$('.secSel').forEach(s => s.onchange = async () => { const f = DB.fla[+s.dataset.i], antes = zonaTxt(f.sector), v = s.value; if (v === antes) return; const d = await pedirVigencia(`Zona de ${esc(f.hacienda)}: ${esc(antes)} → <b>${esc(v)}</b>`); if (d) { regCambioEstructura('ZONA', f.hacienda, antes, v, d); f.sector = v; DB.lotes.filter(l => l.hacienda === f.hacienda).forEach(l => l.sector = v); reindex(); save(); } renderAccesos(); });
  } else {
    const L = (DB.auditoria || []).slice().reverse().filter(a => !AC.q || norm(a.u + ' ' + a.n + ' ' + a.accion + ' ' + a.detalle).includes(norm(AC.q)));
    B.innerHTML = `<div class="card"><div class="row" style="margin-bottom:10px"><label class="f w2">Buscar<input type="search" id="uQ" value="${esc(AC.q)}"></label><button class="btn" id="auXls">Exportar</button><span class="small muted">${fmt0(L.length)} eventos (se guardan los últimos 6.000)</span></div>
    ${tableHTML([{h: 'Fecha y hora', f: a => new Date(a.ts).toLocaleString('es-EC')}, {h: 'Usuario', k: 'u'}, {h: 'Nombre', k: 'n'}, {h: 'Acción', k: 'accion'}, {h: 'Detalle', k: 'detalle', wrap: 1}], L.slice(0, 1500), {h: 620})}</div>`;
    $('#uQ').onchange = e => { AC.q = e.target.value; renderAccesos(); };
    $('#auXls').onclick = () => XL.write('AUDITORIA.xlsx', [{ name: 'Auditoria', rows: [['Fecha', 'Usuario', 'Nombre', 'Acción', 'Detalle'], ...L.map(a => [a.ts.replace('T', ' ').slice(0, 19), a.u, a.n, a.accion, a.detalle])], widths: [20, 14, 30, 30, 60] }]);
  }
}
function linkIngreso(u) { const base = (DB.config.urlSistema || '').trim() || (CLOUD.on ? URL_PUBLICADA : location.href.split('#')[0]); return CLOUD.on || /claude\.ai/.test(base) ? base : base + '#u=' + encodeURIComponent(u.usuario); }
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); toast('Copiado al portapapeles'); return; } catch (e) { }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast('Copiado al portapapeles'); } catch (e) { await pedir('Copie el texto:', t); } ta.remove();
}
function textoAccesos(u, temp) {
  const p = perfilDe(u), alc = !p ? '' : p.alcance === 'SECTOR' ? (u.sectores || []).join(', ') : p.alcance === 'HACIENDA' ? (u.haciendas || []).join(', ') : p.alcance === 'EMPAQUE' ? (u.ccEmp || []).join(', ') : 'Toda la empresa';
  return `${DB.config.empresa} · Sistema de Nómina\n\nHola ${u.nombre},\nse creó su acceso al sistema:\n\nLink de ingreso: ${linkIngreso(u)}\nUsuario: ${u.usuario}\n${temp ? 'Contraseña: ' + temp + (u.debeCambiar ? '\n(deberá cambiarla en su primer ingreso)' : '') : 'Contraseña: la entregada por el administrador'}\nPerfil: ${p?.nombre || u.perfil}\nAlcance: ${alc}\n\nLa clave es personal e intransferible. El acceso se bloquea automáticamente al procesar su salida.`;
}
function mostrarCredenciales(u, temp) {
  const p = perfilDe(u), link = linkIngreso(u), txt = textoAccesos(u, temp), cel = (personaUsuario(u)?.celular || '').replace(/\D/g, ''), mail = personaUsuario(u)?.correo || '';
  const fila = (l, v, id) => `<tr><td class="small muted" style="width:160px">${l}</td><td><b style="word-break:break-all">${esc(v)}</b></td><td style="width:40px"><button class="btn sm" data-cp="${id}" title="Copiar">📋</button></td></tr>`;
  const vals = { link, usr: u.usuario, pwd: temp || '', todo: txt };
  modal(`<h3>🔑 Accesos de ${esc(u.nombre)}</h3><p class="sub">${temp ? 'Copie y entregue estos datos al colaborador. <b>La contraseña solo se muestra ahora</b>; si se pierde, use “Restablecer clave”.' : 'La contraseña no se puede mostrar (se guarda cifrada). Si el usuario no la tiene, use “Restablecer clave” para generar una temporal.'}</p>
   <table class="t">${fila('Link de ingreso', link, 'link')}${fila('Usuario', u.usuario, 'usr')}${temp ? fila('Contraseña', temp, 'pwd') : ''}<tr><td class="small muted">Perfil</td><td colspan="2">${esc(p?.nombre || u.perfil)}</td></tr></table>
   <label class="f" style="margin-top:10px">Mensaje para entregar<textarea id="crTxt" style="min-height:190px">${esc(txt)}</textarea></label>
   <div class="row" style="margin-top:10px"><button class="btn pri" data-cp="todo">📋 Copiar todo</button>
    ${cel ? `<a class="btn" target="_blank" href="https://wa.me/${cel.startsWith('0') ? '593' + cel.slice(1) : /^9\d{8}$/.test(cel) ? '593' + cel : cel}?text=${encodeURIComponent(txt)}">Enviar por WhatsApp</a>` : ''}
    <a class="btn" href="mailto:${esc(mail)}?subject=${encodeURIComponent('Acceso al Sistema de Nómina ' + DB.config.empresa)}&body=${encodeURIComponent(txt)}">Enviar por correo</a>
    <button class="btn" id="crPrint">Imprimir</button><button class="btn right" onclick="closeModal()">Cerrar</button></div>
   ${!DB.config.urlSistema ? '<div class="note small">El link usa la ubicación actual del archivo en esta computadora. Si el sistema se guarda en una carpeta compartida o en un servidor, registre esa dirección en “Link de ingreso al sistema” (pestaña Usuarios) para que el link funcione en otros equipos.</div>' : ''}`, () => {
    $$('[data-cp]').forEach(b => b.onclick = () => { copiarTexto(b.dataset.cp === 'todo' ? $('#crTxt').value : vals[b.dataset.cp]); audit('Accesos copiados', u.usuario); });
    $('#crPrint').onclick = () => imprimirRoles([`<div class="rol"><div class="rh"><b>${esc(DB.config.empresa)}</b> · Credenciales de acceso al Sistema de Nómina</div><pre style="font:13px system-ui;white-space:pre-wrap">${esc($('#crTxt').value)}</pre><div class="firma">______________________<br>Recibí conforme · ${esc(u.nombre)}</div></div>`], 'Accesos ' + u.usuario);
  });
}
async function eliminarUsuario(u) {
  if (!u) return false;
  if (u.id === USR.id) { avisar('No puede eliminar el usuario con el que está conectado.'); return false; }
  if (u.superusuario && !DB.usuarios.some(x => x.id !== u.id && x.superusuario && x.activo !== false)) { avisar('Debe quedar al menos un SUPERUSUARIO activo.'); return false; }
  if (!await confirmar(`¿Eliminar el usuario «${u.usuario}» (${u.nombre || ''})${u.superusuario ? ' — SUPERUSUARIO' : ''}? Ya no podrá ingresar. Su historial se conserva en la auditoría.`)) return false;
  llavesQuitar(u.usuario); DB.usuarios = DB.usuarios.filter(x => x.id !== u.id); audit('Usuario eliminado', u.usuario + (u.superusuario ? ' (superusuario)' : '')); save(); renderAccesos(); toast('Usuario eliminado: ' + u.usuario); return true;
}
function editUsuario(u) {
  const nuevo = !u; u = u || { id: 'U' + Date.now(), usuario: '', cedula: '', nombre: '', perfil: '', sectores: [], haciendas: [], ccEmp: [], activo: true };
  const activos = DB.personal.filter(p => !esPasivo(p));
  const sectores = uniq(DB.fla.map(f => zonaTxt(f.sector))).sort();
  modal(`<h3>${nuevo ? 'Nuevo usuario' : 'Editar usuario ' + esc(u.usuario)}</h3>
   <datalist id="dlAct">${activos.map(p => `<option value="${esc(p.cedula + ' - ' + p.nombre)}">${esc((p.cargo || '') + ' · ' + (p.cc || ''))}</option>`).join('')}</datalist>
   <div class="fgrid"><label class="f" style="grid-column:span 2">Colaborador (debe estar activo en nómina)<input type="text" id="uP" list="dlAct" value="${u.cedula ? esc(u.cedula + ' - ' + u.nombre) : ''}" ${nuevo ? '' : 'readonly'}></label>
   <label class="f">Usuario<input type="text" id="uU" value="${esc(u.usuario)}" ${nuevo ? '' : 'readonly'}></label>
   <label class="f">Perfil<select id="uPf">${opts(DB.perfiles.map(p => ({v: p.id, l: p.nombre})), u.perfil, '— seleccione —')}</select></label>
   <label class="f">Estado<select id="uA">${opts([{v: '1', l: 'Activo'}, {v: '0', l: 'Desactivado'}], u.activo ? '1' : '0')}</select></label></div>
   <div id="uInfo" class="note"></div><div id="uAlc"></div><div id="uMsg"></div>
   <div class="card" style="margin-top:10px;padding:10px"><b class="small">Contraseña ${nuevo ? 'que usted asigna' : '(déjela vacía para no cambiarla)'}</b><div class="row" style="margin-top:6px"><label class="f">Contraseña<input type="text" id="uW" autocomplete="off" placeholder="mínimo 8 caracteres"></label><label class="f">Repetir<input type="text" id="uW2" autocomplete="off"></label><button class="btn sm" type="button" id="uWg">Generar</button></div>
    <label class="small" style="display:block;margin-top:6px"><input type="checkbox" id="uWc"> Pedir que la cambie en su primer ingreso</label></div>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="uOk">Guardar</button><button class="btn" onclick="closeModal()">Cancelar</button>${!nuevo && u.id !== USR.id ? '<button class="btn dan right" id="uDel">Eliminar usuario</button>' : ''}</div>`, () => {
    const sel = { sectores: new Set((u.sectores || []).map(zonaTxt)), haciendas: new Set(u.haciendas || []), ccEmp: new Set(u.ccEmp || []) };
    const drawAlc = () => {
      const p = DB.perfiles.find(x => x.id === $('#uPf').value); if (!p) { $('#uAlc').innerHTML = ''; return; }
      const box = (k, list) => `<div class="chips" style="gap:10px;margin:6px 0 4px">${list.map(v => `<label class="small"><input type="checkbox" class="alc" data-k="${k}" value="${esc(v)}" ${sel[k].has(v) ? 'checked' : ''}> ${esc(v)}${k === 'sectores' ? ' <span class="muted">(' + esc(DB.fla.filter(f => f.sector === v).map(f => f.hacienda).join(', ')) + ')</span>' : ''}</label>`).join('')}</div>`;
      $('#uAlc').innerHTML = `<p class="small"><b>${esc(p.nombre)}:</b> ${esc(p.desc)}</p>` + (p.alcance === 'SECTOR' ? '<b class="small">Zonas a cargo</b>' + box('sectores', sectores) : p.alcance === 'HACIENDA' ? '<b class="small">Haciendas a cargo</b>' + box('haciendas', IX.haciendas) : p.alcance === 'EMPAQUE' ? '<b class="small">Empaques a cargo</b>' + box('ccEmp', EMP_CC) : '<p class="small muted">Alcance: toda la empresa.</p>');
      $$('.alc').forEach(c => c.onchange = () => c.checked ? sel[c.dataset.k].add(c.value) : sel[c.dataset.k].delete(c.value));
    };
    const info = () => {
      const w = pickPersona($('#uP').value), p = w?.p;
      if (!p) { $('#uInfo').innerHTML = 'Seleccione un colaborador registrado en el sistema de nómina.'; return; }
      const sug = (SUGERIR_PERFIL.find(([re]) => re.test(norm((p.cargo || '') + ' ' + (p.subcargo || '') + ' ' + (p.cargoFinca || '')))) || [])[1];
      $('#uInfo').innerHTML = `${esc(p.nombre)} · ${esc(p.cargo || '')} ${p.subcargo ? '/ ' + esc(p.subcargo) : ''} · ${esc(p.cc || '')} · ${esc(p.nomina || '')}${esPasivo(p) ? ' · <b class="c-cr">PASIVO: no se puede dar acceso</b>' : ''}${sug ? ` · perfil sugerido por su cargo: <b>${esc(DB.perfiles.find(x => x.id === sug)?.nombre)}</b>` : ''}`;
      if (nuevo && !$('#uU').value) { const parts = norm(p.nombre).toLowerCase().split(' '); $('#uU').value = ((parts[2] || parts[0])[0] + parts[0]).replace(/[^a-z]/g, ''); }
      if (nuevo && !$('#uPf').value && sug) { $('#uPf').value = sug; drawAlc(); }
      if (nuevo && sug && /JEFE_CAMPO|JEFE_COSECHA/.test(sug) && IX.fla.has(p.cc)) sel.haciendas.add(p.cc), drawAlc();
      if (nuevo && sug === 'JEFE_EMPAQUE' && EMP_CC.includes(p.cc)) sel.ccEmp.add(p.cc), drawAlc();
    };
    $('#uWg').onclick = () => { const t = randStr(4) + Math.floor(1000 + Math.random() * 9000); $('#uW').value = t; $('#uW2').value = t; };
    $('#uP').onchange = info; $('#uPf').onchange = drawAlc; if (!nuevo) info(); drawAlc();
    $('#uOk').onclick = () => {
      const w = pickPersona($('#uP').value), p = w?.p, pf = DB.perfiles.find(x => x.id === $('#uPf').value), usr = $('#uU').value.trim().toLowerCase();
      const err = m => { $('#uMsg').innerHTML = `<div class="errbox">${m}</div>`; };
      if (!p) return err('El colaborador debe estar registrado en el sistema de nómina.');
      if (esPasivo(p)) return err('El colaborador tiene salida procesada: no se le puede dar acceso.');
      if (!/^[a-z0-9._-]{3,30}$/.test(usr)) return err('Usuario: 3 a 30 caracteres (letras minúsculas, números, punto o guion).');
      if (!pf) return err('Seleccione el perfil.');
      if (nuevo && DB.usuarios.some(x => x.usuario === usr)) return err('Ese nombre de usuario ya existe.');
      if (nuevo && DB.usuarios.some(x => x.cedula === p.cedula)) return err('Este colaborador ya tiene un usuario. Edítelo en lugar de crear otro.');
      const pw = $('#uW').value.trim(); if (nuevo && !pw) return err('Asigne la contraseña del usuario.'); if (pw && pw.length < 8) return err('La contraseña debe tener al menos 8 caracteres.'); if (pw !== $('#uW2').value.trim()) return err('Las contraseñas no coinciden.');
      if (pf.alcance === 'SECTOR' && !sel.sectores.size) return err('Asigne al menos una zona.');
      if (pf.alcance === 'HACIENDA' && !sel.haciendas.size) return err('Asigne al menos una hacienda.');
      if (pf.alcance === 'EMPAQUE' && !sel.ccEmp.size) return err('Asigne al menos un empaque.');
      if (u.id === USR.id && pf.id !== 'ADMIN' && !DB.usuarios.some(x => x.id !== USR.id && x.perfil === 'ADMIN' && estadoUsuario(x).ok)) return err('Debe existir al menos otro Administrador activo antes de cambiar su propio perfil.');
      Object.assign(u, { usuario: usr, cedula: p.cedula, nombre: p.nombre, perfil: pf.id, sectores: [...sel.sectores], haciendas: [...sel.haciendas], ccEmp: [...sel.ccEmp], activo: $('#uA').value === '1' });
      let temp = null; if (pw) { temp = pw; u.salt = randStr(12); u.hash = hashPwd(pw, u.salt); u.pwdTs = Date.now(); llaveUsuario(usr || u.usuario, pw); u.debeCambiar = $('#uWc').checked; u.intentos = 0; u.bloqueoHasta = 0; if (!nuevo) audit('Contraseña asignada por administrador', u.usuario); }
      if (nuevo) { u.creado = new Date().toISOString(); u.creadoPor = USR.usuario; DB.usuarios.push(u); }
      audit(nuevo ? 'Usuario creado' : 'Usuario modificado', `${u.usuario} · ${pf.nombre}`); saveNow(); closeModal(); renderAccesos();
      if (temp) mostrarCredenciales(u, temp);
    };
    if ($('#uDel')) $('#uDel').onclick = async () => { if (await eliminarUsuario(u)) closeModal(); };
  });
}
function editPerfil(p) {
  modal(`<h3>Permisos · ${esc(p.nombre)}</h3><div class="fgrid"><label class="f">Alcance<select id="peA">${opts(Object.entries(ALC_LBL).map(([v, l]) => ({v, l})), p.alcance)}</select></label><label class="f">Ve personal administrativo<select id="peV">${opts([{v: '1', l: 'Sí'}, {v: '0', l: 'No'}], p.verAdmin ? '1' : '0')}</select></label><label class="f">Ve el listado de personal administrativo (solo fichas)<select id="peL">${opts([{v: '1', l: 'Sí'}, {v: '0', l: 'No'}], p.verAdmin || p.verPersAdm ? '1' : '0')}</select></label><label class="f">Oculta sueldos y cuentas<select id="peS">${opts([{v: '1', l: 'Sí'}, {v: '0', l: 'No'}], p.sinSueldo ? '1' : '0')}</select></label><label class="f">Corrige días aprobados<select id="peP">${opts([{v: '1', l: 'Sí'}, {v: '0', l: 'No'}], p.privilegiado ? '1' : '0')}</select></label></div>
   <table class="t" style="margin-top:10px"><thead><tr><th>Módulo</th>${Object.keys(ACT_LBL).map(a => `<th>${ACT_LBL[a]}</th>`).join('')}</tr></thead><tbody>${MODS.map(([m, l, acts]) => `<tr><td>${esc(l)}</td>${Object.keys(ACT_LBL).map(a => `<td>${acts.includes(a) ? `<input type="checkbox" class="pm" data-m="${m}" data-a="${a}" ${(p.permisos[m] || []).includes(a) ? 'checked' : ''}>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="peOk">Guardar</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    $('#peOk').onclick = () => { const P = {}; $$('.pm:checked').forEach(c => (P[c.dataset.m] = P[c.dataset.m] || []).push(c.dataset.a)); Object.keys(P).forEach(m => { if (!P[m].includes('ver')) P[m].unshift('ver'); }); p.permisos = P; p.alcance = $('#peA').value; p.verAdmin = $('#peV').value === '1'; p.privilegiado = $('#peP').value === '1'; if ($('#peL').value === '1' && !p.verAdmin) p.verPersAdm = true; else delete p.verPersAdm; if ($('#peS').value === '1') p.sinSueldo = true; else delete p.sinSueldo; audit('Permisos de perfil modificados', p.nombre); save(); closeModal(); applyNav(); renderAccesos(); };
  });
}

/* ---------- inicio de sesión ---------- */
function loginScreen(msg) {
  const first = GH_MODE ? !DB.usuarios.some(u => u.superusuario) : (!DB.usuarios.length && !(CLOUD.on && CLOUD.owner)), ov = $('#login');
  ov.classList.add('on');
  ov.innerHTML = `<div class="lbox"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Sistema de labores, cumplimiento y nómina</span></div>
  ${first ? `${GH_MODE ? `<h3>Crear SUPERUSUARIO</h3><p class="small">Primer ingreso a esta edición. Cree su usuario <b>SUPERUSUARIO</b> (acceso total: usuarios, perfiles, parámetros y todos los módulos). Luego podrá crear los demás usuarios en <b>Accesos y seguridad</b>.</p>` : `<h3>Configuración inicial</h3><p class="small">Cree el usuario <b>Administrador del sistema</b>. Debe ser un colaborador activo registrado en la nómina.</p>`}
   <datalist id="dlAct0">${DB.personal.filter(p => !esPasivo(p)).map(p => `<option value="${esc(p.cedula + ' - ' + p.nombre)}">${esc(p.cargo || '')}</option>`).join('')}</datalist>
   <label class="f">${GH_MODE ? 'Su nombre completo (o elija su ficha de la nómina)' : 'Colaborador'}<input type="text" id="lgP" list="dlAct0" placeholder="${GH_MODE ? 'Nombre y apellido' : 'Cédula o nombre'}"></label><label class="f">Usuario<input type="text" id="lgU" autocomplete="username"></label>
   <label class="f">Contraseña (mínimo 8 caracteres)<input type="password" id="lgW" autocomplete="new-password"></label><label class="f">Repita la contraseña<input type="password" id="lgW2" autocomplete="new-password"></label>`
   : `<h3>Iniciar sesión</h3><label class="f">Usuario<input type="text" id="lgU" autocomplete="username" autofocus></label><label class="f">Contraseña<input type="password" id="lgW" autocomplete="current-password"></label>`}
  <div id="lgMsg">${msg ? `<div class="errbox">${esc(msg)}</div>` : ''}</div>${first || CLOUD.on ? '' : `<p class="small muted" style="margin:0">Datos de ${esc(navegador())} en esta computadora.</p>`}<button class="btn pri" id="lgGo" style="width:100%;margin-top:10px">${first ? 'Crear administrador e ingresar' : 'Ingresar'}</button>
  <p class="small muted" style="margin-top:12px">El acceso se bloquea automáticamente cuando se procesa la salida del colaborador.</p></div>`;
  const err = m => $('#lgMsg').innerHTML = `<div class="errbox">${esc(m)}</div>`;
  if (CLOUD.on && CLOUD.owner) { const b = document.createElement('button'); b.className = 'btn'; b.style.cssText = 'width:100%;margin-top:8px'; b.textContent = '🔑 Entrar como propietario (sin clave)'; b.onclick = () => { try { sessionStorage.removeItem('vf_noauto'); } catch (e) { } const ad = adminPropietario(); if (ad) { iniciarSesion(ad); audit('Ingreso directo del propietario', 'sin contraseña'); } }; $('#lgGo').after(b); }
  $('#lgW').onkeydown = e => { if (e.key === 'Enter') $('#lgGo').click(); }; if ($('#lgW2')) $('#lgW2').onkeydown = $('#lgW').onkeydown;
  if (window.__preLogin && !first) { const P = window.__preLogin; window.__preLogin = null; setTimeout(() => { if (!$('#lgU')) return; $('#lgU').value = P.u; $('#lgW').value = P.w; if (P.u && P.w) $('#lgGo').click(); }, 30); }
  $('#lgGo').onclick = () => {
    if (first) {
      const w = pickPersona($('#lgP').value), usr = $('#lgU').value.trim().toLowerCase(), pw = $('#lgW').value;
      const nomL = $('#lgP').value.trim();
      if (GH_MODE) { if (w?.p && esPasivo(w.p)) return err('Ese colaborador tiene salida registrada.'); if (!w?.p && nomL.length < 5) return err('Escriba su nombre completo.'); }
      else if (!w?.p || esPasivo(w.p)) return err('Seleccione un colaborador activo de la nómina.');
      if (!/^[a-z0-9._-]{3,30}$/.test(usr)) return err('Usuario: 3 a 30 caracteres en minúsculas.');
      if (pw.length < 8) return err('La contraseña debe tener al menos 8 caracteres.'); if (pw !== $('#lgW2').value) return err('Las contraseñas no coinciden.');
      if (DB.usuarios.some(x => x.usuario === usr)) return err('Ese usuario ya existe en la base: elija otro nombre de usuario.');
      const u = { id: 'U' + Date.now(), usuario: usr, cedula: w?.p ? w.p.cedula : '', nombre: w?.p ? w.p.nombre : nomL.toUpperCase(), perfil: 'ADMIN', superusuario: GH_MODE || undefined, sectores: [], haciendas: [], ccEmp: [], activo: true, salt: randStr(12), creado: new Date().toISOString() }; u.hash = hashPwd(pw, u.salt); u.pwdTs = Date.now();
      DB.usuarios.push(u); iniciarSesion(u); llaveUsuario(usr, pw); audit(GH_MODE ? 'Superusuario creado' : 'Administrador inicial creado', usr); save(); return;
    }
    const u = DB.usuarios.find(x => x.usuario === $('#lgU').value.trim().toLowerCase());
    if (!u) return err('Usuario o contraseña incorrectos. Si su usuario fue creado en otra computadora o en otro navegador, pida al administrador que restaure aquí el respaldo o le cree el usuario en este equipo.');
    const s = estadoUsuario(u); if (!s.ok) { audit('Ingreso rechazado', `${u.usuario}: ${s.txt}`); save(); return err(`Acceso bloqueado: ${s.txt.toLowerCase()}.`); }
    if (hashPwd($('#lgW').value, u.salt) !== u.hash) { u.intentos = (u.intentos || 0) + 1; if (u.intentos >= 5) { u.bloqueoHasta = Date.now() + 15 * 60e3; u.intentos = 0; audit('Usuario bloqueado por intentos', u.usuario); } save(); return err(u.bloqueoHasta > Date.now() ? 'Demasiados intentos: usuario bloqueado 15 minutos.' : 'Usuario o contraseña incorrectos.'); }
    u.intentos = 0; const pwOk = $('#lgW').value; iniciarSesion(u); llaveUsuario(u.usuario, pwOk);
  };
  const mU = (location.hash || '').match(/u=([^&]+)/); if (mU && $('#lgU') && !first) { $('#lgU').value = decodeURIComponent(mU[1]); setTimeout(() => $('#lgW')?.focus(), 60); } else setTimeout(() => ($('#lgP') || $('#lgU'))?.focus(), 50);
}
function iniciarSesion(u) {
  USR = u; u.ultimo = new Date().toISOString(); try { sessionStorage.setItem('vf_sess', u.id + '|' + Date.now()); } catch (e) { }
  audit('Inicio de sesión'); save(); if (GH_MODE) llaveUsuario(); $('#login').classList.remove('on'); $('#login').innerHTML = '';
  applyNav(); const h = (location.hash || '').slice(1); go(VIEWS[h] && can(h) ? h : primeraVista());
  if (u.debeCambiar) cambiarClave(true);
  setTimeout(() => { try { const n = typeof lotMigrarMatriz === 'function' ? lotMigrarMatriz() : 0; if (n) { reindex(); save(); toast('Matriz de lotes y áreas actualizada con la matriz oficial (17/12/2026)', 6000); } } catch (e) { console.warn(e); } }, 4000);
}
function cerrarSesion(motivo) { if (USR) audit('Cierre de sesión', motivo || ''); save(); USR = null; try { iaMontar(); } catch (e) { } try { sessionStorage.removeItem('vf_sess'); sessionStorage.setItem('vf_noauto', '1'); } catch (e) { } closeModal(); $$('.view').forEach(v => v.innerHTML = ''); loginScreen(motivo); }
function cambiarClave(oblig) {
  modal(`<h3>${oblig ? 'Debe cambiar su contraseña temporal' : 'Cambiar contraseña'}</h3><div class="fgrid">${oblig ? '' : '<label class="f">Contraseña actual<input type="password" id="ccA"></label>'}<label class="f">Nueva contraseña (mín. 8)<input type="password" id="ccN"></label><label class="f">Repita<input type="password" id="ccR"></label></div><div id="ccM"></div>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="ccOk">Guardar</button>${oblig ? '' : '<button class="btn" onclick="closeModal()">Cancelar</button>'}</div>`, () => {
    $('#ccOk').onclick = () => {
      const e = m => $('#ccM').innerHTML = `<div class="errbox">${m}</div>`, n = $('#ccN').value;
      if (!oblig && hashPwd($('#ccA').value, USR.salt) !== USR.hash) return e('La contraseña actual no es correcta.');
      if (n.length < 8) return e('Mínimo 8 caracteres.'); if (n !== $('#ccR').value) return e('No coinciden.');
      USR.salt = randStr(12); USR.hash = hashPwd(n, USR.salt); USR.pwdTs = Date.now(); llaveUsuario(USR.usuario, n); USR.debeCambiar = false; audit('Cambio de contraseña'); save(); if (typeof sbClaveNube === 'function') sbClaveNube(n); closeModal(); toast('Contraseña actualizada');
    };
  });
  if (oblig) $('#modal').onclick = null;
}
/* Restricciones por perfil: módulos ocultos y reportes permitidos (el superusuario no tiene restricciones) */
const RESTR_PERFIL = { ASIST_NOM: { ocultar: ['nomina', 'beneficios', 'cierres'], reportes: ['rpRS', 'rpRM', 'rpOP'], asignar: true, permisos: { personal: ['ver', 'crear'] } } };
function restrPerfil() { const p = PERF(); if (!p || USR?.superusuario) return {}; const n = String(p.nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); return p.restric || RESTR_PERFIL[p.id] || (/ASISTENTE DE NOMINA/.test(n) ? RESTR_PERFIL.ASIST_NOM : {}); }
const oculto = v => (restrPerfil().ocultar || []).includes(v);
function recortarReportes(root) { const ok = restrPerfil().reportes; if (!ok || !root) return; [...root.querySelectorAll('.card')].slice(1).forEach(c => { if (!ok.some(id => c.querySelector('#' + id))) c.remove(); }); root.querySelectorAll('.kpi').forEach(k => { if (/consolidada|administrativa/i.test(k.querySelector('.l')?.textContent || '')) k.remove(); }); }
function primeraVista() { return ['dash', 'aprob', 'campo', 'cosecha', 'empaque', 'personal', 'pagos', 'nomina', 'novedades', 'accesos'].find(v => can(v) && !oculto(v)) || 'dash'; }
function applyNav() {
  $$('aside nav button').forEach(b => b.classList.toggle('hide', !can(b.dataset.v) || oculto(b.dataset.v)));
  navNominas(); $$('aside nav .grp').forEach(g => { let n = g.nextElementSibling, any = false; while (n && !n.classList.contains('grp')) { if (!n.classList.contains('hide')) any = true; n = n.nextElementSibling; } g.classList.toggle('hide', !any); });
  const p = PERF(); $('#userBox').innerHTML = USR ? `<b>${esc(USR.nombre)}</b><br><span>${esc(p?.nombre || '')}</span><br><button id="ubPwd">Cambiar contraseña</button> <button id="ubOut">Salir</button>${can('datos') ? '<br><button id="ubBk" title="Descargar respaldo completo de la base de datos">⬇ Respaldo de la base</button>' : ''}` : '';
  try { iaMontar(); } catch (e) { }
  if (USR) { $('#ubPwd').onclick = () => cambiarClave(false); $('#ubOut').onclick = () => cerrarSesion(); if ($('#ubBk')) $('#ubBk').onclick = () => descargarRespaldo(); }
  const pend = USR && can('aprob', 'aprobar') ? (() => { const d = defaultPeriodo(); return unidadesSemana(d.anio, d.desde).filter(enScopeUnidad).filter(o => o.st.estado !== 'APROBADO').length; })() : 0;
  const ab = $('aside nav button[data-v="aprob"]'); if (ab) ab.innerHTML = `<i>✅</i>Aprobaciones${pend ? ` <span class="badge">${pend}</span>` : ''}`;
  avisoSolicitudes(); avisoVacaciones();
}
let _idle = Date.now();
['click', 'keydown', 'mousemove'].forEach(ev => document.addEventListener(ev, () => { _idle = Date.now(); }, { passive: true }));
setInterval(() => { if (USR && Date.now() - _idle > 30 * 60e3) cerrarSesion('Sesión cerrada por 30 minutos de inactividad.'); if (USR && !estadoUsuario(USR).ok) cerrarSesion('Su acceso fue bloqueado: ' + estadoUsuario(USR).txt.toLowerCase() + '.'); }, 30e3);

/* ---------- aplicación de permisos en cada vista ---------- */
function wrapGuard(sel, ok) {
  $$(sel).forEach(el => ['onclick', 'onchange', 'onkeydown'].forEach(h => { const f = el[h]; if (!f || f._g) return; const g = async function (e) { if (h === 'onkeydown' && e.key !== 'Enter') return f.call(this, e); if (!(await ok(el))) { e && e.preventDefault && e.preventDefault(); return; } return f.call(this, e); }; g._g = 1; el[h] = g; }));
}
const hideSel = (root, sels) => sels.forEach(s => $$(s, root).forEach(el => el.classList.add('hide')));
function lockBanner(root, area, fecha, unidad) {
  const st = estadoDia(area, fecha, unidad); if (st.estado === 'PENDIENTE') return;
  const cls = st.estado === 'APROBADO' ? 'note' : st.estado === 'OBSERVADO' ? 'errbox' : 'warnbox';
  const h = document.createElement('div'); h.className = cls; h.innerHTML = st.estado === 'APROBADO' ? `🔒 Día <b>APROBADO</b> por ${esc(st.nombre)} (${new Date(st.ts).toLocaleString('es-EC')}). ${esPriv() || reabreDia() ? 'Puede corregirlo: volverá a revisión del supervisor.' : 'Ya no se puede modificar.'}` : st.estado === 'OBSERVADO' ? `⚠ Día <b>OBSERVADO</b> por ${esc(st.nombre)}: ${esc(st.obs)}. Corrija y avise al supervisor.` : `↺ Día <b>REABIERTO</b> por corrección del analista: pendiente de nueva aprobación.`;
  const ref = root.querySelector('.card'); ref ? ref.after(h) : root.prepend(h);
}
function applyPerms(v) {
  const root = $('#v-' + v); if (!root || !USR) return;
  if (v === 'reportes') recortarReportes(root);
  const okC = (m, a = 'crear') => () => { if (!can(m, a)) { toast('Su perfil no tiene permiso para esta acción'); return false; } return true; };
  const dia = (m, area, getF, getU, act) => async () => okC(m, act)() && await puedeModificarDia(area, getF(), getU());
  if (v === 'campo') { if (!can('campo', 'crear')) { hideSel(root, ['#icAdd', '#icCopy', '#icSave', '#icGen', '.icAddP', '[data-pr]', '.pM']); $$('.pP,.pL,.pLo,.pQ', root).forEach(i => i.disabled = true); const c = $('#icAdd')?.closest('.row'); c && c.classList.add('hide'); } if (!can('campo', 'editar')) hideSel(root, ['[data-del]']); lockBanner(root, 'CAMPO', IC.fecha, IC.hac); wrapGuard('#icAdd,#icSave', dia('campo', 'CAMPO', () => IC.fecha, () => IC.hac)); wrapGuard('#v-campo [data-del]', dia('campo', 'CAMPO', () => IC.fecha, () => IC.hac, 'editar')); }
  if (v === 'cosecha') { if (!can('cosecha', 'crear')) { hideSel(root, ['#cxSave', '#cxCerrar', '#cxGen', '#cxAdd', '[data-plx]']); $$('.plS,#cxC,#cxRP,#cxCP,#cxRR,#cxRT,#cxL,#cxCJ', root).forEach(i => i.disabled = true); } if (!can('cosecha', 'editar') || !reabreDia()) hideSel(root, ['#cxReab']); { const pr = CSX.pid && (DB.procesos || []).find(x => x.id === CSX.pid); if (CSX.tab === 'proc' && pr) wrapGuard('#cxCerrar,#cxReab', dia('cosecha', 'COSECHA', () => pr.fecha, () => hacBase(pr.emp1))); } if (!can('cosecha', 'crear')) { hideSel(root, ['#csSave', '#csNewC']); } if (!can('cosecha', 'editar')) hideSel(root, ['[data-g]']); if (CSX.tab === 'manual') lockBanner(root, 'COSECHA', CS.fecha, CS.hac); else { const prb = CSX.pid && (DB.procesos || []).find(x => x.id === CSX.pid); if (prb && $('#cxDet')) lockBanner($('#cxDet'), 'COSECHA', prb.fecha, hacBase(prb.emp1)); } wrapGuard('#csSave', dia('cosecha', 'COSECHA', () => CS.fecha, () => CS.hac)); wrapGuard('#v-cosecha [data-g]', dia('cosecha', 'COSECHA', () => CS.fecha, () => CS.hac, 'editar')); }
  if (v === 'empaque' && EP.tab === 'reg' && typeof procActual === 'function') { const pr = procActual();
    if (pr && EP.corr !== pr.id) { $$('#epE1,#epE2,#epC,#epP,#epJ,#epA', root).forEach(x => x.disabled = true); }
    if (empBloqueado()) { hideSel(root, ['#epSave', '#epGen', '#epLoad', '#epClear', '#eaAdd', '[data-cja]', '[data-cjd]', '[data-na]', '[data-delg]', '[data-edg]', '.epAdd', '.mv', '.naS', '[data-rm]', '[data-xa]']); $$('#epBody input, #epBody select', root).forEach(x => { if (!/^(epF|epQ)$/.test(x.id)) x.disabled = true; }); }
  }
  if (v === 'empaque') { if (!can('empaque', 'crear')) { hideSel(root, ['#epSave', '#epLoad', '#eaAdd']); $$('.epAdd,[data-rm],[data-xa]', root).forEach(x => x.classList.add('hide')); } if (!can('empaque', 'editar')) hideSel(root, ['[data-delg]', '[data-edg]']); if (EP.tab === 'reg') { lockBanner($('#epBody') || root, 'EMPAQUE', EP.fecha, EP.cuad); wrapGuard('#epSave,#eaAdd', dia('empaque', 'EMPAQUE', () => EP.fecha, () => EP.cuad)); wrapGuard('#v-empaque [data-delg]', dia('empaque', 'EMPAQUE', () => EP.fecha, () => EP.cuad, 'editar')); } if (!can('empaque', 'crear')) { hideSel(root, ['.cjQ', '[data-cja]', '#epGen', '.naS', '[data-na]', '.mv', '#epOpen']); $$('#epJ,#epA,#epCP', root).forEach(x => x.disabled = true); $$('[data-rc]', root).forEach(x => { x.onclick = null; x.style.cursor = 'default'; }); } }
  if (v === 'novedades') { if (!can('novedades', 'crear')) { const c = $('#nvAdd')?.closest('.card'); c && c.classList.add('hide'); } if (!can('novedades', 'editar')) hideSel(root, ['[data-del]']); }
  if (v === 'registro') { }
  if (v === 'personal') { if (!can('personal', 'crear')) hideSel(root, ['#pfNew']); if (!can('personal', 'editar')) { const l = $('#pfImp')?.closest('label'); l && l.classList.add('hide'); } }
  if (v === 'descuentos') { if (!puedeOt('crear')) hideSel(root, ['#anAdd', '#rfN']); if (!can('descuentos', 'crear')) ['#prAdd', '#eAdd'].forEach(s => { const c = $(s)?.closest('.card'); c && c.classList.add('hide'); }); if (!can('descuentos', 'editar')) hideSel(root, ['[data-de]']); }
  if (v === 'cargas') { if (!can('cargas', 'crear')) { const c = $('#cfAdd')?.closest('.card'); c && c.classList.add('hide'); const l = $('#cfImp')?.closest('label'); l && l.classList.add('hide'); } if (!can('cargas', 'editar')) { hideSel(root, ['[data-dc]', '#utClr']); $$('.utD,.utR,#utM').forEach(i => i.disabled = true); } }
  if (v === 'nomina') { if (!can('nomina', 'cerrar')) hideSel(root, ['#rsClose', '#rsOpen']); if (!can('nomina', 'calcular')) hideSel(root, ['#rsXls', '#rsPrint', '#nmXls', '#nmIess', '#ctXls', '[data-rol]']); }
  if (v === 'param') { if (!can('param', 'editar')) { $$('#prBody input,#prBody select,#prBody textarea').forEach(i => i.disabled = true); hideSel(root, ['#tAdd', '#flaAdd', '#lcAdd', '#loAdd', '[data-di]', '#pfRes']); } }
  if (v === 'datos') { if (!can('datos', 'importar')) { hideSel(root, ['#dtDel', '#dtReset']); ['#dtImp', '#dtRs'].forEach(s => { const l = $(s)?.closest('label'); l && l.classList.add('hide'); }); } if (!can('datos', 'exportar')) hideSel(root, ['#dtXls', '#dtPiv', '#dtBk']); }
}
