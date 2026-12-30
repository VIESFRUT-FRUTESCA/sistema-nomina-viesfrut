/* ===== Roles de pago semanales (solo área OPERATIVA): estado abierto/cerrado, color por mes del calendario ===== */
const MES_COLOR = ['#4f8fd6', '#d65c8a', '#3fae8a', '#e0a030', '#8a6fd1', '#2fa7b8', '#e0703a', '#7aa83a', '#c0504d', '#5b6fae', '#b08a3e', '#3f8f5f'];
function estadoSemana(anio, s) {
  const k = wkKey(anio, s), c = DB.cierres?.[k], reab = DB.semReab?.[k];
  if (c) return { e: 'CERRADA', por: c.u || '', fecha: c.fecha };
  if (reab) return { e: 'REABIERTA', por: reab.u, fecha: reab.ts, motivo: reab.motivo };
  if (DB.semOficial?.[k]) return { e: 'CERRADA', oficial: true };
  return { e: 'ABIERTA' };
}
const rolesOper = (anio, s) => calcRolSemanal(anio, s).filter(r => !soloAdm(r));
let RS_HOST = null;
function refrescarRolesSem() { if (RS_HOST && document.body.contains(RS_HOST)) renderRolesSemanales(RS_HOST); }
function renderRolesSemanales(B) {
  if (!NM.anio) NM.anio = +todayIso().slice(0, 4); RS_HOST = B;
  const anio = NM.anio, nW = weeksOfYear(anio), hoy = todayIso();
  const cnt = { CERRADA: 0, ABIERTA: 0, REABIERTA: 0 }, porMes = Array.from({ length: 12 }, () => []);
  for (let s = 1; s <= nW; s++) {
    const R = weekRange(anio, s), c = corteDeSemana(anio, s), m = c ? c.m : +R.ini.slice(5, 7), st = estadoSemana(anio, s), fut = R.ini > hoy;
    if (!fut) cnt[st.e]++;
    porMes[m - 1].push(`<button class="wk ${fut ? 'fut' : st.e.toLowerCase()}" style="--mc:${MES_COLOR[m - 1]}" data-wk="${s}" title="Semana ${s} · ${fmtDate(R.ini)} al ${fmtDate(R.fin)} · ${fut ? 'futura' : st.e.toLowerCase()}"><b>Sem ${s}</b><span>${fmtDate(R.ini).slice(0, 5)}</span><i>${fut ? '' : st.e === 'CERRADA' ? '🔒' : st.e === 'REABIERTA' ? '↺' : '●'}</i></button>`);
  }
  B.innerHTML = `<div class="card"><div class="row" style="align-items:center;gap:14px"><label class="f">Año<select id="rsA">${opts(uniq([...DB.calendario.map(c => c.anio), anio]).sort(), anio)}</select></label><span class="small"><b>${cnt.CERRADA}</b> cerradas · <b>${cnt.ABIERTA}</b> abiertas${cnt.REABIERTA ? ` · <b style="color:#c46a00">${cnt.REABIERTA}</b> reabiertas` : ''}</span>
    <span class="small muted" style="margin-left:auto">Color = mes del calendario de pagos · 🔒 cerrada · ● abierta · ↺ reabierta</span></div>
   <div class="wkH">${porMes.map((L, i) => `<div class="wkCol" style="--mc:${MES_COLOR[i]}"><div class="wkMes">${MESES[i]}</div>${L.join('')}</div>`).join('')}</div></div>`;
  $('#rsA', B).onchange = e => { NM.anio = +e.target.value; renderRolesSemanales(B); };
  $$('[data-wk]', B).forEach(b => b.onclick = () => abrirRolSemana(anio, +b.dataset.wk));
}
function abrirRolSemana(anio, s, q = '', det = false) {
  const R = weekRange(anio, s), c = corteDeSemana(anio, s), m = c ? c.m : +R.ini.slice(5, 7), st = estadoSemana(anio, s), all = rolesOper(anio, s);
  const rows = all.filter(r => !q || norm(r.nom + ' ' + r.ced + ' ' + r.hac).includes(norm(q))).sort((a, b) => a.nom.localeCompare(b.nom));
  const T = k => sum(all, r => N(r[k])), afi = all.filter(r => r.estatus === 'AFILIADO').length, neg = all.filter(r => r.liquido < 0).length;
  const pill = st.e === 'CERRADA' ? `<span class="pill ok">🔒 CERRADA</span>` : st.e === 'REABIERTA' ? `<span class="pill wa">↺ REABIERTA</span>` : `<span class="pill nd">● ABIERTA</span>`;
  const fut = R.ini > todayIso();
  modal(`<div class="rsM"><div class="rsH" style="--mc:${MES_COLOR[m - 1]}"><div><div class="rsT">Semana ${s} <small>${fmtDate(R.ini)} – ${fmtDate(R.fin)}</small></div><div class="small muted">Rol de pagos operativo · ${pill}${st.e === 'CERRADA' && st.oficial ? ' <span class="small muted">nómina entregada</span>' : ''}${st.e === 'REABIERTA' ? ` <span class="small muted">por ${esc(st.por)} ${esc(st.motivo || '')}</span>` : ''}</div></div><button class="btn" id="rsmX">✕</button></div>
   <div class="kpis"><div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(all.length)}</div><div class="d">${afi} afiliados · ${all.length - afi} eventuales</div></div>
    <div class="kpi"><div class="l">Ingresos</div><div class="v">${money(T('ingreso'))}</div></div><div class="kpi"><div class="l">Descuentos</div><div class="v">${money(T('iess') + T('desc'))}</div></div>
    <div class="kpi hi"><div class="l">Líquido a pagar</div><div class="v">${money(T('liquido'))}</div>${neg ? `<div class="d" style="color:#b42318">${neg} con líquido negativo</div>` : ''}</div></div>
   <div class="row" style="gap:8px;margin:6px 0 10px;align-items:center"><input type="search" id="rsmQ" value="${esc(q)}" placeholder="Buscar trabajador, cédula o hacienda" style="flex:1;min-width:200px">
    <button class="btn" id="rsmD">${det ? 'Ocultar lista' : 'Ver trabajadores'}</button><button class="btn" id="rsmXl">Excel</button><button class="btn" id="rsmP">Imprimir roles</button>
    ${fut ? '' : st.e === 'CERRADA' ? (reabreSem() ? '<button class="btn dan" id="rsmOpen">Reabrir semana</button>' : '') : (can('nomina', 'cerrar') || verAdmin() ? '<button class="btn pri" id="rsmClose">Cerrar semana</button>' : '')}</div>
   ${avisoPorAprobar(all, anio, s)}${avisoSaldos(all, anio, s)}${det || q ? `<div class="tw" style="max-height:52vh"><table class="t"><thead><tr><th>Trabajador</th><th>Hacienda</th><th>Estatus</th><th class="n">Días</th><th class="n">Ingreso</th><th class="n">Descuentos</th><th class="n">Líquido</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(nomP(r.nom))}<div class="small muted">${esc(r.ced)} · ${esc(r.cia)}</div></td><td>${esc(r.hac)}</td><td>${esc(r.estatus)}</td><td class="n">${fmt0(r.nd)}</td><td class="n">${fmt(r.ingreso)}</td><td class="n">${fmt(N(r.iess) + N(r.desc))}</td><td class="n"><b style="${r.liquido < 0 ? 'color:#b42318' : ''}">${fmt(r.liquido)}</b></td><td><button class="btn sm" data-rrol="${esc(r.key)}">Ver rol</button></td></tr>`).join('') || '<tr><td colspan="8" class="muted">Sin resultados</td></tr>'}</tbody></table></div>` : `<p class="small muted" style="text-align:center;padding:14px 0">Busque un trabajador o pulse «Ver trabajadores» para revisar los roles individuales.</p>`}</div>`, M => {
    $('#rsmX', M).onclick = closeModal; bindSaldos(M, anio, s, () => abrirRolSemana(anio, s, q, det));
    const qi = $('#rsmQ', M); qi.onkeydown = e => { if (e.key === 'Enter') abrirRolSemana(anio, s, qi.value, det); }; qi.onsearch = () => abrirRolSemana(anio, s, qi.value, det);
    $('#rsmD', M).onclick = () => abrirRolSemana(anio, s, q, !det);
    $('#rsmXl', M).onclick = () => XL.write(`ROL SEMANA ${s} ${anio}.xlsx`, [{ name: 'SEMANA ' + s, rows: [['CEDULA', 'CIA', 'HACIENDA', 'NOMBRE', 'ESTATUS', 'DIAS', 'LABORES', 'VALOR GANADO', 'INGRESO SEMANA', 'SUELDO BASICO', 'SUBSIDIO', '13RO', '14TO', 'F RESERVA', 'IESS', 'PRESTAMOS', 'EPPS', 'OTROS DESCUENTOS', 'OTROS INGRESOS', 'LIQUIDO', 'PAGO', 'CUENTA'], ...all.map(r => [r.ced, r.cia, r.hac, r.nom, r.estatus, r.nd, r2(r.total), r2(r.valGan), r2(r.ingreso), r2(r.basico), r2(r.subsidio), r2(r.d13), r2(r.d14), r2(r.fr), r2(r.iess), r2(r.prest), r2(r.epp), r2(r.movEg), r2(r.movIn), r2(r.liquido), r.pago, r.cuenta])], widths: [12, 12, 16, 34] }]);
    $('#rsmP', M).onclick = () => imprimirRoles((q ? rows : all).map(r => rolSemanalHTML(r, R)), 'Roles semana ' + s);
    $$('[data-rrol]', M).forEach(b => b.onclick = () => verRolSemanaPersona(anio, s, b.dataset.rrol, q, det));
    if ($('#rsmClose', M)) $('#rsmClose', M).onclick = async () => { if (await cerrarSemanaRol(anio, s, all)) { refrescarRolesSem(); abrirRolSemana(anio, s, q, det); } };
    if ($('#rsmOpen', M)) $('#rsmOpen', M).onclick = async () => { if (await reabrirSemanaRol(anio, s)) { refrescarRolesSem(); abrirRolSemana(anio, s, q, det); } };
  });
}
function verRolSemanaPersona(anio, s, key, q, det) {
  const R = weekRange(anio, s), r = rolesOper(anio, s).find(x => x.key === key); if (!r) return;
  modal(`<div class="rsM"><div class="row" style="justify-content:space-between;margin-bottom:8px"><button class="btn" id="rpB">← Semana ${s}</button><div class="row" style="gap:8px"><button class="btn" id="rpP">Imprimir</button><button class="btn" id="rpX">✕</button></div></div>${rolSemanalHTML(r, R)}</div>`, M => {
    $('#rpB', M).onclick = () => abrirRolSemana(anio, s, q, det); $('#rpX', M).onclick = closeModal; $('#rpP', M).onclick = () => imprimirRoles([rolSemanalHTML(r, R)], 'Rol ' + r.nom);
  });
}
async function cerrarSemanaRol(anio, s, all) {
  const k = wkKey(anio, s), R = weekRange(anio, s);
  if (DB.semReab?.[k] && !DB.cierres?.[k]) { // semana entregada que se reabrió: se vuelve a cerrar
    if (!await confirmar(`¿Volver a cerrar la semana ${s}?`)) return false;
    delete DB.semReab[k]; audit('Semana cerrada nuevamente', k); await saveNow(); toast(`Semana ${s} cerrada`); return true;
  }
  { const sf = rxSinFicha(anio, s); if (sf.length) { avisar(`No se puede cerrar la semana ${s}: ${sf.length} persona(s) del Excel no están en Personal. Regístrelas primero:\n\n${sf.slice(0, 15).map(f => `• ${f.nom} · ${f.ced}`).join('\n')}${sf.length > 15 ? '\n…' : ''}`); return false; } }
  const neg = all.filter(r => r.liquido < 0).length;
  if (neg && !await confirmar(`${neg} trabajador(es) con líquido negativo. ¿Cerrar de todos modos?`)) return false;
  if (!rolX(k)) { const ab = diasCampoAbiertos(R.ini, R.fin); if (ab.length && !await confirmar(`${ab.length} día(s) de campo tienen programa sin «Cierre de labores» (${ab.slice(0, 6).map(([f, h]) => fmtDate(f) + ' ' + h).join(', ')}${ab.length > 6 ? '…' : ''}). Esas labores NO se pagan hasta cerrarlos. ¿Cerrar la semana de todos modos?`)) return false; }
  if (!await confirmar(`Cerrar la semana ${s}: ${all.length} trabajadores · ${money(sum(all, r => r.liquido))}. Se aplican las cuotas de préstamos y EPPs.${(L => L.length ? ` Incluye el saldo completo de ${L.length} persona(s) que ya no registran labores.` : '')(all.filter(r => r.sf && !r.sf.solo && !r.sf.espera))}${(L => L.length ? `\n\nAtención: ${L.length} persona(s) con préstamo no aparecen en la semana siguiente porque su área aún no la registra; se les descuenta solo la cuota.` : '')(all.filter(r => r.sf?.espera))}${txtPorAprobar(all)}\n\nDespués solo el administrador o el superadministrador podrán reabrirla.`)) return false;
  const full = calcRolSemanal(anio, s), ap = [];
  for (const r of full) { (r.pr || []).filter(o => !o.c.reg).forEach(o => { o.x.pagos = o.x.pagos || {}; o.x.pagos[k] = r2(o.c.v); ap.push({ t: 'P', id: o.x.id, v: o.c.v }); if (prestSaldo(o.x) <= 0.009) o.x.estado = 'LIQUIDADO'; }); (r.ep || []).filter(o => !o.c.reg).forEach(o => { o.x.pagos = o.x.pagos || {}; o.x.pagos[k] = r2(o.c.v); ap.push({ t: 'E', id: o.x.id, v: o.c.v }); }); (r.prCero || []).forEach(o => { o.x.pagos[k] = 0; ap.push({ t: 'P', id: o.x.id, v: 0 }); }); (r.epCero || []).forEach(o => { o.x.pagos[k] = 0; ap.push({ t: 'E', id: o.x.id, v: 0 }); }); }
  DB.cierres[k] = { condLab: Object.fromEntries(laboresCampoList().map(t => [t.cod, condLabor(t.cod, R.ini)])), frecuencias: Object.fromEntries(CARGOS.map(c => [c, N(progCfg(c, R.ini).ciclo)])), fecha: new Date().toISOString(), aplicados: ap, liquido: r2(sum(full, r => r.liquido)), trabajadores: full.length, u: USR.usuario };
  if (DB.semReab) delete DB.semReab[k];
  const rsp = crearRespaldo('SEMANAL', anio, String(s), `Semana ${s} ${anio}`, full.map(CAMPOS_RSP), { fechaPago: addDays(R.fin, 5) }); DB.cierres[k].respaldo = rsp.cod; cbAuto('OPE-SEM', anio, 0, s); cbAuto('OTR-SEM', anio, 0, s);
  audit('Cierre de semana', `${k} · ${ap.length} cuotas · ${money(DB.cierres[k].liquido)}`); await saveNow(); toast(`Semana ${s} cerrada`); return true;
}
async function reabrirSemanaRol(anio, s) {
  if (!reabreSem()) { toast('Solo el administrador o el superadministrador pueden reabrir una semana cerrada'); return false; }
  const k = wkKey(anio, s), c = DB.cierres?.[k];
  const motivo = await dialogo({ msg: `Reabrir la semana ${s} para un cambio. Indique el motivo (quedará registrado). Recuerde volver a cerrarla.`, input: true, ok: 'Reabrir', peligro: true });
  if (motivo === null) return false;
  if (c) { for (const a of c.aplicados || []) { const x = (a.t === 'P' ? DB.prestamos : DB.epps).find(z => z.id === a.id); if (x && x.pagos) { delete x.pagos[k]; if (a.t === 'P' && prestSaldo(x) > 0.009) x.estado = 'PENDIENTE'; } }
    delete DB.cierres[k]; (DB.respaldos || []).filter(x => x.tipo === 'SEMANAL' && x.anio === anio && x.ref === String(s) && x.estado === 'VIGENTE').forEach(x => { x.estado = 'ANULADO'; x.anulado = { u: USR.usuario, ts: new Date().toISOString(), motivo: 'semana reabierta: ' + motivo }; }); }
  (DB.semReab = DB.semReab || {})[k] = { u: USR.usuario, ts: new Date().toISOString(), motivo };
  audit('Semana reabierta', `${k} · ${motivo}`); await saveNow(); toast(`Semana ${s} reabierta`); return true;
}
/* ===== Nóminas mensuales cerradas (operativa y administrativa) ===== */
const HI_ING = [['basico', 'Sueldo básico'], ['he', 'Horas extras'], ['bon', 'Bonificación'], ['aj', 'Ajustes de sueldo'], ['subsidio', 'Subsidio vivienda'], ['subsidio2', 'Otros subsidios'], ['mov', 'Movilización'], ['ali', 'Alimentación'], ['reem', 'Reembolsos'], ['v13', 'Décimo tercero'], ['v14', 'Décimo cuarto'], ['vfr', 'Fondo de reserva'], ['otrosI', 'Otros ingresos']];
const HI_EG = [['iess', 'Aporte personal IESS'], ['extC', 'Extensión cónyuge'], ['pension', 'Pensión alimenticia'], ['renta', 'Impuesto a la renta'], ['quiro', 'Préstamo quirografario'], ['hipo', 'Préstamo hipotecario'], ['prestEmp', 'Préstamos empresariales'], ['epp', 'EPPs y uniformes'], ['multas', 'Multas'], ['diasNoLab', 'Días no laborados'], ['falta', 'Falta injustificada'], ['anticipos', 'Anticipos'], ['subsIess', 'Subsidio IESS'], ['comedor', 'Comedor'], ['otrosD', 'Otros descuentos'], ['pagoMas', 'Pago de más'], ['dctoGuerra', 'Dcto. baja producción']];
function nominaMesCerrada(anio, m, nomina) {
  const k = `${anio}-${String(m).padStart(2, '0')}`, H = DB.nomHist?.[k] ? histRows(k).filter(r => r.nomina === nomina) : [];
  if (H.length) return { fuente: 'NOMINA', k, rows: H.map(r => ({ ...r, nom: r.nombre, cia: r.emp, ing: N(r.totIng), eg: N(r.totEg), liq: N(r.liq) })) };
  const R = (DB.respaldos || []).find(x => x.tipo === nomina && x.anio === anio && String(x.ref) === String(m) && x.estado === 'VIGENTE');
  if (R) return { fuente: 'CIERRE', k, cod: R.cod, rows: R.filas.map(f => ({ ...f, nombre: f.nom, emp: f.cia, totIng: f.ing, totEg: f.eg })) };
  return null;
}
function renderNominasMes(B) {
  const anio = NM.anio, hoy = todayIso().slice(0, 7), NOMS = verAdmin() ? ['OPERATIVA', 'ADMINISTRATIVA'] : ['OPERATIVA'];
  const celda = (nomina, m) => {
    const k = `${anio}-${String(m).padStart(2, '0')}`, C = nominaMesCerrada(anio, m, nomina), fut = k > hoy, tot = C ? sum(C.rows, r => r.liq) : 0;
    if (C) return `<button class="nmC cerr" data-nm="${nomina}|${m}"><span class="pill ok">🔒 Cerrado</span><b>${money(tot)}</b><small>${C.rows.length} personas</small></button>`;
    if (fut) return `<div class="nmC fut"><span class="muted small">—</span></div>`;
    return `<button class="nmC proc" data-np="${nomina}"><span class="pill wa">● En proceso</span><small>trabajar en ${nomina === 'OPERATIVA' ? 'Rol operativo' : 'Rol administrativo'} →</small></button>`;
  };
  B.innerHTML = `<div class="card"><table class="nmT"><thead><tr><th>Mes</th>${NOMS.map(n => `<th>${n === 'OPERATIVA' ? 'Operativa' : 'Administrativa'}</th>`).join('')}</tr></thead>
   <tbody>${MESES.map((x, i) => `<tr><td><span class="nmMes" style="--mc:${MES_COLOR[i]}">${x}</span></td>${NOMS.map(n => `<td>${celda(n, i + 1)}</td>`).join('')}</tr>`).join('')}</tbody></table>
   <p class="small muted" style="margin-top:8px">Pulse un mes cerrado para ver la nómina y los roles; los meses en proceso se trabajan en ${verAdmin() ? 'Rol operativo / Rol administrativo' : 'Rol operativo'}.</p></div>`;
  $$('[data-nm]', B).forEach(b => b.onclick = () => { const [n, m] = b.dataset.nm.split('|'); abrirNominaMes(anio, +m, n); });
  $$('[data-np]', B).forEach(b => b.onclick = () => go(b.dataset.np === 'OPERATIVA' ? 'operativa' : 'administrativo'));
}
function abrirNominaMes(anio, m, nomina, q = '', det = false, cia = '') {
  const C = nominaMesCerrada(anio, m, nomina); if (!C) return;
  const all = C.rows, rows = all.filter(r => (!cia || r.emp === cia) && (!q || norm(r.nombre + ' ' + r.ced + ' ' + (r.cargo || '') + ' ' + (r.cc || '')).includes(norm(q)))).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
  const S = (L, k) => sum(L, r => N(r[k])), porEmp = [...groupBy(all, r => r.emp)].map(([e, L]) => ({ e, n: L.length, ing: S(L, 'totIng'), eg: S(L, 'totEg'), liq: S(L, 'liq') }));
  modal(`<div class="rsM"><div class="rsH" style="--mc:${MES_COLOR[m - 1]}"><div><div class="rsT">Nómina ${nomina.toLowerCase()} <small>${MESES[m - 1]} ${anio}</small></div><div class="small muted"><span class="pill ok">🔒 CERRADA</span> ${C.fuente === 'NOMINA' ? 'nómina entregada' : 'cierre ' + esc(C.cod)}</div></div><button class="btn" id="nmX">✕</button></div>
   <div class="kpis"><div class="kpi"><div class="l">Personas</div><div class="v">${fmt0(all.length)}</div><div class="d">${all.filter(r => N(r.iess) > 0).length} afiliados con aporte</div></div><div class="kpi"><div class="l">Ingresos</div><div class="v">${money(S(all, 'totIng'))}</div></div><div class="kpi"><div class="l">Descuentos</div><div class="v">${money(S(all, 'totEg'))}</div></div><div class="kpi hi"><div class="l">Líquido</div><div class="v">${money(S(all, 'liq'))}</div></div></div>
   <div class="tw"><table class="t"><thead><tr><th>Empresa</th><th class="n">Personas</th><th class="n">Ingresos</th><th class="n">Descuentos</th><th class="n">Líquido</th></tr></thead><tbody>${porEmp.map(x => `<tr class="${cia === x.e ? 'sel' : ''}" data-ce="${esc(x.e)}" style="cursor:pointer"><td>${esc(x.e)}</td><td class="n">${x.n}</td><td class="n">${fmt(x.ing)}</td><td class="n">${fmt(x.eg)}</td><td class="n"><b>${fmt(x.liq)}</b></td></tr>`).join('')}</tbody></table></div>
   <div class="row" style="gap:8px;margin:10px 0;align-items:center"><input type="search" id="nmQ" value="${esc(q)}" placeholder="Buscar persona, cédula o cargo" style="flex:1;min-width:200px">${cia ? `<button class="btn" id="nmCx">${esc(cia)} ✕</button>` : ''}<button class="btn" id="nmD">${det ? 'Ocultar lista' : 'Ver personas'}</button><button class="btn" id="nmXl">Excel</button><button class="btn" id="nmPr">Imprimir roles</button></div>
   ${det || q || cia ? `<div class="tw" style="max-height:46vh"><table class="t"><thead><tr><th>Persona</th><th>Cargo / C. costo</th><th class="n">Días</th><th class="n">Ingresos</th><th class="n">Descuentos</th><th class="n">Líquido</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${esc(nomP(r.nombre))}<div class="small muted">${esc(r.ced)} · ${esc(r.emp)}</div></td><td>${esc(r.cargo || '')}<div class="small muted">${esc(r.cc || '')}</div></td><td class="n">${fmt0(N(r.dias))}</td><td class="n">${fmt(N(r.totIng))}</td><td class="n">${fmt(N(r.totEg))}</td><td class="n"><b>${fmt(N(r.liq))}</b></td><td><button class="btn sm" data-nr="${i}">Ver rol</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sin resultados</td></tr>'}</tbody></table></div>` : '<p class="small muted" style="text-align:center;padding:10px 0">Pulse una empresa, busque una persona o «Ver personas» para revisar los roles.</p>'}</div>`, M => {
    const re = (a = {}) => abrirNominaMes(anio, m, nomina, a.q ?? q, a.det ?? det, a.cia ?? cia);
    $('#nmX', M).onclick = closeModal; const qi = $('#nmQ', M); qi.onkeydown = e => { if (e.key === 'Enter') re({ q: qi.value }); }; qi.onsearch = () => re({ q: qi.value });
    $('#nmD', M).onclick = () => re({ det: !det }); if ($('#nmCx', M)) $('#nmCx', M).onclick = () => re({ cia: '' });
    $$('[data-ce]', M).forEach(t => t.onclick = () => re({ cia: t.dataset.ce }));
    $('#nmXl', M).onclick = () => { const Cc = C.fuente === 'NOMINA' ? histCols() : ['emp', 'nomina', 'cc', 'ced', 'nombre', 'dias', 'totIng', 'totEg', 'liq', 'banco', 'cta']; XL.write(`NOMINA ${nomina} ${MESES[m - 1].toUpperCase()} ${anio}.xlsx`, [{ name: 'NOMINA', rows: [Cc.map(c => c.toUpperCase()), ...all.map(r => Cc.map(c => r[c]))] }]); };
    $('#nmPr', M).onclick = () => imprimirRoles((q || cia ? rows : all).map(r => rolMensualHTML(r, nomina, m, anio)), `Roles ${nomina.toLowerCase()} ${MESES[m - 1]} ${anio}`);
    $$('[data-nr]', M).forEach(b => b.onclick = () => { const r = rows[+b.dataset.nr]; modal(`<div class="rsM"><div class="row" style="justify-content:space-between;margin-bottom:8px"><button class="btn" id="rmB">← ${MESES[m - 1]}</button><div class="row" style="gap:8px"><button class="btn" id="rmP">Imprimir</button><button class="btn" id="rmX">✕</button></div></div>${rolMensualHTML(r, nomina, m, anio)}</div>`, M2 => { $('#rmB', M2).onclick = () => re(); $('#rmX', M2).onclick = closeModal; $('#rmP', M2).onclick = () => imprimirRoles([rolMensualHTML(r, nomina, m, anio)], 'Rol ' + r.nombre); }); });
  });
}
function rolMensualHTML(r, nomina, m, anio) {
  const line = (a, b) => Math.abs(N(b)) > 0.004 ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
  const ing = HI_ING.some(([k]) => k in r) ? HI_ING.map(([k, l]) => line(l, r[k])).join('') : Object.entries(r.det || {}).filter(([k]) => !k.startsWith('(-)')).map(([k, v]) => line(k, v)).join('');
  const eg = HI_EG.some(([k]) => k in r) ? HI_EG.map(([k, l]) => line(l, r[k])).join('') : Object.entries(r.det || {}).filter(([k]) => k.startsWith('(-)')).map(([k, v]) => line(k.slice(4), v)).join('');
  return `<div class="rol"><div class="rh"><b>${esc(r.emp || DB.config.empresa)}</b> · ROL DE PAGOS ${nomina} · ${MESES[m - 1].toUpperCase()} ${anio}</div>
   <div class="rp"><b>${esc(r.nombre)}</b> · C.I. ${esc(r.ced)} · ${esc(r.cargo || '')} · ${esc(r.cc || '')} · ${fmt0(N(r.dias))} días</div>
   ${(() => { const p = IX.pByCed.get(String(r.ced)), ini = `${anio}-${String(m).padStart(2, '0')}-01`, fin = `${anio}-${String(m).padStart(2, '0')}-${String(diasMes(anio, m)).padStart(2, '0')}`, h = p && Array.isArray(p.histCont) ? p.histCont.filter(x => x.hasta >= ini && x.desde <= fin) : []; return (h.length ? `<div class="rpN">Cambio de contrato en el periodo: ${h.map(x => `${esc(x.contrato)} hasta ${fmtDate(x.hasta)}`).join(' · ')} · ${esc(p.contrato)} desde ${fmtDate(p.contDesde)}</div>` : ''); })()}
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${ing}<tr class="tt"><td>Total ingresos</td><td class="n">${fmt(N(r.totIng))}</td></tr></table>
   <table><tr><th colspan="2">DESCUENTOS</th></tr>${eg}<tr class="tt"><td>Total descuentos</td><td class="n">${fmt(N(r.totEg))}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(N(r.liq))}</div><div class="firma">______________________<br>Recibí conforme · ${esc(r.nombre)}</div></div>`;
}
/* ===== Nómina de UNA semana en formato de nómina mensual (Campo, Empaque, Cosecha) ===== */
const CUADRILLA = new Proxy({}, { get: (o, g) => (typeof aliasCuad === 'function' ? aliasCuad(g) : '') || undefined });
function nominaSemana(anio, s) {
  const R = weekRange(anio, s), base = rolesOper(anio, s), vistos = new Set(base.map(r => r.ced || r.key)), out = [];
  const cuad = new Map(); for (const l of DB.labores) if (l.f >= R.ini && l.f <= R.fin && l._a === 'EMPAQUE') { const k = l.ced || ('N:' + l.nom), g = CUADRILLA[norm(l.grp || '')] || (/QUIMI|MOLINA|CRUZ/.exec(norm(l.grp || l.src || '')) || [])[0]; if (g) { const m = cuad.get(k) || {}; m[g] = (m[g] || 0) + N(l.tot); cuad.set(k, m); } }
  const cuadDe = k => { const m = cuad.get(k); return m ? Object.entries(m).sort((a, b) => b[1] - a[1])[0][0] : ''; };
  for (const r of base) {
    const ingX = {}, egX = {};
    if (r.oficial) { for (const [t, v] of Object.entries(r.mv || {})) if (Math.abs(N(v)) > 0.004) (/AJUSTE|FONDO DE RESERVA/.test(t) ? ingX : egX)[t] = N(v); }
    else {
      for (const [t, v] of Object.entries(r.mv || {})) if (Math.abs(N(v)) > 0.004) (TIPOS_MOV.ingreso.includes(t) ? ingX : egX)[t] = N(v);
      (r.pr || []).forEach(o => { const t = 'PRÉSTAMO ' + (o.x.razon || 'EMPRESA').toUpperCase(); egX[t] = (egX[t] || 0) + N(o.c.v); });
      if (N(r.epp) > 0) egX['EPPs Y UNIFORMES'] = N(egX['EPPs Y UNIFORMES']) + N(r.epp);
    }
    const totIng = r2(N(r.ingreso) + sum(Object.values(ingX))), eg = { 'APORTE PERSONAL IESS': N(r.iess), ...egX };
    let totEg = r2(sum(Object.values(eg))); const dif = r2(totIng - totEg - N(r.liquido)); if (Math.abs(dif) > 0.01) { eg['OTROS (cuadre rol)'] = dif; totEg = r2(totEg + dif); }
    out.push({ ...r, cuadrilla: r.deFicha ? '' : r.area === 'EMPAQUE' ? cuadDe(r.ced || r.key) || cuadDe(r.key) : '', labores: N(r.total), ganados: N(r.valGan), diasG: N(r.nd) + N(r.gan), ingX, eg, totIng, totEg, liq: N(r.liquido), sinLab: false });
  }
  // personas con descuentos o haberes cargados en la semana pero sin labores
  const movs = groupBy(DB.movimientos.filter(m => m.fecha >= R.ini && m.fecha <= R.fin && !esAntBenef(m) && m.ced && !vistos.has(m.ced) && !(rolX(wkKey(anio, s)) && (rolX(wkKey(anio, s)).filas.some(f => f.pag != null) && semPagada(wkKey(anio, s)) || esRxPlan(m.tipo) || calcEnXl(anio, s, m.ced)))), m => m.ced);
  for (const [ced, L] of movs) {
    const p = IX.pByCed.get(ced); if (p?.nomina === 'ADMINISTRATIVA' || (p && esContrP?.(p))) continue;
    const ingX = {}, egX = {}; L.forEach(m => { (TIPOS_MOV.ingreso.includes(m.tipo) ? ingX : egX)[m.tipo] = ((TIPOS_MOV.ingreso.includes(m.tipo) ? ingX : egX)[m.tipo] || 0) + N(m.valor); });
    const totIng = r2(sum(Object.values(ingX))), totEg = r2(sum(Object.values(egX)));
    out.push({ key: ced, ced, nom: p?.nombre || L[0].nom, p, cia: p?.empresa || '', hac: p?.cc || '', estatus: p && esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL', dias: [0, 0, 0, 0, 0, 0, 0], total: 0, nd: 0, gan: 0, valGan: 0, ingreso: 0, basico: 0, subsidio: 0, d13: 0, d14: 0, fr: 0, iess: 0, labores: 0, ganados: 0, diasG: 0, ingX, eg: egX, totIng, totEg, liq: r2(totIng - totEg), liquido: totIng - totEg, mv: {}, pr: [], ep: [], sinLab: true });
  }
  return out.sort((a, b) => String(a.cia).localeCompare(String(b.cia)) || String(a.nom).localeCompare(String(b.nom)));
}
function rolSemanaNominaHTML(r, anio, s) {
  const R = weekRange(anio, s), ln = (a, b) => Math.abs(N(b)) > 0.004 ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
  return `<div class="rol"><div class="rh"><b>${esc(r.cia === 'VIESFRUT' ? DB.config.empresa : r.cia)}</b> · ROL DE PAGOS SEMANAL · Semana ${s} (${fmtDate(R.ini)} al ${fmtDate(R.fin)})</div>
   <div class="rp"><b>${esc(r.nom)}</b> · C.I. ${esc(r.ced)}<br>${esc(r.p?.cargo || '')}${r.hac ? ' · ' + esc(r.hac) : ''} · ${r.estatus} · Días ${fmt0(r.nd)}${r.gan ? ' + ' + r.gan + ' ganados' : ''}${r.sinLab ? ' · <b>sin labores en la semana</b>' : ''}</div>
   ${r.sinLab ? '' : `<table class="rd"><tr>${DIAS3.map(d => `<th>${d}</th>`).join('')}<th>Total</th></tr><tr>${r.dias.map(v => `<td>${v ? fmt(v) : ''}</td>`).join('')}<td><b>${fmt(r.total)}</b></td></tr></table>`}
   <div class="cols"><table><tr><th colspan="2">INGRESOS</th></tr>${ln('Labores de la semana', r.labores)}${ln('Días ganados (' + r.gan + ')', r.ganados)}<tr class="tt"><td>Sueldo reporteado</td><td class="n">${fmt(r.ingreso)}</td></tr>${ln('  Sueldo básico', r.basico)}${ln('  Subsidio', r.subsidio)}${ln('  Décimo tercero', r.d13)}${ln('  Décimo cuarto', r.d14)}${Object.entries(r.ingX).map(([t, v]) => ln(t, v)).join('')}<tr class="tt"><td>Total ingresos</td><td class="n">${fmt(r.totIng)}</td></tr></table>
   <table><tr><th colspan="2">DESCUENTOS</th></tr>${Object.entries(r.eg).map(([t, v]) => ln(t, v)).join('')}<tr class="tt"><td>Total descuentos</td><td class="n">${fmt(r.totEg)}</td></tr></table></div>
   <div class="liq">LÍQUIDO A RECIBIR: $ ${fmt(r.liq)}</div><div class="firma">______________________<br>Recibí conforme · ${esc(r.nom)}</div></div>`;
}
function xlNominaSemana(rows, anio, s) {
  const ik = uniq(rows.flatMap(r => Object.keys(r.ingX))), ek = uniq(rows.flatMap(r => Object.keys(r.eg)));
  XL.write(`NOMINA SEMANA ${s} ${anio}.xlsx`, [{ name: 'SEMANA ' + s, rows: [['EMPRESA', 'CENTRO DE COSTO', 'CARGO', 'CEDULA', 'NOMBRES', 'ESTATUS', 'TIPO PAGO', '# CUENTA', 'DIAS', 'GANADOS', 'LABORES', 'VALOR GANADOS', 'SUELDO REPORTEADO', 'SUELDO BASICO', 'SUBSIDIO', '13', '14', ...ik, 'TOTAL INGRESOS', ...ek, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR', 'OBSERVACION'],
    ...rows.map(r => [r.cia, r.hac, r.p?.cargo || '', r.ced, r.nom, r.estatus, r.p?.tipoPago || r.pago || '', r.p?.cuenta || r.cuenta || '', r.nd, r.gan, r2(r.labores), r2(r.ganados), r2(r.ingreso), r2(r.basico), r2(r.subsidio), r2(r.d13), r2(r.d14), ...ik.map(k => r2(r.ingX[k] || 0)), r.totIng, ...ek.map(k => r2(r.eg[k] || 0)), r.totEg, r.liq, r.sinLab ? 'SIN LABORES EN LA SEMANA' : r.liq < 0 ? 'LIQUIDO NEGATIVO' : '']),
    ['TOTAL', '', '', '', rows.length + ' personas', '', '', '', '', '', r2(sum(rows, r => r.labores)), r2(sum(rows, r => r.ganados)), r2(sum(rows, r => r.ingreso)), r2(sum(rows, r => r.basico)), r2(sum(rows, r => r.subsidio)), r2(sum(rows, r => r.d13)), r2(sum(rows, r => r.d14)), ...ik.map(k => r2(sum(rows, r => N(r.ingX[k])))), r2(sum(rows, r => r.totIng)), ...ek.map(k => r2(sum(rows, r => N(r.eg[k])))), r2(sum(rows, r => r.totEg)), r2(sum(rows, r => r.liq)), '']], widths: [12, 16, 22, 12, 34, 10] }]);
}
const calcEnXl = (anio, s, ced) => !!rolX(wkKey(anio, s))?.filas.some(f => f.ced === ced);
const RSN = { q: '', cia: '' };
/* ===== Formato CUADRE SEMANA (hoja «CUADRE» del archivo CUADRE SEMANA xx-2026) ===== */
const CUA_EG = [['quiro', 'PRE. QUIROGRAFARIO', /QUIRO/], ['extc', 'EXT. CONYUGUE', /CONYU/], ['prest', 'DESC. PRESTAMO', /PRESTAMO|PRÉSTAMO|HIPOTEC/], ['multas', 'MULTAS', /MULTA|FALTA/], ['epp', 'EPPS - UNIFORMES', /EPP|UNIFORME/], ['desay', 'DESAYUNOS Y MERIENDAS', /DESAYUNO|COMEDOR|MERIENDA/], ['pmas', 'PAGO DE MAS O DUPLICADOS', /PAGO DE MAS|DUPLICAD/]];
const CUA_IN = [['aj', 'AJUSTES POR SUELDOS PENDIENTES', /AJUSTE/], ['frp', 'FONDO DE RESERVA', /FONDO DE RESERVA/]];
function cuadreFila(r, s) {
  const o = { otrosD: 0, otrosI: 0, otrosDet: [] }; CUA_EG.forEach(([k]) => o[k] = 0); CUA_IN.forEach(([k]) => o[k] = 0);
  for (const [t, v] of Object.entries(r.eg || {})) { if (t === 'APORTE PERSONAL IESS') continue; const c = CUA_EG.find(x => x[2].test(norm(t))); if (c) o[c[0]] += N(v); else { o.otrosD += N(v); o.otrosDet.push(t); } }
  for (const [t, v] of Object.entries(r.ingX || {})) { const c = CUA_IN.find(x => x[2].test(norm(t))); if (c) o[c[0]] += N(v); else { o.otrosI += N(v); o.otrosDet.push(t); } }
  const p = r.p, area = r.deFicha ? (r.area === 'EMPAQUE' ? 'EMPAQUE' : 'CAMPO') : r.cuadrilla || /EMPAQUE/.test(norm(r.area || '')) || /^(CRUZ|MOLINA|QUIMI)/.test(norm(r.hac)) ? 'EMPAQUE' : 'CAMPO';
  return { ...o, cia: r.cia, area, pago: r.pago || p?.tipoPago || '', cuenta: r.cuenta || p?.cuenta || '', sem: 'SEMANA ' + s, hac: r.deFicha ? r.hac : r.cuadrilla || CUADRILLA[norm(r.hac || '')] || r.hac, ced: r.ced, nom: r.nom, ruc: /FACTURAC/.test(norm(p?.contrato)) ? 'SI' : 'NO', est: r.estatus, dias: r.dias || [], total: N(r.labores), ig: N(r.gan), vg: N(r.ganados), ing: N(r.ingreso), basico: N(r.basico), subsidio: N(r.subsidio), d13: N(r.d13), d14: N(r.d14), fr: N(r.fr), iess: N(r.eg?.['APORTE PERSONAL IESS']), tap: N(r.ingreso) - N(r.eg?.['APORTE PERSONAL IESS']), liq: N(r.liq), red: r2(r.liq), sinLab: r.sinLab, key: r.key, r };
}
const CUA_COLS = () => [['EMPRESA', 'cia'], ['EMPAQUE/CAMPO', 'area'], ['PAGO', 'pago'], ['CUENTA', 'cuenta'], ['SEMANA', 'sem'], ['Hacienda', 'hac'], ['C.I.', 'ced'], ['Nombre Trabajador', 'nom'], ['RUC', 'ruc'], ['ESTATUS', 'est'], ...['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'Sábado', 'Domingo'].map((d, i) => [d, f => N(f.dias[i]) || '', 1]), ['Total', 'total', 1], ['I.GANADO', 'ig', 1], ['VALOR GANADO', 'vg', 1], ['INGRESO SEMANA', 'ing', 1], ['SUELDO BASICO', 'basico', 1], ['SUBSIDIO', 'subsidio', 1], ['TERCERO', 'd13', 1], ['CUARTO', 'd14', 1], ['F RESERVA', 'fr', 1], ['IESS', 'iess', 1], ['TOTAL A PAGAR SIN BL', 'tap', 1], ...CUA_EG.map(([k, l]) => [l, k, 1]), ...CUA_IN.map(([k, l]) => [l, k, 1]), ['OTROS DESCUENTOS', 'otrosD', 1], ['OTROS INGRESOS', 'otrosI', 1], ['LIQUIDO A RECIBIR', 'liq', 1], ['REDONDEADO', 'red', 1]];
function resumenCuadre(F) { // hacienda × forma de pago (hoja RESUMEN)
  const pagos = uniq(F.map(f => f.pago || 'SIN FORMA DE PAGO')).sort(), hs = uniq(F.map(f => f.hac || '—')).sort();
  return { pagos, filas: hs.map(h => { const L = F.filter(f => (f.hac || '—') === h); return { h, n: L.length, v: Object.fromEntries(pagos.map(pg => [pg, sum(L.filter(f => (f.pago || 'SIN FORMA DE PAGO') === pg), f => f.red)])), t: sum(L, f => f.red) }; }) };
}
async function xlCuadreSemana(F, anio, s) {
  const C = CUA_COLS(), val = (f, c) => typeof c[1] === 'function' ? c[1](f) : f[c[1]], num = (v, c) => c[2] && v !== '' ? r2(N(v)) : v, RS = resumenCuadre(F);
  const tot = C.map((c, i) => i === 7 ? F.length + ' trabajadores' : c[2] ? r2(sum(F, f => N(val(f, c)))) : '');
  const pa = L => L.map(f => ['PA', f.ced, 'USD', Math.round(f.red * 100), 'CTA', /CTE|CORRIENTE/.test(norm(f.pago)) ? 'CTE' : 'AHO', f.cuenta || 0, `ROL ${f.est === 'AFILIADO' ? 'AFILIADO' : f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : 'EVENTUAL'} ${f.hac} SEM ${s}-${anio}`, 'C', f.ced, f.nom]);
  const pich = F.filter(f => /PICHINCHA/.test(norm(f.pago)) && f.red > 0), mach = F.filter(f => /MACHALA/.test(norm(f.pago)) && f.red > 0), coop = F.filter(f => /COOPERCO/.test(norm(f.pago)) && f.red > 0);
  await XL.write(`CUADRE SEMANA ${String(s).padStart(2, '0')}-${anio}.xlsx`, [
    { name: 'RESUMEN', rows: [[`RESUMEN DE PAGOS SEMANA ${s}-${anio}`], ['Hacienda', 'Trabajadores', ...RS.pagos, 'Total general'], ...RS.filas.map(x => [x.h, x.n, ...RS.pagos.map(pg => r2(x.v[pg]) || ''), r2(x.t)]), ['Total general', F.length, ...RS.pagos.map(pg => r2(sum(RS.filas, x => x.v[pg]))), r2(sum(F, f => f.red))]], headerRow: 2, widths: [22, 12, 16, 16, 16, 16, 16] },
    { name: 'CUADRE', rows: [[`RESUMEN SEMANA ${s}-${anio} (calculado por el sistema)`], C.map(c => c[0]), ...F.map(f => C.map(c => num(val(f, c), c))), tot], headerRow: 2, widths: [11, 10, 14, 12, 11, 15, 12, 34, 5, 10] }, ...(semEnMes(anio, s) ? [] : [
    { name: 'PICHINCHA', rows: [['TIPO', 'CEDULA', 'MONEDA', 'VALOR (CENTAVOS)', 'CTA', 'TIPO CTA', 'CUENTA', 'REFERENCIA', 'TIPO ID', 'IDENTIFICACION', 'NOMBRE'], ...pa(pich)], widths: [5, 12, 6, 10, 5, 6, 14, 40, 5, 12, 36] },
    { name: 'MACHALA', rows: [['TIPO', 'CEDULA', 'MONEDA', 'VALOR (CENTAVOS)', 'CTA', 'TIPO CTA', 'CUENTA', 'REFERENCIA', 'TIPO ID', 'IDENTIFICACION', 'NOMBRE'], ...pa(mach)], widths: [5, 12, 6, 10, 5, 6, 14, 40, 5, 12, 36] },
    { name: 'COOPERCO', rows: [['HACIENDA', 'CEDULA', 'NOMBRE', 'RUC', 'STATUS', 'VALOR', 'DESCRIPCION'], ...coop.map(f => [f.area, f.ced, f.nom, f.ruc, f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est, f.red, `${f.cia} ROL ${f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est} ${f.area} SEM ${s}-${anio}`]), ['', '', 'TOTAL', '', '', r2(sum(coop, f => f.red)), '']], widths: [10, 12, 36, 5, 20, 10, 50] }])]);
}
function verNominaSemana(anio, s, q = RSN.q, cia = RSN.cia) {
  RSN.q = q; RSN.cia = cia;
  const R = weekRange(anio, s), st = estadoSemana(anio, s), all = nominaSemana(anio, s), FA = all.map(r => cuadreFila(r, s)), F = FA.filter(f => (!cia || f.cia === cia) && (!q || norm(f.nom + ' ' + f.ced + ' ' + f.hac).includes(norm(q))));
  const c = corteDeSemana(anio, s), m = c ? c.m : +R.ini.slice(5, 7), neg = FA.filter(f => f.liq < 0), S = k => sum(FA, f => N(f[k])), RS = resumenCuadre(F);
  const C = CUA_COLS().filter(cc => !cc[2] || typeof cc[1] === 'function' || Math.abs(sum(FA, f => N(f[cc[1]]))) > 0.004 || ['ing', 'liq', 'red', 'tap', 'iess'].includes(cc[1]));
  const cols = C.map(cc => cc[1] === 'nom' ? { h: cc[0], html: f => `<a href="#" data-nsr="${esc(f.key)}">${esc(f.nom)}</a>${f.sinLab ? ' <span class="pill wa">sin labores</span>' : ''}${rxEditable(anio, s, f.ced) ? ` <button class="btn sm" data-nse="${esc(f.ced)}" title="Editar el rol de esta semana" aria-label="Editar rol de ${esc(f.nom)}">✎</button>` : ''}${rxFila(anio, s, f.ced)?.ed ? ' <span class="pill nd">editado</span>' : ''}` } : { h: cc[0], ...(typeof cc[1] === 'function' ? { f: cc[1] } : { k: cc[1] }), ...(cc[2] ? { n: 1 } : {}) });
  modal(`<div class="rsM raM"><div class="rsH" style="--mc:${MES_COLOR[m - 1]}"><div><div class="rsT">Cuadre semana ${s}-${anio} <small>${fmtDate(R.ini)} – ${fmtDate(R.fin)}</small></div><div class="small muted">${(X => X ? `<b>📥 Cargado desde Excel</b>: ${esc(X.archivo)} · ${esc(nombreUsr(X.u))} ${new Date(X.ts).toLocaleString('es-EC')}` : 'Rol semanal de Campo, Cosecha y Empaque calculado por el sistema con el formato de la hoja CUADRE')(rolX(wkKey(anio, s)))} · ${st.e === 'CERRADA' ? '<span class="pill ok">🔒 CERRADA</span>' : st.e === 'REABIERTA' ? '<span class="pill wa">↺ REABIERTA</span>' : '<span class="pill nd">● EN CURSO</span>'}</div></div><button class="btn" id="nsX">✕</button></div>
   <div class="kpis"><div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(FA.length)}</div><div class="d">${FA.filter(f => f.est === 'AFILIADO').length} afiliados · ${FA.filter(f => f.area === 'EMPAQUE').length} empaque</div></div>
    <div class="kpi"><div class="l">Ingreso semana</div><div class="v">${money(S('ing'))}</div><div class="d">labores ${money(S('total'))} + ganados ${money(S('vg'))}</div></div>
    <div class="kpi"><div class="l">Total a pagar sin BL</div><div class="v">${money(S('tap'))}</div><div class="d">IESS ${money(S('iess'))}</div></div>
    <div class="kpi"><div class="l">Descuentos / haberes</div><div class="v">${money(sum(CUA_EG, x => S(x[0])) + S('otrosD'))}</div><div class="d">haberes ${money(sum(CUA_IN, x => S(x[0])) + S('otrosI'))}</div></div>
    <div class="kpi ${neg.length ? 'cr' : 'hi'}"><div class="l">Líquido (redondeado)</div><div class="v">${money(S('red'))}</div><div class="d">${neg.length ? neg.length + ' con líquido negativo' : 'sin negativos'}</div></div></div>
   <details class="card" style="margin:6px 0" open><summary class="small"><b>Resumen de pagos por hacienda y forma de pago</b></summary><div class="tw" style="margin-top:6px"><table class="t"><thead><tr><th>Hacienda</th><th class="n">Trab.</th>${RS.pagos.map(p => `<th class="n">${esc(p)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${RS.filas.map(x => `<tr><td>${esc(x.h)}</td><td class="n">${x.n}</td>${RS.pagos.map(p => `<td class="n">${x.v[p] ? fmt(x.v[p]) : ''}</td>`).join('')}<td class="n"><b>${fmt(x.t)}</b></td></tr>`).join('')}<tr class="tt"><td><b>Total general</b></td><td class="n">${F.length}</td>${RS.pagos.map(p => `<td class="n"><b>${fmt(sum(RS.filas, x => x.v[p]))}</b></td>`).join('')}<td class="n"><b>${fmt(sum(F, f => f.red))}</b></td></tr></tbody></table></div></details>
   <div class="row" style="gap:8px;margin:8px 0;align-items:center"><input type="search" id="nsQ" value="${esc(q)}" placeholder="Buscar trabajador, cédula o hacienda" style="flex:1;min-width:200px"><select id="nsC">${opts(uniq(FA.map(f => f.cia)).filter(Boolean), cia, 'TODAS')}</select><button class="btn" id="nsXl">Excel CUADRE SEMANA</button><button class="btn" id="nsP">Imprimir roles</button></div>
   ${tableHTML(cols, F, { h: 440, foot: C.map((cc, i) => cc[1] === 'nom' ? F.length + ' trabajadores' : cc[2] ? fmt(sum(F, f => N(typeof cc[1] === 'function' ? cc[1](f) : f[cc[1]]))) : i === 0 ? 'TOTAL' : '') })}</div>`, M => {
    $('#nsX', M).onclick = closeModal; const qi = $('#nsQ', M); qi.onkeydown = e => { if (e.key === 'Enter') verNominaSemana(anio, s, qi.value, cia); }; qi.onsearch = () => verNominaSemana(anio, s, qi.value, cia);
    $('#nsC', M).onchange = e => verNominaSemana(anio, s, q, e.target.value);
    $('#nsXl', M).onclick = () => xlCuadreSemana(F, anio, s); $('#nsP', M).onclick = () => imprimirRoles(F.map(f => rolSemanaNominaHTML(f.r, anio, s)), `Roles semana ${s} ${anio}`);
    $$('[data-nse]', M).forEach(b => b.onclick = () => rxEditar(anio, s, b.dataset.nse, () => verNominaSemana(anio, s, q, cia)));
    const verRol = key => { const r = nominaSemana(anio, s).find(x => x.key === key); if (!r) return verNominaSemana(anio, s, q, cia); const fe = rxFila(anio, s, r.ced);
      modal(`<div class="rsM"><div class="row" style="justify-content:space-between;margin-bottom:8px"><button class="btn" id="nrB">← Cuadre semana ${s}</button><div class="row" style="gap:8px">${rxEditable(anio, s, r.ced) ? '<button class="btn pri" id="nrE">✎ Editar</button>' : ''}<button class="btn" id="nrP">Imprimir</button><button class="btn" id="nrX">✕</button></div></div>${rolSemanaNominaHTML(r, anio, s)}${fe?.ed ? `<p class="small muted">Editado por ${esc(nomP(nombreUsr(fe.ed.u)))}, ${new Date(fe.ed.ts).toLocaleString('es-EC')}: ${esc(fe.ed.m)}</p>` : ''}</div>`, M2 => { if ($('#nrE', M2)) $('#nrE', M2).onclick = () => rxEditar(anio, s, r.ced, () => verRol(key)); $('#nrB', M2).onclick = () => verNominaSemana(anio, s, q, cia); $('#nrX', M2).onclick = closeModal; $('#nrP', M2).onclick = () => imprimirRoles([rolSemanaNominaHTML(r, anio, s)], 'Rol ' + r.nom); }); };
    $$('[data-nsr]', M).forEach(a => a.onclick = e => { e.preventDefault(); verRol(a.dataset.nsr); });
  });
}
/* ===== Pestañas Resumen y Bancos de la semana (Rol operativo) ===== */
const RSW = { anio: 0, s: 0 };
function semSel(B, onCh) {
  if (!RSW.anio) { RSW.anio = +todayIso().slice(0, 4); let s = 1; for (let i = 1; i <= weeksOfYear(RSW.anio); i++) if (weekRange(RSW.anio, i).ini <= todayIso()) s = i; RSW.s = s; }
  const nW = weeksOfYear(RSW.anio), L = Array.from({ length: nW }, (_, i) => { const s = i + 1, R = weekRange(RSW.anio, s), e = estadoSemana(RSW.anio, s).e; return { v: s, l: `Sem ${s} · ${fmtDate(R.ini).slice(0, 5)} ${e === 'CERRADA' ? '🔒' : e === 'REABIERTA' ? '↺' : '●'}` }; });
  return { html: `<label class="f">Año<select id="swA">${opts(uniq([...DB.calendario.map(c => c.anio), RSW.anio]).sort(), RSW.anio)}</select></label><label class="f">Semana<select id="swS">${opts(L, RSW.s)}</select></label><button class="btn" id="swP" title="Semana anterior">‹</button><button class="btn" id="swN" title="Semana siguiente">›</button>`,
    bind: () => { $('#swA', B).onchange = e => { RSW.anio = +e.target.value; onCh(); }; $('#swS', B).onchange = e => { RSW.s = +e.target.value; onCh(); }; $('#swP', B).onclick = () => { if (RSW.s > 1) { RSW.s--; onCh(); } }; $('#swN', B).onclick = () => { if (RSW.s < nW) { RSW.s++; onCh(); } }; } };
}
function opResumen(B) {
  const ss = semSel(B, () => opResumen(B)), anio = RSW.anio, s = RSW.s, R = weekRange(anio, s), st = estadoSemana(anio, s), F = nominaSemana(anio, s).map(r => cuadreFila(r, s)), RS = resumenCuadre(F), S = k => sum(F, f => N(f[k]));
  const grp = (fn, lbl) => { const G = [...groupBy(F, fn)].map(([k, L]) => ({ k: k || '—', n: L.length, ing: sum(L, f => f.ing), iess: sum(L, f => f.iess), desc: sum(L, f => sum(CUA_EG, x => N(f[x[0]])) + N(f.otrosD)), hab: sum(L, f => sum(CUA_IN, x => N(f[x[0]])) + N(f.otrosI)), liq: sum(L, f => f.red) })).sort((a, b) => b.liq - a.liq);
    return `<div class="card"><h3>${lbl}</h3>${tableHTML([{ h: lbl, k: 'k' }, { h: 'Trab.', k: 'n', n: 1, d: 0 }, { h: 'Ingreso semana', k: 'ing', n: 1 }, { h: 'IESS', k: 'iess', n: 1 }, { h: 'Descuentos', k: 'desc', n: 1 }, { h: 'Haberes', k: 'hab', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], G, { foot: ['TOTAL', fmt0(F.length), fmt(S('ing')), fmt(S('iess')), fmt(sum(G, x => x.desc)), fmt(sum(G, x => x.hab)), fmt(S('red'))] })}</div>`; };
  const conc = [...CUA_EG.map(([k, l]) => [l, S(k), 'eg']), ['OTROS DESCUENTOS', S('otrosD'), 'eg'], ...CUA_IN.map(([k, l]) => [l, S(k), 'in']), ['OTROS INGRESOS', S('otrosI'), 'in']].filter(x => Math.abs(x[1]) > 0.004);
  const sinPago = F.filter(f => !f.pago && f.red > 0), neg = F.filter(f => f.liq < 0);
  B.innerHTML = `<div class="card noprint"><div class="row" style="align-items:flex-end;gap:8px">${ss.html}<span style="margin-left:auto">${st.e === 'CERRADA' ? '<span class="pill ok">🔒 CERRADA</span>' : st.e === 'REABIERTA' ? '<span class="pill wa">↺ REABIERTA</span>' : '<span class="pill nd">● EN CURSO</span>'}</span><button class="btn" id="rsCu">Ver cuadre completo</button><button class="btn" id="rsXl">Excel CUADRE SEMANA</button></div><p class="small muted" style="margin-top:6px">Resumen de pagos semana ${s}-${anio} (${fmtDate(R.ini)} al ${fmtDate(R.fin)}) · Campo, Cosecha y Empaque.</p></div>
   ${neg.length || sinPago.length ? `<div class="note">${neg.length ? `<b>${neg.length}</b> con líquido negativo. ` : ''}${sinPago.length ? `<b>${sinPago.length}</b> sin forma de pago (${money(sum(sinPago, f => f.red))}): regístrela en Personal.` : ''}</div>` : ''}
   <div class="kpis"><div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(F.length)}</div><div class="d">${F.filter(f => f.est === 'AFILIADO').length} afiliados · ${F.filter(f => f.ruc === 'SI').length} servicios prestados</div></div><div class="kpi"><div class="l">Ingreso semana</div><div class="v">${money(S('ing'))}</div><div class="d">labores ${money(S('total'))} + ganados ${money(S('vg'))}</div></div><div class="kpi"><div class="l">Total a pagar sin BL</div><div class="v">${money(S('tap'))}</div><div class="d">IESS ${money(S('iess'))}</div></div><div class="kpi hi"><div class="l">Líquido a pagar</div><div class="v">${money(S('red'))}</div></div></div>
   <div class="card"><h3>Resumen de pagos (hacienda × forma de pago)</h3><div class="tw"><table class="t"><thead><tr><th>Hacienda</th><th class="n">Trab.</th>${RS.pagos.map(p => `<th class="n">${esc(p)}</th>`).join('')}<th class="n">Total general</th></tr></thead><tbody>${RS.filas.map(x => `<tr><td>${esc(x.h)}</td><td class="n">${x.n}</td>${RS.pagos.map(p => `<td class="n">${x.v[p] ? fmt(x.v[p]) : ''}</td>`).join('')}<td class="n"><b>${fmt(x.t)}</b></td></tr>`).join('')}<tr class="tt"><td><b>Total general</b></td><td class="n">${F.length}</td>${RS.pagos.map(p => `<td class="n"><b>${fmt(sum(RS.filas, x => x.v[p]))}</b></td>`).join('')}<td class="n"><b>${fmt(S('red'))}</b></td></tr></tbody></table></div></div>
   <div class="g2">${grp(f => f.cia, 'Empresa')}${grp(f => f.area, 'Área')}</div><div class="g2">${grp(f => f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est, 'Estatus')}<div class="card"><h3>Descuentos y haberes de la semana</h3>${conc.length ? tableHTML([{ h: 'Concepto', f: x => x[0] }, { h: 'Tipo', f: x => x[2] === 'eg' ? 'Descuento' : 'Haber' }, { h: 'Valor', f: x => x[1], n: 1 }], conc) : '<p class="muted small">Sin descuentos ni haberes cargados.</p>'}</div></div>`;
  ss.bind(); $('#rsCu', B).onclick = () => verNominaSemana(anio, s, '', ''); $('#rsXl', B).onclick = () => xlCuadreSemana(F, anio, s);
}
/* Archivos de banco de la semana: se habilitan y luego se descargan */
const utf16le = s => { const u = new Uint8Array(2 + s.length * 2); u[0] = 0xFF; u[1] = 0xFE; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[2 + 2 * i] = c & 255; u[3 + 2 * i] = c >> 8; } return u; };
function archivosBancoSemana(anio, s) {
  const F = nominaSemana(anio, s).map(r => cuadreFila(r, s)).filter(f => f.red > 0), G = new Map();
  const banco = f => /COOPERCO/.test(norm(f.pago)) ? 'COOPERCO' : /PICHINCHA/.test(norm(f.pago)) ? 'PICHINCHA' : /MACHALA/.test(norm(f.pago)) ? 'MACHALA' : /CHEQUE/.test(norm(f.pago)) ? 'CHEQUE' : f.pago ? norm(f.pago) : 'SIN FORMA DE PAGO';
  const tipo = f => f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : `${f.est === 'AFILIADO' ? 'AFILIADO' : 'EVENTUAL'} ${f.area === 'EMPAQUE' ? 'EMPAQUE' : 'CAMPO'}`; // misma distribución del archivo de pago bancario
  for (const f of F) { const b = banco(f), t = b === 'COOPERCO' || b === 'CHEQUE' || b === 'SIN FORMA DE PAGO' ? 'TODOS' : tipo(f), id = `${f.cia}|${b}|${t}`; if (!G.has(id)) G.set(id, { id, cia: f.cia, banco: b, tipo: t, L: [] }); G.get(id).L.push(f); }
  return [...G.values()].map(g => ({ ...g, n: g.L.length, total: r2(sum(g.L, f => f.red)), sinCta: g.L.filter(f => ['PICHINCHA', 'MACHALA'].includes(g.banco) && !(f.cuenta && f.cuenta !== '0')).length }))
    .sort((a, b) => a.cia.localeCompare(b.cia) || a.banco.localeCompare(b.banco) || a.tipo.localeCompare(b.tipo));
}
async function descargarBancoSemana(g, anio, s) {
  const ref = f => `ROL ${g.tipo === 'TODOS' ? (f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est) : g.tipo} ${f.hac} SEM ${s}-${anio}`, nom = `${g.cia} ${g.banco}${g.tipo !== 'TODOS' ? ' ' + g.tipo : ''} SEM ${s}-${anio}`;
  if (g.banco === 'PICHINCHA') return download(new Blob([utf16le(g.L.map(f => ['PA', f.ced, 'USD', Math.round(f.red * 100), 'CTA', /CTE|CORRIENTE/.test(norm(f.pago)) ? 'CTE' : 'AHO', f.cuenta, ref(f), 'C', f.ced, f.nom].join('\t')).join('\r\n') + '\r\n')], { type: 'text/plain' }), nom + '.txt');
  if (g.banco === 'COOPERCO') return XL.write(nom + '.xlsx', [{ name: 'COOPERCO', rows: [['HACIENDA', 'CEDULA', 'NOMBRE', 'RUC', 'STATUS', 'VALOR', 'DESCRIPCION'], ...g.L.map(f => [f.area, f.ced, f.nom, f.ruc, f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est, f.red, `${g.cia} ROL ${f.ruc === 'SI' ? 'SERVICIOS PRESTADOS' : f.est} ${f.area} SEM ${s}-${anio}`]), ['', '', 'TOTAL', '', '', g.total, '']], widths: [10, 12, 36, 5, 20, 10, 50] }]);
  if (g.banco === 'CHEQUE' || g.banco === 'SIN FORMA DE PAGO') return XL.write(nom + '.xlsx', [{ name: 'LISTADO', rows: [['N°', 'HACIENDA', 'CEDULA', 'NOMBRE', 'VALOR', 'N° CHEQUE', 'FIRMA'], ...g.L.map((f, i) => [i + 1, f.hac, f.ced, f.nom, f.red, '', '']), ['', '', '', 'TOTAL', g.total]], widths: [5, 16, 12, 36, 10, 12, 24] }]);
  return XL.write(nom + '.xlsx', [{ name: g.banco.slice(0, 28), rows: [['TIPO', 'CEDULA', 'MONEDA', 'VALOR (CENTAVOS)', 'CTA', 'TIPO CTA', 'CUENTA', 'REFERENCIA', 'TIPO ID', 'IDENTIFICACION', 'NOMBRE', 'VALOR'], ...g.L.map(f => ['PA', f.ced, 'USD', Math.round(f.red * 100), 'CTA', /CTE|CORRIENTE/.test(norm(f.pago)) ? 'CTE' : 'AHO', f.cuenta, ref(f), 'C', f.ced, f.nom, f.red]), ['', '', '', '', '', '', '', '', '', '', 'TOTAL', g.total]], widths: [5, 12, 6, 10, 5, 6, 14, 40, 5, 12, 36, 10] }]);
}
function opBancos(B) {
  const ss = semSel(B, () => opBancos(B)), anio = RSW.anio, s = RSW.s, k = wkKey(anio, s), st = estadoSemana(anio, s), A = archivosBancoSemana(anio, s), H = (DB.bancosSem = DB.bancosSem || {})[k] = DB.bancosSem[k] || {};
  const puede = can('nomina', 'cerrar') || verAdmin(), vigente = g => { const h = H[g.id]; return h && Math.abs(N(h.total) - g.total) < 0.005 && h.n === g.n; };
  const fila = g => { const h = H[g.id], ok = vigente(g), cambio = h && !ok;
    return `<tr><td>${esc(g.cia)}</td><td><b>${esc(g.banco)}</b></td><td>${esc(g.tipo === 'TODOS' ? '—' : g.tipo)}</td><td class="n">${g.n}</td><td class="n"><b>${fmt(g.total)}</b></td><td>${g.sinCta ? `<span class="pill dan">${g.sinCta} sin cuenta</span>` : ''}${cambio ? '<span class="pill wa">cambió desde que se habilitó</span>' : ''}</td>
     <td>${ok ? `<span class="pill ok">✓ Habilitado</span><div class="small muted">${esc(h.u)} · ${esc(new Date(h.ts).toLocaleString('es-EC'))}${h.desc ? ' · descargado ' + h.desc + '×' : ''}</div>` : '<span class="pill nd">Pendiente</span>'}</td>
     <td style="white-space:nowrap">${ok ? `<button class="btn sm pri" data-bdl="${esc(g.id)}">⬇ Descargar</button>${verAdmin() ? ` <button class="btn sm" data-bun="${esc(g.id)}">Deshabilitar</button>` : ''}` : puede ? `<button class="btn sm" data-bhb="${esc(g.id)}">Habilitar</button>` : '<span class="small muted">sin permiso</span>'}</td></tr>`; };
  if (semEnMes(anio, s)) { B.innerHTML = `<div class="card noprint"><div class="row">${ss.html}</div></div>${notaSemMes(anio, s)}`; ss.bind(); return; }
  const tot = sum(A, g => g.total), hab = A.filter(vigente);
  B.innerHTML = `<div class="card noprint"><div class="row" style="align-items:flex-end;gap:8px">${ss.html}<span style="margin-left:auto">${st.e === 'CERRADA' ? '<span class="pill ok">🔒 CERRADA</span>' : st.e === 'REABIERTA' ? '<span class="pill wa">↺ REABIERTA</span>' : '<span class="pill nd">● EN CURSO</span>'}</span>${puede && A.some(g => !vigente(g)) ? '<button class="btn" id="bhAll">Habilitar todos</button>' : ''}<button class="btn" id="bdCb">🏦 Cargas por contrato</button>${hab.length ? '<button class="btn pri" id="bdAll">⬇ Descargar habilitados (zip)</button>' : ''}</div>
   <p class="small muted" style="margin-top:6px">Archivos de pago de la semana ${s}-${anio} por empresa, banco y tipo (afiliado, eventual, servicios prestados), como en el archivo CUADRE SEMANA. Cada archivo se <b>habilita</b> (queda registrado quién y cuándo) y luego se descarga. Si los valores cambian después de habilitarlo, debe habilitarse otra vez.${st.e !== 'CERRADA' ? ' <b>La semana no está cerrada:</b> los valores aún pueden cambiar.' : ''}</p></div>
   <div class="kpis"><div class="kpi"><div class="l">Archivos</div><div class="v">${A.length}</div><div class="d">${hab.length} habilitados</div></div><div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(sum(A, g => g.n))}</div></div><div class="kpi hi"><div class="l">Total a transferir</div><div class="v">${money(tot)}</div><div class="d">habilitado ${money(sum(hab, g => g.total))}</div></div></div>
   <div class="card"><div class="tw"><table class="t"><thead><tr><th>Empresa</th><th>Banco / forma</th><th>Tipo</th><th class="n">Trab.</th><th class="n">Valor</th><th>Avisos</th><th>Estado</th><th></th></tr></thead><tbody>${A.map(fila).join('') || '<tr><td colspan="8" class="muted">Sin pagos en la semana</td></tr>'}</tbody><tfoot><tr><td colspan="3"><b>TOTAL</b></td><td class="n">${sum(A, g => g.n)}</td><td class="n"><b>${fmt(tot)}</b></td><td colspan="3"></td></tr></tfoot></table></div></div>`;
  ss.bind(); $('#bdCb', B).onclick = () => irCargas('OPE-SEM', anio, 0, s);
  const habilitar = async L => { if (st.e !== 'CERRADA' && !await confirmar(`La semana ${s} no está cerrada; los valores pueden cambiar. ¿Habilitar ${L.length} archivo(s) igual?`)) return; L.forEach(g => H[g.id] = { u: USR?.usuario || '', ts: new Date().toISOString(), total: g.total, n: g.n, desc: 0 }); audit('Archivos de banco habilitados', `${k} · ${L.map(g => g.id).join(', ')} · ${money(sum(L, g => g.total))}`); await saveNow(); opBancos(B); };
  $$('[data-bhb]', B).forEach(b => b.onclick = () => habilitar([A.find(g => g.id === b.dataset.bhb)]));
  if ($('#bhAll', B)) $('#bhAll', B).onclick = () => habilitar(A.filter(g => !vigente(g)));
  $$('[data-bun]', B).forEach(b => b.onclick = async () => { delete H[b.dataset.bun]; audit('Archivo de banco deshabilitado', `${k} · ${b.dataset.bun}`); await saveNow(); opBancos(B); });
  $$('[data-bdl]', B).forEach(b => b.onclick = async () => { const g = A.find(x => x.id === b.dataset.bdl); await descargarBancoSemana(g, anio, s); H[g.id].desc = (H[g.id].desc || 0) + 1; audit('Archivo de banco descargado', `${k} · ${g.id} · ${money(g.total)}`); save(); opBancos(B); });
  if ($('#bdAll', B)) $('#bdAll', B).onclick = async () => { const zip = new JSZip(), d0 = download; try { for (const g of hab) { let blob, name; download = (b2, n2) => { blob = b2; name = n2; }; await descargarBancoSemana(g, anio, s); zip.file(name, blob); H[g.id].desc = (H[g.id].desc || 0) + 1; } } finally { download = d0; }
    download(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `BANCOS SEM ${s}-${anio}.zip`); audit('Archivos de banco descargados', `${k} · ${hab.length} archivos`); save(); opBancos(B); };
}
