/* =====================================================================
   REGLA DE NÓMINA SEGÚN LA MATRIZ DE CARGOS
   El sub cargo define cargo y nómina; la nómina define las condiciones
   generales (13ro y 14to). Un cargo de la matriz puede tener su propia
   condición (r.d13 / r.d14) y una persona su excepción documentada (p.decExc).
   ===================================================================== */
const COND_NOM_DEF = { OPERATIVA: { d13: 'SI', d14: 'SI' }, ADMINISTRATIVA: { d13: 'NO', d14: 'NO', e13: 'SI', e14: 'SI' } }; // e13/e14 = administrativos con contrato eventual o facturación · // NO = acumula · SI = mensualiza · '' = según cada ficha
const COND_OPC = [{ v: 'NO', l: 'Se acumula' }, { v: 'SI', l: 'Se mensualiza' }, { v: '', l: 'Según cada ficha' }];
const COND_PAGO = { OPERATIVA: 'Semanal, por labores registradas; la última semana del corte se paga a fin de mes', ADMINISTRATIVA: 'Mensual, sueldo fijo con anticipo de quincena' };
const condNomina = n => ({ ...(COND_NOM_DEF[n] || { d13: '', d14: '' }), ...(DB.config.condNomina?.[n] || {}) });
const esEvAdm = p => norm(p?.nomina) === 'ADMINISTRATIVA' && /EVENTUAL|FACTURACI/.test(norm(p?.contrato)); // administrativo eventual o por facturación: décimos pagados en el rol
const pagaDecRol = p => esAfiliado(p) || esEvAdm(p);
const condCargo = (mz, contrato) => { const g = condNomina(mz.n); if (contrato && !conContrato(contrato)) return esEvAdm({ nomina: mz.n, contrato }) ? { d13: g.e13 || '', d14: g.e14 || '' } : { d13: '', d14: '' }; return { d13: mz.d13 || g.d13, d14: mz.d14 || g.d14 }; };
const condTxt = v => v === 'NO' ? 'se acumula' : v === 'SI' ? 'se mensualiza' : 'según ficha';
const condPar = c => c.d13 === c.d14 ? `13ro y 14to: ${c.d13 === 'NO' ? 'se acumulan' : c.d13 === 'SI' ? 'se mensualizan' : 'según cada ficha'}` : `13ro: ${condTxt(c.d13)} · 14to: ${condTxt(c.d14)}`;
const condDif = (p, mz) => { const c = condCargo(mz, p.contrato); return ['d13', 'd14'].filter(k => c[k] && (p[k] || 'NO') !== c[k]); };
const mzIndice = () => mzAll().map(r => ({ r, s: norm(r.s), s1: norm(r.s).replace(/S$/, ''), c: norm(r.c) }));
/* Fila de la matriz que corresponde a la persona. n = nómina que debe tener; mz = sub cargo; por = motivo si hay que revisarla a mano */
const MZ_FIRME = ['ANOTADORA DE CINTA']; // RRHH: siempre administrativa, aunque el cargo registrado sea operativo
function mzResolver(p, ix = mzIndice()) {
  const nom = norm(p.nomina), car = norm(p.cargo), busca = t => { const k = mzKey(t), k1 = k.replace(/S$/, ''); return k ? ix.filter(x => x.s === k || x.s1 === k1) : []; };
  let L = busca(p.subcargo); if (!L.length && !norm(p.subcargo)) L = busca(p.cargo);
  const C = ix.filter(x => x.c === car), nC = uniq(C.map(x => x.r.n));
  if (!L.length) return nC.length === 1 ? { n: nC[0], mz: null, por: 'El sub cargo no está en la matriz' } : { n: '', mz: null, por: norm(p.subcargo) ? 'El sub cargo no está en la matriz' : 'Falta el sub cargo' };
  const act = L.filter(x => !x.r.bloq), noms = uniq(L.map(x => x.r.n)); let x;
  if (noms.length === 1) { x = act[0] || L[0]; if (nC.length && !nC.includes(x.r.n) && !MZ_FIRME.includes(x.s)) return { n: '', mz: null, por: `El cargo es ${nC.join(' / ')} y el sub cargo es ${x.r.n}` }; }
  else { const M = L.filter(y => y.c === car), nM = uniq(M.map(y => y.r.n)); x = nM.length === 1 ? M[0] : L.find(y => y.r.n === nom); if (!x) return { n: '', mz: null, por: 'El sub cargo existe en las dos nóminas: elija cuál corresponde' }; }
  return { n: x.r.n, mz: x.r, por: '' };
}
/* ---------- Sub cargo según las labores reportadas ----------
   Cada labor equivale a un sub cargo: 1) cargo con el que se programó, 2) Parámetros › Labores por cargo, 3) equivalencias de abajo,
   4) sub cargo más frecuente entre los compañeros que hacen esa labor. Gana el sub cargo con más días. */
const LAB_SUB = { EM17: 'ASPIRADOR', EM07: 'BOTADOR DE CARTON', EM06: 'LLENADOR DE PLATOS', EM27: 'ETIQUETADOR', EM14: 'TAPADOR DE CARTON', EM16: 'FUMIGADOR', EM16A: 'FUMIGADOR', EM03: 'PESADOR', EM08: 'PEGADOR DE CARTON', EM01: 'DESMANADOR', EM10: 'SANEADOR', EM05: 'EMBALADOR', EM04: 'DESFLORADOR', EM12: 'LAVADOR DE RACIMOS', EM02: 'SACADOR DE TALLOS', EM11: 'PASADOR DE BANDEJAS', EM09: 'SACADOR DE PROTECTORES', EM17C: 'SACADOR DE PROTECTORES', EM19: 'LIMPIEZA Y SERVICIOS', EM17A: 'LIMPIEZA Y SERVICIOS', EM17B: 'LIMPIEZA Y SERVICIOS',
  LC16A: 'TRABAJADOR DE FERTILIZACION', LC16B: 'TRABAJADOR DE FERTILIZACION', LC16C: 'TRABAJADOR DE FERTILIZACION', LC16D: 'TRABAJADOR DE FERTILIZACION', LC16E: 'TRABAJADOR DE FERTILIZACION', LC31A: 'TRABAJADOR DE FERTILIZACION', RE01: 'TRABAJADOR DE FERTILIZACION', RE12: 'TRABAJADOR DE FERTILIZACION', RE16: 'BOMBERO', RE19: 'BOMBERO', RE23: 'REGADOR', RE04: 'CONTROLADOR DE MALEZA', RE07: 'DESHOJADOR', RE08: 'DESHOJADOR', LC07C: 'DESHOJADOR', RE10: 'LOTERO', RE11: 'LOTERO', RE27: 'SELECTOR', RE17: 'DESCHANTADOR', SA05B: 'GUARDIA', SA19: 'AYUDANTE DE MAYORDOMO', SA15: 'ALBAÑIL', SA15A: 'OFICIAL DE ALBAÑIL' };
const LAB_DIAS = 90, LAB_MIN = 3, LAB_PCT = 0.6; // ventana reciente (si no alcanza, todo el historial) y umbral para darlo por claro
function subLabIndice() {
  const op = new Map(mzAll().filter(r => r.n === 'OPERATIVA' && !r.bloq).map(r => [norm(r.s), r])), por = new Map(), com = new Map(), hoy = todayIso();
  for (const l of DB.labores) { if (!l.ced || l.f > hoy || areaDe(l.cod) === 'NOVEDAD') continue; const c = String(l.cod || '').toUpperCase(); if (!por.has(l.ced)) por.set(l.ced, []); por.get(l.ced).push(l);
    const s = norm(IX.pByCed.get(l.ced)?.subcargo); if (op.has(s)) { if (!com.has(c)) com.set(c, new Map()); const m = com.get(c); if (!m.has(s)) m.set(s, new Set()); m.get(s).add(l.ced); } }
  return { op, por, com, de(l) { const c = String(l.cod || '').toUpperCase(); for (const v of [l.cargoProg, IX.codCargo.get(c), LAB_SUB[c]]) { const r = v && op.get(norm(v)); if (r) return r; } const m = com.get(c); if (!m) return null; const o = [...m].sort((a, b) => b[1].size - a[1].size), t = sum(o, x => x[1].size); return o[0][1].size >= 2 && o[0][1].size / t >= .5 ? op.get(o[0][0]) : null; } };
}
function subSegunLabores(p, X) {
  const T = X.por.get(p.cedula) || [], lim = addDays(todayIso(), -LAB_DIAS), nd = L => new Set(L.map(l => l.f)).size; let L = T.filter(l => l.f >= lim); const rec = nd(L) >= LAB_MIN; if (!rec) L = T;
  const S = new Map(), C = new Map(); for (const l of L) { const r = X.de(l); if (r) { if (!S.has(r)) S.set(r, new Set()); S.get(r).add(l.f); } const c = String(l.cod || '').toUpperCase(); if (!C.has(c)) C.set(c, { lab: l.lab || IX.tar.get(c)?.labor || c, d: new Set() }); C.get(c).d.add(l.f); }
  const O = [...S].map(([r, d]) => ({ r, d: d.size })).sort((a, b) => b.d - a.d), dias = nd(L), top = O[0], ar = cargosArea(areaCargo('OPERATIVA', p.cc, false)), area = !!top && ar.includes(top.r);
  const pct = top ? top.d / dias : 0, emp = O[1] && O[1].d === top.d;
  return { mz: top?.r || null, dias, d: top?.d || 0, pct, rec, claro: !!top && area && !emp && top.d >= LAB_MIN && pct >= LAB_PCT, ult: L.reduce((m, l) => l.f > m ? l.f : m, ''),
    nota: !T.length ? 'Sin labores registradas' : !top ? 'Sus labores no equivalen a un sub cargo' : !area ? 'El sub cargo no es del área de su centro de costo' : emp ? 'Mismos días en ' + O[0].r.s + ' y ' + O[1].r.s : top.d < LAB_MIN ? 'Pocos días registrados' : pct < LAB_PCT ? 'Labores variadas' : '',
    det: [...C].map(([c, x]) => ({ c, lab: x.lab, d: x.d.size })).sort((a, b) => b.d - a.d) };
}
const detLab = q => q.det.slice(0, 3).map(x => `${x.lab} (${x.d} d)`).join(' · ') + (q.det.length > 3 ? ` · +${q.det.length - 3}` : '');
function revisarNomina() {
  let X; const ix = mzIndice(), out = { cambios: [], dec: [], pend: [], exc: [], pas: [], sub: [], ok: 0, tot: 0 };
  for (const p of DB.personal) {
    if (esContrP(p) || !verPersona(p)) continue;
    const R = mzResolver(p, ix), txt = R.mz && (p.cargo !== R.mz.c || p.subcargo !== R.mz.s);
    if (esPasivo(p)) { if (txt && R.n === norm(p.nomina)) out.pas.push({ p, ...R }); continue; }
    out.tot++; let bien = true;
    if (R.n === 'ADMINISTRATIVA' && !verAdmin()) { out.pend.push({ p, por: 'La matriz lo ubica en la nómina administrativa: debe revisarlo un usuario con ese acceso' }); continue; }
    if (R.n && (R.n !== norm(p.nomina) || txt)) { out.cambios.push({ p, ...R }); bien = false; }
    if (!R.mz && !norm(p.subcargo) && norm(p.nomina) !== 'ADMINISTRATIVA') { X = X || subLabIndice(); out.sub.push({ p, q: subSegunLabores(p, X) }); bien = false; }
    else if (!R.mz) { out.pend.push({ p, por: R.por }); bien = false; }
    else if (!esRepLegal(p) && condDif(p, R.mz).length) { if (p.decExc) out.exc.push({ p, mz: R.mz }); else { out.dec.push({ p, mz: R.mz }); bien = false; } }
    if (bien) out.ok++;
  }
  const o = (a, b) => (norm(a.p.nomina) === a.n) - (norm(b.p.nomina) === b.n) || a.p.nombre.localeCompare(b.p.nombre); out.cambios.sort(o); return out;
}
function regularizarCargos() {
  const R = revisarNomina(), hoy = todayIso(), ini = hoy.slice(0, 8) + '01', lab = new Map(); DB.labores.forEach(l => { if (l.ced && l.f >= ini && l.f <= hoy) lab.set(l.ced, (lab.get(l.ced) || 0) + 1); });
  const nN = R.cambios.filter(x => x.n !== norm(x.p.nomina)).length, cx = p => esc((p.cargo || '—') + ' / ' + (p.subcargo || '—')), dst = x => x.mz ? x.mz.c + ' / ' + x.mz.s : (x.p.cargo || '—') + ' / ' + (x.p.subcargo || '—');
  const nm = x => x.n !== norm(x.p.nomina) ? `<b class="c-cr">${esc(x.p.nomina || '—')}</b> → <b>${esc(x.n)}</b>` : esc(x.n), dec = (p, c) => ['d13', 'd14'].filter(k => c[k] && (p[k] || 'NO') !== c[k]).map(k => `${k === 'd13' ? '13ro' : '14to'}: ${condTxt(p[k] || 'NO')} → <b>${condTxt(c[k])}</b>`).join('<br>');
  const per = p => `<b>${esc(nomP(p.nombre))}</b><div class="small muted">${esc(p.cedula)} · ${esc(p.cc || '')}</div>`, tb = (h, f) => `<div class="tw" style="max-height:260px"><table class="t"><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${f}</tbody></table></div>`;
  const M = mzAll(), selSub = (x, i) => { const L = cargosArea(areaCargo('OPERATIVA', x.p.cc, false)).filter(r => r.n === 'OPERATIVA'), T = x.q.mz && !L.includes(x.q.mz) ? [x.q.mz, ...L] : L; return `<select data-s3="${i}" aria-label="Sub cargo ${esc(x.p.nombre)}"><option value="">— elija —</option>${T.map(r => `<option value="${M.indexOf(r)}"${r === x.q.mz ? ' selected' : ''}>${esc(r.s)}</option>`).join('')}</select>`; };
  modal(`<div id="rgB"><h3>Revisión de nómina y cargos según la matriz</h3><p class="sub">Se revisó a ${R.tot} colaboradores activos (sin contratistas). Nada cambia hasta que pulse «Aplicar lo marcado».</p>
   <div class="kpis"><div class="kpi ok"><div class="l">Cumplen</div><div class="v">${R.ok}</div></div><div class="kpi ${nN ? 'cr' : 'ok'}"><div class="l">Nómina por corregir</div><div class="v">${nN}</div></div><div class="kpi ${R.cambios.length - nN ? 'wa' : 'ok'}"><div class="l">Solo nombre de cargo</div><div class="v">${R.cambios.length - nN}</div></div><div class="kpi ${R.dec.length ? 'wa' : 'ok'}"><div class="l">Décimos distintos a la regla</div><div class="v">${R.dec.length}</div></div><div class="kpi ${R.sub.length ? 'wa' : 'ok'}"><div class="l">Sin sub cargo</div><div class="v">${R.sub.length}</div></div><div class="kpi ${R.pend.length ? 'wa' : 'ok'}"><div class="l">Revisar a mano</div><div class="v">${R.pend.length}</div></div></div>
   ${R.cambios.length ? `<h4>1. Nómina y cargo</h4><p class="small muted">Al pasar de administrativa a operativa, el mes abierto se calcula por labores: quien no tenga labores registradas en el mes saldría sin sueldo. Los meses cerrados no cambian.</p>${tb(['<input type="checkbox" id="rgT1" aria-label="Marcar todos">', 'Colaborador', 'Nómina', 'Cargo / sub cargo', 'Labores del mes'], R.cambios.map((x, i) => `<tr><td><input type="checkbox" data-r1="${i}"></td><td>${per(x.p)}</td><td>${nm(x)}</td><td>${cx(x.p)}${dst(x) !== (x.p.cargo || '—') + ' / ' + (x.p.subcargo || '—') ? '<br>→ <b>' + esc(dst(x)) + '</b>' : ''}</td><td class="n${x.n === 'OPERATIVA' && x.n !== norm(x.p.nomina) && !lab.get(x.p.cedula) ? ' c-cr' : ''}">${lab.get(x.p.cedula) || 0}</td></tr>`).join(''))}` : ''}
   ${R.dec.length ? `<h4 style="margin-top:12px">2. Décimo tercero y décimo cuarto</h4><p class="small muted">Decida caso por caso. Para acumular debe existir la solicitud escrita del trabajador (se recibe del 1 al 15 de enero); para mantener una modalidad distinta indique el motivo y queda como excepción en su ficha.</p>${tb(['Colaborador', 'Nómina', 'Diferencia con la regla', 'Decisión', 'Solicitud / motivo'], R.dec.map((x, i) => `<tr><td>${per(x.p)}</td><td>${esc(x.mz.n)}<div class="small muted">${esc(x.p.contrato || '')}</div></td><td>${dec(x.p, condCargo(x.mz, x.p.contrato))}</td><td><select data-dq="${i}" aria-label="Decisión ${esc(x.p.nombre)}"><option value="">Pendiente</option><option value="R">Aplicar la regla</option><option value="E">Mantener como está (excepción)</option></select></td><td><input type="text" data-dm="${i}" placeholder="Ej.: solicitud del 05/01/2027" style="min-width:190px" aria-label="Motivo ${esc(x.p.nombre)}"></td></tr>`).join(''))}` : ''}
   ${R.sub.length ? `<h4 style="margin-top:12px">3. Sub cargo según las labores reportadas</h4><p class="small muted">Vienen marcados los ${R.sub.filter(x => x.q.claro).length} casos claros (al menos ${LAB_PCT * 100} % de los días en la misma función, últimos ${LAB_DIAS} días). En los demás elija el sub cargo y márquelo.</p>${tb(['<input type="checkbox" id="rgT3" aria-label="Marcar todos">', 'Colaborador', 'Labores reportadas', 'Días', 'Sub cargo propuesto', 'Observación'], R.sub.map((x, i) => `<tr><td><input type="checkbox" data-r3="${i}"${x.q.claro ? ' checked' : ''}${x.q.mz ? '' : ' disabled'} aria-label="Asignar ${esc(x.p.nombre)}"></td><td>${per(x.p)}</td><td class="wrap small">${esc(detLab(x.q)) || '—'}</td><td class="n">${x.q.d}/${x.q.dias}</td><td>${selSub(x, i)}</td><td class="wrap small${x.q.claro ? '' : ' c-wa'}">${esc(x.q.claro ? 'Claro' + (x.q.rec ? '' : ' (historial)') : x.q.nota)}</td></tr>`).join(''))}` : ''}
   ${R.pend.length ? `<h4 style="margin-top:12px">4. Revisar a mano</h4>${tb(['Colaborador', 'Nómina', 'Cargo / sub cargo', 'Motivo', ''], R.pend.map(x => `<tr><td>${per(x.p)}</td><td>${esc(x.p.nomina || '—')}</td><td>${cx(x.p)}</td><td class="wrap">${esc(x.por)}</td><td><button class="btn sm" data-rf="${esc(x.p.cedula)}">Abrir ficha</button></td></tr>`).join(''))}` : ''}
   ${R.exc.length ? `<p class="small muted">${R.exc.length} colaborador(es) con excepción de décimos registrada en su ficha: no se proponen cambios.</p>` : ''}
   ${R.pas.length ? `<label class="small" style="display:block;margin-top:8px"><input type="checkbox" id="rgPas"> Unificar también el nombre del cargo de ${R.pas.length} colaborador(es) pasivos (no cambia su nómina)</label>` : ''}
   <div class="row" style="margin-top:12px"><button class="btn pri" id="rgOk"></button><button class="btn" id="rgX">Exportar revisión (Excel)</button><button class="btn right" id="rgC">Cerrar</button></div></div>`, () => {
    const B = $('#rgB');
    const deci = v => $$('[data-dq]', B).filter(e => e.value === v).map(e => ({ ...R.dec[+e.dataset.dq], nota: $(`[data-dm="${e.dataset.dq}"]`, B).value.trim() })), mar = k => $$(`[data-${k}]:checked`, B).map(e => +e.getAttribute('data-' + k)), pinta = () => { const n = mar('r1').length + mar('r3').length + deci('R').length + deci('E').length + ($('#rgPas')?.checked ? R.pas.length : 0); $('#rgOk').textContent = `Aplicar lo marcado (${n})`; $('#rgOk').disabled = !n; };
    B.onchange = e => { if (e.target.id === 'rgT1') $$('[data-r1]', B).forEach(x => x.checked = e.target.checked); if (e.target.id === 'rgT3') $$('[data-r3]', B).forEach(x => { if (!x.disabled) x.checked = e.target.checked; }); if (e.target.dataset.s3 !== undefined) { const c = $(`[data-r3="${e.target.dataset.s3}"]`, B); c.disabled = !e.target.value; c.checked = !!e.target.value; } pinta(); }; pinta();
    const fin = closeModal; $('#rgC').onclick = fin;
    $$('[data-rf]', B).forEach(b => b.onclick = () => { fin(); editPersona(b.dataset.rf); });
    $('#rgX').onclick = () => XL.write('REVISION NOMINA SEGUN MATRIZ.xlsx', [
      { name: 'NOMINA Y CARGO', rows: [['CEDULA', 'NOMBRES', 'CENTRO DE COSTO', 'NOMINA ACTUAL', 'NOMINA MATRIZ', 'CARGO ACTUAL', 'SUB CARGO ACTUAL', 'CARGO MATRIZ', 'SUB CARGO MATRIZ', 'LABORES DEL MES'], ...R.cambios.map(x => [x.p.cedula, x.p.nombre, x.p.cc, x.p.nomina, x.n, x.p.cargo, x.p.subcargo, x.mz?.c || '', x.mz?.s || '', lab.get(x.p.cedula) || 0])], widths: [12, 36, 18, 16, 16, 26, 26, 26, 26, 10] },
      { name: 'DECIMOS', rows: [['CEDULA', 'NOMBRES', 'NOMINA', '13RO ACTUAL', '13RO REGLA', '14TO ACTUAL', '14TO REGLA'], ...R.dec.map(x => { const c = condCargo(x.mz, x.p.contrato); return [x.p.cedula, x.p.nombre, x.mz.n, x.p.d13 || 'NO', c.d13 || 'SEGUN FICHA', x.p.d14 || 'NO', c.d14 || 'SEGUN FICHA']; })], widths: [12, 36, 16, 12, 12, 12, 12] },
      { name: 'SUB CARGO POR LABORES', rows: [['CEDULA', 'NOMBRES', 'EMPRESA', 'CENTRO DE COSTO', 'CARGO ACTUAL', 'SUB CARGO PROPUESTO', 'CARGO MATRIZ', 'DIAS EN LA FUNCION', 'DIAS REPORTADOS', '%', 'ULTIMA LABOR', 'LABORES', 'OBSERVACION'], ...R.sub.map(({ p, q }) => [p.cedula, p.nombre, p.empresa, p.cc, p.cargo, q.mz?.s || '', q.mz?.c || '', q.d, q.dias, Math.round(q.pct * 100), fmtDate(q.ult), q.det.map(x => `${x.c} ${x.lab} (${x.d} d)`).join(' · '), q.claro ? 'CLARO' : q.nota])], widths: [12, 36, 12, 18, 26, 28, 26, 10, 10, 6, 12, 60, 34] },
      { name: 'REVISAR A MANO', rows: [['CEDULA', 'NOMBRES', 'NOMINA', 'CENTRO DE COSTO', 'CARGO', 'SUB CARGO', 'MOTIVO'], ...R.pend.map(x => [x.p.cedula, x.p.nombre, x.p.nomina, x.p.cc, x.p.cargo, x.p.subcargo, x.por])], widths: [12, 36, 14, 18, 26, 26, 50] }]);
    $('#rgOk').onclick = async () => {
      const A = mar('r1').map(i => R.cambios[i]), D = deci('R'), E = deci('E'), S = mar('r3').map(i => ({ p: R.sub[i].p, q: R.sub[i].q, mz: M[+$(`[data-s3="${i}"]`, B).value] })).filter(x => x.mz), P = $('#rgPas')?.checked ? R.pas : [];
      const sm = [...D, ...E].filter(x => !x.nota); if (sm.length) return avisar(`Indique la solicitud o el motivo de:\n\n${sm.slice(0, 12).map(x => '• ' + x.p.nombre).join('\n')}${sm.length > 12 ? '\n…' : ''}`);
      const sin = A.filter(x => x.n === 'OPERATIVA' && norm(x.p.nomina) === 'ADMINISTRATIVA' && !lab.get(x.p.cedula));
      if (sin.length && !await confirmar(`${sin.length} colaborador(es) pasan a la nómina operativa sin labores registradas este mes:\n\n${sin.slice(0, 12).map(x => '• ' + x.p.nombre).join('\n')}${sin.length > 12 ? '\n…' : ''}\n\nEl mes abierto se les calculará por labores. ¿Continuar?`)) return;
      if (!await confirmar(`Se aplicarán estos cambios:\n\n• ${A.length} ficha(s) con nómina o cargo corregido\n• ${D.length} colaborador(es) pasan a la modalidad de la regla en sus décimos\n• ${E.length} excepción(es) de décimos registradas\n• ${S.length} colaborador(es) con sub cargo asignado según sus labores${P.length ? `\n• ${P.length} pasivos con nombre de cargo unificado` : ''}\n\n¿Confirma?`)) return;
      DB.respaldoPersonal = { ts: new Date().toISOString(), motivo: 'antes de la revisión de nómina según la matriz', personal: JSON.parse(JSON.stringify(uniq([...A, ...D, ...E, ...S, ...P].map(x => x.p)))) };
      for (const x of [...A, ...P]) mzAplicar(x.p, x.n, x.mz);
      for (const x of S) { mzAplicar(x.p, x.mz.n, x.mz); audit('Sub cargo según labores', `${x.p.cedula} ${x.p.nombre} · ${x.mz.s} · ${detLab(x.q) || 'elegido a mano'}`); }
      for (const x of D) { const c = condCargo(x.mz, x.p.contrato), k = condDif(x.p, x.mz); k.forEach(f => { x.p[f] = c[f]; }); audit('Décimos según la nómina', `${x.p.cedula} ${x.p.nombre} · ${k.map(f => (f === 'd13' ? '13ro ' : '14to ') + condTxt(c[f])).join(' · ')} · ${x.nota}`); }
      for (const x of E) { x.p.decExc = { nota: x.nota, u: USR?.usuario || '', ts: new Date().toISOString() }; audit('Excepción de décimos', `${x.p.cedula} ${x.p.nombre} · ${x.nota}`); }
      audit('Revisión de nómina según la matriz', `${A.length} fichas · ${D.length} décimos · ${E.length} excepciones · ${S.length} sub cargos por labores · ${P.length} pasivos · ${R.pend.length} por revisar a mano`);
      reindex(); fin(); await saveNow(); toast(`Fichas actualizadas: ${uniq([...A, ...D, ...E, ...S, ...P].map(x => x.p)).length}`); if (CUR === 'param') renderParametros(PR._last); else renderPersonal();
    };
  });
}
function mzAplicar(p, n, mz) {
  const a = `${p.nomina || '—'} · ${p.cargo || '—'} / ${p.subcargo || '—'}`; if (n && !esPasivo(p)) p.nomina = n; if (mz) { p.cargo = mz.c; p.subcargo = mz.s; }
  audit('Nómina y cargo según la matriz', `${p.cedula} ${p.nombre}: ${a} → ${p.nomina} · ${p.cargo} / ${p.subcargo}`);
}
/* Lista de sub cargos de la ficha: operativos del centro de costo y administrativos. Cada opción lleva su fila de la matriz (data-i) */
function subcargoNomHTML(cc, contr, sub, nom) {
  const M = mzAll(), ar = areaCargo('OPERATIVA', cc, contr), k = mzKey(sub), n = norm(nom);
  const lst = b => [...cargosArea(ar, b).filter(r => r.n === 'OPERATIVA' || r.a !== 'ADMIN' && contr), ...(contr || !verAdmin() ? [] : cargosArea('ADMIN', b))];
  const L = lst(false), E = k ? lst(true).filter(r => mzIgual(r, k)) : [], en = E.find(r => r.n === n && !r.bloq) || E.find(r => r.n === n) || E.find(r => !r.bloq) || E[0];
  const op = r => `<option value="${esc(r.s)}" data-i="${M.indexOf(r)}"${r === en ? ' selected' : ''}>${r.bloq ? '🔒 ' : ''}${esc(r.s)}${r.bloq ? ' (bloqueado: lo conserva)' : ''}</option>`;
  const grp = [...groupBy(L, r => r.n + ' · ' + r.c)].sort((a, b) => b[0].split(' · ')[0].localeCompare(a[0].split(' · ')[0]) || a[0].localeCompare(b[0]));
  return '<option value="">— seleccione el sub cargo —</option>' + (sub && !en ? `<option value="${esc(sub)}" selected>⚠ ${esc(sub)} (no corresponde a este centro de costo)</option>` : '') + (en?.bloq ? op(en) : '') + grp.map(([g, R]) => `<optgroup label="${esc(g)}">${R.map(op).join('')}</optgroup>`).join('');
}
/* Parámetros › Configuración: condiciones generales por nómina */
function condNominaHTML() {
  const R = revisarNomina(), f = n => { const c = condNomina(n), s = k => `<select data-cn="${n}" data-f="${k}" aria-label="${/13/.test(k) ? 'Décimo tercero' : 'Décimo cuarto'} ${n}${k[0] === 'e' ? ' eventual' : ''}">${COND_OPC.map(o => opt(o.v, o.l, o.v === c[k])).join('')}</select>`, es = mzAll().filter(r => r.n === n && (r.d13 || r.d14)).length;
    return `<tr><td><b>${n}</b></td><td class="wrap">${COND_PAGO[n]}</td><td>${s('d13')}</td><td>${s('d14')}</td><td class="n">${fmt0(DB.personal.filter(p => !esPasivo(p) && p.nomina === n && !esEvAdm(p)).length)}</td><td class="n">${fmt0(R.dec.filter(x => x.mz.n === n && !(n === 'ADMINISTRATIVA' && esEvAdm({ nomina: n, contrato: x.p.contrato }))).length)}</td><td class="n">${es}</td></tr>` + (n !== 'ADMINISTRATIVA' ? '' : `<tr><td><b>${n}</b><div class="small">contrato eventual o facturación</div></td><td class="wrap">Mensual; décimos pagados en el rol</td><td>${s('e13')}</td><td>${s('e14')}</td><td class="n">${fmt0(DB.personal.filter(p => !esPasivo(p) && esEvAdm(p)).length)}</td><td class="n">${fmt0(R.dec.filter(x => x.mz.n === n && esEvAdm(x.p)).length)}</td><td></td></tr>`); };
  const nN = R.cambios.filter(x => x.n !== norm(x.p.nomina)).length;
  return `<h3 style="margin-top:16px">Condiciones por nómina</h3><p class="sub">El sub cargo elegido en la ficha define la nómina (Matriz de cargos) y la nómina define estas condiciones. Un cargo puede tener una condición propia en Matriz de cargos › Editar.</p>
   <div class="tw"><table class="t"><thead><tr><th>Nómina</th><th>Forma de pago</th><th>Décimo tercero</th><th>Décimo cuarto</th><th class="n">Personal activo</th><th class="n">Décimos distintos</th><th class="n">Cargos con condición propia</th></tr></thead><tbody>${f('OPERATIVA')}${f('ADMINISTRATIVA')}</tbody></table></div>
   <div class="row" style="margin-top:8px;align-items:center">${can('personal', 'editar') ? '<button class="btn pri" type="button" id="cnRev">Revisar registros actuales</button>' : ''}<span class="small muted">${nN} ficha(s) con nómina distinta a la matriz · ${R.sub.length} sin sub cargo · ${R.pend.length} por revisar a mano. Cambiar una condición no modifica las fichas: se aplica a los nuevos registros y se propone en la revisión.</span></div>`;
}
function condNominaBind(B, done) {
  $$('[data-cn]', B).forEach(s => s.onchange = () => { const C = DB.config, n = s.dataset.cn; C.condNomina = { ...(C.condNomina || {}), [n]: { ...condNomina(n), [s.dataset.f]: s.value } }; audit('Condición de nómina modificada', `${n} · ${/13/.test(s.dataset.f) ? '13ro' : '14to'}${s.dataset.f[0] === 'e' ? ' (eventual o facturación)' : ''}: ${condTxt(s.value)}`); done(); renderParametros(PR._last); });
  if ($('#cnRev', B)) $('#cnRev', B).onclick = regularizarCargos;
}
