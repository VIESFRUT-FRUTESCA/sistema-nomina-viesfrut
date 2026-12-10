/* =====================================================================
   Motor de cumplimiento de esquemas + Dashboard + Registro diario
   ===================================================================== */
function cargoNorm(s) {
  s = norm(s); if (!s) return '';
  if (s.includes('POLIVALENTE')) return 'LOTERO POLIVALENTE';
  if (s.includes('LOTERO')) return 'LOTERO';
  if (s.includes('DESHOJ') || s.includes('DESTALL')) return 'DESHOJADOR';
  if (s.includes('DESCHANT')) return 'DESCHANTADOR';
  if (s.includes('MALEZA')) return 'CONTROLADOR DE MALEZA';
  if (s.includes('BOMBER') || s.includes('BOMBA')) return 'BOMBERO';
  if (s.includes('REGADOR')) return 'REGADOR';
  if (s.includes('SELECTOR')) return 'SELECTOR';
  if (s.includes('GUARDIA')) return 'GUARDIA';
  return '';
}
function empRequerido(cajas) {
  const T = DB.empAut; if (!(cajas > 0)) return null;
  let ci = T.cajas.findIndex(c => cajas <= c); if (ci < 0) ci = T.cajas.length - 1;
  const r = { col: ci, rango: T.cajas[ci], ESPECIALISTA: 0, PROCESO: 0, PATIO: 0, porCod: {} };
  for (const f of T.filas) { const v = N(f.req[ci]); r[f.grupo] += v; r.porCod[f.cod] = v; }
  r.total = r.ESPECIALISTA + r.PROCESO + r.PATIO; return r;
}
const flaTotal = h => { const f = IX.fla.get(h); return f ? sum(CARGOS, c => f.cargos[c]) : 0; };

/* estadística diaria por hacienda (automática desde labores + registro manual) */
function statsDiarios(ini, fin) {
  const m = new Map();
  const get = (f, h) => { const k = f + '|' + h; let o = m.get(k); if (!o) { o = { f, hac: h, sector: sectorDe(h), cw: new Map(), cosF: new Set(), cosC: new Set(), rac: 0, cajas: 0, emp: { ESPECIALISTA: new Set(), PROCESO: new Set(), PATIO: new Set() }, empCajas: 0, empCod: {}, costo: { CAMPO: 0, COSECHA: 0, EMPAQUE: 0, NOVEDAD: 0 } }; m.set(k, o); } return o; };
  for (const l of DB.labores) {
    if (l.f < ini || l.f > fin) continue;
    const h = hacBase(l.hac), a = l._a, key = l.ced || l.nom, o = get(l.f, h);
    o.costo[a] += N(l.tot);
    if (a === 'CAMPO' || l.cod === 'CO05A') {
      let w = o.cw.get(key); if (!w) { w = { tot: 0, cods: {}, l }; o.cw.set(key, w); }
      w.tot += N(l.tot); w.cods[l.cod] = (w.cods[l.cod] || 0) + N(l.tot) + 0.001;
    } else if (l.cod === 'CO02') {
      (esContratista(l.col) ? o.cosC : o.cosF).add(key + '|' + l.col); const racs = norm(l.uni) === 'RACIMOS' ? N(l.cant) : (N(l.rac) || N(l.cant)); /* unidad COSECHA: los racimos vienen en la columna RACIMO */ o.rac += racs; o.cajas += N(l.cajas) || racs * N(l.ratio);
    } else if (a === 'EMPAQUE') {
      const g = IX.empCod.get(l.cod)?.grupo; if (!g) continue;
      o.emp[g].add(key); const fc = N(l.fac) > 1 ? N(l.fac) : 1; if (fc > 1) { o.empX = o.empX || { ESPECIALISTA: 0, PROCESO: 0, PATIO: 0 }; o.empX[g] += fc - 1; } /* jornal suplido: cuenta como persona del esquema */ o.empCod[l.cod] = o.empCod[l.cod] || new Set(); o.empCod[l.cod].add(key);
      if (l.grp && l.proc && N(l.cajas)) o.empCajas = Math.max(o.empCajas, N(l.cajas)); // cajas del proceso registrado en el sistema (equivalente 43 lb)
    }
  }
  const manual = new Map(); if (DB.config.usarRegistroManual) for (const r of DB.registro) if (r.fecha >= ini && r.fecha <= fin) manual.set(r.fecha + '|' + r.hacienda, r);
  for (const [k, r] of manual) if (!m.has(k)) get(r.fecha, r.hacienda);
  const out = [];
  for (const o of m.values()) {
    const cargos = Object.fromEntries(CARGOS.map(c => [c, 0])); let otros = 0;
    for (const w of o.cw.values()) {
      const p = personaDe(w.l); let c = cargoNorm(p?.subcargo);
      if (!c) { const top = Object.entries(w.cods).sort((a, b) => b[1] - a[1]).map(x => IX.codCargo.get(x[0])).find(Boolean); c = top || ''; }
      if (c) cargos[c]++; else otros++;
    }
    const empCajasEst = !o.empCajas && o.cajas > 0 && (o.emp.ESPECIALISTA.size + o.emp.PROCESO.size + o.emp.PATIO.size) > 0; if (empCajasEst) o.empCajas = o.cajas; // sin proceso registrado: se estima con las cajas cosechadas del día
    const s = { f: o.f, hac: o.hac, sector: o.sector, fuente: 'AUTO', cargos, otros, campoReal: sum(CARGOS, c => cargos[c]) + otros,
      cosFinca: o.cosF.size, cosContr: o.cosC.size, rac: o.rac, cajas: o.cajas, empEsp: o.emp.ESPECIALISTA.size + (o.empX?.ESPECIALISTA || 0), empProc: o.emp.PROCESO.size + (o.empX?.PROCESO || 0), empPatio: o.emp.PATIO.size + (o.empX?.PATIO || 0), empCajas: o.empCajas, empCajasEst,
      empCod: Object.fromEntries(Object.entries(o.empCod).map(([k, v]) => [k, v.size])), costo: o.costo };
    const man = manual.get(o.f + '|' + o.hac);
    if (man) {
      s.fuente = 'MANUAL'; s.cargos = { ...man.cargos }; s.otros = 0; s.campoReal = sum(CARGOS, c => man.cargos[c]);
      if (man.cajas) { s.cajas = man.cajas; s.rac = man.ratio ? man.cajas / man.ratio : s.rac; }
      if (man.cosFinca || man.cosContr) { s.cosFinca = man.cosFinca; s.cosContr = man.cosContr; }
      if (man.empEsp || man.empProc || man.empPatio) { s.empEsp = man.empEsp; s.empProc = man.empProc; s.empPatio = man.empPatio; s.empCajas = man.cajas || s.empCajas; }
    }
    s.campoAut = s.campoReal > 0 ? flaTotal(o.hac) : 0;
    s.cosReal = s.cosFinca + s.cosContr; s.cosAut = s.rac > 0 ? s.rac / DB.config.racimosPersonaDia : 0;
    const er = empRequerido(s.empCajas); s.empReal = s.empEsp + s.empProc + s.empPatio;
    s.empAut = er && s.empReal ? er.total : 0; s.empAutEsp = er && s.empReal ? er.ESPECIALISTA : 0; s.empAutProc = er && s.empReal ? er.PROCESO : 0; s.empAutPatio = er && s.empReal ? er.PATIO : 0; s.empRango = er?.rango || 0; s.empReq = er?.porCod || {};
    out.push(s);
  }
  return out.sort((a, b) => a.f.localeCompare(b.f) || a.hac.localeCompare(b.hac));
}
function agreg(list) {
  const a = { dCampo: 0, campoR: 0, campoA: 0, dCos: 0, cosR: 0, cosA: 0, dEmp: 0, empR: 0, empA: 0, espR: 0, espA: 0, procR: 0, procA: 0, patR: 0, patA: 0, cajas: 0, rac: 0, empCajas: 0, costo: 0, cargosR: Object.fromEntries(CARGOS.map(c => [c, 0])), cargosA: Object.fromEntries(CARGOS.map(c => [c, 0])), otros: 0 };
  for (const s of list) {
    if (s.campoReal > 0 && IX.fla.has(s.hac) && (dowIdx(s.f) !== 6 || s.fuente === 'MANUAL')) { a.dCampo++; a.campoR += s.campoReal; a.campoA += s.campoAut; a.otros += s.otros; const f = IX.fla.get(s.hac); for (const c of CARGOS) { a.cargosR[c] += s.cargos[c]; a.cargosA[c] += N(f.cargos[c]); } }
    if (s.rac > 0) { a.dCos++; a.cosR += s.cosReal; a.cosA += s.cosAut; a.rac += s.rac; a.cajas += s.cajas; }
    if (s.empReal > 0 && s.empCajas > 0) { a.dEmp++; a.empR += s.empReal; a.empA += s.empAut; a.espR += s.empEsp; a.espA += s.empAutEsp; a.procR += s.empProc; a.procA += s.empAutProc; a.patR += s.empPatio; a.patA += s.empAutPatio; a.empCajas += s.empCajas; }
    a.costo += sum(Object.values(s.costo));
  }
  return a;
}

/* ---------------- filtros de periodo reutilizables ---------------- */
function periodoFiltrosHTML(pref, st) {
  const anios = DB.calendario.map(c => c.anio);
  const list = st.corte === 'Semana' ? Array.from({length: weeksOfYear(st.anio)}, (_, i) => ({v: i + 1, l: 'Sem ' + (i + 1)}))
    : st.corte === 'Mes' ? MESES.map((m, i) => ({v: i + 1, l: m})) : Array.from({length: 13}, (_, i) => ({v: i + 1, l: 'P' + (i + 1)}));
  return `<label class="f">Año<select id="${pref}Anio">${opts(anios, st.anio)}</select></label>
  <label class="f">Corte<select id="${pref}Corte">${opts(['Semana', 'Mes', 'Periodo'], st.corte)}</select></label>
  <label class="f">Desde<select id="${pref}Desde">${opts(list, st.desde)}</select></label>
  <label class="f">Hasta<select id="${pref}Hasta">${opts(list, st.hasta)}</select></label>`;
}
function bindPeriodo(pref, st, rerender) {
  [['Anio', 'anio'], ['Corte', 'corte'], ['Desde', 'desde'], ['Hasta', 'hasta']].forEach(([id, k]) => {
    const el = $('#' + pref + id); if (!el) return;
    el.onchange = () => {
      st[k] = k === 'corte' ? el.value : +el.value;
      if (k === 'corte') { const op = opInfo(IX.refFecha || todayIso()); st.desde = st.hasta = el.value === 'Semana' ? op.semana : el.value === 'Mes' ? op.mes : op.periodo; }
      if (k === 'desde' && st.hasta < st.desde) st.hasta = st.desde;
      rerender();
    };
  });
}
function defaultPeriodo() { const op = opInfo(IX.refFecha || todayIso()); return { anio: op.anio, corte: 'Semana', desde: op.semana, hasta: op.semana }; }

/* ---------------- DASHBOARD ---------------- */
const DS = { sector: '', hac: '' };
function renderDash() {
  if (!DS.anio) Object.assign(DS, defaultPeriodo());
  const { ini, fin } = corteRange(DS.anio, DS.corte, DS.desde, DS.hasta);
  let list = statsDiarios(ini, fin);
  const SH = scopeHacs(); if (DS.hac && !SH.includes(DS.hac)) DS.hac = '';
  const hacsSector = (DS.sector ? IX.haciendas.filter(h => IX.fla.get(h).sector === DS.sector) : IX.haciendas).filter(h => SH.includes(h));
  list = list.filter(s => (PERF().alcance === 'TODO' || PERF().alcance === 'EMPAQUE' || SH.includes(s.hac)) && (!DS.sector || s.sector === DS.sector) && (!DS.hac || s.hac === DS.hac));
  const A = agreg(list);
  const sC = semaforo(A.campoR, A.campoA), sCo = semaforo(A.cosR, A.cosA), sE = semaforo(A.empR, A.empA), sT = semaforo(A.campoR + A.cosR + A.empR, A.campoA + A.cosA + A.empA);
  const labs = DB.labores.filter(l => l.f >= ini && l.f <= fin && enScopeLabor(l) && (!DS.sector || sectorDe(hacBase(l.hac)) === DS.sector) && (!DS.hac || hacBase(l.hac) === DS.hac));
  const costo = sum(labs, l => l.tot), personas = new Set(labs.filter(l => !esContratista(l.col)).map(l => l.ced || l.nom)).size;
  const vista = `${DS.corte.toUpperCase()} ${DS.desde}${DS.hasta != DS.desde ? '–' + DS.hasta : ''} · ${DS.sector || 'TODOS LOS SECTORES'} · ${DS.hac || 'TODAS LAS HACIENDAS'}`;
  const k = (l, s, d, a, r) => `<div class="kpi ${s.cls === 'nd' ? '' : s.cls}"><div class="l">${l}</div><div class="v">${fmtP(s.p)}</div><div class="d">${pill(s)} · real ${fmt(r / (d || 1), 1)} vs aut ${fmt(a / (d || 1), 1)} pers/día</div></div>`;
  let h = `<h1 class="vt">Cumplimiento de esquemas de personal</h1><p class="vs">${esc(vista)} · ${fmtDate(ini)} al ${fmtDate(fin)}</p>
  <div class="card noprint"><div class="row">${periodoFiltrosHTML('ds', DS)}
   <label class="f">Sector<select id="dsSector">${opts(IX.sectores.filter(x => SH.some(h => IX.fla.get(h).sector === x)), DS.sector, 'TODOS')}</select></label>
   <label class="f">Hacienda<select id="dsHac">${opts(hacsSector, DS.hac, 'TODAS')}</select></label>
   <button class="btn" id="dsPrint">Imprimir</button><button class="btn" id="dsXls">Exportar Excel</button></div>
   <div class="note">Semáforo: <span class="c-ok">verde ${fmtP(DB.config.semVerde[0])}–${fmtP(DB.config.semVerde[1])}</span> · <span class="c-wa">amarillo ${fmtP(DB.config.semAmarillo[0])}–${fmtP(DB.config.semAmarillo[1])}</span> · <span class="c-cr">fuera = rojo</span>. Autorizado: Campo = esquema FLA por hacienda; Cosecha = racimos ÷ ${DB.config.racimosPersonaDia}; Empaque = tabla de personal por rango de cajas.</div></div>
  <div class="kpis">${k('Campo', sC, A.dCampo, A.campoA, A.campoR)}${k('Cosecha', sCo, A.dCos, A.cosA, A.cosR)}${k('Empaque', sE, A.dEmp, A.empA, A.empR)}${k('Total', sT, 1, A.campoA + A.cosA + A.empA, A.campoR + A.cosR + A.empR).replace(/real .*pers\/día/, 'jornales ' + fmt0(A.campoR + A.cosR + A.empR) + ' / ' + fmt0(A.campoA + A.cosA + A.empA))}
   <div class="kpi"><div class="l">Costo mano de obra</div><div class="v">${money(costo)}</div><div class="d">${fmt0(labs.length)} registros · ${fmt0(personas)} personas</div></div>
   <div class="kpi"><div class="l">Cajas cosechadas</div><div class="v">${fmt0(A.cajas)}</div><div class="d">${fmt0(A.rac)} racimos · ratio ${fmt(A.rac ? A.cajas / A.rac : 0, 2)}</div></div>
   <div class="kpi"><div class="l">Costo por caja</div><div class="v">${money(A.cajas ? (sum(list, s => s.costo.COSECHA + s.costo.EMPAQUE)) / A.cajas : 0)}</div><div class="d">cosecha + empaque</div></div></div>`;
  const rowP = (n, dd, a, r) => { const s = semaforo(r, a); return [n, dd ? a / dd : 0, dd ? r / dd : 0, dd ? (r - a) / dd : 0, a, r, r - a, s, dd]; };
  const P = [rowP('CAMPO', A.dCampo, A.campoA, A.campoR), rowP('COSECHA', A.dCos, A.cosA, A.cosR), rowP('EMPAQUE (TOTAL)', A.dEmp, A.empA, A.empR), rowP('  · Empaque especialistas', A.dEmp, A.espA, A.espR), rowP('  · Empaque proceso', A.dEmp, A.procA, A.procR), rowP('  · Empaque patio', A.dEmp, A.patA, A.patR)];
  h += `<div class="card"><h3>1. Resumen de cumplimiento por proceso</h3><p class="sub">Promedios por día evaluado (hacienda-día). Campo evalúa lunes a sábado (domingo solo si hay registro manual). Cosecha y empaque solo cuentan días con racimos / cajas registradas.</p>
  ${tableHTML([{h: 'Proceso', k: 0}, {h: 'Prom. autorizado/día', k: 1, n: 1, d: 1}, {h: 'Prom. real/día', k: 2, n: 1, d: 1}, {h: 'Dif. pers./día', k: 3, n: 1, d: 1}, {h: 'Jornales aut.', k: 4, n: 1, d: 0}, {h: 'Jornales reales', k: 5, n: 1, d: 0}, {h: 'Dif. jornales', k: 6, n: 1, d: 0}, {h: '% Cumpl.', html: r => pctCell(r[7])}, {h: 'Estado', html: r => pill(r[7])}, {h: 'Días eval.', k: 8, n: 1, d: 0}], P)}</div>`;
  // por sector
  const secRows = IX.sectores.filter(s => (!DS.sector || s === DS.sector) && SH.some(h => IX.fla.get(h).sector === s)).map(sec => {
    const L = list.filter(s => s.sector === sec), a = agreg(L), hs = IX.haciendas.filter(h => IX.fla.get(h).sector === sec);
    return { sec, n: hs.length, ha: sum(hs, h => IX.fla.get(h).ha), a, sc: semaforo(a.campoR, a.campoA), sco: semaforo(a.cosR, a.cosA), se: semaforo(a.empR, a.empA), st: semaforo(a.campoR + a.cosR + a.empR, a.campoA + a.cosA + a.empA) };
  });
  const dv = (x, d) => d ? x / d : 0;
  h += `<div class="card"><h3>2. Cumplimiento por sector</h3>${tableHTML([{h: 'Sector', k: 'sec'}, {h: 'Haciendas', k: 'n', n: 1, d: 0}, {h: 'Hectáreas', k: 'ha', n: 1}, {h: 'Campo aut/día', f: r => dv(r.a.campoA, r.a.dCampo), n: 1, d: 1}, {h: 'Campo real/día', f: r => dv(r.a.campoR, r.a.dCampo), n: 1, d: 1}, {h: 'Campo %', html: r => pctCell(r.sc)}, {h: 'Cosecha aut/día', f: r => dv(r.a.cosA, r.a.dCos), n: 1, d: 1}, {h: 'Cosecha real/día', f: r => dv(r.a.cosR, r.a.dCos), n: 1, d: 1}, {h: 'Cosecha %', html: r => pctCell(r.sco)}, {h: 'Empaque aut/día', f: r => dv(r.a.empA, r.a.dEmp), n: 1, d: 1}, {h: 'Empaque real/día', f: r => dv(r.a.empR, r.a.dEmp), n: 1, d: 1}, {h: 'Empaque %', html: r => pctCell(r.se)}, {h: '% Total', html: r => pctCell(r.st)}, {h: 'Estado', html: r => pill(r.st)}], secRows)}</div>`;
  // por hacienda
  const hacRows = hacsSector.filter(x => !DS.hac || x === DS.hac).map(hh => {
    const L = list.filter(s => s.hac === hh), a = agreg(L);
    return { hac: hh, sector: IX.fla.get(hh).sector, ha: IX.fla.get(hh).ha, a, sc: semaforo(a.campoR, a.campoA), sco: semaforo(a.cosR, a.cosA), se: semaforo(a.empR, a.empA), costo: sum(L, s => sum(Object.values(s.costo))) };
  });
  h += `<div class="grid2"><div class="card"><h3>3. Cumplimiento por hacienda</h3>${tableHTML([{h: 'Hacienda', k: 'hac'}, {h: 'Sector', k: 'sector'}, {h: 'Días', f: r => r.a.dCampo, n: 1, d: 0}, {h: 'Campo real/aut', html: r => r.a.dCampo ? `${fmt(r.a.campoR / r.a.dCampo, 1)} / ${fmt(r.a.campoA / r.a.dCampo, 1)}` : '—'}, {h: 'Campo', html: r => pctCell(r.sc) + ' ' + pill(r.sc)}, {h: 'Cosecha', html: r => pctCell(r.sco)}, {h: 'Empaque', html: r => pctCell(r.se)}, {h: 'Costo $', k: 'costo', n: 1}, {h: '$/ha', f: r => r.ha ? r.costo / r.ha : 0, n: 1}], hacRows)}</div>
  <div class="card"><h3>% cumplimiento campo por hacienda</h3>${barChart(hacRows.map(r => r.hac), [{name: '% cumplimiento campo', values: hacRows.map(r => r.sc.p || 0), color: (i, v) => semColor(hacRows[i].sc.p)}], {pct: 1, ref: 1, h: 260, bw: 70})}</div></div>`;
  // por cargo
  const cr = CARGOS.map(c => ({ c, r: dv(A.cargosR[c], A.dCampo), a: dv(A.cargosA[c], A.dCampo), s: semaforo(A.cargosR[c], A.cargosA[c]) }));
  h += `<div class="grid2"><div class="card"><h3>4. Campo por cargo (promedio diario)</h3><p class="sub">Real = personas con labores ese día clasificadas por su cargo (listado de personal) o por la labor ejecutada. ${A.otros ? `Sin cargo identificado: ${fmt(dv(A.otros, A.dCampo), 1)} pers/día.` : ''}</p>
   ${tableHTML([{h: 'Cargo', k: 'c'}, {h: 'Autorizado', k: 'a', n: 1, d: 1}, {h: 'Real', k: 'r', n: 1, d: 1}, {h: 'Dif.', f: x => x.r - x.a, n: 1, d: 1}, {h: '%', html: x => pctCell(x.s)}, {h: 'Estado', html: x => pill(x.s)}, {h: '', html: x => `<div class="bar"><i style="width:${Math.min(100, (x.s.p || 0) * 100 / 1.3)}%;background:${semColor(x.s.p)}"></i></div>`}], cr)}</div>`;
  const dias = uniq(list.map(s => s.f)).sort();
  const porDia = dias.map(d => agreg(list.filter(s => s.f === d)));
  h += `<div class="card"><h3>Campo: real vs autorizado por día</h3>${barChart(dias.map(d => DIAS3[dowIdx(d)] + ' ' + d.slice(8)), [{name: 'Autorizado', values: porDia.map(a => a.campoA), color: 'var(--ref)'}, {name: 'Real', values: porDia.map(a => a.campoR), color: (i) => semColor(porDia[i].campoA ? porDia[i].campoR / porDia[i].campoA : null)}], {h: 260, bw: 54, dec: 0})}</div></div>`;
  // empaque detalle por labor
  const empD = DB.empAut.filas.map(f => { let req = 0, uso = 0; for (const s of list) if (s.empReal > 0 && s.empCajas > 0) { req += N(s.empReq[f.cod]); uso += N(s.empCod[f.cod]); } return { cod: f.cod, labor: f.labor, grupo: f.grupo, req, uso, s: semaforo(uso, req) }; }).filter(x => x.req || x.uso);
  const cosD = list.filter(s => s.rac > 0 || s.empReal > 0);
  h += `<div class="grid2"><div class="card"><h3>5. Empaque: requerido vs utilizado por labor</h3><p class="sub">Suma de jornales del periodo. Requerido según cajas procesadas del día (tabla EMPAQUE AUTORIZADO).</p>${tableHTML([{h: 'Código', k: 'cod'}, {h: 'Labor', k: 'labor'}, {h: 'Grupo', k: 'grupo'}, {h: 'Requerido', k: 'req', n: 1, d: 1}, {h: 'Utilizado', k: 'uso', n: 1, d: 0}, {h: 'Dif.', f: x => x.uso - x.req, n: 1, d: 1}, {h: '%', html: x => pctCell(x.s)}], empD, {h: 420})}</div>
  <div class="card"><h3>6. Cosecha y empaque por hacienda-día</h3>${tableHTML([{h: 'Fecha', f: s => fmtDate(s.f)}, {h: 'Día', f: s => DIAS3[dowIdx(s.f)]}, {h: 'Hacienda', k: 'hac'}, {h: 'Racimos', k: 'rac', n: 1, d: 0}, {h: 'Cajas', k: 'cajas', n: 1, d: 0}, {h: 'Cos. aut', k: 'cosAut', n: 1, d: 1}, {h: 'Finca', k: 'cosFinca', n: 1, d: 0}, {h: 'Contr.', k: 'cosContr', n: 1, d: 0}, {h: 'Cos %', html: s => pctCell(semaforo(s.cosReal, s.cosAut))}, {h: 'Cajas emp.', k: 'empCajas', n: 1, d: 0}, {h: 'Emp aut', k: 'empAut', n: 1, d: 1}, {h: 'Emp real', k: 'empReal', n: 1, d: 0}, {h: 'Emp %', html: s => pctCell(semaforo(s.empReal, s.empAut))}], cosD, {h: 420})}</div></div>`;
  // costos
  const costH = groupBy(labs, l => hacBase(l.hac)), areas = ['CAMPO', 'COSECHA', 'EMPAQUE', 'NOVEDAD'];
  const cRows = [...costH].map(([hh, L]) => { const o = { hac: hh, tot: sum(L, l => l.tot) }; areas.forEach(a => o[a] = sum(L.filter(l => l._a === a), l => l.tot)); return o; }).sort((a, b) => b.tot - a.tot);
  const topLab = [...groupBy(labs, l => l.cod + ' · ' + (IX.tar.get(l.cod)?.labor || l.lab))].map(([k2, L]) => ({ k: k2, n: L.length, cant: sum(L, l => l.cant), tot: sum(L, l => l.tot) })).sort((a, b) => b.tot - a.tot).slice(0, 15);
  h += `<div class="grid2"><div class="card"><h3>7. Costo de mano de obra por hacienda y área</h3>${tableHTML([{h: 'Hacienda', k: 'hac'}, ...areas.map(a => ({h: a, k: a, n: 1})), {h: 'Total', k: 'tot', n: 1}], cRows, {foot: ['TOTAL', ...areas.map(a => fmt(sum(cRows, r => r[a]))), fmt(sum(cRows, r => r.tot))]})}</div>
  <div class="card"><h3>8. Labores de mayor costo</h3>${tableHTML([{h: 'Labor', k: 'k'}, {h: 'Registros', k: 'n', n: 1, d: 0}, {h: 'Cantidad', k: 'cant', n: 1}, {h: 'Total $', k: 'tot', n: 1}], topLab)}</div></div>`;
  $('#v-dash').innerHTML = h;
  bindPeriodo('ds', DS, renderDash);
  $('#dsSector').onchange = e => { DS.sector = e.target.value; DS.hac = ''; renderDash(); };
  $('#dsHac').onchange = e => { DS.hac = e.target.value; renderDash(); };
  $('#dsPrint').onclick = () => imprimirVista(CUR);
  $('#dsXls').onclick = () => XL.write(`Cumplimiento_${DS.corte}_${DS.desde}-${DS.hasta}.xlsx`, [
    { name: 'Por proceso', rows: [['Proceso', 'Aut/día', 'Real/día', 'Dif/día', 'Jornales aut', 'Jornales real', 'Dif', '% Cumpl', 'Estado', 'Días'], ...P.map(r => [r[0].trim(), r2(r[1]), r2(r[2]), r2(r[3]), r2(r[4]), r[5], r2(r[6]), r[7].p == null ? '' : r2(r[7].p * 100), r[7].txt, r[8]])], widths: [28] },
    { name: 'Por hacienda-dia', rows: [['Fecha', 'Hacienda', 'Sector', 'Fuente', ...CARGOS, 'Otros', 'Campo real', 'Campo aut', 'Racimos', 'Cajas', 'Cos finca', 'Cos contr', 'Cos aut', 'Emp cajas', 'Emp esp', 'Emp proc', 'Emp patio', 'Emp aut', 'Costo $'],
      ...list.map(s => [s.f, s.hac, s.sector, s.fuente, ...CARGOS.map(c => s.cargos[c]), s.otros, s.campoReal, s.campoAut, r2(s.rac), r2(s.cajas), s.cosFinca, s.cosContr, r2(s.cosAut), r2(s.empCajas), s.empEsp, s.empProc, s.empPatio, r2(s.empAut), r2(sum(Object.values(s.costo)))])] },
    { name: 'Costos', rows: [['Hacienda', ...areas, 'Total'], ...cRows.map(r => [r.hac, ...areas.map(a => r2(r[a])), r2(r.tot)])] }
  ]);
}

/* ---------------- REPORTE DIARIO DE FUERZA LABORAL (FLA) ---------------- */
const CARGO_AB = { BOMBERO: 'Bomb.', 'CONTROLADOR DE MALEZA': 'Maleza', DESCHANTADOR: 'Deschant.', DESHOJADOR: 'Deshoj.', GUARDIA: 'Guardia', LOTERO: 'Lotero', 'LOTERO POLIVALENTE': 'Polival.', REGADOR: 'Regador', SELECTOR: 'Selector', DESTALLADOR: 'Destall.' };
function flaOrden(rows, dv) { const pc = r => r.dC ? (r.sc.p ?? 9) : 9, gp = r => r.dC ? dv(r.a.campoR, r.dC) - flaTotal(r.h) : 0; const R = [...rows]; if (RD.ord === 'pct') R.sort((a, b) => pc(a) - pc(b)); else if (RD.ord === 'gap') R.sort((a, b) => gp(a) - gp(b)); else if (RD.ord === 'sec') R.sort((a, b) => a.sector.localeCompare(b.sector) || a.h.localeCompare(b.h)); return R; }
function flaAnalisisHTML(rows, dv) {
  const W = rows.filter(r => r.dC); if (!W.length) return '';
  const gaps = []; for (const r of W) for (const c of CARGOS) { const x = r.cargos[c]; if (x.au) gaps.push({ h: r.h, c, g: x.r - x.au, p: x.r / x.au }); }
  const falt = gaps.filter(g => g.g < -0.05).sort((a, b) => a.g - b.g).slice(0, 4), exc = gaps.filter(g => g.g > 0.05).sort((a, b) => b.g - a.g).slice(0, 3);
  const porC = CARGOS.map(c => { const r = sum(W, x => x.cargos[c].r), a = sum(W, x => x.cargos[c].au); return { c, r, a, g: r - a, s: semaforo(r, a) }; }).filter(x => x.a);
  const peorC = [...porC].sort((a, b) => (a.s.p ?? 9) - (b.s.p ?? 9))[0], enR = W.filter(r => r.sc.cls === 'ok').length, peorH = [...W].sort((a, b) => (a.sc.p ?? 9) - (b.sc.p ?? 9))[0];
  const TR = sum(W, r => dv(r.a.campoR, r.dC)), TA = sum(W, r => flaTotal(r.h));
  return `<div class="flaIns"><div class="insC"><div class="l">Haciendas en rango</div><div class="v">${enR}<span>/${W.length}</span></div><div class="d">${W.length - enR} fuera de rango${rows.length > W.length ? ` · ${rows.length - W.length} sin registro` : ''}</div></div>
   <div class="insC"><div class="l">Brecha total de campo</div><div class="v ${TR - TA < 0 ? 'c-cr' : 'c-wa'}">${TR - TA > 0 ? '+' : ''}${fmt(TR - TA, 1)}</div><div class="d">personas/día vs esquema (${fmtP(TA ? TR / TA : null)})</div></div>
   <div class="insC"><div class="l">Cargo más crítico</div><div class="v sm">${esc(peorC?.c || '—')}</div><div class="d"><span class="c-${peorC?.s.cls}">${fmtP(peorC?.s.p)}</span> · ${fmt(peorC?.r || 0, 1)} de ${fmt0(peorC?.a || 0)}</div></div>
   <div class="insC"><div class="l">Hacienda más crítica</div><div class="v sm">${esc(peorH?.h || '—')}</div><div class="d"><span class="c-${peorH?.sc.cls}">${fmtP(peorH?.sc.p)}</span> · ${esc(peorH?.sector || '')}</div></div>
   <div class="insC w2"><div class="l">Mayores faltantes (clic para ver)</div>${falt.map(g => `<div class="insL" data-rc="${esc(g.h)}|${esc(g.c)}"><span>${esc(g.h)} · ${esc(CARGO_AB[g.c] || g.c)}</span><b class="c-cr">${fmt(g.g, 1)}</b></div>`).join('') || '<div class="d">Sin faltantes</div>'}${exc.length ? `<div class="l" style="margin-top:6px">Excesos</div>${exc.map(g => `<div class="insL" data-rc="${esc(g.h)}|${esc(g.c)}"><span>${esc(g.h)} · ${esc(CARGO_AB[g.c] || g.c)}</span><b class="c-wa">+${fmt(g.g, 1)}</b></div>`).join('')}` : ''}</div></div>`;
}
function detCargoHTML(det, fD, R, promT) {
  const c = RD.cargo, P = [...det[c].values()].sort((a, b) => b.dias.size - a.dias.size || String(a.nom).localeCompare(String(b.nom))), au = N(fD.cargos[c] || 0);
  const nd = Math.max(1, RD.modo === 'DIA' ? 1 : fechasConDatos().filter(d => d >= R.ini && d <= R.fin && DB.labores.some(l => l.f === d && l._a === 'CAMPO' && hacBase(l.hac) === RD.hac)).length);
  const prom = promT != null ? promT : sum(P, p => p.dias.size) / nd, dif = prom - au, s = semaforo(prom, au);
  const otros = c !== 'OTROS' ? [...det.OTROS.values()] : [];
  return `<div class="card" id="flaDet"><div class="row" style="align-items:center"><h3 style="margin:0">👥 ${esc(c)} · ${esc(RD.hac)}</h3><span class="muted small">${RD.modo === 'DIA' ? fmtDate(RD.fecha) : fmtDate(R.ini) + ' al ' + fmtDate(R.fin)}</span><button class="btn sm right" id="flaDetX">✕ Cerrar</button></div>
   <div class="kpis" style="margin-top:8px"><div class="kpi"><div class="l">Autorizado (esquema)</div><div class="v">${fmt0(au)}</div><div class="d">por día</div></div><div class="kpi ${s.cls}"><div class="l">Utilizado${RD.modo === 'DIA' ? '' : ' (promedio/día)'}</div><div class="v">${fmt(prom, RD.modo === 'DIA' ? 0 : 1)}</div><div class="d">${P.length} trabajador(es) distintos</div></div><div class="kpi ${dif < 0 ? 'cr' : dif > 0 ? 'wa' : 'ok'}"><div class="l">Diferencia</div><div class="v">${dif > 0 ? '+' : ''}${fmt(dif, RD.modo === 'DIA' ? 0 : 1)}</div><div class="d">${dif < 0 ? 'faltan vs esquema' : dif > 0 ? 'sobran vs esquema' : 'igual al esquema'}</div></div></div>
   ${P.length ? tableHTML([{ h: '#', f: p => p._i + 1, n: 1, d: 0 }, { h: 'Trabajador', k: 'nom' }, { h: 'Cédula', k: 'ced' }, { h: 'Días trabajados', f: p => p.dias.size, n: 1, d: 0 }, { h: 'Fechas', wrap: 1, f: p => [...p.dias].sort().map(d => fmtDate(d).slice(0, 5)).join(', ') }, { h: 'Hectáreas', f: p => p.ha || '', n: 1, d: 2 }, { h: 'Total $', f: p => p.tot, n: 1 }], P.map((p, i) => ({ ...p, _i: i })), { h: 360 }) : '<p class="muted">Ningún trabajador reportado en este cargo y periodo.</p>'}
   ${otros.length ? `<details style="margin-top:8px"><summary class="small">Trabajadores de ${esc(RD.hac)} sin cargo de campo identificado (${otros.length})</summary><div class="small" style="line-height:1.6;margin-top:4px">${otros.map(p => esc(p.nom)).join(' · ')}</div></details>` : ''}</div>`;
}
const RD = { tab: 'dia', fecha: '', modo: 'DIA', sector: '', hac: '', ini: '', fin: '', cargo: '' };
let _fdCache = { n: -1, L: [] };
function fechasConDatos() { if (_fdCache.n !== DB.labores.length) { const s = new Set(); for (const l of DB.labores) if (l.f && (l._a === 'CAMPO' || l._a === 'COSECHA' || l._a === 'EMPAQUE')) s.add(l.f); _fdCache = { n: DB.labores.length, L: [...s].sort() }; } return _fdCache.L; }
const ultimaFechaDatos = (hasta = todayIso()) => { const L = fechasConDatos(); for (let i = L.length - 1; i >= 0; i--) if (L[i] <= hasta) return L[i]; return L[L.length - 1] || todayIso(); };
function personasPorCargo(ini, fin, hac) {
  const M = Object.fromEntries([...CARGOS, 'OTROS'].map(c => [c, new Map()]));
  DB.labores.filter(l => l.f >= ini && l.f <= fin && hacBase(l.hac) === hac && (l._a === 'CAMPO')).forEach(l => {
    const c = CARGOS.includes(l.cargoProg) ? l.cargoProg : (cargoNorm(personaDe(l)?.subcargo) || IX.codCargo.get(l.cod) || 'OTROS');
    const k = l.ced || l.nom, o = M[c].get(k) || { ced: l.ced, nom: l.nom, dias: new Set(), ha: 0, tot: 0 }; o.dias.add(l.f); if (/^HECT/.test(norm(l.uni))) o.ha += N(l.cant); o.tot += N(l.tot); M[c].set(k, o);
  });
  return M;
}
function renderRegistro() {
  const tabsRD = `<div class="tabs2">${[['dia', 'Reporte diario / periodo'], ['bi', '📈 Visualizador histórico']].map(([k, l]) => `<button data-rdt="${k}" class="${RD.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const bindRD = () => $$('#v-registro [data-rdt]').forEach(b => b.onclick = () => { RD.tab = b.dataset.rdt; renderRegistro(); });
  if (RD.tab === 'bi') { $('#v-registro').innerHTML = `<h1 class="vt">Reporte de fuerza laboral (FLA)</h1>${tabsRD}<div id="biHost"></div>`; bindRD(); renderBI($('#biHost')); return; }
  if (!RD.fecha) RD.fecha = ultimaFechaDatos();
  if (!RD.ini) { RD.fin = RD.fecha; RD.ini = addDays(RD.fecha, -6); }
  const op = opInfo(RD.fecha), R = RD.modo === 'DIA' ? { ini: RD.fecha, fin: RD.fecha } : RD.modo === 'RANGO' ? { ini: RD.ini <= RD.fin ? RD.ini : RD.fin, fin: RD.ini <= RD.fin ? RD.fin : RD.ini } : weekRange(op.anio, op.semana);
  const FD = fechasConDatos(), diasDatos = FD.filter(d => d >= R.ini && d <= R.fin).length;
  const usar = DB.config.usarRegistroManual; DB.config.usarRegistroManual = false; const S = statsDiarios(R.ini, R.fin); DB.config.usarRegistroManual = usar;
  const SH = scopeHacs().filter(h => !RD.sector || IX.fla.get(h).sector === RD.sector);
  const rows = SH.map(h => { const L = S.filter(s => s.hac === h), a = agreg(L), f = IX.fla.get(h); return { h, sector: f.sector, ha: f.ha, a, dC: a.dCampo || 0, cargos: Object.fromEntries(CARGOS.map(c => [c, { r: a.dCampo ? a.cargosR[c] / a.dCampo : 0, au: N(f.cargos[c]) }])), sc: semaforo(a.campoR, a.campoA), sco: semaforo(a.cosR, a.cosA), se: semaforo(a.empR, a.empA) }; });
  const T = agreg(S.filter(s => SH.includes(s.hac))), dv = (x, d) => d ? x / d : 0;
  const cel = (r, au) => { const s = semaforo(r, au); return au || r ? `<span class="c-${s.cls}" title="${s.txt}">${fmt(r, RD.modo === 'DIA' ? 0 : 1)}</span><span class="muted">/${fmt0(au)}</span>` : '<span class="muted">—</span>'; };
  // empaque por cuadrilla
  const E = [...groupBy(DB.labores.filter(l => l.f >= R.ini && l.f <= R.fin && l._a === 'EMPAQUE' && l.grp && IX.empCod.has(l.cod) && (PERF().alcance === 'TODO' || enScopeLabor(l))), l => l.grp)].map(([g, L]) => { const req = empRequerido(N(L[0].cajas)); return { f: L[0].f, cuad: L[0].cc || '—', emp: L[0].proc ? L[0].proc.emp1 + (L[0].proc.proceso === 'CAMBIO' ? ' → ' + L[0].proc.emp2 : '') : L[0].hac, jefe: L[0].proc?.jefe?.nom || '', cajas: N(L[0].cajas), real: uniq(L.map(l => l.ced || l.nom)).length, aut: req?.total || 0 }; }).sort((a, b) => a.f.localeCompare(b.f) || a.cuad.localeCompare(b.cuad));
  if (RD.hac && !SH.includes(RD.hac)) RD.hac = '';
  const det = RD.hac ? personasPorCargo(R.ini, R.fin, RD.hac) : null, fD = RD.hac ? IX.fla.get(RD.hac) : null;
  let h = `<h1 class="vt">Reporte diario de fuerza laboral (FLA)</h1><p class="vs">Fuerza laboral utilizada según las labores registradas en campo, cosecha y empaque, comparada con el esquema autorizado. Es un reporte: se actualiza solo con cada registro.</p>
  <div class="card noprint"><div class="row"><label class="f">Ver<select id="rdM">${opts([{v: 'DIA', l: 'Día'}, {v: 'SEM', l: 'Semana (promedio diario)'}, {v: 'RANGO', l: 'Rango de fechas (promedio diario)'}], RD.modo)}</select></label>
   ${RD.modo === 'RANGO' ? `<label class="f">Desde<input type="date" id="rdI" value="${RD.ini}"></label><label class="f">Hasta<input type="date" id="rdFi" value="${RD.fin}"></label>` : `<label class="f">Fecha<input type="date" id="rdF" value="${RD.fecha}"></label><button class="btn" id="rdPv" title="Día anterior con datos">‹</button><button class="btn" id="rdNx" title="Día siguiente con datos">›</button>`}
   <button class="btn" id="rdUlt" title="Ir a la última fecha con labores registradas">⟳ Último día con datos</button>
   <label class="f">Sector<select id="rdS">${opts(uniq(scopeHacs().map(h => IX.fla.get(h).sector)), RD.sector, 'TODOS')}</select></label><span class="muted small">${RD.modo === 'DIA' ? DIAS[dowIdx(RD.fecha)] + ' · semana ' + op.semana : RD.modo === 'RANGO' ? `${fmtDate(R.ini)} al ${fmtDate(R.fin)}` : `Semana ${op.semana}: ${fmtDate(R.ini)} al ${fmtDate(R.fin)}`} · <b class="${diasDatos ? 'c-ok' : 'c-cr'}">${diasDatos ? diasDatos + ' día(s) con datos' : 'sin labores registradas'}</b></span>
   <button class="btn right" id="rdPrint">🖨️ Imprimir / PDF</button><button class="btn" id="rdXls">Exportar</button></div></div>
  <div class="kpis"><div class="kpi ${semaforo(T.campoR, T.campoA).cls}"><div class="l">Campo</div><div class="v">${fmtP(semaforo(T.campoR, T.campoA).p)}</div><div class="d">${fmt(dv(T.campoR, Math.max(1, RD.modo === 'DIA' ? 1 : uniq(S.map(s => s.f)).length)), 0)} personas vs ${fmt0(dv(T.campoA, Math.max(1, RD.modo === 'DIA' ? 1 : uniq(S.map(s => s.f)).length)))} autorizadas</div></div>
   <div class="kpi ${semaforo(T.cosR, T.cosA).cls}"><div class="l">Cosecha</div><div class="v">${fmtP(semaforo(T.cosR, T.cosA).p)}</div><div class="d">${fmt0(T.cosR)} jornales vs ${fmt(T.cosA, 1)} autorizados · ${fmt0(T.rac)} racimos</div></div>
   <div class="kpi ${semaforo(sum(E, e => e.real), sum(E, e => e.aut)).cls}"><div class="l">Empaque</div><div class="v">${fmtP(semaforo(sum(E, e => e.real), sum(E, e => e.aut)).p)}</div><div class="d">${fmt0(sum(E, e => e.real))} jornales vs ${fmt(sum(E, e => e.aut), 1)} requeridos · ${fmt0(sum(E, e => e.cajas))} cajas 43 lb</div></div></div>
  ${flaAnalisisHTML(rows, dv)}
  <div class="card"><div class="flaHd"><div><h3 style="margin:0">Campo por hacienda y cargo — real / autorizado${RD.modo === 'DIA' ? '' : ' (promedio por día trabajado)'}</h3><p class="sub" style="margin:2px 0 0">Celda: real (grande) de autorizado, color según cumplimiento. Clic en una celda = trabajadores de ese cargo; en la hacienda = todos sus cargos.</p></div>
   <label class="flaOrd">Ordenar<select id="rdOrd">${opts([{ v: '', l: 'Hacienda' }, { v: 'pct', l: '% campo (peor primero)' }, { v: 'gap', l: 'Brecha (más faltantes)' }, { v: 'sec', l: 'Sector' }], RD.ord || '')}</select></label></div>
   <div class="flaLeg"><span class="flaLg cr">&lt; ${Math.round(DB.config.semAmarillo[0] * 100)}% crítico</span><span class="flaLg wa">desvío</span><span class="flaLg ok">${Math.round(DB.config.semVerde[0] * 100)}–${Math.round(DB.config.semVerde[1] * 100)}% en rango</span><span class="flaLg wa">exceso</span><span class="flaLg cr">&gt; ${Math.round(DB.config.semAmarillo[1] * 100)}% crítico</span><span class="flaLg nd">sin dato</span></div>
   <div class="tw flaW"><table class="t flaT2"><colgroup><col style="width:122px"><col style="width:40px">${CARGOS.map(() => '<col>').join('')}<col style="width:62px"><col style="width:48px"><col style="width:84px"><col style="width:60px"><col style="width:60px"></colgroup>
   <thead><tr><th rowspan="2">Hacienda</th><th rowspan="2" class="n">Ha</th><th colspan="${CARGOS.length}" class="grpH">Campo por cargo · personas/día</th><th colspan="3" class="grpH">Total campo</th><th colspan="2" class="grpH">Otras áreas</th></tr>
   <tr>${CARGOS.map(c => `<th class="n flaCg" title="${esc(c)}">${esc(CARGO_AB[c] || c.slice(0, 6))}</th>`).join('')}<th class="n">Real/aut</th><th class="n">Brecha</th><th>% Campo</th><th class="n">Cosecha</th><th class="n">Empaque</th></tr></thead><tbody>
   ${flaOrden(rows, dv).map(r => { const tr = dv(r.a.campoR, r.dC), au = flaTotal(r.h), gap = r.dC ? tr - au : 0; return `<tr data-rh="${esc(r.h)}" class="${RD.hac === r.h ? 'sel' : ''}"><td><b>${esc(r.h)}</b><div class="small muted">${esc(r.sector)}</div></td><td class="n small">${fmt(r.ha, 1)}</td>${CARGOS.map(c => { const x = r.cargos[c], s = r.dC ? semaforo(x.r, x.au) : { cls: 'nd' }; return `<td class="n flaC hc-${x.au || x.r ? s.cls : 'na'}${RD.hac === r.h && RD.cargo === c ? ' on' : ''}" data-rc="${esc(r.h)}|${esc(c)}" title="${esc(c)} · ${esc(r.h)}: ${fmt(x.r, 1)} de ${fmt0(x.au)} (${s.p == null ? 'sin dato' : fmtP(s.p)})">${x.au || x.r ? `<b>${r.dC ? fmt(x.r, RD.modo === 'DIA' ? 0 : 1) : '–'}</b><span>de ${fmt0(x.au)}</span>` : '<span>·</span>'}</td>`; }).join('')}
     <td class="n"><b>${r.dC ? fmt(tr, RD.modo === 'DIA' ? 0 : 1) : '–'}</b><span class="muted">/${fmt0(au)}</span></td><td class="n ${gap < 0 ? 'c-cr' : gap > 0 ? 'c-wa' : 'muted'}">${r.dC ? (gap > 0 ? '+' : '') + fmt(gap, RD.modo === 'DIA' ? 0 : 1) : '—'}</td>
     <td>${r.dC ? `<div class="pbar"><i class="${r.sc.cls}" style="width:${Math.min(100, (r.sc.p || 0) * 100 / 1.3)}%"></i><em style="left:${100 / 1.3}%"></em></div><span class="c-${r.sc.cls} small"><b>${fmtP(r.sc.p)}</b></span>` : '<span class="pill nd">SIN REGISTRO</span>'}</td>
     <td class="n">${r.a.dCos ? `<span class="dotP ${r.sco.cls}"></span>${fmtP(r.sco.p)}` : '<span class="muted">—</span>'}</td><td class="n">${r.a.dEmp ? `<span class="dotP ${r.se.cls}"></span>${fmtP(r.se.p)}` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody>
   <tfoot>${(() => { const W = rows.filter(r => r.dC), sR = c => sum(W, r => r.cargos[c].r), sA = c => sum(W, r => r.cargos[c].au), TR = sum(W, r => dv(r.a.campoR, r.dC)), TA = sum(W, r => flaTotal(r.h)), st = semaforo(TR, TA); return `<tr><td><b>TOTAL</b><div class="small muted">${W.length} de ${rows.length} haciendas con datos</div></td><td class="n small">${fmt(sum(rows, r => r.ha), 1)}</td>${CARGOS.map(c => { const s = semaforo(sR(c), sA(c)); return `<td class="n flaC hc-${sA(c) ? s.cls : 'na'}"><b>${fmt(sR(c), RD.modo === 'DIA' ? 0 : 1)}</b><span>de ${fmt0(sA(c))}</span></td>`; }).join('')}<td class="n"><b>${fmt(TR, RD.modo === 'DIA' ? 0 : 1)}</b><span class="muted">/${fmt0(TA)}</span></td><td class="n ${TR - TA < 0 ? 'c-cr' : 'c-wa'}"><b>${TR - TA > 0 ? '+' : ''}${fmt(TR - TA, 1)}</b></td><td><span class="c-${st.cls}"><b>${fmtP(st.p)}</b></span></td><td></td><td></td></tr>`; })()}</tfoot></table></div></div>
  ${det && RD.cargo ? detCargoHTML(det, fD, R, rows.find(x => x.h === RD.hac)?.cargos[RD.cargo]?.r) : ''}${det && !RD.cargo ? `<div class="card"><h3>Personal utilizado · ${esc(RD.hac)} ${RD.modo === 'DIA' ? fmtDate(RD.fecha) : RD.modo === 'RANGO' ? fmtDate(R.ini) + ' al ' + fmtDate(R.fin) : 'semana ' + op.semana}</h3><div class="pgrid">${[...CARGOS, 'OTROS'].filter(c => det[c].size || N(fD.cargos[c])).map(c => { const P = [...det[c].values()], au = N(fD.cargos[c] || 0), s = semaforo(RD.modo === 'DIA' ? P.length : P.length, au); return `<div class="pcard" style="cursor:default"><div class="row" style="align-items:center"><b>${esc(c)}</b><span class="right">${au ? pill(s) : ''}</span></div><div class="small">utilizados <b>${P.length}</b> · autorizados <b>${fmt0(au)}</b>${P.some(p => p.ha) ? ' · ' + fmt(sum(P, p => p.ha), 1) + ' ha' : ''}</div><div class="small" style="line-height:1.6">${P.map(p => `${esc(p.nom)}${p.ha ? ' <span class="muted">(' + fmt(p.ha, 2) + ' ha)</span>' : ''}${RD.modo === 'DIA' ? multiBadge(p.ced, p.nom, RD.fecha, l => l._a === 'CAMPO' && hacBase(l.hac) === RD.hac) : ''}`).join('<br>') || '<span class="muted">Sin personal reportado</span>'}</div></div>`; }).join('')}</div></div>` : ''}
  <div class="card"><h3>Empaque por cuadrilla — utilizado vs requerido</h3>${E.length ? tableHTML([{h: 'Fecha', f: e => fmtDate(e.f)}, {h: 'Cuadrilla', k: 'cuad'}, {h: 'Empacadora', k: 'emp'}, {h: 'Jefe de cuadrilla', k: 'jefe'}, {h: 'Cajas 43 lb', k: 'cajas', n: 1, d: 0}, {h: 'Requerido', k: 'aut', n: 1, d: 1}, {h: 'Utilizado', k: 'real', n: 1, d: 0}, {h: 'Dif.', f: e => e.real - e.aut, n: 1, d: 1}, {h: '%', html: e => pctCell(semaforo(e.real, e.aut))}, {h: 'Estado', html: e => pill(semaforo(e.real, e.aut))}], E) : '<p class="muted">Sin empaques registrados en el periodo.</p>'}</div>`;
  $('#v-registro').innerHTML = h.replace('</h1>', '</h1>' + tabsRD); bindRD();
  if ($('#rdF')) $('#rdF').onchange = e => { RD.fecha = e.target.value; renderRegistro(); };
  if ($('#rdI')) $('#rdI').onchange = e => { RD.ini = e.target.value; renderRegistro(); };
  if ($('#rdFi')) $('#rdFi').onchange = e => { RD.fin = e.target.value; renderRegistro(); };
  const salta = d => { const L = fechasConDatos(), x = d < 0 ? [...L].reverse().find(f => f < RD.fecha) : L.find(f => f > RD.fecha); if (x) { RD.fecha = x; renderRegistro(); } else toast('No hay más días con datos en esa dirección'); };
  if ($('#rdPv')) $('#rdPv').onclick = () => salta(-1); if ($('#rdNx')) $('#rdNx').onclick = () => salta(1);
  $('#rdUlt').onclick = () => { RD.fecha = ultimaFechaDatos(); if (RD.modo === 'RANGO') { RD.fin = RD.fecha; RD.ini = addDays(RD.fecha, -6); } renderRegistro(); };
  $('#rdM').onchange = e => { RD.modo = e.target.value; renderRegistro(); };
  $('#rdS').onchange = e => { RD.sector = e.target.value; renderRegistro(); };
  if ($('#rdOrd')) $('#rdOrd').onchange = e => { RD.ord = e.target.value; renderRegistro(); };
  $$('#v-registro [data-rh]').forEach(tr => tr.onclick = () => { RD.hac = RD.hac === tr.dataset.rh && !RD.cargo ? '' : tr.dataset.rh; RD.cargo = ''; renderRegistro(); });
  $$('#v-registro [data-rc]').forEach(td => td.onclick = e => { e.stopPropagation(); const [h, c] = td.dataset.rc.split('|'); if (RD.hac === h && RD.cargo === c) { RD.cargo = ''; } else { RD.hac = h; RD.cargo = c; } renderRegistro(); setTimeout(() => $('#flaDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); });
  if ($('#flaDetX')) $('#flaDetX').onclick = () => { RD.cargo = ''; RD.hac = ''; renderRegistro(); };
  $('#rdPrint').onclick = () => imprimirTabla(`Reporte de fuerza laboral · ${RD.modo === 'DIA' ? fmtDate(RD.fecha) : RD.modo === 'RANGO' ? fmtDate(R.ini) + ' al ' + fmtDate(R.fin) : 'Semana ' + op.semana}`, `Real / autorizado por hacienda y cargo${RD.sector ? ' · ' + RD.sector : ''}`, ['Hacienda', 'Sector', ...CARGOS, 'Total real', 'Total aut.', '% Campo', '% Cosecha', '% Empaque'], rows.map(r => [r.h, r.sector, ...CARGOS.map(c => `${fmt(r.cargos[c].r, 0)}/${fmt0(r.cargos[c].au)}`), fmt(dv(r.a.campoR, r.dC), 1), fmt0(flaTotal(r.h)), fmtP(r.sc.p), fmtP(r.sco.p), fmtP(r.se.p)]));
  $('#rdXls').onclick = () => XL.write(`FUERZA LABORAL ${RD.modo === 'DIA' ? RD.fecha : RD.modo === 'RANGO' ? R.ini + ' a ' + R.fin : 'SEM ' + op.semana}.xlsx`, [{ name: 'Campo', rows: [['Hacienda', 'Sector', 'Ha', ...CARGOS.flatMap(c => [c + ' real', c + ' aut']), 'Total real', 'Total aut', '% Campo', '% Cosecha', '% Empaque'], ...rows.map(r => [r.h, r.sector, r.ha, ...CARGOS.flatMap(c => [r2(r.cargos[c].r), r.cargos[c].au]), r2(dv(r.a.campoR, r.dC)), flaTotal(r.h), r.sc.p == null ? '' : r2(r.sc.p * 100), r.sco.p == null ? '' : r2(r.sco.p * 100), r.se.p == null ? '' : r2(r.se.p * 100)])] }, { name: 'Empaque', rows: [['Fecha', 'Cuadrilla', 'Empacadora', 'Jefe', 'Cajas 43 lb', 'Requerido', 'Utilizado'], ...E.map(e => [e.f, e.cuad, e.emp, e.jefe, r2(e.cajas), r2(e.aut), e.real])] }]);
}
