/* =====================================================================
   Personal · Ingreso de labores (Campo / Cosecha / Empaque) · Novedades
   ===================================================================== */
/* personal operativo (campo, empaque, cosecha) para seleccionar por nombre, sin administrativos */
const esOperativo = p => p && !esPasivo(p) && p.nomina !== 'ADMINISTRATIVA' && (esPersonalCampo(p) || /^EMPAQUE/.test(norm(p.cc)) || /COSECHA/.test(norm(p.cc)) || esContratista(p.empresa));
function valNom(p, dup) { return dup && dup.has(norm(p.nombre)) ? p.nombre + ' · ' + (p.cc || '') : p.nombre; }
function dlNombres(id, L) { const c = new Map(); L.forEach(p => c.set(norm(p.nombre), (c.get(norm(p.nombre)) || 0) + 1)); const dup = new Set([...c].filter(([, n]) => n > 1).map(([k]) => k));
  return `<datalist id="${id}">${L.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(p => `<option value="${esc(valNom(p, dup))}">${esc((p.cc || '') + ' · ' + (p.subcargo || p.cargo || ''))}</option>`).join('')}</datalist>`; }
function dlOperativo() { return dlNombres('dlOper', DB.personal.filter(esOperativo)); }
function dlPersonal() {
  return `<datalist id="dlPers">${DB.personal.filter(p => p.estado !== 'I' && !p.fSalida && (verAdmin() || PERF()?.verPersAdm || p.nomina !== 'ADMINISTRATIVA')).map(p => `<option value="${esc(p.cedula + ' - ' + p.nombre)}">${esc((p.cc || '') + ' · ' + (p.subcargo || p.cargo || ''))}</option>`).join('')}</datalist>`;
}
function pickPersona(str) { const w = pickPersona0(str); if (w && w.p && w.p.nomina === 'ADMINISTRATIVA' && typeof verAdmin === 'function' && USR && !verAdmin() && !PERF()?.verPersAdm) return null; return w; }
function pickPersona0(str) {
  str = String(str || '').trim(); if (!str) return null;
  const m = str.match(/^(\d{6,13})\s*-\s*(.*)$/);
  if (m) { const p = IX.pByCed.get(m[1]); return { ced: m[1], nom: p ? p.nombre : norm(m[2]), p }; }
  const m2 = str.match(/^(\S{4,20})\s+-\s+(.+)$/); if (m2 && IX.pByCed.get(m2[1].toUpperCase())) { const p = IX.pByCed.get(m2[1].toUpperCase()); return { ced: p.cedula, nom: p.nombre, p }; }
  if (IX.pByCed.get(str.toUpperCase())) { const p = IX.pByCed.get(str.toUpperCase()); return { ced: p.cedula, nom: p.nombre, p }; }
  if (/^\d{10}$/.test(str)) { const p = IX.pByCed.get(str); return p ? { ced: p.cedula, nom: p.nombre, p } : null; }
  { const m3 = str.match(/^(.+?)\s+·\s+(.+)$/); if (m3) { const p = DB.personal.find(x => norm(x.nombre) === norm(m3[1]) && norm(x.cc) === norm(m3[2]) && !esPasivo(x)) || IX.pByNom.get(norm(m3[1])); if (p) return { ced: p.cedula, nom: p.nombre, p }; } }
  const p = IX.pByNom.get(norm(str)); return p ? { ced: p.cedula, nom: p.nombre, p } : { ced: '', nom: norm(str), p: null };
}
function tarifaDe(cod, col) { const T = esContratista(col) ? (IX.tarC.get(cod) || IX.tar.get(cod)) : (IX.tar.get(cod) || IX.tarC.get(cod)); return T || null; }
function labFromTar(t, base) { return { cod: t.cod, lab: t.labor, uni: t.unidad, cta: t.cuenta, sg: t.subgrupo || t.grupo, ...base }; }
function estDe(p, col) { return esContratista(col) ? 'CONTRATISTA' : estatusDe(p, ''); }

/* ---------------- INGRESO COSECHA ---------------- */
const CS = { fecha: '', hac: '', col: 'VIESFRUT', sel: new Set(), q: '', todos: false };
function renderCosechaManual() {
  if (!CS.fecha) CS.fecha = todayIso(); if (!CS.hac || !scopeHacs().includes(CS.hac)) CS.hac = scopeHacs()[0];
  if (!CS.hac) { $('#v-cosecha').innerHTML = '<div class="errbox">Su usuario no tiene haciendas asignadas.</div>'; return; }
  const contr = esContratista(CS.col), dow = dowIdx(CS.fecha);
  const prev = DB.labores.filter(l => l.cod === 'CO02' && hacBase(l.hac) === CS.hac && l.f < CS.fecha && l.ratio).sort((a, b) => b.f.localeCompare(a.f))[0];
  const prevCrew = DB.labores.filter(l => l.cod === 'CO02' && hacBase(l.hac) === CS.hac && l.col === CS.col && l.f < CS.fecha).sort((a, b) => b.f.localeCompare(a.f));
  const lastF = prevCrew[0]?.f, crewNames = uniq(prevCrew.filter(l => l.f === lastF).map(l => l.nom));
  const dayRecs = DB.labores.filter(l => l.f === CS.fecha && hacBase(l.hac) === CS.hac && l._a === 'COSECHA');
  const grupos = [...groupBy(dayRecs, l => l.grp || ('H|' + l.col + '|' + l.cod))].map(([k, L]) => ({ k, col: L[0].col, cod: L[0].cod, lab: L[0].lab, n: uniq(L.map(l => l.ced || l.nom)).length, rac: sum(L, l => l.cant), cajas: sum(L, l => l.cajas), tot: sum(L, l => l.tot), lote: uniq(L.map(l => l.lote)).join(' ') }));
  const tarifa = contr ? DB.config.tarifaCosechaContratista : (IX.tar.get('CO02')?.jornal || 0.275);
  const cand = DB.personal.filter(p => p.estado !== 'I' && !p.fSalida && (verAdmin() || p.nomina !== 'ADMINISTRATIVA') && (CS.todos || p.cc === CS.hac || cargoNorm(p.subcargo) === 'LOTERO POLIVALENTE') && (!CS.q || norm(p.nombre + p.cedula).includes(norm(CS.q))));
  let h = `<p class="vs">Registro manual (sin proceso de empaque) de racimos cosechados por cuadrilla. Los racimos se reparten en partes iguales entre el personal y el autorizado se calcula con ${DB.config.racimosPersonaDia} racimos por persona/día.</p>
  <div class="card"><div class="row"><label class="f">Fecha<input type="date" id="csF" value="${CS.fecha}"></label><label class="f">Hacienda<select id="csH">${opts(scopeHacs(), CS.hac)}</select></label>
   <label class="f">Cuadrilla<select id="csC">${opts(DB.cuadrillas, CS.col)}</select></label><button class="btn sm" id="csNewC">+ cuadrilla</button>
   <span class="muted small">Semana ${opInfo(CS.fecha).semana} · ${DIAS[dow]}</span></div></div>
  <div class="grid2"><div class="card"><h3>Producción del día</h3><div class="fgrid">
   <label class="f">Racimos cosechados<input type="number" id="csR" min="0"></label>
   <label class="f">Ratio (cajas/racimo)<input type="number" id="csRat" step="0.0001" value="${prev ? prev.ratio : 0.85}"></label>
   <label class="f">Cajas<input type="number" id="csCaj" step="0.01"></label>
   <label class="f">Lotes<input type="text" id="csLote" placeholder="ej. 1-2-3"></label>
   <label class="f">Tarifa por racimo<input type="number" id="csT" step="0.0001" value="${tarifa}"></label>
   <label class="f">Bono fin de semana<select id="csBono">${opts([{v: '0', l: 'No'}, {v: '1', l: `Sí (${dow === 5 ? 'CO07 sábado' : dow === 6 ? 'CO08 domingo' : 'solo sáb/dom'})`}], dow >= 5 ? '1' : '0')}</select></label></div>
   <div id="csCalc" class="note" style="margin-top:10px"></div></div>
  <div class="card"><h3>Personal de cosecha ${contr ? '(cuadrilla contratista)' : ''}</h3>
   ${contr ? `<p class="sub">Un nombre por línea. Se propone la cuadrilla del último día registrado (${lastF ? fmtDate(lastF) : '—'}).</p><textarea id="csNames" style="min-height:220px">${esc(crewNames.join('\n'))}</textarea>`
    : `<div class="row"><label class="f w2">Buscar<input type="search" id="csQ" value="${esc(CS.q)}"></label><label class="f"><span>&nbsp;</span><span><input type="checkbox" id="csTodos" ${CS.todos ? 'checked' : ''}> todas las haciendas</span></label>
       <button class="btn sm" id="csPrev">Cuadrilla del ${lastF ? fmtDate(lastF) : '—'}</button><button class="btn sm" id="csNone">Quitar todos</button></div>
       <div class="tw" style="max-height:260px;margin-top:8px"><table class="t"><tbody>${cand.map(p => { const mb = multiBadge(p.cedula, p.nombre, CS.fecha, l => l._a === 'COSECHA' && hacBase(l.hac) === CS.hac); return `<tr class="${mb ? 'multi' : ''}"><td><input type="checkbox" class="csP" value="${esc(p.cedula)}" ${CS.sel.has(p.cedula) ? 'checked' : ''}></td><td>${esc(p.nombre)}${mb}</td><td>${esc(p.subcargo || '')}</td><td>${esc(p.cc || '')}</td></tr>`; }).join('')}</tbody></table></div>`}
   <div class="row" style="margin-top:10px"><button class="btn pri" id="csSave">Registrar cosecha</button><span id="csN" class="small"></span></div></div></div>
  <div class="card"><h3>Cosecha registrada — ${esc(CS.hac)} · ${fmtDate(CS.fecha)}</h3>${tableHTML([{h: 'Cuadrilla', k: 'col'}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Personas', k: 'n', n: 1, d: 0}, {h: 'Racimos', k: 'rac', n: 1, d: 0}, {h: 'Cajas', k: 'cajas', n: 1, d: 0}, {h: 'Lotes', k: 'lote'}, {h: 'Total $', k: 'tot', n: 1}, {h: '', html: g => `<button class="btn sm dan" data-g="${esc(g.k)}">Eliminar grupo</button>`}], grupos)}</div>`;
  $('#cosBody').innerHTML = h;
  const nSel = () => contr ? $('#csNames').value.split('\n').map(s => s.trim()).filter(Boolean).length : CS.sel.size;
  const calc = () => {
    const rac = N($('#csR').value), rat = N($('#csRat').value); if (!$('#csCaj').dataset.man) $('#csCaj').value = rac && rat ? r2(rac * rat) : '';
    const n = nSel(), aut = rac / DB.config.racimosPersonaDia, s = semaforo(n, aut), t = N($('#csT').value);
    $('#csCalc').innerHTML = `Autorizado: <b>${fmt(aut, 1)}</b> personas (${fmt0(Math.ceil(aut))}) · Seleccionados: <b>${n}</b> ${pill(s)} ${fmtP(s.p)}<br>Racimos por persona: <b>${n ? fmt(rac / n, 1) : '—'}</b> · Pago por persona: <b>${n ? money(rac / n * t) : '—'}</b> · Total cuadrilla: <b>${money(rac * t)}</b>`;
    $('#csN').textContent = n + ' personas';
  };
  ['csR', 'csRat', 'csT'].forEach(id => $('#' + id).oninput = calc); $('#csCaj').oninput = () => { $('#csCaj').dataset.man = 1; calc(); };
  if (contr) $('#csNames').oninput = calc;
  else {
    $$('.csP').forEach(c => c.onchange = () => { c.checked ? CS.sel.add(c.value) : CS.sel.delete(c.value); calc(); });
    $('#csQ').oninput = e => { CS.q = e.target.value; clearTimeout(CS._t); CS._t = setTimeout(() => { renderCosecha(); const q = $('#csQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); };
    $('#csTodos').onchange = e => { CS.todos = e.target.checked; renderCosecha(); };
    $('#csPrev').onclick = () => { prevCrew.filter(l => l.f === lastF && l.ced).forEach(l => CS.sel.add(l.ced)); renderCosecha(); };
    $('#csNone').onclick = () => { CS.sel.clear(); renderCosecha(); };
  }
  calc();
  $('#csF').onchange = e => { CS.fecha = e.target.value; renderCosecha(); };
  $('#csH').onchange = e => { CS.hac = e.target.value; CS.sel.clear(); renderCosecha(); };
  $('#csC').onchange = e => { CS.col = e.target.value; CS.sel.clear(); renderCosecha(); };
  $('#csNewC').onclick = async () => { const n = await pedir('Nombre de la nueva cuadrilla (ej. CONTRATISTA PEREZ):'); if (!n) return; DB.cuadrillas.push(norm(n)); CS.col = norm(n); save(); renderCosecha(); };
  $('#csSave').onclick = async () => {
    const rac = N($('#csR').value), rat = N($('#csRat').value), cajas = N($('#csCaj').value), t = N($('#csT').value);
    let people = contr ? $('#csNames').value.split('\n').map(s => s.trim()).filter(Boolean).map(s => pickPersona(s) || { ced: '', nom: norm(s) }) : [...CS.sel].map(c => ({ ced: c, nom: IX.pByCed.get(c)?.nombre || c, p: IX.pByCed.get(c) }));
    if (!(rac > 0)) return toast('Ingrese los racimos cosechados'); if (!people.length) return toast('Seleccione el personal');
    const vm = await validarMultiArea(people.map(w => ({ ced: w.ced, nom: w.nom, frac: 1 })), CS.fecha, 'COSECHA'); if (!vm) return;
    const n = people.length, grp = 'COS-' + Date.now(), T = tarifaDe('CO02', CS.col);
    people.forEach(w => {
      marcarMulti(nuevaLabor({ f: CS.fecha, col: CS.col, ced: w.ced, nom: w.nom, cod: 'CO02', lab: 'COSECHA', cant: rac / n, ratio: rat, cajas: cajas / n, uni: 'RACIMOS', vu: t, tot: rac / n * t, cta: T?.cuenta || 'Labores de Campo', sg: 'COSECHA', hac: CS.hac, lote: $('#csLote').value, est: estDe(w.p, CS.col), tipo: estDe(w.p, CS.col), grp }), vm);
      if ($('#csBono').value === '1' && dow >= 5) { const bc = dow === 5 ? 'CO07' : 'CO08', bt = tarifaDe(bc, CS.col); nuevaLabor(labFromTar(bt, { f: CS.fecha, col: CS.col, ced: w.ced, nom: w.nom, cant: 1, vu: bt.jornal, tot: bt.jornal, hac: CS.hac, est: estDe(w.p, CS.col), tipo: estDe(w.p, CS.col), grp })); }
    });
    save(); toast(`Cosecha registrada: ${n} personas · ${fmt0(rac)} racimos`); CS.sel.clear(); renderCosecha();
  };
  $$('#v-cosecha [data-g]').forEach(b => b.onclick = async () => {
    const k = b.dataset.g; if (!await confirmar('¿Eliminar todos los registros de este grupo?')) return;
    DB.labores = DB.labores.filter(l => !(l.f === CS.fecha && hacBase(l.hac) === CS.hac && l._a === 'COSECHA' && (l.grp || ('H|' + l.col + '|' + l.cod)) === k)); save(); renderCosecha();
  });
}

/* ---------------- NOVEDADES ---------------- */
const NV = {};
function renderNovedades() {
  if ($('#v-vacaciones')) $('#v-vacaciones').innerHTML = '';
  const tabs = [['nov', 'Novedades de personal'], ['vac', 'Vacaciones']]; if (!tabs.some(x => x[0] === VC.tab)) VC.tab = 'nov';
  $('#v-novedades').innerHTML = `<h1 class="vt">Novedades de personal</h1><div class="tabs2">${tabs.map(([k, l]) => `<button data-vt="${k}" class="${VC.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="nvBody"></div>`;
  $$('#v-novedades [data-vt]').forEach(b => b.onclick = () => { VC.tab = b.dataset.vt; renderNovedades(); applyPerms('novedades'); });
  if (VC.tab === 'vac') return renderVacaciones();
  renderNovedadesLista();
}
async function comprobanteNov(cod) {
  const L = DB.labores.filter(l => l.codDoc === cod).sort((a, b) => a.f.localeCompare(b.f)); if (!L.length) return; const l = L[0], p = l.ced ? IX.pByCed.get(l.ced) : null;
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(cod)}</title><style>body{font-family:Arial,sans-serif;margin:30px;color:#111}h2{margin:0}table{border-collapse:collapse;width:100%;margin-top:14px}td{border:1px solid #999;padding:7px;font-size:13px}td.l{background:#f1f1f1;width:38%;font-weight:bold}.cod{font-size:22px;font-weight:bold;border:2px solid #111;padding:6px 12px}.f{display:flex;gap:40px;margin-top:70px}.f div{flex:1;border-top:1px solid #111;text-align:center;padding-top:6px;font-size:12px}</style></head><body>
   <div style="display:flex;justify-content:space-between;align-items:center"><div><h2>${esc(DB.config.empresa || 'VIESFRUT')}</h2><div>Registro de novedad de personal</div></div><div class="cod">${esc(cod)}</div></div>
   <table><tr><td class="l">Colaborador</td><td>${esc(l.nom)}</td></tr><tr><td class="l">Cédula</td><td>${esc(l.ced || '')}</td></tr><tr><td class="l">Centro de costo / cargo</td><td>${esc(p?.cc || l.hac || '')} · ${esc(p?.cargo || '')}</td></tr>
   <tr><td class="l">Novedad</td><td>${esc(l.cod)} · ${esc(l.lab)}</td></tr><tr><td class="l">Fechas</td><td>${fmtDate(L[0].f)}${L.length > 1 ? ' al ' + fmtDate(L[L.length - 1].f) : ''} (${L.length} día(s))</td></tr>
   ${sinSueldo() ? '' : `<tr><td class="l">Valor</td><td>${money(sum(L, x => x.tot))}</td></tr>`}<tr><td class="l">Observación</td><td>${esc(l.obs || '')}</td></tr><tr><td class="l">Registrado por</td><td>${esc(l.usr || '')}</td></tr></table>
   <div class="f"><div>Colaborador</div><div>Jefe inmediato</div><div>Recursos Humanos</div></div><script>setTimeout(()=>window.print(),400)<\/script></body></html>`;
  const w = await ventanaImpresion('Novedad ' + cod); if (!w) return; w.document.write(html); w.document.close();
}
function renderNovedadesLista() {
  if (!NV.anio) Object.assign(NV, defaultPeriodo());
  const { ini, fin } = corteRange(NV.anio, NV.corte, NV.desde, NV.hasta);
  const tipos = DB.tarCampo.filter(t => areaDe(t.cod) === 'NOVEDAD');
  const L = DB.labores.filter(l => l._a === 'NOVEDAD' && l.f >= ini && l.f <= fin && (l.ced ? verPersonaCed(l.ced) : PERF().alcance === 'TODO'));
  let h = `<p class="vs">Permisos médicos, calamidad doméstica, paternidad, feriados y faltas injustificadas. Se registran como labores administrativas y entran a la nómina.</p>${dlPersonal()}
  <div class="card"><h3>Registrar novedad</h3><div class="row"><label class="f w2">Colaborador<input type="text" id="nvW" list="dlPers"></label>
   <label class="f w2">Tipo<select id="nvT">${tipos.map(t => opt(t.cod, t.cod + ' · ' + t.labor)).join('')}</select></label>
   <label class="f">Hacienda<select id="nvH">${opts(PERF().alcance === 'TODO' ? uniq([...IX.haciendas, ...EMP_CC, ...(verAdmin() || PERF()?.verPersAdm ? ['ADMINISTRATIVO'] : [])]) : PERF().alcance === 'EMPAQUE' ? scopeCC() : scopeHacs())}</select></label>
   <label class="f">Desde<input type="date" id="nvF" value="${todayIso()}"></label><label class="f">Días<input type="number" id="nvD" value="1" min="1" style="width:70px"></label>
   <label class="f${sinSueldo() ? ' hide' : ''}">Valor por día<input type="number" id="nvV" step="0.01"></label><label class="f w2">Observación<input type="text" id="nvO"></label><button class="btn pri" id="nvAdd">Registrar</button></div></div>
  <div class="card"><div class="row" style="margin-bottom:10px">${periodoFiltrosHTML('nv', NV)}</div>
  ${tableHTML(sinVal([{h: 'Código doc.', html: l => l.codDoc ? `<a href="#" data-ncod="${esc(l.codDoc)}"><b>${esc(l.codDoc)}</b></a>` : '<span class="muted small">—</span>', f: l => l.codDoc || ''}, {h: 'Fecha', f: l => fmtDate(l.f)}, {h: 'Día', f: l => DIAS3[dowIdx(l.f)]}, {h: 'Cédula', k: 'ced'}, {h: 'Colaborador', k: 'nom'}, {h: 'Código', k: 'cod'}, {h: 'Novedad', k: 'lab'}, {h: 'Hacienda', k: 'hac'}, {h: 'Valor', k: 'tot', n: 1}, {h: 'Estatus', k: 'est'}, {h: 'Observación', k: 'obs', wrap: 1}, {h: '', html: l => `<button class="btn sm dan" data-del="${l.id}">✕</button>`}]), L, sinSueldo() ? {} : {foot: ['', '', '', '', '', '', '', '', fmt(sum(L, l => l.tot))]})}</div>`;
  const SOL = (DB.novSol || []).filter(n => (n.ced ? verPersonaCed(n.ced) : PERF().alcance === 'TODO') && (n.estado === 'PENDIENTE' || (n.f >= ini && n.f <= fin))).sort((a, b) => (a.estado === 'PENDIENTE' ? 0 : 1) - (b.estado === 'PENDIENTE' ? 0 : 1) || b.f.localeCompare(a.f)), puedeAp = can('novedades', 'editar') || can('aprob', 'aprobar');
  if (SOL.length) h = `<div class="card" style="border-left:4px solid #e0a100"><h3>Novedades reportadas por administradores <span class="pill wa">${SOL.filter(n => n.estado === 'PENDIENTE').length} pendientes de revisión</span></h3><p class="sub">Ingresadas desde el programa de campo (personal sin labor). Al aprobar se registran como novedad y entran a la nómina.</p>
  <div class="tw"><table class="t"><thead><tr><th>Código</th><th>Fecha</th><th>Colaborador</th><th>Novedad</th><th class="n">Días</th><th>Hacienda / reportó</th><th>Motivo</th><th>Estado</th><th></th></tr></thead><tbody>${SOL.map(n => `<tr><td><b>${esc(n.codDoc)}</b></td><td>${fmtDate(n.f)}</td><td class="small" style="white-space:normal;min-width:150px"><b>${esc(n.nom)}</b></td><td class="small" style="white-space:normal;min-width:140px">${esc(n.lab)}</td><td class="n">${n.dias}</td><td class="small">${esc(n.hac)}<div class="muted">${esc((n.solNom || '').split(' ').slice(0, 2).join(' '))}</div></td><td class="small" style="white-space:normal;min-width:160px">${esc(n.obs)}</td><td><span class="pill ${n.estado === 'APROBADA' ? 'ok' : n.estado === 'RECHAZADA' ? 'cr' : 'wa'}">${esc(n.estado)}</span>${n.revNom ? `<div class="small muted">${esc(n.revNom)}${n.motRech ? ' · ' + esc(n.motRech) : ''}</div>` : ''}</td><td>${n.estado === 'PENDIENTE' && puedeAp ? `<div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm pri" data-nsa="${n.id}">✓ Aprobar</button><button class="btn sm dan" data-nsr="${n.id}">✕ Rechazar</button></div>` : ''}</td></tr>`).join('')}</tbody></table></div></div>` + h;
  $('#nvBody').innerHTML = h;
  $$('[data-nsa]').forEach(b => b.onclick = async () => { const n = DB.novSol.find(x => x.id === b.dataset.nsa), t = IX.tar.get(n.cod), p = n.ced ? IX.pByCed.get(n.ced) : null; if (!t) return toast('Tipo de novedad no existe en el tarifario');
    if (!await confirmar(`¿Aprobar ${n.codDoc}: ${n.nom} · ${n.lab} · ${n.dias} día(s)?`)) return;
    for (let i = 0; i < n.dias; i++) { const f = addDays(n.f, i), v = r2(t.jornal); const ln = nuevaLabor(labFromTar(t, { f, ced: n.ced, nom: n.nom, cant: 1, vu: v, tot: v, hac: n.hac, est: estDe(p, ''), tipo: estDe(p, ''), obs: n.obs + ' (reportó ' + n.solNom + ')', col: p?.empresa || n.col || 'VIESFRUT' })); ln.codDoc = n.codDoc; }
    Object.assign(n, { estado: 'APROBADA', rev: USR?.usuario, revNom: nombreUsr(USR?.usuario) || USR?.usuario, revTs: new Date().toISOString() }); audit('Novedad aprobada', `${n.codDoc} · ${n.nom}`); save(); toast('Novedad aprobada y registrada'); renderNovedades(); });
  $$('[data-nsr]').forEach(b => b.onclick = async () => { const n = DB.novSol.find(x => x.id === b.dataset.nsr), m = await pedir(`Motivo del rechazo de ${n.codDoc} (${n.nom}):`); if (!m) return;
    Object.assign(n, { estado: 'RECHAZADA', motRech: m, rev: USR?.usuario, revNom: nombreUsr(USR?.usuario) || USR?.usuario, revTs: new Date().toISOString() }); audit('Novedad rechazada', `${n.codDoc} · ${m}`); save(); toast('Novedad rechazada'); renderNovedades(); });
  const setV = () => { const t = IX.tar.get($('#nvT').value); $('#nvV').value = t ? r2(t.jornal) : 0; };
  $('#nvT').onchange = setV; setV();
  $('#nvW').onchange = () => { const w = pickPersona($('#nvW').value); if (w?.p?.cc && [...$('#nvH').options].some(o => o.value === w.p.cc)) $('#nvH').value = w.p.cc; };
  $('#nvAdd').onclick = () => {
    const w = pickPersona($('#nvW').value), t = IX.tar.get($('#nvT').value), d = Math.max(1, N($('#nvD').value)), v = N($('#nvV').value); if (!w || !t) return toast('Indique colaborador y tipo'); if (w.p && !verPersona(w.p) && PERF().alcance !== 'EMPAQUE') return toast('El colaborador no pertenece a su alcance');
    const f0 = $('#nvF').value || todayIso(), codDoc = genCodigo('NOV', f0);
    for (let i = 0; i < d; i++) { const f = addDays($('#nvF').value, i); const ln = nuevaLabor(labFromTar(t, { f, ced: w.ced, nom: w.nom, cant: 1, vu: v, tot: v, hac: $('#nvH').value, est: estDe(w.p, ''), tipo: estDe(w.p, ''), obs: $('#nvO').value || (t.labor + ' ' + DIAS[dowIdx(f)].toUpperCase()), col: w.p?.empresa || 'VIESFRUT' })); ln.codDoc = codDoc; }
    audit('Novedad registrada', `${codDoc} · ${w.nom} · ${t.cod} · ${d} día(s)`); save(); renderNovedades(); modal(`<h3>Novedad registrada</h3><p>Anote este código en el documento físico:</p><div style="font-size:28px;font-weight:800;letter-spacing:1px;margin:10px 0">${esc(codDoc)}</div><p class="small muted">${esc(w.nom)} · ${esc(t.labor)} · ${d} día(s) desde ${fmtDate(f0)}</p><div class="row"><button class="btn pri" id="ncPr">🖨 Imprimir comprobante</button><button class="btn" onclick="closeModal()">Cerrar</button></div>`, () => { $('#ncPr').onclick = () => comprobanteNov(codDoc); });
  };
  bindPeriodo('nv', NV, renderNovedades);
  $$('[data-ncod]').forEach(a => a.onclick = e => { e.preventDefault(); comprobanteNov(a.dataset.ncod); });
  $$('#v-novedades [data-del]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar esta novedad?')) return; DB.labores = DB.labores.filter(l => l.id !== +b.dataset.del); save(); renderNovedades(); });
}
