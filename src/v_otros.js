/* =====================================================================
   OTROS INGRESOS Y DESCUENTOS (menú Nómina) · reemplaza a «Descuentos»
   Se elige la nómina (administrativa u operativa), el mes y Ingresos o Descuentos.
   Ingresos: por persona, registro, fijos, movilización (administrativa), fondos de reserva.
   Descuentos: por persona, registro, fijos y cuotas, préstamos, EPPs.
   Todo termina en DB.movimientos (o en préstamos y EPPs), que ya leen los roles.
   ===================================================================== */
const OT = { area: '', ult: 'ADMINISTRATIVA', cl: 'ingreso', tab: { ingreso: 'mes', egreso: 'mes' }, todos: false, rub: '' }; // rub = cuenta elegida en el resumen
const enOtros = () => AD.host === 'otros';
const enAmbas = () => enOtros() && OT.area === 'AMBAS'; // Registro del mes de las dos nóminas juntas, para revisar totales
const areasOt = () => enAmbas() ? ['ADMINISTRATIVA', 'OPERATIVA'] : [AREA_T]; // nóminas que se ven en pantalla
const clRub = () => enOtros() ? OT.cl : ''; // clase que se trabaja en pantalla; vacío = ambas (roles)
const puedeOt = act => can('descuentos', act) || can('nomina', 'calcular'); // quien calcula la nómina conserva lo que ya hacía en «Rubros del mes»
/* rango en el que un registro entra al rol: administrativa = mes calendario; operativa = semanas del corte */
function rangoRub(anio, m, area = AREA_T) { const c = area === 'OPERATIVA' && corteMes(anio, m); return c ? { ini: c.ini, fin: c.fin } : { ini: ymd(anio, m, 1), fin: ymd(anio, m, diasMes(anio, m)) }; }
/* activos + quienes salieron dentro del periodo (su último rol también puede tener ingresos o descuentos) */
function personasRub(area, R) { return DB.personal.filter(p => p.nomina === area && !esContrP(p) && verPersona(p) && (!esPasivo(p) || (p.fSalida && p.fSalida >= R.ini))).sort((a, b) => a.nombre.localeCompare(b.nombre)); }
const areaDeCed = ced => IX.pByCed.get(ced)?.nomina === 'ADMINISTRATIVA' ? 'ADMINISTRATIVA' : 'OPERATIVA';
const semCerrada = f => { const o = opInfo(f); return !!(DB.cierres?.[wkKey(o.anio, o.semana)] || respVig('SEMANAL', o.anio, String(o.semana))); };

/* Desde los roles: «Rubros del mes» abre este menú con la nómina ya elegida */
function irOtros(area, cl, tab) { if (!can('descuentos') || oculto('descuentos')) return false; OT.ult = area; OT.area = 'AMBAS'; if (cl) OT.cl = cl; OT.tab[OT.cl] = tab || 'mes'; go('descuentos'); return true; }
function irPrestamos(ced) { DC.q = ced; irOtros(areaDeCed(ced), 'egreso', 'prest'); }

function renderOtros() {
  if (!verAdmin()) OT.area = 'OPERATIVA'; if (!OT.area) OT.area = 'AMBAS'; if (OT.area !== 'AMBAS') OT.ult = OT.area;
  AD.host = 'otros'; AREA_T = OT.ult; adMesSel('an'); const am = OT.area === 'AMBAS', op = am || AREA_T === 'OPERATIVA', soloOp = !am && op, ed = puedeOt('editar'), ing = OT.cl === 'ingreso';
  const S = ing ? [['mes', 'Registro del mes'], ['col', 'Por persona'], ...(ed ? [['fijos', 'Fijos']] : []), ...(!soloOp && ed ? [['movi', 'Movilización']] : []), ...(verFondos() ? [['fr', 'Fondos de reserva']] : [])]
    : [['mes', 'Registro del mes'], ['col', 'Por persona'], ...(ed ? [['fijos', 'Fijos y cuotas']] : []), ['prest', 'Préstamos'], ['epp', 'EPPs y uniformes']];
  if (!S.some(x => x[0] === OT.tab[OT.cl])) OT.tab[OT.cl] = 'mes'; const T = OT.tab[OT.cl];
  const c = op && corteMes(RAD.anio, RAD.m), conRol = !['prest', 'epp', 'fr'].includes(T), E = conRol ? (am ? ['ADMINISTRATIVA', 'OPERATIVA'] : [AREA_T]).map(a => ({ a, ...estadoRub(RAD.anio, RAD.m, a) })).map(x => ({ a: x.a, t: x.bloq || x.aviso || x.nota })).filter(x => x.t) : [];
  const seg = (attr, L, v) => `<div class="otSeg" role="group">${L.map(([k, l]) => `<button type="button" ${attr}="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
  $('#v-descuentos').innerHTML = `<h1 class="vt">Otros ingresos y descuentos</h1><p class="vs">Horas extras, bonificaciones, movilización, multas, préstamos y demás valores. Lo que registre aquí entra solo al rol de la nómina elegida.</p>
   <div class="card noprint"><div class="row">${verAdmin() ? `<div class="f">Nómina${seg('data-ota', [['AMBAS', 'Ambas'], ['ADMINISTRATIVA', 'Administrativa'], ['OPERATIVA', 'Operativa']], OT.area)}</div>` : ''}${adMesSel('an')}${op && c && conRol ? `<label class="f">${am ? 'Operativa: se aplica en' : 'Se aplica en'}<select id="anS">${optsSem(RAD.anio, RAD.m, semElegida(RAD.anio, RAD.m))}</select></label>` : ''}<div class="f">Qué va a registrar${seg('data-otc', [['ingreso', '＋ Ingresos'], ['egreso', '− Descuentos']], OT.cl)}</div></div>
   ${E.map(x => `<div class="note" style="margin:8px 0 0">${am ? `<b>${nomP(x.a)}:</b> ` : ''}${esc(x.t)}</div>`).join('')}</div>
   <div class="tabs2">${S.map(([k, l]) => `<button type="button" data-ott="${k}" class="${T === k ? 'on' : ''}">${l}</button>`).join('')}</div>${conRol && ed ? (am ? ['ADMINISTRATIVA', 'OPERATIVA'] : [AREA_T]).map(a => avisoRubros(RAD.anio, RAD.m, a)).join('') : ''}${!soloOp && ed && T !== 'movi' ? avisoNuevos(RAD.anio, RAD.m) : ''}<div id="anB"></div>`;
  const V = $('#v-descuentos'), B = $('#anB'); adMesBind('an'); /* el filtro por nómina vale solo para lo que se está viendo: al cambiar de mes, de pestaña o de ingresos a descuentos vuelve a «Ambas» (pedido del usuario) */ ['#anA', '#anM'].forEach(q => { const f = $(q).onchange; $(q).onchange = e => { OT.area = 'AMBAS'; f(e); }; }); if ($('#anS')) $('#anS').onchange = x => { AD.nsem = +x.target.value; reArea(); };
  $$('[data-ota]', V).forEach(b => b.onclick = () => { OT.area = b.dataset.ota; reArea(); }); $$('[data-otc]', V).forEach(b => b.onclick = () => { OT.area = 'AMBAS'; OT.cl = b.dataset.otc; reArea(); navPush(); }); $$('[data-ott]', V).forEach(b => b.onclick = () => { OT.area = 'AMBAS'; OT.tab[OT.cl] = b.dataset.ott; reArea(); navPush(); });
  bindAvisoRubros(V, reArea); bindNuevos(V);
  ({ mes: rubMes, col: otPersonas, fijos: rubFijos, movi: rubMovi, fr: renderFondos, prest: descPrestamos, epp: descEpps })[T](B); applyPerms('descuentos');
}

/* ---------- Por persona: todas las columnas de la clase elegida ---------- */
function otPersonas(B) {
  const a = RAD.anio, m = RAD.m, cl = OT.cl, AR = areasOt(), am = AR.length > 1, RG = Object.fromEntries(AR.map(z => [z, rangoRub(a, m, z)])), ENT = new Set(AR.filter(z => histDelMes(a, m, z).length)), P = AR.flatMap(z => personasRub(z, RG[z])).sort((x, y) => x.nombre.localeCompare(y.nombre)), entregada = ENT.size === AR.length, cr = puedeOt('crear') && !entregada, ap = {}; for (const z of AR) ap[z] = new Set(ENT.has(z) ? [] : rubrosDe(z).filter(r => r.clase === cl).map(r => r.n));
  const M = new Map(); for (const x of DB.movimientos) { const z = areaDeCed(x.ced), R = RG[z]; if (x.clase !== cl || !R || ENT.has(z) || x.fecha < R.ini || x.fecha > R.fin) continue; const k = x.ced + '|' + rubDe(x); if (!M.has(k)) M.set(k, []); M.get(k).push(x); }
  const usados = new Set([...M.keys()].map(k => k.slice(k.indexOf('|') + 1))), C = uniq(AR.flatMap(z => [...ap[z]])); for (const n of usados) if (!C.includes(n) ) C.push(n); // un rubro retirado sigue a la vista si tiene valores
  const LN = AR.flatMap(z => rubrosNomina(a, m, z, cl)), NV = new Map(); for (const x of LN) { const k = x.ced + '|' + x.tipo; NV.set(k, N(NV.get(k)) + x.valor); } // lo que calcula el sistema, o la nómina ya entregada
  const calc = uniq(LN.map(x => x.tipo)).map(t => [nomP(t) + (entregada ? '' : ' (calculado)'), p => N(NV.get(p.cedula + '|' + t))]); const enP = new Set(P.map(p => p.cedula)); for (const x of LN) if (x.src === 'NOMINA' && !enP.has(x.ced)) { const p = IX.pByCed.get(x.ced); if (p) { P.push(p); enP.add(x.ced); } }
  const L = P.map(p => { const v = {}; for (const n of C) v[n] = r2(sum(M.get(p.cedula + '|' + n) || [], x => N(x.valor))); for (const [n, f] of calc) v[n] = r2(f(p)); return { p, ced: p.cedula, nom: p.nombre, v, t: r2(sum(Object.values(v))) }; });
  const con = L.filter(x => x.t > 0), K = [...C, ...calc.map(x => x[0])]; let vis = [];
  B.innerHTML = `<div class="card"><div class="row noprint" style="margin-bottom:8px"><label class="small"><input type="checkbox" id="otT" ${OT.todos ? 'checked' : ''}> Mostrar también a quienes no tienen valores</label><button class="btn" id="otX">Excel</button></div>
   <p class="small muted">${cr ? 'Pulse una celda para registrar o corregir ese valor. ' : ''}${cl === 'ingreso' ? 'Los décimos y los fondos de reserva los calcula el sistema.' : 'El IESS, la quincena, los préstamos y los EPPs los calcula el sistema; las cuotas se ven en sus pestañas.'} Los anticipos de décimos y utilidades se liquidan con el beneficio, no en el rol.</p><div id="otP"></div></div>`;
  const cel = (x, n) => { const v = x.v[n], z = areaDeCed(x.ced); return cr && !ENT.has(z) && (v || ap[z]?.has(n)) ? `<button type="button" class="otC${v ? '' : ' cero'}" data-otv="${esc(x.ced)}|${esc(n)}" aria-label="${esc(nomP(n))} de ${esc(nomP(x.nom))}">${v ? fmt(v) : '＋'}</button>${(q => q ? `<div class="small c-wa" title="Proporcional a los días">nómina ${fmt(q)}</div>` : '')(cl === 'ingreso' && v && z === 'ADMINISTRATIVA' ? (H => { const t = r2(sum(H, y => valorRol(y, x.p, a, m).v)); return Math.abs(t - v) > 0.004 ? t : 0; })(M.get(x.ced + '|' + n) || []) : 0)}` : v ? fmt(v) : ''; };
  tablaFiltros($('#otP'), 'otros' + (am ? 'AMBAS' : AREA_T) + cl, [{ h: 'Nombre', f: x => nomP(x.nom) }, { h: 'Cédula', k: 'ced' }, ...(am ? [{ h: 'Nómina', f: x => nomP(areaDeCed(x.ced)) }] : []), { h: 'C. costo', f: x => x.p.cc || '' }, ...C.map(n => ({ h: nomP(n), fv: x => x.v[n], n: 1, html: x => cel(x, n) })), ...calc.map(([n]) => ({ h: n, fv: x => x.v[n], n: 1, html: x => x.v[n] ? fmt(x.v[n]) : '' })), { h: 'Total', fv: x => x.t, n: 1, html: x => `<b>${fmt(x.t)}</b>` }], OT.todos ? L : con, { h: 560, ph: 'Nombre, cédula, centro de costo…', busca: x => x.ced, foot: v => ['TOTAL', v.length + ' personas', ...(am ? [''] : []), '', ...K.map(n => fmt(sum(v, x => x.v[n]))), fmt(sum(v, x => x.t))], alCambiar: v => { vis = v; } });
  if (!con.length && !OT.todos) $('#otP').insertAdjacentHTML('beforebegin', `<div class="note">Todavía no hay ${cl === 'ingreso' ? 'ingresos' : 'descuentos'} en ${MESES[m - 1]}. Marque «Mostrar también…» para registrar desde la tabla, o cargue el Excel en «Registro del mes».</div>`);
  $('#otT').onchange = e => { OT.todos = e.target.checked; reArea(); };
  $('#otX').onclick = () => XL.write(`${cl === 'ingreso' ? 'INGRESOS' : 'DESCUENTOS'} ${am ? 'AMBAS NOMINAS' : AREA_T} ${MESES[m - 1].toUpperCase()} ${a}.xlsx`, [{ name: cl === 'ingreso' ? 'INGRESOS' : 'DESCUENTOS', rows: [['CEDULA', 'NOMBRES', 'NOMINA', 'EMPRESA', 'CENTRO DE COSTO', 'SUB CARGO', ...K, 'TOTAL'], ...vis.map(x => [x.ced, x.nom, areaDeCed(x.ced), x.p.empresa || '', x.p.cc || '', x.p.subcargo || '', ...K.map(n => x.v[n] || ''), x.t])], widths: [12, 36, 16, 14, 20, 26] }]);
  $('#otP').addEventListener('click', e => { const b = e.target.closest('[data-otv]'); if (!b) return; const i = b.dataset.otv.indexOf('|'), ced = b.dataset.otv.slice(0, i), n = b.dataset.otv.slice(i + 1), H0 = M.get(ced + '|' + n) || [], H = areaDeCed(ced) === 'OPERATIVA' ? agrupaPartes(H0) : H0, p = IX.pByCed.get(ced);
    if (H.length === 1 && !puedeOt('editar')) return toast('Su perfil no puede modificar lo ya registrado'); if (H.length > 1) { OT.area = 'AMBAS'; OT.tab[cl] = 'mes'; FT['novedades' + (verAdmin() ? 'AMBAS' : AREA_T) + cl] = { q: ced, c: {} }; OT.rub = n; toast('Tiene varios registros de ese rubro: elija cuál corregir'); return reArea(); }
    novedadRolAdmin({ ced, nom: p.nombre }, reArea, H[0], n); });
}
