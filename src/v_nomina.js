/* =====================================================================
   Descuentos (préstamos, EPPs, otros movimientos) · Nómina semanal y mensual
   ===================================================================== */
const wkKey = (anio, sem) => `${anio}-${String(sem).padStart(2, '0')}`;
/* anticipos de décimos / utilidades: se pagan en la semana pero no se descuentan del rol (se liquidan con el beneficio) */
const esAntBenef = m => /ANTICIPO (DECIMO|UTILIDAD)/.test(String(m.tipo || '').toUpperCase());
const keyOfDate = iso => { const o = opInfo(iso); return wkKey(o.anio, o.semana); };
function prestBase(p) { return N(p.saldoAnt) > 0 ? N(p.saldoAnt) : N(p.valor); }
function prestPagado(p, hastaKey) { return sum(Object.entries(p.pagos || {}).filter(([k]) => !hastaKey || k <= hastaKey), ([, v]) => v); }
function prestSaldo(p, hastaKey) { return r2(prestBase(p) - prestPagado(p, hastaKey)); }
function prestCuota(p, key) { const c = prestCuota0(p, key); return c.reg || !(c.v > 0) || prestAprob(p, key) ? c : { v: 0, reg: false, pend: c.v }; } // la cuota entra al rol cuando se aprueba en el mes
function prestCuota0(p, key) {
  if (p.pagos && p.pagos[key] != null) return { v: N(p.pagos[key]), reg: true };
  if (p.estado === 'LIQUIDADO' || !(N(p.cuota) > 0)) return { v: 0, reg: false };
  if (p.inicio && key < p.inicio) return { v: 0, reg: false };
  if (p.ctl && key < p.ctl) return { v: 0, reg: false }; // semanas que ya trae el archivo de control: en blanco = no se descontó
  if (p.frec === 'MENSUAL' && !esSemMes(key)) return { v: 0, reg: false }; // administrativa: una cuota por mes, en la última semana del corte
  const prevKeys = Object.keys(p.pagos || {}).filter(k => k < key); const saldo = r2(prestBase(p) - sum(prevKeys, k => p.pagos[k]));
  return { v: Math.max(0, Math.min(N(p.cuota), saldo, prestSaldo(p))), reg: false };
}
function eppSaldo(e) { return r2(N(e.valor) - sum(Object.values(e.pagos || {}))); }
function eppCuota(e, key) {
  if (e.pagos && e.pagos[key] != null) return { v: N(e.pagos[key]), reg: true };
  if (e.inicio && key < e.inicio) return { v: 0, reg: false };
  const prev = sum(Object.entries(e.pagos || {}).filter(([k]) => k < key), ([, v]) => v), saldo = r2(N(e.valor) - prev);
  return { v: Math.max(0, Math.min(r2(N(e.valor) / Math.max(1, N(e.cuotas))), saldo)), reg: false };
}

/* ---------------- ROL SEMANAL ---------------- */
/* Quien tiene ficha administrativa y además pago por labores en la semana sale en las DOS nóminas (desde el corte de diciembre 2026).
   La operativa lleva solo sus labores; los rubros, préstamos, EPPs y la quincena quedan en la administrativa, para no descontar dos veces. */
const esMixta = (ced, ini, ing) => Math.abs(N(ing)) > 0.004 && IX.pByCed.get(ced)?.nomina === 'ADMINISTRATIVA' && ini >= heOperDesde();
const soloAdm = r => !r.mixta && (r.p?.nomina === 'ADMINISTRATIVA' || r.nomina === 'ADMINISTRATIVA');
function mixtosMes(anio, m) { const c = cortesDe(anio).find(x => x.m === m), M = new Map(); if (c && weekRange(anio, c.sFin)?.fin >= heOperDesde()) for (let s = c.sIni; s <= c.sFin; s++) for (const r of calcRolSemanal(anio, s)) if (r.mixta) { const o = M.get(r.ced) || { ced: r.ced, nom: r.nom, sem: [], v: 0 }; o.sem.push(s); o.v = r2(o.v + r.ingreso); M.set(r.ced, o); } return [...M.values()]; }
const avisoMixtos = L => L.length ? `<div class="note small"><b>En las dos nóminas este mes (${L.length}):</b> ${L.map(x => `${esc(nomP(x.nom))} · labores sem. ${x.sem.join(', ')} · ${money(x.v)}`).join('; ')}. En la operativa se pagan sus labores; el sueldo, los rubros y los préstamos van en la administrativa. Si no trabajó el mes completo en la administrativa, corrija allí sus días.</div>` : '';
/* Datos de la persona en roles y nómina: siempre los de Personal (regla del usuario, 30/12/2026, desde el corte de diciembre 2026). De las cargas semanales solo se toman valores. */
const ccFicha = p => String(p?.cc || '').trim() || 'SIN CENTRO DE COSTO', areaFicha = p => /EMPAQUE/.test(norm(p?.cc)) ? 'EMPAQUE' : 'CAMPO';
function faltaFicha(p) { return !p ? ['sin ficha en Personal'] : [!p.empresa && 'empresa', !String(p.cc || '').trim() && 'centro de costo', !p.contrato && 'tipo de contrato', !p.tipoPago && 'tipo de pago', /MACHALA|PICHINCHA/.test(norm(p.tipoPago)) && !(p.cuenta && p.cuenta !== '0') && 'número de cuenta'].filter(Boolean); }
function avisoFichas(L) { const Q = L.map(r => ({ r, f: faltaFicha(IX.pByCed.get(r.ced)) })).filter(x => x.f.length); return !Q.length ? '' : `<div class="warnbox"><b>Fichas de Personal incompletas para la nómina (${Q.length}):</b> ${Q.slice(0, 30).map(x => `${esc(nomP(x.r.nom))} (${x.f.join(', ')})`).join('; ')}${Q.length > 30 ? '…' : ''}. Complételas en Personal: la nómina toma de allí todos los datos.</div>`; }
function calcRolSemanal(anio, sem) {
  const R = weekRange(anio, sem); if (!R) return [];
  const key = wkKey(anio, sem), C = DB.config; { const X = rolX(key); if (X) return rolDesdeExcel(X, R, key); } // semana cargada desde Excel
  const eC = eaCorteDe(anio, sem), enS = f => (f >= R.ini && f <= R.fin && !eC.sale.has(f)) || eC.entra.has(f);
  const L = DB.labores.filter(l => enS(l.f) && !esContratista(l.col) && (l.ced || l.nom));
  const G = groupBy(L, l => l.ced || ('N:' + l.nom));
  const prestByCed = groupBy(DB.prestamos, p => p.cedula), eppByCed = groupBy(DB.epps, e => e.cedula);
  const movs = groupBy(DB.movimientos.filter(m => m.fecha >= R.ini && m.fecha <= R.fin && !esAntBenef(m)), m => m.ced || ('N:' + m.nom));
  const rows = [], saldoDe = saldoFinal(anio, sem);
  for (const [k, ls] of G) {
    const l0 = ls[0], p = condEn(personaDe(l0), R.fin), ced = p?.cedula || l0.ced || '';
    const dias = [0, 0, 0, 0, 0, 0, 0]; for (const l of ls) if (l.f >= R.ini && l.f <= R.fin) dias[dowIdx(l.f)] += N(l.tot); for (const l of ls) if (l.f < R.ini || l.f > R.fin) { let i = dowIdx(l.f); if (dias[i]) i = dias.findIndex(v => !v); dias[i < 0 ? dowIdx(l.f) : i] += N(l.tot); } // un día traído de otra semana ocupa un casillero libre
    const cnt = (a, f) => { const m = {}; a.forEach(x => { const v = f(x); m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
    let cia = cnt(ls, l => l.col); if (!['VIESFRUT', 'FRUTESCA'].includes(cia) || (p?.empresa && R.ini >= heOperDesde())) cia = p?.empresa || cia;
    const total = sum(dias), nd = dias.filter(v => Math.abs(v) > 0.001).length;
    const ganOf = DB.ganOficial?.[key]?.[ced || k], gan = ganOf != null ? N(ganOf) : eaGan(anio, sem, p?.cc, nd), valGan = gan * C.valorDiaGanado, ingreso = total + valGan;
    const so = DB.semOficial?.[key]?.[ced || k];
    const mixta = !so && esMixta(ced, R.ini, ingreso), horas = N(p?.horas) || 1, afil = so ? so.est === 'AFILIADO' : esAfiliado(p, cnt(ls, l => l.est));
    const basico = C.sbu / 28 * Math.min(7, nd + gan) * horas;
    const d13 = decSem(p, 'd13', afil, R.fin) ? basico / 12 : 0, d14 = decSem(p, 'd14', afil, R.fin) ? C.sbu / 12 / 30 * Math.min(7, nd + gan) * horas : 0, fr = afil && p?.fr === 'SI' ? basico / 12 : 0;
    const directivo = esDirectivo(p);
    const iess = afil ? basico * (directivo ? C.iessDirectivo : C.iess) : 0;
    const subsidio = ingreso - basico - d13 - d14, totalPagar = ingreso - iess;
    const prs = (mixta ? [] : prestByCed.get(ced) || []).filter(x => x.frec !== 'MENSUAL' || p?.nomina !== 'ADMINISTRATIVA'); let prT = prs.map(x => ({ x, c: prestCuota(x, key) })), pr = prT.filter(o => o.c.v > 0), prPend = so ? 0 : sum(prT, o => N(o.c.pend));
    const ep = (mixta ? [] : eppByCed.get(ced) || []).map(x => ({ x, c: eppCuota(x, key) })).filter(o => o.c.v > 0);
    const mv = {}; for (const m of mixta ? [] : (movs.get(ced || k) || movs.get(k) || [])) mv[m.tipo] = (mv[m.tipo] || 0) + N(m.valor) * (m.clase === 'ingreso' ? 1 : 1);
    const movEg = sum(TIPOS_MOV.egreso, t => mv[t] || 0), movIn = sum(TIPOS_MOV.ingreso, t => mv[t] || 0);
    let sf = null; if (!so && prs.length && saldoTras(prs, [], key) > 0.009) { sf = saldoDe(ced, p, ls); if (sf && !sf.solo && !sf.espera) { pr = cobrarSaldo(prs, pr, key, totalPagar - sum(ep, o => o.c.v) - movEg + movIn); prPend = 0; } }
    const prSaldo = prs.length ? saldoTras(prs, pr, key) : 0;
    const prest = sum(pr, o => o.c.v), epp = sum(ep, o => o.c.v), desc = prest + epp + movEg;
    let liquido = totalPagar - desc + movIn;
    if (so) { const ofi = { iess: N(so.iess), d13: N(so.d13), d14: N(so.d14), fr: N(so.fr), basico: N(so.basico), subsidio: N(so.subsidio) }; const egO = Object.entries(so.eg || {}), inO = egO.filter(([t]) => /AJUSTE|FONDO DE RESERVA/.test(t)), outO = egO.filter(([t]) => !/AJUSTE|FONDO DE RESERVA/.test(t));
      const mvO = {}; egO.forEach(([t, v]) => mvO[t] = v); const descO = sum(outO, x => x[1]), inc = sum(inO, x => x[1]);
      rows.push({ key: k, ced, nom: p?.nombre || l0.nom, p, cia: so.cia || cia, pago: so.pago || p?.tipoPago || '', cuenta: p?.cuenta || '', hac: cnt(ls, l => hacBase(l.hac)), area: cnt(ls, l => l._a), estatus: so.est === 'AFILIADO' ? 'AFILIADO' : 'EVENTUAL', dias, total, nd, gan, valGan, ingreso, horas, ...ofi, totalPagar: ingreso - ofi.iess, pr: [], ep: [], prest: N(so.eg?.['DESC. PRESTAMO']), epp: N(so.eg?.['EPPS - UNIFORMES']), mv: mvO, movEg: descO, movIn: inc, desc: descO, liquido: N(so.liq), redondeado: N(so.red) || r2(N(so.liq)), oficial: true });
      continue; }
    rows.push({ key: k, ced, nom: p?.nombre || l0.nom, p, cia, pago: p?.tipoPago || '', cuenta: p?.cuenta || '', ...(p && R.ini >= heOperDesde() ? { hac: ccFicha(p), deFicha: true } : { hac: cnt(ls, l => hacBase(l.hac)) }), area: cnt(ls, l => l._a), estatus: afil ? 'AFILIADO' : 'EVENTUAL', dias, total, nd, gan, valGan, ingreso, horas, basico, subsidio, d13, d14, fr, iess, totalPagar, pr, ep, prest, epp, mv, movEg, movIn, desc, liquido, redondeado: r2(liquido), sf, prSaldo, prPend, ...(mixta ? { mixta, nomina: 'OPERATIVA' } : {}) });
  }
  return rows.sort((a, b) => String(a.cia).localeCompare(String(b.cia)) || String(a.nom).localeCompare(String(b.nom)));
}

/* ---------------- NÓMINA MENSUAL ---------------- */
/* Nómina oficial: para los meses ya pagados (archivo de Compensación y Remuneraciones cargado), cada persona toma los valores de la nómina entregada */
const EG_OF = [['APORTE PERSONAL IESS', 'iess'], ['EXT. CONYUGE', 'extC'], ['PENSION ALIMENTICIA', 'pension'], ['IMP. A LA RENTA', 'renta'], ['PREST. QUIROGRAFARIO', 'quiro'], ['PREST. HIPOTECARIO', 'hipo'], ['PRESTAMOS EMPRESARIALES', 'prestEmp'], ['EPPs Y UNIFORMES', 'epp'], ['MULTAS', 'multas'], ['DIAS NO LABORADOS', 'diasNoLab'], ['FALTA INJUSTIFICADA', 'falta'], ['ANTICIPOS', 'anticipos'], ['SUBSIDIO IESS', 'subsIess'], ['COMEDOR', 'comedor'], ['OTROS DESCUENTOS', 'otrosD'], ['PAGO DE MAS', 'pagoMas'], ['DCTO BAJA PRODUCCION', 'dctoGuerra']];
function mesDeCorte(anio, sIni, sFin) { const c = cortesDe(anio).find(x => x.sIni === sIni && x.sFin === sFin); return c ? `${anio}-${String(c.m).padStart(2, '0')}` : null; }
function filaOficial(h, base) {
  const p = base?.p || IX.pByCed.get(h.ced), eg = {}; EG_OF.forEach(([l, k]) => { if (N(h[k])) eg[l] = N(h[k]); });
  return { ...(base || {}), key: base?.key || h.ced, ced: h.ced, nom: h.nombre || base?.nom, p, cia: h.emp || base?.cia, hac: h.cc || base?.hac, nomina: h.nomina, estatus: base?.estatus || (esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL'), horas: N(h.horas) || 1, sueldo: N(h.sueldo), dias: N(h.dias), basico: N(h.basico), dif: N(h.dif), rep: N(h.rep), he: N(h.he), bon: N(h.bon), aport: N(h.aport), subsidio: N(h.subsidio) + N(h.subsidio2), mov: N(h.mov), ali: N(h.ali), reem: N(h.reem), d13: N(h.v13), d14: N(h.v14), fr: N(h.vfr), aj: N(h.aj), otrosI: N(h.otrosI), totIng: N(h.totIng), eg, totEg: N(h.totEg), liquido: N(h.liq), oficial: true, dRol: { d13: h.d13, d14: h.d14 }, sis: base || null };
}
function calcNominaMensual(anio, sIni, sFin, opt = {}) {
  const k = opt.oficial === false ? null : mesDeCorte(anio, sIni, sFin), H = k && DB.nomHist?.[k] ? histRows(k) : null;
  if (!H) return calcNominaMensualSis(anio, sIni, sFin, opt);
  const hm = new Map(H.map(r => [r.ced, r])), S = calcNominaMensualSis(anio, sIni, sFin, { ...opt, nominaDe: ced => hm.get(ced)?.nomina }), out = [], usados = new Set();
  const sm = new Map(S.filter(r => !r.mixta).map(r => [r.ced, r])), mx = new Map(S.filter(r => r.mixta).map(r => [r.ced, r]));
  for (const h of H) { if (h.nomina === 'OPERATIVA' && mx.has(h.ced)) { out.push(filaOficial(h, mx.get(h.ced))); mx.delete(h.ced); continue; } const r = usados.has(h.ced) ? null : sm.get(h.ced); usados.add(h.ced); out.push(filaOficial(h, r)); }
  return out.sort((a, b) => a.nomina.localeCompare(b.nomina) || String(a.cia).localeCompare(String(b.cia)) || String(a.nom).localeCompare(String(b.nom)));
}
/* Horas extras de la operativa: desde el corte de diciembre 2026 suman en el mes igual que en la semana; los cortes anteriores no cambian */
const heOperDesde = () => weekRange(2026, cortesDe(2026).find(c => c.m === 12)?.sIni || 48)?.ini || '2026-11-23';
function calcNominaMensualSis(anio, sIni, sFin, opt = {}) {
  const C = DB.config, weeks = [], heDesde = heOperDesde(); for (let s = sIni; s <= sFin; s++) weeks.push(s);
  const W = weeks.map(s => calcRolSemanal(anio, s));
  const acc = new Map();
  W.forEach((rows, wi) => rows.forEach(r => {
    const k = r.mixta ? r.key + '|OP' : r.key; let a = acc.get(k); if (!a) { a = { key: k, mixta: !!r.mixta, ced: r.ced, nom: r.nom, p: r.p, cia: r.cia, hac: r.hac, estatus: r.estatus, nd: 0, gan: 0, rep: 0, prest: 0, epp: 0, liqSem: 0, mv: {}, semanas: 0 }; acc.set(k, a); }
    a.nd += r.nd; a.gan += r.gan; a.rep += r.ingreso; a.prest += r.prest; a.epp += r.epp; a.liqSem += r.liquido; if (wi === W.length - 1) a.liqUlt = (a.liqUlt || 0) + r.liquido; a.semanas++;
    for (const M of [r.mv, r.mvMes || {}]) for (const [t, v] of Object.entries(M)) a.mv[t] = (a.mv[t] || 0) + v;
    if (weekRange(anio, weeks[wi]).ini >= heDesde) a.heSuma = (a.heSuma || 0) + N(r.mv['HORAS EXTRAS']) + N(r.mvMes?.['HORAS EXTRAS']);
  }));
  // desde el corte de diciembre 2026: lo registrado a operativos sin labores en la semana (que el rol semanal paga aparte) también entra al mes
  weeks.forEach((s, wi) => { const w = weekRange(anio, s); if (w.ini < heDesde) return; const en = new Set(W[wi].map(r => r.ced || r.key));
    for (const m of DB.movimientos) { if (!m.ced || m.fecha < w.ini || m.fecha > w.fin || en.has(m.ced) || esAntBenef(m)) continue; const p = IX.pByCed.get(m.ced); if (!p || p.nomina === 'ADMINISTRATIVA' || esContrP(p)) continue;
      let a = acc.get(m.ced); if (!a) { a = { key: m.ced, ced: m.ced, nom: p.nombre, p, cia: p.empresa, hac: p.cc, estatus: esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL', nd: 0, gan: 0, rep: 0, prest: 0, epp: 0, liqSem: 0, mv: {}, semanas: 0 }; acc.set(m.ced, a); }
      const v = N(m.valor), liq = m.clase === 'ingreso' ? v : -v; a.mv[m.tipo] = (a.mv[m.tipo] || 0) + v; if (m.tipo === 'HORAS EXTRAS') a.heSuma = (a.heSuma || 0) + v; if (!(wi < W.length - 1 && rolX(wkKey(anio, s))?.filas.some(f => f.pag != null))) a.liqSem += liq; if (wi === W.length - 1) a.liqUlt = (a.liqUlt || 0) + liq; } });
  const R1 = weekRange(anio, sIni), R2 = weekRange(anio, sFin), ini = R1.ini, fin = R2.fin;
  // administrativos sin labores
  for (const p of DB.personal) {
    if (p.nomina !== 'ADMINISTRATIVA' || (p.estado === 'I' && !enUltimoRol(p, fin)) || (p.fSalida && p.fSalida < ini) || (p.fIngreso && p.fIngreso > fin)) continue;
    if (acc.has(p.cedula)) continue;
    const mv = {}; DB.movimientos.filter(m => m.ced === p.cedula && m.fecha >= ini && m.fecha <= fin && !esAntBenef(m)).forEach(m => mv[m.tipo] = (mv[m.tipo] || 0) + N(m.valor));
    const prest = sum(weeks, s => sum(DB.prestamos.filter(x => x.cedula === p.cedula), x => prestCuota(x, wkKey(anio, s)).v));
    const epp = sum(weeks, s => sum(DB.epps.filter(x => x.cedula === p.cedula), x => eppCuota(x, wkKey(anio, s)).v));
    acc.set(p.cedula, { key: p.cedula, ced: p.cedula, nom: p.nombre, p, cia: p.empresa, hac: p.cc, estatus: esAfiliado(condEn(p, fin)) ? 'AFILIADO' : 'EVENTUAL', nd: 30, gan: 0, rep: 0, prest, epp, liqSem: 0, mv, semanas: 0, admin: true });
  }
  const out = [], mK = mesDeCorte(anio, sIni, sFin), regBas = !!mK && fin >= heDesde && W[W.length - 1].length > 0, PL = mK && fin >= heDesde ? rxPlanilla(anio, sIni, sFin) : null;
  for (const a of acc.values()) {
    if (PL && !a.mixta && !a.admin) for (const [, t] of RX_PLAN) { const o = PL.get(a.ced + '|' + t); if (o?.hay) a.mv[t] = o.reg; } // quirografario y cónyuge: el mes descuenta lo registrado
    const p = condEn(IX.pByCed.get(a.ced) || a.p, fin) || a.p, horas = N(p?.horas) || 1, afil = a.admin ? esAfiliado(p) : a.estatus === 'AFILIADO', diasNoPag = diasNoPagados(IX.pByCed.get(a.ced), ini, fin), admin = a.mixta ? false : a.admin || (opt.nominaDe && opt.nominaDe(a.ced) ? opt.nominaDe(a.ced) === 'ADMINISTRATIVA' : p?.nomina === 'ADMINISTRATIVA');
    let dias = admin ? 30 : (a.nd >= C.diasMesCompleto ? 30 : Math.min(30, a.nd + a.gan));
    if (admin && p) { let d = 30; if (p.fIngreso && p.fIngreso > ini) d -= Math.round((isoToT(p.fIngreso) - isoToT(ini)) / DAY); if (p.fSalida && p.fSalida < fin) d -= Math.round((isoToT(fin) - isoToT(p.fSalida)) / DAY); dias = Math.max(0, Math.min(30, d)); }
    const sueldo = a.mixta ? C.sbu : N(p?.sueldo) || C.sbu; let basico = sueldo / 30 * dias * horas, fBas = 0, bonMin = 0, ajBas = 0;
    let rep = admin ? basico : a.rep; const he = N(a.mv['HORAS EXTRAS']), bon = N(a.mv['BONIFICACION']);
    /* Los sueldos pendientes registrados también completan el básico (ajBas): se suman al sueldo reportado y salen del rubro de ajustes; lo que sobra se queda allí.
       Contrato indefinido o parcial en la operativa (regla del usuario, 30/12/2026): la DIFERENCIA (reportado − básico) pasa al sueldo básico hasta completar el básico
       asignado, base del IESS y de las planillas; lo que sobra queda en la diferencia. Si lo reportado no alcanza, todo va al básico, la diferencia queda en cero y
       bonMin es la bonificación que lo completa (fBas, lo que falta registrar); con ella cargada, el mes queda en días completos. */
    if (regBas && !admin && !a.mixta && afil && conContrato(p?.contrato)) {
      const d0 = [ini, p.fIess || p.fIngreso || ''].sort()[1], d1 = p.fSalida && p.fSalida < fin ? p.fSalida : fin, td = Math.max(0, Math.min(30, Math.round((isoToT(d1) - isoToT(d0)) / DAY) + 1)), T = sueldo * horas * td / 30, R = Math.max(0, rep - (he - N(a.heSuma)));
      ajBas = Math.min(Math.max(0, T - R), Math.max(0, N(a.mv['AJUSTES DE SUELDOS PENDIENTES']))); rep += ajBas;
      basico = Math.min(T, R + ajBas); bonMin = Math.max(0, r2(T - R - ajBas)); fBas = Math.max(0, r2(bonMin - bon)); if (fBas <= 0.05) { fBas = 0; dias = td; } else dias = Math.min(dias, td);
    }
    const aport = basico + he + bon;
    const d13 = (a.admin ? decEnRol(p, 'd13') : decSem(p, 'd13', afil, fin)) ? aport / 12 : 0, d14 = (a.admin ? decEnRol(p, 'd14') : decSem(p, 'd14', afil, fin)) ? C.sbu / 12 * horas / 30 * dias : 0, fr = afil && p?.fr === 'SI' ? aport / 12 : 0;
    if (admin && mK && fin >= PROP_DESDE && p) for (const t of [TIPO_SUBS, 'MOVILIZACION']) if (a.mv[t]) a.mv[t] = sum(DB.movimientos.filter(x => x.ced === a.ced && x.tipo === t && x.fecha >= ini && x.fecha <= fin), x => valorRol(x, p, +mK.slice(0, 4), +mK.slice(5)).v); // el mismo proporcional del rol administrativo
    const subsidio = admin ? N(a.mv[TIPO_SUBS]) : rep - basico - (he - N(a.heSuma)) - d13 - d14; // heSuma: horas extras que se suman a lo reportado (antes salían del subsidio y no aumentaban el total)
    const mov = N(a.mv['MOVILIZACION']), ali = N(a.mv['ALIMENTACION']), reem = N(a.mv['REEMBOLSOS']), aj = N(a.mv['AJUSTES DE SUELDOS PENDIENTES']) - ajBas, otrosI = N(a.mv['OTROS INGRESOS']);
    const totIng = aport + subsidio + mov + ali + reem + d13 + d14 + fr + aj + otrosI;
    const directivo = esDirectivo(p);
    const iess = afil ? aport * (directivo ? C.iessDirectivo : C.iess) : 0;
    const eg = { 'APORTE PERSONAL IESS': iess, 'EXT. CONYUGE': N(a.mv['EXT. CONYUGE']), 'PENSION ALIMENTICIA': N(a.mv['PENSION ALIMENTICIA']), 'IMP. A LA RENTA': N(a.mv['IMP. A LA RENTA']), 'PREST. QUIROGRAFARIO': N(a.mv['PREST. QUIROGRAFARIO']), 'PREST. HIPOTECARIO': N(a.mv['PREST. HIPOTECARIO']), 'PRESTAMOS EMPRESARIALES': a.prest + N(a.mv['PRESTAMOS EMPRESARIALES']), 'EPPs Y UNIFORMES': a.epp + N(a.mv['EPPs Y UNIFORMES']), 'MULTAS': N(a.mv['MULTAS']), ...(admin || fin >= heDesde ? { 'DIAS NO LABORADOS': N(a.mv['DIAS NO LABORADOS']) } : {}), ...(admin ? { 'SUBSIDIO IESS': N(a.mv['SUBSIDIO IESS']) } : {}), 'FALTA INJUSTIFICADA': N(a.mv['FALTA INJUSTIFICADA']), 'ANTICIPOS': N(a.mv['ANTICIPOS']) + (opt.anticipos && !admin ? a.liqSem - (opt.ultimaEnRol ? N(a.liqUlt) : 0) : 0), 'COMEDOR': N(a.mv['COMEDOR (DESAYUNOS/MERIENDAS)']), 'OTROS DESCUENTOS': N(a.mv['OTROS DESCUENTOS']), 'PAGO DE MAS': N(a.mv['PAGO DE MAS / DUPLICADO']) };
    if (opt.anticipos && !a.mixta) { const aq = anticipoQuincena(anio, sIni, sFin, a.ced); if (aq) eg['ANTICIPO QUINCENA'] = aq; }
    const totEg = r2(sum(Object.values(eg)));
    out.push({ ...a, ...(fin >= heDesde && p ? { hac: ccFicha(p) } : {}), estatus: afil ? 'AFILIADO' : a.estatus === 'CONTRATISTA' ? 'CONTRATISTA' : 'EVENTUAL', contrato: p?.contrato || '', diasNoPag, nomina: admin ? 'ADMINISTRATIVA' : 'OPERATIVA', horas, sueldo, dias, fBas, bonMin, ajBas, basico, rep, dif: rep - basico, he, bon, aport, subsidio, mov, ali, reem, d13, d14, fr, aj, otrosI, totIng, eg, totEg, liquido: totIng - totEg });
  }
  return out.sort((a, b) => String(a.nomina).localeCompare(String(b.nomina)) || String(a.cia).localeCompare(String(b.cia)) || String(a.nom).localeCompare(String(b.nom)));
}

/* ---------------- VISTA NÓMINA ---------------- */
const NM = { modo: 'meses', cia: '', hac: '', est: '', q: '', nomina: '', anticipos: true };
function renderNomina() {
  if (!NM.anio) { const d = defaultPeriodo(); NM.anio = d.anio; NM.sem = d.desde; NM.sIni = Math.max(1, d.desde - 3); NM.sFin = d.desde; }
  const anios = DB.calendario.map(c => c.anio), semList = Array.from({length: weeksOfYear(NM.anio)}, (_, i) => ({v: i + 1, l: 'Sem ' + (i + 1) + ' · ' + fmtDate(weekRange(NM.anio, i + 1).ini).slice(0, 5)}));
  const TABS_NM = [['meses', 'Nóminas mensuales'], ['mesop', 'Nómina operativa del mes'], ['semanal', 'Detalle semanal'], ['mensual', 'Cálculo mensual'], ['contr', 'Liquidación contratistas']];
  if (NM.modo === 'admin' || NM.modo === 'roles') NM.modo = 'meses';
  AD.host = NM.modo === 'mesop' ? 'nomina' : 'area';
  if (NM.modo === 'mesop') {
    $('#v-nomina').innerHTML = `<h1 class="vt">Nóminas</h1><p class="vs">Nómina operativa mensual: resultado de los roles semanales del corte (Campo, Empaque y Cosecha), con el formato de Compensación y Remuneraciones.</p><div class="tabs2">${TABS_NM.map(([k, l]) => `<button data-m="${k}" class="${NM.modo === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="nmBody"></div>`;
    $$('#v-nomina [data-m]').forEach(b => b.onclick = () => { NM.modo = b.dataset.m; renderNomina(); });
    AREA_T = 'OPERATIVA'; return opMes($('#nmBody'));
  }
  if (NM.modo === 'meses') {
    $('#v-nomina').innerHTML = `<h1 class="vt">Nóminas</h1><p class="vs">${'Nóminas mensuales cerradas, operativas y administrativas. Los meses en proceso se trabajan en Rol operativo y Rol administrativo; al cerrarse aparecen aquí.'}</p><div class="tabs2">${TABS_NM.map(([k, l]) => `<button data-m="${k}" class="${NM.modo === k ? 'on' : ''}">${l}</button>`).join('')}</div>
     <div class="card noprint"><div class="row"><label class="f">Año<select id="nmA">${opts(anios, NM.anio)}</select></label></div></div><div id="nmBody"></div>`;
    $$('#v-nomina [data-m]').forEach(b => b.onclick = () => { NM.modo = b.dataset.m; renderNomina(); });
    $('#nmA').onchange = e => { NM.anio = +e.target.value; renderNomina(); };
    return renderNominasMes($('#nmBody'));
  }
  if (NM.modo === 'admin' && !verAdmin()) NM.modo = 'semanal';
  if (NM.modo === 'admin') {
    $('#v-nomina').innerHTML = `<h1 class="vt">Nómina</h1><p class="vs">Roles de pago mensuales del personal administrativo de VIESFRUT, Frutesca, Ximena Viteri y Rodrigo Viteri.</p><div class="tabs2">${TABS_NM.map(([k, l]) => `<button data-m="${k}" class="${NM.modo === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="nmBody"></div>`;
    $$('#v-nomina [data-m]').forEach(b => b.onclick = () => { NM.modo = b.dataset.m; renderNomina(); });
    return renderRolesAdmin($('#nmBody'));
  }
  let h = `<h1 class="vt">Nóminas</h1><p class="vs">Rol semanal (pago por producción de labores) y nómina mensual consolidada con beneficios de ley, aportes y descuentos.</p>
  <div class="tabs2">${TABS_NM.map(([k, l]) => `<button data-m="${k}" class="${NM.modo === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="card noprint"><div class="row"><label class="f">Año<select id="nmA">${opts(anios, NM.anio)}</select></label>
  ${NM.modo === 'semanal' ? `<label class="f">Semana<select id="nmS">${opts(semList, NM.sem)}</select></label>` : `<label class="f">Desde semana<select id="nmS1">${opts(semList, NM.sIni)}</select></label><label class="f">Hasta semana<select id="nmS2">${opts(semList, NM.sFin)}</select></label><label class="f">Mes rápido<select id="nmMes">${opts(MESES.map((m, i) => ({v: i + 1, l: m})), '', '—')}</select></label>`}
  <label class="f">Empresa<select id="nmC">${opts(EMPRESAS_NOM, NM.cia, 'TODAS')}</select></label>
  ${NM.modo !== 'contr' ? `<label class="f">Hacienda / C. costo<select id="nmH"></select></label><label class="f">Estatus<select id="nmE">${opts(['AFILIADO', 'EVENTUAL'], NM.est, 'TODOS')}</select></label>${NM.modo === 'mensual' ? `<label class="f">Nómina<select id="nmN">${opts(['OPERATIVA', 'ADMINISTRATIVA'], NM.nomina, 'TODAS')}</select></label>` : ''}<label class="f w2">Buscar<input type="search" id="nmQ" value="${esc(NM.q)}"></label>` : ''}</div></div><div id="nmBody"></div>`;
  $('#v-nomina').innerHTML = h;
  $$('#v-nomina [data-m]').forEach(b => b.onclick = () => { NM.modo = b.dataset.m; renderNomina(); });
  $('#nmA').onchange = e => { NM.anio = +e.target.value; renderNomina(); };
  if ($('#nmS')) $('#nmS').onchange = e => { NM.sem = +e.target.value; renderNomina(); };
  if ($('#nmS1')) { $('#nmS1').onchange = e => { NM.sIni = +e.target.value; if (NM.sFin < NM.sIni) NM.sFin = NM.sIni; renderNomina(); }; $('#nmS2').onchange = e => { NM.sFin = +e.target.value; renderNomina(); };
    $('#nmMes').onchange = e => { const m = +e.target.value; if (!m) return; const c = cortesDe(NM.anio).find(x => x.m === m); if (c) { NM.sIni = c.sIni; NM.sFin = c.sFin; } renderNomina(); }; }
  $('#nmC').onchange = e => { NM.cia = e.target.value; renderNomina(); };
  if (NM.modo === 'semanal') renderRolSemanal(); else if (NM.modo === 'mensual') renderMensual(); else renderContratistas();
}
function filtrarNom(rows) {
  const hs = uniq(rows.map(r => r.hac)).filter(Boolean).sort(); const sel = $('#nmH'); if (sel) { sel.innerHTML = opts(hs, NM.hac, 'TODAS'); sel.onchange = e => { NM.hac = e.target.value; renderNomina(); }; }
  if ($('#nmE')) $('#nmE').onchange = e => { NM.est = e.target.value; renderNomina(); };
  if ($('#nmN')) $('#nmN').onchange = e => { NM.nomina = e.target.value; renderNomina(); };
  if ($('#nmQ')) $('#nmQ').oninput = e => { NM.q = e.target.value; clearTimeout(NM._t); NM._t = setTimeout(() => { renderNomina(); const q = $('#nmQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); };
  return rows.filter(r => verAdmin() || !soloAdm(r)).filter(r => (!NM.cia || r.cia === NM.cia) && (!NM.hac || r.hac === NM.hac) && (!NM.est || r.estatus === NM.est) && (!NM.nomina || r.nomina === NM.nomina) && (!NM.q || norm(r.nom + ' ' + r.ced).includes(norm(NM.q))));
}
function renderRolSemanal() {
  const all = calcRolSemanal(NM.anio, NM.sem), rows = filtrarNom(all), R = weekRange(NM.anio, NM.sem), key = wkKey(NM.anio, NM.sem), cerrada = DB.cierres[key], aprobada = (DB.aprobNomina || {})['SEM|' + key]?.estado === 'APROBADA';
  const allVis = all.filter(r => verAdmin() || !soloAdm(r));
  const T = k => sum(rows, r => r[k]);
  const negs = rows.filter(r => r.liquido < 0);
  const cols = [{h: 'CIA', k: 'cia'}, {h: 'Hacienda', k: 'hac'}, {h: 'C.I.', k: 'ced'}, {h: 'Nombre trabajador', k: 'nom'}, {h: 'Estatus', k: 'estatus'}, ...DIAS3.map((d, i) => ({h: d, f: r => r.dias[i] || null, n: 1})), {h: 'Total', k: 'total', n: 1}, {h: 'Días', k: 'nd', n: 1, d: 0}, {h: 'I. ganado', k: 'gan', n: 1, d: 0}, {h: 'Valor ganado', k: 'valGan', n: 1}, {h: 'Ingreso semana', k: 'ingreso', n: 1}, {h: 'Sueldo básico', k: 'basico', n: 1}, {h: 'Subsidio', k: 'subsidio', n: 1}, {h: '13ro', k: 'd13', n: 1}, {h: '14to', k: 'd14', n: 1}, {h: 'F. reserva', k: 'fr', n: 1}, {h: 'IESS', k: 'iess', n: 1}, {h: 'Total a pagar', k: 'totalPagar', n: 1}, {h: 'Préstamo', html: r => r.prest ? `<a href="#" data-pr="${esc(r.ced)}">${fmt(r.prest)}</a>${r.pr.some(o => !o.c.reg) ? '*' : ''}` : '', n: 1}, {h: 'Saldo préstamo', html: r => r.prSaldo > 0.009 ? fmt(r.prSaldo) : '', n: 1}, {h: 'EPPs', html: r => r.epp ? fmt(r.epp) + (r.ep.some(o => !o.c.reg) ? '*' : '') : '', n: 1}, {h: 'Otros desc.', k: 'movEg', n: 1}, {h: 'Otros ing.', k: 'movIn', n: 1}, {h: 'Líquido a recibir', html: r => `<b class="${r.liquido < 0 ? 'c-cr' : ''}">${fmt(r.liquido)}</b>`, n: 1}, {h: '', html: r => `<button class="btn sm" data-rol="${esc(r.key)}">Rol</button>`}];
  const foot = ['TOTAL', '', '', rows.length + ' trabajadores', '', ...DIAS3.map((d, i) => fmt(sum(rows, r => r.dias[i]))), fmt(T('total')), '', '', fmt(T('valGan')), fmt(T('ingreso')), fmt(T('basico')), fmt(T('subsidio')), fmt(T('d13')), fmt(T('d14')), fmt(T('fr')), fmt(T('iess')), fmt(T('totalPagar')), fmt(T('prest')), fmt(sum(rows, r => N(r.prSaldo))), fmt(T('epp')), fmt(T('movEg')), fmt(T('movIn')), fmt(T('liquido')), ''];
  let h = `<div class="kpis"><div class="kpi"><div class="l">Semana ${NM.sem}</div><div class="v">${fmtDate(R.ini).slice(0, 5)} – ${fmtDate(R.fin).slice(0, 5)}</div><div class="d">${aprobada ? '<span class="pill ok">APROBADA PARA PAGO</span>' : cerrada ? '<span class="pill wa">CERRADA</span> ' + fmtDate(cerrada.fecha.slice(0, 10)) : '<span class="pill nd">ABIERTA</span>'}</div></div>
   <div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(rows.length)}</div><div class="d">${rows.filter(r => r.estatus === 'AFILIADO').length} afiliados · ${rows.filter(r => r.estatus === 'EVENTUAL').length} eventuales</div></div>
   <div class="kpi"><div class="l">Ingreso semana</div><div class="v">${money(T('ingreso'))}</div><div class="d">labores ${money(T('total'))} + ganados ${money(T('valGan'))}</div></div>
   <div class="kpi"><div class="l">Descuentos</div><div class="v">${money(T('iess') + T('desc'))}</div><div class="d">IESS ${money(T('iess'))} · préstamos ${money(T('prest'))} · EPPs ${money(T('epp'))}</div></div>
   <div class="kpi ${negs.length ? 'cr' : 'ok'}"><div class="l">Líquido a pagar</div><div class="v">${money(T('liquido'))}</div><div class="d">${negs.length ? negs.length + ' con líquido negativo' : 'sin saldos negativos'}</div></div></div>
  ${panelAprobNomina({ key: 'SEM|' + key, label: 'Nómina semana ' + NM.sem, cerrada: !!cerrada, weeks: [[NM.anio, NM.sem]], archivo: `SEMANA ${NM.sem} ${NM.anio}` }, allVis, renderNomina)}
  <div class="card"><div class="row noprint" style="margin-bottom:10px"><button class="btn" id="rsXls">Exportar rol (Excel)</button><button class="btn" id="rsPrint">Imprimir roles individuales</button>
   ${aprobada ? '' : cerrada ? (reabreSem() ? '<button class="btn dan" id="rsOpen">Reabrir semana</button>' : '<span class="pill ok">🔒 Cerrada · solo la reabre el administrador o el superadministrador</span>') : '<button class="btn pri" id="rsClose">Cerrar semana y aplicar cuotas</button>'}
   <span class="small muted">* cuota sugerida (aún no aplicada). Días ganados: ≥5 días = ${DB.config.ganados5}, 4 días = ${DB.config.ganados4}; valor día ${fmt(DB.config.valorDiaGanado, 3)}. Básico = SBU ${DB.config.sbu}/28 × (días + ganados) × horas.</span></div>
  ${negs.length ? `<div class="errbox">${negs.length} trabajador(es) con líquido negativo: ${negs.slice(0, 6).map(r => esc(r.nom)).join(', ')}${negs.length > 6 ? '…' : ''}. Ajuste las cuotas antes de cerrar.</div>` : ''}
  ${avisoPorAprobar(rows, NM.anio, NM.sem)}${avisoSaldos(rows, NM.anio, NM.sem)}${tableHTML(cols, rows, {foot, h: 600})}</div>`;
  $('#nmBody').innerHTML = h; bindSaldos($('#nmBody'), NM.anio, NM.sem, renderNomina);
  $('#rsXls').onclick = () => XL.write(`ROL SEMANA ${NM.sem} ${NM.anio}.xlsx`, [{ name: 'SEMANA ' + NM.sem, rows: [['CEDULA', 'CIA', 'PAGO', 'CUENTA', 'SEMANA', 'Hacienda', 'Nombre Trabajador', 'ESTATUS', ...DIAS, 'Total', 'DIAS', 'I.GANADO', 'VALOR GANADO', 'INGRESO SEMANA', 'SUELDO BASICO', 'SUBSIDIO', 'TERCERO', 'CUARTO', 'F RESERVA', 'IESS', 'TOTAL A PAGAR SIN BL', 'PRE. QUIROGRAFARIO', 'EXT. CONYUGUE', 'DESC. PRESTAMO', 'MULTAS', 'EPPS', 'DESCUENTO DESAYUNO Y MERIENDA', 'PAGO DE MAS O DUPLICADOS', 'OTROS DESCUENTOS', 'AJUSTES / OTROS INGRESOS', 'LIQUIDO A RECIBIR', 'REDONDEADO'],
    ...rows.map(r => [r.ced, r.cia, r.pago, r.cuenta, 'SEMANA ' + NM.sem, r.hac, r.nom, r.estatus, ...r.dias.map(v => v ? r2(v) : ''), r2(r.total), r.nd, r.gan, r2(r.valGan), r2(r.ingreso), r2(r.basico), r2(r.subsidio), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.iess), r2(r.totalPagar), r2(N(r.mv['PREST. QUIROGRAFARIO'])), r2(N(r.mv['EXT. CONYUGE'])), r2(r.prest), r2(N(r.mv['MULTAS'])), r2(r.epp), r2(N(r.mv['COMEDOR (DESAYUNOS/MERIENDAS)'])), r2(N(r.mv['PAGO DE MAS / DUPLICADO'])), r2(r.movEg - N(r.mv['PREST. QUIROGRAFARIO']) - N(r.mv['EXT. CONYUGE']) - N(r.mv['MULTAS']) - N(r.mv['COMEDOR (DESAYUNOS/MERIENDAS)']) - N(r.mv['PAGO DE MAS / DUPLICADO'])), r2(r.movIn), r2(r.liquido), r.redondeado])], widths: [12, 10, 13, 13, 11, 16, 36] }]);
  $('#rsPrint').onclick = () => imprimirRoles(rows.map(r => rolSemanalHTML(r, R)), 'Roles semana ' + NM.sem);
  $$('#nmBody [data-rol]').forEach(b => b.onclick = () => { const r = rows.find(x => x.key === b.dataset.rol); imprimirRoles([rolSemanalHTML(r, R)], 'Rol ' + r.nom); });
  $$('#nmBody [data-pr]').forEach(a => a.onclick = e => { e.preventDefault(); irPrestamos(a.dataset.pr); });
  if ($('#rsClose')) $('#rsClose').onclick = async () => {
    if (negs.length && !await confirmar('Hay trabajadores con líquido negativo. ¿Cerrar de todos modos?')) return;
    { const ab = diasCampoAbiertos(R.ini, R.fin); if (ab.length && !await confirmar(`${ab.length} día(s) de campo tienen programa sin «Cierre de labores» (${ab.slice(0, 6).map(([f, h]) => fmtDate(f) + ' ' + h).join(', ')}${ab.length > 6 ? '…' : ''}). Esas labores NO se pagan hasta cerrarlos. ¿Cerrar la semana de todos modos?`)) return; }
    if (!await confirmar(`Se registrarán como pagadas las cuotas de préstamos y EPPs de la semana ${NM.sem} para todos los trabajadores (${all.length}).${txtPorAprobar(all)}\n\n¿Continuar?`)) return;
    const ap = [];
    for (const r of all) { r.pr.filter(o => !o.c.reg).forEach(o => { o.x.pagos = o.x.pagos || {}; o.x.pagos[key] = r2(o.c.v); ap.push({ t: 'P', id: o.x.id, v: o.c.v }); if (prestSaldo(o.x) <= 0.009) o.x.estado = 'LIQUIDADO'; }); r.ep.filter(o => !o.c.reg).forEach(o => { o.x.pagos = o.x.pagos || {}; o.x.pagos[key] = r2(o.c.v); ap.push({ t: 'E', id: o.x.id, v: o.c.v }); }); }
    DB.cierres[key] = { condLab: Object.fromEntries(laboresCampoList().map(t => [t.cod, condLabor(t.cod, R.ini)])), frecuencias: Object.fromEntries(CARGOS.map(c => [c, N(progCfg(c, R.ini).ciclo)])), fecha: new Date().toISOString(), aplicados: ap, liquido: r2(sum(all, r => r.liquido)), trabajadores: all.length, u: USR.usuario }; if (DB.aprobNomina['SEM|' + key]?.estado === 'DEVUELTA') delete DB.aprobNomina['SEM|' + key]; audit('Cierre de semana', `${key} · ${ap.length} cuotas · ${money(DB.cierres[key].liquido)}`); const rsp = crearRespaldo('SEMANAL', NM.anio, String(NM.sem), `Semana ${NM.sem} ${NM.anio}`, all.map(CAMPOS_RSP), { fechaPago: addDays(R.fin, 5) }); DB.cierres[key].respaldo = rsp.cod; save(); toast(`Semana ${NM.sem} cerrada · ${ap.length} cuotas aplicadas`); renderNomina();
  };
  if ($('#rsOpen')) $('#rsOpen').onclick = async () => { if (await reabrirSemanaRol(NM.anio, NM.sem)) renderNomina(); };
}
function rolSemanalHTML(r, R) {
  const line = (a, b) => b ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
  return `<div class="rol"><div class="rh"><b>${esc(DB.config.empresa)}</b> · ROL DE PAGO SEMANAL · Semana ${opInfo(R.ini).semana} (${fmtDate(R.ini)} al ${fmtDate(R.fin)})</div>
   <div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)} · ${esc(r.cia)} · ${esc(r.hac)} · ${r.estatus}</div>
   <table class="rd"><tr>${DIAS3.map(d => `<th>${d}</th>`).join('')}<th>Total</th></tr><tr>${r.dias.map(v => `<td>${v ? fmt(v) : ''}</td>`).join('')}<td><b>${fmt(r.total)}</b></td></tr></table>
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${line('Labores de la semana', r.total)}${line(`Días ganados (${r.gan})`, r.valGan)}<tr class="tt"><td>Ingreso semana</td><td class="n">${fmt(r.ingreso)}</td></tr>${line('  Sueldo básico', r.basico)}${line('  Subsidio', r.subsidio)}${line('  13ro', r.d13)}${line('  14to', r.d14)}${Object.entries(r.mv).filter(([t]) => TIPOS_MOV.ingreso.includes(t)).map(([t, v]) => line(t, v)).join('')}</table>
   <table><tr><th colspan="2">DESCUENTOS</th></tr>${line('Aporte personal IESS', r.iess)}${r.pr.map(o => line('Préstamo ' + (o.x.razon || '') + (o.c.todo ? ' (saldo pendiente)' : ''), o.c.v)).join('')}${r.ep.map(o => line('EPPs / uniformes', o.c.v)).join('')}${Object.entries(r.mv).filter(([t]) => TIPOS_MOV.egreso.includes(t)).map(([t, v]) => line(t, v)).join('')}<tr class="tt"><td>Total descuentos</td><td class="n">${fmt(r.iess + r.desc)}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(r.liquido)}</div>${r.prSaldo > 0.009 ? `<div style="font-size:11px">Saldo de préstamo después de este rol: $ ${fmt(r.prSaldo)}</div>` : ''}<div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
async function imprimirRoles(parts, title) {
  const w = await ventanaImpresion(title); if (!w) return;
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12px system-ui,Segoe UI,sans-serif;margin:16px;color:#111}.rol{border:1px solid #999;border-radius:6px;padding:10px 12px;margin-bottom:14px;page-break-inside:avoid}.rh{font-size:13px;border-bottom:1px solid #ccc;padding-bottom:4px;margin-bottom:6px}.rp{margin-bottom:6px}table{border-collapse:collapse;width:100%}td,th{padding:2px 6px;text-align:left}.n{text-align:right}.rd th,.rd td{border:1px solid #ddd;text-align:center}.cols{display:flex;gap:16px;margin-top:6px}.cols table{flex:1}.cols th{background:#eef3fa}.tt td{border-top:1px solid #999;font-weight:700}.liq{font-size:14px;font-weight:800;text-align:right;margin-top:6px}.firma{margin-top:22px;font-size:11px;color:#444}@media print{.rol:nth-child(2n){page-break-after:always}}</style></head><body>${parts.join('')}<script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}
function renderMensual() {
  const all = calcNominaMensual(NM.anio, NM.sIni, NM.sFin, { anticipos: NM.anticipos }), rows = filtrarNom(all);
  const R1 = weekRange(NM.anio, NM.sIni), R2 = weekRange(NM.anio, NM.sFin), T = k => sum(rows, r => r[k]);
  const egK = Object.keys(rows[0]?.eg || { 'APORTE PERSONAL IESS': 0 });
  const cols = [{h: 'Nómina', k: 'nomina'}, {h: 'CIA', k: 'cia'}, {h: 'C. costo', k: 'hac'}, {h: 'Cédula', k: 'ced'}, {h: 'Nombres', k: 'nom'}, {h: 'Estatus', k: 'estatus'}, {h: 'Sueldo', k: 'sueldo', n: 1}, {h: 'Horas', k: 'horas', n: 1}, {h: 'Días lab.', k: 'dias', n: 1, d: 0}, {h: 'Días lab. no pagados', html: r => r.diasNoPag ? `<span class="c-wa" title="Desde el ingreso real hasta el ingreso al sistema"><b>${r.diasNoPag}</b></span>` : ''}, {h: 'Sueldo básico', k: 'basico', n: 1}, {h: 'Diferencia', k: 'dif', n: 1}, {h: 'Sueldo reporteado', k: 'rep', n: 1}, {h: 'H. extras', k: 'he', n: 1}, {h: 'Bonific.', k: 'bon', n: 1}, {h: 'Subtotal aportable', k: 'aport', n: 1}, {h: 'Subsidio', k: 'subsidio', n: 1}, {h: 'Moviliz.', k: 'mov', n: 1}, {h: 'Aliment.', k: 'ali', n: 1}, {h: 'Reemb.', k: 'reem', n: 1}, {h: '13', k: 'd13', n: 1}, {h: '14', k: 'd14', n: 1}, {h: 'FR', k: 'fr', n: 1}, {h: 'Ajustes', k: 'aj', n: 1}, {h: 'Otros ing.', k: 'otrosI', n: 1}, {h: 'Total ingresos', k: 'totIng', n: 1}, ...egK.map(k => ({h: k, f: r => r.eg[k] || null, n: 1})), {h: 'Total egresos', k: 'totEg', n: 1}, {h: 'Líquido a recibir', html: r => `<b class="${r.liquido < -0.01 ? 'c-cr' : ''}">${fmt(r.liquido)}</b>`, n: 1}];
  const foot = ['TOTAL', '', '', '', rows.length + ' colaboradores', '', '', '', '', fmt0(T('diasNoPag')), fmt(T('basico')), fmt(T('dif')), fmt(T('rep')), fmt(T('he')), fmt(T('bon')), fmt(T('aport')), fmt(T('subsidio')), fmt(T('mov')), fmt(T('ali')), fmt(T('reem')), fmt(T('d13')), fmt(T('d14')), fmt(T('fr')), fmt(T('aj')), fmt(T('otrosI')), fmt(T('totIng')), ...egK.map(k => fmt(sum(rows, r => r.eg[k]))), fmt(T('totEg')), fmt(T('liquido'))];
  const patronal = sum(rows.filter(r => r.estatus === 'AFILIADO'), r => r.aport) * 0.1115;
  const mk = `MES|${NM.anio}|${NM.sIni}-${NM.sFin}`, wk = []; for (let s = NM.sIni; s <= NM.sFin; s++) wk.push([NM.anio, s]);
  const allVisM = all.filter(r => verAdmin() || r.nomina !== 'ADMINISTRATIVA');
  $('#nmBody').innerHTML = panelAprobNomina({ key: mk, label: `Nómina mensual semanas ${NM.sIni}-${NM.sFin}`, cerrada: null, weeks: wk, archivo: `MENSUAL SEM ${NM.sIni}-${NM.sFin} ${NM.anio}` }, allVisM, renderNomina) + `<div class="kpis"><div class="kpi"><div class="l">Periodo</div><div class="v">Sem ${NM.sIni}–${NM.sFin}</div><div class="d">${fmtDate(R1.ini)} al ${fmtDate(R2.fin)}</div></div>
   <div class="kpi"><div class="l">Colaboradores</div><div class="v">${fmt0(rows.length)}</div><div class="d">${rows.filter(r => r.nomina === 'OPERATIVA').length} operativa · ${rows.filter(r => r.nomina === 'ADMINISTRATIVA').length} administrativa</div></div>
   <div class="kpi"><div class="l">Total ingresos</div><div class="v">${money(T('totIng'))}</div><div class="d">aportable ${money(T('aport'))}</div></div>
   <div class="kpi"><div class="l">Aporte IESS personal / patronal</div><div class="v">${money(sum(rows, r => r.eg['APORTE PERSONAL IESS']))}</div><div class="d">patronal estimado 11,15%: ${money(patronal)}</div></div>
   <div class="kpi"><div class="l">Líquido a recibir</div><div class="v">${money(T('liquido'))}</div><div class="d">${NM.anticipos ? 'descontando pagos semanales como anticipo' : 'sin descontar pagos semanales'}</div></div></div>
  <div class="card"><div class="row noprint" style="margin-bottom:10px"><label class="small"><input type="checkbox" id="nmAnt" ${NM.anticipos ? 'checked' : ''}> Descontar los líquidos de los roles semanales como ANTICIPOS (operativa)</label><button class="btn" id="nmXls">Exportar nómina (Excel)</button><button class="btn" id="nmIess">Planilla IESS (Excel)</button></div>
  <div class="note">Fórmulas: Sueldo básico = sueldo/30 × días × horas · Reporteado = Σ ingresos semanales (operativa) · Subsidio = reporteado − básico − horas extras − 13 − 14 · 13 y FR = aportable/12 · 14 = SBU/12 × horas/30 × días (solo afiliados con la marca “en rol”) · IESS ${fmt(DB.config.iess * 100)}% del aportable (${fmt(DB.config.iessDirectivo * 100, 1)}% gerente/presidente). Días ≥ ${DB.config.diasMesCompleto} trabajados = 30.</div>
  ${tableHTML(cols, rows, {foot, h: 600})}</div>`;
  $('#nmAnt').onchange = e => { NM.anticipos = e.target.checked; renderNomina(); };
  $('#nmXls').onclick = () => XL.write(`NOMINA SEM ${NM.sIni}-${NM.sFin} ${NM.anio}.xlsx`, [{ name: 'NOMINA', rows: [['EMPRESA', 'NOMINA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'F. INGRESO', '13 ER', '14 TO', 'FR EN ROL', 'TIPO PAGO', '# CUENTA', 'DIAS LABORADOS', 'SUELDO BASICO', 'DIFERENCIA', 'SUELDO REPORTEADO', 'HORAS EXTRAS', 'BONIFICACION', 'SUB TOTAL APORTABLE', 'SUBSIDIOS VIVIENDA CS', 'MOVILIZACION', 'ALIMENTACION', 'REEMBOLSOS', '13', '14', 'FR', 'AJUSTES DE SUELDOS PENDIENTES', 'OTROS INGRESOS', 'TOTAL DE INGRESOS', ...egK, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'],
    ...rows.map(r => [r.cia, r.nomina, r.hac, r.p?.cargo || '', r.p?.subcargo || '', r.p?.contrato || '', r.horas, r.ced, r.nom, r.sueldo, fmtDate(r.p?.fIngreso), decFila(r, 'd13'), decFila(r, 'd14'), r.p?.fr || '', r.p?.tipoPago || '', r.p?.cuenta || '', r.dias, r2(r.basico), r2(r.dif), r2(r.rep), r2(r.he), r2(r.bon), r2(r.aport), r2(r.subsidio), r2(r.mov), r2(r.ali), r2(r.reem), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.aj), r2(r.otrosI), r2(r.totIng), ...egK.map(k => r2(r.eg[k] || 0)), r2(r.totEg), r2(r.liquido)])], widths: [11, 13, 18, 22, 20, 20, 6, 12, 36] }]);
  $('#nmIess').onclick = () => XL.write(`PLANILLA IESS SEM ${NM.sIni}-${NM.sFin}.xlsx`, [{ name: 'IESS', rows: [['N°', 'Cédula', 'Nombre', 'Empresa', 'Sueldo aportable', 'Días', 'Aporte personal', 'Aporte patronal (11,15%)', 'Total'], ...rows.filter(r => r.estatus === 'AFILIADO').map((r, i) => [i + 1, r.ced, r.nom, r.cia, r2(r.aport), r.dias, r2(r.eg['APORTE PERSONAL IESS']), r2(r.aport * 0.1115), r2(r.eg['APORTE PERSONAL IESS'] + r.aport * 0.1115)])], widths: [5, 12, 36, 12] }]);
}
function renderContratistas() {
  const R1 = weekRange(NM.anio, NM.sIni || NM.sem), R2 = weekRange(NM.anio, NM.sFin || NM.sem);
  const ini = NM.modo === 'contr' && NM.sem ? weekRange(NM.anio, NM.sem).ini : R1.ini, fin = NM.modo === 'contr' && NM.sem ? weekRange(NM.anio, NM.sem).fin : R2.fin;
  const L = laboresCosto(ini, fin).filter(l => esContratista(l.col));
  const G = [...groupBy(L, l => l.col + '|' + (l.ccPago || hacBase(l.hac)) + '|' + l.cod)].map(([k, ls]) => { const [col, hac, cod] = k.split('|'); return { col, hac, cod, lab: ls[0].lab, dias: uniq(ls.map(l => l.f)).length, pdias: uniq(ls.map(l => l.f + (l.ced || l.nom))).length, cant: sum(ls, l => l.cant), cajas: sum(ls, l => l.cajas), tot: sum(ls, l => l.tot) }; }).sort((a, b) => a.col.localeCompare(b.col) || a.hac.localeCompare(b.hac));
  const byC = [...groupBy(G, g => g.col)].map(([c, gs]) => ({ c, tot: sum(gs, g => g.tot), cant: sum(gs.filter(g => g.cod === 'CO02'), g => g.cant), cajas: sum(gs, g => g.cajas) }));
  $('#nmBody').innerHTML = `<div class="kpis">${byC.map(b => `<div class="kpi"><div class="l">${esc(b.c)}</div><div class="v">${money(b.tot)}</div><div class="d">${fmt0(b.cant)} racimos · ${fmt0(b.cajas)} cajas</div></div>`).join('') || '<div class="kpi"><div class="l">Sin labores de contratistas en la semana</div></div>'}</div>
  <div class="card"><h3>Liquidación de contratistas · semana ${NM.sem} (${fmtDate(ini)} al ${fmtDate(fin)})</h3><p class="sub">Para facturación: valores calculados con la tarifa de contratista registrada en cada labor.</p>
  ${tableHTML([{h: 'Contratista', k: 'col'}, {h: 'C. costo / hacienda', k: 'hac'}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Días', k: 'dias', n: 1, d: 0}, {h: 'Personas-día', k: 'pdias', n: 1, d: 0}, {h: 'Cantidad', k: 'cant', n: 1}, {h: 'Cajas', k: 'cajas', n: 1, d: 0}, {h: 'Total $', k: 'tot', n: 1}], G, {foot: ['TOTAL', '', '', '', '', fmt0(sum(G, g => g.pdias)), '', fmt0(sum(G, g => g.cajas)), fmt(sum(G, g => g.tot))]})}
  <button class="btn" id="ctXls" style="margin-top:10px">Exportar (Excel)</button></div>`;
  $('#ctXls').onclick = () => XL.write(`CONTRATISTAS SEM ${NM.sem}.xlsx`, [{ name: 'Contratistas', rows: [['Contratista', 'Hacienda', 'Código', 'Labor', 'Días', 'Personas-día', 'Cantidad', 'Cajas', 'Total'], ...G.map(g => [g.col, g.hac, g.cod, g.lab, g.dias, g.pdias, r2(g.cant), r2(g.cajas), r2(g.tot)])] }]);
}

/* ---------------- DESCUENTOS ---------------- */
const DC = { q: '', est: 'PENDIENTE' };
const dcBuscar = () => `<label class="f w2">Buscar<input type="search" id="dcQ" value="${esc(DC.q)}"></label>`;
const dcBind = () => { $('#dcQ').oninput = e => { DC.q = e.target.value; clearTimeout(DC._t); DC._t = setTimeout(() => { reArea(); const i = $('#dcQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); }; };
/* EPPs: las cuotas se aplican al cerrar la semana (los préstamos están en v_prestamos.js) */
function descEpps(B) {
  const key = keyOfDate(todayIso()), AR = areasOt(), q = x => AR.includes(areaDeCed(x.cedula)) && (!DC.q || norm(x.nombre + ' ' + x.cedula).includes(norm(DC.q)));
  const L = DB.epps.filter(e => verPersonaCed(e.cedula)).filter(q);
  B.innerHTML = `${dlPersonal()}<div class="card"><h3>Nuevo descuento de EPP / uniforme</h3><div class="row"><label class="f w2">Colaborador<input type="text" id="eW" list="dlPers"></label><label class="f w2">Detalle<input type="text" id="eD" placeholder="Botas, guantes, camiseta…"></label><label class="f">Valor<input type="number" id="eV" step="0.01"></label><label class="f">Cuotas<input type="number" id="eC" value="1" min="1" style="width:70px"></label><label class="f">Semana inicio<input type="number" id="eS" value="${+key.slice(5) + 1}" style="width:80px"></label><button class="btn pri" id="eAdd">Registrar</button></div></div>
  <div class="card"><div class="row" style="margin-bottom:10px">${dcBuscar()}<span class="small muted">Saldo pendiente: <b>${money(sum(DB.epps.filter(e => verPersonaCed(e.cedula) && AR.includes(areaDeCed(e.cedula))), e => Math.max(0, eppSaldo(e))))}</b></span></div>
  ${tableHTML([{h: 'Semana', k: 'semana'}, {h: 'Cédula', k: 'cedula'}, {h: 'Nombres', k: 'nombre'}, ...(AR.length > 1 ? [{h: 'Nómina', f: e => nomP(areaDeCed(e.cedula))}] : []), {h: 'Detalle', k: 'detalle'}, {h: 'Valor', k: 'valor', n: 1}, {h: 'Cuotas', k: 'cuotas', n: 1, d: 0}, {h: 'Pagado', f: e => sum(Object.values(e.pagos || {})), n: 1}, {h: 'Saldo', f: e => eppSaldo(e), n: 1}, {h: '', html: e => `<button class="btn sm dan" data-de="${e.id}">✕</button>`}], L, {h: 560})}</div>`;
  dcBind();
  $('#eAdd').onclick = () => { const w = pickPersona($('#eW').value), v = N($('#eV').value); if (!w || !(v > 0)) return toast('Indique colaborador y valor'); if (!AR.includes(areaDeCed(w.ced))) return toast('Es de la otra nómina: elíjala arriba'); const s = N($('#eS').value) || 1;
    DB.epps.unshift({ id: 'E' + Date.now(), semana: 'SEM ' + String(s).padStart(2, '0'), inicio: wkKey(+key.slice(0, 4), s), cedula: w.ced, nombre: w.nom, valor: v, cuotas: Math.max(1, N($('#eC').value)), detalle: $('#eD').value || 'EPP/UNIFORME', pagos: {} }); save(); toast('Descuento registrado'); reArea(); };
  $$('#anB [data-de]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar este descuento?')) return; DB.epps = DB.epps.filter(e => e.id !== b.dataset.de); save(); reArea(); });
}
function editPrestamo(p) {
  const ks = Object.keys(p.pagos || {}).sort();
  modal(`<h3>Préstamo · ${esc(p.nombre)}${p.cod ? ' · ' + esc(p.cod) : ''}</h3><div class="fgrid"><label class="f">Razón<input type="text" id="epR" value="${esc(p.razon)}"></label><label class="f">Valor<input type="number" id="epV" step="0.01" value="${p.valor}"></label><label class="f">Saldo inicial (saldo 2025)<input type="number" id="epSA" step="0.01" value="${p.saldoAnt}"></label><label class="f">Cuota<input type="number" id="epC" step="0.01" value="${p.cuota}"></label><label class="f">Frecuencia<select id="epF">${opts([{ v: '', l: 'Semanal' }, { v: 'MENSUAL', l: 'Mensual' }], p.frec === 'MENSUAL' ? 'MENSUAL' : '')}</select></label><label class="f">Inicio (AAAA-SS)<input type="text" id="epI" value="${esc(p.inicio || '')}" placeholder="2026-46"></label><label class="f">Estado<select id="epE">${opts(['PENDIENTE', 'LIQUIDADO'], p.estado)}</select></label></div>
   <h3 style="margin-top:14px">Calendario de cuotas</h3>${tablaCuotas(p)}
   <h3 style="margin-top:14px">Pagos registrados · saldo ${money(prestSaldo(p))}</h3><div class="tw" style="max-height:260px"><table class="t"><thead><tr><th>Semana</th><th class="n">Valor</th><th></th></tr></thead><tbody>${ks.map(k => `<tr><td>${k}</td><td class="n"><input type="number" step="0.01" class="epP" data-k="${k}" value="${p.pagos[k]}"></td><td><button class="btn sm dan" data-rk="${k}">✕</button></td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sin pagos</td></tr>'}</tbody></table></div>
   <div class="row" style="margin-top:8px"><label class="f">Semana (AAAA-SS)<input type="text" id="epNK" placeholder="2026-46"></label><label class="f">Valor<input type="number" id="epNV" step="0.01"></label><button class="btn" id="epNA">Agregar pago</button></div>
   <div class="row" style="margin-top:14px"><button class="btn pri" id="epOk">Guardar</button><button class="btn" onclick="closeModal()">Cerrar</button><button class="btn dan right" id="epDel">Eliminar préstamo</button></div>`, () => {
    $$('[data-rk]').forEach(b => b.onclick = () => { delete p.pagos[b.dataset.rk]; save(); editPrestamo(p); });
    $('#epNA').onclick = () => { const k = $('#epNK').value.trim(); if (!/^\d{4}-\d{2}$/.test(k)) return toast('Formato AAAA-SS'); p.pagos[k] = N($('#epNV').value); save(); editPrestamo(p); };
    $('#epOk').onclick = () => { p.razon = $('#epR').value; p.valor = N($('#epV').value); p.saldoAnt = N($('#epSA').value); p.cuota = N($('#epC').value); p.inicio = $('#epI').value.trim(); p.frec = $('#epF').value === 'MENSUAL' ? 'MENSUAL' : p.frec ? 'SEMANAL' : undefined; if (p.frec === undefined) delete p.frec; p.estado = $('#epE').value; $$('.epP').forEach(i => p.pagos[i.dataset.k] = N(i.value)); if (prestSaldo(p) <= 0.009) p.estado = 'LIQUIDADO'; save(); closeModal(); prRef(); };
    $('#epDel').onclick = async () => { if (!await confirmar('¿Eliminar el préstamo y su historial de pagos?')) return; DB.prestamos = DB.prestamos.filter(x => x !== p); save(); closeModal(); prRef(); };
  });
}
