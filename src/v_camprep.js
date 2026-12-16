/* ===== Campo · Reportes (BASE CAMPO - COSECHA: ver, descargar y cargar) y Configuración (esquemas y parámetros de campo) ===== */
const CAMP_TAB_ACC = { rep: ['ADMIN', 'ANALISTA'], cfg: ['ADMIN'] };
const campTabOk = t => !CAMP_TAB_ACC[t] || CAMP_TAB_ACC[t].includes(PERF()?.id);
const CR = { anio: 0, s: 0, dia: '', hac: '', area: '', q: '', cfg: 'fla' };
const esLabCampoBase = l => (l._a === 'CAMPO' || l._a === 'COSECHA') && !(typeof esLabEmpaque === 'function' && esLabEmpaque(l)) && !/^CONTRATISTA/i.test(l.col || '') && !/CONTRATISTA/i.test(l.src || '');
function filasBaseCampo(anio, s) {
  const R = weekRange(anio, s);
  return DB.labores.filter(l => l.f >= R.ini && l.f <= R.fin && esLabCampoBase(l)).map(l => ({ l, f: l.f, col: l.col, ced: l.ced, nom: l.nom, cod: l.cod, lab: l.lab || IX.tar.get(String(l.cod).toUpperCase())?.labor || '', cant: N(l.cant), rac: N(l.rac), ratio: N(l.ratio), cajas: N(l.cajas), uni: l.uni, vu: N(l.vu), tot: N(l.tot), tipo: l.tipo || l.est, cta: l.cta || 'Labores de Campo', sg: l.sg || '', dia: DIA_ES[new Date(l.f + 'T12:00:00').getDay()], sem: s, hac: hacBase(l.hac) || l.hac, est: l.est || l.tipo, lote: l.lote || '', area: l._a }))
    .sort((a, b) => a.f.localeCompare(b.f) || String(a.hac).localeCompare(String(b.hac)) || String(a.nom).localeCompare(String(b.nom)));
}
async function xlBaseCampo(F, anio, s, dia) {
  const lab = [['Cod.', 'Cod Contab.', 'SUB-GRUPO', 'CC', 'Nombre Labor', 'STATUS', 'Cuenta Principal', 'UNID', 'JORNAL', 'INTEGRAL', 'S. DIARIO'], ...DB.tarCampo.map(t => [t.cod, t.contab, t.grupo, t.cc, t.labor, t.status, t.cuenta, t.unidad, N(t.jornal), N(t.integral) || '', N(t.diario)])];
  const base = [['FECHA', 'COLUMNA', 'CEDULA', 'Nombre Trabajador', 'CODIGO', 'Nombre Labor', 'CANTIDAD', 'RACIMO', 'RATIO', 'CAJAS COSECHA', 'UNIDAD', 'G', 'TOTAL', 'Tipo', 'Cuenta Principal', 'Sub Grupo', 'Dia', 'Semana', 'HACIENDA', 'Estatus', 'LOTE'],
    ...F.map(r => [new Date(r.f + 'T00:00:00Z'), r.col, r.ced, r.nom, r.cod, r.lab, r.cant, r.rac || '', r.ratio || '', r.cajas || '', r.uni, r.vu, r.tot, r.tipo, r.cta, r.sg, r.dia, r.sem, r.hac, r.est, r.lote])];
  await XL.write(`BASE CAMPO - COSECHA SEM ${s}-${anio}${dia ? ' ' + DIA_ES[new Date(dia + 'T12:00:00').getDay()].toUpperCase() + ' ' + fmtDate(dia).slice(0, 5).replace('/', '-') : ''}${CR.hac ? ' ' + CR.hac : ''}.xlsx`, [{ name: 'Labores', rows: lab, widths: [8, 8, 14, 6, 40, 8, 16, 8, 10, 8, 10] }, { name: 'BASE', rows: base, widths: [11, 11, 12, 34, 8, 30, 9, 8, 8, 8, 9, 9, 9, 11, 14, 12, 9, 7, 16, 11, 8] }]);
}
async function cargarBaseCampo(file, B, rg) {
  const { names } = await XL.read(file, 0); let rows = null, sh = '';
  for (let i = 0; i < names.length; i++) { const r = (await XL.read(file, i)).rows; if (r.some(x => x && x.some(c => norm(c) === 'CODIGO') && x.some(c => norm(c) === 'FECHA'))) { rows = r; sh = names[i]; break; } }
  if (!rows) return avisar('El archivo no tiene una hoja con las columnas FECHA y CODIGO.');
  let nCat = 0; const iL = names.findIndex(n => /LABORES/i.test(n)); if (iL >= 0 && typeof mezclarCatalogoArchivo === 'function') nCat = mezclarCatalogoArchivo((await XL.read(file, iL)).rows);
  const hi = rows.findIndex(r => r && r.some(c => norm(c) === 'CODIGO') && r.some(c => norm(c) === 'FECHA')), H = rows[hi].map(c => norm(c));
  const ix = (...n) => { for (const x of n) { const i = H.indexOf(x); if (i >= 0) return i; } return -1; };
  const c = { f: ix('FECHA'), col: ix('COLUMNA', 'COLUMNA1', 'EMPRESA'), ced: ix('CEDULA'), nom: ix('NOMBRE TRABAJADOR', 'NOMBRES'), cod: ix('CODIGO'), lab: ix('NOMBRE LABOR'), cant: ix('CANTIDAD'), rac: ix('RACIMO'), ratio: ix('RATIO'), cajas: ix('CAJAS COSECHA'), uni: ix('UNIDAD', 'UNDAD'), vu: ix('G', 'VALOR UNITARIO'), tot: ix('TOTAL'), tipo: ix('TIPO'), cta: ix('CUENTA PRINCIPAL'), sg: ix('SUB GRUPO'), hac: ix('HACIENDA'), est: ix('ESTATUS'), lote: ix('LOTE') };
  const g = (r, k) => c[k] >= 0 ? r[c[k]] : '', L = [], err = [];
  rows.slice(hi + 1).forEach((r, i) => {
    if (!r || !r.length) return; const f = serialToIso(g(r, 'f')), cod = norm(g(r, 'cod')); if (!f && !cod) return;
    if (!f || !cod) { err.push(`Fila ${hi + i + 2}: falta fecha o código`); return; }
    if (rg && (f < rg.ini || f > rg.fin)) return;
    let ced = String(g(r, 'ced') ?? '').trim().replace(/\.0$/, ''); if (/^\d{9}$/.test(ced)) ced = '0' + ced; if (ced === '0') ced = '';
    const hac = norm(g(r, 'hac')); if (!hac) { err.push(`Fila ${hi + i + 2}: falta hacienda`); return; }
    const tipo = norm(g(r, 'tipo')) || norm(g(r, 'est')), p = ced ? IX.pByCed.get(ced) : null;
    L.push({ f, col: norm(g(r, 'col')) || p?.empresa || empresaDeHac(hac), ced, nom: norm(g(r, 'nom')) || p?.nombre || '', cod, lab: String(g(r, 'lab') || ''), cant: N(g(r, 'cant')), rac: N(g(r, 'rac')), ratio: N(g(r, 'ratio')), cajas: N(g(r, 'cajas')), uni: norm(g(r, 'uni')), vu: N(g(r, 'vu')), tot: N(g(r, 'tot')), tipo, cta: String(g(r, 'cta') || 'Labores de Campo'), sg: String(g(r, 'sg') || ''), hac, est: norm(g(r, 'est')) || tipo, lote: String(g(r, 'lote') ?? '').trim() });
  });
  if (!L.length) return avisar(`No hay filas válidas${rg ? ' para ' + rg.txt : ''} en la hoja ${sh}.` + (err.length ? '\n' + err.slice(0, 5).join('\n') : ''));
  const ini = L.reduce((m, x) => x.f < m ? x.f : m, L[0].f), fin = L.reduce((m, x) => x.f > m ? x.f : m, L[0].f), hacs = uniq(L.map(x => x.hac));
  const old = DB.labores.filter(l => l.f >= ini && l.f <= fin && esLabCampoBase(l) && hacs.includes(hacBase(l.hac) || l.hac));
  const sems = uniq(L.map(x => opInfo(x.f).semana)), cer = sems.filter(s => estadoSemana(+ini.slice(0, 4), s).e === 'CERRADA');
  if (cer.length && !verAdmin()) return avisar(`La(s) semana(s) ${cer.join(', ')} están cerradas: solo el administrador puede reemplazar su BASE CAMPO.`);
  const tot = sum(L, x => x.tot);
  if (!await confirmar(`Cargar «${file.name}» (hoja ${sh})${rg ? ' · solo ' + rg.txt : ''}: ${fmt0(L.length)} registros del ${fmtDate(ini)} al ${fmtDate(fin)} · total ${money(tot)} · ${hacs.length} hacienda(s).\n\nSe reemplazan ${fmt0(old.length)} registros de campo/cosecha (${money(sum(old, l => N(l.tot)))}) de esas fechas y haciendas.${cer.length ? `\n⚠ Semana(s) ${cer.join(', ')} CERRADA(S).` : ''}${err.length ? `\n${err.length} fila(s) con error se omiten.` : ''}`)) return;
  (DB.respaldoCampo = DB.respaldoCampo || []).push({ ts: new Date().toISOString(), u: USR?.usuario || '', archivo: file.name, ini, fin, hacs, filas: old.map(l => ({ ...l })) }); if (DB.respaldoCampo.length > 4) DB.respaldoCampo.shift();
  const ids = new Set(old.map(l => l.id)); DB.labores = DB.labores.filter(l => !ids.has(l.id));
  for (const x of L) nuevaLabor({ ...x, src: 'BASE CAMPO (carga) · ' + file.name, obs: 'Carga BASE CAMPO' });
  _opCache?.clear?.(); reindex(); audit('BASE CAMPO cargada', `${file.name} · ${fmtDate(ini)}–${fmtDate(fin)} · ${L.length} reg. · ${money(tot)} · reemplazó ${old.length}`);
  await saveNow(); toast(`BASE CAMPO cargada: ${fmt0(L.length)} registros` + (nCat ? ` · ${nCat} labores nuevas al catálogo` : '')); if (err.length) avisar('Filas omitidas:\n' + err.slice(0, 15).join('\n'));
  const o = opInfo(ini); CR.anio = o.anio; CR.s = o.semana; renderCampReportes(B);
}
function renderCampReportes(B) {
  if (!CR.anio) { const o = opInfo(typeof ultimaFechaDatos === 'function' ? ultimaFechaDatos() : todayIso()); CR.anio = o.anio; CR.s = o.semana; }
  const anio = CR.anio, s = CR.s, R = weekRange(anio, s), all = filasBaseCampo(anio, s).filter(r => scopeHacs().includes(r.hac) || PERF()?.alcance === 'TODO');
  const F = all.filter(r => (!CR.dia || r.f === CR.dia) && (!CR.hac || r.hac === CR.hac) && (!CR.area || r.area === CR.area) && (!CR.q || norm(r.nom + ' ' + r.ced + ' ' + r.cod + ' ' + r.lab + ' ' + r.lote).includes(norm(CR.q))));
  const st = estadoSemana(anio, s), dias = Array.from({ length: 7 }, (_, k) => addDays(R.ini, k)), hacs = uniq(all.map(r => r.hac)).sort();
  const base = all.filter(r => (!CR.area || r.area === CR.area));
  const piv = hacs.map(h => ({ h, v: dias.map(d => sum(base.filter(r => r.hac === h && r.f === d), r => r.tot)), n: uniq(base.filter(r => r.hac === h).map(r => r.ced || r.nom)).length, t: sum(base.filter(r => r.hac === h), r => r.tot) }));
  const dl = d => `${DIA_ES[new Date(d + 'T12:00:00').getDay()]} ${fmtDate(d).slice(0, 5)}`;
  B.innerHTML = `<div class="card noprint"><div class="row" style="align-items:flex-end;gap:8px"><label class="f">Año<select id="crA">${opts(uniq([...DB.calendario.map(c => c.anio), anio]).sort(), anio)}</select></label><label class="f">Semana<select id="crS">${opts(Array.from({ length: weeksOfYear(anio) }, (_, i) => ({ v: i + 1, l: `Sem ${i + 1} · ${fmtDate(weekRange(anio, i + 1).ini).slice(0, 5)}` })), s)}</select></label><button class="btn" id="crP">‹</button><button class="btn" id="crN">›</button>
    <label class="f">Día<select id="crD">${opt('', 'TODA LA SEMANA', !CR.dia)}${dias.map(d => { const n = all.filter(r => r.f === d).length; return opt(d, `${dl(d)}${n ? ' · ' + fmt0(n) + ' reg.' : ' · sin datos'}`, CR.dia === d); }).join('')}</select></label>
    <label class="f">Hacienda<select id="crH">${opts(hacs, CR.hac, 'TODAS')}</select></label><label class="f">Área<select id="crR">${opts([{ v: 'CAMPO', l: 'Campo' }, { v: 'COSECHA', l: 'Cosecha' }], CR.area, 'CAMPO Y COSECHA')}</select></label>
    <label class="f w2">Buscar<input type="search" id="crQ" value="${esc(CR.q)}" placeholder="Nombre, cédula, labor o lote"></label><span style="margin-left:auto">${st.e === 'CERRADA' ? '<span class="pill ok">🔒 CERRADA</span>' : '<span class="pill nd">● EN CURSO</span>'}</span></div>
   <div class="row" style="gap:8px;margin-top:10px"><span class="dlSplit"><button class="btn pri" id="crXl">⬇ Descargar BASE CAMPO SEM ${s}-${anio}${CR.dia ? ' · ' + dl(CR.dia) : ' · toda la semana'}</button><button class="btn pri dlCar" id="crXlM" title="Elegir toda la semana o un día">▾</button>
     <div class="dlMenu hide" id="crXlMenu"><div class="small muted" style="padding:4px 10px">Descargar…</div><button data-xd="">📅 Toda la semana <span class="muted small">· ${fmt0(all.length)} reg.</span></button>${dias.map(d => { const n = all.filter(r => r.f === d).length; return `<button data-xd="${d}" ${n ? '' : 'disabled'}>${dl(d)} <span class="muted small">· ${n ? fmt0(n) + ' reg.' : 'sin datos'}</span></button>`; }).join('')}</div></span>
    ${can('campo', 'crear') ? `<span class="dlSplit up"><button class="btn" id="crUpB">⬆ Cargar BASE CAMPO ▾</button><input type="file" id="crUp" accept=".xlsx" class="hide"><div class="dlMenu hide" id="crUpMenu"><div class="small muted" style="padding:4px 10px">Cargar del archivo…</div><button data-ud="">📅 Toda la semana ${s} <span class="muted small">· ${fmtDate(R.ini).slice(0, 5)} al ${fmtDate(R.fin).slice(0, 5)}</span></button>${dias.map(d => `<button data-ud="${d}">Solo ${dl(d)}</button>`).join('')}</div></span>` : ''}</div>
   <p class="small muted" style="margin-top:6px">Mismo formato del archivo «BASE CAMPO - COSECHA SEM xx»: hoja <b>Labores</b> (catálogo) y hoja <b>BASE</b> (FECHA, COLUMNA, cédula, labor, cantidad, racimo, ratio, unidad, G, TOTAL, tipo, día, semana, hacienda, estatus, lote). Al cargar elige toda la semana o un solo día: se reemplaza el campo y cosecha de esas fechas y de las haciendas del archivo (queda respaldo). No toca empaque ni contratistas.</p></div>
   <div class="kpis"><div class="kpi"><div class="l">Registros</div><div class="v">${fmt0(F.length)}</div><div class="d">${CR.dia ? dl(CR.dia) : fmtDate(R.ini) + ' – ' + fmtDate(R.fin)}</div></div><div class="kpi"><div class="l">Trabajadores</div><div class="v">${fmt0(uniq(F.map(r => r.ced || r.nom)).length)}</div><div class="d">${fmt0(F.filter(r => r.area === 'CAMPO').length)} reg. campo · ${fmt0(F.filter(r => r.area === 'COSECHA').length)} cosecha</div></div><div class="kpi hi"><div class="l">Total</div><div class="v">${money(sum(F, r => r.tot))}</div></div></div>
   <div class="card"><h3>Total por hacienda y día${CR.area ? ' · ' + CR.area.toLowerCase() : ''}</h3><div class="tw" style="max-height:none"><table class="t"><thead><tr><th>Hacienda</th><th class="n">Trab.</th>${dias.map(d => `<th class="n">${dl(d).slice(0, 3)} ${fmtDate(d).slice(0, 5)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${piv.map(x => `<tr data-chf="${esc(x.h)}" style="cursor:pointer" class="${CR.hac === x.h ? 'sel' : ''}"><td><b>${esc(x.h)}</b></td><td class="n">${x.n}</td>${x.v.map(v => `<td class="n">${v ? fmt(v) : ''}</td>`).join('')}<td class="n"><b>${fmt(x.t)}</b></td></tr>`).join('') || `<tr><td colspan="10" class="muted">Sin labores de campo registradas en la semana ${s}.</td></tr>`}<tr class="tt"><td><b>TOTAL</b></td><td class="n">${fmt0(uniq(base.map(r => r.ced || r.nom)).length)}</td>${dias.map((d, i) => `<td class="n"><b>${fmt(sum(piv, x => x.v[i]))}</b></td>`).join('')}<td class="n"><b>${fmt(sum(base, r => r.tot))}</b></td></tr></tbody></table></div><p class="small muted">Clic en una hacienda para filtrar el detalle.</p></div>
   <div class="card"><h3>BASE CAMPO (${fmt0(F.length)} registros${F.length > 1500 ? ' · se muestran 1.500, use filtros o descargue el Excel' : ''})</h3>${tableHTML([{ h: 'Fecha', f: r => fmtDate(r.f) }, { h: 'Hacienda', k: 'hac' }, { h: 'Lote', k: 'lote' }, { h: 'Cédula', k: 'ced' }, { h: 'Trabajador', k: 'nom' }, { h: 'Código', k: 'cod' }, { h: 'Labor', k: 'lab' }, { h: 'Cant.', k: 'cant', n: 1 }, { h: 'Unidad', k: 'uni' }, { h: 'G', k: 'vu', n: 1, d: 4 }, { h: 'Total', k: 'tot', n: 1 }, { h: 'Tipo', k: 'tipo' }, { h: 'Empresa', k: 'col' }], F.slice(0, 1500), { h: 460, foot: ['TOTAL', '', '', '', fmt0(F.length) + ' reg.', '', '', fmt(sum(F, r => r.cant)), '', '', fmt(sum(F, r => r.tot)), '', ''] })}</div>`;
  const re = () => renderCampReportes(B);
  $('#crA', B).onchange = e => { CR.anio = +e.target.value; CR.dia = ''; re(); }; $('#crS', B).onchange = e => { CR.s = +e.target.value; CR.dia = ''; re(); };
  $('#crP', B).onclick = () => { if (CR.s > 1) { CR.s--; CR.dia = ''; re(); } }; $('#crN', B).onclick = () => { if (CR.s < weeksOfYear(anio)) { CR.s++; CR.dia = ''; re(); } };
  $('#crD', B).onchange = e => { CR.dia = e.target.value; re(); }; $('#crH', B).onchange = e => { CR.hac = e.target.value; re(); }; $('#crR', B).onchange = e => { CR.area = e.target.value; re(); }; $('#crQ', B).onchange = e => { CR.q = e.target.value; re(); };
  $$('[data-chf]', B).forEach(tr => tr.onclick = () => { CR.hac = CR.hac === tr.dataset.chf ? '' : tr.dataset.chf; re(); });
  const fX = d => all.filter(r => (!d || r.f === d) && (!CR.hac || r.hac === CR.hac) && (!CR.area || r.area === CR.area));
  $('#crXl', B).onclick = () => xlBaseCampo(fX(CR.dia), anio, s, CR.dia);
  const mnu = $('#crXlMenu', B), umn = $('#crUpMenu', B);
  $('#crXlM', B).onclick = e => { e.stopPropagation(); mnu.classList.toggle('hide'); umn?.classList.add('hide'); };
  mnu.querySelectorAll('[data-xd]').forEach(b => b.onclick = () => { mnu.classList.add('hide'); xlBaseCampo(fX(b.dataset.xd), anio, s, b.dataset.xd); });
  let upRg = null;
  if ($('#crUpB', B)) { $('#crUpB', B).onclick = e => { e.stopPropagation(); umn.classList.toggle('hide'); mnu.classList.add('hide'); };
    umn.querySelectorAll('[data-ud]').forEach(b => b.onclick = () => { const d = b.dataset.ud; upRg = d ? { ini: d, fin: d, txt: dl(d) } : { ini: R.ini, fin: R.fin, txt: `semana ${s} (${fmtDate(R.ini)} al ${fmtDate(R.fin)})` }; umn.classList.add('hide'); $('#crUp', B).click(); });
    $('#crUp', B).onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { await cargarBaseCampo(f, B, upRg); } catch (x) { avisar('No se pudo cargar: ' + x.message); } }; }
  document.addEventListener('click', function cierra(e) { if (!mnu.isConnected) return document.removeEventListener('click', cierra); if (!e.target.closest('.dlSplit')) { mnu.classList.add('hide'); umn?.classList.add('hide'); } });
}
function renderCampConfig(B) {
  const tabs = [['fla', 'Esquema autorizado (FLA)'], ['prog', 'Programa de campo'], ['lc', 'Labores por cargo'], ['adm', 'Administradores por lote'], ['lot', 'Lotes y asignaciones']];
  B.innerHTML = `<div class="note">Esquemas y parámetros que usa el ingreso de campo: personal autorizado por hacienda y cargo, programa diario, labores permitidas por cargo y lotes. ${PERF()?.id === 'ADMIN' ? 'Los cambios se guardan al salir de cada casilla y quedan en auditoría.' : ''}</div>
   <div class="tabs2 sub">${tabs.map(([k, l]) => `<button data-ccf="${k}" class="${CR.cfg === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="card" id="ccfBody"></div>`;
  $$('[data-ccf]', B).forEach(b => b.onclick = () => { CR.cfg = b.dataset.ccf; renderCampConfig(B); });
  renderParametros({ el: '#ccfBody', tab: CR.cfg });
}
function renderCampoExtra(tab) {
  $('#v-campo').innerHTML = `<h1 class="vt">Ingreso de labores · Campo</h1>${tabsCampo()}<div id="cxBody"></div>`; bindTabsCampo();
  const B = $('#cxBody'); if (tab === 'rep') renderCampReportes(B); else renderCampConfig(B);
}
