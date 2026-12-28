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
    return { ced: h.ced, nom: h.nombre, p, cia: h.emp || 'VIESFRUT', cc: h.cc, cargo: h.cargo || p.cargo || '', depto: h.depto || '', estatus: esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL', sueldo: N(h.sueldo), horas: N(h.horas) || 1, dias: N(h.dias), aport: N(h.aport), ing, eg, totIng: N(h.totIng), totEg: N(h.totEg), liq: N(h.liq), quinOrigen: 'nómina entregada', mvL: s?.mvL || [], banco: h.tipoPago || p.tipoPago || '', cta: h.cuenta || p.cuenta || '', obs: '', oficial: true, sis: s || null };
  }).sort((a, b) => EMPRESAS_ADM.indexOf(a.cia) - EMPRESAS_ADM.indexOf(b.cia) || String(a.cia).localeCompare(String(b.cia)) || a.nom.localeCompare(b.nom));
}
function calcRolesAdminSis(anio, m) {
  const C = DB.config, ini = ymd(anio, m, 1), fin = ymd(anio, m, diasMes(anio, m)), ov = DB.rolesAdm?.[mesKeyRA(anio, m)] || {};
  const corte = cortesDe(anio).find(c => c.m === m), weeks = []; if (corte) for (let s = corte.sIni; s <= corte.sFin; s++) weeks.push(s);
  const qVig = respVig('QUINCENA', anio, String(m)), qCalc = new Map(calcQuincena(anio, m).map(r => [r.ced, r.liq]));
  const out = [];
  for (const p of DB.personal) {
    if (p.nomina !== 'ADMINISTRATIVA' || p.estado === 'I' || (p.fSalida && p.fSalida < ini) || (p.fIngreso && p.fIngreso > fin)) continue;
    const o = ov[p.cedula] || {}, horas = N(p.horas) || 1, afil = esAfiliado(p);
    let dias = 30; if (p.fIngreso && p.fIngreso > ini) dias -= Math.round((isoToT(p.fIngreso) - isoToT(ini)) / DAY); if (p.fSalida && p.fSalida < fin) dias -= Math.round((isoToT(fin) - isoToT(p.fSalida)) / DAY);
    dias = Math.max(0, Math.min(30, o.dias ?? dias));
    const mv = {}, mvL = DB.movimientos.filter(x => x.ced === p.cedula && x.fecha >= ini && x.fecha <= fin && !esAntBenef(x)); mvL.forEach(x => mv[x.tipo] = (mv[x.tipo] || 0) + N(x.valor));
    const sueldo = N(p.sueldo) || C.sbu, basico = sueldo / 30 * dias * horas, he = N(mv['HORAS EXTRAS']), bon = N(mv['BONIFICACION']), aport = basico + he + bon;
    const d13 = afil && p.d13 === 'SI' ? aport / 12 : 0, d14 = afil && p.d14 === 'SI' ? C.sbu / 12 * horas / 30 * dias : 0, fr = afil && p.fr === 'SI' ? aport / 12 : 0;
    const ing = { 'SUELDO': basico, 'HORAS EXTRAS': he, 'BONIFICACION': bon, 'MOVILIZACION': N(mv['MOVILIZACION']), 'ALIMENTACION': N(mv['ALIMENTACION']), 'REEMBOLSOS': N(mv['REEMBOLSOS']), 'DECIMO TERCERO MENSUAL': d13, 'DECIMO CUARTO MENSUAL': d14, 'FONDOS DE RESERVA': fr, 'AJUSTES DE SUELDOS': N(mv['AJUSTES DE SUELDOS PENDIENTES']), 'OTROS INGRESOS': N(mv['OTROS INGRESOS']) };
    const directivo = esDirectivo(p), iess = afil ? aport * (directivo ? C.iessDirectivo : C.iess) : 0;
    const prest = sum(weeks, s => sum(DB.prestamos.filter(x => x.cedula === p.cedula), x => prestCuota(x, wkKey(anio, s)).v));
    const epp = sum(weeks, s => sum(DB.epps.filter(x => x.cedula === p.cedula), x => eppCuota(x, wkKey(anio, s)).v));
    const quin = o.quincena ?? (qVig ? N(qVig.filas.find(f => f.ced === p.cedula)?.liq) : N(qCalc.get(p.cedula)));
    const eg = { 'APORTE PERSONAL IESS': iess, 'ANTICIPO QUINCENA': quin, 'PRESTAMOS EMPRESARIALES': prest, 'EPPs Y UNIFORMES': epp };
    for (const t of TIPOS_MOV.egreso) if (mv[t]) eg[t] = (eg[t] || 0) + mv[t];
    const totIng = r2(sum(Object.values(ing))), totEg = r2(sum(Object.values(eg)));
    out.push({ ced: p.cedula, nom: p.nombre, p, cia: p.empresa || 'VIESFRUT', cc: p.cc || '', cargo: p.cargo || '', depto: p.depto || '', estatus: afil ? 'AFILIADO' : 'EVENTUAL', sueldo, horas, dias, aport, ing, eg, totIng, totEg, liq: r2(totIng - totEg), quinOrigen: o.quincena != null ? 'manual' : qVig ? 'cerrada' : 'calculada', mvL, banco: p.tipoPago || '', cta: p.cuenta || '', obs: o.obs || '' });
  }
  return out.sort((a, b) => EMPRESAS_ADM.indexOf(a.cia) - EMPRESAS_ADM.indexOf(b.cia) || a.cia.localeCompare(b.cia) || a.nom.localeCompare(b.nom));
}
function rolAdminHTML(r, anio, m) {
  const ln = (a, b) => Math.abs(b) > 0.004 ? `<tr><td>${esc(a)}</td><td class="n">${fmt(b)}</td></tr>` : '';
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
  <div class="card"><div class="row noprint" style="margin-bottom:10px"><button class="btn pri" id="raPrint">Imprimir roles</button><button class="btn" id="raXls">Exportar nómina administrativa (Excel)</button>
   <button class="btn ${R ? '' : 'pri'}" id="raClose">${R ? 'Volver a cerrar el mes' : 'Cerrar mes y guardar respaldo'}</button></div>
   <div class="note">Mes calendario: sueldo ÷ 30 × días × jornada. La quincena se descuenta como anticipo (la cerrada en Cierres; si no está cerrada se usa la calculada al ${fmt0((DB.config.quincenaPct ?? 0.5) * 100)}%). Las novedades del mes (horas extras, bonos, multas, etc.) se registran con «＋» en cada colaborador y quedan también en Descuentos.</div>
   <div id="raT"></div></div>`;
  const COLS = [{ h: 'Empresa', k: 'cia' }, { h: 'Cédula', k: 'ced' }, { h: 'Nombres', fv: r => nomP(r.nom), html: r => `<a href="#" data-rv="${esc(r.ced)}">${esc(nomP(r.nom))}</a>` }, { h: 'Cargo', k: 'cargo' }, { h: 'C. costo', k: 'cc' }, { h: 'Estatus', k: 'estatus' }, { h: 'Sueldo', k: 'sueldo', n: 1 }, { h: 'Días', k: 'dias', n: 1, d: 0 },
     ...ingK.map(k => ({ h: k === 'SUELDO' ? 'Sueldo del mes' : nomP(k), f: r => r.ing[k] || null, n: 1 })), { h: 'Total ingresos', k: 'totIng', n: 1 }, ...egK.map(k => ({ h: nomP(k), f: r => r.eg[k] || null, n: 1 })), { h: 'Total desc.', k: 'totEg', n: 1 },
     { h: 'Líquido', fv: r => r.liq, html: r => `<b class="${r.liq < -0.01 ? 'c-cr' : ''}">${fmt(r.liq)}</b>`, n: 1 }, { h: 'Pago', k: 'banco' }, { h: '', html: r => `<button class="btn sm noprint" data-rn="${esc(r.ced)}" title="Registrar novedad del mes">＋</button> <button class="btn sm noprint" data-rp="${esc(r.ced)}" title="Imprimir rol">🖨</button>` }];
  const pintar = () => { porCia = calcCia();
    $('#raK').innerHTML = `<div class="kpi"><div class="l">${MESES[RAD.m - 1]} ${RAD.anio}</div><div class="v">${fmt0(rows.length)}</div><div class="d">colaboradores administrativos</div></div>
   <div class="kpi"><div class="l">Total ingresos</div><div class="v">${money(T(r => r.totIng))}</div><div class="d">aportable ${money(T(r => r.aport))}</div></div>
   <div class="kpi"><div class="l">Descuentos</div><div class="v">${money(T(r => r.totEg))}</div><div class="d">IESS ${money(T(r => r.eg['APORTE PERSONAL IESS']))} · quincena ${money(T(r => r.eg['ANTICIPO QUINCENA']))}</div></div>
   <div class="kpi ${R ? '' : 'hi'}"><div class="l">Líquido fin de mes</div><div class="v">${money(T(r => r.liq))}</div><div class="d">${R ? 'Cerrado · ' + esc(R.cod) : 'Abierto'}</div></div>`;
    $('#raRes').innerHTML = tableHTML([{ h: 'Empresa', k: 'c' }, { h: 'Personas', k: 'n', n: 1, d: 0 }, { h: 'Ingresos', k: 'ing', n: 1 }, { h: 'Descuentos', k: 'eg', n: 1 }, { h: 'Líquido', k: 'liq', n: 1 }], porCia, { foot: ['TOTAL', fmt0(rows.length), fmt(T(r => r.totIng)), fmt(T(r => r.totEg)), fmt(T(r => r.liq))] }); };
  tablaFiltros($('#raT'), 'roles', COLS, all, { h: 560, ph: 'Nombre, cédula, cargo, centro de costo…', alCambiar: (v, hay) => { rows = v; pintar(); $('#raPrint').textContent = `Imprimir roles (${v.length})`; $('#raPrint').disabled = $('#raXls').disabled = !v.length; $('#raXls').textContent = hay ? `Exportar lo filtrado (${v.length}) a Excel` : 'Exportar nómina administrativa (Excel)'; } });
  const rr = () => renderRolesAdmin(cont), byCed = c => all.find(r => r.ced === c);
  $('#raA').onchange = e => { RAD.anio = +e.target.value; rr(); }; $('#raM').onchange = e => { RAD.m = +e.target.value; rr(); };
  $('#raPrint').onclick = () => imprimirRoles(rows.map(r => rolAdminHTML(r, RAD.anio, RAD.m)), `ROLES ADMINISTRATIVOS ${MESES[RAD.m - 1]} ${RAD.anio}`);
  $$('[data-rp]', cont).forEach(b => b.onclick = () => { const r = byCed(b.dataset.rp); imprimirRoles([rolAdminHTML(r, RAD.anio, RAD.m)], `ROL ${r.nom} ${MESES[RAD.m - 1]} ${RAD.anio}`); });
  $$('[data-rv]', cont).forEach(a => a.onclick = e => { e.preventDefault(); verRolAdmin(byCed(a.dataset.rv), rr); });
  $$('[data-rn]', cont).forEach(b => b.onclick = () => novedadRolAdmin(byCed(b.dataset.rn), rr));
  $('#raXls').onclick = () => { const EG = uniq(all.flatMap(r => Object.keys(r.eg))), IG = Object.keys(all[0]?.ing || {});
    XL.write(`NOMINA ADMINISTRATIVA ${MESES[RAD.m - 1].toUpperCase()} ${RAD.anio}.xlsx`, [{ name: 'ADMINISTRATIVO', rows: [['EMPRESA', 'CENTRO DE COSTO', 'CARGO', 'DEPARTAMENTO', 'TIPO CONTRATO', 'HORAS', 'CEDULA', 'NOMBRES', 'SUELDO', 'F. INGRESO', '13 ER EN ROL', '14 TO EN ROL', 'FR EN ROL', 'TIPO PAGO', '# CUENTA', 'DIAS LABORADOS', ...IG, 'TOTAL INGRESOS', ...EG, 'TOTAL EGRESOS', 'LIQUIDO A RECIBIR'],
      ...rows.map(r => [r.cia, r.cc, r.cargo, r.depto, r.p.contrato || '', r.horas, r.ced, r.nom, r.sueldo, fmtDate(r.p.fIngreso), r.p.d13 || '', r.p.d14 || '', r.p.fr || '', r.banco, r.cta, r.dias, ...IG.map(k => r2(r.ing[k] || 0)), r.totIng, ...EG.map(k => r2(r.eg[k] || 0)), r.totEg, r.liq])], widths: [14, 18, 26, 16, 20, 6, 12, 36, 9] },
      { name: 'RESUMEN', rows: [['EMPRESA', 'PERSONAS', 'INGRESOS', 'DESCUENTOS', 'LIQUIDO'], ...porCia.map(x => [x.c, x.n, r2(x.ing), r2(x.eg), r2(x.liq)])], widths: [18, 10, 12, 12, 12] }]); };
  $('#raClose').onclick = async () => { if (!await confirmar(`Cerrar la nómina administrativa de ${MESES[RAD.m - 1]} ${RAD.anio}: ${all.length} colaboradores · líquido ${money(sum(all, r => r.liq))}. Se guarda un respaldo con el detalle.`)) return;
    const R2 = crearRespaldo('ADMINISTRATIVA', RAD.anio, String(RAD.m), `Nómina administrativa ${MESES[RAD.m - 1]} ${RAD.anio}`, all.map(r => ({ ced: r.ced, nom: r.nom, cia: r.cia, cc: r.cc, nomina: 'ADMINISTRATIVA', dias: r.dias, ing: r.totIng, eg: r.totEg, liq: r.liq, banco: r.banco, cta: r.cta, det: { ...r.ing, ...Object.fromEntries(Object.entries(r.eg).map(([k, v]) => ['(-) ' + k, v])) } })));
    await saveNow(); toast('Mes cerrado: ' + R2.cod); rr(); };
}
function verRolAdmin(r, done) {
  const ov = (DB.rolesAdm = DB.rolesAdm || {})[mesKeyRA(RAD.anio, RAD.m)] = DB.rolesAdm[mesKeyRA(RAD.anio, RAD.m)] || {}, o = ov[r.ced] || {};
  modal(`<h3>Rol de ${esc(nomP(r.nom))} · ${MESES[RAD.m - 1]} ${RAD.anio}</h3>${rolAdminHTML(r, RAD.anio, RAD.m)}
   <div class="row" style="margin-top:10px"><label class="f">Días a pagar<input type="number" id="rvD" min="0" max="30" value="${r.dias}"></label><label class="f">Quincena descontada<input type="number" id="rvQ" step="0.01" value="${r2(r.eg['ANTICIPO QUINCENA'] || 0)}"></label><span class="small muted">Quincena: ${r.quinOrigen}</span></div>
   ${r.mvL.length ? `<h4 style="margin-top:10px">Novedades del mes</h4>${tableHTML([{ h: 'Fecha', f: x => fmtDate(x.fecha) }, { h: 'Tipo', k: 'tipo' }, { h: 'Valor', k: 'valor', n: 1 }, { h: 'Obs.', k: 'obs' }, { h: '', html: x => `<button class="btn sm dan" data-mx="${esc(x.id)}">✕</button>` }], r.mvL)}` : ''}
   <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn" id="rvNov">＋ Novedad</button><button class="btn" id="rvPr">🖨 Imprimir</button><button class="btn" id="rvCl">Cerrar</button><button class="btn pri" id="rvOk">Guardar ajustes</button></div>`, b => {
    $('#rvCl').onclick = closeModal; $('#rvPr').onclick = () => imprimirRoles([rolAdminHTML(r, RAD.anio, RAD.m)], `ROL ${r.nom}`);
    $('#rvNov').onclick = () => { closeModal(); novedadRolAdmin(r, done); };
    $$('[data-mx]', b).forEach(x => x.onclick = async () => { if (!await confirmar('¿Eliminar esta novedad?')) return; DB.movimientos = DB.movimientos.filter(m => m.id !== x.dataset.mx); save(); closeModal(); done(); });
    $('#rvOk').onclick = () => { const d = N($('#rvD').value), q = N($('#rvQ').value), nv = { ...o };
      if (d !== r.dias || o.dias != null) nv.dias = Math.max(0, Math.min(30, d)); if (Math.abs(q - (r.eg['ANTICIPO QUINCENA'] || 0)) > 0.004 || o.quincena != null) nv.quincena = q;
      ov[r.ced] = nv; audit('Ajuste rol administrativo', `${r.nom} · ${MESES[RAD.m - 1]} ${RAD.anio} · días ${nv.dias ?? '-'} · quincena ${nv.quincena ?? '-'}`); save(); closeModal(); done(); };
  });
}
function novedadRolAdmin(r, done) {
  modal(`<h3>Novedad del mes · ${esc(nomP(r.nom))}</h3><div class="row"><label class="f w2">Tipo<select id="nvT"><optgroup label="Ingresos">${TIPOS_MOV.ingreso.map(t => opt('ingreso|' + t, nomP(t))).join('')}</optgroup><optgroup label="Descuentos">${TIPOS_MOV.egreso.map(t => opt('egreso|' + t, nomP(t))).join('')}</optgroup></select></label>
   <label class="f">Valor $<input type="number" id="nvV" step="0.01"></label><label class="f">Fecha<input type="date" id="nvF" value="${ymd(RAD.anio, RAD.m, Math.min(diasMes(RAD.anio, RAD.m), 28))}"></label></div>
   <label class="f" style="margin-top:8px">Observación<input type="text" id="nvO"></label>
   <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn" id="nvX">Cancelar</button><button class="btn pri" id="nvOk">Registrar</button></div>`, () => {
    $('#nvX').onclick = closeModal;
    $('#nvOk').onclick = () => { const v = N($('#nvV').value), f = $('#nvF').value; if (!(v > 0)) return toast('Indique el valor'); if (AREA_T !== 'OPERATIVA' && !f.startsWith(mesKeyRA(RAD.anio, RAD.m))) return toast('La fecha debe estar dentro del mes del rol');
      const [clase, tipo] = $('#nvT').value.split('|'); DB.movimientos.push({ id: 'M' + Date.now(), fecha: f, ced: r.ced, nom: r.nom, clase, tipo, valor: v, obs: $('#nvO').value, usr: USR?.usuario || '' });
      audit('Novedad rol administrativo', `${r.nom} · ${tipo} · ${money(v)}`); save(); closeModal(); toast('Novedad registrada'); done(); };
  });
}
