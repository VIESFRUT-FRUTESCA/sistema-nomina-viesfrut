/* =====================================================================
   REPORTES DE NÓMINA · roles individuales, nómina operativa, administrativa,
   consolidada, archivo bancario, IESS, provisiones y resumen por centro de costo
   ===================================================================== */
const RP = { anio: 0, sem: 0, sIni: 0, sFin: 0, cia: '', cc: '', q: '' };
const EMPRESAS_NOM = ['VIESFRUT', 'FRUTESCA', 'XIMENA VITERI', 'RODRIGO VITERI', 'PRODUBAVI'];
function rpFiltro(rows) {
  return rows.filter(r => verAdmin() || !soloAdm(r))
    .filter(r => (!RP.cia || r.cia === RP.cia) && (!RP.cc || r.hac === RP.cc) && (!RP.q || norm(r.nom + ' ' + r.ced).includes(norm(RP.q))));
}
const rpMes = () => { const a = weekRange(RP.anio, RP.sIni), b = weekRange(RP.anio, RP.sFin); return { ini: a.ini, fin: b.fin, txt: `semanas ${RP.sIni} a ${RP.sFin} (${fmtDate(a.ini)} al ${fmtDate(b.fin)})`, mes: MESES[+b.fin.slice(5, 7) - 1] + ' ' + b.fin.slice(0, 4) }; };
const ING_M = [['Sueldo básico', 'basico'], ['Diferencia (producción)', 'dif'], ['Horas extras', 'he'], ['Bonificación', 'bon'], ['Subsidio', 'subsidio'], ['Movilización', 'mov'], ['Alimentación', 'ali'], ['Reembolsos', 'reem'], ['Décimo tercero', 'd13'], ['Décimo cuarto', 'd14'], ['Fondos de reserva', 'fr'], ['Ajustes de sueldo', 'aj'], ['Otros ingresos', 'otrosI']];
function rolMensualHTML(r, M) {
  const line = (a, b) => Math.abs(N(b)) > 0.004 ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
  return `<div class="rol"><div class="rh"><b>${esc(r.cia || DB.config.empresa)}</b> · ROL DE PAGO MENSUAL · ${esc(M.mes)} · ${esc(M.txt)}</div>
   <div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)} · ${esc(r.p?.cargo || '')} · ${esc(r.hac || '')} · Nómina ${esc(r.nomina)} · ${esc(r.estatus)}<br>Sueldo ${fmt(r.sueldo)} · Días ${r.dias} · Ingreso ${fmtDate(r.p?.fIngreso)} · ${esc(r.p?.tipoPago || '')} ${esc(r.p?.cuenta || '')}</div>
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${ING_M.map(([l, k]) => line(l, r[k])).join('')}<tr class="tt"><td>Total ingresos</td><td class="n">${fmt(r.totIng)}</td></tr></table>
   <table><tr><th colspan="2">EGRESOS</th></tr>${Object.entries(r.eg).map(([k, v]) => line(k.charAt(0) + k.slice(1).toLowerCase(), v)).join('')}<tr class="tt"><td>Total egresos</td><td class="n">${fmt(r.totEg)}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(r.liquido)}</div><div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
const CAB_NG = ['EMPRESA', 'NOMINA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'CARGO FINCA', 'DEPARTAMENTO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'GENERO', 'F. INGRESO', 'F. SALIDA', '13 ER EN ROL', '14 TO EN ROL', 'FR EN ROL', 'TIPO PAGO', '# CUENTA', 'DIAS LABORADOS', 'SUELDO BASICO', 'DIFERENCIA', 'SUELDO REPORTEADO', 'HORAS EXTRAS', 'BONIFICACION', 'SUBTOTAL APORTABLE', 'SUBSIDIOS VIVIENDA', 'MOVILIZACION', 'ALIMENTACION', 'REEMBOLSOS', '13', '14', 'FR', 'AJUSTES DE SUELDOS PENDIENTES', 'OTROS INGRESOS', 'TOTAL DE INGRESOS'];
function hojaNomina(nombre, rows, titulo) {
  const egK = uniq(rows.flatMap(r => Object.keys(r.eg))); if (!egK.length) egK.push('APORTE PERSONAL IESS');
  const fila = r => [r.cia, r.nomina, r.hac, r.p?.cargo || '', r.p?.subcargo || '', r.p?.cargoFinca || '', r.p?.depto || '', r.p?.contrato || '', r.horas, r.ced, r.nom, r2(r.sueldo), r.p?.genero || '', r.p?.fIngreso || '', r.p?.fSalida || '', decFila(r, 'd13'), decFila(r, 'd14'), r.p?.fr || '', r.p?.tipoPago || '', r.p?.cuenta || '', r.dias, r2(r.basico), r2(r.dif), r2(r.rep), r2(r.he), r2(r.bon), r2(r.aport), r2(r.subsidio), r2(r.mov), r2(r.ali), r2(r.reem), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.aj), r2(r.otrosI), r2(r.totIng), ...egK.map(k => r2(r.eg[k] || 0)), r2(r.totEg), r2(r.liquido)];
  const F = rows.map(fila), tot = F[0] ? F[0].map((_, i) => i >= 20 && F.every(x => typeof x[i] === 'number') ? r2(sum(F, x => x[i])) : '') : [];
  if (tot.length) { tot[10] = 'TOTAL · ' + rows.length + ' colaboradores'; tot[20] = r2(sum(rows, r => r.dias)); }
  return { name: nombre.slice(0, 31), rows: [[titulo], [], [...CAB_NG, ...egK, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'], ...F, tot], widths: [11, 13, 18, 22, 20, 14, 14, 20, 6, 12, 36] };
}
function resumenCC(rows) {
  const g = groupBy(rows, r => r.nomina + '|' + r.cia + '|' + (r.hac || 'SIN C. COSTO'));
  return [...g].map(([k, L]) => { const [nomina, cia, cc] = k.split('|'); return { nomina, cia, cc, n: L.length, aport: sum(L, r => r.aport), totIng: sum(L, r => r.totIng), iess: sum(L, r => r.eg['APORTE PERSONAL IESS'] || 0), patronal: sum(L, r => r.estatus === 'AFILIADO' ? r.aport * 0.1115 : 0), totEg: sum(L, r => r.totEg), liquido: sum(L, r => r.liquido), d13: sum(L, r => r.d13), d14: sum(L, r => r.d14), fr: sum(L, r => r.fr) }; }).sort((a, b) => a.nomina.localeCompare(b.nomina) || a.cia.localeCompare(b.cia) || a.cc.localeCompare(b.cc));
}
const hojaResumen = (rows, titulo) => { const R = resumenCC(rows); return { name: 'RESUMEN C.COSTO', rows: [[titulo], [], ['NOMINA', 'EMPRESA', 'CENTRO DE COSTO', 'PERSONAS', 'SUBTOTAL APORTABLE', 'TOTAL INGRESOS', 'APORTE PERSONAL IESS', 'APORTE PATRONAL 11,15%', '13', '14', 'FR', 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'], ...R.map(x => [x.nomina, x.cia, x.cc, x.n, r2(x.aport), r2(x.totIng), r2(x.iess), r2(x.patronal), r2(x.d13), r2(x.d14), r2(x.fr), r2(x.totEg), r2(x.liquido)]), ['TOTAL', '', '', sum(R, x => x.n), r2(sum(R, x => x.aport)), r2(sum(R, x => x.totIng)), r2(sum(R, x => x.iess)), r2(sum(R, x => x.patronal)), r2(sum(R, x => x.d13)), r2(sum(R, x => x.d14)), r2(sum(R, x => x.fr)), r2(sum(R, x => x.totEg)), r2(sum(R, x => x.liquido))]], widths: [14, 14, 22, 9, 13, 13, 13, 13, 10, 10, 10, 13, 13] }; };
const hojaIESS = rows => ({ name: 'PLANILLA IESS', rows: [['N°', 'CEDULA', 'NOMBRE', 'EMPRESA', 'NOMINA', 'SUELDO APORTABLE', 'DIAS', 'APORTE PERSONAL', 'APORTE PATRONAL 11,15%', 'TOTAL'], ...rows.filter(r => r.estatus === 'AFILIADO').map((r, i) => [i + 1, r.ced, r.nom, r.cia, r.nomina, r2(r.aport), r.dias, r2(r.eg['APORTE PERSONAL IESS'] || 0), r2(r.aport * 0.1115), r2((r.eg['APORTE PERSONAL IESS'] || 0) + r.aport * 0.1115)])], widths: [5, 12, 36, 12, 13, 12, 6, 12, 12, 12] });
const hojaBanco = (rows, nombre) => { const P = rows.filter(r => r.liquido > 0.009); return { name: nombre || 'ARCHIVO PAGO', rows: [['N°', 'CEDULA', 'NOMBRE', 'EMPRESA', 'BANCO / FORMA DE PAGO', 'CUENTA', 'VALOR'], ...P.map((r, i) => [i + 1, r.ced, r.nom, r.cia, r.p?.tipoPago || r.pago || 'EFECTIVO', r.p?.cuenta || r.cuenta || '', r2(r.liquido)]), ['', '', 'TOTAL', '', '', '', r2(sum(P, r => r.liquido))]], widths: [5, 12, 36, 12, 18, 16, 11] }; };
const hojaProvisiones = rows => ({ name: 'PROVISIONES', rows: [['CEDULA', 'NOMBRE', 'EMPRESA', 'NOMINA', 'CENTRO DE COSTO', 'SUBTOTAL APORTABLE', '13 (1/12)', '14 (SBU/12)', 'FONDOS DE RESERVA (1/12)', 'VACACIONES (1/24)', 'APORTE PATRONAL 11,15%', 'TOTAL PROVISION', '13 PAGADO EN ROL', '14 PAGADO EN ROL', 'FR PAGADO EN ROL'],
  ...rows.filter(r => r.estatus === 'AFILIADO').map(r => { const p13 = r.aport / 12, p14 = DB.config.sbu / 12 / 30 * r.dias * r.horas, pfr = r.p?.fIngreso && dias360(r.p.fIngreso, rpMes().fin) >= 360 ? r.aport / 12 : 0, pv = r.aport / 24, pat = r.aport * 0.1115; return [r.ced, r.nom, r.cia, r.nomina, r.hac, r2(r.aport), r2(p13), r2(p14), r2(pfr), r2(pv), r2(pat), r2(p13 + p14 + pfr + pv + pat), r2(r.d13), r2(r.d14), r2(r.fr)]; })], widths: [12, 36, 12, 13, 18] });
function hojaRolSemanal(rows, R, sem) {
  return { name: ('SEMANA ' + sem).slice(0, 31), rows: [['CEDULA', 'CIA', 'PAGO', 'CUENTA', 'SEMANA', 'HACIENDA', 'NOMBRE TRABAJADOR', 'ESTATUS', ...DIAS, 'TOTAL', 'DIAS', 'I. GANADO', 'VALOR GANADO', 'INGRESO SEMANA', 'SUELDO BASICO', 'SUBSIDIO', 'TERCERO', 'CUARTO', 'F. RESERVA', 'IESS', 'TOTAL A PAGAR', 'PRESTAMOS', 'EPPS', 'OTROS DESCUENTOS', 'OTROS INGRESOS', 'LIQUIDO A RECIBIR', 'REDONDEADO'],
    ...rows.map(r => [r.ced, r.cia, r.pago, r.cuenta, sem, r.hac, r.nom, r.estatus, ...r.dias.map(r2), r2(r.total), r.nd, r.gan, r2(r.valGan), r2(r.ingreso), r2(r.basico), r2(r.subsidio), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.iess), r2(r.totalPagar), r2(r.prest), r2(r.epp), r2(r.movEg), r2(r.movIn), r2(r.liquido), r.redondeado]),
    ['', '', '', '', '', '', 'TOTAL · ' + rows.length, '', ...DIAS.map((_, i) => r2(sum(rows, r => r.dias[i]))), r2(sum(rows, r => r.total)), '', '', r2(sum(rows, r => r.valGan)), r2(sum(rows, r => r.ingreso)), r2(sum(rows, r => r.basico)), r2(sum(rows, r => r.subsidio)), r2(sum(rows, r => r.d13)), r2(sum(rows, r => r.d14)), r2(sum(rows, r => r.fr)), r2(sum(rows, r => r.iess)), r2(sum(rows, r => r.totalPagar)), r2(sum(rows, r => r.prest)), r2(sum(rows, r => r.epp)), r2(sum(rows, r => r.movEg)), r2(sum(rows, r => r.movIn)), r2(sum(rows, r => r.liquido)), r2(sum(rows, r => r.redondeado))]], widths: [12, 10, 12, 14, 7, 16, 34, 10] };
}
function renderReportes() {
  if (!RP.anio) { const d = defaultPeriodo(); RP.anio = d.anio; RP.sem = d.desde; const c = corteDeSemana(d.anio, d.desde); RP.sIni = c?.sIni || d.desde; RP.sFin = c?.sFin || d.desde; } // mes de pago completo
  const anios = DB.calendario.map(c => c.anio), semList = Array.from({ length: weeksOfYear(RP.anio) }, (_, i) => ({ v: i + 1, l: 'Sem ' + (i + 1) + ' · ' + fmtDate(weekRange(RP.anio, i + 1).ini).slice(0, 5) }));
  const M = rpMes(), cM = corteDeSemana(RP.anio, RP.sFin), mP = cM?.m || +weekRange(RP.anio, RP.sFin).fin.slice(5, 7), mesOk = !!cM && cM.sIni === RP.sIni && cM.sFin === RP.sFin, MP = `${MESES[mP - 1]} ${RP.anio}`, mens = rpFiltro(calcNominaMensual(RP.anio, RP.sIni, RP.sFin, { anticipos: true, ultimaEnRol: cM?.sFin === RP.sFin })), Rs = weekRange(RP.anio, RP.sem), sema = rpFiltro(calcRolSemanal(RP.anio, RP.sem).map(r => ({ ...r, nomina: r.nomina || r.p?.nomina || 'OPERATIVA' })));
  // las tres nóminas del mes son las mismas del Rol operativo y del Rol administrativo, no la suma de semanas
  const co = nominaDelMes('CONSOLIDADA', RP.anio, mP).filter(r => (!RP.cia || r.cia === RP.cia) && (!RP.cc || r.cc === RP.cc) && (!RP.q || norm(r.nom + ' ' + r.ced).includes(norm(RP.q)))), op = co.filter(r => r.nom_ === 'OPERATIVA'), ad = co.filter(r => r.nom_ === 'ADMINISTRATIVA'), filt = !!(RP.cia || RP.cc || RP.q), mO = co.map(r => ({ ...r, nomina: r.nom_, hac: r.cc, liquido: r.liq, d13: N(r.ing['DECIMO TERCERO MENSUAL']), d14: N(r.ing['DECIMO CUARTO MENSUAL']), fr: N(r.ing['FONDOS DE RESERVA']), cuenta: r.cta, pago: r.banco })), mF = mesOk ? mO : mens, ccs = uniq([...mens, ...sema].map(r => r.hac)).filter(Boolean).sort(), puedeX = can('reportes', 'exportar') || esPriv();
  const tit = (t, per) => `${t} · ${RP.cia || 'TODAS LAS EMPRESAS'}${RP.cc ? ' · ' + RP.cc : ''} · ${per}`;
  const card = (ic, t, d, n, btns) => `<div class="card" style="margin:0;display:flex;flex-direction:column"><div style="font-size:22px">${ic}</div><h3 style="margin:4px 0">${t}</h3><p class="small muted" style="flex:1">${d}</p><div class="small" style="margin:4px 0 8px"><b>${n}</b></div><div class="row" style="gap:6px">${puedeX ? btns : '<span class="small muted">Sin permiso de descarga</span>'}</div></div>`;
  const tot = L => money(sum(L, r => r.liquido ?? r.liq));
  const tabsRP = `<div class="tabs2">${[['rep', '📑 Reportes de nómina'], ...(restrPerfil().reportes ? [] : [['res', '📦 Resumen de pagos semanal'], ['cos', '💲 Costos reales']]), ['act', '📐 Estudio actuarial']].map(([k, l]) => `<button data-rpt="${k}" class="${(RP.tab || 'rep') === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const bindTabs = () => $$('#v-reportes [data-rpt]').forEach(b => b.onclick = () => { RP.tab = b.dataset.rpt; renderReportes(); applyPerms('reportes'); });
  if (RP.tab === 'act') { $('#v-reportes').innerHTML = `<h1 class="vt">Reportes de nómina</h1><p class="vs">Estudio actuarial: archivos anuales que solicita el actuario (jubilación patronal y desahucio), uno por empresa, con los valores de las nóminas cerradas.</p>${tabsRP}<div id="actBody"></div>`; bindTabs(); renderActuarial($('#actBody')); return; }
  if (RP.tab === 'res' || RP.tab === 'cos') { const r = RP.tab === 'res'; $('#v-reportes').innerHTML = `<h1 class="vt">${r ? 'Resumen de pagos semanal' : 'Costos reales'}</h1><p class="vs">${r ? 'Todos los pagos de la semana, con las cajas planificadas y producidas y el costo por caja y por hectárea.' : 'Costo de mano de obra de cada hacienda y empaque: labores, caja, hectárea, personal y pagos por trabajador.'}</p>${tabsRP}<div id="rsBody"></div>`; bindTabs(); (r ? renderResumenPago : renderCostos)($('#rsBody')); return; }
  $('#v-reportes').innerHTML = `<h1 class="vt">Reportes de nómina</h1><p class="vs">Descargue roles individuales y planillas de nómina en Excel o PDF. Los filtros se aplican a todos los reportes.</p>${tabsRP}
  <div class="card"><div class="row" style="align-items:flex-end"><label class="f">Año<select id="rpA">${opts(anios, RP.anio)}</select></label>
   <label class="f">Semana (reportes semanales)<select id="rpS">${opts(semList, RP.sem)}</select></label>
   <label class="f">Mes de la nómina<select id="rpM">${opts(MESES.map((m, i) => ({ v: i + 1, l: m })), mesOk ? mP : '', mesOk ? undefined : '—')}</select></label>
   <label class="f">Desde semana<select id="rpS1">${opts(semList, RP.sIni)}</select></label><label class="f">Hasta semana<select id="rpS2">${opts(semList, RP.sFin)}</select></label>
   <label class="f">Empresa<select id="rpC">${opts(EMPRESAS_NOM, RP.cia, 'TODAS')}</select></label><label class="f">Centro de costo<select id="rpH">${opts(ccs, RP.cc, 'TODOS')}</select></label>
   <label class="f w2">Colaborador<input type="search" id="rpQ" value="${esc(RP.q)}" placeholder="nombre o cédula (opcional)"></label></div>
   <p class="small muted" style="margin:6px 0 0">Nóminas operativa, administrativa y consolidada: <b>${esc(MP)}</b> · Roles, IESS y contabilidad: ${esc(M.txt)} · Semana: <b>${RP.sem}</b> (${fmtDate(Rs.ini)} al ${fmtDate(Rs.fin)})</p></div>
  <div class="kpis"><div class="kpi"><div class="l">Nómina operativa (mes)</div><div class="v">${tot(op)}</div><div class="d">${op.length} colaboradores</div></div>${verAdmin() ? `<div class="kpi"><div class="l">Nómina administrativa (mes)</div><div class="v">${tot(ad)}</div><div class="d">${ad.length} colaboradores</div></div>` : ''}<div class="kpi"><div class="l">Consolidada (mes)</div><div class="v">${tot(co)}</div><div class="d">${co.length} colaboradores</div></div><div class="kpi"><div class="l">Rol semana ${RP.sem}</div><div class="v">${tot(sema)}</div><div class="d">${sema.length} roles</div></div></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px">
   ${card('🧾', 'Roles individuales · semanal', 'Rol de pago de cada trabajador de la semana: labores por día, días ganados, básico, subsidio, beneficios, IESS, préstamos, EPPs y líquido. Dos roles por hoja con firma.', sema.length + ' roles · semana ' + RP.sem, '<button class="btn pri sm" id="rpRS">Imprimir / PDF</button><button class="btn sm" id="rpRSx">Excel</button>')}
   ${card('🧾', 'Roles individuales · mensual', 'Rol mensual con ingresos y egresos detallados (anticipos semanales, préstamos, IESS, beneficios). Use el filtro de colaborador para un rol puntual.', mens.length + ' roles · ' + M.mes, '<button class="btn pri sm" id="rpRM">Imprimir / PDF</button><button class="btn sm" id="rpRMx">Excel</button>')}
   ${card('🌱', 'Nómina operativa', 'Nómina del mes del personal operativo (campo, cosecha, empaque) con resumen, variación contra el mes anterior y detalle.', MP + ' · ' + op.length + ' colaboradores · ' + tot(op), '<button class="btn pri sm" id="rpOP">Excel</button><button class="btn sm" id="rpOPs">Rol semanal (Excel)</button>')}
   ${verAdmin() ? card('🏢', 'Nómina administrativa', 'Nómina del mes del personal administrativo con resumen, variación contra el mes anterior y detalle.', MP + ' · ' + ad.length + ' colaboradores · ' + tot(ad), '<button class="btn pri sm" id="rpAD">Excel</button>') : ''}
   ${card('📚', 'Nómina consolidada', `La nómina operativa y la administrativa del mes unidas en una sola, con las mismas columnas, y el resumen por nómina, empresa y centro de costo.`, `${MP} · ${co.length} colaboradores · ${tot(co)}<br><span class="small muted" style="font-weight:400">operativa ${op.length} · ${tot(op)}${verAdmin() ? `<br>administrativa ${ad.length} · ${tot(ad)}` : ''}</span>`, '<button class="btn pri sm" id="rpCO">Excel</button><button class="btn sm" id="rpCOp">PDF con firmas</button>')}
   ${card('🏦', 'Archivo de pago bancario', 'Lista de pagos con banco y número de cuenta: fin de mes (líquido mensual) o semanal.', 'mes: ' + tot(mF) + ' · semana: ' + tot(sema), '<button class="btn pri sm" id="rpBM">Fin de mes</button><button class="btn sm" id="rpBS">Semana ' + RP.sem + '</button>')}
   ${card('🛡', 'Planilla IESS y provisiones', 'Aportes personal y patronal; provisión de 13°, 14°, fondos de reserva, vacaciones (1/24) y aporte patronal.', mF.filter(r => r.estatus === 'AFILIADO').length + ' afiliados', '<button class="btn pri sm" id="rpIE">Planilla IESS</button><button class="btn sm" id="rpPV">Provisiones</button>')}
   ${card('🧾', 'Nómina contable y asientos', 'Grupo VIESHOLD: una nómina por empresa (VIESFRUT, FRUTESCA, XIMENA VITERI, RODRIGO VITERI) en formato contable, resumen de asientos y archivos de carga para contabilidad.', (() => { const C = nominaContable(mens); return C.empresas.map(e => e + ' ' + C.porEmp[e].length).join(' · '); })(), '<button class="btn pri sm" id="rpAC">Excel contable</button>')}
   ${restrPerfil().reportes ? '' : card('📦', 'Resumen de pagos semanal', 'El modelo «RESUMEN DE PAGOS SEMANA»: cajas planificadas y producidas, pagos de empaque, campo, contratistas, comedor, administrativo y varios, costo por caja y por hectárea, y resumen de cargas.', 'Semana en curso o la que elija', '<button class="btn pri sm" data-rpt="res">Abrir</button>')}
   ${restrPerfil().reportes ? '' : card('💲', 'Costos reales', 'Análisis de costos y nómina: costo final de la caja, costo por hectárea, labores, contratistas, personal por día y trabajadores sobre y bajo el promedio.', 'Por semana, con las 7 anteriores', '<button class="btn pri sm" data-rpt="cos">Abrir</button>')}
   ${card('📊', 'Resumen por centro de costo', 'Totales del mes por nómina, empresa y centro de costo: personas, ingresos, aportes, beneficios y líquido.', resumenCC(mF).length + ' centros de costo', '<button class="btn pri sm" id="rpRC">Excel</button><button class="btn sm" id="rpRCp">Imprimir / PDF</button>')}
   ${card('📐', 'Estudio actuarial', 'Archivo anual para el actuario (jubilación patronal y desahucio): plantilla de empleados por empresa con sueldo, promedios de comisiones, horas extras y otros, fechas e historial, tomados de las nóminas cerradas. Corte configurable; los meses sin cierre se proyectan con el promedio hasta tener el definitivo.', (() => { const e = actEstadoCorte(); return e.M.length ? `${e.M[0]} a ${e.M[e.M.length - 1]} · ${e.c} meses cerrados${e.p ? ' + ' + e.p + ' proyectado' + (e.p > 1 ? 's' : '') : ' · DEFINITIVO'}` : 'Seleccione el corte'; })(), '<button class="btn pri sm" id="rpAT">Abrir estudio actuarial</button>')}
  </div>
  <div class="card" style="margin-top:12px"><h3>Vista previa · resumen por centro de costo (${esc(M.mes)})</h3>${tableHTML([{ h: 'Nómina', k: 'nomina' }, { h: 'Empresa', k: 'cia' }, { h: 'Centro de costo', k: 'cc' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Total ingresos', k: 'totIng', n: 1 }, { h: 'IESS personal', k: 'iess', n: 1 }, { h: 'Total egresos', k: 'totEg', n: 1 }, { h: 'Líquido', k: 'liquido', n: 1 }], resumenCC(mF), { h: 420, foot: ['Total', '', '', String(mF.length), fmt(sum(mF, r => r.totIng)), fmt(sum(mF, r => r.eg['APORTE PERSONAL IESS'] || 0)), fmt(sum(mF, r => r.totEg)), fmt(sum(mF, r => r.liquido))] })}</div>`;
  const rr = () => { renderReportes(); applyPerms('reportes'); };
  $('#rpA').onchange = e => { RP.anio = +e.target.value; rr(); }; $('#rpS').onchange = e => { RP.sem = +e.target.value; rr(); };
  $('#rpS1').onchange = e => { RP.sIni = +e.target.value; if (RP.sFin < RP.sIni) RP.sFin = RP.sIni; rr(); }; $('#rpS2').onchange = e => { RP.sFin = +e.target.value; if (RP.sFin < RP.sIni) RP.sIni = RP.sFin; rr(); };
  $('#rpM').onchange = e => { const m = +e.target.value; if (!m) return; const c = cortesDe(RP.anio).find(x => x.m === m); if (c) { RP.sIni = c.sIni; RP.sFin = c.sFin; } rr(); };
  $('#rpC').onchange = e => { RP.cia = e.target.value; rr(); }; $('#rpH').onchange = e => { RP.cc = e.target.value; rr(); };
  let tq; $('#rpQ').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { RP.q = e.target.value; rr(); const q = $('#rpQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 400); };
  bindTabs();
  if ($('#rpAT')) $('#rpAT').onclick = () => abrirActuarial();
  if (!puedeX) return;
  const log = (t, n) => audit('Reporte de nómina descargado', `${t} · ${n} registros`);
  const sin = L => { if (!L.length) { toast('No hay registros con los filtros seleccionados'); return true; } return false; };
  const sufM = `${M.mes} S${RP.sIni}-${RP.sFin}`.toUpperCase(), sufS = `SEMANA ${RP.sem} ${RP.anio}`;
  $('#rpRS').onclick = () => { if (sin(sema)) return; log('Roles semanales', sema.length); imprimirRoles(sema.map(r => rolSemanalHTML(r, Rs)), 'Roles ' + sufS); };
  $('#rpRSx').onclick = () => { if (sin(sema)) return; log('Roles semanales Excel', sema.length); XL.write(`ROLES ${sufS}.xlsx`, [hojaRolSemanal(sema, Rs, RP.sem)]); };
  $('#rpRM').onclick = () => { if (sin(mens)) return; log('Roles mensuales', mens.length); imprimirRoles(mens.map(r => rolMensualHTML(r, M)), 'Roles ' + sufM); };
  $('#rpRMx').onclick = () => { if (sin(mens)) return; log('Roles mensuales Excel', mens.length); XL.write(`ROLES MENSUALES ${sufM}.xlsx`, [hojaNomina('ROLES', mens, tit('ROLES MENSUALES', M.mes))]); };
  $('#rpOP').onclick = () => { if (sin(op)) return; nomAdmExcel(op, RP.anio, mP, filt, 'OPERATIVA'); };
  $('#rpOPs').onclick = () => { const L = sema.filter(r => r.nomina !== 'ADMINISTRATIVA'); if (sin(L)) return; log('Rol semanal operativo', L.length); XL.write(`ROL SEMANAL OPERATIVO ${sufS}.xlsx`, [hojaRolSemanal(L, Rs, RP.sem)]); };
  if ($('#rpAD')) $('#rpAD').onclick = () => { if (sin(ad)) return; nomAdmExcel(ad, RP.anio, mP, filt); };
  $('#rpCO').onclick = () => { if (sin(co)) return; nomAdmExcel(co, RP.anio, mP, filt, 'CONSOLIDADA'); }; $('#rpCOp').onclick = () => { if (!sin(co)) nomAdmPdf(co, RP.anio, mP, filt, 'CONSOLIDADA'); };
  $('#rpBM').onclick = () => { if (sin(mF)) return; log('Archivo de pago fin de mes', mF.length); XL.write(`ARCHIVO DE PAGO ${sufM}.xlsx`, [hojaBanco(mF)]); };
  $('#rpBS').onclick = () => { if (sin(sema)) return; log('Archivo de pago semanal', sema.length); XL.write(`ARCHIVO DE PAGO ${sufS}.xlsx`, [hojaBanco(sema)]); };
  $('#rpIE').onclick = () => { if (sin(mF)) return; log('Planilla IESS', mF.length); XL.write(`PLANILLA IESS ${sufM}.xlsx`, [hojaIESS(mF)]); };
  $('#rpPV').onclick = () => { if (sin(mF)) return; log('Provisiones', mF.length); XL.write(`PROVISIONES ${sufM}.xlsx`, [hojaProvisiones(mF)]); };
  $('#rpAC').onclick = () => { if (sin(mens)) return; const C = nominaContable(mens); log('Nómina contable y asientos', mens.length); XL.write(`NOMINA CONTABLE ${M.mes} ${RP.anio}.xlsx`.replace(/\s+/g, ' '), libroContable(C, M)); };
  $('#rpRC').onclick = () => { if (sin(mF)) return; log('Resumen por centro de costo', mF.length); XL.write(`RESUMEN CENTRO DE COSTO ${sufM}.xlsx`, [hojaResumen(mF, tit('RESUMEN POR CENTRO DE COSTO', M.mes))]); };
  $('#rpRCp').onclick = async () => { const R = resumenCC(mF), w = await ventanaImpresion('Resumen centro de costo ' + sufM); if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Resumen</title><style>body{font:12px system-ui,Segoe UI,sans-serif;margin:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px}th{background:#eef3fa}td.n{text-align:right}tfoot td{font-weight:700;background:#f4f4f4}</style></head><body><h2>${esc(tit('Resumen por centro de costo', M.mes))}</h2><p>${esc(M.txt)}</p><table><thead><tr><th>Nómina</th><th>Empresa</th><th>Centro de costo</th><th>Personas</th><th>Total ingresos</th><th>IESS personal</th><th>Total egresos</th><th>Líquido</th></tr></thead><tbody>${R.map(x => `<tr><td>${esc(x.nomina)}</td><td>${esc(x.cia)}</td><td>${esc(x.cc)}</td><td class="n">${x.n}</td><td class="n">${fmt(x.totIng)}</td><td class="n">${fmt(x.iess)}</td><td class="n">${fmt(x.totEg)}</td><td class="n">${fmt(x.liquido)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">TOTAL</td><td class="n">${sum(R, x => x.n)}</td><td class="n">${fmt(sum(R, x => x.totIng))}</td><td class="n">${fmt(sum(R, x => x.iess))}</td><td class="n">${fmt(sum(R, x => x.totEg))}</td><td class="n">${fmt(sum(R, x => x.liquido))}</td></tr></tfoot></table><script>setTimeout(()=>window.print(),400)<\/script></body></html>`); w.document.close(); };
}

/* ================= RESUMEN DE PAGO SEMANAL ================= */
function cuadDeLabor(l, gm) { if (l.grp && gm.has(l.grp)) return gm.get(l.grp).cuad; const m = /EMPAQUE\s+[A-Z0-9]+/i.exec(l.src || ''); if (m) return m[0].toUpperCase(); const p = IX.pByCed.get(l.ced); return p && /^EMPAQUE/.test(norm(p.cc)) ? norm(p.cc) : 'EMPAQUE ' + (l.hac || '—'); }
function baseSemana(anio, sem) {
  const w = weekRange(anio, sem), L = laboresCosto(w.ini, w.fin).filter(l => (!RP.cia || l.col === RP.cia) && (!RP.cc || l.hac === RP.cc));
  const PR = (DB.procesos || []).filter(p => p.fecha >= w.ini && p.fecha <= w.fin && p.estado === 'CERRADO' && (!RP.cia || p.col === RP.cia)), gm = new Map(PR.filter(p => p.grpEmp).map(p => [p.grpEmp, p]));
  const cuad = {}, C = k => cuad[k] = cuad[k] || { cuad: k, emps: new Set(), dias: new Set(), cajas: 0, eq: 0, pago: 0, pers: new Set(), col: {} };
  PR.forEach(p => { const x = C(p.cuad); x.plan = (x.plan || 0) + N(p.cajasPlan || p.cajasIni?.fis); x.emps.add(p.emp1); if (p.emp2) x.emps.add(p.emp2); x.dias.add(p.fecha); x.cajas += N(p.cajasFis); x.eq += N(p.cajasEq || p.cajasFis); x.col[p.col || 'VIESFRUT'] = (x.col[p.col || 'VIESFRUT'] || 0) + N(p.cajasFis); });
  const dia = (x, f, r, e, q = 'dia') => { const o = (x[q] = x[q] || {})[f] = x[q][f] || { r: 0, e: 0 }; o.r += r; o.e += e; }; PR.forEach(p => dia(C(p.cuad), p.fecha, N(p.cajasFis), N(p.cajasEq || p.cajasFis)));
  const hist = {}; L.filter(l => l._a === 'EMPAQUE').forEach(l => { const k = cuadDeLabor(l, gm), x = C(k); x.pago += N(l.tot); if (l.ced) x.pers.add(l.ced);
    if (!(l.grp && gm.has(l.grp)) && /CAJA/.test(norm(l.uni))) { const hk = k + '|' + l.f; hist[hk] = hist[hk] || { k, f: l.f, hac: l.hac, c: 0, col: l.col }; hist[hk].c += N(l.cant); } });
  Object.values(hist).forEach(h => { const x = C(h.k); x.cajas += h.c; x.eq += h.c; dia(x, h.f, h.c, h.c, 'diaH'); x.dias.add(h.f); x.emps.add(h.hac); x.col[h.col] = (x.col[h.col] || 0) + h.c; });
  const V = Object.values(cuad).filter(x => x.cajas || x.pago), ok = V.filter(x => x.cajas > 0), otros = V.filter(x => !(x.cajas > 0));
  if (otros.length) ok.push({ cuad: 'OTROS PAGOS DE EMPAQUE', emps: new Set(otros.flatMap(x => [...x.emps, x.cuad.replace(/^EMPAQUE /, '')])), dias: new Set(otros.flatMap(x => [...x.dias])), cajas: 0, eq: 0, pago: sum(otros, x => x.pago), pers: new Set(otros.flatMap(x => [...x.pers])), col: {}, otros: true });
  return { w, L, C: cuad, E: ok.sort((a, b) => (a.otros ? 1 : 0) - (b.otros ? 1 : 0) || a.cuad.localeCompare(b.cuad)) };
}

/* --- pagos de la semana por empresa y categoría (para flujos / contabilidad) --- */
const CAT_PAGO = ['EMPAQUE', 'CAMPO', 'CONTRATISTA', 'ADMINISTRATIVO', 'COMEDOR', 'VARIOS'];
function medioPago(b) { const x = norm(b || ''); if (!x || /CHEQUE/.test(x)) return { tipo: 'CHEQUE', banco: '', med: 'CHEQUE' }; if (/EFECTIVO/.test(x)) return { tipo: 'EFECTIVO', banco: '', med: 'CHEQUE' }; const bn = /PICHINCHA/.test(x) ? 'PICHINCHA' : /COOPERCO/.test(x) ? 'COOPERCO' : /MACHALA/.test(x) ? 'MACHALA' : x.replace(/\s+(AHO|CTE|0)$/, ''); return { tipo: 'TRANSFERENCIA', banco: bn, med: /COOP/.test(bn) ? 'COOP' : 'BANCO' }; }
function pagosSemana(anio, sem, L) {
  const w = weekRange(anio, sem), P = [], add = o => { if (N(o.valor) > 0.004 && (!RP.cia || o.cia === RP.cia)) P.push({ ...o, valor: r2(o.valor), ...medioPago(o.banco) }); };
  let rol = []; try { rol = calcRolSemanal(anio, sem); } catch (e) {}
  const kCom = 'COMEDOR (DESAYUNOS/MERIENDAS)', com = {};
  rol.filter(r => verAdmin() || !soloAdm(r)).forEach(r => { const cia = r.cia || r.p?.empresa || 'VIESFRUT', cat = r.area === 'EMPAQUE' ? 'EMPAQUE' : 'CAMPO', vIn = N(r.movIn);
    add({ cat, cia, ced: r.ced, nom: r.nom, cc: r.hac, est: r.estatus, valor: N(r.liquido) - vIn, banco: r.pago, cuenta: r.cuenta, origen: 'ROL SEMANAL' });
    if (vIn > 0) add({ cat: 'VARIOS', cia, ced: r.ced, nom: r.nom, cc: r.hac, valor: vIn, banco: r.pago, cuenta: r.cuenta, origen: 'INGRESOS ADICIONALES' });
    const cm = N(r.mv?.[kCom]); if (cm > 0) com[cia] = (com[cia] || 0) + cm; });
  const coT = comTotales(comDoc(wkKey(anio, sem))); // comedores registrados en Contratistas; sin registro, lo descontado al personal
  if (coT.length) for (const x of coT) for (const [e, v] of Object.entries(x.cia)) { const q = ctBenef(x.c, wkKey(anio, sem)); add({ cat: 'COMEDOR', cia: e, ced: q.ced, nom: q.nom, cc: Object.keys(x.hv).join(', '), valor: v, banco: q.banco, cuenta: q.cuenta, origen: 'PAGO A COMEDOR' }); }
  else Object.entries(com).forEach(([cia, v]) => add({ cat: 'COMEDOR', cia, ced: '', nom: 'PROVEEDOR DE COMEDOR', cc: '', valor: v, banco: DB.config.comedorPago || 'CHEQUE', origen: 'DESCUENTOS COMEDOR' }));
  // varios: anticipos registrados en Descuentos (incluye anticipos de décimos y utilidades) y préstamos entregados en la semana
  (DB.movimientos || []).filter(m => (m.fecha || m.f) >= w.ini && (m.fecha || m.f) <= w.fin && /ANTICIPO/.test(norm(m.tipo || '')) && !m.anulado).forEach(m => { const p = IX.pByCed.get(m.ced); if (!verAdmin() && p?.nomina === 'ADMINISTRATIVA') return; add({ cat: 'VARIOS', cia: p?.empresa || 'VIESFRUT', ced: m.ced, nom: p?.nombre || m.nom || '', cc: p?.cc || '', valor: N(m.valor), banco: p?.tipoPago, cuenta: p?.cuenta, origen: m.tipo + (m.obs ? ' · ' + m.obs : '') }); });
  const wk = wkKey(anio, sem), sk = 'SEM ' + String(sem).padStart(2, '0');
  (DB.prestamos || []).filter(x => x.wk ? x.wk === wk : (x.semana === sk && anio === 2026)).forEach(x => { const p = IX.pByCed.get(x.cedula); if (!verAdmin() && p?.nomina === 'ADMINISTRATIVA') return; add({ cat: 'VARIOS', cia: p?.empresa || 'VIESFRUT', ced: x.cedula, nom: x.nombre, cc: x.finca || p?.cc || '', valor: N(x.valor), banco: p?.tipoPago, cuenta: p?.cuenta, origen: 'PRÉSTAMO ' + (x.cod || x.razon || '') }); });
  // contratistas: pago a la empresa contratista por las labores de la semana
  for (const x of ctAntSem(wk)) { const q = ctBenef(x.c); add({ cat: 'VARIOS', cia: x.e || 'VIESFRUT', ced: q.ced, nom: q.nom, cc: '', valor: N(x.valor), banco: q.banco, cuenta: q.cuenta, origen: `ANTICIPO ${esComedor(x.c) ? 'COMEDOR' : 'CONTRATISTA'} ${x.cod}`, ctr: esComedor(x.c) ? 'PROVEEDOR' : 'CONTRATISTA' }); }
  const cD = ctDoc(wkKey(anio, sem)); if (cD) for (const x of ctTotales(cD)) for (const [e, v] of Object.entries(x.cia)) { const q = ctBenef(x.c, wkKey(anio, sem)); add({ cat: 'CONTRATISTA', cia: e, ced: q.ced, nom: q.nom, cc: 'COSECHA', valor: v, banco: q.banco, cuenta: q.cuenta, origen: 'PAGO A CONTRATISTA' }); }
  const ct = {}; if (!cD?.filas.length) L.filter(l => esContratista(l.col)).forEach(l => { const e = empresaDeHac(l.hac), k = l.col + '|' + e; ct[k] = (ct[k] || 0) + N(l.tot); });
  Object.entries(ct).forEach(([k, v]) => { const [c, e] = k.split('|'); add({ cat: 'CONTRATISTA', cia: e, ced: '', nom: c, cc: 'COSECHA', valor: v, banco: (DB.config.contrPago || {})[c] || 'CHEQUE', origen: 'LABORES CONTRATISTA' }); });
  // administrativo / mensual: quincena o fin de mes cuyo pago cae en esta semana
  const cortes = (() => { try { return cortesDe(anio); } catch (e) { return []; } })(), avisos = [];
  cortes.forEach(r => [['QUINCENA', r.qSem, r.qPago], ['FIN DE MES', r.fSem, r.fPago]].forEach(([tipo, sw, fp]) => { if (sw !== sem) return;
    const R = (DB.respaldos || []).find(x => x.tipo === tipo && x.anio === anio && x.ref === String(r.m) && x.estado === 'VIGENTE');
    let rows = R ? R.filas : null, est = false;
    if (!rows) { est = true; try { rows = (tipo === 'QUINCENA' ? calcQuincena(anio, r.m) : calcNominaMensual(anio, r.sIni, r.sFin, { anticipos: true }).filter(x => x.nomina === 'ADMINISTRATIVA').map(CAMPOS_RSP)) || []; } catch (e) { rows = []; } }
    avisos.push(`${tipo} ${MESES[r.m - 1]}${est ? ' (estimado: aún no generado en Cierres)' : ' · ' + R.cod}${fp ? ' · pago ' + fmtDate(fp) : ''}`);
    rows.filter(x => verAdmin() || x.nomina !== 'ADMINISTRATIVA').forEach(x => add({ cat: x.nomina === 'ADMINISTRATIVA' ? 'ADMINISTRATIVO' : (/^EMPAQUE/.test(norm(x.cc)) ? 'EMPAQUE' : 'CAMPO'), cia: x.cia || 'VIESFRUT', ced: x.ced, nom: x.nom, cc: x.cc, valor: N(x.liq), banco: x.banco, cuenta: x.cta, origen: tipo + (est ? ' (estimado)' : '') }));
    if (verAdmin()) cbFijos(tipo === 'QUINCENA' ? 'ADM-QUI' : 'ADM-FDM', anio, r.m).forEach(x => add({ cat: 'ADMINISTRATIVO', cia: 'VIESFRUT', ced: x.ced, nom: x.nom, cc: 'SERVICIOS PRESTADOS', valor: x.v, banco: x.ban, cuenta: x.cta, origen: 'PAGO FIJO ' + tipo })); }));
  return { P, avisos };
}
/* ================= NÓMINA CONTABLE Y ASIENTOS (grupo VIESHOLD) ================= */
const GRUPO_CORP = 'VIESHOLD S.A.';
const EMPRESAS_GRUPO = ['VIESFRUT', 'FRUTESCA', 'XIMENA VITERI', 'RODRIGO VITERI'];
/* empresas cuyo gasto se registra contablemente en otra (servicios prestados de personal eventual) */
const empresaContable = c => empDe(c)?.contableEn || ({ 'XIMENA VITERI': 'VIESFRUT', 'RODRIGO VITERI': 'VIESFRUT', ...(DB.config.empresaContable || {}) })[c] || c;
const CAB_CONT = ['EMPRESA', 'DETALLE ', 'NOMINA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'CARGO FINCA ', 'DEPARTAMENTO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'GENERO', 'F. INGRESO', 'F. SALIDA', '13 ER EN ROL', '14 TO EN ROL', 'FR EN ROL', 'TIPO PAGO', '# CUENTA', 'DIAS LABORADOS', 'CAMPO', 'EMPAQUE', 'SUELDO BASICO', 'DIFERENCA', 'SUELDO REPORTEADO', 'HORAS EXTRAS', 'BONIFICACION', 'SUBTOTAL APORTABLE', 'SUBSIDIOS VIVIENDA CS', 'OTROS SUBISIDIOS  13TO', 'MOVILIZACION', 'ALIMENTACION', 'REEMBOLSOS', 13, 14, 'FR', 'OTROS INGRESOS', 'TOTAL DE INGRESOS', 'APORTE PERSONAL IESS', 'DCTO DE SUELDO POR BAJA PRODUCCION DEBIDO A LA GUERRA', 'aporte iess descontado', 'EXT CONYUGE', 'PENSION ALIMENTICIA', 'IMP. A LA RENTA', 'PREST. QUIROGRAFARIO', 'PREST. HIPOTECARIOS', 'PRESTAMOS EMPRESARIALES', 'MULTAS', 'DIAS NO LABORADOS', 'ANTICIPOS', 'SUBSIDIO IESS', 'OTROS DESCUENTOS', 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR', 'ESTADO'];
const ING_CONT = ['SUELDO REPORTEADO', 'HORAS EXTRAS', 'BONIFICACION', 'SUBSIDIOS VIVIENDA CS', 'OTROS SUBISIDIOS  13TO', 'MOVILIZACION', 'ALIMENTACION', 'REEMBOLSOS', 13, 14, 'FR', 'OTROS INGRESOS'];
const EG_CONT = ['APORTE PERSONAL IESS', 'DCTO DE SUELDO POR BAJA PRODUCCION DEBIDO A LA GUERRA', 'aporte iess descontado', 'EXT CONYUGE', 'PENSION ALIMENTICIA', 'IMP. A LA RENTA', 'PREST. QUIROGRAFARIO', 'PREST. HIPOTECARIOS', 'PRESTAMOS EMPRESARIALES', 'MULTAS', 'DIAS NO LABORADOS', 'ANTICIPOS', 'SUBSIDIO IESS', 'OTROS DESCUENTOS'];
function filaContable(r, opt = {}) {
  const p = r.p || {}, e = r.eg || {}, g = k => N(e[k]), r6 = v => Math.round(N(v) * 1e6) / 1e6, contrato = p.contrato || (r.estatus === 'AFILIADO' ? 'CONTRATO INDEFINIDO' : 'CONTRATO EVENTUAL');
  const emp = /^EMPAQUE/.test(norm(r.hac)), servicio = opt.servicio, cont = servicio ? 'CONTRATO EVENTUAL' : contrato;
  const v = {
    'EMPRESA': servicio ? empresaContable(r.cia) : r.cia, 'DETALLE ': `${r.nomina}_${cont}`, 'NOMINA': r.nomina, 'CENTRO DE COSTO': r.hac || '', 'CARGO': p.cargo || '', 'SUB CARGO': p.subcargo || null, 'CARGO FINCA ': p.cargoFinca || null,
    'DEPARTAMENTO': servicio ? 'SERVICIOS PRESTADOS ' + r.cia : (p.depto || null), 'TIPO CONTRATO': cont, 'HORAS': r.horas, 'CEDULA': r.ced, 'NOMBRES': r.nom, 'SUELDO': r6(r.sueldo), 'GENERO': p.genero || '',
    'F. INGRESO': p.fIess || p.fIngreso || '', 'F. SALIDA': p.fSalida || 0, '13 ER EN ROL': decFila(r, 'd13') || 'NO', '14 TO EN ROL': decFila(r, 'd14') || 'NO', 'FR EN ROL': p.fr || 'NO', 'TIPO PAGO': p.tipoPago || '', '# CUENTA': p.cuenta || 0,
    'DIAS LABORADOS': r.dias, 'CAMPO': emp ? 0 : r.dias, 'EMPAQUE': emp ? r.dias : 0, 'SUELDO BASICO': r6(r.basico), 'DIFERENCA': r6(r.dif), 'SUELDO REPORTEADO': r6(r.rep), 'HORAS EXTRAS': r6(r.he), 'BONIFICACION': r6(r.bon), 'SUBTOTAL APORTABLE': r6(r.aport),
    'SUBSIDIOS VIVIENDA CS': r6(r.subsidio), 'OTROS SUBISIDIOS  13TO': 0, 'MOVILIZACION': r6(r.mov), 'ALIMENTACION': r6(r.ali), 'REEMBOLSOS': r6(r.reem), 13: r6(r.d13), 14: r6(r.d14), 'FR': r6(r.fr), 'OTROS INGRESOS': r6(N(r.aj) + N(r.otrosI)), 'TOTAL DE INGRESOS': r6(r.totIng),
    'APORTE PERSONAL IESS': r6(g('APORTE PERSONAL IESS')), 'DCTO DE SUELDO POR BAJA PRODUCCION DEBIDO A LA GUERRA': 0, 'aporte iess descontado': 0, 'EXT CONYUGE': r6(g('EXT. CONYUGE')), 'PENSION ALIMENTICIA': r6(g('PENSION ALIMENTICIA')), 'IMP. A LA RENTA': r6(g('IMP. A LA RENTA')),
    'PREST. QUIROGRAFARIO': r6(g('PREST. QUIROGRAFARIO')), 'PREST. HIPOTECARIOS': r6(g('PREST. HIPOTECARIO')), 'PRESTAMOS EMPRESARIALES': r6(g('PRESTAMOS EMPRESARIALES')), 'MULTAS': r6(g('MULTAS') + g('EPPs Y UNIFORMES')), 'DIAS NO LABORADOS': r6(g('DIAS NO LABORADOS')),
    'ANTICIPOS': r6(g('ANTICIPOS') + g('ANTICIPO QUINCENA')), 'SUBSIDIO IESS': null, 'OTROS DESCUENTOS': r6(g('FALTA INJUSTIFICADA') + g('COMEDOR') + g('OTROS DESCUENTOS') + g('PAGO DE MAS')), 'TOTAL EGRESOS': r6(r.totEg), 'LIQUIDO A RECIBIR': r6(r.liquido), 'ESTADO': p.estado || 'A' };
  return v;
}
function nominaContable(mens) {
  const rows = mens.filter(r => EMPRESAS_GRUPO.includes(r.cia) || !esContratista(r.cia));
  const porEmp = {}; uniq([...EMPRESAS_GRUPO, ...rows.map(r => r.cia)]).forEach(c => porEmp[c] = rows.filter(r => r.cia === c).map(r => filaContable(r)));
  const empresas = Object.keys(porEmp).filter(c => porEmp[c].length || EMPRESAS_GRUPO.includes(c));
  // carga contable: por empresa que registra el gasto
  const carga = {}; rows.forEach(r => { const ec = empresaContable(r.cia), f = filaContable(r, { servicio: ec !== r.cia }); (carga[ec] = carga[ec] || []).push(f); });
  return { rows, porEmp, empresas, carga };
}
function asientoDe(F) {
  const g = groupBy(F, f => f['DETALLE ']), out = [];
  [...g].sort((a, b) => a[0].localeCompare(b[0])).forEach(([det, L]) => { const o = { det, n: L.length }; [...ING_CONT, 'TOTAL DE INGRESOS', ...EG_CONT, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'].forEach(k => o[k] = r2(sum(L, f => N(f[k])))); out.push(o); });
  return out;
}
function libroContable(C, M) {
  const tit = (t) => [`${GRUPO_CORP} · ${t} · ${M.mes} · ${M.txt}`];
  const hoja = (name, F) => ({ name: name.slice(0, 31), rows: [CAB_CONT, ...F.map(f => CAB_CONT.map(k => f[k] ?? null))] });
  const S = [];
  S.push(hoja('NOMINA CONSOLIDADA', C.rows.map(r => filaContable(r))));
  const corto = { 'XIMENA VITERI': 'XIMENA VITERI', 'RODRIGO VITERI': 'RODRIGO V' };
  C.empresas.forEach(e => S.push(hoja('NOM CONT ' + (corto[e] || e), C.porEmp[e])));
  // resumen de asientos por empresa contable
  const cab = ['EMPRESA CONTABLE', 'DETALLE', 'PERSONAS', ...ING_CONT.map(String), 'TOTAL DE INGRESOS (DEBE)', ...EG_CONT, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR', 'TOTAL HABER', 'CUADRE'];
  const filasA = []; Object.keys(C.carga).sort().forEach(ec => { const A = asientoDe(C.carga[ec]); A.forEach(a => filasA.push([ec, a.det, a.n, ...ING_CONT.map(k => a[k]), a['TOTAL DE INGRESOS'], ...EG_CONT.map(k => a[k]), a['TOTAL EGRESOS'], a['LIQUIDO A RECIBIR'], r2(a['TOTAL EGRESOS'] + a['LIQUIDO A RECIBIR']), r2(a['TOTAL DE INGRESOS'] - a['TOTAL EGRESOS'] - a['LIQUIDO A RECIBIR'])]));
    const T = k => r2(sum(A, a => a[k])); filasA.push(['TOTAL ' + ec, '', sum(A, a => a.n), ...ING_CONT.map(T), T('TOTAL DE INGRESOS'), ...EG_CONT.map(T), T('TOTAL EGRESOS'), T('LIQUIDO A RECIBIR'), r2(T('TOTAL EGRESOS') + T('LIQUIDO A RECIBIR')), r2(T('TOTAL DE INGRESOS') - T('TOTAL EGRESOS') - T('LIQUIDO A RECIBIR'))]); filasA.push([]); });
  S.push({ name: 'RESUMEN ASIENTOS', rows: [tit('RESUMEN DE ASIENTOS DE NÓMINA'), ['Debe = total de ingresos (gasto); Haber = descuentos por pagar + líquido a pagar. XIMENA VITERI y RODRIGO VITERI se registran en VIESFRUT como servicios prestados de personal eventual.'], [], cab, ...filasA] });
  // archivos de carga (último resultado): uno por empresa contable, mismo formato de NOM CONT
  Object.keys(C.carga).sort().forEach(ec => S.push(hoja('CARGA ' + ec, C.carga[ec])));
  return S;
}
