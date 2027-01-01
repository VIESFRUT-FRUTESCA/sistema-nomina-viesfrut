/* =====================================================================
   VACACIONES (Art. 69, 71 y 73 CT) · períodos por aniversario de ingreso
   - Normales: 15 días por período completo; proporcional el período en curso.
   - Adicionales: desde el 6º período, 1 día por año excedente (máx. 15).
   - Valor (Art. 71): 24ª parte de la remuneración del período (Base IESS);
     si falta un mes se usa el último sueldo conocido (marcado "estimado").
   - Descargas: histórico cargado + nuevas, cada una con código VAC-AAAA-00000.
   ===================================================================== */
const VC = { tab: 'nov', q: '', cc: '', saldo: '1', ced: '', corte: '' };
const VAC_N = 15, VAC_ANIO_ADIC = 5, VAC_TOPE_ADIC = 15;
const addMonthsIso = (iso, m) => { const [y, mo, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + m, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`; };
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
function ingresoVac(ced) { const v = DB.vacIng?.[ced]?.f; if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v; const p = IX.pByCed.get(ced); const c = [p?.fIess || p?.fIngreso].filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x)); return c[0] || ''; } // beneficios: solo fecha de ingreso al sistema
const etiquetaPer = (ini, fin) => ini.slice(0, 7) + ' a ' + fin.slice(0, 7);
function sueldoMes(ced, ym, prev) { const r = DB.vacIESS?.[ced]?.[ym]; if (r && N(r[0]) > 0) { const d = N(r[1]) || 30; return { s: N(r[0]) * (d < 30 && d > 0 ? 1 : 1), est: false }; } return { s: prev || N(IX.pByCed.get(ced)?.sueldo) || DB.config.sbu, est: true }; }
function vacPersona(ced, corte) {
  corte = corte || VC.corte || todayIso(); const ing = ingresoVac(ced); if (!ing) return null;
  const p = IX.pByCed.get(ced), sal = p?.fSalida && p.fSalida <= corte ? p.fSalida : '', lim = sal || corte;
  const pers = []; let ultimoS = 0;
  for (let k = 0; k < 60; k++) {
    const ini = addMonthsIso(ing, 12 * k); if (ini > lim) break;
    const fin = addDays(addMonthsIso(ing, 12 * (k + 1)), -1), enCurso = fin > lim, hasta = enCurso ? lim : fin;
    const frac = enCurso ? Math.min(1, diasEntre(ini, hasta) / 365) : 1, n = k + 1;
    const ganN = VAC_N * frac, ganA = (n > VAC_ANIO_ADIC ? Math.min(n - VAC_ANIO_ADIC, VAC_TOPE_ADIC) : 0) * frac;
    let rem = 0, est = 0, meses = 0; for (let ym = ini.slice(0, 7); ym <= hasta.slice(0, 7); ym = addMonthsIso(ym + '-01', 1).slice(0, 7)) { const s = sueldoMes(ced, ym, ultimoS); if (!s.est) ultimoS = s.s; rem += s.s; est += s.est ? 1 : 0; meses++; }
    if (enCurso) rem = rem * Math.min(1, diasEntre(ini, hasta) / Math.max(1, meses * 30.4167));
    const valorPer = rem / 24, vd = ganN ? valorPer / ganN : 0;
    pers.push({ k, n, ini, fin, et: etiquetaPer(ini, fin), enCurso, ganN, ganA, rem, valorPer, vd, est, meses, gozN: 0, gozA: 0, desc: [] });
  }
  const D = (DB.vacDesc || []).filter(d => d.ced === ced && !d.anulado).sort((a, b) => (a.ini || '').localeCompare(b.ini || ''));
  for (const d of D) {
    let per = pers.find(x => x.et === d.per) || pers.find(x => d.per && x.ini.slice(0, 7) === d.per.slice(0, 7));
    if (!per) { const y = (d.per || '').slice(0, 4); per = pers.find(x => x.ini.slice(0, 4) === y) || pers.filter(x => x.ini <= d.ini).pop() || pers[0]; }
    if (!per) continue; per.gozN += N(d.n); per.gozA += N(d.a); per.desc.push(d);
  }
  for (const x of pers) { x.salN = x.ganN - x.gozN; x.salA = x.ganA - x.gozA; x.valPend = (Math.max(0, x.salN) + Math.max(0, x.salA)) * x.vd; x.valGoz = (x.gozN + x.gozA) * x.vd; }
  const t = k => sum(pers, x => x[k]);
  return { ced, nom: p?.nombre || DB.vacIng?.[ced]?.nom || ced, cc: p?.cc || DB.vacIng?.[ced]?.cc || '', cargo: p?.cargo || DB.vacIng?.[ced]?.cargo || '', nomina: p?.nomina || DB.vacIng?.[ced]?.nomina || '', ing, sal, antig: Math.max(0, Math.floor(diasEntre(ing, lim) / 365.25)), pers, desc: D,
    ganN: t('ganN'), ganA: t('ganA'), gozN: t('gozN'), gozA: t('gozA'), salN: sum(pers, x => Math.max(0, x.salN)), salA: sum(pers, x => Math.max(0, x.salA)), valPend: t('valPend'), valGoz: t('valGoz'), est: pers.some(x => x.est) };
}
function personalVac() {
  const ceds = new Set([...DB.personal.filter(p => !esPasivo(p) && (conContrato(p.contrato) || DB.vacIng?.[p.cedula]) && verPersona(p)).map(p => p.cedula)]);
  return [...ceds].map(c => vacPersona(c)).filter(Boolean);
}
function semVac(d) { return d > 45 ? { cls: 'cr', t: 'Más de 45' } : d > 30 ? { cls: 'wa', t: 'Más de 30' } : { cls: 'ok', t: 'Al día' }; }
function renderVacaciones() {
  if (!VC.corte) VC.corte = todayIso();
  const R = personalVac(), ccs = uniq(R.map(r => r.cc)).sort();
  const F = R.filter(r => (!VC.cc || r.cc === VC.cc) && (!VC.q || norm(r.nom + ' ' + r.ced).includes(norm(VC.q))) && (VC.saldo !== '1' || r.salN + r.salA > 0.05)).sort((a, b) => (b.salN + b.salA) - (a.salN + a.salA));
  const T = k => sum(F, r => r[k]), alto = F.filter(r => r.salN + r.salA > 30).length;
  let h = `<div class="card"><div class="row" style="align-items:flex-end">
    <label class="f w2">Buscar colaborador<input type="search" id="vcQ" value="${esc(VC.q)}" placeholder="nombre o cédula"></label>
    <label class="f">Centro de costo<select id="vcC"><option value="">Todos</option>${ccs.map(c => opt(c, c, c === VC.cc)).join('')}</select></label>
    <label class="f">Mostrar<select id="vcS">${opt('1', 'Con días a favor', VC.saldo === '1')}${opt('0', 'Todos', VC.saldo !== '1')}</select></label>
    <label class="f">Fecha de corte<input type="date" id="vcF" value="${VC.corte}"></label>
    <span class="right"></span><button class="btn" id="vcXls">Exportar Excel</button>${can('param', 'importar') || esPriv() ? '<button class="btn" id="vcImp">Cargar planilla IESS</button><label class="btn">Cargar archivo de vacaciones<input type="file" id="vcArc" accept=".xlsx" hidden></label>' : ''}${CUR === 'vacaciones' ? '' : '<button class="btn pri" id="vcMod">Ir al módulo Vacaciones</button>'}</div></div>
  <div class="kpis"><div class="kpi"><div class="l">Días a favor · normales</div><div class="v">${fmt(T('salN'), 1)}</div><div class="d">${F.length} colaboradores</div></div>
   <div class="kpi"><div class="l">Días a favor · adicionales</div><div class="v">${fmt(T('salA'), 1)}</div><div class="d">por antigüedad (desde el 6º año)</div></div>
   <div class="kpi ${alto ? 'wa' : 'ok'}"><div class="l">Con más de 30 días</div><div class="v">${alto}</div><div class="d">${F.filter(r => r.salN + r.salA > 45).length} con más de 45 (Art. 73)</div></div>
   ${sinSueldo() ? '' : `<div class="kpi"><div class="l">Valor pendiente (pasivo)</div><div class="v">${money(T('valPend'))}</div><div class="d">24ª parte de la remuneración de cada período</div></div>
   <div class="kpi"><div class="l">Valor gozado / descargado</div><div class="v">${money(T('valGoz'))}</div><div class="d">${fmt(T('gozN') + T('gozA'), 0)} días descargados</div></div>`}</div>
  <div class="card"><h3>Saldo de vacaciones por colaborador</h3><p class="sub">Toque un colaborador para ver sus períodos, el valor de cada uno y registrar una descarga.</p>
  ${tableHTML(sinVal([{h: 'Cédula', k: 'ced'}, {h: 'Colaborador', html: r => `<a href="#" data-vced="${esc(r.ced)}"><b>${esc(r.nom)}</b></a>`}, {h: 'C. costo', k: 'cc'}, {h: 'Ingreso', f: r => fmtDate(r.ing)}, {h: 'Años', k: 'antig', n: 1, d: 0},
    {h: 'Normales a favor', f: r => r.salN, n: 1, d: 1}, {h: 'Adicionales a favor', f: r => r.salA, n: 1, d: 1}, {h: 'Total días', html: r => `<b>${fmt(r.salN + r.salA, 1)}</b>`, f: r => r.salN + r.salA, n: 1}, {h: 'Valor pendiente $', f: r => r.valPend, n: 1}, {h: 'Estado', html: r => { const s = semVac(r.salN + r.salA); return `<span class="pill ${s.cls}">${s.t}</span>${r.est ? ' <span class="small muted" title="Algún mes sin aporte IESS cargado: valor estimado con el último sueldo">≈</span>' : ''}`; }}]), F, {h: 560, foot: ['', F.length + ' colaboradores', '', '', '', fmt(T('salN'), 1), fmt(T('salA'), 1), fmt(T('salN') + T('salA'), 1), ...(sinSueldo() ? [] : [fmt(T('valPend'))]), '']})}</div>`;
  const H_ = CUR === 'vacaciones' ? $('#vmB') : $('#nvBody'); if (!H_) return; H_.innerHTML = h;
  const rr = () => renderVacaciones();
  let tq; $('#vcQ').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { VC.q = e.target.value; rr(); $('#vcQ').focus(); const v = $('#vcQ').value; $('#vcQ').setSelectionRange(v.length, v.length); }, 350); };
  $('#vcC').onchange = e => { VC.cc = e.target.value; rr(); }; $('#vcS').onchange = e => { VC.saldo = e.target.value; rr(); }; $('#vcF').onchange = e => { VC.corte = e.target.value || todayIso(); rr(); };
  $$('[data-vced]').forEach(a => a.onclick = e => { e.preventDefault(); fichaVac(a.dataset.vced); });
  $('#vcXls').onclick = () => { if (sinSueldo()) return XL.write(`VACACIONES ${VC.corte}.xlsx`, [{ name: 'Resumen', rows: [['Cédula', 'Colaborador', 'Centro de costo', 'Cargo', 'Ingreso', 'Antigüedad', 'Saldo normales', 'Saldo adicionales', 'Total a favor'], ...F.map(r => [r.ced, r.nom, r.cc, r.cargo, r.ing, r.antig, r2(r.salN), r2(r.salA), r2(r.salN + r.salA)])], widths: [12, 36, 18, 24, 12, 10, 12, 12, 12] }]); const det = F.flatMap(r => r.pers.map(x => [r.ced, r.nom, r.cc, x.et, x.enCurso ? 'EN CURSO' : 'CERRADO', r2(x.ganN), r2(x.ganA), x.gozN, x.gozA, r2(x.salN), r2(x.salA), r2(x.rem), r2(x.valorPer), r2(x.vd), r2(x.valPend), r2(x.valGoz), x.est ? 'ESTIMADO' : 'IESS']));
    XL.write(`VACACIONES ${VC.corte}.xlsx`, [{ name: 'Resumen', rows: [['Cédula', 'Colaborador', 'Centro de costo', 'Cargo', 'Ingreso', 'Antigüedad', 'Ganados normales', 'Ganados adicionales', 'Gozados normales', 'Gozados adicionales', 'Saldo normales', 'Saldo adicionales', 'Total a favor', 'Valor pendiente', 'Valor gozado'], ...F.map(r => [r.ced, r.nom, r.cc, r.cargo, r.ing, r.antig, r2(r.ganN), r2(r.ganA), r.gozN, r.gozA, r2(r.salN), r2(r.salA), r2(r.salN + r.salA), r2(r.valPend), r2(r.valGoz)])] },
      { name: 'Periodos', rows: [['Cédula', 'Colaborador', 'C. costo', 'Período', 'Estado', 'Ganados N', 'Ganados A', 'Gozados N', 'Gozados A', 'Saldo N', 'Saldo A', 'Remuneración período', 'Valor período (1/24)', 'Valor día', 'Valor pendiente', 'Valor gozado', 'Fuente'], ...det] },
      { name: 'Descargas', rows: [['Código', 'Cédula', 'Colaborador', 'Período', 'Inicio', 'Fin', 'Normales', 'Adicionales', 'Observación', 'Origen', 'Registrado por'], ...F.flatMap(r => r.desc.map(d => [d.cod || '', r.ced, r.nom, d.per, d.ini, d.fin, d.n, d.a, d.obs, d.src, d.u || '']))] }]); };
  if ($('#vcImp')) $('#vcImp').onclick = importarIESS; if ($('#vcMod')) $('#vcMod').onclick = () => go('vacaciones'); if ($('#vcArc')) $('#vcArc').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) vsArchivo(f); };
}
function fichaVac(ced) {
  const r = vacPersona(ced); if (!r) return toast('Sin fecha de ingreso registrada');
  const puede = vsAprueba(), disp = r.pers.filter(x => x.salN > 0.05 || x.salA > 0.05);
  modal(`<h3>🏖 Vacaciones · ${esc(r.nom)}</h3><p class="sub">C.I. ${esc(r.ced)} · ${esc(r.cc)} · ${esc(r.cargo)} · ingreso ${fmtDate(r.ing)} · ${r.antig} año(s)${r.sal ? ' · salida ' + fmtDate(r.sal) : ''}</p>
   <div class="kpis"><div class="kpi"><div class="l">Normales a favor</div><div class="v">${fmt(r.salN, 1)}</div></div><div class="kpi"><div class="l">Adicionales a favor</div><div class="v">${fmt(r.salA, 1)}</div></div><div class="kpi ${semVac(r.salN + r.salA).cls}"><div class="l">Total días a favor</div><div class="v">${fmt(r.salN + r.salA, 1)}</div></div>${sinSueldo() ? '' : `<div class="kpi"><div class="l">Valor pendiente</div><div class="v">${money(r.valPend)}</div></div>`}</div>
   <h3>Períodos</h3>${tableHTML(sinVal([{h: 'Período', html: x => `<b>${esc(x.et)}</b>${x.enCurso ? ' <span class="pill wa">en curso</span>' : ''}`}, {h: 'Ganados N', f: x => x.ganN, n: 1, d: 1}, {h: 'Ganados A', f: x => x.ganA, n: 1, d: 1}, {h: 'Gozados N', k: 'gozN', n: 1, d: 1}, {h: 'Gozados A', k: 'gozA', n: 1, d: 1},
     {h: 'Saldo N', html: x => `<b class="${x.salN < -0.05 ? 'c-cr' : ''}">${fmt(x.salN, 1)}</b>`, n: 1}, {h: 'Saldo A', html: x => `<b class="${x.salA < -0.05 ? 'c-cr' : ''}">${fmt(x.salA, 1)}</b>`, n: 1}, {h: 'Remuneración período', f: x => x.rem, n: 1}, {h: 'Valor período (1/24)', f: x => x.valorPer, n: 1}, {h: 'Valor día', f: x => x.vd, n: 1}, {h: 'Valor pendiente', f: x => x.valPend, n: 1}, {h: 'Valor gozado', f: x => x.valGoz, n: 1}, {h: 'Fuente', html: x => x.est ? `<span class="small c-wa" title="${x.est} mes(es) sin aporte IESS">estimado (${x.est})</span>` : '<span class="small c-ok">IESS</span>'}]), r.pers.slice().reverse(), {h: 300})}
   ${puede && !r.sal ? `<div class="card" style="margin-top:12px;border-left:4px solid var(--accent)"><h3>Registrar descarga directa</h3><p class="small muted">Solo Recursos Humanos, sin el recorrido de autorización. Lo habitual es «Nueva solicitud».</p>
    ${disp.length ? `<div class="row"><label class="f w2">Período disponible<select id="vdP">${disp.map(x => opt(x.k, `${x.et} · ${fmt(x.salN, 1)} normales + ${fmt(x.salA, 1)} adicionales`)).join('')}</select></label>
     <label class="f">Tipo<select id="vdT">${opt('AUTO', 'Normales y luego adicionales')}${opt('Normal', 'Solo normales')}${opt('Adicional', 'Solo adicionales')}</select></label>
     <label class="f">Desde<input type="date" id="vdI" value="${todayIso()}"></label><label class="f">Días<input type="number" id="vdD" min="1" value="15" style="width:80px"></label><label class="f">Hasta<input type="date" id="vdF" value="${addDays(todayIso(), 14)}"></label>
     <label class="f w2">Observación / N° solicitud<input type="text" id="vdO" placeholder="ej. solicitud firmada, vacaciones anuales"></label></div>
     <div id="vdInfo" class="note" style="margin-top:8px"></div><div class="row" style="margin-top:8px"><button class="btn pri" id="vdOk">Registrar descarga y generar código</button></div>` : '<p class="muted">No tiene días a favor en ningún período.</p>'}</div>` : ''}
   <h3 style="margin-top:12px">Descargas registradas (${r.desc.length})</h3>${tableHTML([{h: 'Código', html: d => d.cod ? `<b>${esc(d.cod)}</b>` : '<span class="muted small">histórico</span>'}, {h: 'Período', k: 'per'}, {h: 'Desde', f: d => fmtDate(d.ini)}, {h: 'Hasta', f: d => fmtDate(d.fin)}, {h: 'Normales', k: 'n', n: 1, d: 0}, {h: 'Adicionales', k: 'a', n: 1, d: 0}, {h: 'Observación', k: 'obs'}, {h: 'Registrado por', f: d => d.u ? (DB.usuarios.find(u => u.usuario === d.u)?.nombre || d.u) : 'carga histórica'}, {h: '', html: d => d.cod ? d.sol ? `<button class="btn sm" data-vsl="${esc(d.sol)}">Solicitud</button>` : `<button class="btn sm" data-vpr="${esc(d.id)}">🖨 Comprobante</button>${esPriv() ? ` <button class="btn sm dan" data-vax="${esc(d.id)}">Anular</button>` : ''}` : ''}], r.desc.slice().reverse(), {h: 260})}
   <div class="row" style="margin-top:10px">${vsCrea() && !r.sal ? '<button class="btn pri" id="vdSol">＋ Nueva solicitud</button>' : ''}<button class="btn" onclick="closeModal()">Cerrar</button></div>`, () => {
    if ($('#vdSol')) $('#vdSol').onclick = () => vsForm(null, ced);
    $$('[data-vsl]').forEach(b => b.onclick = () => vsAbrir(b.dataset.vsl)); $$('[data-vpr]').forEach(b => b.onclick = () => comprobanteVac(DB.vacDesc.find(d => d.id === b.dataset.vpr)));
    $$('[data-vax]').forEach(b => b.onclick = async () => { const d = DB.vacDesc.find(x => x.id === b.dataset.vax); const m = await pedir(`Motivo para anular la descarga ${d.cod}:`); if (!m) return; d.anulado = { u: USR.usuario, ts: new Date().toISOString(), motivo: m }; audit('Descarga de vacaciones anulada', `${d.cod} · ${m}`); save(); fichaVac(ced); renderVacaciones(); });
    if (!$('#vdOk')) return;
    const per = () => r.pers.find(x => x.k === +$('#vdP').value);
    const reparto = (dias, tipo, x) => { if (tipo === 'Normal') return { n: dias, a: 0 }; if (tipo === 'Adicional') return { n: 0, a: dias }; const n = Math.min(dias, Math.max(0, Math.floor(x.salN + 1e-6))); return { n, a: dias - n }; };
    const info = () => { const x = per(), d = Math.max(0, N($('#vdD').value)), rp = reparto(d, $('#vdT').value, x), okN = rp.n <= x.salN + 0.05, okA = rp.a <= x.salA + 0.05;
      $('#vdInfo').innerHTML = `Se descuentan <b>${rp.n}</b> día(s) normales y <b>${rp.a}</b> adicionales del período ${esc(x.et)}${sinSueldo() ? '' : ` · valor ${money((rp.n + rp.a) * x.vd)} (${money(x.vd)} por día)`}.<br>Saldo después: ${fmt(x.salN - rp.n, 1)} normales · ${fmt(x.salA - rp.a, 1)} adicionales.${okN && okA ? '' : ' <b class="c-cr">Excede el saldo del período.</b>'}${x.enCurso ? ' <b class="c-wa">Período en curso: se están anticipando días.</b>' : ''}`; return { x, d, rp, ok: okN && okA }; };
    $('#vdD').oninput = () => { const d = Math.max(1, N($('#vdD').value)); $('#vdF').value = addDays($('#vdI').value, d - 1); info(); };
    $('#vdI').onchange = () => { $('#vdF').value = addDays($('#vdI').value, Math.max(1, N($('#vdD').value)) - 1); info(); };
    $('#vdF').onchange = () => { $('#vdD').value = Math.max(1, diasEntre($('#vdI').value, $('#vdF').value)); info(); };
    $('#vdP').onchange = info; $('#vdT').onchange = info; info();
    $('#vdOk').onclick = async () => { const { x, d, rp, ok } = info(); if (!(d > 0)) return toast('Indique los días'); if ($('#vdF').value < $('#vdI').value) return toast('La fecha final es anterior a la inicial');
      const choque = r.desc.find(o => !(o.fin < $('#vdI').value || o.ini > $('#vdF').value)); if (choque && !await confirmar(`Ya hay vacaciones registradas del ${fmtDate(choque.ini)} al ${fmtDate(choque.fin)} que se cruzan con estas fechas. ¿Registrar de todos modos?`)) return;
      if (!ok && !await confirmar('Los días exceden el saldo del período. ¿Registrar de todos modos?')) return;
      const cod = genCodigo('VAC', $('#vdI').value), reg = { id: 'V' + Date.now(), cod, ced, per: x.et, ini: $('#vdI').value, fin: $('#vdF').value, tipo: rp.a && rp.n ? 'Normal + Adicional' : rp.a ? 'Adicional' : 'Normal', n: rp.n, a: rp.a, obs: $('#vdO').value.trim(), src: 'SISTEMA', u: USR.usuario, ts: new Date().toISOString(), vd: r2(x.vd), valor: r2((rp.n + rp.a) * x.vd), salN: r2(x.salN - rp.n), salA: r2(x.salA - rp.a) };
      DB.vacDesc.push(reg); audit('Descarga de vacaciones', `${cod} · ${r.nom} · ${reg.ini} a ${reg.fin} · ${rp.n}N + ${rp.a}A`); await saveNow();
      fichaVac(ced); renderVacaciones(); comprobanteVac(reg); };
  });
}
async function comprobanteVac(d) {
  if (!d) return; const p = IX.pByCed.get(d.ced), nom = p?.nombre || DB.vacIng?.[d.ced]?.nom || d.ced;
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(d.cod)}</title><style>body{font-family:Arial,sans-serif;margin:30px;color:#111}h2{margin:0}table{border-collapse:collapse;width:100%;margin-top:14px}td{border:1px solid #999;padding:7px;font-size:13px}td.l{background:#f1f1f1;width:38%;font-weight:bold}.cod{font-size:22px;font-weight:bold;border:2px solid #111;padding:6px 12px;display:inline-block}.f{display:flex;gap:40px;margin-top:70px}.f div{flex:1;border-top:1px solid #111;text-align:center;padding-top:6px;font-size:12px}</style></head><body>
   <div style="display:flex;justify-content:space-between;align-items:center"><div><h2>${esc(DB.config.empresa || 'VIESFRUT')}</h2><div>Solicitud / descarga de vacaciones</div></div><div class="cod">${esc(d.cod)}</div></div>
   <table><tr><td class="l">Colaborador</td><td>${esc(nom)}</td></tr><tr><td class="l">Cédula</td><td>${esc(d.ced)}</td></tr><tr><td class="l">Centro de costo / cargo</td><td>${esc(p?.cc || '')} · ${esc(p?.cargo || '')}</td></tr>
   <tr><td class="l">Período vacacional</td><td>${esc(d.per)}</td></tr><tr><td class="l">Fecha de salida</td><td>${fmtDate(d.ini)}</td></tr><tr><td class="l">Fecha de retorno</td><td>${fmtDate(addDays(d.fin, 1))} (último día de vacaciones: ${fmtDate(d.fin)})</td></tr>
   <tr><td class="l">Días descargados</td><td>${N(d.n) + N(d.a)} (normales ${d.n} · adicionales ${d.a})</td></tr><tr><td class="l">Saldo del período después</td><td>${fmt(d.salN, 1)} normales · ${fmt(d.salA, 1)} adicionales</td></tr>
   ${sinSueldo() ? '' : `<tr><td class="l">Valor referencial</td><td>${money(d.valor || 0)} (${money(d.vd || 0)} por día · Art. 71 CT)</td></tr>`}<tr><td class="l">Observación</td><td>${esc(d.obs || '')}</td></tr>
   <tr><td class="l">Registrado</td><td>${esc(DB.usuarios.find(u => u.usuario === d.u)?.nombre || d.u || '')} · ${new Date(d.ts).toLocaleString('es-EC')}</td></tr></table>
   <div class="f"><div>Colaborador</div><div>Jefe inmediato</div><div>Recursos Humanos</div></div><script>setTimeout(()=>window.print(),400)<\/script></body></html>`;
  const w = await ventanaImpresion('Vacaciones ' + d.cod); if (!w) return; w.document.write(html); w.document.close();
}
function importarIESS() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx';
  inp.onchange = async () => { try {
    const rows = await XL.read(inp.files[0]); const hi = rows.findIndex(r => r.some(c => /c[eé]dula/i.test(String(c))) && r.some(c => /periodo/i.test(String(c)))); if (hi < 0) return avisar('No se encontraron las columnas Periodo, Cédula y Sueldo.');
    const H = rows[hi].map(c => norm(String(c || ''))), iP = H.findIndex(c => c === 'PERIODO'), iC = H.findIndex(c => /CEDULA/.test(c)), iS = H.findIndex(c => c === 'SUELDO'), iD = H.findIndex(c => c === 'DIAS');
    let n = 0; for (const r of rows.slice(hi + 1)) { const c = String(r[iC] || '').trim().padStart(10, '0'), m = /^(\d{4})-(\d{1,2})/.exec(String(r[iP] || '')); if (!m || !/^\d{10}$/.test(c)) continue; const ym = m[1] + '-' + m[2].padStart(2, '0');
      DB.vacIESS[c] = DB.vacIESS[c] || {}; DB.vacIESS[c][ym] = [N(r[iS]), iD >= 0 ? N(r[iD]) : 30]; n++; }
    audit('Planilla IESS cargada (vacaciones)', n + ' filas'); save(); toast(n + ' aportes cargados'); renderVacaciones();
  } catch (e) { avisar('No se pudo leer el archivo: ' + e.message); } };
  inp.click();
}
