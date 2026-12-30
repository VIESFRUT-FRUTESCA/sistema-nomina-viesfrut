/* =====================================================================
   BENEFICIOS SOCIALES · décimo tercero, décimo cuarto y bonificaciones
   - Décimos: cálculo desde las nóminas mensuales (historial) menos lo
     ya pagado en rol y los anticipos de décimos; generación del pago con
     transferencias por banco, cheques y resumen contable por empresa.
   - Bonificaciones: se generan como movimientos BONIFICACION del periodo,
     por eso aparecen en la columna BONIFICACION de las nóminas.
   ===================================================================== */
function codSectPorCargo(cargo) { // código sectorial del mismo cargo (para quien no tiene ficha o no lo tiene registrado)
  if (!cargo) return ''; const m = new Map(); for (const q of DB.personal) if (q.cargo === cargo && q.codSectorial) m.set(q.codSectorial, (m.get(q.codSectorial) || 0) + 1);
  if (typeof COD_CARGO !== 'undefined' && COD_CARGO[cargo]) return COD_CARGO[cargo]; return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
const proyBen = () => !DB.config.decSoloCerradas; // modo validación: incluye meses abiertos hasta que el sistema entre en marcha
const BS = { tab: 'd13', anio: 0, cia: '', nom: '', q: '', solo: true, sub: 'det' };
const BEN_T = { d13: 'DECIMO TERCERO', d14: 'DECIMO CUARTO' };
function periodoBen(tipo, anio) {
  return tipo === 'd13' ? { a: `${anio - 1}-12`, b: `${anio}-11`, ini: `${anio - 1}-12-01`, fin: `${anio}-11-30`, pago: `${anio}-12-24`, lbl: `diciembre ${anio - 1} a noviembre ${anio}` }
    : { a: `${anio - 1}-03`, b: `${anio}-02`, ini: `${anio - 1}-03-01`, fin: `${anio}-02-${diasMes(anio, 2)}`, pago: `${anio}-03-15`, lbl: `marzo ${anio - 1} a febrero ${anio}` };
}
function mesesPeriodo(a, b) { const out = []; let [y, m] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number); while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } } return out; }
/* Por ley, el representante legal no percibe décimos en la empresa que representa (registro de la empresa, código sectorial o cargo) */
const COD_SIN_DECIMOS = ['1918200000101'];
const estBen = f => f.repL ? 'RL' : (f.salida || (f.p && esPasivo(f.p))) ? 'P' : 'A'; // estado en archivos: A activo · P pasivo · RL representante legal
const esRepLegal = (p, cargo, cia = p?.empresa || 'VIESFRUT') => { // solo en la empresa que representa
  if (esRepLegalCed(p?.cedula, cia)) return true; if (repsDe(cia).completo) return false;
  const cs = [...COD_SIN_DECIMOS, ...(DB.config.codSinDecimos || [])]; return (!!p?.codSectorial && cs.includes(String(p.codSectorial))) || RE_REP.test(norm(cargo || p?.cargo || '')); };
const contratoBen = c => /INDEFINIDO|PARCIAL/.test(norm(c || ''));
/* Estado de cada mes del periodo: CERRADA = nómina entregada/cerrada (cuenta para el beneficio); ABIERTA = aún en curso (solo proyección) */
function estadoMesNom(k) {
  if (DB.nomHist?.[k]) return 'CERRADA';
  const [y, m] = k.split('-').map(Number), cer = (DB.respaldos || []).some(r => ['OPERATIVA', 'ADMINISTRATIVA'].includes(r.tipo) && r.anio === y && String(r.ref) === String(m) && r.estado !== 'ANULADO');
  if (cer) return 'CERRADA';
  return k <= todayIso().slice(0, 7) ? 'ABIERTA' : 'PENDIENTE';
}
function filasMesSistema(k) { // proyección de un mes abierto con lo registrado en el sistema
  const [y, m] = k.split('-').map(Number), c = cortesDe(y).find(x => x.m === m); if (!c) return [];
  const op = calcNominaMensualSis(y, c.sIni, c.sFin, {}).filter(r => r.nomina === 'OPERATIVA').map(r => ({ ced: r.ced, nombre: r.nom, emp: r.cia, nomina: 'OPERATIVA', contrato: r.p?.contrato || '', cc: r.hac, cargo: r.p?.cargo || '', horas: r.horas, genero: r.p?.genero || '', aport: r.aport, iess: N(r.eg['APORTE PERSONAL IESS']), dias: r.dias, v13: r.d13, v14: r.d14, pension: 0 }));
  const ad = calcRolesAdminSis(y, m).map(r => ({ ced: r.ced, nombre: r.nom, emp: r.cia, nomina: 'ADMINISTRATIVA', contrato: r.p?.contrato || r.det?.['TIPO CONTRATO'] || '', cc: r.cc, cargo: r.cargo, horas: r.horas, genero: r.p?.genero || '', aport: r.aport, iess: N(r.eg['APORTE PERSONAL IESS']), dias: r.dias, v13: N(r.ing['DECIMO TERCERO MENSUAL']), v14: N(r.ing['DECIMO CUARTO MENSUAL']), pension: 0 }));
  return [...op, ...ad];
}
function calcDecimo(tipo, anio, opt = {}) {
  const P = periodoBen(tipo, anio), meses = mesesPeriodo(P.a, P.b), est = Object.fromEntries(meses.map(k => [k, estadoMesNom(k)]));
  const conH = meses.filter(k => est[k] === 'CERRADA'), abiertos = meses.filter(k => est[k] === 'ABIERTA'), sinH = meses.filter(k => est[k] !== 'CERRADA');
  const acc = new Map(), sbu = DB.config.sbu, excl = new Set(), reing = new Map(), repL = new Map();
  // fecha de ingreso vigente en el sistema: los meses anteriores (periodo previo a un reingreso) se liquidaron y no cuentan
  const fiRow = new Map(); for (const k of conH) for (const r of (DB.nomHist?.[k] ? histRows(k) : [])) if (r.fIngreso) fiRow.set(r.ced, r.fIngreso);
  const fiDe = ced => IX.pByCed.get(ced)?.fIess || IX.pByCed.get(ced)?.fIngreso || fiRow.get(ced) || ''; // décimos: desde la afiliación al IESS
  const add = (k, r, proy) => {
    if (!contratoBen(r.contrato)) { excl.add(r.ced); return; }
    const fi = fiDe(r.ced); if (fi && k < fi.slice(0, 7)) { const x = reing.get(r.ced) || { ced: r.ced, nom: r.nombre, cia: r.emp, fi, meses: [], aport: 0 }; x.meses.push(k); x.aport += N(r.aport); reing.set(r.ced, x); return; }
    if (tipo === 'd13' && !(N(r.aport) > 0)) return; // base del 13ro = SUBTOTAL APORTABLE (valor aportable al IESS) de cada nómina
    const rl = !!esRepLegal(IX.pByCed.get(r.ced) || { cedula: r.ced, cargo: r.cargo }, r.cargo, r.emp);
    let a = acc.get(r.ced); if (a && !!a.repL !== rl) { if (rl) return; acc.delete(r.ced); a = null; } // en el periodo estuvo en dos empresas: cuentan solo los meses donde no es representante legal
    if (!a) { a = { ced: r.ced, nom: r.nombre, cia: r.emp, nomina: r.nomina, base: 0, dias: 0, pagRol: 0, meses: 0, m: {}, proy: {}, pension: 0 }; acc.set(r.ced, a); }
    const dd = Math.max(0, Math.min(30 - (k >= '2026-12' ? N(a.dm?.[k]) : 0), N(r.dias))), v = tipo === 'd13' ? N(r.aport) : dd; (a.dm = a.dm || {})[k] = N(a.dm[k]) + dd; a.m[k] = r2((a.m[k] || 0) + v); if (proy) a.proy[k] = true;
    if (rl) a.repL = true;
    a.fi = fiDe(r.ced); a.base += N(r.aport); a.dias += dd; a.pagRol += N(tipo === 'd13' ? r.v13 : r.v14); a.meses++; a.pension += N(r.pension);
    a.nom = r.nombre; a.cia = r.emp; a.nomina = r.nomina; a.contrato = r.contrato; a.genero = r.genero || a.genero; a.cc = r.cc; a.cargo = r.cargo; a.horas = N(r.horas) || 1;
  };
  for (const k of conH) { const H = DB.nomHist?.[k] ? histRows(k) : []; H.forEach(r => add(k, r, false)); }
  if (opt.proy) for (const k of abiertos) filasMesSistema(k).forEach(r => add(k, r, true));
  acc.forEach(a => { if (a.repL) repL.set(a.ced, a.nom); });
  const antT = tipo === 'd13' ? 'ANTICIPO DECIMO TERCERO' : 'ANTICIPO DECIMO CUARTO', pagados = DB.pagosBenef?.[`${tipo}-${anio}`]?.filas || {};
  return { P, meses, est, sinH, abiertos, reing: [...reing.values()], repL: [...repL].map(([ced, nom]) => ({ ced, nom })), excl: [...excl].filter(c => !acc.has(c)).length, rows: [...acc.values()].map(a => {
    const p = IX.pByCed.get(a.ced), dev = tipo === 'd13' ? a.base / 12 : sbu * Math.min(360, a.dias * (a.horas || 1)) / 360;
    const ant = sum(DB.movimientos.filter(m => m.ced === a.ced && m.tipo === antT && m.fecha >= P.ini && m.fecha <= P.pago), m => N(m.valor)) + sum((DB.anticiposBen?.[`${tipo}-${anio}`] || []).filter(x => x.ced === a.ced), x => N(x.valor));
    const mens = decTxt(p, tipo) === 'SI';
    const neto = r2(Math.max(0, dev - a.pagRol - ant)), pag = N(pagados[a.ced]);
    const mp = medioPago(p?.tipoPago);
    return { ...a, p, dev: r2(dev), ant: r2(ant), mens, neto, pagado: pag, pend: r2(Math.max(0, neto - pag)), banco: p?.tipoPago || '', cta: p?.cuenta && p.cuenta !== '0' ? p.cuenta : '', ...mp, activo: p && !esPasivo(p) };
  }).filter(r => r.dev > 0.004) };
}
function renderBeneficios() {
  { const sg = sigBen(), cambiados = Object.values(DB.procBen || {}).filter(P => P.estado === 'ABIERTO' && !P.reab && P.sig !== sg);
    if (cambiados.length) { cambiados.forEach(P => abrirProceso(P.tipo, P.anio)); BS.pk = null; BS.val = null; save(); setTimeout(() => toast(`Recalculado con los cambios de las fichas y nóminas: ${cambiados.map(P => BEN_T[P.tipo].toLowerCase() + ' ' + P.anio).join(', ')} (se conservan los ajustes manuales)`, 5000), 300); } }
  if (!BS.anio) { const t = todayIso(); BS.anio = +t.slice(0, 4) + (+t.slice(5, 7) >= 3 && BS.tab === 'd14' ? 1 : 0); }
  const T = [['d13', 'Décimo tercero'], ['d14', 'Décimo cuarto'], ['bonos', 'Bonificaciones adicionales'], ['pagos', 'Periodos y estado']];
  $('#v-beneficios').innerHTML = `<h1 class="vt">Beneficios sociales</h1><p class="vs">Cálculo de décimo tercero y décimo cuarto con los pagos, transferencias y resúmenes para contabilidad; y bonificaciones adicionales que se registran en la columna BONIFICACION de las nóminas.</p>
   <div class="tabs2">${T.map(([k, l]) => `<button data-bt="${k}" class="${BS.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="bsBody"></div>`;
  $$('#v-beneficios [data-bt]').forEach(b => b.onclick = () => { BS.tab = b.dataset.bt; renderBeneficios(); });
  const B = $('#bsBody'); ({ d13: () => bsDecimo(B, 'd13'), d14: () => bsDecimo(B, 'd14'), bonos: () => bsBonos(B), pagos: () => bsPagos(B) })[BS.tab]();
}
function bsFiltros(rows) { return rows.filter(r => (verAdmin() || r.nomina !== 'ADMINISTRATIVA') && (!BS.cia || r.cia === BS.cia) && (!BS.nom || r.nomina === BS.nom) && (!BS.q || norm(r.nom + ' ' + r.ced).includes(norm(BS.q)))); }
function resumenPagoBen(rows, campo) {
  const porEmp = [...groupBy(rows, r => r.cia)].map(([k, ls]) => ({ k, cont: empresaContable(k), n: ls.length, trf: sum(ls.filter(r => r.tipo === 'TRANSFERENCIA'), r => r[campo]), coop: sum(ls.filter(r => r.banco && /COOPERCO/.test(norm(r.banco))), r => r[campo]), chq: sum(ls.filter(r => r.med === 'CHEQUE'), r => r[campo]), tot: sum(ls, r => r[campo]) }));
  const porBanco = [...groupBy(rows.filter(r => r.med !== 'CHEQUE'), r => r.banco || '—')].map(([k, ls]) => ({ k, n: ls.length, v: sum(ls, r => r[campo]) }));
  return { porEmp, porBanco };
}
/* ---------- Proceso de beneficio (abrir / cerrar como una nómina) ---------- */
const procKey = (tipo, anio) => `${tipo}-${anio}`;
function procBen(tipo, anio) { return DB.procBen?.[procKey(tipo, anio)] || null; }
function filasProceso(tipo, anio) {
  const D = calcDecimo(tipo, anio, { proy: proyBen() });
  return D.rows.map(r => { const p = r.p, w = String(p?.nombre || r.nom || '').toUpperCase().trim().split(/\s+/), ape = p?.apellidos ? String(p.apellidos).toUpperCase() : w.slice(0, 2).join(' '), nom = p?.nombres ? String(p.nombres).toUpperCase() : w.slice(2).join(' ');
    const sal = p?.fSalida && p.fSalida <= D.P.pago ? p.fSalida : '', rl = !!r.repL;
    const f0 = { contrato: r.contrato || p?.contrato || '', ced: r.ced, nom: r.nom, ape, nombres: nom, genero: (p?.genero || r.genero || '').slice(0, 1), cia: r.cia, nomina: r.nomina, cc: r.cc || p?.cc || '', cargo: r.cargo || p?.cargo || '', ocup: (typeof COD_CEDULA !== 'undefined' && COD_CEDULA[r.ced]) || p?.codSectorial || codSectPorCargo(r.cargo || p?.cargo), horas: r.horas || N(p?.horas) || 1, discap: !!p?.tipoDiscap, meses: r.meses, base: r2(r.base), dias: Math.min(360, Math.round(r.dias)), dev: r.dev, pagRol: r2(r.pagRol), ant: r.ant, mens: r.mens, neto: r.mens || sal || rl ? 0 : r2(Math.max(0, r.dev - r.pagRol - r.ant)), ret: 0, valor: r.mens || sal || rl ? 0 : r2(Math.max(0, r.dev - r.pagRol - r.ant)), m: r.m, proy: r.proy, pension: r2(r.pension), fi: r.fi || '', med: r.med, banco: r.banco, cta: r.cta, salida: sal, repL: rl, motivoSalida: p?.motivoSalida || '', incluir: true, manual: false };
    const rs = retSugerida(tipo, anio, f0, p); f0.retSug = rs.v; f0.retOrig = rs.o; f0.retJud = p?.retJud === 'SI'; f0.retConf = false;
    if (rs.v > 0) { f0.ret = rs.v; f0.valor = r2(Math.max(0, f0.neto - rs.v)); }
    return f0;
  });
}
/* Retención judicial: sugerida desde la ficha o el histórico; se confirma o cambia en el detalle antes de cerrar */
function retHistorica(tipo, ced, anio) { let best = null; for (const P of Object.values(DB.procBen || {})) { if (P.tipo !== tipo || !(P.anio < anio) || P.estado !== 'CERRADO') continue; const f = (P.filas || []).find(x => x.ced === ced && N(x.ret) > 0); if (f && (!best || P.anio > best.anio)) best = { anio: P.anio, ret: N(f.ret) }; } return best; }
function retSugerida(tipo, anio, f, p) {
  const neto = N(f.neto); if (!(neto > 0)) return { v: 0, o: '' };
  const tiene = p?.retJud === 'SI', tope = v => r2(Math.min(neto, Math.max(0, v)));
  if (tiene && p.retModo === 'FIJO' && N(p.retValor) > 0) return { v: tope(N(p.retValor)), o: 'Ficha: valor fijo por décimo' };
  if (tiene && p.retModo === 'PORC' && N(p.retPorc) > 0) return { v: tope(neto * N(p.retPorc) / 100), o: `Ficha: ${N(p.retPorc)}% del décimo` };
  const h = (tiene || N(f.pension) > 0) ? retHistorica(tipo, f.ced, anio) : null; if (h) return { v: tope(h.ret), o: `Histórica: retenido en el décimo ${h.anio}` };
  if (tiene && N(p.retPension) > 0) return { v: tope(N(p.retPension)), o: 'Ficha: pensión mensual fijada' };
  if (N(f.pension) > 0 && f.meses) return { v: tope(N(f.pension) / f.meses), o: 'Histórica: pensión promedio descontada en roles' };
  if (tiene) return { v: 0, o: 'Ficha: tiene retención judicial (registre el valor)' };
  return { v: 0, o: '' };
}
/* Firma de los datos base: si cambian las nóminas (correcciones, nuevos meses) o el personal, el proceso ABIERTO se recalcula solo */
function sigBen() { return [DB.config.nomHistCargado || '', Object.keys(DB.config.nomHistCorr || {}).sort().join(','), DB.config.matrizAplicada || '', Object.keys(DB.nomHist || {}).length, (DB.respaldos || []).filter(r => ['OPERATIVA', 'ADMINISTRATIVA'].includes(r.tipo) && r.estado !== 'ANULADO').length, DB.config.decSoloCerradas ? 1 : 0, 'rl3:' + empresasGrupo().map(e => e.cod + '=' + repLegalesDe(e.cod).join('+') + (repsDe(e.cod).completo ? '!' : '')).join(','), Object.entries(DB.anticiposBen || {}).map(([k, l]) => k + ':' + l.length + ':' + sum(l, x => N(x.valor))).join(','), firmaPersonalBen()].join('|'); }
/* Firma de las fichas: cualquier cambio en datos que afectan el décimo (salida, ingreso, contrato, mensualiza, pago, retención…) recalcula el proceso abierto */
const BEN_CAMPOS = ['fSalida', 'motivoSalida', 'estado', 'fIess', 'fIngreso', 'fIngresoReal', 'contrato', 'd13', 'd14', 'horas', 'empresa', 'nomina', 'cargo', 'cc', 'genero', 'tipoPago', 'banco', 'cuenta', 'tipoCuenta', 'codSectorial', 'tipoDiscap', 'apellidos', 'nombres', 'nombre', 'retJud', 'retModo', 'retValor', 'retPorc', 'retPension'];
function firmaPersonalBen() { let h = 5381; for (const p of DB.personal || []) { const t = p.cedula + '|' + BEN_CAMPOS.map(k => p[k] ?? '').join('|'); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; } return (DB.personal || []).length + ':' + (h >>> 0).toString(36); }
function abrirProceso(tipo, anio) {
  const k = procKey(tipo, anio), prev = DB.procBen?.[k];
  const filas = filasProceso(tipo, anio), man = new Map((prev?.filas || []).filter(f => f.manual && !f.repL).map(f => [f.ced, f]));
  filas.forEach(f => { const m = man.get(f.ced); if (m && !f.repL && !f.salida) Object.assign(f, { ret: N(m.ret), retConf: !!m.retConf, retMan: !!m.retMan, valor: m.valorManual ? m.valor : r2(Math.max(0, f.neto - N(m.ret))), valorManual: !!m.valorManual, med: m.med, incluir: m.incluir, manual: true }); });
  (DB.procBen = DB.procBen || {})[k] = { tipo, anio, proy: proyBen(), sig: sigBen(), estado: 'ABIERTO', abierto: new Date().toISOString(), usr: USR?.usuario || '', filas, cierres: prev?.cierres || [], ...(prev?.guardado ? { guardado: prev.guardado } : {}) };
  audit('Proceso de beneficio abierto', `${BEN_T[tipo]} ${anio} · ${filas.length} personas`); return DB.procBen[k];
}
const utf16 = s => { const u = new Uint8Array(2 + s.length * 2); u[0] = 0xFF; u[1] = 0xFE; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[2 + 2 * i] = c & 255; u[3 + 2 * i] = c >> 8; } return u; };
const latin1 = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; };
const MED_OP = [['BANCO', 'Transferencia banco'], ['COOP', 'Cooperativa (Cooperco)'], ['CHEQUE', 'Cheque'], ['EFECTIVO', 'Efectivo']];
function bancoArchivo(f) { const b = norm(f.banco); return f.med === 'COOP' || /COOPERCO/.test(b) ? 'COOPERCO' : f.med === 'CHEQUE' ? 'CHEQUE' : f.med === 'EFECTIVO' ? 'EFECTIVO' : /PICHINCHA/.test(b) ? 'PICHINCHA' : /MACHALA/.test(b) ? 'MACHALA' : /GUAYAQUIL/.test(b) ? 'GUAYAQUIL' : b ? b : 'SIN BANCO'; }
async function archivosBeneficio(P, soloZip) {
  const lbl = BEN_T[P.tipo], tit = `${lbl} ${P.anio}`, per = periodoBen(P.tipo, P.anio), zip = new JSZip(), pagar = P.filas.filter(f => f.incluir && f.valor > 0.004);
  const xlB = async sheets => { let b; const d0 = download; download = x => { b = x; }; try { await XL.write('x.xlsx', sheets); } finally { download = d0; } return b; };
  const ref = `${lbl} ${P.anio}`, tcta = f => /CTE|CORRIENTE/.test(norm(f.banco)) ? 'CTE' : 'AHO';
  for (const [cia, F] of groupBy(P.filas.filter(f => f.incluir), f => f.cia)) {
    const dir = zip.folder(cia), Fp = F.filter(f => f.valor > 0.004);
    // 1) Ministerio de Trabajo (SUT) – sistema salarial
    const enc = P.tipo === 'd13' ? 'Cédula (Ejm.:0502366503);Nombres;Apellidos;Genero (Masculino=M ó Femenino=F);Ocupación;Total_ganado (Ejm.:1000.56);Días laborados (360 días equivalen a un año);Tipo de Deposito(Pago Directo=P,Acreditación en Cuenta=A,Retencion Pago Directo=RP,Retencion Acreditación en Cuenta=RA);Solo si el trabajador posee JORNADA PARCIAL PERMANENTE ponga una X;DETERMINE EN HORAS LA JORNADA PARCIAL PERMANENTE SEMANAL ESTIPULADO EN EL CONTRATO;Solo si su trabajador posee algun tipo de discapacidad ponga una X;Ingrese el valor retenido;SOLO SI SU TRABAJADOR MENSUALIZA EL PAGO DE LA DECIMOTERCERA REMUNERACIÓN PONGA UNA X'
      : 'Cédula (Ejm.:0502366503);Nombres;Apellidos;Genero (Masculino=M ó Femenino=F);Ocupación(codigo iess);Días laborados (360 días equivalen a un año);Tipo de Pago(Pago Directo=P,Acreditación en Cuenta=A,Retencion Pago Directo=RP,Retencion Acreditación en Cuenta=RA);Solo si el trabajador posee JORNADA PARCIAL PERMANENTE ponga una X;DETERMINE EN HORAS LA JORNADA PARCIAL PERMANENTE SEMANAL ESTIPULADO EN EL CONTRATO;Solo si su trabajador posee algun tipo de discapacidad ponga una X;Fecha de Jubilación;valor Retencion;SOLO SI SU TRABAJADOR MENSUALIZA EL PAGO DE LA DECIMOCUARTA REMUNERACIÓN PONGA UNA X';
    const tdep = f => { const tr = f.med === 'BANCO' || f.med === 'COOP'; return N(f.ret) > 0 ? (tr ? 'RA' : 'RP') : (tr ? 'A' : 'P'); };
    const lin = F.map(f => P.tipo === 'd13' ? [f.ced, f.nombres, f.ape, f.genero, f.ocup, f.base.toFixed(2), f.dias, tdep(f), f.horas < 1 ? 'X' : '', f.horas < 1 ? Math.round(40 * f.horas) : '', f.discap ? 'X' : '', N(f.ret) > 0 ? N(f.ret).toFixed(2) : '', f.mens ? 'X' : ''].join(';')
      : [f.ced, f.nombres, f.ape, f.genero, f.ocup, f.dias, tdep(f), f.horas < 1 ? 'X' : '', f.horas < 1 ? Math.round(40 * f.horas) : '', f.discap ? 'X' : '', '', N(f.ret) > 0 ? N(f.ret).toFixed(2) : '', f.mens ? 'X' : ''].join(';'));
    dir.file(`MINISTERIO SUT ${lbl} ${P.anio} ${cia}.csv`, latin1([enc, ...lin].join('\r\n')));
    // 2) Archivo de la empresa (planilla de pago)
    const MS = mesesPeriodo(per.a, per.b);
    dir.file(`PLANILLA ${lbl} ${P.anio} ${cia}.xlsx`, await xlB([{ name: 'PLANILLA', rows: [['EMPRESA', 'NOMINA', 'TIPO CONTRATO', 'CENTRO DE COSTO', 'CARGO', 'FECHA INGRESO SISTEMA', 'FECHA SALIDA', 'ESTADO', 'CEDULA', 'APELLIDOS', 'NOMBRES', 'GENERO', ...MS.map(k => MES_C[+k.slice(5) - 1].toUpperCase() + ' ' + k.slice(0, 4)), 'MESES', 'DIAS', P.tipo === 'd13' ? 'TOTAL GANADO (APORTABLE)' : 'SBU', 'VALOR DEVENGADO', 'MENSUALIZA', 'PAGADO EN ROL', 'ANTICIPOS', 'RETENCION JUDICIAL', 'VALOR A PAGAR', 'FORMA DE PAGO', 'BANCO', 'CUENTA', 'FIRMA'],
      ...F.map(f => [cia, f.nomina, f.contrato, f.cc, f.cargo, f.fi ? fmtDate(f.fi) : '', f.salida ? fmtDate(f.salida) : '', estBen(f), f.ced, f.ape, f.nombres, f.genero, ...MS.map(k => N(f.m?.[k]) || ''), f.meses, f.dias, P.tipo === 'd13' ? f.base : DB.config.sbu, r2(f.dev), f.mens ? 'SI' : 'NO', f.pagRol, f.ant, N(f.ret), r2(f.valor), f.med, f.banco, f.cta, '']),
      ['TOTAL', '', '', '', '', '', '', '', '', '', F.length + ' personas', '', ...MS.map(k => r2(sum(F, f => N(f.m?.[k])))), '', '', P.tipo === 'd13' ? r2(sum(F, f => f.base)) : '', r2(sum(F, f => f.dev)), '', r2(sum(F, f => f.pagRol)), r2(sum(F, f => f.ant)), r2(sum(F, f => N(f.ret))), r2(sum(F, f => f.valor))]], widths: [12, 14, 18, 24, 12, 24, 24, 7, 7, 7, 14, 12, 10, 12, 10, 12, 12, 16, 14, 22] }]));
    // 3) Bancos / Cooperco / cheques
    for (const [bk, L] of groupBy(Fp, bancoArchivo)) {
      if (bk === 'PICHINCHA') dir.file(`BANCO PICHINCHA ${lbl} ${P.anio} ${cia}.txt`, utf16(L.map(f => ['PA', f.ced, 'USD', Math.round(f.valor * 100), 'CTA', tcta(f), f.cta, ref.replace('DECIMO TERCERO', 'DECIMO TERCER SUELDO').replace('DECIMO CUARTO', 'DECIMO CUARTO SUELDO'), 'C', f.ced, String(f.nom).toUpperCase()].join('\t')).join('\r\n') + '\r\n'));
      if (bk === 'COOPERCO') dir.file(`COOPERCO ${lbl} ${P.anio} ${cia}.xlsx`, await xlB([{ name: 'COOPERCO', rows: [['HACIENDA', 'CEDULA', 'NOMBRE', 'RUC', 'STATUS', 'VALOR', 'DESCRIPCION'], ...L.map(f => [f.cc || f.nomina, f.ced, norm(f.nom), 'NO', f.nomina === 'ADMINISTRATIVA' ? 'AFILIADO' : 'AFILIADO', r2(f.valor), `${cia} ${ref}`]), ['', '', 'TOTAL', '', '', r2(sum(L, f => f.valor)), '']], widths: [18, 12, 38, 6, 14, 10, 40] }]));
      if (bk === 'CHEQUE') dir.file(`CHEQUES ${lbl} ${P.anio} ${cia}.xlsx`, await xlB([{ name: 'CHEQUES', rows: [['N°', 'CEDULA', 'BENEFICIARIO', 'VALOR', 'N° CHEQUE', 'FECHA', 'FIRMA RECIBIDO'], ...L.map((f, i) => [i + 1, f.ced, norm(f.nom), r2(f.valor), '', '', '']), ['', '', 'TOTAL', r2(sum(L, f => f.valor))]], widths: [5, 12, 38, 10, 12, 12, 24] }]));
      if (!['PICHINCHA', 'COOPERCO', 'CHEQUE'].includes(bk)) dir.file(`BANCO ${bk} ${lbl} ${P.anio} ${cia}.xlsx`, await xlB([{ name: bk.slice(0, 28), rows: [['TIPO ID', 'IDENTIFICACION', 'BENEFICIARIO', 'TIPO CUENTA', 'CUENTA', 'VALOR', 'REFERENCIA'], ...L.map(f => ['C', f.ced, norm(f.nom), tcta(f) === 'CTE' ? 'CORRIENTE' : 'AHORROS', f.cta, r2(f.valor), `${ref} ${cia}`]), ['', '', 'TOTAL', '', '', r2(sum(L, f => f.valor))]], widths: [8, 14, 38, 12, 14, 10, 34] }]));
    }
  }
  // 4) Resumen general y contable
  const rows = pagar, porEmp = [...groupBy(P.filas.filter(f => f.incluir), f => f.cia)].map(([c, L]) => { const Lp = L.filter(f => f.valor > 0.004), by = b => r2(sum(Lp.filter(f => bancoArchivo(f) === b), f => f.valor));
    return [c, empresaContable(c), L.length, L.filter(f => f.mens).length, Lp.length, r2(sum(L, f => f.dev)), r2(sum(L, f => f.pagRol)), r2(sum(L, f => f.ant)), r2(sum(L, f => N(f.ret))), by('PICHINCHA'), by('MACHALA'), by('COOPERCO'), by('CHEQUE'), r2(sum(Lp.filter(f => !['PICHINCHA', 'MACHALA', 'COOPERCO', 'CHEQUE'].includes(bancoArchivo(f))), f => f.valor)), r2(sum(Lp, f => f.valor))]; });
  const T = i => r2(sum(porEmp, r => r[i]));
  const conRetF = P.filas.filter(f => f.incluir && N(f.ret) > 0);
  const cont = [...groupBy([...rows, ...conRetF.filter(f => !(f.valor > 0.004))], f => empresaContable(f.cia))].flatMap(([emp, L]) => { const t = r2(sum(L, f => f.valor)), tr = r2(sum(L, f => N(f.ret))), det = [...groupBy(L, f => f.cia)].map(([c, l2]) => c + ': ' + fmt(sum(l2, f => f.valor + N(f.ret)))).join(' · ');
    return [[emp, `PROVISION ${lbl} POR PAGAR`, r2(t + tr), 0, det], ...[...groupBy(L.filter(f => f.valor > 0.004), bancoArchivo)].map(([b, l2]) => [emp, b === 'CHEQUE' ? 'BANCOS (CHEQUES GIRADOS)' : b === 'COOPERCO' ? 'BANCOS (TRANSFERENCIA A COOPERCO)' : 'BANCOS (TRANSFERENCIA ' + b + ')', 0, r2(sum(l2, f => f.valor)), l2.length + ' personas']), ...(tr > 0 ? [[emp, 'RETENCIONES JUDICIALES POR PAGAR (PENSIONES ALIMENTICIAS)', 0, tr, L.filter(f => N(f.ret) > 0).length + ' personas']] : []), ['', '', '', '', '']]; });
  const juicio = f => IX.pByCed.get(f.ced)?.retJuicio || '', benef = f => IX.pByCed.get(f.ced)?.retBenef || '';
  zip.file(`RESUMEN GENERAL ${lbl} ${P.anio}.xlsx`, await xlB([
    { name: 'RESUMEN', rows: [['EMPRESA', 'CONTABILIZA EN', 'PERSONAS', 'MENSUALIZAN', 'A PAGAR', 'DEVENGADO', 'PAGADO EN ROL', 'ANTICIPOS', 'RETENCION JUDICIAL', 'PICHINCHA', 'MACHALA', 'COOPERCO', 'CHEQUES', 'OTROS', 'TOTAL A PAGAR'], ...porEmp, ['TOTAL GENERAL', '', T(2), T(3), T(4), T(5), T(6), T(7), T(8), T(9), T(10), T(11), T(12), T(13), T(14)]], widths: [16, 14, 10, 12, 10, 12, 12, 11, 14, 12, 12, 12, 11, 10, 14] },
    { name: 'CONTABILIDAD', rows: [['EMPRESA', 'CUENTA', 'DEBE', 'HABER', 'DETALLE'], ...cont], widths: [16, 44, 12, 12, 50] },
    { name: 'DETALLE', rows: [['EMPRESA', 'NOMINA', 'ESTADO', 'CEDULA', 'NOMBRE', 'MESES', 'DIAS', 'BASE', 'DEVENGADO', 'MENSUALIZA', 'PAGADO ROL', 'ANTICIPOS', 'RETENCION JUDICIAL', 'A PAGAR', 'FORMA DE PAGO', 'ARCHIVO', 'CUENTA'], ...P.filas.filter(f => f.incluir).map(f => [f.cia, f.nomina, estBen(f), f.ced, f.nom, f.meses, f.dias, f.base, r2(f.dev), f.mens ? 'SI' : 'NO', f.pagRol, f.ant, r2(N(f.ret)), r2(f.valor), f.med, bancoArchivo(f), f.cta]),
      ['TOTAL', '', '', '', P.filas.filter(f => f.incluir).length + ' personas', '', '', r2(sum(P.filas.filter(f => f.incluir), f => N(f.base))), r2(sum(P.filas.filter(f => f.incluir), f => N(f.dev))), '', r2(sum(P.filas.filter(f => f.incluir), f => N(f.pagRol))), r2(sum(P.filas.filter(f => f.incluir), f => N(f.ant))), r2(sum(P.filas.filter(f => f.incluir), f => N(f.ret))), r2(sum(pagar, f => f.valor)), '', '', '']], widths: [14, 14, 12, 12, 36] },
    { name: 'RETENCIONES JUDICIALES', rows: [['EMPRESA', 'NOMINA', 'CEDULA', 'NOMBRE', 'N° JUICIO', 'BENEFICIARIO', 'ORIGEN', 'DECIMO NETO', 'RETENCION JUDICIAL', 'VALOR A PAGAR', 'CONFIRMADA'], ...conRetF.map(f => [f.cia, f.nomina, f.ced, f.nom, juicio(f), benef(f), f.retOrig || '', r2(N(f.neto)), r2(N(f.ret)), r2(f.valor), f.retConf ? 'SI' : 'NO']), ['TOTAL', '', '', conRetF.length + ' personas', '', '', '', r2(sum(conRetF, f => N(f.neto))), r2(sum(conRetF, f => N(f.ret))), r2(sum(conRetF, f => f.valor)), '']], widths: [14, 14, 12, 36, 14, 30, 30, 12, 14, 12, 11] }]));
  if (soloZip) return zip;
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return download(blob, `ARCHIVOS ${lbl} ${P.anio}${P.estado === 'CERRADO' ? '' : ' (BORRADOR)'}.zip`);
}
/* ===== Validación de datos y cálculos del beneficio (sin cerrar) ===== */
function validarDecimo(tipo, anio, filas) {
  const P = periodoBen(tipo, anio), meses = mesesPeriodo(P.a, P.b), est = Object.fromEntries(meses.map(k => [k, estadoMesNom(k)])), pct = DB.config.iess || 0.0945, pctD = DB.config.iessDirectivo || 0.176, sbu = DB.config.sbu;
  const obs = [], det = [], O = (sev, tipoO, mes, r, txt, valor = '') => obs.push({ sev, tipo: tipoO, mes, ced: r?.ced || '', nom: r?.nombre || r?.nom || '', cia: r?.emp || r?.cia || '', nomina: r?.nomina || '', txt, valor });
  const presencia = new Map(), resMes = [], sinIess = [], noPers = new Set();
  const DR = calcDecimo(tipo, anio, { proy: false }), reingK = new Set(DR.reing.flatMap(x => x.meses.map(m => x.ced + '|' + m))), repK = new Set(DR.repL.map(x => x.ced));
  for (const x of DR.repL) O('AVISO', 'Representante legal / presidente', '', { ced: x.ced, nom: x.nom }, 'Por ley no percibe décimos: aparece con su cálculo de referencia y valor a pagar 0; no se transfiere.');
  for (const x of DR.reing) O('AVISO', 'Reingreso: meses anteriores excluidos', x.meses.join(', '), { ced: x.ced, nom: x.nom, cia: x.cia }, `Fecha de ingreso en el sistema ${fmtDate(x.fi)}; los meses ${x.meses.join(', ')} (subtotal aportable ${fmt(x.aport)}) pertenecen al periodo anterior, liquidado, y no entran al cálculo.`, r2(x.aport));
  for (const k of meses) {
    if (est[k] !== 'CERRADA') { O('AVISO', 'Mes no cerrado', k, null, `La nómina de ${k} está ${est[k].toLowerCase()}; ${proyBen() ? 'se incluye con lo registrado en el sistema (modo validación)' : 'no entra al cálculo'}.`); resMes.push({ k, est: est[k], n: 0, ap: 0, apI: 0, iess: 0, v13: 0 }); continue; }
    const H = histRows(k), vistos = new Map(); let ap = 0, apI = 0, ie = 0, v13 = 0, n = 0;
    for (const r of H) {
      if (!contratoBen(r.contrato)) { if (N(r.iess) > 0) O('REVISAR', 'Aporta al IESS con contrato excluido', k, r, `Contrato ${r.contrato || 'sin tipo'} con aporte IESS ${fmt(N(r.iess))}: no entra en los décimos; verifique el tipo de contrato.`, N(r.aport)); continue; }
      if (repK.has(r.ced) || esRepLegal(IX.pByCed.get(r.ced) || { cedula: r.ced, cargo: r.cargo }, r.cargo, r.emp)) continue;
      if (reingK.has(r.ced + '|' + k)) continue; // periodo anterior al reingreso: liquidado, no cuenta
      const aport = N(r.aport), iess = N(r.iess), dias = N(r.dias), horas = N(r.horas) || 1, p = IX.pByCed.get(r.ced);
      ap += aport; ie += iess; v13 += N(r.v13); if (aport > 0) { apI += aport; n++; }
      if (vistos.has(r.ced)) O('ERROR', 'Cédula repetida en el mes', k, r, 'La persona aparece más de una vez en la nómina del mes; se suman ambos registros.', aport); vistos.set(r.ced, 1);
      if (!cedulaValida(r.ced)) O('ERROR', 'Cédula no válida', k, r, 'La cédula no pasa el dígito verificador.');
      const esp = r2(aport * pct), espD = r2(aport * pctD), difI = r2(iess - esp);
      if (aport > 0 && iess === 0) sinIess.push([k, r, aport]);
      else if (iess > 0 && Math.abs(difI) > 0.05 && Math.abs(r2(iess - espD)) > 0.05) O('REVISAR', 'Aporte IESS ≠ 9,45%', k, r, `Aporte ${fmt(iess)} vs esperado ${fmt(esp)} sobre aportable ${fmt(aport)}.`, difI);
      const minimo = r2(sbu * Math.min(30, dias) / 30 * horas);
      if (iess > 0 && dias > 0 && aport + 0.5 < minimo) O('REVISAR', 'Aportable menor al SBU proporcional', k, r, `Aportable ${fmt(aport)} < SBU proporcional ${fmt(minimo)} (${dias} días, jornada ${horas}).`, r2(aport - minimo));
      const mens = String(r.d13 || '').toUpperCase() === 'SI';
      if (tipo === 'd13' && iess > 0 && mens && Math.abs(N(r.v13) - aport / 12) > 0.05) O('REVISAR', '13ro mensualizado ≠ 1/12', k, r, `Pagado en rol ${fmt(N(r.v13))} vs 1/12 del subtotal aportable ${fmt(aport / 12)}.`, r2(N(r.v13) - aport / 12));
      if (tipo === 'd13' && iess > 0 && !mens && N(r.v13) > 0.01) O('REVISAR', '13ro pagado en rol sin mensualizar', k, r, `Registra 13ro en rol ${fmt(N(r.v13))} pero la nómina no lo marca como mensualizado; se descuenta del pago.`, N(r.v13));
      if (p && tipo === 'd13' && (decTxt(p, 'd13') === 'SI') !== mens && k === meses.filter(x => est[x] === 'CERRADA').slice(-1)[0]) O('REVISAR', 'Mensualización distinta en Personal', k, r, `Personal dice ${decTxt(p, 'd13') || 'NO'}; la última nómina dice ${mens ? 'SI' : 'NO'}.`);
      if (!p && iess > 0 && !noPers.has(r.ced) && noPers.add(r.ced)) O('REVISAR', 'No está en Personal', k, r, 'La cédula de la nómina no existe en el registro de Personal (sin datos de pago ni ocupación).');
      if (aport > 0) { const s = presencia.get(r.ced) || []; s.push(k); presencia.set(r.ced, s); }
      det.push([k, est[k], r.emp, r.nomina + ' · ' + String(r.contrato || '').replace('CONTRATO ', ''), r.ced, r.nombre, r.cargo, horas, dias, N(r.sueldo), aport, iess, null, null, mens ? 'SI' : 'NO', N(r.v13), aport > 0 ? 'SI' : 'NO']);
    }
    resMes.push({ k, est: est[k], n, ap: r2(ap), apI: r2(apI), iess: r2(ie), v13: r2(v13) });
  }
  const cerr = meses.filter(k => est[k] === 'CERRADA');
  for (const [k, r, v] of sinIess) O('REVISAR', 'Subtotal aportable sin aporte IESS', k, r, 'Tiene SUBTOTAL APORTABLE pero la nómina no registra aporte personal IESS; el valor sí suma a la base del décimo. Verifique el aporte.', v);
  for (const [ced, L] of presencia) { const i0 = cerr.indexOf(L[0]), i1 = cerr.indexOf(L[L.length - 1]), falt = cerr.slice(i0, i1 + 1).filter(k => !L.includes(k)); if (falt.length) { const f = filas.find(x => x.ced === ced); O('REVISAR', 'Mes intermedio sin subtotal aportable', falt.join(', '), { ced, nom: f?.nom, cia: f?.cia, nomina: f?.nomina }, `Tiene subtotal aportable antes y después pero no en ${falt.join(', ')} (¿vacaciones, permiso, salida y reingreso?).`); } }
  for (const f of filas) {
    if (!f.ocup) O('ERROR', 'Sin código de ocupación IESS', '', f, 'Necesario para el archivo del Ministerio (SUT).');
    if (!/^[MF]$/.test(f.genero)) O('ERROR', 'Sin género', '', f, 'Necesario para el archivo del Ministerio (SUT).');
    if (f.valor > 0.004 && f.med === 'BANCO' && !f.cta) O('ERROR', 'Transferencia sin cuenta', '', f, `Forma de pago ${f.banco || 'BANCO'} sin número de cuenta.`, f.valor);
    if (f.pension > 0 && !N(f.ret)) O('REVISAR', 'Pensión alimenticia sin retención', '', f, `Descontó pensión alimenticia ${fmt(f.pension)} en el periodo; registre la retención judicial si aplica.`, f.pension);
    if (f.p && esPasivo(f.p)) O('AVISO', 'Persona pasiva / salida', '', f, 'Está pasiva en Personal: verifique si el décimo ya se pagó en la liquidación.', f.valor);
    if (f.dias > 360) O('REVISAR', 'Más de 360 días', '', f, `Suma ${f.dias} días en el periodo.`);
    if (f.mens && f.valor > 0.004) O('REVISAR', 'Mensualiza y tiene valor a pagar', '', f, 'Lo mensualiza pero quedó un valor a pagar.', f.valor);
  }
  const ord = { ERROR: 0, REVISAR: 1, AVISO: 2 }; obs.sort((a, b) => ord[a.sev] - ord[b.sev] || a.tipo.localeCompare(b.tipo) || String(a.mes).localeCompare(String(b.mes)));
  return { P, meses, est, obs, det, resMes };
}
async function libroValidacion(tipo, anio, filas) {
  const V = validarDecimo(tipo, anio, filas), lbl = BEN_T[tipo], ms = V.meses, nm = ms.length, L = XL.colName;
  // Hoja CALCULO con fórmulas: columnas A..F datos, G.. meses, luego total, décimo, etc.
  const c0 = 9, cT = c0 + nm, cD = cT + 1, cM = cD + 1, cR = cM + 1, cA = cR + 1, cJ = cA + 1, cF = cJ + 1, cS = cF + 1, cX = cS + 1;
  const head = ['EMPRESA', 'NOMINA · CONTRATO', 'CEDULA', 'NOMBRES', 'CARGO', 'FECHA INGRESO SISTEMA', 'FECHA SALIDA', 'ESTADO', 'ESTADO MESES', ...ms.map(k => MES_C[+k.slice(5) - 1].toUpperCase() + ' ' + k.slice(0, 4) + (V.est[k] === 'CERRADA' ? '' : ' (ABIERTA)')), 'TOTAL GANADO (SUBTOTAL APORTABLE)', lbl + ' (1/12)', 'MENSUALIZA', 'PAGADO EN ROL', 'ANTICIPOS', 'RETENCION JUDICIAL', 'A PAGAR (FORMULA)', 'A PAGAR (SISTEMA)', 'DIFERENCIA'];
  const F = filas.slice().sort((a, b) => String(a.cia).localeCompare(String(b.cia)) || a.nom.localeCompare(b.nom));
  const rows = F.map((f, i) => { const R = i + 2;
    return [f.cia, f.nomina + ' · ' + String(f.contrato || '').replace('CONTRATO ', ''), f.ced, f.nom, f.cargo, f.fi ? fmtDate(f.fi) : '', f.salida ? fmtDate(f.salida) : '', estBen(f), Object.keys(f.m || {}).length + ' meses', ...ms.map(k => N(f.m?.[k]) || ''),
      { f: `SUM(${L(c0)}${R}:${L(cT - 1)}${R})` }, tipo === 'd13' ? { f: `ROUND(${L(cT)}${R}/12,2)` } : r2(f.dev), f.repL ? 'NO PERCIBE' : f.mens ? 'SI' : 'NO', N(f.pagRol), N(f.ant), N(f.ret),
      { f: `IF(OR(${L(cM)}${R}="SI",${L(cM)}${R}="NO PERCIBE",${L(6)}${R}<>""),0,MAX(0,ROUND(${L(cD)}${R}-${L(cR)}${R}-${L(cA)}${R}-${L(cJ)}${R},2)))` }, r2(f.valor), { f: `ROUND(${L(cS)}${R}-${L(cF)}${R},2)` }]; });
  const n = rows.length + 1, tot = ['TOTAL', '', '', F.length + ' personas', '', '', '', '', '', ...ms.map((_, j) => ({ f: `SUM(${L(c0 + j)}2:${L(c0 + j)}${n})` })), ...[cT, cD].map(c => ({ f: `SUM(${L(c)}2:${L(c)}${n})` })), '', ...[cR, cA, cJ, cF, cS, cX].map(c => ({ f: `SUM(${L(c)}2:${L(c)}${n})` }))];
  // Hoja DETALLE MENSUAL con fórmulas de control
  const dH = ['MES', 'ESTADO', 'EMPRESA', 'NOMINA', 'CEDULA', 'NOMBRES', 'CARGO', 'JORNADA', 'DIAS', 'SUELDO', 'SUBTOTAL APORTABLE', 'APORTE IESS', 'IESS ESPERADO 9,45%', 'DIFERENCIA IESS', '13RO MENSUALIZA', '13RO EN ROL', 'CUENTA PARA 13RO', '1/12 SUBTOTAL APORTABLE', 'DIF 13RO MENSUAL'];
  const dR = V.det.map((d, i) => { const R = i + 2; return [...d.slice(0, 12), { f: `ROUND(K${R}*${DB.config.iess || 0.0945},2)` }, { f: `ROUND(L${R}-M${R},2)` }, d[14], d[15], d[16], { f: `IF(Q${R}="SI",ROUND(K${R}/12,2),0)` }, { f: `IF(O${R}="SI",ROUND(P${R}-R${R},2),0)` }]; });
  const rH = ['MES', 'ESTADO NOMINA', 'AFILIADOS CON APORTE', 'APORTABLE TOTAL NOMINA', 'SUBTOTAL APORTABLE (BASE 13RO)', 'APORTE PERSONAL IESS', '13RO PAGADO EN ROL', 'BASE EN MATRIZ CALCULO', 'DIFERENCIA'];
  const rR = V.resMes.map((m, i) => { const R = i + 2, col = L(c0 + i); return [m.k, m.est, m.n, m.ap, m.apI, m.iess, m.v13, { f: `SUM(CALCULO!${col}2:${col}${n})` }, { f: `ROUND(E${R}-H${R},2)` }]; });
  const cnt = [...groupBy(V.obs, o => o.sev + '|' + o.tipo)].map(([k, l]) => [...k.split('|'), l.length, r2(sum(l, o => N(o.valor)))]);
  await XL.write(`VALIDACION ${lbl} ${anio}.xlsx`, [
    { name: 'INSTRUCCIONES', rows: [['VALIDACION ' + lbl + ' ' + anio], ['Periodo: ' + V.P.lbl + ' · generado ' + fmtDate(todayIso()) + ' · borrador, el proceso NO está cerrado'], [''], ['CALCULO: matriz por persona y mes del SUBTOTAL APORTABLE con fórmulas (total ganado = suma de meses; décimo = total/12; a pagar = décimo − pagado en rol − anticipos − retención; con FECHA SALIDA se transfiere 0 porque se paga en la liquidación). DIFERENCIA debe ser 0.'], ['DETALLE MENSUAL: cada registro de nómina cerrada con control del 9,45% IESS y del 1/12 mensualizado.'], ['CUADRE POR MES: base del décimo por mes contra la nómina entregada. DIFERENCIA debe ser 0.'], ['OBSERVACIONES: ERROR = impide archivos correctos; REVISAR = validar con RRHH; AVISO = informativo. Use la columna SOLVENTADO.'], [''], ['TIPO', 'OBSERVACION', 'CASOS', 'VALOR'], ...cnt], headerRow: 1, widths: [14, 46, 10, 12] },
    { name: 'CALCULO', rows: [head, ...rows, tot], widths: [13, 14, 12, 34, 22, 12, 12, 8, 10, ...ms.map(() => 10), 13, 12, 10, 11, 10, 11, 13, 13, 11] },
    { name: 'DETALLE MENSUAL', rows: [dH, ...dR], widths: [9, 10, 13, 14, 12, 34, 22, 8, 6, 10, 11, 11, 12, 11, 10, 10, 10, 11, 11] },
    { name: 'CUADRE POR MES', rows: [rH, ...rR], widths: [10, 12, 12, 16, 18, 14, 14, 16, 12] },
    { name: 'OBSERVACIONES', rows: [['TIPO', 'OBSERVACION', 'MES', 'EMPRESA', 'NOMINA', 'CEDULA', 'NOMBRES', 'DETALLE', 'VALOR', 'SOLVENTADO', 'COMENTARIO RRHH'], ...V.obs.map(o => [o.sev, o.tipo, o.mes, o.cia, o.nomina, o.ced, o.nom, o.txt, o.valor === '' ? '' : N(o.valor), '', ''])], widths: [9, 30, 10, 13, 14, 12, 32, 70, 10, 11, 30] }]);
  return V;
}
const MES_C = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
function descPanel(tipo) {
  const K = BS.pk, lbl = BEN_T[tipo], dsc = f => /^MINISTERIO/.test(f) ? 'Archivo Ministerio de Trabajo (SUT) · .csv' : /^PLANILLA/.test(f) ? 'Planilla de cálculo y firmas · Excel' : /PICHINCHA/.test(f) ? 'Transferencia Banco Pichincha · .txt' : /^COOPERCO/.test(f) ? 'Pago Cooperco · Excel' : /^CHEQUES/.test(f) ? 'Listado de cheques · Excel' : /^RESUMEN/.test(f) ? 'Resumen general y contable · Excel' : 'Transferencia otros bancos · Excel';
  const L = K.files.map((x, i) => { const s = x.split('/'); return `<tr><td>${esc(s.length > 1 ? s[0] : 'GENERAL')}</td><td>${esc(dsc(s[s.length - 1]))}</td><td class="small muted">${esc(s[s.length - 1])}</td><td><button class="btn sm" data-dfi="${i}">⬇ Descargar</button></td></tr>`; }).join('');
  return `<div class="card"><h3>Plantillas de ${lbl.toLowerCase()} ${BS.anio} <span class="pill wa">BORRADOR · sin cierre</span></h3><p class="small muted">Solo personal con contrato INDEFINIDO o TIEMPO PARCIAL (${K.n} personas · a pagar ${money(K.tot)}). Generadas ${esc(K.ts)}. Descargue cada archivo o todo junto.</p>
   <div class="row" style="gap:8px;margin-bottom:8px"><button class="btn pri" id="dfAll">⬇ Descargar todo (zip)</button><button class="btn" id="dfVal">⬇ Libro de validación (Excel)</button><button class="btn" id="dfX">Cerrar panel</button></div>
   <div class="tw" style="max-height:340px"><table class="t"><thead><tr><th>Empresa</th><th>Archivo</th><th>Nombre</th><th></th></tr></thead><tbody>${L}</tbody></table></div></div>`;
}
function valPanel(V) {
  const c = s => V.obs.filter(o => o.sev === s).length, g = [...groupBy(V.obs, o => o.sev + '|' + o.tipo)].map(([k, l]) => { const [s, t] = k.split('|'); return `<tr><td><span class="pill ${s === 'ERROR' ? 'dan' : s === 'REVISAR' ? 'wa' : ''}">${s}</span></td><td>${esc(t)}</td><td class="n">${l.length}</td></tr>`; }).join('');
  const dm = V.resMes.filter(m => m.est === 'CERRADA');
  return `<div class="card"><h3>Validación de datos y cálculos</h3><p class="small muted">Se descargó el libro «VALIDACION» con fórmulas (cálculo por persona, detalle mensual con control del 9,45%, cuadre por mes y observaciones para marcar como solventadas). Nada se cerró.</p>
   <div class="kpis"><div class="kpi"><div class="l">Errores</div><div class="v">${c('ERROR')}</div><div class="d">impiden archivos correctos</div></div><div class="kpi"><div class="l">Por revisar</div><div class="v">${c('REVISAR')}</div></div><div class="kpi"><div class="l">Avisos</div><div class="v">${c('AVISO')}</div></div><div class="kpi"><div class="l">Meses cerrados</div><div class="v">${dm.length}/${V.meses.length}</div><div class="d">base ${money(sum(dm, m => m.apI))}</div></div></div>
   <div class="tw" style="max-height:260px"><table class="t"><thead><tr><th>Tipo</th><th>Observación</th><th class="n">Casos</th></tr></thead><tbody>${g || '<tr><td colspan="3">Sin observaciones</td></tr>'}</tbody></table></div></div>`;
}
function bsDecimo(B, tipo) {
  { const P0 = procBen(tipo, BS.anio); if (P0 && P0.estado === 'ABIERTO' && !P0.reab && P0.sig !== sigBen()) { abrirProceso(tipo, BS.anio); BS.pk = null; BS.val = null; save(); setTimeout(() => toast('Proceso recalculado con los cambios de las fichas y nóminas (salidas, ingresos, contratos…); se conservan los ajustes manuales', 5000), 300); } }
  const lbl = BEN_T[tipo], P = procBen(tipo, BS.anio), D = calcDecimo(tipo, BS.anio, { proy: P ? P.proy : proyBen() }), abierto = P?.estado === 'ABIERTO', cerrado = P?.estado === 'CERRADO';
  const base = P ? P.filas : filasProceso(tipo, BS.anio);
  const rows = base.filter(f => (verAdmin() || f.nomina !== 'ADMINISTRATIVA') && (!BS.cia || f.cia === BS.cia) && (!BS.nom || f.nomina === BS.nom) && (!BS.solo || !f.mens) && (!BS.q || norm(f.nom + ' ' + f.ced).includes(norm(BS.q))))
    .sort((a, b) => String(a.cia).localeCompare(String(b.cia)) || a.nom.localeCompare(b.nom));
  const inc = rows.filter(f => f.incluir), pagar = inc.filter(f => f.valor > 0.004), S = (L, k) => sum(L, f => N(f[k]));
  const porEmp = [...groupBy(inc, f => f.cia)].map(([k, L]) => { const Lp = L.filter(f => f.valor > 0.004), by = b => sum(Lp.filter(f => bancoArchivo(f) === b), f => f.valor);
    return { k, cont: empresaContable(k), n: L.length, mens: L.filter(f => f.mens).length, dev: S(L, 'dev'), ret: S(L, 'ret'), pic: by('PICHINCHA'), mac: by('MACHALA'), coop: by('COOPERCO'), chq: by('CHEQUE'), otros: sum(Lp.filter(f => !['PICHINCHA', 'MACHALA', 'COOPERCO', 'CHEQUE'].includes(bancoArchivo(f))), f => f.valor), tot: S(Lp, 'valor') }; });
  const est = cerrado ? `<span class="pill ok">CERRADO</span> ${esc(fmtDate(P.cerrado?.slice(0, 10)))} · ${esc(P.cod || '')}` : abierto ? `<span class="pill wa">ABIERTO</span> desde ${esc(fmtDate(P.abierto.slice(0, 10)))}` : '<span class="pill">SIN ABRIR</span> vista previa';
  const chip = k => { const e = D.est[k], [y, m] = k.split('-'); return `<div class="bmes ${e === 'CERRADA' ? 'ok' : e === 'ABIERTA' ? 'wa' : ''}" title="${e === 'CERRADA' ? 'Nómina cerrada: cuenta para el cálculo' : e === 'ABIERTA' ? 'Nómina abierta: solo proyección' : 'Mes futuro'}"><b>${MES_C[+m - 1]} ${y.slice(2)}</b><span>${e === 'CERRADA' ? '✓ cerrada' : e === 'ABIERTA' ? '● abierta' : 'pendiente'}</span></div>`; };
  const nAbiertos = D.meses.filter(k => D.est[k] !== 'CERRADA').length, bloqCierre = DB.config.bloqCierreBen === true;
  const sinCta = pagar.filter(f => f.med === 'BANCO' && !f.cta), sinOc = inc.filter(f => !f.ocup), conPen = inc.filter(f => (N(f.retSug) > 0 || N(f.ret) > 0 || f.retJud || f.pension > 0) && !f.retConf);
  B.innerHTML = `<div class="card noprint"><div class="row"><label class="f">Año de pago<select id="bsA">${opts(uniq([...DB.calendario.map(c => c.anio), BS.anio, BS.anio + 1]).sort(), BS.anio)}</select></label><label class="f">Empresa<select id="bsC">${opts(uniq([...EMPRESAS_ADM, ...base.map(r => r.cia)]).filter(Boolean), BS.cia, 'TODAS')}</select></label><label class="f">Nómina<select id="bsN">${opts(verAdmin() ? ['OPERATIVA', 'ADMINISTRATIVA'] : ['OPERATIVA'], BS.nom, 'TODAS')}</select></label><label class="f w2">Buscar<input type="search" id="bsQ" value="${esc(BS.q)}" placeholder="Nombre o cédula"></label><label class="small"><input type="checkbox" id="bsS" ${BS.solo ? 'checked' : ''}> Ocultar a quienes lo mensualizan</label></div>
   <div class="bmeses" style="margin-top:10px">${D.meses.map(chip).join('')}</div>
   <p class="small muted" style="margin-top:6px"><b>${lbl} ${BS.anio}</b> · periodo ${D.P.lbl} · pago hasta ${fmtDate(D.P.pago)}. ${tipo === 'd13' ? 'Base = columna <b>SUBTOTAL APORTABLE</b> de cada nómina (valor aportable al IESS); total ganado = suma de los 12 meses; décimo = total ganado ÷ 12.' : `SBU ${money(DB.config.sbu)} × días × jornada ÷ 360.`} Aplica solo a contratos <b>INDEFINIDO</b> y <b>TIEMPO PARCIAL</b>${D.excl ? ` (${D.excl} personas con otro contrato excluidas)` : ''}. ${D.repL.length ? `Representante legal / presidente (${D.repL.map(x => esc(nomP(x.nom))).join(', ')}): por ley no perciben décimos; aparecen como referencia con valor a pagar 0 (igual que los pasivos). ` : ''}Cada trabajador cuenta desde su <b>fecha de ingreso en el sistema</b> (los días previos se pagan como eventuales o retroactivos y no entran)${D.reing.length ? ` (${D.reing.length} reingreso(s): sus meses anteriores se liquidaron y no cuentan)` : ''}. ${proyBen() ? `<b>Modo validación:</b> se incluyen las nóminas cerradas y también los meses abiertos con lo registrado en el sistema${nAbiertos ? ` (${nAbiertos} mes(es) abiertos, en cursiva)` : ''}.` : `<b>Solo nóminas cerradas</b>${nAbiertos ? `; ${nAbiertos} mes(es) abiertos no entran` : ' (las 12 están cerradas)'}.`}${verAdmin() ? ` <label style="margin-left:6px"><input type="checkbox" id="bsSC" ${DB.config.decSoloCerradas ? 'checked' : ''}> Sistema en marcha: procesar solo nóminas cerradas</label>` : ''}</p>
   ${!D.meses.some(k => D.est[k] === 'CERRADA') && !Object.keys(DB.nomHist || {}).length ? `<div class="note">Su base todavía no tiene las nóminas entregadas (Dic 2025 – Nov 2026). Para validar el décimo con los valores aportables reales, cargue la base: <button class="btn pri sm" id="bsDbx">Cargar base 2026 (Dropbox)</button></div>` : ''}
   <div class="row" style="margin-top:8px;align-items:center;gap:8px"><span>Proceso: ${est}</span>
    <button class="btn" id="bpPlant" title="Descarga Ministerio, planillas, bancos, Cooperco, cheques y resumen sin cerrar nada">⬇ Descargar plantillas (borrador)</button><button class="btn" id="bpVal">✔ Validar datos y cálculos</button>
    ${!P ? `<button class="btn pri" id="bpOpen">Abrir proceso de ${lbl.toLowerCase()} ${BS.anio}</button>` : ''}
    ${abierto ? `<button class="btn" id="bpRec">Recalcular</button>${bloqCierre ? `<span class="pill wa" title="Modo validación: el cierre está suspendido hasta nueva orden">Cierre suspendido · modo validación</span>` : '<button class="btn pri" id="bpClose">🔒 Cerrar ' + lbl.toLowerCase() + ' y archivar respaldos</button>'}` : ''}
    ${verAdmin() && !cerrado ? `<label class="small"><input type="checkbox" id="bpBloq" ${bloqCierre ? 'checked' : ''}> Suspender cierres (validación)</label>` : ''}
    ${cerrado ? `<button class="btn pri" id="bpFiles">Descargar archivos</button><button class="btn" id="bpPrint">Imprimir comprobantes</button>${reabreAdm() ? '<button class="btn dan" id="bpReopen">Reabrir</button>' : ''}` : ''}</div>${abierto && P.guardado ? `<div class="warnbox" style="margin-top:8px"><b>Reabierto</b> por ${esc(nombreUsr(P.guardado.u))} el ${new Date(P.guardado.ts).toLocaleString('es-EC')}: ${esc(P.guardado.motivo)}. ${P.reab ? 'Se muestran los valores del cierre' : 'Los valores fueron recalculados; se conservan los del cierre'} ${esc(P.guardado.cod || '')} (${money(P.guardado.total)}). <button class="btn sm" id="bpRest">Restaurar los valores guardados</button></div>` : ''}</div>
  ${P ? `<div class="tabs2" style="margin-top:4px"><button data-bsub="det" class="${BS.sub !== 'ant' ? 'on' : ''}">Detalle del ${lbl.toLowerCase()}</button><button data-bsub="ant" class="${BS.sub === 'ant' ? 'on' : ''}">Anticipos de ${lbl.toLowerCase()} (${(DB.anticiposBen?.[procKey(tipo, BS.anio)] || []).length})</button><button data-bsub="ret" class="${BS.sub === 'ret' ? 'on' : ''}">⚖ Retenciones judiciales (${retLista(P).length})</button></div>` : ''}
  ${P && BS.sub === 'ant' ? antPanel(tipo, P, abierto) : P && BS.sub === 'ret' ? retPanel(tipo, P, abierto) : `
  ${BS.pk && BS.pk.k === tipo + BS.anio ? descPanel(tipo) : ''}
  ${BS.val && BS.val.k === tipo + BS.anio ? valPanel(BS.val.V) : ''}
  ${sinCta.length || sinOc.length || conPen.length ? `<div class="note">Revise antes de cerrar: ${sinCta.length ? `<b>${sinCta.length}</b> con transferencia sin cuenta; ` : ''}${sinOc.length ? `<b>${sinOc.length}</b> sin código de ocupación IESS (archivo del Ministerio); ` : ''}${conPen.length ? `<b>${conPen.length}</b> con retención judicial / pensión alimenticia por confirmar (⚖)${abierto ? ' <button class="btn sm" id="bpRetAll">✔ Confirmar todas las retenciones</button>' : ''}; ` : ''}corríjalo en Personal o en la tabla.</div>` : ''}
  <div class="kpis"><div class="kpi"><div class="l">Total ganado</div><div class="v">${money(S(inc, 'base'))}</div><div class="d">${inc.length} personas · ${inc.filter(f => f.mens).length} mensualizan</div></div><div class="kpi"><div class="l">${lbl.toLowerCase()} devengado</div><div class="v">${money(S(inc, 'dev'))}</div><div class="d">pagado en rol ${money(S(inc, 'pagRol'))} · anticipos ${money(S(inc, 'ant'))}</div></div>
   <div class="kpi"><div class="l">Retención judicial</div><div class="v">${money(S(inc, 'ret'))}</div><div class="d">${inc.filter(f => N(f.ret) > 0).length} personas</div></div><div class="kpi hi"><div class="l">Total a pagar</div><div class="v">${money(S(pagar, 'valor'))}</div><div class="d">${pagar.length} personas</div></div></div>
  <div class="card"><h3>Resumen general y por empresa</h3>${tableHTML([{ h: 'Empresa', k: 'k' }, { h: 'Contabiliza en', k: 'cont' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Mensualizan', k: 'mens', n: 1, d: 0 }, { h: 'Devengado', k: 'dev', n: 1 }, { h: 'Retención', k: 'ret', n: 1 }, { h: 'Pichincha', k: 'pic', n: 1 }, { h: 'Machala', k: 'mac', n: 1 }, { h: 'Cooperco', k: 'coop', n: 1 }, { h: 'Cheques', k: 'chq', n: 1 }, { h: 'Otros', k: 'otros', n: 1 }, { h: 'Total a pagar', k: 'tot', n: 1 }], porEmp,
    { foot: ['TOTAL GENERAL', '', fmt0(sum(porEmp, x => x.n)), fmt0(sum(porEmp, x => x.mens)), fmt(sum(porEmp, x => x.dev)), fmt(sum(porEmp, x => x.ret)), fmt(sum(porEmp, x => x.pic)), fmt(sum(porEmp, x => x.mac)), fmt(sum(porEmp, x => x.coop)), fmt(sum(porEmp, x => x.chq)), fmt(sum(porEmp, x => x.otros)), fmt(sum(porEmp, x => x.tot))] })}</div>
  <div class="card"><h3>Detalle por colaborador</h3><p class="small muted">${tipo === 'd13' ? 'SUBTOTAL APORTABLE de cada mes' : 'Días trabajados de cada mes'}; <i>en cursiva</i> los meses abiertos (proyección). ${abierto ? 'Puede desmarcar «Pagar», registrar retención judicial, cambiar el valor o la forma de pago; se conserva al recalcular.' : ''}</p>
   ${tableHTML([{ h: 'Pagar', html: f => abierto ? `<input type="checkbox" data-pi="${esc(f.ced)}" ${f.incluir ? 'checked' : ''}>` : (f.incluir ? '✓' : '<span class="muted">—</span>') }, { h: 'Empresa', k: 'cia' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', html: f => esc(nomP(f.nom)) + (f.pension > 0 ? ' <span title="Pensión alimenticia en el periodo">⚖</span>' : '') + (f.repL ? ' <span class="pill" title="Representante legal de esta empresa: por ley no percibe décimos en ella (Parámetros › Configuración › Empresas del grupo); valor a pagar 0">rep. legal' + (repCargo(f.ced, f.cia) ? ' · ' + esc(repCargo(f.ced, f.cia).toLowerCase()) : ' (por cargo)') + '</span>' : '') }, { h: 'F. ingreso', f: f => f.fi ? fmtDate(f.fi) : '' }, { h: 'F. salida', html: f => f.salida ? `<span title="${esc(f.motivoSalida || 'Salida')} · se paga en la liquidación (transferencia 0)">${fmtDate(f.salida)}</span>` : '' },
     ...D.meses.map(k => ({ h: MES_C[+k.slice(5) - 1], html: f => { const v = f.m?.[k]; return v ? (f.proy?.[k] ? `<i class="muted">${fmt(v, tipo === 'd13' ? 2 : 0)}</i>` : fmt(v, tipo === 'd13' ? 2 : 0)) : ''; }, n: 1 })),
     tipo === 'd13' ? { h: 'Total ganado', k: 'base', n: 1 } : { h: 'Días', k: 'dias', n: 1, d: 0 }, { h: 'Décimo', k: 'dev', n: 1 }, { h: 'Mensualiza', f: f => f.mens ? 'SI' : '' }, { h: 'Pagado rol', k: 'pagRol', n: 1 }, { h: 'Anticipos', k: 'ant', n: 1 },
     { h: 'Retención judicial', html: f => (abierto ? `<input type="number" step="0.01" data-pr="${esc(f.ced)}" value="${N(f.ret) || ''}" style="width:74px;text-align:right">` : (N(f.ret) ? fmt(f.ret) : '')) + (f.retOrig ? `<div class="small muted" style="white-space:normal;max-width:150px">${esc(f.retOrig)}${N(f.retSug) && N(f.retSug) !== N(f.ret) ? ' · sugerido ' + fmt(f.retSug) : ''}</div>` : ''), n: 1 },
     { h: 'Ret. confirmada', html: f => (N(f.retSug) > 0 || N(f.ret) > 0 || f.retJud || f.pension > 0) ? (abierto ? `<label class="small"><input type="checkbox" data-prc="${esc(f.ced)}" ${f.retConf ? 'checked' : ''}> ${f.retConf ? 'Sí' : 'Confirmar'}</label>` : (f.retConf ? '✓' : '')) : '' },
     { h: 'A pagar', html: f => abierto ? `<input type="number" step="0.01" data-pv="${esc(f.ced)}" value="${r2(f.valor)}" style="width:82px;text-align:right">` : `<b>${fmt(f.valor)}</b>`, n: 1 }, { h: 'Forma de pago', html: f => abierto ? `<select data-pm="${esc(f.ced)}">${MED_OP.map(([v, l]) => `<option value="${v}" ${f.med === v ? 'selected' : ''}>${l}</option>`).join('')}</select>` : esc(bancoArchivo(f)) }, { h: 'Cuenta', k: 'cta' }], rows,
     { h: 540, foot: ['', 'TOTAL', '', rows.length + ' personas', '', '', ...D.meses.map(k => fmt(sum(inc, f => N(f.m?.[k])), tipo === 'd13' ? 2 : 0)), tipo === 'd13' ? fmt(S(inc, 'base')) : fmt0(S(inc, 'dias')), fmt(S(inc, 'dev')), '', fmt(S(inc, 'pagRol')), fmt(S(inc, 'ant')), fmt(S(inc, 'ret')), '', fmt(S(pagar, 'valor')), '', ''] })}</div>`}`;
  $('#bsA').onchange = e => { BS.anio = +e.target.value; renderBeneficios(); }; $('#bsC').onchange = e => { BS.cia = e.target.value; renderBeneficios(); }; $('#bsN').onchange = e => { BS.nom = e.target.value; renderBeneficios(); }; $('#bsQ').onchange = e => { BS.q = e.target.value; renderBeneficios(); }; $('#bsS').onchange = e => { BS.solo = e.target.checked; renderBeneficios(); };
  if ($('#bsSC')) $('#bsSC').onchange = async e => { DB.config.decSoloCerradas = e.target.checked; audit('Beneficios: ' + (e.target.checked ? 'solo nóminas cerradas' : 'modo validación (incluye abiertas)')); await saveNow(); renderBeneficios(); };
  if ($('#bsDbx')) $('#bsDbx').onclick = () => cargarBaseDropbox();
  const fx = c => P.filas.find(f => f.ced === c);
  if ($('#bpOpen')) $('#bpOpen').onclick = async () => { if (nAbiertos && !proyBen() && !await confirmar(`Hay ${nAbiertos} mes(es) del periodo sin nómina cerrada (no se incluirán). ¿Abrir el proceso?`)) return; abrirProceso(tipo, BS.anio); await saveNow(); toast('Proceso abierto'); renderBeneficios(); };
  if ($('#bpRest')) $('#bpRest').onclick = async () => { if (!await confirmar(`¿Restaurar los valores del cierre ${P.guardado.cod || ''} (${money(P.guardado.total)})? Se quitan los cambios hechos después de reabrir.`)) return; P.filas = clon(P.guardado.filas); P.reab = true; audit('Beneficio: valores restaurados', `${lbl} ${BS.anio} · ${P.guardado.cod || ''}`); await saveNow(); toast('Valores restaurados'); renderBeneficios(); };
  if ($('#bpRec')) $('#bpRec').onclick = async () => { if (P.reab && !await confirmar('Se reemplazarán los valores del cierre por los calculados hoy con las fichas y nóminas. Los del cierre quedan guardados y se pueden restaurar. ¿Continuar?')) return; abrirProceso(tipo, BS.anio); await saveNow(); toast('Recalculado'); renderBeneficios(); };
  const borrador = () => ({ tipo, anio: BS.anio, estado: P?.estado === 'CERRADO' ? 'CERRADO' : 'BORRADOR', filas: base });
  $('#bpPlant').onclick = async () => { toast('Preparando plantillas…'); const P0 = borrador(), z = await archivosBeneficio(P0, true), Lp = P0.filas.filter(f => f.incluir && f.valor > 0.004);
    BS.pk = { k: tipo + BS.anio, P: P0, zip: z, files: Object.keys(z.files).filter(n => !z.files[n].dir).sort((a, b) => (a.includes('/') - b.includes('/')) || a.localeCompare(b)), n: P0.filas.filter(f => f.incluir).length, tot: sum(Lp, f => f.valor), ts: new Date().toLocaleString('es-EC') };
    audit('Plantillas de beneficio generadas', `${lbl} ${BS.anio} (sin cierre)`); renderBeneficios(); };
  $$('[data-dfi]', B).forEach(b => b.onclick = async () => { const n = BS.pk.files[+b.dataset.dfi], bl = await BS.pk.zip.file(n).async('blob'); download(bl, n.split('/').pop()); });
  if ($('#dfAll')) $('#dfAll').onclick = async () => download(await BS.pk.zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `ARCHIVOS ${lbl} ${BS.anio} (BORRADOR).zip`);
  if ($('#dfVal')) $('#dfVal').onclick = async () => { const V = await libroValidacion(tipo, BS.anio, base); BS.val = { k: tipo + BS.anio, V }; renderBeneficios(); };
  if ($('#dfX')) $('#dfX').onclick = () => { BS.pk = null; renderBeneficios(); };
  $('#bpVal').onclick = async () => { toast('Validando…'); const V = await libroValidacion(tipo, BS.anio, base); BS.val = { k: tipo + BS.anio, V }; renderBeneficios(); };
  if ($('#bpBloq')) $('#bpBloq').onchange = async e => { DB.config.bloqCierreBen = e.target.checked; audit('Cierre de beneficios ' + (e.target.checked ? 'suspendido' : 'habilitado'), `${lbl} ${BS.anio}`); await saveNow(); renderBeneficios(); };
  if ($('#bpFiles')) $('#bpFiles').onclick = () => archivosBeneficio(procBen(tipo, BS.anio));
  if ($('#bpPrint')) $('#bpPrint').onclick = () => imprimirRoles(P.filas.filter(f => f.incluir && f.valor > 0.004).map(f => comprobanteBen(f, lbl + ' ' + BS.anio, D.P.lbl, f.valor)), lbl + ' ' + BS.anio);
  $$('[data-pi]', B).forEach(c => c.onchange = () => { const f = fx(c.dataset.pi); f.incluir = c.checked; f.manual = true; save(); renderBeneficios(); });
  $$('[data-bsub]', B).forEach(b => b.onclick = () => { BS.sub = b.dataset.bsub; renderBeneficios(); });
  $$('[data-prc]', B).forEach(c => c.onchange = () => { const f = fx(c.dataset.prc); f.retConf = c.checked; f.manual = true; audit(c.checked ? 'Retención judicial confirmada' : 'Retención judicial sin confirmar', `${lbl} ${BS.anio} · ${f.ced} ${f.nom} · ${money(N(f.ret))}`); save(); renderBeneficios(); });
  if ($('#bpRetAll')) $('#bpRetAll').onclick = async () => { const L = P.filas.filter(f => f.incluir && (N(f.retSug) > 0 || N(f.ret) > 0 || f.retJud || f.pension > 0) && !f.retConf); if (!L.length) return; if (!await confirmar(`¿Confirmar la retención judicial de ${L.length} colaborador(es) con los valores que muestra el detalle (${money(sum(L, f => N(f.ret)))})?`)) return; L.forEach(f => { f.retConf = true; f.manual = true; }); audit('Retenciones judiciales confirmadas', `${lbl} ${BS.anio} · ${L.length}`); await saveNow(); renderBeneficios(); };
  if (P && BS.sub === 'ant') antEventos(B, tipo, P, abierto);
  if (P && BS.sub === 'ret') retEventos(B, tipo, P, abierto);
  $$('[data-pr]', B).forEach(c => c.onchange = () => { const f = fx(c.dataset.pr); f.retConf = true; f.ret = r2(Math.max(0, N(c.value))); f.valor = r2(Math.max(0, f.neto - f.ret)); f.valorManual = false; f.manual = true; save(); renderBeneficios(); });
  $$('[data-pv]', B).forEach(c => c.onchange = () => { const f = fx(c.dataset.pv); f.valor = r2(Math.max(0, N(c.value))); f.valorManual = true; f.manual = true; save(); renderBeneficios(); });
  $$('[data-pm]', B).forEach(c => c.onchange = () => { const f = fx(c.dataset.pm); f.med = c.value; f.manual = true; save(); renderBeneficios(); });
  if ($('#bpClose')) $('#bpClose').onclick = async () => {
    const Lp = P.filas.filter(f => f.incluir && f.valor > 0.004), tot = r2(sum(Lp, f => f.valor));
    const sinConf = P.filas.filter(f => f.incluir && (N(f.retSug) > 0 || N(f.ret) > 0 || f.retJud || f.pension > 0) && !f.retConf);
    if (sinConf.length) { BS.sub = 'det'; renderBeneficios(); return avisar(`Antes de cerrar confirme o cambie la retención judicial de ${sinConf.length} colaborador(es):\n\n` + sinConf.slice(0, 12).map(f => `• ${nomP(f.nom)} · ${money(N(f.ret))}${f.retOrig ? ' (' + f.retOrig + ')' : ''}`).join('\n') + (sinConf.length > 12 ? `\n… y ${sinConf.length - 12} más` : '') + '\n\nUse la columna «Ret. confirmada» o el botón «Confirmar todas las retenciones».'); }
    if (!await confirmar(`Cerrar ${lbl} ${BS.anio}: ${Lp.length} personas · ${money(tot)}${sum(P.filas, f => N(f.ret)) ? ' · retención judicial ' + money(sum(P.filas, f => N(f.ret))) : ''}. Queda como pagado, se guarda el respaldo y se descargan los archivos (Ministerio, planillas, bancos, Cooperco, cheques y contable).`)) return;
    const R = crearRespaldo(lbl, BS.anio, tipo, `${lbl} ${BS.anio}`, Lp.map(f => ({ ced: f.ced, nom: f.nom, cia: f.cia, nomina: f.nomina, ing: f.valor, eg: N(f.ret), liq: f.valor, banco: f.banco, cta: f.cta, det: { DEVENGADO: r2(f.dev), 'PAGADO EN ROL': f.pagRol, ANTICIPOS: f.ant, 'RETENCION JUDICIAL': N(f.ret), BASE: f.base, DIAS: f.dias } })));
    P.estado = 'CERRADO'; delete P.reab; delete P.guardado; P.cerrado = new Date().toISOString(); P.cod = R.cod; P.total = tot; P.cierres.push({ cod: R.cod, ts: P.cerrado, usr: USR?.usuario || '', total: tot });
    (DB.pagosBenef = DB.pagosBenef || {})[procKey(tipo, BS.anio)] = { cod: R.cod, fecha: todayIso(), total: tot, filas: Object.fromEntries(Lp.map(f => [f.ced, f.valor])) };
    try { const z = await archivosBeneficio(P, true); let vb = null; { const d0 = download; download = x => { vb = x; }; try { await libroValidacion(tipo, BS.anio, P.filas); } catch (e) { console.warn(e); } finally { download = d0; } }
      if (vb) z.file(`VALIDACION ${lbl} ${BS.anio}.xlsx`, vb);
      const ants = DB.anticiposBen?.[procKey(tipo, BS.anio)] || []; if (ants.length) z.file(`ANTICIPOS ${lbl} ${BS.anio}.csv`, '\ufeffFECHA;CEDULA;NOMBRE;EMPRESA;VALOR;OBSERVACION;USUARIO\n' + ants.map(a => [a.fecha, a.ced, a.nom, a.cia, String(r2(a.valor)).replace('.', ','), (a.obs || '').replace(/;/g, ','), a.usr].join(';')).join('\n'));
      const b64 = await z.generateAsync({ type: 'base64', compression: 'DEFLATE' });
      ((DB.archivoBen = DB.archivoBen || {})[procKey(tipo, BS.anio)] = DB.archivoBen[procKey(tipo, BS.anio)] || []).push({ cod: R.cod, ts: P.cerrado, usr: USR?.usuario || '', nombre: `RESPALDO ${lbl} ${BS.anio} ${R.cod}.zip`, b64 });
    } catch (e) { console.warn('archivo', e); }
    cbAuto(tipo.toUpperCase(), BS.anio); audit('Proceso de beneficio cerrado', `${lbl} ${BS.anio} · ${R.cod} · ${money(tot)}`); await saveNow(); toast('Proceso cerrado y respaldos archivados: ' + R.cod); await archivosBeneficio(P); renderBeneficios(); };
  if ($('#bpReopen')) $('#bpReopen').onclick = async () => { if (!reabreAdm()) return; const mo = await pedir(`Reabrir ${lbl} ${BS.anio}. Los valores del cierre ${P.cod} se conservan y se siguen mostrando hasta volver a cerrar.\n\nMotivo (obligatorio):`); if (!mo || !mo.trim()) return;
    const ts = new Date().toISOString(), u = USR?.usuario || '', R = (DB.respaldos || []).find(r => r.cod === P.cod); if (R) { R.estado = 'ANULADO'; R.anulado = { u, ts, motivo: mo.trim() }; }
    P.guardado = { cod: P.cod, total: N(P.total), u, ts, motivo: mo.trim(), filas: clon(P.filas) }; P.reab = true; P.estado = 'ABIERTO'; delete DB.pagosBenef?.[procKey(tipo, BS.anio)]; audit('Proceso de beneficio reabierto', `${lbl} ${BS.anio} · ${P.cod} · ${mo.trim()}`); await saveNow(); renderBeneficios(); };
}
function comprobanteBen(r, titulo, periodo, valor) {
  return `<div class="rol"><div class="rh"><b>${esc(r.cia === 'VIESFRUT' ? DB.config.empresa : r.cia)}</b> · ${esc(titulo.toUpperCase())}</div><div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)} · Periodo: ${esc(periodo)}</div>
   <div class="cols"><table><tr><th colspan="2">DETALLE</th></tr>${r.dev != null ? `<tr><td>Valor devengado</td><td class="n">${fmt(r.dev)}</td></tr><tr><td>(-) Pagado mensual en rol</td><td class="n">${fmt(r.pagRol)}</td></tr><tr><td>(-) Anticipos</td><td class="n">${fmt(r.ant)}</td></tr>` : ''}<tr class="tt"><td>Valor a recibir</td><td class="n">${fmt(valor)}</td></tr></table></div>
   <div class="small">Forma de pago: ${esc(r.banco || 'CHEQUE')}${r.cta ? ' · Cta. ' + esc(r.cta) : ''}</div><div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
function xlPagoBen(titulo, rows, concepto) {
  const trf = rows.filter(r => r.med !== 'CHEQUE'), chq = rows.filter(r => r.med === 'CHEQUE');
  const cont = [...groupBy(rows, r => empresaContable(r.cia))].flatMap(([emp, ls]) => { const t = r2(sum(ls, r => r.valor)), det = [...groupBy(ls, r => r.cia)].map(([c, l2]) => c + ': ' + fmt(sum(l2, r => r.valor))).join(' · ');
    const tr = r2(sum(ls, r => N(r.ret))); return [[emp, `${concepto.toUpperCase()} POR PAGAR (PROVISION)`, r2(t + tr), 0, det], [emp, 'BANCOS / CAJA (TRANSFERENCIAS Y CHEQUES)', 0, t, ''], ...(tr > 0 ? [[emp, 'RETENCIONES JUDICIALES POR PAGAR (PENSIONES ALIMENTICIAS)', 0, tr, '']] : []), ['', '', '', '', '']]; });
  XL.write(`PAGO ${titulo.toUpperCase()}.xlsx`, [
    { name: 'RESUMEN', rows: [['EMPRESA', 'CONTABILIZA EN', 'PERSONAS', 'TRANSFERENCIAS', 'CHEQUES', 'TOTAL'], ...[...groupBy(rows, r => r.cia)].map(([k, ls]) => [k, empresaContable(k), ls.length, r2(sum(ls.filter(r => r.med !== 'CHEQUE'), r => r.valor)), r2(sum(ls.filter(r => r.med === 'CHEQUE'), r => r.valor)), r2(sum(ls, r => r.valor))]), ['TOTAL', '', rows.length, r2(sum(trf, r => r.valor)), r2(sum(chq, r => r.valor)), r2(sum(rows, r => r.valor))]], widths: [18, 16, 10, 14, 12, 12] },
    { name: 'TRANSFERENCIAS', rows: [['EMPRESA', 'BANCO', 'TIPO CUENTA', 'CUENTA', 'CEDULA', 'NOMBRES', 'VALOR', 'CONCEPTO'], ...trf.sort((a, b) => (a.banco || '').localeCompare(b.banco || '') || a.nom.localeCompare(b.nom)).map(r => [r.cia, r.banco, /CTE|CORRIENTE/.test(norm(r.banco)) ? 'CORRIENTE' : 'AHORROS', r.cta, r.ced, r.nom, r2(r.valor), titulo.toUpperCase()])], widths: [14, 16, 12, 14, 12, 36, 10, 26] },
    { name: 'CHEQUES', rows: [['N°', 'EMPRESA', 'CEDULA', 'BENEFICIARIO', 'VALOR', 'N° CHEQUE', 'FIRMA RECIBIDO'], ...chq.map((r, i) => [i + 1, r.cia, r.ced, r.nom, r2(r.valor), '', ''])], widths: [5, 14, 12, 36, 10, 12, 20] },
    { name: 'CONTABILIDAD', rows: [['EMPRESA', 'CUENTA', 'DEBE', 'HABER', 'DETALLE'], ...cont], widths: [16, 46, 12, 12, 50] },
    { name: 'DETALLE', rows: [['EMPRESA', 'NOMINA', 'CEDULA', 'NOMBRES', 'DEVENGADO', 'PAGADO EN ROL', 'ANTICIPOS', 'RETENCION JUDICIAL', 'VALOR A PAGAR', 'FORMA DE PAGO', 'BANCO', 'CUENTA'], ...rows.map(r => [r.cia, r.nomina, r.ced, r.nom, r2(r.dev ?? r.valor), r2(r.pagRol || 0), r2(r.ant || 0), r2(N(r.ret)), r2(r.valor), r.med, r.banco, r.cta])], widths: [14, 14, 12, 36] }]);
}
/* ---------- Bonificaciones adicionales ---------- */
function bsBonos(B) {
  const L = (DB.bonos || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
  B.innerHTML = `<div class="card"><h3>Nueva bonificación</h3><div class="row">
    <label class="f w2">Nombre / motivo<input type="text" id="boN" placeholder="Ej.: Bono navideño 2026"></label><label class="f">Fecha de aplicación<input type="date" id="boF" value="${todayIso()}"></label>
    <label class="f">Cálculo<select id="boT"><option value="FIJO">Valor fijo por persona</option><option value="PCT">% del sueldo</option></select></label><label class="f">Valor / %<input type="number" id="boV" step="0.01"></label></div>
   <div class="row" style="margin-top:8px"><label class="f">Nómina<select id="boNo">${opts(verAdmin() ? ['OPERATIVA', 'ADMINISTRATIVA'] : ['OPERATIVA'], '', 'TODAS')}</select></label><label class="f">Empresa<select id="boE">${opts(uniq(DB.personal.filter(p => !esPasivo(p) && !esContrP(p)).map(p => p.empresa)).filter(Boolean).sort(), '', 'TODAS')}</select></label>
    <label class="f">Centro de costo<select id="boC">${opts(uniq(DB.personal.filter(p => !esPasivo(p) && !esContrP(p)).map(p => p.cc)).filter(Boolean).sort(), '', 'TODOS')}</select></label><label class="f">Estatus<select id="boS">${opts(['AFILIADO', 'EVENTUAL'], '', 'TODOS')}</select></label>
    <label class="small"><input type="checkbox" id="boJ" checked> Proporcional a la jornada</label><button class="btn" id="boVer">Ver beneficiarios</button></div><div id="boPrev"></div>
   <p class="small muted">La bonificación se registra como ingreso «BONIFICACION» con la fecha de aplicación: aparece en la columna BONIFICACION del rol semanal (operativa), de la nómina del mes y de los roles administrativos de ese periodo, y suma a la base aportable.</p></div>
  <div class="card"><h3>Bonificaciones generadas</h3>${tableHTML([{ h: 'Fecha', f: b => fmtDate(b.fecha) }, { h: 'Nombre', k: 'nombre' }, { h: 'Criterio', k: 'criterio', wrap: 1 }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Total', k: 'total', n: 1 }, { h: 'Generado por', k: 'usr' }, { h: 'Estado', html: b => b.estado === 'CERRADO' ? '<span class="pill ok">CERRADO</span>' : '<span class="pill wa">ABIERTO</span>' }, { h: '', html: b => `<button class="btn sm" data-box="${esc(b.id)}">Excel / pago</button> ${b.estado === 'CERRADO' ? (reabreAdm() ? `<button class="btn sm" data-bore="${esc(b.id)}">Reabrir</button>` : '') : `<button class="btn sm pri" data-boc="${esc(b.id)}">Cerrar</button> <button class="btn sm dan" data-bod="${esc(b.id)}">Anular</button>`}` }], L)}</div>`;
  let sel = [];
  const prev = () => { const tipo = $('#boT').value, v = N($('#boV').value), jor = $('#boJ').checked;
    sel = DB.personal.filter(p => !esPasivo(p) && !esContrP(p) && (verAdmin() || p.nomina !== 'ADMINISTRATIVA') && (!$('#boNo').value || p.nomina === $('#boNo').value) && (!$('#boE').value || p.empresa === $('#boE').value) && (!$('#boC').value || p.cc === $('#boC').value) && (!$('#boS').value || (esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL') === $('#boS').value))
      .map(p => ({ p, ced: p.cedula, nom: p.nombre, cia: p.empresa, nomina: p.nomina, valor: r2((tipo === 'PCT' ? (N(p.sueldo) || DB.config.sbu) * v / 100 : v) * (jor ? fraccJornada(p) : 1)), on: true }));
    $('#boPrev').innerHTML = `<div class="note" style="margin-top:8px">${sel.length} personas · total ${money(sum(sel, s => s.valor))}. Desmarque a quien no corresponda.</div><div class="tw" style="max-height:300px"><table class="t"><thead><tr><th></th><th>Empresa</th><th>Nómina</th><th>Cédula</th><th>Nombres</th><th class="n">Valor</th></tr></thead><tbody>${sel.map((s, i) => `<tr><td><input type="checkbox" class="boK" data-i="${i}" checked></td><td>${esc(s.cia)}</td><td>${esc(s.nomina)}</td><td>${esc(s.ced)}</td><td>${esc(nomP(s.nom))}</td><td class="n"><input type="number" class="boVal" data-i="${i}" step="0.01" value="${s.valor}" style="width:90px"></td></tr>`).join('')}</tbody></table></div><div class="row" style="margin-top:8px"><button class="btn pri" id="boGen">Generar bonificación</button></div>`;
    $$('.boK').forEach(c => c.onchange = () => sel[+c.dataset.i].on = c.checked); $$('.boVal').forEach(c => c.onchange = () => sel[+c.dataset.i].valor = N(c.value));
    $('#boGen').onclick = async () => { const nombre = $('#boN').value.trim(), f = $('#boF').value, S = sel.filter(s => s.on && s.valor > 0); if (!nombre || !f) return toast('Indique nombre y fecha'); if (!S.length) return toast('No hay beneficiarios');
      const wo = opInfo(f); if (DB.cierres?.[wkKey(wo.anio, wo.semana)] && !await confirmar(`La semana ${wo.semana} ya está cerrada; la bonificación se verá en la nómina del mes pero no en el rol semanal pagado. ¿Continuar?`)) return;
      if (!await confirmar(`Generar «${nombre}» para ${S.length} personas por ${money(sum(S, s => s.valor))} con fecha ${fmtDate(f)}.`)) return;
      const id = 'BO' + Date.now(), criterio = [$('#boNo').value || 'Todas las nóminas', $('#boE').value, $('#boC').value, $('#boS').value, $('#boT').value === 'PCT' ? $('#boV').value + '% del sueldo' : 'valor fijo ' + money(N($('#boV').value))].filter(Boolean).join(' · ');
      S.forEach((s, i) => DB.movimientos.push({ id: 'M' + Date.now() + '_' + i, fecha: f, ced: s.ced, nom: s.nom, clase: 'ingreso', tipo: 'BONIFICACION', valor: s.valor, obs: nombre, bono: id, usr: USR?.usuario || '' }));
      (DB.bonos = DB.bonos || []).push({ id, nombre, fecha: f, estado: 'ABIERTO', criterio, n: S.length, total: r2(sum(S, s => s.valor)), usr: USR?.usuario || '', ts: new Date().toISOString() });
      audit('Bonificación generada', `${nombre} · ${S.length} personas · ${money(sum(S, s => s.valor))}`); await saveNow(); toast('Bonificación generada'); renderBeneficios(); };
  };
  $('#boVer').onclick = prev;
  $$('[data-box]', B).forEach(b => b.onclick = () => { const bo = DB.bonos.find(x => x.id === b.dataset.box), M = DB.movimientos.filter(m => m.bono === bo.id);
    xlPagoBen(bo.nombre, M.map(m => { const p = IX.pByCed.get(m.ced); return { ced: m.ced, nom: m.nom, cia: p?.empresa || '', nomina: p?.nomina || '', valor: N(m.valor), banco: p?.tipoPago || '', cta: p?.cuenta && p.cuenta !== '0' ? p.cuenta : '', ...medioPago(p?.tipoPago) }; }), 'BONIFICACIONES'); });
  $$('[data-boc]', B).forEach(b => b.onclick = async () => { const bo = DB.bonos.find(x => x.id === b.dataset.boc); if (!await confirmar(`Cerrar «${bo.nombre}»? Quedará como pagada y no se podrá anular sin reabrirla.`)) return; bo.estado = 'CERRADO'; bo.cerrado = new Date().toISOString(); const M = DB.movimientos.filter(m => m.bono === bo.id); const R = crearRespaldo('BONIFICACION', +bo.fecha.slice(0, 4), bo.id, bo.nombre, M.map(m => ({ ced: m.ced, nom: m.nom, ing: N(m.valor), eg: 0, liq: N(m.valor) }))); bo.cod = R.cod; audit('Bonificación cerrada', bo.nombre + ' · ' + R.cod); await saveNow(); renderBeneficios(); });
  $$('[data-bore]', B).forEach(b => b.onclick = async () => { const bo = DB.bonos.find(x => x.id === b.dataset.bore); if (!reabreAdm()) return; const mo = await pedir(`Reabrir «${bo.nombre}». Sus valores se conservan.\n\nMotivo (obligatorio):`); if (!mo || !mo.trim()) return; bo.estado = 'ABIERTO'; const R = (DB.respaldos || []).find(r => r.cod === bo.cod); if (R) { R.estado = 'ANULADO'; R.anulado = { u: USR?.usuario || '', ts: new Date().toISOString(), motivo: mo.trim() }; } audit('Bonificación reabierta', `${bo.nombre} · ${mo.trim()}`); await saveNow(); renderBeneficios(); });
  $$('[data-bod]', B).forEach(b => b.onclick = async () => { const bo = DB.bonos.find(x => x.id === b.dataset.bod); if (!await confirmar(`¿Anular «${bo.nombre}»? Se quitarán sus ${bo.n} registros de BONIFICACION de las nóminas no cerradas.`)) return;
    DB.movimientos = DB.movimientos.filter(m => m.bono !== bo.id); DB.bonos = DB.bonos.filter(x => x.id !== bo.id); audit('Bonificación anulada', bo.nombre); save(); renderBeneficios(); });
}
function bsPagos(B) {
  const ks = Object.keys(DB.procBen || {}).sort((x, y) => { const X = DB.procBen[x], Y = DB.procBen[y]; return Y.anio - X.anio || X.tipo.localeCompare(Y.tipo); });
  const rows = ks.map(k => { const P = DB.procBen[k], inc = (P.filas || []).filter(f => f.incluir), pag = inc.filter(f => f.valor > 0.004), arch = DB.archivoBen?.[k] || [];
    return { k, P, ben: BEN_T[P.tipo] || P.tipo, anio: P.anio, per: periodoBen(P.tipo, P.anio).lbl, estado: P.estado, ab: P.abierto, ce: P.estado === 'CERRADO' ? P.cerrado : '', cod: P.estado === 'CERRADO' ? P.cod || '' : '', n: pag.length, tot: sum(pag, f => N(f.valor)), ant: sum(inc, f => N(f.ant)), ret: sum(inc, f => N(f.ret)), nAnt: (DB.anticiposBen?.[k] || []).length, arch, usr: P.usr || '' }; });
  const L = (DB.respaldos || []).filter(r => ['DECIMO TERCERO', 'DECIMO CUARTO'].includes(r.tipo)).sort((a, b) => b.ts.localeCompare(a.ts));
  const abiertos = rows.filter(r => r.estado === 'ABIERTO');
  B.innerHTML = `<div class="kpis"><div class="kpi"><div class="l">Periodos abiertos</div><div class="v">${abiertos.length}</div><div class="d">${abiertos.map(r => r.ben.toLowerCase() + ' ' + r.anio).join(' · ') || 'ninguno'}</div></div><div class="kpi"><div class="l">Periodos cerrados</div><div class="v">${rows.filter(r => r.estado === 'CERRADO').length}</div><div class="d">con respaldos archivados</div></div></div>
   <div class="card"><h3>Periodos de beneficios sociales</h3>${rows.length ? tableHTML([{ h: 'Beneficio', k: 'ben' }, { h: 'Año', k: 'anio' }, { h: 'Periodo', k: 'per' }, { h: 'Estado', html: r => r.estado === 'CERRADO' ? '<span class="pill ok">CERRADO</span>' : '<span class="pill wa">ABIERTO</span>' }, { h: 'Abierto', f: r => r.ab ? fmtDate(r.ab.slice(0, 10)) : '' }, { h: 'Cerrado', f: r => r.ce ? fmtDate(r.ce.slice(0, 10)) : '' }, { h: 'Código', k: 'cod' }, { h: 'Personas a pagar', k: 'n', n: 1, d: 0 }, { h: 'Total a pagar', k: 'tot', n: 1 }, { h: 'Anticipos', k: 'ant', n: 1 }, { h: 'Retención judicial', k: 'ret', n: 1 },
     { h: 'Respaldos archivados', html: r => r.arch.length ? r.arch.map((a, i) => `<button class="btn sm" data-arz="${esc(r.k)}|${i}" title="${esc(a.cod)} · ${esc(fmtDate(a.ts.slice(0, 10)))} · ${esc(a.usr)}">⬇ ${esc(a.cod)}</button>`).join(' ') : (r.estado === 'CERRADO' ? '<span class="muted small">cerrado antes del archivo</span>' : '<span class="muted small">se archivan al cerrar</span>') },
     { h: '', html: r => `<button class="btn sm" data-ir="${esc(r.k)}">Ver</button>` }], rows) : '<p class="muted">Todavía no se ha abierto ningún proceso de décimos. Ábralo desde la pestaña Décimo tercero o Décimo cuarto.</p>'}
    <p class="small muted">Al cerrar un periodo se archivan sus respaldos (Ministerio, planillas, bancos, Cooperco, cheques, resumen contable, validación y anticipos) y quedan disponibles aquí aunque se abra otro periodo.</p></div>
   <div class="card"><h3>Pagos de décimos generados</h3>${tableHTML([{ h: 'Código', k: 'cod' }, { h: 'Concepto', k: 'label' }, { h: 'Fecha', f: r => fmtDate(r.ts.slice(0, 10)) }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Total', k: 'total', n: 1 }, { h: 'Estado', k: 'estado' }, { h: 'Usuario', k: 'u' }, { h: '', html: r => `<button class="btn sm" data-bpx="${esc(r.id)}">Excel</button>` }], L)}
   <p class="small muted">Cada pago queda también en Cierres y respaldos.</p></div>`;
  $$('[data-ir]', B).forEach(b => b.onclick = () => { const P = DB.procBen[b.dataset.ir]; BS.tab = P.tipo; BS.anio = P.anio; BS.sub = 'det'; renderBeneficios(); });
  $$('[data-arz]', B).forEach(b => b.onclick = () => { const [k, i] = b.dataset.arz.split('|'), a = DB.archivoBen[k][+i]; download(new Blob([Uint8Array.from(atob(a.b64), c => c.charCodeAt(0))], { type: 'application/zip' }), a.nombre); });
  $$('[data-bpx]', B).forEach(b => b.onclick = () => { const R = L.find(x => x.id === b.dataset.bpx); xlPagoBen(R.label, R.filas.map(f => ({ ...f, valor: f.liq, dev: f.det?.DEVENGADO, pagRol: f.det?.['PAGADO EN ROL'], ant: f.det?.ANTICIPOS, ret: f.det?.['RETENCION JUDICIAL'], ...medioPago(f.banco) })), R.tipo); });
}
/* ---------- Retenciones judiciales del proceso ---------- */
const conRet = f => N(f.retSug) > 0 || N(f.ret) > 0 || f.retJud || N(f.pension) > 0 || f.retMan;
function retLista(P) { return (P.filas || []).filter(conRet); }
function retPanel(tipo, P, abierto) {
  const lbl = BEN_T[tipo], L = retLista(P).sort((a, b) => a.nom.localeCompare(b.nom)), ceds = new Set(L.map(f => f.ced));
  const fuera = (DB.personal || []).filter(p => p.retJud === 'SI' && !esPasivo(p) && !(P.filas || []).some(f => f.ced === p.cedula));
  const otros = (P.filas || []).filter(f => !ceds.has(f.ced) && N(f.neto) > 0).sort((a, b) => a.nom.localeCompare(b.nom));
  const modo = { HIST: 'Histórica', FIJO: 'Valor fijo', PORC: 'Porcentaje' }, pend = L.filter(f => f.incluir && !f.retConf).length;
  return `<div class="card"><h3>⚖ Retenciones judiciales · ${lbl.toLowerCase()} ${P.anio}</h3>
   <p class="small muted">Colaboradores con retención judicial (marcada en la ficha), con pensión alimenticia descontada en roles o con retención registrada en este proceso. ${abierto ? 'Cambie el valor si corresponde y confírmelo; con 💾 se guarda en la ficha como valor fijo para los próximos décimos.' : ''}</p>
   <div class="kpis"><div class="kpi"><div class="l">Con retención</div><div class="v">${L.length}</div><div class="d">${L.filter(f => f.retJud).length} marcados en la ficha</div></div><div class="kpi"><div class="l">Total retenido</div><div class="v">${money(sum(L, f => N(f.ret)))}</div><div class="d">sugerido ${money(sum(L, f => N(f.retSug)))}</div></div><div class="kpi ${pend ? 'wa' : ''}"><div class="l">Por confirmar</div><div class="v">${pend}</div><div class="d">${pend ? 'requerido para cerrar' : 'todas confirmadas'}</div></div></div>
   ${abierto && pend ? '<div class="row" style="margin:6px 0"><button class="btn" id="bpRetAll">✔ Confirmar todas las retenciones</button></div>' : ''}
   ${tableHTML([{ h: 'Empresa', k: 'cia' }, { h: 'Cédula', k: 'ced' }, { h: 'Colaborador', html: f => esc(nomP(f.nom)) + (f.retJud ? ' <span class="pill">ficha</span>' : '') + (f.mens ? ' <span class="pill" title="Mensualiza: no hay décimo acumulado que retener">mensualiza</span>' : '') },
     { h: 'Juicio', f: f => f.p?.retJuicio || IX.pByCed.get(f.ced)?.retJuicio || '' }, { h: 'Beneficiario', f: f => IX.pByCed.get(f.ced)?.retBenef || '' }, { h: 'Modo (ficha)', f: f => { const p = IX.pByCed.get(f.ced); return p?.retJud === 'SI' ? (modo[p.retModo] || 'Histórica') + (p.retModo === 'FIJO' && N(p.retValor) ? ' ' + fmt(p.retValor) : p.retModo === 'PORC' && N(p.retPorc) ? ' ' + N(p.retPorc) + '%' : '') : ''; } },
     { h: 'Pensión en roles', k: 'pension', n: 1 }, { h: 'Origen de la propuesta', f: f => f.retOrig || (f.retMan ? 'Registrada manualmente' : '') }, { h: 'Sugerido', k: 'retSug', n: 1 }, { h: 'Décimo neto', k: 'neto', n: 1 },
     { h: 'Retención', html: f => abierto ? `<input type="number" step="0.01" data-pr="${esc(f.ced)}" value="${N(f.ret) || ''}" style="width:84px;text-align:right">` : (N(f.ret) ? fmt(f.ret) : ''), n: 1 },
     { h: 'Confirmada', html: f => abierto ? `<label class="small"><input type="checkbox" data-prc="${esc(f.ced)}" ${f.retConf ? 'checked' : ''}> ${f.retConf ? 'Sí' : 'Confirmar'}</label>` : (f.retConf ? '✓' : '') },
     { h: 'A pagar', html: f => `<b>${fmt(f.valor)}</b>`, n: 1 },
     { h: '', html: f => `${abierto && N(f.ret) > 0 ? `<button class="btn sm" data-rfi="${esc(f.ced)}" title="Guardar ${fmt(f.ret)} en la ficha como valor fijo por décimo">💾</button> ` : ''}<button class="btn sm" data-rfe="${esc(f.ced)}" title="Abrir la ficha del colaborador">Ficha</button>` }], L,
     { foot: ['', '', L.length + ' colaboradores', '', '', '', fmt(sum(L, f => N(f.pension))), '', fmt(sum(L, f => N(f.retSug))), fmt(sum(L, f => N(f.neto))), fmt(sum(L, f => N(f.ret))), '', fmt(sum(L, f => N(f.valor))), ''] })}
   ${abierto ? `<div class="row" style="align-items:flex-end;gap:8px;margin-top:10px"><label class="f w2">Agregar retención a otro colaborador<input type="text" id="rtP" list="rtDL" placeholder="Cédula o nombre"><datalist id="rtDL">${otros.map(f => `<option value="${esc(f.ced)} · ${esc(f.nom)}">`).join('')}</datalist></label><label class="f">Valor $<input type="number" step="0.01" min="0" id="rtV" style="width:110px"></label><label class="small"><input type="checkbox" id="rtF" checked> Marcar en la ficha</label><button class="btn pri" id="rtAdd">+ Agregar</button></div><div id="rtMsg" class="small"></div>` : ''}
   ${fuera.length ? `<div class="note small" style="margin-top:10px">Con retención en la ficha pero sin ${lbl.toLowerCase()} en este proceso (no tienen meses aportados o su contrato no aplica): ${fuera.map(p => esc(nomP(p.nombre))).join(', ')}.</div>` : ''}</div>`;
}
function retEventos(B, tipo, P, abierto) {
  const lbl = BEN_T[tipo];
  $$('[data-rfe]', B).forEach(b => b.onclick = () => editPersona(b.dataset.rfe));
  if (!abierto) return;
  $$('[data-rfi]', B).forEach(b => b.onclick = async () => { const f = P.filas.find(x => x.ced === b.dataset.rfi), p = IX.pByCed.get(f.ced); if (!p) return avisar('El colaborador no tiene ficha en Personal.');
    if (!await confirmar(`¿Guardar en la ficha de ${nomP(f.nom)} la retención judicial de ${money(f.ret)} como valor fijo por décimo?`)) return;
    Object.assign(p, { retJud: 'SI', retModo: 'FIJO', retValor: r2(f.ret), _mod: true }); audit('Retención judicial guardada en ficha', `${f.ced} ${f.nom} · ${money(f.ret)}`); await saveNow(); toast('Guardado en la ficha'); renderBeneficios(); });
  if ($('#rtAdd')) $('#rtAdd').onclick = async () => {
    const t = $('#rtP').value.trim(), ced = t.split('·')[0].trim(), f = P.filas.find(x => x.ced === ced || norm(x.nom) === norm(t)), v = r2(N($('#rtV').value)), msg = m => $('#rtMsg').innerHTML = `<span style="color:#c33">${m}</span>`;
    if (!f) return msg('Elija un colaborador de la lista del proceso.'); if (!(v > 0)) return msg('Ingrese el valor de la retención.');
    if (v > N(f.neto) + 0.004 && !await confirmar(`La retención (${money(v)}) supera el ${lbl.toLowerCase()} neto de ${nomP(f.nom)} (${money(f.neto)}). ¿Registrarla igual?`)) return;
    Object.assign(f, { ret: v, valor: r2(Math.max(0, N(f.neto) - v)), valorManual: false, retMan: true, retConf: true, manual: true, retOrig: f.retOrig || 'Registrada manualmente' });
    const p = IX.pByCed.get(f.ced); if ($('#rtF').checked && p) { Object.assign(p, { retJud: 'SI', retModo: p.retModo || 'FIJO', retValor: p.retModo && p.retModo !== 'FIJO' ? p.retValor : v, _mod: true }); f.retJud = true; }
    audit('Retención judicial registrada', `${lbl} ${P.anio} · ${f.ced} ${f.nom} · ${money(v)}`); await saveNow(); toast('Retención registrada'); renderBeneficios(); };
}
/* ---------- Anticipos de décimos (registro dentro del proceso abierto) ---------- */
function antPanel(tipo, P, abierto) {
  const lbl = BEN_T[tipo], k = procKey(tipo, P.anio), L = (DB.anticiposBen?.[k] || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || b.ts.localeCompare(a.ts));
  const per = periodoBen(tipo, P.anio), antT = tipo === 'd13' ? 'ANTICIPO DECIMO TERCERO' : 'ANTICIPO DECIMO CUARTO';
  const rol = DB.movimientos.filter(m => m.tipo === antT && m.fecha >= per.ini && m.fecha <= per.pago).map(m => ({ ...m, nom: IX.pByCed.get(m.ced)?.nombre || m.ced }));
  const personas = (P.filas || []).filter(f => !f.mens).sort((a, b) => a.nom.localeCompare(b.nom));
  return `<div class="card"><h3>Anticipos de ${lbl.toLowerCase()} ${P.anio}</h3>
   <p class="small muted">Los anticipos registrados aquí se descuentan del ${lbl.toLowerCase()} a pagar de cada colaborador (columna «Anticipos» del detalle). También se suman los anticipos descontados en las nóminas con el concepto ${antT}.</p>
   ${abierto ? `<div class="row" style="align-items:flex-end;gap:8px"><label class="f w2">Colaborador<input type="text" id="anP" list="anDL" placeholder="Cédula o nombre"><datalist id="anDL">${personas.map(f => `<option value="${esc(f.ced)} · ${esc(f.nom)}">`).join('')}</datalist></label>
     <label class="f">Fecha<input type="date" id="anF" value="${todayIso()}"></label><label class="f">Valor $<input type="number" step="0.01" min="0" id="anV" style="width:110px"></label><label class="f w2">Observación<input type="text" id="anO" placeholder="Motivo / autorización"></label><button class="btn pri" id="anAdd">+ Registrar anticipo</button></div><div id="anMsg" class="small"></div>` : `<div class="note small">El proceso está ${esc(P.estado.toLowerCase())}: los anticipos son de solo consulta.</div>`}
   ${tableHTML([{ h: 'Fecha', f: a => fmtDate(a.fecha) }, { h: 'Cédula', k: 'ced' }, { h: 'Colaborador', f: a => nomP(a.nom) }, { h: 'Empresa', k: 'cia' }, { h: 'Valor', k: 'valor', n: 1 }, { h: 'Observación', k: 'obs' }, { h: 'Registró', k: 'usr' }, { h: '', html: a => abierto ? `<button class="btn sm dan" data-and="${esc(a.id)}">Eliminar</button>` : '' }], L, { foot: ['', '', L.length + ' anticipos', '', fmt(sum(L, a => N(a.valor))), '', '', ''] })}</div>
   ${rol.length ? `<div class="card"><h3>Anticipos descontados en nóminas (${antT})</h3>${tableHTML([{ h: 'Fecha', f: m => fmtDate(m.fecha) }, { h: 'Cédula', k: 'ced' }, { h: 'Colaborador', f: m => nomP(m.nom) }, { h: 'Valor', k: 'valor', n: 1 }, { h: 'Detalle', f: m => m.obs || m.detalle || '' }], rol, { foot: ['', '', rol.length + ' registros', fmt(sum(rol, m => N(m.valor))), ''] })}</div>` : ''}`;
}
function antEventos(B, tipo, P, abierto) {
  if (!abierto) return;
  const lbl = BEN_T[tipo], k = procKey(tipo, P.anio);
  const recalc = async msg => { abrirProceso(tipo, P.anio); await saveNow(); toast(msg); renderBeneficios(); };
  if ($('#anAdd')) $('#anAdd').onclick = async () => {
    const t = $('#anP').value.trim(), ced = t.split('·')[0].trim(), f = (P.filas || []).find(x => x.ced === ced || norm(x.nom) === norm(t)), v = r2(N($('#anV').value)), fe = $('#anF').value, msg = m => $('#anMsg').innerHTML = `<span style="color:var(--cr,#c33)">${m}</span>`;
    if (!f) return msg('Elija un colaborador de la lista del proceso.'); if (!(v > 0)) return msg('Ingrese el valor del anticipo.'); if (!fe) return msg('Ingrese la fecha.');
    const disp = r2(Math.max(0, N(f.dev) - N(f.pagRol) - N(f.ant)));
    if (v > disp + 0.004 && !await confirmar(`El anticipo (${money(v)}) supera el saldo del ${lbl.toLowerCase()} de ${nomP(f.nom)} (${money(disp)}). ¿Registrarlo de todos modos?`)) return;
    ((DB.anticiposBen = DB.anticiposBen || {})[k] = DB.anticiposBen[k] || []).push({ id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ced: f.ced, nom: f.nom, cia: f.cia, fecha: fe, valor: v, obs: $('#anO').value.trim(), usr: USR?.usuario || '', ts: new Date().toISOString() });
    audit('Anticipo de décimo registrado', `${lbl} ${P.anio} · ${f.ced} ${f.nom} · ${money(v)}`); await recalc('Anticipo registrado: ' + money(v));
  };
  $$('[data-and]', B).forEach(b => b.onclick = async () => { const L = DB.anticiposBen[k], a = L.find(x => x.id === b.dataset.and); if (!a || !await confirmar(`¿Eliminar el anticipo de ${nomP(a.nom)} por ${money(a.valor)}?`)) return; DB.anticiposBen[k] = L.filter(x => x !== a); audit('Anticipo de décimo eliminado', `${lbl} ${P.anio} · ${a.ced} · ${money(a.valor)}`); await recalc('Anticipo eliminado'); });
}
