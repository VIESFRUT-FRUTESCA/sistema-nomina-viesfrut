const MATRIZ_PERSONAL = {"id":"GH","rows":[]};
const MATRIZ_AJUSTES = [];
const COD_CARGO = { 'AYUDANTE DE RETRO': '0604314001072', 'AYUDANTE DE MAQUINARIA': '0604314001072', 'ASISTENTE DE COMPRAS': '1709630100259', 'TECNICO DE MANTENIMIENTO': '0403132000027' }; // indicados por RRHH
const COD_CEDULA = {};
/* Aplica la matriz de datos del personal (archivo de RRHH) como fuente oficial del listado de personal */
const MZ_LAB = ['empresa', 'nomina', 'cc', 'cargo', 'subcargo', 'cargoFinca', 'depto', 'contrato', 'horas', 'nombre', 'sueldo', 'genero', 'fIngresoReal', 'fIngreso', 'fSalida', 'd13', 'd14', 'fr', 'tipoPago', 'cuenta', 'estado'];
function aplicarMatriz(force) {
  const M = typeof MATRIZ_PERSONAL !== 'undefined' ? MATRIZ_PERSONAL : null; if (!M || !DB?.personal) return null;
  if (!force && DB.config.matrizAplicada === M.id) return null;
  DB.respaldoPersonal = { ts: new Date().toISOString(), motivo: 'antes de ' + M.id, personal: JSON.parse(JSON.stringify(DB.personal)) };
  const ix = new Map(DB.personal.map(p => [p.cedula, p])); let act = 0, nue = 0;
  // hasta que el sistema entre en marcha: quien está activo en el sistema o tiene labores recientes se mantiene ACTIVO
  const activoAntes = new Set(DB.personal.filter(q => !esPasivo(q)).map(q => q.cedula)), hoy = todayIso(), desde = addDays(hoy, -28);
  const conLab = new Set(DB.labores.filter(l => l.f >= desde && l.ced).map(l => l.ced)); let mant = 0;
  for (const x of M.rows) {
    let p = ix.get(x.cedula);
    if (!p) { p = { cedula: x.cedula, origen: M.id }; DB.personal.push(p); ix.set(x.cedula, p); nue++; } else act++;
    for (const k of MZ_LAB) p[k] = x[k] ?? '';                       // datos laborales y de pago: la matriz manda (cuenta vacía queda vacía)
    for (const [k, v] of Object.entries(x)) if (!MZ_LAB.includes(k) && v !== '' && v != null) p[k] = v; // datos personales: solo si la matriz trae dato
    if (x.estado === 'A' && x.fSalida) { p.fSalida = ''; }                // activo en la matriz con fecha de salida: se retira la fecha
    if (p.estado === 'I' && (activoAntes.has(x.cedula) || conLab.has(x.cedula))) { p.estado = 'A'; p.fSalida = ''; p.obsMatriz = 'Pasivo en la matriz; se mantiene activo (activo en el sistema / con labores)'; mant++; }
    if (p.estado === 'A') { delete p.motivoSalida; }
  }
  for (const p of DB.personal) if (/PICHINCHA|MACHALA|BANCO|PRODUBANCO|GUAYAQUIL|PACIFICO/.test(p.tipoPago || '') && !(p.cuenta && String(p.cuenta) !== '0')) { p.tipoPago = 'COOPERCO'; p.cuenta = ''; }   // banco sin cuenta → COOPERCO
  for (const p of DB.personal) if (!p.tipoPago && p.nomina !== 'CONTRATISTA' && !(typeof esContrP === 'function' && esContrP(p))) { p.tipoPago = 'COOPERCO'; if (p.cuenta === '0' || p.cuenta === 0) p.cuenta = ''; }
  // ajustes puntuales pedidos por RRHH
  if (typeof PERSONAL_ALTAS !== 'undefined') for (const a of PERSONAL_ALTAS) { const q = ix.get(a.nuevo.cedula); if (q) { const { cedula, ...set } = a.nuevo; Object.assign(q, set); } } // altas/actualizaciones puntuales de RRHH prevalecen
  for (const aj of MATRIZ_AJUSTES) { let q = ix.get(aj.cedula); if (!q && aj.nuevo) { q = { ...aj.nuevo, origen: M.id }; DB.personal.push(q); ix.set(aj.cedula, q); nue++; } if (q) Object.assign(q, aj.set); }
  // código sectorial IESS: el mismo de los demás del mismo CARGO
  for (const q of DB.personal) if (q.cargo === 'CHOFER CUSTODIO') { q.cargo = 'CHOFER'; if (q.subcargo === 'CHOFER CUSTODIO') q.subcargo = 'CHOFER'; }
  for (const q of DB.personal) { const c = COD_CARGO[q.cargo]; if (c) q.codSectorial = c; }
  for (const q of DB.personal) if (COD_CEDULA[q.cedula]) q.codSectorial = COD_CEDULA[q.cedula];
  const cod = new Map(); for (const q of DB.personal) if (q.codSectorial && q.cargo) { const m = cod.get(q.cargo) || new Map(), k = q.codSectorial + '|' + (q.actSectorial || ''); m.set(k, (m.get(k) || 0) + 1); cod.set(q.cargo, m); }
  let nCod = 0; for (const q of DB.personal) if (!q.codSectorial && q.cargo && cod.has(q.cargo)) { const [c, a] = [...cod.get(q.cargo)].sort((x, y) => y[1] - x[1])[0][0].split('|'); q.codSectorial = c; if (!q.actSectorial && a) q.actSectorial = a; nCod++; }
  DB.config.matrizAplicada = M.id;
  (DB.config.importaciones = DB.config.importaciones || []).push({ fecha: new Date().toISOString(), archivo: M.id, detalle: `${act} actualizados · ${nue} nuevos · ${mant} mantenidos activos · ${nCod} códigos sectoriales completados` });
  try { audit('Matriz de personal aplicada', `${M.id} · ${act} actualizados · ${nue} nuevos`); } catch (e) { }
  return { act, nue, nCod, mant };
}

/* La última nómina cerrada (p. ej. noviembre) tiene la categorización vigente de cada trabajador: contrato, 13ro, 14to y FR en rol → ficha de Personal */
function sincronizarCategoria(force) {
  const ks = Object.keys(DB.nomHist || {}).filter(k => (DB.nomHist[k].rows || []).length).sort(); if (!ks.length) return 0;
  const k = ks[ks.length - 1], sig = k + '|' + (DB.config.nomHistCargado || '') + '|' + Object.keys(DB.config.nomHistCorr || {}).length;
  if (!force && DB.config.catSync === sig) return 0;
  const last = new Map(); for (const r of histRows(k)) { const prev = last.get(r.ced); if (!prev || (contratoBen(r.contrato) && !contratoBen(prev.contrato))) last.set(r.ced, r); }
  let n = 0;
  for (const [ced, r] of last) { const q = IX.pByCed.get(ced) || DB.personal.find(x => x.cedula === ced); if (!q) continue;
    const set = { contrato: r.contrato, d13: r.d13, d14: r.d14, fr: r.fr }; let ch = false;
    for (const [f, v] of Object.entries(set)) if (v && String(q[f] || '').toUpperCase() !== String(v).toUpperCase()) { q[f] = v; ch = true; }
    if (ch) n++; }
  DB.config.catSync = sig; if (n) try { audit('Categorización desde la última nómina', `${k} · ${n} fichas actualizadas (contrato, 13ro, 14to, FR)`); } catch (e) { }
  return n;
}
/* Altas puntuales de personal pedidas por RRHH: se agregan una sola vez y no sobrescriben fichas existentes */
const PERSONAL_ALTAS = [];
function aplicarAltas() {
  DB.config.altasAplicadas = DB.config.altasAplicadas || {}; let n = 0;
  for (const a of PERSONAL_ALTAS) { if (DB.config.altasAplicadas[a.id]) continue; DB.config.altasAplicadas[a.id] = new Date().toISOString();
    const ex = DB.personal.find(p => String(p.cedula) === a.nuevo.cedula); if (ex) { const { cedula, ...set } = a.nuevo; Object.assign(ex, set); n++; try { audit('Colaborador actualizado', `${ex.cedula} ${ex.nombre} · datos enviados por RRHH (${a.id})`); } catch (e) { } continue; }
    const p = { ...a.nuevo, origen: a.id }; const m = DB.personal.find(q => q.cargo === p.cargo && q.codSectorial); if (m) { p.codSectorial = m.codSectorial; p.actSectorial = m.actSectorial || ''; }
    DB.personal.push(p); n++; try { audit('Colaborador agregado', `${p.cedula} ${p.nombre} · ${p.cargo} · ${p.cc} · ingreso ${p.fIngreso}`); } catch (e) { } }
  if (n) reindex(); return n;
}
