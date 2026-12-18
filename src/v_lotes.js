/* ---------- Matriz de lotes y áreas de producción ----------
   Una sola matriz (DB.lotes) para: Parámetros › Lotes y áreas de producción (registro e importación),
   Campo › Lotes y áreas (consulta según el alcance del usuario) y Campo › Asignación de lotes (responsables).
   Campos por lote: sector (= ZONA de la hacienda), hacienda, lote, ha (área total), haRenov (renovación), haVirosis (virosis);
   área productiva = ha − renovación − virosis. */
const lotAsig = () => ['LOTERO', 'DESHOJADOR', 'DESTALLADOR', 'REGADOR', 'CONTROLADOR DE MALEZA', 'SELECTOR', 'DESCHANTADOR'].filter(c => c !== 'DESTALLADOR' || DB.config.destalleSeparado);
const lotProd = l => Math.max(0, r2(N(l.ha) - N(l.haRenov) - N(l.haVirosis)));
const lotOrden = (a, b) => sectorLoteDe(a).localeCompare(sectorLoteDe(b)) || String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true });
const lotDe = h => DB.lotes.filter(l => l.hacienda === h).sort(lotOrden);
const lotSinLotero = l => !String(l.LOTERO || '').trim();
function lotResumen(hacs) {
  return hacs.map(h => { const L = lotDe(h); return { h, sector: sectorDe(h), secs: uniq(L.map(l => sectorLoteDe(l))).sort(), n: L.length, ha: r2(sum(L, l => N(l.ha))), renov: r2(sum(L, l => N(l.haRenov))), vir: r2(sum(L, l => N(l.haVirosis))), prod: r2(sum(L, lotProd)), sinLot: L.filter(lotSinLotero).length, fla: N(IX.fla.get(h)?.ha) }; });
}
/* sectores de una hacienda (división por administradores); sin división = Sector A con todos sus lotes */
function lotSectoresDe(h) {
  const A = adminsHac(h), L = lotDe(h);
  if (A.length <= 1) return [{ letra: 'A', i: 0, a: A[0] || null, L }];
  const S = A.map((a, i) => ({ letra: SECTORES_LOTE[i] || String(i + 1), i, a, L: L.filter(l => sectorLoteDe(l) === (SECTORES_LOTE[i] || String(i + 1))) }));
  const sin = L.filter(l => !S.some(x => x.L.includes(l))); if (sin.length) S.push({ letra: 'SIN ASIGNAR', i: -1, a: null, L: sin });
  return S;
}
/* Cuadro general Zona › Hacienda › Sector, con distribución de zonas y sectores en cada línea */
function lotCuadroHTML(hacs, ed, conFla) {
  const R = lotResumen(hacs), tot = sum(R, r => r.ha), zonas = uniq([...R.map(r => r.sector), ...ZONAS_BASE]).sort();
  const num = L => ({ n: L.length, ha: r2(sum(L, l => N(l.ha))), renov: r2(sum(L, l => N(l.haRenov))), vir: r2(sum(L, l => N(l.haVirosis))), prod: r2(sum(L, lotProd)), sin: L.filter(lotSinLotero).length });
  const cel = (x, b) => `<td class="n">${x.n}</td><td class="n">${b ? '<b>' + fmt(x.ha) + '</b>' : fmt(x.ha)}</td><td class="n">${x.renov ? fmt(x.renov) : ''}</td><td class="n">${x.vir ? fmt(x.vir) : ''}</td><td class="n">${b ? '<b>' + fmt(x.prod) + '</b>' : fmt(x.prod)}</td><td class="n">${tot ? fmt(x.ha / tot * 100, 1) + '%' : ''}</td><td class="n ${x.sin ? 'c-wa' : ''}">${x.sin || '✔'}</td>`;
  const Z = [...groupBy(R, r => r.sector)].sort((a, b) => a[0].localeCompare(b[0]));
  let h = `<div class="tw"><table class="t lotC"><thead><tr><th>Zona</th><th>Hacienda</th><th>Sector</th><th class="n">Lotes</th><th class="n">Área total (ha)</th><th class="n">Renovación</th><th class="n">Virosis</th><th class="n">Área productiva</th><th class="n">% del total</th><th class="n">Lotes sin lotero</th>${conFla ? '<th class="n">Ha esquema FLA</th>' : ''}${ed ? '<th></th>' : ''}</tr></thead><tbody>`;
  for (const [z, RR] of Z) {
    for (const r of RR) {
      const S = lotSectoresDe(r.h), div = S.length > 1, T = num(lotDe(r.h));
      h += `<tr style="${div ? 'background:var(--bg2,#f3f6fa)' : ''}"><td>${ed ? `<select data-zh="${esc(r.h)}" title="Zona de la hacienda">${opts(zonas, z)}</select>` : esc(z)}</td><td><b>${esc(r.h)}</b></td><td>${div ? `<span class="small muted">${S.filter(x => x.i >= 0).length} sectores</span>` : 'SECTOR A'}</td>${cel(T, true)}${conFla ? `<td class="n ${Math.abs(r.fla - T.ha) > 0.01 ? 'c-wa' : ''}">${fmt(r.fla)}</td>` : ''}${ed ? `<td style="white-space:nowrap"><button class="btn sm" data-sadd="${esc(r.h)}" title="Dividir la hacienda en un sector más">＋ Sector</button></td>` : ''}</tr>`;
      if (div) for (const x of S) h += `<tr><td></td><td class="small muted">${esc(r.h)}</td><td><b>${x.i >= 0 ? 'SECTOR ' + esc(x.letra) : '<span class="c-cr">SIN SECTOR</span>'}</b>${x.a?.nombre && !/^ADMINISTRADOR \d+$/.test(x.a.nombre) ? `<div class="small muted">${esc(x.a.nombre)}</div>` : ''}${ed && x.i >= 0 ? `<div><input type="text" data-slot="${esc(r.h)}|${x.i}" value="${esc(rangoTxt((x.a.lotes || []).slice()))}" placeholder="lotes: 1-6, 9" style="width:150px" title="Lotes del sector (rangos y lotes sueltos). Al asignarlos se retiran de los otros sectores."></div>` : `<div class="small muted">${esc(rangoTxt(x.L.map(l => loteKey(l.lote))))}</div>`}</td>${cel(num(x.L))}${conFla ? '<td></td>' : ''}${ed ? `<td>${x.i >= 0 ? `<button class="btn sm dan" data-sdel="${esc(r.h)}|${x.i}" title="Quitar este sector">✕</button>` : ''}</td>` : ''}</tr>`;
    }
    const Lz = RR.flatMap(r => lotDe(r.h));
    h += `<tr class="sub"><td colspan="3"><i>Subtotal ${esc(z)}</i></td>${cel(num(Lz))}${conFla ? '<td></td>' : ''}${ed ? '<td></td>' : ''}</tr>`;
  }
  const LT = hacs.flatMap(lotDe);
  return h + `</tbody><tfoot><tr><td colspan="3">TOTAL</td>${cel(num(LT), true)}${conFla ? '<td></td>' : ''}${ed ? '<td></td>' : ''}</tr></tfoot></table></div>`;
}
function lotBindCuadro(B, rerender, done) {
  const fin = ok => { if (ok) done(); rerender(); };
  $$('[data-sadd]', B).forEach(b => b.onclick = () => { const h = b.dataset.sadd; divCambio(h, A => { if (!A.length) A.push({ ced: '', nombre: '', lotes: lotDe(h).map(l => loteKey(l.lote)) }); else if (A.length === 1 && !(A[0].lotes || []).length) A[0].lotes = lotDe(h).map(l => loteKey(l.lote)); A.push({ ced: '', nombre: '', lotes: [] }); }, 'nuevo sector ' + (SECTORES_LOTE[Math.max(1, adminsHac(h).length)] || ''), fin); });
  $$('[data-slot]', B).forEach(x => x.onchange = () => { const [h, i] = x.dataset.slot.split('|'), Ls = parseLotes(x.value), ex = new Set(lotDe(h).map(l => loteKey(l.lote))), malos = Ls.filter(k => !ex.has(k));
    if (malos.length) { toast('No existen en ' + h + ': ' + malos.join(', ')); return rerender(); }
    divCambio(h, A => { A.forEach((a, j) => { if (j !== +i) a.lotes = (a.lotes || []).filter(k => !Ls.includes(k)); }); A[+i].lotes = Ls; }, `sector ${SECTORES_LOTE[+i] || ''} → lotes ${rangoTxt(Ls)}`, fin); });
  $$('[data-sdel]', B).forEach(b => b.onclick = async () => { const [h, i] = b.dataset.sdel.split('|'); if (!await confirmar(`¿Quitar el Sector ${SECTORES_LOTE[+i] || ''} de ${h}? Sus lotes quedan sin sector hasta asignarlos a otro (si queda un solo sector, toda la hacienda es Sector A).`)) return;
    divCambio(h, A => { A.splice(+i, 1); if (A.length === 1) A[0].lotes = lotDe(h).map(l => loteKey(l.lote)); }, 'quitado sector ' + (SECTORES_LOTE[+i] || ''), fin); });
}
function lotResumenHTML(R, conFla) {
  const T = { n: sum(R, r => r.n), ha: r2(sum(R, r => r.ha)), renov: r2(sum(R, r => r.renov)), vir: r2(sum(R, r => r.vir)), prod: r2(sum(R, r => r.prod)), sinLot: sum(R, r => r.sinLot) };
  const sect = [...groupBy(R, r => r.sector)].sort((a, b) => a[0].localeCompare(b[0]));
  const fila = r => `<tr><td>${esc(r.sector)}</td><td><b>${esc(r.h)}</b>${r.secs.length > 1 ? `<div class="small muted">Sectores ${r.secs.join(', ')}</div>` : ''}</td><td class="n">${r.n}</td><td class="n">${fmt(r.ha)}</td><td class="n">${r.renov ? fmt(r.renov) : ''}</td><td class="n">${r.vir ? fmt(r.vir) : ''}</td><td class="n"><b>${fmt(r.prod)}</b></td><td class="n">${T.ha ? fmt(r.ha / T.ha * 100, 1) + '%' : ''}</td><td class="n ${r.sinLot ? 'c-wa' : ''}">${r.sinLot || '✔'}</td>${conFla ? `<td class="n ${Math.abs(r.fla - r.ha) > 0.01 ? 'c-wa' : ''}">${fmt(r.fla)}</td>` : ''}</tr>`;
  return `<div class="tw"><table class="t"><thead><tr><th>Zona</th><th>Hacienda</th><th class="n">Lotes</th><th class="n">Área total (ha)</th><th class="n">Renovación</th><th class="n">Virosis</th><th class="n">Área productiva</th><th class="n">% del total</th><th class="n">Lotes sin lotero</th>${conFla ? '<th class="n">Ha en esquema FLA</th>' : ''}</tr></thead><tbody>
   ${sect.map(([s, L]) => L.map(fila).join('') + (sect.length > 1 && L.length > 1 ? `<tr class="sub"><td colspan="2"><i>Subtotal ${esc(s)}</i></td><td class="n">${sum(L, r => r.n)}</td><td class="n">${fmt(sum(L, r => r.ha))}</td><td class="n">${fmt(sum(L, r => r.renov)) || ''}</td><td class="n">${fmt(sum(L, r => r.vir)) || ''}</td><td class="n">${fmt(sum(L, r => r.prod))}</td><td class="n">${T.ha ? fmt(sum(L, r => r.ha) / T.ha * 100, 1) + '%' : ''}</td><td class="n">${sum(L, r => r.sinLot) || ''}</td>${conFla ? '<td></td>' : ''}</tr>` : '')).join('')}
   </tbody><tfoot><tr><td colspan="2">TOTAL</td><td class="n">${T.n}</td><td class="n">${fmt(T.ha)}</td><td class="n">${fmt(T.renov)}</td><td class="n">${fmt(T.vir)}</td><td class="n">${fmt(T.prod)}</td><td class="n">${T.ha ? '100%' : ''}</td><td class="n">${T.sinLot || ''}</td>${conFla ? '<td></td>' : ''}</tr></tfoot></table></div>`;
}
/* Zonas: reparten el hectareaje total de la empresa (2 o 3 zonas) */
function lotZonasHTML(ed) {
  const R = lotResumen(IX.haciendas), tot = sum(R, r => r.ha), Z = [...groupBy(R, r => r.sector)].sort((a, b) => a[0].localeCompare(b[0])), zonas = uniq([...R.map(r => r.sector), ...ZONAS_BASE]).sort();
  return `<h3 style="margin-top:12px">Zonas de la empresa</h3><p class="sub">Las zonas reparten el hectareaje total de la empresa entre las haciendas. Un cambio de zona rige desde el corte que elija (mes o año).</p>
   <div class="row" style="gap:10px;flex-wrap:wrap;align-items:stretch">${Z.map(([z, L]) => `<div class="card" style="min-width:230px;flex:1;margin:0"><div class="row" style="justify-content:space-between"><b>${esc(z)}</b><span class="pill nd">${tot ? fmt(sum(L, r => r.ha) / tot * 100, 1) : 0}%</span></div>
    <div class="small muted">${L.length} hacienda(s) · ${sum(L, r => r.n)} lotes · <b>${fmt(sum(L, r => r.ha))} ha</b> · productiva ${fmt(sum(L, r => r.prod))} ha</div>
    <table class="t" style="margin-top:6px"><tbody>${L.map(r => `<tr><td>${esc(r.h)}</td><td class="n">${fmt(r.ha)} ha</td><td>${ed ? `<select data-zh="${esc(r.h)}" title="Cambiar de zona">${opts(zonas, r.sector)}</select>` : ''}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
   <p class="small" style="margin-top:6px">Total empresa: <b>${fmt(tot)} ha</b> en ${R.length} haciendas.</p>`;
}
function lotExportar(hacs, nombre) {
  const R = lotResumen(hacs), tot = sum(R, r => r.ha);
  XL.write(nombre, [
    { name: 'RESUMEN', rows: [['ZONA', 'HACIENDA', 'SECTOR', 'N° DE LOTES', 'ÁREA TOTAL (ha)', 'RENOVACIÓN (ha)', 'VIROSIS (ha)', 'ÁREA PRODUCTIVA (ha)', '% PARTICIPACIÓN', 'LOTES SIN LOTERO'], ...R.flatMap(r => { const S = lotSectoresDe(r.h), f = (sec, L) => [r.sector, r.h, sec, L.length, r2(sum(L, l => N(l.ha))), r2(sum(L, l => N(l.haRenov))), r2(sum(L, l => N(l.haVirosis))), r2(sum(L, lotProd)), tot ? r2(sum(L, l => N(l.ha)) / tot * 100) : 0, L.filter(lotSinLotero).length]; return S.length > 1 ? [f('TOTAL HACIENDA', lotDe(r.h)), ...S.map(x => f(x.i >= 0 ? 'SECTOR ' + x.letra : 'SIN SECTOR', x.L))] : [f('SECTOR A', lotDe(r.h))]; }), ['', 'TOTAL', '', sum(R, r => r.n), r2(tot), r2(sum(R, r => r.renov)), r2(sum(R, r => r.vir)), r2(sum(R, r => r.prod)), 100, sum(R, r => r.sinLot)]] },
    { name: 'LOTES', rows: [['ZONA', 'HACIENDA', 'SECTOR', 'LOTE', 'ÁREA TOTAL (ha)', 'RENOVACIÓN (ha)', 'VIROSIS (ha)', 'ÁREA PRODUCTIVA (ha)', ...lotAsig()], ...hacs.flatMap(h => lotDe(h).map(l => [sectorDe(h), h, 'SECTOR ' + sectorLoteDe(l), l.lote, N(l.ha), N(l.haRenov), N(l.haVirosis), lotProd(l), ...lotAsig().map(c => l[c] || '')]))] }]);
}

/* ---- Parámetros › Lotes y áreas de producción ---- */
function renderMatrizLotes(B, done) {
  const ed = can('param', 'editar'), hacs = IX.haciendas;
  if (!PR.mlH || !hacs.includes(PR.mlH)) PR.mlH = hacs[0];
  const rows = lotDe(PR.mlH);
  B.innerHTML = `<h3>Matriz de lotes y áreas de producción</h3><p class="sub">Base oficial de haciendas, lotes y hectáreas: sobre ella se calculan presupuestos, la cobertura de labores y las asignaciones de responsables por lote. Es la misma matriz que se ve en <b>Campo › Lotes y áreas</b> y en <b>Asignación de lotes</b>. Área productiva = área total − renovación − virosis.</p>
   <div class="row" style="margin-bottom:10px;gap:6px">${ed ? '<label class="btn pri">⬆ Importar matriz (Excel)<input type="file" id="mlImp" accept=".xlsx" hidden></label>' : ''}<button class="btn" id="mlXls">⬇ Exportar matriz</button><span class="small muted">Formato de importación: el de «LOTES DE FINCA CON SUS ÁREAS DE PRODUCCIÓN» (fila de haciendas y debajo LOTES · AREA; opcional RENOVACION · AREA VIROSIS · AREA ACTUAL).</span></div>
   ${lotZonasHTML(ed)}
   <h3 style="margin-top:16px">Haciendas por zona y sector</h3><p class="sub">En la fila de cada hacienda: su zona y <b>＋ Sector</b> para dividirla. En cada sector: sus lotes (rangos y lotes sueltos); las hectáreas se reparten según los lotes. Cada cambio rige desde el corte que elija.</p>${lotCuadroHTML(hacs, ed, true)}
   ${cambiosProgramados().length ? `<div class="note small" style="margin-top:10px"><b>Cambios programados</b> (rigen desde su corte; hasta entonces se mantiene la estructura actual): ${cambiosProgramados().map(h => `${h.tipo === 'ZONA' ? 'Zona de ' + esc(h.clave) : 'Lote ' + esc(h.clave.replace('|', ' ')) + ' sector'}: ${esc(h.antes)} → <b>${esc(h.despues)}</b> desde ${fmtDate(h.desde)}`).join(' · ')}</div>` : ''}
   <h3 style="margin-top:16px">Lotes por hacienda</h3>
   <div class="row" style="margin-bottom:10px"><label class="f">Hacienda<select id="mlH">${opts(hacs, PR.mlH)}</select></label>${ed ? '<button class="btn" id="mlAdd">+ Lote</button>' : ''}<span class="small muted">${rows.length} lotes · ${fmt(sum(rows, l => N(l.ha)))} ha · productiva ${fmt(sum(rows, lotProd))} ha · ${esc(sectorDe(PR.mlH))} · ${adminsHac(PR.mlH).length > 1 ? 'dividida en ' + adminsHac(PR.mlH).length + ' sectores (ver Administradores por sector)' : 'Sector A (un administrador)'}</span></div>
   ${ed ? editGrid(rows, [{ k: '_s', h: 'Sector', ro: 1, get: l => sectorLoteDe(l) }, { k: 'lote', h: 'Lote', w: 60 }, { k: 'ha', h: 'Área total (ha)', type: 'n', w: 80 }, { k: 'haRenov', h: 'Renovación (ha)', type: 'n', w: 80 }, { k: 'haVirosis', h: 'Virosis (ha)', type: 'n', w: 80 }, { k: '_p', h: 'Productiva (ha)', type: 'n', ro: 1, d: 2, get: lotProd }, { k: 'LOTERO', h: 'Lotero (asignado)', ro: 1 }], { del: 1, h: 520 })
     : lotDetalleHTML(rows)}`;
  $('#mlH').onchange = e => { PR.mlH = e.target.value; renderParametros(PR._last); };
  $('#mlXls').onclick = () => lotExportar(hacs, `MATRIZ DE LOTES Y AREAS ${todayIso()}.xlsx`);
  if (!ed) return;
  bindGrid(B, rows, (r, k) => { if (k === 'lote') { r.lote = String(r.lote).trim().toUpperCase(); if (rows.filter(x => String(x.lote) === r.lote).length > 1) toast('Atención: el lote ' + r.lote + ' está repetido en la hacienda'); } audit('Matriz de lotes modificada', `${PR.mlH} lote ${r.lote} · ${k}`); done(); renderParametros(PR._last); },
    () => { DB.lotes = DB.lotes.filter(l => l.hacienda !== PR.mlH).concat(rows); audit('Lote eliminado de la matriz', PR.mlH); done(); renderParametros(PR._last); });
  $('#mlAdd').onclick = () => { const nx = Math.max(0, ...rows.map(l => parseInt(l.lote) || 0)) + 1; DB.lotes.push({ sector: sectorDe(PR.mlH), hacienda: PR.mlH, area: '', lote: String(nx), ha: 0 }); audit('Lote agregado a la matriz', `${PR.mlH} lote ${nx}`); done(); renderParametros(PR._last); };
  lotBindCuadro(B, () => renderParametros(PR._last), done);
  $$('[data-zh]').forEach(x => x.onchange = async () => { const h = x.dataset.zh, f = DB.fla.find(y => y.hacienda === h), antes = sectorDe(h), v = x.value; if (!f || v === antes) return; const d = await pedirVigencia(`Zona de ${esc(h)}: ${esc(antes)} → <b>${esc(v)}</b>`); if (d) { regCambioEstructura('ZONA', h, antes, v, d); f.sector = v; DB.lotes.filter(l => l.hacienda === h).forEach(l => l.sector = v); done(); } renderParametros(PR._last); });
  $('#mlImp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const P = await lotLeerArchivo(f); lotPrevisualizar(P, done); } catch (x) { avisar('No se pudo leer la matriz: ' + x.message); } };
}
function lotDetalleHTML(L) {
  const A = lotAsig();
  return `<div class="tw" style="max-height:560px"><table class="t"><thead><tr><th>Sector</th><th>Lote</th><th class="n">Área total (ha)</th><th class="n">Renovación</th><th class="n">Virosis</th><th class="n">Productiva</th>${A.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
   ${L.map((l, i) => (i > 0 && sectorLoteDe(L[i - 1]) !== sectorLoteDe(l) ? '<tr class="sub"><td colspan="99" style="height:4px;padding:0"></td></tr>' : '') + `<tr><td>Sector ${esc(sectorLoteDe(l))}</td><td><b>${esc(l.lote)}</b></td><td class="n">${fmt(N(l.ha))}</td><td class="n">${N(l.haRenov) ? fmt(N(l.haRenov)) : ''}</td><td class="n">${N(l.haVirosis) ? fmt(N(l.haVirosis)) : ''}</td><td class="n"><b>${fmt(lotProd(l))}</b></td>${A.map(c => `<td class="small ${c === 'LOTERO' && lotSinLotero(l) ? 'c-wa' : ''}">${esc(l[c] || (c === 'LOTERO' ? 'sin asignar' : ''))}</td>`).join('')}</tr>`).join('')}
   </tbody><tfoot><tr><td colspan="2">TOTAL ${L.length} lotes</td><td class="n">${fmt(sum(L, l => N(l.ha)))}</td><td class="n">${fmt(sum(L, l => N(l.haRenov)))}</td><td class="n">${fmt(sum(L, l => N(l.haVirosis)))}</td><td class="n">${fmt(sum(L, lotProd))}</td><td colspan="${A.length}"></td></tr></tfoot></table></div>`;
}

/* ---- Importación del Excel de la matriz ---- */
const lotNormH = s => norm(String(s || '')).replace(/^PREV(\.|\s)\s*/, 'PREVISORA ').replace(/[.\s]+/g, ' ').trim();
function lotHaciendaDe(nombre) { const k = lotNormH(nombre).replace(/\s/g, ''); return IX.haciendas.find(h => lotNormH(h).replace(/\s/g, '') === k) || ''; }
async function lotLeerArchivo(file) {
  const { names } = await XL.read(file, 0); let rows = null;
  for (let i = 0; i < names.length && !rows; i++) { const r = (await XL.read(file, i)).rows; if (r.some(x => (x || []).filter(c => norm(c) === 'LOTES').length >= 1)) rows = r; }
  if (!rows) throw new Error('no se encontró la fila de encabezado «LOTES / AREA»');
  const hR = rows.findIndex(x => (x || []).some(c => norm(c) === 'LOTES')), H = rows[hR], nomR = rows[hR - 1] || [];
  const starts = H.map((c, i) => norm(c) === 'LOTES' ? i : -1).filter(i => i >= 0), out = [];
  starts.forEach((c0, gi) => {
    const c1 = gi + 1 < starts.length ? starts[gi + 1] : H.length; let nombre = ''; for (let c = c0; c >= 0 && !nombre; c--) nombre = String(nomR[c] || '').trim();
    const col = re => { for (let c = c0 + 1; c < c1; c++) if (re.test(norm(H[c]))) return c; return -1; };
    const cA = col(/^AREA$/), cR = col(/RENOV/), cV = col(/VIROSIS/);
    const L = [], segs = [[]];
    for (let r = hR + 1; r < rows.length; r++) {
      const x = rows[r] || [], lt = x[c0], ha = N(x[cA]);
      if (/TOTAL/.test(norm(x[0]))) break;
      if (lt === '' || lt == null) continue;
      const id = String(lt).trim().toUpperCase().replace(/\.0+$/, '');
      if (segs[segs.length - 1].some(l => l.lote === id)) segs.push([]);
      const l = { lote: id, ha: r2(ha), haRenov: cR >= 0 ? r2(N(x[cR])) : 0, haVirosis: cV >= 0 ? r2(N(x[cV])) : 0 }; segs[segs.length - 1].push(l); L.push(l);
    }
    out.push({ nombre, hacienda: lotHaciendaDe(nombre), segs: segs.filter(s => s.length) });
  });
  return out;
}
function lotPlan(g, exacto) { // compara un bloque del archivo con la matriz del sistema
  const h = g.hacienda, E = lotDe(h), cerca = (a, b) => Math.abs(N(a) - N(b)) < 0.015;
  let segs = g.segs.map(s => s.map(l => ({ ...l })));
  if (segs.length > 1) { // la hacienda agrupa varias fincas con numeración propia (p. ej. PREV. 1-2)
    const nums = (String(g.nombre).match(/(\d+)\s*-\s*(\d+)/) || []).slice(1), base = lotNormH(h).replace(/\s*\d+\s*-\s*\d+\s*$/, '');
    const score = s => s.filter(l => E.some(e => String(e.lote) === l.lote && cerca(e.ha, l.ha))).length, keep = segs.map(score).reduce((bi, v, i, a) => v > a[bi] ? i : bi, 0);
    segs.forEach((s, i) => { const tag = nums[i] || String(i + 1); s.forEach(l => { l.area = SECTORES_LOTE[i] || 'A'; if (i !== keep) l.lote = `P${tag}.${l.lote}`; }); });
  }
  const F = segs.flat(), cambios = [], nuevos = [], divididos = [], usados = new Set();
  for (const l of F) {
    const e = E.find(x => String(x.lote) === l.lote);
    if (e) { usados.add(e); const d = []; if (!cerca(e.ha, l.ha)) d.push(['ha', N(e.ha), l.ha]); if (N(e.haRenov) !== l.haRenov && (l.haRenov || e.haRenov)) d.push(['haRenov', N(e.haRenov), l.haRenov]); if (N(e.haVirosis) !== l.haVirosis && (l.haVirosis || e.haVirosis)) d.push(['haVirosis', N(e.haVirosis), l.haVirosis]);
      // lote dividido en el sistema (p. ej. 16 y 16V): la suma coincide con el archivo
      const partes = E.filter(x => x !== e && new RegExp('^' + l.lote + '[A-Z]+$').test(String(x.lote)));
      if (!exacto && partes.length && d.length === 1 && d[0][0] === 'ha' && cerca(N(e.ha) + sum(partes, x => N(x.ha)), l.ha)) { partes.forEach(x => usados.add(x)); divididos.push({ lote: l.lote, partes: [e, ...partes].map(x => x.lote) }); continue; }
      if (d.length) cambios.push({ e, l, d });
    } else nuevos.push(l);
  }
  const sobran = E.filter(e => !usados.has(e));
  return { g, h, F, E, cambios, nuevos, divididos, sobran, haArch: r2(sum(F, l => l.ha)), haSis: r2(sum(E, l => N(l.ha))) };
}
function lotPrevisualizar(P, done) {
  const sinH = P.filter(g => !g.hacienda), planes = P.filter(g => g.hacienda).map(g => lotPlan(g, true));
  const nCam = sum(planes, p => p.cambios.length + p.nuevos.length + p.sobran.length);
  modal(`<h3>Importar matriz de lotes y áreas</h3><p class="sub">Revise las diferencias con la matriz del sistema antes de aplicar. Los responsables asignados a cada lote (lotero, deshojador, etc.) se conservan.</p>
   ${sinH.length ? `<div class="warnbox">Haciendas del archivo que no existen en el sistema (no se importan): ${sinH.map(g => esc(g.nombre)).join(', ')}</div>` : ''}
   <div class="tw" style="max-height:420px"><table class="t"><thead><tr><th>Hacienda</th><th class="n">Lotes archivo / sistema</th><th class="n">Ha archivo / sistema</th><th>Diferencias</th></tr></thead><tbody>
   ${planes.map(p => `<tr><td><b>${esc(p.h)}</b>${lotNormH(p.g.nombre) !== lotNormH(p.h) ? `<div class="small muted">${esc(p.g.nombre)}</div>` : ''}</td><td class="n">${p.F.length} / ${p.E.length}</td><td class="n">${fmt(p.haArch)} / ${fmt(p.haSis)}</td><td class="small">${[
     p.nuevos.length ? `<b>${p.nuevos.length} lote(s) nuevo(s):</b> ${p.nuevos.map(l => `${esc(l.lote)} (${fmt(l.ha)} ha)`).join(', ')}` : '',
     p.cambios.length ? `<b>${p.cambios.length} con cambios:</b> ${p.cambios.map(c => `${esc(c.l.lote)} ${c.d.map(([k, a, b]) => k === 'area' ? `sector ${esc(a)}→${esc(b)}` : `${{ ha: 'ha', haRenov: 'renov.', haVirosis: 'virosis' }[k]} ${fmt(a)}→${fmt(b)}`).join(' · ')}`).join('; ')}` : '',
     p.divididos.length ? `<span class="muted">Se mantienen divididos en el sistema (la suma coincide): ${p.divididos.map(d => d.partes.join('+')).join(', ')}</span>` : '',
     p.sobran.length ? `<b class="c-wa">${p.sobran.length} lote(s) del sistema que no están en el archivo:</b> ${p.sobran.map(l => `${esc(l.lote)} (${fmt(N(l.ha))} ha)`).join(', ')}` : ''].filter(Boolean).join('<br>') || '<span class="c-ok">✔ igual</span>'}</td></tr>`).join('')}
   </tbody></table></div>
   <label class="small" style="display:block;margin-top:8px"><input type="checkbox" id="mlQuitar" checked> Quitar de la matriz los lotes que no están en el archivo</label>
   <label class="small" style="display:block"><input type="checkbox" id="mlFla" checked> Actualizar las hectáreas del esquema autorizado (FLA) con el total de cada hacienda</label>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="mlOk" ${nCam || planes.some(p => Math.abs(N(IX.fla.get(p.h)?.ha) - p.haArch) > 0.01) ? '' : 'disabled'}>Aplicar matriz</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    $('#mlOk').onclick = () => {
      const quitar = $('#mlQuitar').checked, fla = $('#mlFla').checked, n = lotAplicarPlanes(planes, quitar, fla);
      audit('Matriz de lotes importada', `${planes.length} haciendas · ${n} cambios${fla ? ' · ha FLA actualizadas' : ''}`); closeModal(); done(); toast(`Matriz aplicada: ${n} cambio(s)`); renderParametros(PR._last);
    };
  });
}

function lotAplicarPlanes(planes, quitar, fla) {
  let n = 0;
  for (const p of planes) {
    const sector = IX.fla.get(p.h)?.sector || p.E[0]?.sector || '';
    p.cambios.forEach(c => { c.d.forEach(([k, , v]) => { c.e[k] = v; }); n++; });
    p.nuevos.forEach(l => { if (DB.lotes.some(x => x.hacienda === p.h && String(x.lote) === l.lote)) return; DB.lotes.push({ sector, hacienda: p.h, area: l.area || p.E[0]?.area || 'A', lote: l.lote, ha: l.ha, haRenov: l.haRenov || 0, haVirosis: l.haVirosis || 0 }); n++; });
    if (quitar && p.sobran.length) { const s = new Set(p.sobran); DB.lotes = DB.lotes.filter(l => !s.has(l)); n += p.sobran.length; }
    if (fla) { const f = DB.fla.find(x => x.hacienda === p.h), t = r2(sum(lotDe(p.h), l => N(l.ha))); if (f && Math.abs(N(f.ha) - t) > 0.001) { f.ha = t; n++; } }
  }
  return n;
}

/* ---- Campo › Lotes y áreas (según el alcance del usuario) ---- */
function renderLotesCampo() {
  const hs = scopeHacs(), sects = uniq(hs.map(h => sectorDe(h)).filter(Boolean)).sort();
  const opc = [...(hs.length > 1 ? [{ v: 'T', l: 'Todas las haciendas de mi alcance' }] : []), ...(sects.length > 1 || (sects.length === 1 && hs.length > 1) ? sects.map(s => ({ v: 'S:' + s, l: 'Zona · ' + s })) : []), ...hs.map(h => ({ v: 'H:' + h, l: h }))];
  if (!IC.mlSel || !opc.some(o => o.v === IC.mlSel)) IC.mlSel = opc[0]?.v || '';
  const sel = IC.mlSel, H = sel === 'T' ? hs : sel.startsWith('S:') ? hs.filter(h => sectorDe(h) === sel.slice(2)) : sel ? [sel.slice(2)] : [];
  const R = lotResumen(H), L = H.flatMap(h => lotesDeUsuario(h).sort(lotOrden)), T = { ha: sum(L, l => N(l.ha)), prod: sum(L, lotProd), rv: sum(L, l => N(l.haRenov) + N(l.haVirosis)) };
  $('#v-campo').innerHTML = `<h1 class="vt">Ingreso de labores · Campo</h1>${tabsCampo()}
   <div class="card"><div class="row" style="align-items:flex-end"><label class="f">Ver<select id="mlS">${opts(opc, sel)}</select></label><button class="btn" id="mlX" ${H.length ? '' : 'disabled'}>⬇ Exportar</button><span class="small muted">Matriz oficial de lotes y áreas (Parámetros › Lotes y áreas de producción). ${hs.length < IX.haciendas.length ? 'Se muestran solo las haciendas de su alcance.' : ''}</span></div></div>
   ${!H.length ? '<div class="note">Su usuario no tiene haciendas asignadas.</div>' : `
   <div class="kpis"><div class="kpi"><div class="l">Haciendas</div><div class="v">${H.length}</div></div><div class="kpi"><div class="l">Lotes</div><div class="v">${L.length}</div></div><div class="kpi"><div class="l">Área total</div><div class="v">${fmt(T.ha)} ha</div></div><div class="kpi"><div class="l">Área productiva</div><div class="v">${fmt(T.prod)} ha</div><div class="d">${T.rv ? fmt(T.rv) + ' ha en renovación / virosis' : ''}</div></div><div class="kpi"><div class="l">Lotes sin lotero</div><div class="v ${L.filter(lotSinLotero).length ? 'c-wa' : ''}">${L.filter(lotSinLotero).length}</div></div></div>
   ${H.length > 1 ? `<div class="card"><h3>Resumen por zona, hacienda y sector</h3>${lotCuadroHTML(H, false, false)}<p class="small muted">Elija una hacienda en «Ver» para el detalle de sus lotes y responsables.</p></div>` : `<div class="card"><h3>${esc(H[0])} · ${esc(R[0].sector)}${L.length < lotDe(H[0]).length ? ' · sus sectores / lotes a cargo' : ''}</h3>${lotDetalleHTML(L)}</div>`}`}`;
  bindTabsCampo();
  $('#mlS').onchange = e => { IC.mlSel = e.target.value; renderLotesCampo(); };
  { const woF = opInfo(IC.fecha || todayIso()); $('#v-campo').insertAdjacentHTML('beforeend', frecCondHTML(woF, false, COL_LOTE.filter(c => c !== 'DESTALLADOR' || DB.config.destalleSeparado)));
    const movW = d => { IC.fecha = addDays(IC.fecha || todayIso(), d * 7); IC.key = ''; renderLotesCampo(); }; $('#v-campo #frPrev').onclick = () => movW(-1); $('#v-campo #frNext').onclick = () => movW(1); }
  if ($('#mlX')) $('#mlX').onclick = () => lotExportar(H, `LOTES Y AREAS ${sel === 'T' ? 'GENERAL' : sel.slice(2)} ${todayIso()}.xlsx`);
}

/* ---- Campo › Equipos y labores: labores asignadas por cargo (Parámetros › Labores por cargo) y por trabajador de la hacienda ---- */
function renderEquiposCampo() {
  const hs = scopeHacs(); if (!IC.eqH || !hs.includes(IC.eqH)) IC.eqH = hs[0] || '';
  const hac = IC.eqH, U = c => String(c || '').toUpperCase(), labTxt = cod => `${esc(cod)} · ${esc(IX.tar.get(U(cod))?.labor || '')}`;
  const LC = [...groupBy((DB.laboresCargo || []).filter(x => x.cargo), x => x.cargo)].sort((a, b) => a[0].localeCompare(b[0]));
  const P = DB.personal.filter(p => p.cc === hac && !esPasivo(p) && p.nomina !== 'ADMINISTRATIVA' && !esContrP(p)).map(p => { const c = p.subcargo || p.cargo || ''; const labs = laboresDeCargo(c), col = lotAsig().find(x => norm(x) === norm(cargoBaseLab(c))), lot = col ? lotesDe(hac, col, p.nombre) : []; return { p, c, labs, lot, ha: col ? sum(lot, l => haParte(l, col, p.nombre)) : 0 }; }).sort((a, b) => a.c.localeCompare(b.c) || a.p.nombre.localeCompare(b.p.nombre));
  const G = [...groupBy(P, x => x.c || '(sin cargo)')];
  $('#v-campo').innerHTML = `<h1 class="vt">Ingreso de labores · Campo</h1>${tabsCampo()}
   <div class="card"><div class="row" style="align-items:flex-end"><label class="f">Hacienda<select id="eqH">${opts(hs, hac)}</select></label><button class="btn" id="eqX" ${hac ? '' : 'disabled'}>⬇ Exportar</button><span class="small muted">${P.length} trabajadores activos · ${lotDe(hac).length} lotes · ${fmt(sum(lotDe(hac), l => N(l.ha)))} ha</span></div></div>
   <div class="card"><h3>Labores asignadas por trabajador · ${esc(hac)}</h3><p class="sub">Según su sub cargo en la matriz de cargos y la tabla de labores por cargo (Parámetros). Los lotes salen de la asignación de lotes. Úselo para ordenar los equipos de cada labor.</p>
   ${G.length ? `<div class="tw" style="max-height:600px"><table class="t"><thead><tr><th>Cargo</th><th>Trabajador</th><th>Labores que realiza</th><th>Lotes asignados</th><th class="n">Ha a cargo</th></tr></thead><tbody>
   ${G.map(([c, L]) => L.map((x, i) => `<tr>${i === 0 ? `<td rowspan="${L.length}"><b>${esc(c)}</b><div class="small muted">${L.length} trabajador(es)</div></td>` : ''}<td>${esc(x.p.nombre)}</td><td class="small">${x.labs.length ? x.labs.map(labTxt).join('<br>') : '<span class="c-wa">sin labores asignadas al cargo</span>'}</td><td class="small">${x.lot.length ? x.lot.map(l => esc(l.lote)).join(', ') : '<span class="muted">—</span>'}</td><td class="n">${x.ha ? fmt(x.ha) : ''}</td></tr>`).join('')).join('')}
   </tbody></table></div>` : '<div class="note">No hay trabajadores activos de campo con este centro de costo.</div>'}</div>
   <div class="card"><h3>Labores asignadas por cargo</h3><p class="sub">Mismo cuadro de Parámetros › Labores por cargo (solo consulta; lo modifica el administrador).</p>
   <div class="tw" style="max-height:480px"><table class="t"><thead><tr><th>Cargo</th><th>Labores</th></tr></thead><tbody>${LC.map(([c, L]) => `<tr><td><b>${esc(c)}</b></td><td class="small">${L.map(x => labTxt(x.cod)).join('<br>')}</td></tr>`).join('')}</tbody></table></div></div>`;
  bindTabsCampo();
  $('#eqH').onchange = e => { IC.eqH = e.target.value; renderEquiposCampo(); };
  $('#eqX').onclick = () => XL.write(`EQUIPOS Y LABORES ${hac} ${todayIso()}.xlsx`, [
    { name: 'POR TRABAJADOR', rows: [['HACIENDA', 'CARGO', 'CEDULA', 'TRABAJADOR', 'LABORES', 'LOTES ASIGNADOS', 'HA A CARGO'], ...P.map(x => [hac, x.c, x.p.cedula, x.p.nombre, x.labs.map(cod => `${cod} ${IX.tar.get(U(cod))?.labor || ''}`).join(' | '), x.lot.map(l => l.lote).join(', '), r2(x.ha)])] },
    { name: 'POR CARGO', rows: [['CARGO', 'CODIGO', 'LABOR'], ...LC.flatMap(([c, L]) => L.map(x => [c, x.cod, IX.tar.get(U(x.cod))?.labor || x.labor || '']))] }]);
}

/* Matriz oficial entregada por RRHH el 17/12/2026 («LOTES DE FINCA CON SUS ÁREAS DE PRODUCCIÓN», VIESFRUT S.A., 145 lotes · 860,47 ha).
   Se aplica una sola vez a la base, al ingresar un usuario con permiso de parámetros; queda en auditoría. */
const LOT_MATRIZ_1712 = [{"nombre":"PORVENIR","segs":[[{"lote":"1","ha":7.61},{"lote":"2","ha":11.46},{"lote":"3","ha":9.62},{"lote":"4","ha":13.1},{"lote":"5","ha":10.18},{"lote":"6","ha":5.32},{"lote":"7","ha":5.95},{"lote":"8","ha":6.13},{"lote":"9","ha":6.27},{"lote":"10","ha":13.11},{"lote":"11","ha":11.37},{"lote":"12","ha":10.23},{"lote":"13","ha":5.18},{"lote":"14","ha":6.14},{"lote":"15","ha":6.03},{"lote":"16","ha":2.57},{"lote":"17","ha":3.92},{"lote":"18","ha":3.54},{"lote":"19","ha":2.78},{"lote":"20","ha":1.41},{"lote":"21","ha":19.57},{"lote":"22","ha":19.6},{"lote":"23","ha":6.32}]]},{"nombre":"TRES MARIAS","segs":[[{"lote":"1","ha":5.0},{"lote":"2","ha":5.0}]]},{"nombre":"PREV. 1-2","segs":[[{"lote":"1","ha":2.05},{"lote":"2","ha":3.28},{"lote":"3","ha":6.44},{"lote":"4","ha":5.19},{"lote":"5","ha":1.8},{"lote":"6","ha":6.2}],[{"lote":"1","ha":1.19},{"lote":"2","ha":2.53},{"lote":"3","ha":8.06},{"lote":"4","ha":1.58},{"lote":"5","ha":2.33},{"lote":"6","ha":2.14},{"lote":"7","ha":2.17},{"lote":"8","ha":2.81},{"lote":"9","ha":6.1},{"lote":"10","ha":3.85},{"lote":"11","ha":3.81},{"lote":"12","ha":10.84},{"lote":"13","ha":1.39},{"lote":"14","ha":3.71},{"lote":"15","ha":2.45},{"lote":"16","ha":2.43}]]},{"nombre":"PREV. 3","segs":[[{"lote":"1","ha":12.53},{"lote":"2","ha":11.45},{"lote":"3","ha":12.0},{"lote":"4","ha":10.23},{"lote":"5","ha":19.09},{"lote":"6","ha":13.95},{"lote":"7","ha":7.59},{"lote":"8","ha":8.08},{"lote":"9","ha":9.33},{"lote":"10","ha":8.03},{"lote":"11","ha":7.86},{"lote":"12","ha":7.41},{"lote":"13","ha":10.56},{"lote":"14","ha":3.89}]]},{"nombre":"FRUTA DE PAN","segs":[[{"lote":"1","ha":5.34},{"lote":"2","ha":4.12},{"lote":"3","ha":3.33},{"lote":"4","ha":5.42},{"lote":"5","ha":4.05},{"lote":"6","ha":3.04},{"lote":"7","ha":2.67},{"lote":"8","ha":1.86},{"lote":"9","ha":3.02},{"lote":"10","ha":3.6},{"lote":"11","ha":2.88},{"lote":"12","ha":1.14},{"lote":"13","ha":3.71},{"lote":"14","ha":2.83},{"lote":"15","ha":5.91},{"lote":"16","ha":9.67},{"lote":"17","ha":5.82}]]},{"nombre":"PAULITA","segs":[[{"lote":"1","ha":5.24},{"lote":"2","ha":5.3},{"lote":"3","ha":5.0},{"lote":"4","ha":4.98},{"lote":"5","ha":6.97},{"lote":"6","ha":3.62},{"lote":"7","ha":4.85},{"lote":"8","ha":4.35},{"lote":"9","ha":1.84},{"lote":"10","ha":7.41},{"lote":"11","ha":6.74}]]},{"nombre":"MARIA AUXILIADORA","segs":[[{"lote":"1","ha":2.83},{"lote":"2","ha":1.34},{"lote":"3","ha":2.61},{"lote":"4","ha":5.6},{"lote":"5","ha":5.95},{"lote":"6","ha":4.72},{"lote":"7","ha":1.86},{"lote":"8","ha":3.16},{"lote":"9","ha":2.76},{"lote":"10","ha":3.14},{"lote":"11","ha":4.44},{"lote":"12","ha":6.32},{"lote":"13","ha":2.63},{"lote":"14","ha":2.42},{"lote":"15","ha":3.27},{"lote":"16","ha":3.94},{"lote":"17","ha":4.75},{"lote":"18","ha":4.02},{"lote":"19","ha":10.13},{"lote":"20","ha":4.68},{"lote":"21","ha":4.39},{"lote":"22","ha":4.13},{"lote":"23","ha":4.71},{"lote":"24","ha":2.8},{"lote":"25","ha":3.4}]]},{"nombre":"SAN JUAN 2","segs":[[{"lote":"1","ha":7.95},{"lote":"2","ha":7.79},{"lote":"3","ha":7.8},{"lote":"4","ha":4.23},{"lote":"5","ha":4.6},{"lote":"6","ha":7.44},{"lote":"7","ha":9.3},{"lote":"8","ha":5.69},{"lote":"9","ha":5.1},{"lote":"10","ha":6.0},{"lote":"11","ha":6.13},{"lote":"12","ha":6.43},{"lote":"13","ha":19.7},{"lote":"14","ha":13.97},{"lote":"15","ha":7.6},{"lote":"16","ha":5.0},{"lote":"17","ha":4.33},{"lote":"18","ha":5.64},{"lote":"19","ha":5.0},{"lote":"20","ha":6.3},{"lote":"21","ha":12.0}]]},{"nombre":"SAN JUAN 3","segs":[[{"lote":"1","ha":5.49},{"lote":"2","ha":6.34},{"lote":"8","ha":2.16},{"lote":"9","ha":3.59},{"lote":"10","ha":3.51},{"lote":"11","ha":4.47},{"lote":"12","ha":4.19},{"lote":"13","ha":2.93},{"lote":"14","ha":1.72},{"lote":"15","ha":1.46},{"lote":"16","ha":10.0},{"lote":"17","ha":10.14}]]}];
function lotMigrarMatriz() {
  if (!USR || !can('param', 'editar') || DB.config.matrizLotes === '2026-12-17b') return 0;
  const P = LOT_MATRIZ_1712.map(g => ({ ...g, hacienda: lotHaciendaDe(g.nombre), segs: g.segs.map(s => s.map(l => ({ haRenov: 0, haVirosis: 0, ...l }))) })).filter(g => g.hacienda);
  const n = lotAplicarPlanes(P.map(g => lotPlan(g, true)), true, true); // archivo exacto: también une los lotes divididos (16/16V…) y cuadra el FLA
  DB.config.matrizLotes = '2026-12-17b'; audit('Matriz de lotes actualizada', `Matriz oficial 17/12/2026 · ${P.length} haciendas · ${n} cambios`); return n || 1;
}
