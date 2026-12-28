/* =====================================================================
   ADMINISTRATIVO · espacio de trabajo de la nómina administrativa
   Roles del mes · Quincena · Novedades · Décimos y beneficios ·
   Historial de nóminas mensuales (archivos consolidados) · Personal
   ===================================================================== */
let AREA_T = 'ADMINISTRATIVA';
const AD = { tabs: { ADMINISTRATIVA: 'roles', OPERATIVA: 'rsem' }, hist: '', hq: '', hcia: '', hnom: 'ADMINISTRATIVA', btodo: false };
const histCols = () => DB.nomHistCols || [];
function histRows(key) { const H = DB.nomHist?.[key]; if (!H) return []; const C = histCols(); return H.rows.map(r => Object.fromEntries(C.map((k, i) => [k, r[i]]))); }
const mesLbl = k => { const [y, m] = k.split('-'); return MESES[+m - 1] + ' ' + y; };
const esAdmP = p => p?.nomina === AREA_T;
const reArea = () => AD.host === 'nomina' ? renderNomina() : AREA_T === 'OPERATIVA' ? renderOperativa() : renderAdministrativo();
function renderOperativa() { renderArea('OPERATIVA'); }
function renderAdministrativo() { renderArea('ADMINISTRATIVA'); }
function renderArea(tipo) {
  AREA_T = tipo; if (AD._area !== tipo) { AD._area = tipo; AD.hnom = tipo; } const op = tipo === 'OPERATIVA', id = op ? 'v-operativa' : 'v-administrativo', v = $('#' + id);
  if (!op && !verAdmin()) { v.innerHTML = '<h1 class="vt">Rol administrativo</h1><div class="note">Solo el personal autorizado puede trabajar los roles administrativos.</div>'; return; }
  AD.host = 'area';
  const T = op ? [['rsem', 'Pagos semanales'], ['semanas', 'Roles semanales'], ['resumen', 'Resumen'], ['bancos', 'Bancos'], ['concil', 'Conciliación'], ['novedades', 'Novedades'], ['beneficios', 'Décimos y beneficios'], ['personal', 'Personal operativo']]
    : [['roles', 'Roles del mes (en proceso)'], ['quincena', 'Quincena'], ['novedades', 'Novedades'], ['beneficios', 'Décimos y beneficios'], ['personal', 'Personal administrativo']];
  if (!T.some(t => t[0] === AD.tabs[tipo])) AD.tabs[tipo] = T[0][0];
  v.innerHTML = `<h1 class="vt">${op ? 'Rol operativo' : 'Rol administrativo'}</h1><p class="vs">${op ? 'Resultado de lo registrado en Campo, Empaque y Cosecha del mes de pago (semanas del corte), con el mismo formato de la nómina operativa de Compensación y Remuneraciones.' : 'Nómina administrativa del grupo: VIESFRUT, Frutesca, Ximena Viteri y Rodrigo Viteri. Roles del mes en proceso, quincena y novedades; al cerrar el mes la nómina pasa a Nóminas.'}</p>
   <div class="tabs2">${T.map(([k, l]) => `<button data-at="${k}" class="${AD.tabs[tipo] === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="adBody"></div>`;
  $$('#' + id + ' [data-at]').forEach(b => b.onclick = () => { AD.tabs[tipo] = b.dataset.at; reArea(); });
  const B = $('#' + id + ' #adBody');
  ({ resumen: () => opResumen(B), bancos: () => opBancos(B), rsem: () => renderRolesSemanales(B), roles: () => renderRolesAdmin(B), mes: () => opMes(B), semanas: () => opSemanas(B), concil: () => opConcil(B), quincena: () => adQuincena(B), novedades: () => adNovedades(B), beneficios: () => adBeneficios(B), historial: () => adHistorial(B), personal: () => adPersonal(B) })[AD.tabs[tipo]]();
}
function adMesSel(pfx) {
  if (!RAD.anio) { const t = todayIso(); RAD.anio = +t.slice(0, 4); RAD.m = +t.slice(5, 7); }
  return `<label class="f">Año<select id="${pfx}A">${opts(uniq([...DB.calendario.map(c => c.anio), RAD.anio]).sort(), RAD.anio)}</select></label><label class="f">Mes<select id="${pfx}M">${opts(MESES.map((x, i) => ({ v: i + 1, l: x })), RAD.m)}</select></label>`;
}
function adMesBind(pfx) { $('#' + pfx + 'A').onchange = e => { RAD.anio = +e.target.value; reArea(); }; $('#' + pfx + 'M').onchange = e => { RAD.m = +e.target.value; reArea(); }; }
const btnX = (id, txt) => (v, hay) => { const b = $(id); b.textContent = hay ? `Exportar lo filtrado (${v.length}) a Excel` : txt; b.disabled = !v.length; };
/* ---------- Quincena ---------- */
function adQuincena(B) {
  adMesSel('aq'); const all = calcQuincena(RAD.anio, RAD.m).filter(r => r.nomina === AREA_T), R = respVig('QUINCENA', RAD.anio, String(RAD.m));
  let rows = all; const pinta = () => { const pag = rows.filter(r => r.paga), noP = rows.filter(r => !r.paga), porPago = [...groupBy(pag, r => r.banco || 'SIN FORMA DE PAGO')].map(([k, ls]) => ({ k, n: ls.length, v: sum(ls, r => r.liq) }));
    $('#aqK').innerHTML = `<div class="kpi"><div class="l">Quincena ${MESES[RAD.m - 1]}</div><div class="v">${money(sum(rows, r => r.liq))}</div><div class="d">${pag.length} con pago${noP.length ? ` · <b class="c-cr">${noP.length} sin quincena (✕)</b>` : ''}</div></div>${porPago.map(x => `<div class="kpi"><div class="l">${esc(x.k)}</div><div class="v">${money(x.v)}</div><div class="d">${x.n} personas</div></div>`).join('')}`; };
  B.innerHTML = `<div class="card noprint"><div class="row">${adMesSel('aq')}<button class="btn" id="aqX">Exportar quincena (Excel)</button><button class="btn" id="aqC">${R ? 'Ver cierre en Cierres y respaldos' : 'Cerrar quincena en Cierres y respaldos'}</button></div>
   <p class="small muted" style="margin-top:8px">Anticipo de quincena = ${fmt0((DB.config.quincenaPct ?? 0.5) * 100)}% del sueldo, proporcional a la jornada. ${R ? 'Quincena cerrada: ' + esc(R.cod) + '.' : 'Aún no se ha cerrado; al cerrarla, el valor se descuenta automáticamente en el rol de fin de mes.'}</p></div>
   <div class="kpis" id="aqK"></div>
   <div class="card qzT"><div id="aqT"></div><p class="small muted">✔ se paga · ✕ no se paga aunque tenga derecho. La marca se mantiene en los meses siguientes hasta que se cambie manualmente con su justificativo.</p></div>`;
  const btnQ = btnX('#aqX', 'Exportar quincena (Excel)');
  tablaFiltros($('#aqT'), 'quincena' + AREA_T, [{ h: 'Empresa', k: 'cia' }, { h: 'C. costo', k: 'cc' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', fv: r => nomP(r.nom), html: r => esc(nomP(r.nom)) + (r.paga ? '' : `<div class="small c-cr">✕ ${esc(r.qNota)}</div>`), wrap: 1 }, { h: 'Sueldo', f: r => r.det['SUELDO BASICO'], n: 1 }, { h: 'Jornada', f: r => r.det.JORNADA, n: 1 }, { h: 'Quincena', k: 'liq', n: 1 }, { h: 'Pago', k: 'banco' }, { h: 'Cuenta', k: 'cta' }, { h: 'Paga', fv: r => r.paga ? 'SI' : 'NO', html: r => `<button class="qChk ${r.paga ? 'si' : 'no'}" data-qx="${esc(r.ced)}" title="${r.paga ? 'Se paga quincena · clic para marcar que NO se paga' : 'NO se paga quincena · ' + esc(r.qNota) + ' · clic para volver a pagar'}">${r.paga ? '✔' : '✕'}</button>` }], all, { h: 520, ph: 'Nombre, cédula, centro de costo…', foot: v => { const n = v.filter(r => r.paga).length; return ['TOTAL', '', '', `${n} con pago · ${v.length - n} sin quincena`, '', '', fmt(sum(v, r => r.liq)), '', '', '']; }, alCambiar: (v, hay) => { rows = v; pinta(); btnQ(v, hay); } });
  adMesBind('aq');
  $('#aqX').onclick = () => XL.write(`QUINCENA ADMINISTRATIVA ${MESES[RAD.m - 1].toUpperCase()} ${RAD.anio}.xlsx`, [{ name: 'QUINCENA', rows: [['EMPRESA', 'CENTRO DE COSTO', 'CEDULA', 'NOMBRES', 'SUELDO', 'JORNADA', 'ANTICIPO QUINCENA', 'TIPO PAGO', '# CUENTA', 'PAGA QUINCENA', 'NOTA'], ...rows.map(r => [r.cia, r.cc, r.ced, r.nom, r.det['SUELDO BASICO'], r.det.JORNADA, r.liq, r.banco, r.cta, r.paga ? 'SI' : 'NO', r.paga ? '' : r.qNota])], widths: [14, 18, 12, 36, 10, 8, 12, 16, 14, 10, 40] }]);
  $('#aqC').onclick = () => go('cierres');
  $$('[data-qx]', B).forEach(b => b.onclick = async () => { if (R) return avisar('La quincena de este mes ya está cerrada. Para cambiar una marca, reabra el cierre en Cierres y respaldos.'); const p = IX.pByCed.get(b.dataset.qx); if (!p) return;
    const quitar = !p.qOff, m = await pedir(quitar ? `${p.nombre}\n\nMotivo por el que NO se le paga la quincena (obligatorio):` : `${p.nombre}\n\nNo se le paga quincena desde ${fmtDate(p.qOff.ts?.slice(0, 10))}: «${p.qOff.nota}».\n\nJustificativo para volver a pagarle la quincena (obligatorio):`);
    if (m === null) return; if (!String(m).trim()) return avisar('Debe registrar el motivo o justificativo.');
    const ev = { accion: quitar ? 'NO PAGA' : 'PAGA', nota: String(m).trim(), u: USR?.usuario || '', ts: new Date().toISOString(), mes: `${RAD.anio}-${String(RAD.m).padStart(2, '0')}` };
    (p.qHist = p.qHist || []).push(ev); if (quitar) p.qOff = { nota: ev.nota, u: ev.u, ts: ev.ts }; else delete p.qOff;
    audit(quitar ? 'Quincena suspendida' : 'Quincena reactivada', `${p.cedula} ${p.nombre} · ${ev.nota}`); save(); toast(quitar ? 'Marcado ✕: no se paga quincena' : 'Marcado ✔: se paga quincena'); reArea(); });
}
/* ---------- Novedades del mes ---------- */
function adNovedades(B) {
  adMesSel('an'); let ini = ymd(RAD.anio, RAD.m, 1), fin = ymd(RAD.anio, RAD.m, diasMes(RAD.anio, RAD.m)); if (AREA_T === 'OPERATIVA') { const c = cortesDe(RAD.anio).find(x => x.m === RAD.m); if (c) { ini = weekRange(RAD.anio, c.sIni).ini; fin = weekRange(RAD.anio, c.sFin).fin; } }
  const adm = DB.personal.filter(p => esAdmP(p) && !esPasivo(p)), set = new Set(adm.map(p => p.cedula));
  const L = DB.movimientos.filter(m => set.has(m.ced) && m.fecha >= ini && m.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const resumen = v => [...groupBy(v, m => m.tipo)].map(([t, ls]) => ({ t, clase: ls[0].clase, n: ls.length, v: sum(ls, m => N(m.valor)) }));
  B.innerHTML = `<div class="card"><div class="row">${adMesSel('an')}<label class="f w2">Colaborador<input type="text" id="anW" list="dlAdm" placeholder="Nombre del colaborador"></label><button class="btn pri" id="anAdd">＋ Registrar novedad</button></div>
   <datalist id="dlAdm">${adm.map(p => `<option value="${esc(nomP(p.nombre))}">`).join('')}</datalist>
   <p class="small muted" style="margin-top:8px">Horas extras, bonificaciones, movilización, multas, descuentos, etc. del mes. Se aplican en el rol de fin de mes.</p></div>
   <div class="grid2"><div class="card"><h3>Resumen por tipo</h3><div id="anR"></div></div>
   <div class="card"><h3>Novedades de ${MESES[RAD.m - 1]}</h3><div id="anT"></div></div></div>`;
  tablaFiltros($('#anT'), 'novedades' + AREA_T, [{ h: 'Fecha', f: m => fmtDate(m.fecha) }, { h: 'Nombre', f: m => nomP(m.nom) }, { h: 'Tipo', f: m => nomP(m.tipo) }, { h: 'Valor', k: 'valor', n: 1 }, { h: 'Obs.', k: 'obs', wrap: 1 }, { h: '', html: m => `<button class="btn sm dan" data-anx="${esc(m.id)}">✕</button>` }], L, { h: 460, ph: 'Nombre, cédula, tipo…', busca: m => m.ced, alCambiar: v => { $('#anR').innerHTML = tableHTML([{ h: 'Tipo', f: x => nomP(x.t) }, { h: 'Clase', k: 'clase' }, { h: 'Registros', k: 'n', n: 1, d: 0 }, { h: 'Valor', k: 'v', n: 1 }], resumen(v)); } });
  adMesBind('an');
  $('#anAdd').onclick = () => { const q = norm($('#anW').value); const p = adm.find(x => norm(nomP(x.nombre)) === q) || adm.find(x => norm(x.nombre).includes(q) && q.length > 3); if (!p) return toast('Seleccione un colaborador de la lista'); novedadRolAdmin({ ced: p.cedula, nom: p.nombre }, reArea); };
  $$('[data-anx]', B).forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar esta novedad?')) return; DB.movimientos = DB.movimientos.filter(m => m.id !== b.dataset.anx); save(); reArea(); });
}
/* ---------- Décimos y beneficios (desde el historial mensual) ---------- */
function beneficiosHist(anio) {
  const ks = Object.keys(DB.nomHist || {}), en = (k, a, b) => k >= a && k <= b;
  const p13 = [`${anio - 1}-12`, `${anio}-11`], p14 = [`${anio}-03`, `${anio + 1}-02`], acc = new Map();
  for (const k of ks) for (const r of histRows(k)) {
    let a = acc.get(r.ced); if (!a) { a = { ced: r.ced, nom: r.nombre, cia: r.emp, nomina: r.nomina, ap13: 0, pag13: 0, dias14: 0, pag14: 0, fr: 0, meses13: 0 }; acc.set(r.ced, a); }
    if (en(k, ...p13)) { a.ap13 += N(r.aport); a.pag13 += N(r.v13); a.meses13++; }
    if (en(k, ...p14)) { a.dias14 += Math.min(30, N(r.dias)) * (N(r.horas) || 1); a.pag14 += N(r.v14); }
    if (k.startsWith(String(anio))) a.fr += N(r.vfr);
    a.nom = r.nombre; a.cia = r.emp; a.nomina = r.nomina;
  }
  const sbu = DB.config.sbu;
  return [...acc.values()].map(a => { const p = IX.pByCed.get(a.ced); const d13 = a.ap13 / 12, d14 = sbu * Math.min(360, a.dias14) / 360;
    return { ...a, p, d13, pend13: p?.d13 === 'SI' ? 0 : Math.max(0, d13 - a.pag13), d14, pend14: p?.d14 === 'SI' ? 0 : Math.max(0, d14 - a.pag14), mens13: p?.d13 || '', mens14: p?.d14 || '', activo: p && !esPasivo(p) }; });
}
function adBeneficios(B) {
  const anio = RAD.anio || +todayIso().slice(0, 4), ks = Object.keys(DB.nomHist || {}).sort();
  if (!ks.length) { B.innerHTML = '<div class="note">Aún no se ha cargado el historial de nóminas mensuales. Use «Datos y reportes → Cargar base 2026 (Dropbox)».</div>'; return; }
  const all = beneficiosHist(anio), base = all.filter(r => (AD.btodo || r.nomina === AREA_T) && r.activo).sort((a, b) => a.cia.localeCompare(b.cia) || a.nom.localeCompare(b.nom));
  let rows = base; const S = k => sum(rows, r => r[k]);
  B.innerHTML = `<div class="card noprint"><div class="row"><label class="f">Año<select id="abA">${opts(uniq([...DB.calendario.map(c => c.anio), anio]).sort(), anio)}</select></label><label class="small"><input type="checkbox" id="abT" ${AD.btodo ? 'checked' : ''}> Incluir ${AREA_T === 'OPERATIVA' ? 'personal administrativo' : 'personal operativo'}</label><button class="btn" id="abX">Exportar (Excel)</button></div>
   <p class="small muted" style="margin-top:8px">Calculado con las nóminas mensuales cargadas (${esc(mesLbl(ks[0]))} a ${esc(mesLbl(ks[ks.length - 1]))}). Décimo tercero: 1/12 de lo aportable de diciembre ${anio - 1} a noviembre ${anio} (se paga hasta el 24 de diciembre). Décimo cuarto (región Costa): SBU × días ÷ 360 de marzo ${anio} a febrero ${anio + 1}. Si la persona lo recibe mensualizado («en rol» = SI) no queda saldo por pagar.</p></div>
   <div class="kpis" id="abK"></div>
   <div class="card"><div id="abT2"></div>
   <p class="small muted">Vacaciones: los sueldos aportables de cada mes se agregaron a la base de vacaciones (Personal → Vacaciones).</p></div>`;
  const btnB = btnX('#abX', 'Exportar (Excel)');
  tablaFiltros($('#abT2'), 'beneficios' + AREA_T, [{ h: 'Empresa', k: 'cia' }, { h: 'Nómina', k: 'nomina' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', f: r => nomP(r.nom) }, { h: 'Meses', k: 'meses13', n: 1, d: 0 }, { h: 'Aportable 13ro', k: 'ap13', n: 1 }, { h: '13ro devengado', k: 'd13', n: 1 }, { h: '13ro en rol', k: 'mens13' }, { h: '13ro pagado mensual', k: 'pag13', n: 1 }, { h: '13ro por pagar', fv: r => r.pend13, html: r => `<b>${fmt(r.pend13)}</b>`, n: 1 }, { h: 'Días 14to', k: 'dias14', n: 1, d: 0 }, { h: '14to acumulado', k: 'd14', n: 1 }, { h: '14to por pagar', k: 'pend14', n: 1 }, { h: 'FR pagado', k: 'fr', n: 1 }], base, { h: 560, ph: 'Nombre, cédula, empresa…', foot: v => { rows = v; return ['TOTAL', '', '', rows.length + ' personas', '', fmt(S('ap13')), fmt(S('d13')), '', fmt(S('pag13')), fmt(S('pend13')), '', fmt(S('d14')), fmt(S('pend14')), fmt(S('fr'))]; }, alCambiar: (v, hay) => { rows = v; btnB(v, hay); $('#abK').innerHTML = `<div class="kpi"><div class="l">Décimo tercero devengado</div><div class="v">${money(S('d13'))}</div><div class="d">pagado mensual ${money(S('pag13'))}</div></div><div class="kpi hi"><div class="l">Décimo tercero por pagar</div><div class="v">${money(S('pend13'))}</div><div class="d">${rows.filter(r => r.pend13 > 0.01).length} personas · diciembre ${anio}</div></div>
   <div class="kpi"><div class="l">Décimo cuarto acumulado</div><div class="v">${money(S('d14'))}</div><div class="d">por pagar ${money(S('pend14'))} · marzo ${anio + 1}</div></div><div class="kpi"><div class="l">Fondos de reserva ${anio}</div><div class="v">${money(S('fr'))}</div><div class="d">pagados en rol</div></div>`; } });
  $('#abA').onchange = e => { RAD.anio = +e.target.value; reArea(); }; $('#abT').onchange = e => { AD.btodo = e.target.checked; reArea(); };
  $('#abX').onclick = () => XL.write(`DECIMOS Y BENEFICIOS ${anio}.xlsx`, [{ name: 'BENEFICIOS', rows: [['EMPRESA', 'NOMINA', 'CEDULA', 'NOMBRES', 'MESES', 'APORTABLE 13RO', '13RO DEVENGADO', '13RO EN ROL', '13RO PAGADO MENSUAL', '13RO POR PAGAR', 'DIAS 14TO', '14TO ACUMULADO', '14TO POR PAGAR', 'FR PAGADO'], ...rows.map(r => [r.cia, r.nomina, r.ced, r.nom, r.meses13, r2(r.ap13), r2(r.d13), r.mens13, r2(r.pag13), r2(r.pend13), r.dias14, r2(r.d14), r2(r.pend14), r2(r.fr)])], widths: [14, 14, 12, 36] }]);
}
/* ---------- Historial de nóminas mensuales ---------- */
function adHistorial(B) {
  const ks = Object.keys(DB.nomHist || {}).sort();
  if (!ks.length) { B.innerHTML = '<div class="note">Aún no se ha cargado el historial de nóminas mensuales. Use «Datos y reportes → Cargar base 2026 (Dropbox)».</div>'; return; }
  if (!ks.includes(AD.hist)) AD.hist = ks[ks.length - 1];
  const all = histRows(AD.hist), rows = all.filter(r => (!AD.hnom || r.nomina === AD.hnom) && (!AD.hcia || r.emp === AD.hcia) && (!AD.hq || norm(r.nombre + ' ' + r.ced + ' ' + r.cargo).includes(norm(AD.hq))));
  const S = k => sum(rows, r => N(r[k]));
  const evo = ks.map(k => { const R = histRows(k).filter(r => !AD.hnom || r.nomina === AD.hnom); return { k: mesLbl(k), n: R.length, ing: sum(R, r => N(r.totIng)), iess: sum(R, r => N(r.iess)), eg: sum(R, r => N(r.totEg)), liq: sum(R, r => N(r.liq)) }; });
  const ING = [['basico', 'Sueldo básico'], ['rep', 'Reporteado'], ['he', 'H. extras'], ['bon', 'Bonif.'], ['aport', 'Aportable'], ['subsidio', 'Subsidio'], ['mov', 'Moviliz.'], ['ali', 'Aliment.'], ['v13', '13'], ['v14', '14'], ['vfr', 'FR'], ['otrosI', 'Otros ing.'], ['totIng', 'Total ingresos']], EG = [['iess', 'IESS'], ['quiro', 'P. quirog.'], ['hipo', 'P. hipot.'], ['prestEmp', 'Préstamos'], ['epp', 'EPPs'], ['multas', 'Multas'], ['anticipos', 'Anticipos'], ['comedor', 'Comedor'], ['otrosD', 'Otros desc.'], ['totEg', 'Total egresos']];
  const ingV = ING.filter(([k]) => S(k)), egV = EG.filter(([k]) => S(k));
  B.innerHTML = `<div class="card noprint"><div class="row"><label class="f">Mes<select id="ahM">${opts(ks.map(k => ({ v: k, l: mesLbl(k) })), AD.hist)}</select></label><label class="f">Nómina<select id="ahN">${opts(['ADMINISTRATIVA', 'OPERATIVA'], AD.hnom, 'TODAS')}</select></label><label class="f">Empresa<select id="ahC">${opts(uniq(all.map(r => r.emp)).sort(), AD.hcia, 'TODAS')}</select></label><label class="f w2">Buscar<input type="search" id="ahQ" value="${esc(AD.hq)}"></label><button class="btn" id="ahX">Exportar mes (Excel)</button></div>
   <p class="small muted" style="margin-top:8px">Nóminas consolidadas cargadas desde Compensación y Remuneraciones › 2026 › CONSOLIDADO (${ks.length} meses). Fuente de este mes: ${esc(DB.nomHist[AD.hist].fuente || '')}.</p></div>
   <div class="kpis"><div class="kpi"><div class="l">${esc(mesLbl(AD.hist))}</div><div class="v">${fmt0(rows.length)}</div><div class="d">colaboradores</div></div><div class="kpi"><div class="l">Total ingresos</div><div class="v">${money(S('totIng'))}</div><div class="d">aportable ${money(S('aport'))}</div></div><div class="kpi"><div class="l">Total egresos</div><div class="v">${money(S('totEg'))}</div><div class="d">IESS ${money(S('iess'))}</div></div><div class="kpi"><div class="l">Líquido</div><div class="v">${money(S('liq'))}</div><div class="d">fin de mes</div></div></div>
   <div class="card"><h3>Evolución mensual${AD.hnom ? ' · ' + nomP(AD.hnom) : ''}</h3>${tableHTML([{ h: 'Mes', k: 'k' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Ingresos', k: 'ing', n: 1 }, { h: 'IESS', k: 'iess', n: 1 }, { h: 'Egresos', k: 'eg', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], evo)}</div>
   <div class="card">${tableHTML([{ h: 'Empresa', k: 'emp' }, { h: 'C. costo', k: 'cc' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', f: r => nomP(r.nombre) }, { h: 'Cargo', k: 'cargo' }, { h: 'Sueldo', k: 'sueldo', n: 1 }, { h: 'Días', k: 'dias', n: 1, d: 0 }, ...ingV.map(([k, h]) => ({ h, f: r => N(r[k]) || null, n: 1 })), ...egV.map(([k, h]) => ({ h, f: r => N(r[k]) || null, n: 1 })), { h: 'Líquido', html: r => `<b>${fmt(r.liq)}</b>`, n: 1 }, { h: 'Pago', k: 'tipoPago' }], rows, { h: 540, foot: ['TOTAL', '', '', rows.length + ' personas', '', '', '', ...ingV.map(([k]) => fmt(S(k))), ...egV.map(([k]) => fmt(S(k))), fmt(S('liq')), ''] })}</div>`;
  $('#ahM').onchange = e => { AD.hist = e.target.value; reArea(); }; $('#ahN').onchange = e => { AD.hnom = e.target.value; reArea(); }; $('#ahC').onchange = e => { AD.hcia = e.target.value; reArea(); }; $('#ahQ').onchange = e => { AD.hq = e.target.value; reArea(); };
  $('#ahX').onclick = () => { const C = histCols(); XL.write(`NOMINA ${mesLbl(AD.hist).toUpperCase()}${AD.hnom ? ' ' + AD.hnom : ''}.xlsx`, [{ name: 'NOMINA', rows: [C.map(c => c.toUpperCase()), ...rows.map(r => C.map(c => r[c]))] }]); };
}
/* ---------- Personal administrativo ---------- */
function adPersonal(B) {
  const L = DB.personal.filter(p => esAdmP(p) && !esPasivo(p)).sort((a, b) => (a.empresa || '').localeCompare(b.empresa || '') || a.nombre.localeCompare(b.nombre));
  let vis = L; const porCia = () => [...groupBy(vis, p => p.empresa || '?')].map(([k, ls]) => ({ k, n: ls.length, s: sum(ls, p => N(p.sueldo)) }));
  B.innerHTML = `<div class="kpis" id="apK"></div>
   <div class="card"><div class="row" style="margin-bottom:10px"><button class="btn" id="apX">Exportar (Excel)</button><button class="btn" id="apGo">Editar fichas en Personal</button></div>
   <div id="apT"></div></div>`;
  const btnP = btnX('#apX', 'Exportar (Excel)');
  tablaFiltros($('#apT'), 'personal' + AREA_T, [{ h: 'Empresa', k: 'empresa' }, { h: 'C. costo', k: 'cc' }, { h: 'Cargo', k: 'cargo' }, { h: 'Cédula', k: 'cedula' }, { h: 'Nombres', f: p => nomP(p.nombre) }, { h: 'Contrato', k: 'contrato' }, { h: 'Jornada', k: 'horas', n: 1 }, { h: 'Sueldo', k: 'sueldo', n: 1 }, { h: 'Ingreso', f: p => fmtDate(p.fIngreso) }, { h: '13 en rol', k: 'd13' }, { h: '14 en rol', k: 'd14' }, { h: 'FR en rol', k: 'fr' }, { h: 'Pago', k: 'tipoPago' }, { h: 'Cuenta', k: 'cuenta' }], L, { h: 600, ph: 'Nombre, cédula, cargo, centro de costo…', foot: v => ['TOTAL', '', '', '', v.length + ' personas', '', '', fmt(sum(v, p => N(p.sueldo))), '', '', '', '', '', ''], alCambiar: (v, hay) => { vis = v; btnP(v, hay); $('#apK').innerHTML = `${porCia().map(x => `<div class="kpi"><div class="l">${esc(x.k)}</div><div class="v">${x.n}</div><div class="d">masa salarial ${money(x.s)}</div></div>`).join('')}`; } });
  $('#apGo').onclick = () => go('personal');
  $('#apX').onclick = () => XL.write(`PERSONAL ${AREA_T}.xlsx`, [{ name: 'PERSONAL', rows: [['EMPRESA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'DEPARTAMENTO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'GENERO', 'F. INGRESO', '13 ER EN ROL', '14 TO EN ROL', 'FR EN ROL', 'TIPO PAGO', '# CUENTA'], ...vis.map(p => [p.empresa, p.cc, p.cargo, p.subcargo, p.depto, p.contrato, p.horas, p.cedula, p.nombre, p.sueldo, p.genero, fmtDate(p.fIngreso), p.d13, p.d14, p.fr, p.tipoPago, p.cuenta])], widths: [14, 18, 26, 20, 16, 20, 6, 12, 36] }]);
}

/* ---------- NÓMINA OPERATIVA · mes de pago (semanas del corte) ---------- */
const AO = { cia: '', cc: '', q: '' };
function corteMes(anio, m) { const c = cortesDe(anio).find(x => x.m === m); if (!c) return null; return { ...c, ini: weekRange(anio, c.sIni).ini, fin: weekRange(anio, c.sFin).fin }; }
const ING_OP = [['basico', 'Sueldo básico'], ['subsidio', 'Subsidio'], ['he', 'Horas extras'], ['bon', 'Bonificación'], ['d13', 'Décimo tercero'], ['d14', 'Décimo cuarto'], ['fr', 'Fondos de reserva'], ['mov', 'Movilización'], ['ali', 'Alimentación'], ['reem', 'Reembolsos'], ['aj', 'Ajustes de sueldo'], ['otrosI', 'Otros ingresos']];
function rolOperHTML(r, anio, m, c) {
  const ln = (a, b) => Math.abs(N(b)) > 0.004 ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
  return `<div class="rol"><div class="rh"><b>${esc(r.cia === 'VIESFRUT' ? DB.config.empresa : r.cia)}</b> · ROL DE PAGOS · ${MESES[m - 1].toUpperCase()} ${anio} (semanas ${c.sIni}–${c.sFin})</div>
   <div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)}<br>${esc(r.p?.cargo || '')}${r.hac ? ' · ' + esc(r.hac) : ''} · ${r.estatus} · Días ${r.dias} · Reporteado ${money(r.rep)}</div>
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${ING_OP.map(([k, l]) => ln(l, r[k])).join('')}<tr class="tt"><td>Total ingresos</td><td class="n">${fmt(r.totIng)}</td></tr></table>
   <table><tr><th colspan="2">DESCUENTOS</th></tr>${Object.entries(r.eg).map(([k, v]) => ln(k === 'ANTICIPOS' ? `Anticipos (semanas ${c.sIni}–${c.sFin - 1})` : nomP(k), v)).join('')}<tr class="tt"><td>Total descuentos</td><td class="n">${fmt(r.totEg)}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(r.liquido)}</div><div class="small">Forma de pago: ${esc(r.p?.tipoPago || '—')}${r.p?.cuenta && r.p.cuenta !== '0' ? ' · Cta. ' + esc(r.p.cuenta) : ''}</div>
   <div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
function xlNominaOper(rows, name) {
  const egK = uniq(rows.flatMap(r => Object.keys(r.eg)));
  XL.write(name, [{ name: 'NOMINA', rows: [['EMPRESA', 'NOMINA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'F. INGRESO', '13 ER', '14 TO', 'FR EN ROL', 'TIPO PAGO', '# CUENTA', 'DIAS LABORADOS', 'SUELDO BASICO', 'DIFERENCIA', 'SUELDO REPORTEADO', 'HORAS EXTRAS', 'BONIFICACION', 'SUB TOTAL APORTABLE', 'SUBSIDIOS VIVIENDA CS', 'MOVILIZACION', 'ALIMENTACION', 'REEMBOLSOS', '13', '14', 'FR', 'AJUSTES DE SUELDOS PENDIENTES', 'OTROS INGRESOS', 'TOTAL DE INGRESOS', ...egK, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'],
    ...rows.map(r => [r.cia, r.nomina, r.hac, r.p?.cargo || '', r.p?.subcargo || '', r.p?.contrato || '', r.horas, r.ced, r.nom, r.sueldo, fmtDate(r.p?.fIngreso), r.p?.d13 || '', r.p?.d14 || '', r.p?.fr || '', r.p?.tipoPago || '', r.p?.cuenta || '', r.dias, r2(r.basico), r2(r.dif), r2(r.rep), r2(r.he), r2(r.bon), r2(r.aport), r2(r.subsidio), r2(r.mov), r2(r.ali), r2(r.reem), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.aj), r2(r.otrosI), r2(r.totIng), ...egK.map(k => r2(r.eg[k] || 0)), r2(r.totEg), r2(r.liquido)])], widths: [11, 13, 18, 22, 20, 20, 6, 12, 36] }]);
}
function opMes(B) {
  adMesSel('om'); const anio = RAD.anio, m = RAD.m, c = corteMes(anio, m);
  if (!c) { B.innerHTML = `<div class="card"><div class="row">${adMesSel('om')}</div><div class="note">No hay corte de pago configurado para ${MESES[m - 1]} ${anio} (Parámetros → cortes de pago).</div></div>`; adMesBind('om'); return; }
  const hNom = new Map(histRows(`${anio}-${String(m).padStart(2, '0')}`).map(r => [r.ced, r.nomina])), all = calcNominaMensual(anio, c.sIni, c.sFin, { anticipos: true, ultimaEnRol: true, nominaDe: hNom.size ? ced => hNom.get(ced) : null }).filter(r => r.nomina === 'OPERATIVA');
  const rows = all.filter(r => (!AO.cia || r.cia === AO.cia) && (!AO.cc || r.hac === AO.cc) && (!AO.q || norm(r.nom + ' ' + r.ced).includes(norm(AO.q))));
  const hk = `${anio}-${String(m).padStart(2, '0')}`, H = new Map(histRows(hk).filter(r => r.nomina === 'OPERATIVA').map(r => [r.ced, r])), conH = H.size > 0;
  const S = k => sum(rows, r => N(r[k])), R = respVig('OPERATIVA', anio, String(m)), wkAb = []; for (let s = c.sIni; s <= c.sFin; s++) if (!DB.cierres?.[wkKey(anio, s)]) wkAb.push(s);
  const porCia = [...groupBy(rows, r => r.cia)].map(([k, ls]) => ({ k, n: ls.length, rep: sum(ls, r => r.rep), ing: sum(ls, r => r.totIng), eg: sum(ls, r => r.totEg), liq: sum(ls, r => r.liquido) }));
  const porCC = [...groupBy(rows, r => r.hac || '?')].map(([k, ls]) => ({ k, n: ls.length, rep: sum(ls, r => r.rep), liq: sum(ls, r => r.liquido) })).sort((a, b) => b.rep - a.rep);
  const hTot = conH ? sum([...H.values()].filter(h => (!AO.cia || h.emp === AO.cia)), h => N(h.liq)) : 0;
  B.innerHTML = `<div class="card noprint"><div class="row">${adMesSel('om')}<label class="f">Empresa<select id="omC">${opts(uniq(all.map(r => r.cia)).sort(), AO.cia, 'TODAS')}</select></label><label class="f">Centro de costo<select id="omH">${opts(uniq(all.map(r => r.hac)).filter(Boolean).sort(), AO.cc, 'TODOS')}</select></label><label class="f w2">Buscar<input type="search" id="omQ" value="${esc(AO.q)}"></label></div>
   <p class="small muted" style="margin-top:8px">Mes de pago ${MESES[m - 1]} ${anio}: semanas ${c.sIni} a ${c.sFin} (${fmtDate(c.ini)} al ${fmtDate(c.fin)}). ${wkAb.length ? `<b>Semanas abiertas: ${wkAb.join(', ')}</b> — los valores pueden cambiar hasta cerrarlas.` : 'Todas las semanas del mes están cerradas.'} Los pagos de las semanas ${c.sIni} a ${c.sFin - 1} se descuentan como anticipos; la última semana (${c.sFin}) se paga en el líquido de fin de mes, igual que en el archivo de Compensación.</p></div>
  <div class="kpis"><div class="kpi"><div class="l">Colaboradores</div><div class="v">${fmt0(rows.length)}</div><div class="d">${rows.filter(r => r.estatus === 'AFILIADO').length} afiliados · ${rows.filter(r => r.estatus !== 'AFILIADO').length} eventuales</div></div>
   <div class="kpi"><div class="l">Sueldo reporteado</div><div class="v">${money(S('rep'))}</div><div class="d">labores de campo, empaque y cosecha</div></div>
   <div class="kpi"><div class="l">Total ingresos</div><div class="v">${money(S('totIng'))}</div><div class="d">IESS ${money(sum(rows, r => r.eg['APORTE PERSONAL IESS']))} · anticipos ${money(sum(rows, r => r.eg.ANTICIPOS))}</div></div>
   <div class="kpi ${R ? '' : 'hi'}"><div class="l">Líquido fin de mes</div><div class="v">${money(S('liquido'))}</div><div class="d">${R ? 'Cerrado · ' + esc(R.cod) : 'Abierto'}${conH ? ' · nómina entregada' : ''}</div></div></div>
  <div class="grid2"><div class="card"><h3>Por empresa</h3>${tableHTML([{ h: 'Empresa', k: 'k' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Reporteado', k: 'rep', n: 1 }, { h: 'Ingresos', k: 'ing', n: 1 }, { h: 'Egresos', k: 'eg', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], porCia)}</div>
   <div class="card"><h3>Por centro de costo</h3>${tableHTML([{ h: 'Centro de costo', k: 'k' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Reporteado', k: 'rep', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], porCC, { h: 260 })}</div></div>
  <div class="card"><div class="row noprint" style="margin-bottom:10px"><button class="btn pri" id="omPr">Imprimir roles (${rows.length})</button><button class="btn" id="omX">Exportar nómina operativa (Excel)</button><button class="btn ${R ? '' : 'pri'}" id="omCl">${R ? 'Volver a cerrar el mes' : 'Cerrar mes y guardar respaldo'}</button></div>
   ${conH ? `<div class="note small">Mes ya pagado: se muestran los valores de la <b>nómina entregada</b> (Compensación y Remuneraciones · ${esc(mesLbl(hk))}). «Recalculado sistema» es lo que calcula el sistema con las labores y descuentos registrados; las diferencias se listan en Conciliación.</div>` : ''}
   ${tableHTML([{ h: 'Empresa', k: 'cia' }, { h: 'C. costo', k: 'hac' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', html: r => `<a href="#" data-orv="${esc(r.key)}">${esc(nomP(r.nom))}</a>` }, { h: 'Estatus', k: 'estatus' }, { h: 'Días', k: 'dias', n: 1, d: 0 }, { h: 'Básico', k: 'basico', n: 1 }, { h: 'Reporteado', k: 'rep', n: 1 }, { h: 'Subsidio', k: 'subsidio', n: 1 }, { h: '13', k: 'd13', n: 1 }, { h: '14', k: 'd14', n: 1 }, { h: 'FR', k: 'fr', n: 1 }, { h: 'Total ingresos', k: 'totIng', n: 1 },
     { h: 'IESS', f: r => r.eg['APORTE PERSONAL IESS'] || null, n: 1 }, { h: 'Anticipos', f: r => r.eg.ANTICIPOS || null, n: 1 }, { h: 'Préstamos', f: r => r.eg['PRESTAMOS EMPRESARIALES'] || null, n: 1 }, { h: 'Total egresos', k: 'totEg', n: 1 }, { h: 'Líquido', html: r => `<b class="${r.liquido < -0.01 ? 'c-cr' : ''}">${fmt(r.liquido)}</b>`, n: 1 },
     ...(conH ? [{ h: 'Recalculado sistema', f: r => r.sis ? r2(r.sis.liquido) : null, n: 1 }, { h: 'Dif. líquido', html: r => { if (!r.sis) return '<span class="muted">solo en nómina</span>'; const d = r2(r.liquido - r.sis.liquido); return `<span class="${Math.abs(d) > 1 ? 'c-cr' : 'c-ok'}">${fmt(d)}</span>`; }, n: 1 }] : []),
     { h: 'Pago', f: r => r.p?.tipoPago || '' }], rows, { h: 560, foot: ['TOTAL', '', '', rows.length + ' personas', '', '', fmt(S('basico')), fmt(S('rep')), fmt(S('subsidio')), fmt(S('d13')), fmt(S('d14')), fmt(S('fr')), fmt(S('totIng')), fmt(sum(rows, r => r.eg['APORTE PERSONAL IESS'])), fmt(sum(rows, r => r.eg.ANTICIPOS)), fmt(sum(rows, r => r.eg['PRESTAMOS EMPRESARIALES'])), fmt(S('totEg')), fmt(S('liquido')), ...(conH ? [fmt(hTot), ''] : []), ''] })}</div>`;
  adMesBind('om');
  $('#omC').onchange = e => { AO.cia = e.target.value; reArea(); }; $('#omH').onchange = e => { AO.cc = e.target.value; reArea(); }; $('#omQ').onchange = e => { AO.q = e.target.value; reArea(); };
  $('#omX').onclick = () => xlNominaOper(rows, `NOMINA OPERATIVA ${MESES[m - 1].toUpperCase()} ${anio}.xlsx`);
  $('#omPr').onclick = () => imprimirRoles(rows.map(r => rolOperHTML(r, anio, m, c)), `ROLES OPERATIVOS ${MESES[m - 1]} ${anio}`);
  $$('[data-orv]', B).forEach(a => a.onclick = e => { e.preventDefault(); const r = all.find(x => x.key === a.dataset.orv);
    modal(`<h3>Rol de ${esc(nomP(r.nom))} · ${MESES[m - 1]} ${anio}</h3>${rolOperHTML(r, anio, m, c)}<div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn" id="orNov">＋ Novedad</button><button class="btn" id="orPr">🖨 Imprimir</button><button class="btn pri" id="orCl">Cerrar</button></div>`, () => {
      $('#orCl').onclick = closeModal; $('#orPr').onclick = () => imprimirRoles([rolOperHTML(r, anio, m, c)], 'ROL ' + r.nom); $('#orNov').onclick = () => { closeModal(); novedadRolAdmin({ ced: r.ced, nom: r.nom }, reArea); }; }); });
  $('#omCl').onclick = async () => { if (wkAb.length && !await confirmar(`Hay semanas abiertas (${wkAb.join(', ')}). ¿Cerrar igual la nómina operativa de ${MESES[m - 1]}?`)) return; if (!await confirmar(`Cerrar la nómina operativa de ${MESES[m - 1]} ${anio}: ${all.length} colaboradores · líquido ${money(sum(all, r => r.liquido))}.`)) return;
    const R2 = crearRespaldo('OPERATIVA', anio, String(m), `Nómina operativa ${MESES[m - 1]} ${anio}`, all.map(r => ({ ced: r.ced, nom: r.nom, cia: r.cia, cc: r.hac, nomina: 'OPERATIVA', dias: r.dias, ing: r2(r.totIng), eg: r2(r.totEg), liq: r2(r.liquido), banco: r.p?.tipoPago || '', cta: r.p?.cuenta || '', det: { REPORTEADO: r2(r.rep), ...Object.fromEntries(ING_OP.map(([k, l]) => [l.toUpperCase(), r2(r[k])])), ...Object.fromEntries(Object.entries(r.eg).map(([k, v]) => ['(-) ' + k, r2(v)])) } })));
    await saveNow(); toast('Mes cerrado: ' + R2.cod); reArea(); };
}
function opSemanas(B) {
  adMesSel('os'); const anio = RAD.anio, m = RAD.m, c = corteMes(anio, m);
  if (!c) { B.innerHTML = `<div class="card"><div class="row">${adMesSel('os')}</div><div class="note">No hay corte de pago para ese mes.</div></div>`; adMesBind('os'); return; }
  const W = []; for (let s = c.sIni; s <= c.sFin; s++) { const R = calcRolSemanal(anio, s).filter(r => r.p?.nomina !== 'ADMINISTRATIVA'), wr = weekRange(anio, s), lab = DB.labores.filter(l => l.f >= wr.ini && l.f <= wr.fin);
    W.push({ s, rango: fmtDate(wr.ini) + ' al ' + fmtDate(wr.fin), cer: estadoSemana(anio, s).e === 'CERRADA', n: R.length, campo: sum(lab.filter(l => l._a === 'CAMPO' && !esContratista(l.col)), l => l.tot), cos: sum(lab.filter(l => l._a === 'COSECHA' && !esContratista(l.col)), l => l.tot), emp: sum(lab.filter(l => l._a === 'EMPAQUE'), l => l.tot), ing: sum(R, r => r.ingreso), iess: sum(R, r => r.iess), desc: sum(R, r => r.desc), liq: sum(R, r => r.liquido) }); }
  const S = k => sum(W, w => w[k]);
  B.innerHTML = `<div class="card noprint"><div class="row">${adMesSel('os')}</div><p class="small muted" style="margin-top:8px">Roles semanales del mes de pago ${MESES[m - 1]} ${anio} (semanas ${c.sIni}–${c.sFin}): lo registrado en Campo, Cosecha y Empaque (sin contratistas) en formato de nómina, con los haberes y descuentos cargados en cada semana. Pulse «Ver rol semanal» para revisar la nómina de la semana.</p></div>
   <div class="card">${tableHTML([{ h: 'Semana', k: 's', n: 1, d: 0 }, { h: 'Fechas', k: 'rango' }, { h: 'Estado', html: w => w.cer ? '<span class="pill ok">🔒 CERRADA</span>' : '<span class="pill wa">● EN CURSO</span>' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Campo', k: 'campo', n: 1 }, { h: 'Cosecha', k: 'cos', n: 1 }, { h: 'Empaque', k: 'emp', n: 1 }, { h: 'Ingreso semana', k: 'ing', n: 1 }, { h: 'IESS', k: 'iess', n: 1 }, { h: 'Descuentos', k: 'desc', n: 1 }, { h: 'Líquido pagado', k: 'liq', n: 1 }, { h: '', html: w => `<button class="btn sm" data-osw="${w.s}">Ver rol semanal</button>` }], W,
     { foot: ['TOTAL', '', '', '', fmt(S('campo')), fmt(S('cos')), fmt(S('emp')), fmt(S('ing')), fmt(S('iess')), fmt(S('desc')), fmt(S('liq')), ''] })}</div>`;
  adMesBind('os');
  $$('[data-osw]', B).forEach(b => b.onclick = () => verNominaSemana(anio, +b.dataset.osw, '', ''));
}

/* ---------- Conciliación con las nóminas pagadas (archivos semanales y mensuales) ---------- */
const OC = { tipo: '', sem: '', q: '', pend: true };
function opConcil(B) {
  const K = DB.conciliacion;
  if (!K) { B.innerHTML = '<div class="note">Aún no hay conciliación. Cargue la base en «Datos y reportes → Cargar base 2026 (Dropbox)»: compara cada semana con la nómina pagada y registra los ajustes.</div>'; return; }
  const O = K.obs.map((o, i) => ({ ...o, i })), tipos = uniq(O.map(o => o.tipo)), sems = uniq(O.map(o => o.sem)).sort((a, b) => a - b);
  const L = O.filter(o => (!OC.tipo || o.tipo === OC.tipo) && (!OC.sem || o.sem === +OC.sem) && (!OC.pend || !o.ok) && (!OC.q || norm(o.nom + ' ' + o.ced + ' ' + o.hac).includes(norm(OC.q))));
  const porTipo = tipos.map(t => { const ls = O.filter(o => o.tipo === t); return { t, n: ls.length, pend: ls.filter(o => !o.ok).length, v: sum(ls, o => N(o.dif)) }; });
  const S = K.semanas, mes = s => MESES[(cortesDe(2026).find(c => s >= c.sIni && s <= c.sFin)?.m || 1) - 1];
  B.innerHTML = `<div class="note">Las nóminas entregadas (archivos semanales CONSOLIDADO SEM / CUADRE SEMANA y la nómina operativa mensual) son el resultado final. El sistema comparó cada persona y cada día con lo registrado en Campo, Empaque y Cosecha y registró <b>ajustes de conciliación</b> (código AJCN, área Novedad) para que los ingresos de cada semana y de cada mes cuadren. Las observaciones quedan abajo para ir solventando el origen.</div>
   <div class="kpis"><div class="kpi"><div class="l">Semanas conciliadas</div><div class="v">${S.length}</div><div class="d">${fmt0(sum(S, s => s.personas))} pagos semanales</div></div><div class="kpi"><div class="l">Ajustes registrados</div><div class="v">${fmt0(sum(S, s => s.ajustes))}</div><div class="d">neto ${money(sum(S, s => s.valorAjuste))}</div></div>
    <div class="kpi ${O.filter(o => !o.ok).length ? 'wa' : 'ok'}"><div class="l">Observaciones pendientes</div><div class="v">${fmt0(O.filter(o => !o.ok).length)}</div><div class="d">de ${fmt0(O.length)}</div></div></div>
   <div class="grid2"><div class="card"><h3>Por tipo de observación</h3>${tableHTML([{ h: 'Tipo', k: 't' }, { h: 'Casos', k: 'n', n: 1, d: 0 }, { h: 'Pendientes', k: 'pend', n: 1, d: 0 }, { h: 'Diferencia neta', k: 'v', n: 1 }], porTipo)}</div>
   <div class="card"><h3>Por semana</h3>${tableHTML([{ h: 'Sem', k: 'sem', n: 1, d: 0 }, { h: 'Mes', f: s => mes(s.sem) }, { h: 'Pagado (labores)', k: 'oficial', n: 1 }, { h: 'Sistema antes', k: 'sistemaAntes', n: 1 }, { h: 'Ajuste', k: 'valorAjuste', n: 1 }, { h: 'Fuente', k: 'fuente' }], S, { h: 300, foot: ['TOTAL', '', fmt(sum(S, s => s.oficial)), fmt(sum(S, s => s.sistemaAntes)), fmt(sum(S, s => s.valorAjuste)), ''] })}</div></div>
   <div class="card"><div class="row noprint" style="margin-bottom:10px"><label class="f">Tipo<select id="ocT">${opts(tipos, OC.tipo, 'TODOS')}</select></label><label class="f">Semana<select id="ocS">${opts(sems, OC.sem, 'TODAS')}</select></label><label class="f w2">Buscar<input type="search" id="ocQ" value="${esc(OC.q)}"></label><label class="small"><input type="checkbox" id="ocP" ${OC.pend ? 'checked' : ''}> Solo pendientes</label><button class="btn" id="ocX">Exportar observaciones (Excel)</button></div>
   ${tableHTML([{ h: 'Sem', k: 'sem', n: 1, d: 0 }, { h: 'Tipo', k: 'tipo' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombre', f: o => nomP(o.nom) }, { h: 'Área', k: 'area' }, { h: 'Hacienda / cuadrilla', k: 'hac' }, { h: 'Nómina pagada', k: 'oficial', n: 1 }, { h: 'Sistema', k: 'sistema', n: 1 }, { h: 'Diferencia', k: 'dif', n: 1 }, { h: 'Detalle', k: 'detalle', wrap: 1 }, { h: 'Solventada', html: o => `<input type="checkbox" data-ocok="${o.i}" ${o.ok ? 'checked' : ''}>` }], L.slice(0, 1500), { h: 560 })}${L.length > 1500 ? `<p class="small muted">Mostrando 1.500 de ${fmt0(L.length)}; use los filtros o exporte a Excel.</p>` : ''}</div>`;
  $('#ocT').onchange = e => { OC.tipo = e.target.value; reArea(); }; $('#ocS').onchange = e => { OC.sem = e.target.value; reArea(); }; $('#ocQ').onchange = e => { OC.q = e.target.value; reArea(); }; $('#ocP').onchange = e => { OC.pend = e.target.checked; reArea(); };
  $$('[data-ocok]', B).forEach(c => c.onchange = () => { const o = K.obs[+c.dataset.ocok]; o.ok = c.checked; o.okPor = USR?.usuario || ''; o.okTs = new Date().toISOString(); save(); });
  $('#ocX').onclick = () => XL.write('OBSERVACIONES CONCILIACION NOMINA 2026.xlsx', [{ name: 'OBSERVACIONES', rows: [['SEMANA', 'MES', 'TIPO', 'CEDULA', 'NOMBRE', 'AREA', 'HACIENDA', 'NOMINA PAGADA', 'SISTEMA', 'DIFERENCIA', 'DETALLE', 'SOLVENTADA'], ...L.map(o => [o.sem, mes(o.sem), o.tipo, o.ced, o.nom, o.area, o.hac, o.oficial, o.sistema, o.dif, o.detalle, o.ok ? 'SI' : 'NO'])], widths: [8, 11, 34, 12, 34, 10, 18, 12, 12, 12, 60, 10] }, { name: 'SEMANAS', rows: [['SEMANA', 'MES', 'FUENTE', 'PERSONAS', 'PAGADO (LABORES)', 'SISTEMA ANTES', 'N° AJUSTES', 'VALOR AJUSTE'], ...S.map(s => [s.sem, mes(s.sem), s.fuente, s.personas, s.oficial, s.sistemaAntes, s.ajustes, s.valorAjuste])] }]);
}
