/* =====================================================================
   ROLES ADMINISTRATIVOS · nómina mensual del personal administrativo
   (mes calendario, quincena como anticipo, novedades del mes, rol individual)
   Solo para perfiles con acceso a la nómina administrativa.
   ===================================================================== */
const RAD = { anio: 0, m: 0, sel: '' };
const EMPRESAS_ADM = ['VIESFRUT', 'FRUTESCA', 'XIMENA VITERI', 'RODRIGO VITERI', 'PRODUBAVI'];
function mesKeyRA(anio, m) { return `${anio}-${String(m).padStart(2, '0')}`; }
function calcRolesAdmin(anio, m, opt = {}) {
  const k = mesKeyRA(anio, m), H = opt.oficial === false || !DB.nomHist?.[k] ? null : histRows(k).filter(h => h.nomina === 'ADMINISTRATIVA');
  if (!H) return calcRolesAdminSis(anio, m);
  const S = new Map(calcRolesAdminSis(anio, m).map(r => [r.ced, r]));
  return H.map(h => { const s = S.get(h.ced), p = s?.p || IX.pByCed.get(h.ced) || { cedula: h.ced, nombre: h.nombre }, f = filaOficial(h, null);
    const ing = { 'SUELDO': f.basico, 'HORAS EXTRAS': f.he, 'BONIFICACION': f.bon, 'SUBSIDIOS': f.subsidio, 'MOVILIZACION': f.mov, 'ALIMENTACION': f.ali, 'REEMBOLSOS': f.reem, 'DECIMO TERCERO MENSUAL': f.d13, 'DECIMO CUARTO MENSUAL': f.d14, 'FONDOS DE RESERVA': f.fr, 'AJUSTES DE SUELDOS': f.aj, 'OTROS INGRESOS': f.otrosI };
    const eg = { ...f.eg }; if (eg.ANTICIPOS) { eg['ANTICIPO QUINCENA'] = eg.ANTICIPOS; delete eg.ANTICIPOS; }
    return { ced: h.ced, nom: h.nombre, p, cia: h.emp || 'VIESFRUT', cc: h.cc, cargo: h.cargo || p.cargo || '', depto: h.depto || '', estatus: esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL', sueldo: N(h.sueldo), horas: N(h.horas) || 1, dias: N(h.dias), aport: N(h.aport), ing, eg, totIng: N(h.totIng), totEg: N(h.totEg), liq: N(h.liq), quinOrigen: 'nómina entregada', mvL: s?.mvL || [], banco: h.tipoPago || p.tipoPago || '', cta: h.cuenta || p.cuenta || '', obs: '', oficial: true, dRol: { d13: h.d13, d14: h.d14 }, sis: s || null }; // mes entregado: la condición con la que se pagó
  }).sort((a, b) => EMPRESAS_ADM.indexOf(a.cia) - EMPRESAS_ADM.indexOf(b.cia) || String(a.cia).localeCompare(String(b.cia)) || a.nom.localeCompare(b.nom));
}
/* mes de 30 días: del día de ingreso al día de salida, ambos incluidos (sueldo y subsidio de vivienda) */
function diasMes30(p, anio, m) { const ini = ymd(anio, m, 1), fin = ymd(anio, m, diasMes(anio, m)), s = inicioServicio(p, p.fIngreso), x = p.fSalida || ''; if (s > fin || (x && x < ini)) return 0; const d1 = s > ini ? +s.slice(8) : 1, d2 = x && x < fin ? Math.min(30, +x.slice(8)) : 30; return Math.max(1, d2 - d1 + 1); }
function calcRolesAdminSis(anio, m) {
  const RV = respVig('ADMINISTRATIVA', anio, String(m)); if (RV?.roles) return RV.roles.map(r => ({ ...clon(r), p: IX.pByCed.get(r.ced) || { cedula: r.ced, nombre: r.nom }, cerrado: true })); // mes cerrado: los valores guardados, aunque cambie la ficha
  const C = DB.config, ini = ymd(anio, m, 1), fin = ymd(anio, m, diasMes(anio, m)), ov = DB.rolesAdm?.[mesKeyRA(anio, m)] || {};
  const corte = cortesDe(anio).find(c => c.m === m), weeks = []; if (corte) for (let s = corte.sIni; s <= corte.sFin; s++) weeks.push(s);
  const qVig = quinBase(anio, m), qCalc = new Map(calcQuincena(anio, m).map(r => [r.ced, r.liq]));
  const out = [];
  for (const p of DB.personal) {
    if (p.nomina !== 'ADMINISTRATIVA' || (p.estado === 'I' && !enUltimoRol(p, fin)) || (p.fSalida && p.fSalida < ini) || (p.fIngreso && p.fIngreso > fin)) continue;
    const o = ov[p.cedula] || {}, horas = N(p.horas) || 1, afil = esAfiliado(p);
    let dias = 30; if (p.fIngreso && p.fIngreso > ini) dias -= Math.round((isoToT(p.fIngreso) - isoToT(ini)) / DAY); if (p.fSalida && p.fSalida < fin) dias -= Math.round((isoToT(fin) - isoToT(p.fSalida)) / DAY);
    const sale = p.fSalida && p.fSalida <= fin ? p.fSalida : '', entra = inicioServicio(p, p.fIngreso);
    if (ini >= PROP_DESDE) dias = diasMes30(p, anio, m);
    dias = Math.max(0, Math.min(30, o.dias ?? dias));
    const mv = {}, mvL = DB.movimientos.filter(x => x.ced === p.cedula && x.fecha >= ini && x.fecha <= fin && !esAntBenef(x)).map(x => { const q = valorRol(x, p, anio, m, dias); return q.dias < 30 || Math.abs(q.v - N(x.valor)) > 0.004 ? { ...x, valor: q.v, obs: [obsRol(x), `$${fmt(q.mes)} mensual: ${q.dias} de 30 días del mes`].filter(Boolean).join(' · ') } : x; }); mvL.forEach(x => mv[x.tipo] = (mv[x.tipo] || 0) + N(x.valor)); // subsidio de vivienda y movilización fija: proporcional a los días
    const sueldo = N(p.sueldo) || C.sbu, basico = sueldo / 30 * dias * horas, he = N(mv['HORAS EXTRAS']), bon = N(mv['BONIFICACION']), aport = basico + he + bon;
    const d13 = decEnRol(p, 'd13') ? aport / 12 : 0, d14 = decEnRol(p, 'd14') ? C.sbu / 12 * horas / 30 * dias : 0, fr = afil && p.fr === 'SI' ? aport / 12 : 0;
    const ing = { 'SUELDO': basico, 'HORAS EXTRAS': he, 'BONIFICACION': bon, 'SUBSIDIOS': N(mv[TIPO_SUBS]), 'MOVILIZACION': N(mv['MOVILIZACION']), 'ALIMENTACION': N(mv['ALIMENTACION']), 'REEMBOLSOS': N(mv['REEMBOLSOS']), 'DECIMO TERCERO MENSUAL': d13, 'DECIMO CUARTO MENSUAL': d14, 'FONDOS DE RESERVA': fr, 'AJUSTES DE SUELDOS': N(mv['AJUSTES DE SUELDOS PENDIENTES']), 'OTROS INGRESOS': N(mv['OTROS INGRESOS']) };
    const directivo = esDirectivo(p), iess = afil ? aport * (directivo ? C.iessDirectivo : C.iess) : 0;
    const prest = sum(weeks, s => sum(DB.prestamos.filter(x => x.cedula === p.cedula), x => prestCuota(x, wkKey(anio, s)).v));
    const epp = sum(weeks, s => sum(DB.epps.filter(x => x.cedula === p.cedula), x => eppCuota(x, wkKey(anio, s)).v));
    const quin = o.quincena ?? (qVig ? N(qVig.filas.find(f => f.ced === p.cedula)?.liq) : ini < PROP_DESDE || !corte?.qPago ? N(qCalc.get(p.cedula)) : entra > corte.qPago || (sale && sale < corte.qPago) ? 0 : N(qCalc.get(p.cedula))); // solo descuenta la quincena a quien estaba en la empresa el día de su pago
    const eg = { 'APORTE PERSONAL IESS': iess, 'ANTICIPO QUINCENA': quin, 'PRESTAMOS EMPRESARIALES': prest, 'EPPs Y UNIFORMES': epp };
    for (const t of [...TIPOS_MOV.egreso, ...TIPOS_ADM_EG]) if (mv[t]) eg[t] = (eg[t] || 0) + mv[t];
    const totIng = r2(sum(Object.values(ing))), totEg = r2(sum(Object.values(eg)));
    out.push({ ced: p.cedula, nom: p.nombre, p, cia: p.empresa || 'VIESFRUT', cc: p.cc || '', cargo: p.cargo || '', depto: p.depto || '', estatus: afil ? 'AFILIADO' : 'EVENTUAL', sueldo, horas, dias, aport, ing, eg, totIng, totEg, liq: r2(totIng - totEg), quinOrigen: o.quincena != null ? 'manual' : qVig ? (qVig.estado === 'VIGENTE' ? 'cerrada' : 'guardada en el cierre reabierto') : 'calculada', mvL, banco: p.tipoPago || '', cta: p.cuenta || '', obs: o.obs || '' });
  }
  return out.sort((a, b) => EMPRESAS_ADM.indexOf(a.cia) - EMPRESAS_ADM.indexOf(b.cia) || a.cia.localeCompare(b.cia) || a.nom.localeCompare(b.nom));
}
/* Hoja «ADMINISTRATIVO» con el formato de Compensación y Remuneraciones (mismas columnas visibles, orden y títulos).
   [título, ancho, color, valor(r), estilo] · los conceptos sin columna propia van a OTROS INGRESOS / OTROS DESCUENTOS para que el total cuadre */
const RA_ING = { 'SUELDO': 'SUELDO BASICO', 'HORAS EXTRAS': 'HORAS EXTRAS', 'BONIFICACION': 'BONIFICACION', 'SUBSIDIOS': 'SUBSIDIOS VIVIENDA CS', 'MOVILIZACION': 'MOVILIZACION', 'ALIMENTACION': 'ALIMENTACION', 'REEMBOLSOS': 'REEMBOLSOS', 'DECIMO TERCERO MENSUAL': 13, 'DECIMO CUARTO MENSUAL': 14, 'FONDOS DE RESERVA': 'FR', 'AJUSTES DE SUELDOS': 'AJUSTES DE SUELDOS PENDIENTES' };
const RA_EGR = { 'APORTE PERSONAL IESS': 'APORTE PERSONAL IESS', 'DCTO BAJA PRODUCCION': 'DCTO DE SUELDO POR BAJA PRODUCCION DEBIDO A LA GUERRA', 'EXT. CONYUGE': 'EXT CONYUGE', 'PENSION ALIMENTICIA': 'PENSION ALIMENTICIA', 'IMP. A LA RENTA': 'IMP. A LA RENTA', 'PREST. QUIROGRAFARIO': 'PREST. QUIROGRAFARIO', 'PREST. HIPOTECARIO': 'PREST. HIPOTECARIOS', 'PRESTAMOS EMPRESARIALES': 'PRESTAMOS EMPRESARIALES', 'EPPs Y UNIFORMES': 'EPPS', 'MULTAS': 'MULTAS', 'DIAS NO LABORADOS': 'DIAS NO LABORADOS', 'FALTA INJUSTIFICADA': 'FALTA INJUSTIFICADA', 'ANTICIPO QUINCENA': 'ANTICIPOS', 'ANTICIPOS': 'ANTICIPOS', 'SUBSIDIO IESS': 'SUBSIDIO IESS', 'COMEDOR': 'COMEDOR', 'COMEDOR (DESAYUNOS/MERIENDAS)': 'COMEDOR', 'PAGO DE MAS': 'PAGO DE MAS', 'PAGO DE MAS / DUPLICADO': 'PAGO DE MAS' };
const RA_COLS = [['EMPRESA', 15.7, 'gris', r => r.cia], ['NOMINA', 18, 'gris', () => 'ADMINISTRATIVA'], ['CENTRO DE COSTO', 22.3, 'gris', r => r.cc], ['CARGO', 36.3, 'gris', r => r.cargo], ['SUB CARGO', 36.3, 'gris', r => r.p.subcargo], ['CARGO FINCA ', 9.7, 'gris', r => r.p.cargoFinca], ['DEPARTAMENTO', 9.7, 'gris', r => r.depto], ['TIPO CONTRATO', 24, 'gris', r => r.p.contrato], ['HORAS', 9.7, 'gris', r => r.horas], ['CEDULA', 12.4, 'gris', r => String(r.ced)], ['NOMBRES', 40.7, 'gris', r => r.nom], ['SUELDO', 11, 'gris', r => r.sueldo, 'money'], ['GENERO', 9.7, 'gris', r => r.p.genero],
  ['F. INGRESO', 12.3, 'gris', r => r.p.fIngreso ? dXL(r.p.fIngreso) : '', 'fecha'], ['F. SALIDA', 12.3, 'gris', r => r.p.fSalida ? dXL(r.p.fSalida) : '', 'fecha'], ['13 ER EN ROL', 9.7, 'gris', r => decFila(r, 'd13') || 'NO'], ['14 TO EN ROL', 9.7, 'gris', r => decFila(r, 'd14') || 'NO'], ['FR EN ROL', 9.7, 'gris', r => r.p.fr || 'NO'], ['TIPO PAGO', 15.3, 'gris', r => r.banco], ['# CUENTA', 13, 'gris', r => r.cta && r.cta !== '0' ? String(r.cta) : ''],
  ['DIAS LABORADOS', 9.7, 'azul', r => r.dias], ['DIAS REPORTADOS IESS', 12.3, 'cafe', null, 'ent'], ['EMPAQUE', 9.3, 'cafe'], ['SUELDO BASICO', 12.3, 'azul'], ['DIFERENCA', 9.7, 'azul'], ['SUELDO REPORTEADO', 9.7, 'azul'], ['HORAS EXTRAS', 9.7, 'azul2'], ['BONIFICACION', 9.7, 'amar'], ['SUBTOTAL APORTABLE', 9.7, 'azul'], ['SUBSIDIOS VIVIENDA CS', 12.1, 'azul'], ['OTROS SUBISIDIOS  13TO', 12.1, 'azul'], ['MOVILIZACION', 9.7, 'azul2'], ['ALIMENTACION', 9.7, 'amar'], ['REEMBOLSOS', 9.7, 'amar'], [13, 9.7, 'azul'], [14, 9.7, 'azul'], ['FR', 9.7, 'azul'], ['AJUSTES DE SUELDOS PENDIENTES', 12.1, 'azul'], ['OTROS INGRESOS', 9.7, 'azul2'], ['TOTAL DE INGRESOS', 10.5, 'azul'],
  ['APORTE PERSONAL IESS', 9.7, 'verde'], ['DCTO DE SUELDO POR BAJA PRODUCCION DEBIDO A LA GUERRA', 11, 'verde'], ['aporte iess descontado', 9.7, 'plomo'], ['EXT CONYUGE', 9.7, 'amar'], ['PENSION ALIMENTICIA', 9.7, 'amar'], ['IMP. A LA RENTA', 9.7, 'amar'], ['PREST. QUIROGRAFARIO', 9.7, 'amar'], ['PREST. HIPOTECARIOS', 9.7, 'amar'], ['PRESTAMOS EMPRESARIALES', 9.7, 'amar'], ['EPPS', 9.7, 'amar'], ['MULTAS', 9.7, 'amar'], ['DIAS NO LABORADOS', 9.7, 'verde2'], ['FALTA INJUSTIFICADA', 9.7, 'verde2'], ['ANTICIPOS', 10.3, 'amar'], ['SUBSIDIO IESS', 9.7, 'amar'], ['COMEDOR', 9.7, 'amar'], ['OTROS DESCUENTOS', 9.7, 'amar'], ['PAGO DE MAS', 9.7, 'amar'], ['TOTAL EGRESOS', 10.5, 'verde'], ['LIQUIDO A RECIBIR', 10.5, 'cafe'], ['ESTADO', 9.7, 'verde', r => r.p.estado || 'A']];
function hojaRolAdmin(L, anio, m) {
  const ix = new Map(RA_COLS.map((c, i) => [c[0], i])), col = h => XL.colName(ix.get(h)), r6 = v => Math.round(N(v) * 1e6) / 1e6, n = RA_COLS.length, fila = () => Array(n).fill(null), H = 7, R = [...L].sort((a, b) => String(a.nom).localeCompare(String(b.nom)));
  const ING = ['OTROS INGRESOS', 'FR', 14, 13, 'REEMBOLSOS', 'ALIMENTACION', 'MOVILIZACION', 'OTROS SUBISIDIOS  13TO', 'SUBSIDIOS VIVIENDA CS', 'SUBTOTAL APORTABLE', 'AJUSTES DE SUELDOS PENDIENTES'], i0 = ix.get('SUELDO BASICO'), i1 = ix.get('TOTAL DE INGRESOS'), e0 = ix.get('APORTE PERSONAL IESS'), e1 = ix.get('TOTAL EGRESOS'), CERO = new Set([13, 14, 'FR', 'SUELDO BASICO', 'APORTE PERSONAL IESS']);
  const EGR = RA_COLS.slice(e0, e1).map(c => c[0]).filter(h => h !== 'aporte iess descontado');
  const datos = R.map((r, j) => { const f = H + 1 + j, V = {}, pon = (h, v) => { V[h] = r6(N(V[h]) + N(v)); };
    for (const [k, v] of Object.entries(r.ing)) pon(RA_ING[k] || 'OTROS INGRESOS', v); for (const [k, v] of Object.entries(r.eg)) pon(RA_EGR[k] || 'OTROS DESCUENTOS', v);
    const ap = r6(N(V['SUELDO BASICO']) + N(V['HORAS EXTRAS']) + N(V['BONIFICACION'])), ti = r6(ap + sum(ING.filter(h => h !== 'SUBTOTAL APORTABLE'), h => N(V[h]))), te = r6(sum(EGR, h => N(V[h])));
    const cuadra = Math.abs(ap - N(r.aport)) < 0.02 && Math.abs(ti - r.totIng) < 0.02 && Math.abs(te - r.totEg) < 0.02, s = XS.num, F = (fx, v) => cuadra ? { f: fx, v, s } : { v, s }; // si la nómina entregada no suma igual, se respeta su total
    return RA_COLS.map(([h, , , g, st]) => { if (g) { const v = g(r); return { v: v ?? '', s: XS[st || 'texto'] }; }
      if (h === 'DIAS REPORTADOS IESS') return { f: `${col('DIAS LABORADOS')}${f}*${col('HORAS')}${f}`, v: r6(r.dias * r.horas), s: XS.ent };
      if (h === 'SUELDO BASICO' && Math.abs(N(r.sueldo) / 30 * N(r.dias) * N(r.horas) - N(V[h])) < 0.01) return { f: `${col('SUELDO')}${f}/30*${col('DIAS LABORADOS')}${f}*${col('HORAS')}${f}`, v: N(V[h]), s }; // sueldo ÷ 30 × días × jornada
      if (h === 'SUBTOTAL APORTABLE') return F(`${col('BONIFICACION')}${f}+${col('HORAS EXTRAS')}${f}+${col('SUELDO BASICO')}${f}`, cuadra ? ap : N(r.aport));
      if (h === 'TOTAL DE INGRESOS') return F(ING.map(x => col(x) + f).join('+'), cuadra ? ti : r.totIng);
      if (h === 'TOTAL EGRESOS') return F(EGR.map(x => col(x) + f).join('+'), cuadra ? te : r.totEg);
      if (h === 'LIQUIDO A RECIBIR') return F(`${col('TOTAL DE INGRESOS')}${f}-${col('TOTAL EGRESOS')}${f}`, cuadra ? r6(ti - te) : r.liq);
      return { v: V[h] || (CERO.has(h) ? 0 : ''), s }; }); });
  const f1 = fila(), f2 = fila(), f3 = fila(), f4 = fila(), f5 = fila(), f6 = fila(), fin = H + Math.max(1, R.length), ult = `${anio}-${String(m).padStart(2, '0')}-${String(diasMes(anio, m)).padStart(2, '0')}`;
  f1[1] = { v: GRUPO_CORP, s: XS.titulo }; f2[1] = { v: 'NOMINA ADMINISTRATIVA', s: XS.subt }; f3[1] = { v: `${MESES[m - 1].toUpperCase()} DEL ${anio}`, s: XS.subt };
  f4[ix.get('TIPO PAGO')] = { v: 'FECHA DE FDM', s: XS.etq }; f4[ix.get('# CUENTA')] = { v: dXL(ult), s: XS.etqF };
  for (let i = ix.get('DIAS REPORTADOS IESS'); i <= ix.get('LIQUIDO A RECIBIR'); i++) { const c = XL.colName(i); f5[i] = { f: `SUBTOTAL(109,${c}${H + 1}:${c}${fin})`, v: r6(sum(datos, d => N(typeof d[i].v === 'number' ? d[i].v : 0))), s: XS.suma }; }
  for (let i = i0; i <= i1; i++) f6[i] = { v: i === i0 ? 'INGRESOS' : '', s: XS.gIng }; for (let i = e0; i <= e1; i++) f6[i] = { v: i === e0 ? 'EGRESOS' : '', s: XS.gEgr };
  return { name: 'ADMINISTRATIVO', rows: [f1, f2, f3, f4, f5, f6, RA_COLS.map(c => ({ v: c[0], s: XS['h_' + c[2]] })), ...datos], widths: RA_COLS.map(c => c[1]), heights: { 0: 61.5, 1: 26.25, 2: 26.25, 3: 15.75, 5: 23.25, 6: 114.75 }, merges: [`${XL.colName(i0)}6:${XL.colName(i1)}6`, `${XL.colName(e0)}6:${XL.colName(e1)}6`], headerRow: H, sinPanel: true, zoom: 85, landscape: true };
}
function rolAdminHTML(r, anio, m) {
  const det = k => { const D = uniq((r.mvL || []).filter(x => x.tipo === k).map(x => x.det || x.obs).filter(Boolean)); return D.length ? ` (${D.join(', ').toLowerCase()})` : ''; }; // detalle de «otros»
  const ln = (a, b) => Math.abs(b) > 0.004 ? `<tr><td>${esc(a)}${/^OTROS/.test(a) ? `<span class="small">${esc(det(a))}</span>` : ''}</td><td class="n">${fmt(b)}</td></tr>` : '';
  return `<div class="rol"><div class="rh"><b>${esc(r.cia === 'VIESFRUT' ? DB.config.empresa : r.cia)}</b> · ROL DE PAGOS · ${MESES[m - 1].toUpperCase()} ${anio}</div>
   <div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)}<br>${esc(r.cargo)}${r.cc ? ' · ' + esc(r.cc) : ''} · ${r.estatus} · Sueldo ${money(r.sueldo)}${r.horas !== 1 ? ' · jornada ' + fmt(r.horas, 2) : ''} · Días ${r.dias}</div>
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${Object.entries(r.ing).map(([k, v]) => ln(k, v)).join('')}<tr class="tt"><td>Total ingresos</td><td class="n">${fmt(r.totIng)}</td></tr></table>
   <table><tr><th colspan="2">DESCUENTOS</th></tr>${Object.entries(r.eg).map(([k, v]) => ln(k, v)).join('')}<tr class="tt"><td>Total descuentos</td><td class="n">${fmt(r.totEg)}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(r.liq)}</div><div class="small">Forma de pago: ${esc(r.banco || '—')}${r.cta ? ' · Cta. ' + esc(r.cta) : ''}</div>
   <div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
function renderRolesAdmin(cont) {
  if (!verAdmin()) { cont.innerHTML = '<div class="note">Solo el personal autorizado puede ver la nómina administrativa.</div>'; return; }
  if (!RAD.anio) { const t = todayIso(); RAD.anio = +t.slice(0, 4); RAD.m = +t.slice(5, 7); }
  const anios = uniq([...DB.calendario.map(c => c.anio), RAD.anio]).sort();
  const all = calcRolesAdmin(RAD.anio, RAD.m); let rows = all, porCia = []; /* rows = lo filtrado en la tabla; el cierre siempre usa all */
  const T = f => sum(rows, f), R = respVig('ADMINISTRATIVA', RAD.anio, String(RAD.m));
  const egK = uniq(all.flatMap(r => Object.keys(r.eg).filter(k => r.eg[k]))), ingK = uniq(all.flatMap(r => Object.keys(r.ing).filter(k => r.ing[k])));
  const calcCia = () => [...groupBy(rows, r => r.cia)].map(([c, ls]) => ({ c, n: ls.length, ing: sum(ls, r => r.totIng), eg: sum(ls, r => r.totEg), liq: sum(ls, r => r.liq) }));
  cont.innerHTML = `<div class="card noprint"><div class="row"><label class="f">Año<select id="raA">${opts(anios, RAD.anio)}</select></label><label class="f">Mes<select id="raM">${opts(MESES.map((x, i) => ({ v: i + 1, l: x })), RAD.m)}</select></label></div></div>
  <div class="kpis" id="raK"></div>
  <div class="card"><h3>Resumen por empresa</h3><div id="raRes"></div>
   <p class="small muted">Ximena Viteri y Rodrigo Viteri se registran contablemente en VIESFRUT como servicios prestados de personal eventual.</p></div>
  ${all.some(r => r.oficial) ? '<div class="note">Mes ya pagado: se muestran los valores de la nómina administrativa entregada (Compensación y Remuneraciones). Las novedades nuevas se registran en el mes abierto.</div>' : ''}
  ${avisoRubros(RAD.anio, RAD.m, 'ADMINISTRATIVA')}${avisoNuevos(RAD.anio, RAD.m)}${avisoMixtos(mixtosMes(RAD.anio, RAD.m))}
  <div class="card"><div class="row noprint" style="margin-bottom:10px"><button class="btn pri" id="raPrint">Imprimir roles</button><button class="btn" id="raPdf">Nómina en PDF con firmas</button><button class="btn" id="raAna">Nómina para análisis (Excel)</button><button class="btn" id="raXls">Formato Compensación (Excel)</button>
   ${R ? `<span class="pill ok">🔒 MES CERRADO · ${esc(R.cod)}</span>${puedeReabrir(R) ? '<button class="btn dan" id="raOpen">Reabrir mes</button>' : ''}` : '<button class="btn pri" id="raClose">Cerrar mes y guardar respaldo</button>'}<button class="btn" id="raBan">🏦 Cargas bancarias</button></div>
   <div class="note">Mes calendario: sueldo ÷ 30 × días × jornada. La quincena se descuenta como anticipo (la cerrada en Cierres; si no está cerrada se usa la calculada al ${fmt0((DB.config.quincenaPct ?? 0.5) * 100)}%). Las novedades del mes (horas extras, bonos, multas, etc.) se registran con «＋» en cada colaborador y quedan en Otros ingresos y descuentos, donde también se cargan por Excel.</div>
   <div id="raT"></div></div>`;
  const COLS = [{ h: 'Empresa', k: 'cia' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', fv: r => nomP(r.nom), html: r => `<a href="#" data-rv="${esc(r.ced)}">${esc(nomP(r.nom))}</a>${(t => t ? `<div class="small c-wa">${t}: ${r.dias} días</div>` : '')(altaBaja(r.p, RAD.anio, RAD.m))}` }, { h: 'Cargo', k: 'cargo' }, { h: 'C. costo', k: 'cc' }, { h: 'Estatus', k: 'estatus' }, { h: 'Sueldo', k: 'sueldo', n: 1 }, { h: 'Días', k: 'dias', n: 1, d: 0 },
     ...ingK.map(k => ({ h: k === 'SUELDO' ? 'Sueldo del mes' : nomP(k), f: r => r.ing[k] || null, n: 1 })), { h: 'Total ingresos', k: 'totIng', n: 1 }, ...egK.map(k => ({ h: nomP(k), f: r => r.eg[k] || null, n: 1 })), { h: 'Total desc.', k: 'totEg', n: 1 },
     { h: 'Líquido', fv: r => r.liq, html: r => `<b class="${r.liq < -0.01 ? 'c-cr' : ''}">${fmt(r.liq)}</b>`, n: 1 }, { h: 'Pago', k: 'banco' }, { h: '', html: r => `<button class="btn sm noprint" data-rn="${esc(r.ced)}" title="Registrar novedad del mes">＋</button> <button class="btn sm noprint" data-rp="${esc(r.ced)}" title="Imprimir rol">🖨</button>` }];
  const pintar = () => { porCia = calcCia();
    $('#raK').innerHTML = `<div class="kpi"><div class="l">${MESES[RAD.m - 1]} ${RAD.anio}</div><div class="v">${fmt0(rows.length)}</div><div class="d">colaboradores administrativos</div></div>
   <div class="kpi"><div class="l">Total ingresos</div><div class="v">${money(T(r => r.totIng))}</div><div class="d">aportable ${money(T(r => r.aport))}</div></div>
   <div class="kpi"><div class="l">Descuentos</div><div class="v">${money(T(r => r.totEg))}</div><div class="d">IESS ${money(T(r => r.eg['APORTE PERSONAL IESS']))} · quincena ${money(T(r => r.eg['ANTICIPO QUINCENA']))}</div></div>
   <div class="kpi ${R ? '' : 'hi'}"><div class="l">Líquido fin de mes</div><div class="v">${money(T(r => r.liq))}</div><div class="d">${R ? 'Cerrado · ' + esc(R.cod) : 'Abierto'}</div></div>`;
    $('#raRes').innerHTML = tableHTML([{ h: 'Empresa', k: 'c' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Ingresos', k: 'ing', n: 1 }, { h: 'Descuentos', k: 'eg', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], porCia, { foot: ['TOTAL', fmt0(rows.length), fmt(T(r => r.totIng)), fmt(T(r => r.totEg)), fmt(T(r => r.liq))] }); };
  tablaFiltros($('#raT'), 'roles', COLS, all, { h: 560, ph: 'Nombre, cédula, cargo, centro de costo…', alCambiar: (v, hay) => { rows = v; pintar(); $('#raPrint').textContent = `Imprimir roles (${v.length})`; ['#raPrint', '#raXls', '#raPdf', '#raAna'].forEach(q => $(q).disabled = !v.length); const fl = hay ? `, filtrado (${v.length})` : ''; $('#raXls').textContent = 'Formato Compensación (Excel)' + fl; $('#raAna').textContent = 'Nómina para análisis (Excel)' + fl; $('#raPdf').textContent = 'Nómina en PDF con firmas' + fl; } });
  const rr = () => renderRolesAdmin(cont), byCed = c => all.find(r => r.ced === c);
  $('#raA').onchange = e => { RAD.anio = +e.target.value; rr(); }; $('#raM').onchange = e => { RAD.m = +e.target.value; rr(); };
  $('#raPrint').onclick = () => imprimirRoles(rows.map(r => rolAdminHTML(r, RAD.anio, RAD.m)), `ROLES ADMINISTRATIVOS ${MESES[RAD.m - 1]} ${RAD.anio}`);
  $$('[data-rp]', cont).forEach(b => b.onclick = () => { const r = byCed(b.dataset.rp); imprimirRoles([rolAdminHTML(r, RAD.anio, RAD.m)], `ROL ${r.nom} ${MESES[RAD.m - 1]} ${RAD.anio}`); });
  $$('[data-rv]', cont).forEach(a => a.onclick = e => { e.preventDefault(); verRolAdmin(byCed(a.dataset.rv), rr); });
  $$('[data-rn]', cont).forEach(b => b.onclick = () => novedadRolAdmin(byCed(b.dataset.rn), rr));
  $('#raAna').onclick = () => nomAdmExcel(rows, RAD.anio, RAD.m, rows.length < all.length); $('#raPdf').onclick = () => nomAdmPdf(rows, RAD.anio, RAD.m, rows.length < all.length);
  $('#raXls').onclick = () => XL.write(`${String(RAD.m).padStart(2, '0')} NOMINA ADMINISTRATIVA ${MESES[RAD.m - 1].toUpperCase()} ${RAD.anio}.xlsx`, [hojaRolAdmin(rows, RAD.anio, RAD.m),
    { name: 'RESUMEN', rows: [['EMPRESA', 'PERSONAS', 'INGRESOS', 'DESCUENTOS', 'LIQUIDO'], ...porCia.map(x => [x.c, x.n, r2(x.ing), r2(x.eg), r2(x.liq)])], widths: [18, 10, 12, 12, 12] },
    { name: 'DETALLE DE RUBROS', rows: [['CEDULA', 'NOMBRES', 'CLASE', 'RUBRO', 'COLUMNA EN LA NOMINA', 'VALOR', 'ORIGEN', 'OBSERVACION'], ...rows.flatMap(r => r.mvL.map(x => [r.ced, r.nom, x.clase === 'ingreso' ? 'INGRESO' : 'DESCUENTO', rubDe(x), x.tipo, N(x.valor), (SRC_LBL[x.src] || SRC_LBL.MANUAL).toUpperCase(), x.obs || '']))], widths: [12, 36, 12, 30, 30, 11, 14, 46] }]);
  bindAvisoRubros(cont, rr); bindNuevos(cont); $('#raBan').onclick = () => { CB.pago = 'ADM-FDM'; AD.tabs.ADMINISTRATIVA = 'cargas'; reArea(); navPush(); };
  if ($('#raOpen')) $('#raOpen').onclick = () => reabrirRespaldo(R, rr);
  if ($('#raClose')) $('#raClose').onclick = async () => { if (!respVig('QUINCENA', RAD.anio, String(RAD.m)) && !await confirmar(`La quincena de ${MESES[RAD.m - 1]} no está cerrada: se descontarían valores que aún pueden cambiar. Lo recomendable es cerrarla primero en la pestaña Quincena.\n\n¿Continuar con el cierre del mes de todos modos?`)) return; const pl = estadoRub(RAD.anio, RAD.m, 'ADMINISTRATIVA').bloq ? { n: 0 } : planRubros(RAD.anio, RAD.m, 'ADMINISTRATIVA'); if (pl.n && await dialogo({ msg: `Antes de cerrar: ${txtPlan(pl)} (fijos, cuotas y movilización).\n\n¿Incorporarlos ahora? Después revise los totales y vuelva a pulsar «Cerrar mes».`, ok: 'Incorporar y revisar', cancel: 'Cerrar sin ellos' })) { aplicarPlan(RAD.anio, RAD.m, 'ADMINISTRATIVA'); toast('Rubros incorporados: revise los totales y cierre el mes', 5000); return rr(); }
    if (!await confirmar(`Cerrar la nómina administrativa de ${MESES[RAD.m - 1]} ${RAD.anio}: ${all.length} colaboradores · líquido ${money(sum(all, r => r.liq))}. Se guarda un respaldo con el detalle.${(n => n ? `\n\nAtención: ${n} colaborador(es) nuevo(s) sin movilización asignada.` : '')(nuevosSinMov(RAD.anio, RAD.m).length)}${(L => L.length ? `\n\nAtención: ${L.length} cuota(s) de préstamo por aprobar (${money(sum(L, o => o.pend))}). No se descuentan si cierra ahora.` : '')(cuotasMes(RAD.anio, RAD.m, ['ADMINISTRATIVA']).filter(o => o.pend > 0))}`)) return;
    const ant = respVig('ADMINISTRATIVA', RAD.anio, String(RAD.m)), R2 = crearRespaldo('ADMINISTRATIVA', RAD.anio, String(RAD.m), `Nómina administrativa ${MESES[RAD.m - 1]} ${RAD.anio}`, all.map(r => ({ ced: r.ced, nom: r.nom, cia: r.cia, cc: r.cc, nomina: 'ADMINISTRATIVA', dias: r.dias, ing: r.totIng, eg: r.totEg, liq: r.liq, banco: r.banco, cta: r.cta, det: { ...r.ing, ...Object.fromEntries(Object.entries(r.eg).map(([k, v]) => ['(-) ' + k, v])) } })));
    R2.roles = all.map(({ p, sis, ...r }) => clon(r)); R2.prest = [...(ant?.prest || []), ...asentarPrestMes(RAD.anio, RAD.m)]; cbAuto('ADM-FDM', RAD.anio, RAD.m); try { await saveNow(); } catch (e) { console.warn(e); } if (await enNube(R2.id)) toast('Mes cerrado: ' + R2.cod); else await avisar(`El mes se cerró en este equipo (${R2.cod}), pero no se pudo confirmar que quedara guardado en la base. No cierre el sistema y revise su conexión.`); rr(); };
}
function verRolAdmin(r, done) {
  const ov = (DB.rolesAdm = DB.rolesAdm || {})[mesKeyRA(RAD.anio, RAD.m)] = DB.rolesAdm[mesKeyRA(RAD.anio, RAD.m)] || {}, o = ov[r.ced] || {};
  modal(`<h3>Rol de ${esc(nomP(r.nom))} · ${MESES[RAD.m - 1]} ${RAD.anio}</h3>${rolAdminHTML(r, RAD.anio, RAD.m)}
   <div class="row" style="margin-top:10px"><label class="f">Días a pagar<input type="number" id="rvD" min="0" max="30" value="${r.dias}"></label><label class="f">Quincena descontada<input type="number" id="rvQ" step="0.01" ${reabreAdm() ? '' : 'disabled title="Solo el superadministrador o la Gerencia de Talento Humano"'} value="${r2(r.eg['ANTICIPO QUINCENA'] || 0)}"></label><span class="small muted">Quincena: ${r.quinOrigen}</span></div>
   ${r.mvL.length ? `<h4 style="margin-top:10px">Novedades del mes</h4>${tableHTML([{ h: 'Fecha', f: x => fmtDate(x.fecha) }, { h: 'Rubro', f: rubDe }, { h: 'Origen', f: x => SRC_LBL[x.src] || SRC_LBL.MANUAL }, { h: 'Valor', k: 'valor', n: 1 }, { h: 'Obs.', k: 'obs' }, { h: '', html: x => `<button class="btn sm dan" data-mx="${esc(x.id)}" ${r.cerrado ? 'hidden' : ''}>✕</button>` }], r.mvL)}` : ''}
   <div class="row" style="margin-top:12px;justify-content:flex-end">${r.cerrado ? '<span class="small muted" style="margin-right:auto">🔒 Mes cerrado: valores guardados. Para cambiarlos hay que reabrir el mes.</span>' : ''}<button class="btn" id="rvNov" ${r.cerrado ? 'hidden' : ''}>＋ Novedad</button><button class="btn" id="rvPr">🖨 Imprimir</button><button class="btn" id="rvCl">Cerrar</button><button class="btn pri" id="rvOk" ${r.cerrado ? 'hidden' : ''}>Guardar ajustes</button></div>`, b => {
    $('#rvCl').onclick = closeModal; $('#rvPr').onclick = () => imprimirRoles([rolAdminHTML(r, RAD.anio, RAD.m)], `ROL ${r.nom}`);
    $('#rvNov').onclick = () => { closeModal(); novedadRolAdmin(r, done); };
    $$('[data-mx]', b).forEach(x => x.onclick = async () => { if (bonoCerrado(r.mvL.find(m => m.id === x.dataset.mx))) return; if (!await confirmar('¿Eliminar esta novedad?')) return; DB.movimientos = DB.movimientos.filter(m => m.id !== x.dataset.mx); save(); closeModal(); done(); });
    $('#rvOk').onclick = () => { const d = N($('#rvD').value), q = N($('#rvQ').value), nv = { ...o };
      if (d !== r.dias || o.dias != null) nv.dias = Math.max(0, Math.min(30, d)); if (Math.abs(q - (r.eg['ANTICIPO QUINCENA'] || 0)) > 0.004 || o.quincena != null) nv.quincena = q;
      ov[r.ced] = nv; audit('Ajuste rol administrativo', `${r.nom} · ${MESES[RAD.m - 1]} ${RAD.anio} · días ${nv.dias ?? '-'} · quincena ${nv.quincena ?? '-'}`); save(); closeModal(); done(); };
  });
}
