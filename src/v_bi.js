/* ===== VISUALIZADOR BI: histórico de fuerza laboral por semana / periodo, sector y hacienda ===== */
const BI = { anio: 0, corte: 'Semana', desde: 0, hasta: 0, sector: '', hac: '', met: 'CAMPO' };
let _biCache = { k: '', S: null };
const BI_MET = { CAMPO: { l: 'Campo', r: 'campoR', a: 'campoA', d: 'dCampo', u: 'personas' }, COSECHA: { l: 'Cosecha', r: 'cosR', a: 'cosA', d: 'dCos', u: 'jornales' }, EMPAQUE: { l: 'Empaque', r: 'empR', a: 'empA', d: 'dEmp', u: 'personas' } };
const biCol = cls => ({ ok: '#2f9a5a', wa: '#d99a1e', cr: '#d64545', nd: '#b8bfca' }[cls] || '#b8bfca');
const biBg = cls => ({ ok: '#e3f4ea', wa: '#fbf0d9', cr: '#fbe3e3', nd: '#f1f3f6' }[cls] || '#f1f3f6');
function biRango() {
  const a = BI.anio, wk = weeksOfYear(a), sem = p => [(p - 1) * 4 + 1, Math.min(wk, p === 13 ? wk : p * 4)];
  const [s1] = BI.corte === 'Semana' ? [BI.desde] : sem(BI.desde), s2 = BI.corte === 'Semana' ? BI.hasta : sem(BI.hasta)[1];
  return { ini: weekRange(a, s1).ini, fin: weekRange(a, s2).fin };
}
function biDatos() {
  const R = biRango(), k = R.ini + R.fin + DB.labores.length + (DB.fla || []).length;
  if (_biCache.k !== k) { const usar = DB.config.usarRegistroManual; DB.config.usarRegistroManual = false; _biCache = { k, S: statsDiarios(R.ini, R.fin) }; DB.config.usarRegistroManual = usar; }
  return { R, S: _biCache.S };
}
const biBucket = f => { const o = opInfo(f); return BI.corte === 'Semana' ? o.semana : o.periodo; };
function biBar(items, opt = {}) { // barras verticales real vs autorizado + % encima
  const W = opt.w || 760, H = 230, pl = 36, pb = 34, pt = 22, n = Math.max(1, items.length), bw = (W - pl - 10) / n, mx = Math.max(1, ...items.map(i => Math.max(i.r, i.a))) * 1.12;
  const y = v => pt + (H - pt - pb) * (1 - v / mx), ticks = [0, .25, .5, .75, 1].map(t => mx * t / 1.12);
  return `<svg viewBox="0 0 ${W} ${H}" class="biSvg">${ticks.map(t => `<line x1="${pl}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}" stroke="#eef0f3"/><text x="${pl - 4}" y="${y(t) + 3}" text-anchor="end" class="biAx">${fmt0(t)}</text>`).join('')}
    ${items.map((it, i) => { const x = pl + i * bw, s = semaforo(it.r, it.a), w1 = Math.max(4, bw * .62); return `<g class="biG" data-bk="${it.k}"><title>${it.lbl}: real ${fmt(it.r, 1)} · autorizado ${fmt(it.a, 1)} · ${fmtP(s.p)}</title>
      <rect x="${x + (bw - w1) / 2}" y="${y(it.a)}" width="${w1}" height="${H - pb - y(it.a)}" fill="#e6e9ef" rx="3"/>
      <rect x="${x + (bw - w1) / 2 + w1 * .18}" y="${y(it.r)}" width="${w1 * .64}" height="${H - pb - y(it.r)}" fill="${biCol(s.cls)}" rx="3"/>
      ${n <= 26 ? `<text x="${x + bw / 2}" y="${y(Math.max(it.r, it.a)) - 5}" text-anchor="middle" class="biPv" fill="${biCol(s.cls)}">${s.p == null ? '' : Math.round(s.p * 100) + '%'}</text>` : ''}
      <text x="${x + bw / 2}" y="${H - pb + 14}" text-anchor="middle" class="biAx">${it.lbl}</text></g>`; }).join('')}
    <line x1="${pl}" x2="${W - 6}" y1="${H - pb}" y2="${H - pb}" stroke="#c9ced8"/></svg>`;
}
function biHBar(items) { // barras horizontales de % cumplimiento
  const W = 380, rh = 30, H = items.length * rh + 26, pl = 120, mxp = Math.max(1.3, ...items.map(i => semaforo(i.r, i.a).p || 0)), x = p => pl + (W - pl - 50) * Math.min(p, mxp) / mxp;
  return `<svg viewBox="0 0 ${W} ${H}" class="biSvg">${[0, .5, 1].map(p => `<line x1="${x(p)}" x2="${x(p)}" y1="4" y2="${H - 20}" stroke="${p === 1 ? '#9aa3b2' : '#eef0f3'}" ${p === 1 ? 'stroke-dasharray="3 3"' : ''}/><text x="${x(p)}" y="${H - 6}" text-anchor="middle" class="biAx">${p * 100}%</text>`).join('')}
   ${items.map((it, i) => { const s = semaforo(it.r, it.a); return `<g class="biG" data-bs="${esc(it.k)}"><title>${it.lbl}: ${fmtP(s.p)}</title><text x="${pl - 8}" y="${8 + i * rh + 15}" text-anchor="end" class="biLb">${esc(it.lbl)}</text><rect x="${pl}" y="${8 + i * rh + 4}" width="${Math.max(0, x(s.p || 0) - pl)}" height="18" rx="4" fill="${biCol(s.cls)}"/><text x="${x(s.p || 0) + 5}" y="${8 + i * rh + 17}" class="biPv" fill="${biCol(s.cls)}">${fmtP(s.p)}</text></g>`; }).join('')}</svg>`;
}
function biLine(series, labels) { // costo por bucket
  const W = 380, H = 200, pl = 48, pb = 28, pt = 14, n = labels.length, mx = Math.max(1, ...series) * 1.1, X = i => pl + (W - pl - 12) * (n > 1 ? i / (n - 1) : .5), Y = v => pt + (H - pt - pb) * (1 - v / mx);
  const pts = series.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="biSvg">${[0, .5, 1].map(t => `<line x1="${pl}" x2="${W - 6}" y1="${Y(mx * t / 1.1)}" y2="${Y(mx * t / 1.1)}" stroke="#eef0f3"/><text x="${pl - 4}" y="${Y(mx * t / 1.1) + 3}" text-anchor="end" class="biAx">${fmt0(mx * t / 1.1 / 1000)}k</text>`).join('')}
   <polygon points="${pl},${H - pb} ${pts} ${X(n - 1)},${H - pb}" fill="#2b5aa6" opacity=".08"/><polyline points="${pts}" fill="none" stroke="#2b5aa6" stroke-width="2.2"/>${series.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="#2b5aa6"><title>${labels[i]}: ${money(v)}</title></circle>`).join('')}
   ${labels.map((l, i) => n <= 16 || i % Math.ceil(n / 12) === 0 ? `<text x="${X(i)}" y="${H - 10}" text-anchor="middle" class="biAx">${l}</text>` : '').join('')}</svg>`;
}
function renderBI(H) {
  H = H || $('#biHost'); if (!H) return;
  if (!BI.anio) { const o = opInfo(typeof ultimaFechaDatos === 'function' ? ultimaFechaDatos() : todayIso()); BI.anio = o.anio; BI.hasta = o.semana; BI.desde = Math.max(1, o.semana - 11); }
  const { R, S: S0 } = biDatos(), M = BI_MET[BI.met], pre = BI.corte === 'Semana' ? 'S' : 'P';
  const SH = scopeHacs(), sectores = uniq(SH.map(h => IX.fla.get(h)?.sector).filter(Boolean)).sort();
  const S1 = S0.filter(s => SH.includes(s.hac) && (!BI.sector || s.sector === BI.sector)), S = S1.filter(s => !BI.hac || s.hac === BI.hac);
  const T = agreg(S), sT = semaforo(T[M.r], T[M.a]), cA = L => sum(L, s => N(s.costo?.[BI.met])), costoM = cA(S);
  const bks = []; for (let b = BI.desde; b <= BI.hasta; b++) bks.push(b);
  const byB = groupBy(S, s => biBucket(s.f)), okM = s => BI.met === 'CAMPO' ? s.campoReal > 0 : BI.met === 'COSECHA' ? s.rac > 0 : s.empReal > 0 && s.empCajas > 0;
  const serie = bks.map(b => { const L = byB.get(b) || [], a = agreg(L), nd = Math.max(1, uniq(L.filter(okM).map(s => s.f)).length); return { k: b, lbl: pre + b, r: a[M.r] / nd, a: a[M.a] / nd, costo: cA(L), x: BI.met === 'COSECHA' ? a.rac : BI.met === 'EMPAQUE' ? a.empCajas : 0 }; });
  const bySec = sectores.map(sc => { const a = agreg(S0.filter(s => SH.includes(s.hac) && s.sector === sc)); return { k: sc, lbl: sc, r: a[M.r], a: a[M.a] }; });
  const hacs = SH.filter(h => !BI.sector || IX.fla.get(h)?.sector === BI.sector);
  const heat2 = hacs.map(h => { const Lh = S1.filter(s => s.hac === h), a = agreg(Lh); return { h, sec: IX.fla.get(h)?.sector || '', c: bks.map(b => { const x = agreg(Lh.filter(s => biBucket(s.f) === b)); return semaforo(x[M.r], x[M.a]); }), tot: { s: semaforo(a[M.r], a[M.a]), prom: a[M.d] ? a[M.r] / a[M.d] : 0, aut: a[M.d] ? a[M.a] / a[M.d] : 0, costo: cA(Lh), x: BI.met === 'COSECHA' ? a.rac : BI.met === 'EMPAQUE' ? a.empCajas : 0 } }; });
  const cg = BI.met === 'CAMPO' ? CARGOS.map(c => ({ c, r: T.cargosR[c], a: T.cargosA ? T.cargosA[c] : 0 })) : [];
  const periodTxt = `${fmtDate(R.ini)} al ${fmtDate(R.fin)}`, diasD = T[M.d];
  H.innerHTML = `<p class="vs">Real vs esquema autorizado por semana o periodo agrícola, sector y hacienda. Se actualiza solo con cada registro de labores. Clic en un sector, hacienda o barra para filtrar.</p>
  <div class="card noprint biF"><div class="row" style="align-items:flex-end;gap:8px">
   <div class="biSeg">${Object.entries(BI_MET).map(([k, m]) => `<button data-bm="${k}" class="${BI.met === k ? 'on' : ''}">${m.l}</button>`).join('')}</div>
   <label class="f">Año<select id="biA">${opts(uniq(DB.calendario.map(c => c.anio)).sort(), BI.anio)}</select></label>
   <label class="f">Ver por<select id="biC">${opts(['Semana', 'Periodo'], BI.corte)}</select></label>
   <label class="f">Desde<select id="biD">${opts(Array.from({ length: BI.corte === 'Semana' ? weeksOfYear(BI.anio) : 13 }, (_, i) => ({ v: i + 1, l: (BI.corte === 'Semana' ? 'Sem ' : 'P') + (i + 1) })), BI.desde)}</select></label>
   <label class="f">Hasta<select id="biH">${opts(Array.from({ length: BI.corte === 'Semana' ? weeksOfYear(BI.anio) : 13 }, (_, i) => ({ v: i + 1, l: (BI.corte === 'Semana' ? 'Sem ' : 'P') + (i + 1) })), BI.hasta)}</select></label>
   <label class="f">Sector<select id="biS">${opts(sectores, BI.sector, 'GENERAL (todos)')}</select></label>
   <label class="f">Hacienda<select id="biHa">${opts(hacs, BI.hac, 'TODAS')}</select></label>
   ${BI.sector || BI.hac ? '<button class="btn" id="biX">✕ Quitar filtros</button>' : ''}<span class="small muted" style="margin-left:auto">${periodTxt}</span></div></div>
  <div class="kpis">
   <div class="kpi ${sT.cls}"><div class="l">Cumplimiento ${M.l.toLowerCase()}</div><div class="v">${fmtP(sT.p)}</div><div class="d">${sT.txt}</div></div>
   <div class="kpi"><div class="l">${M.u} real / día</div><div class="v">${fmt(diasD ? T[M.r] / diasD : 0, 1)}</div><div class="d">vs ${fmt(diasD ? T[M.a] / diasD : 0, 1)} autorizados · por hacienda-día</div></div>
   <div class="kpi"><div class="l">Diferencia acumulada</div><div class="v ${T[M.r] - T[M.a] < 0 ? 'c-cr' : 'c-wa'}">${T[M.r] - T[M.a] > 0 ? '+' : ''}${fmt0(T[M.r] - T[M.a])}</div><div class="d">${M.u}-día vs esquema</div></div>
   <div class="kpi"><div class="l">Días-hacienda con datos</div><div class="v">${fmt0(diasD)}</div><div class="d">${fmt0(uniq(S.map(s => s.f)).length)} fechas · ${fmt0(uniq(S.map(s => s.hac)).length)} haciendas</div></div>
   <div class="kpi hi"><div class="l">Costo de labores · ${M.l.toLowerCase()}</div><div class="v">${money(costoM)}</div><div class="d">${BI.met === 'COSECHA' ? fmt0(T.rac) + ' racimos · ' + money(T.rac ? costoM / T.rac : 0) + '/racimo' : BI.met === 'EMPAQUE' ? fmt0(T.empCajas) + ' cajas · ' + money(T.empCajas ? costoM / T.empCajas : 0) + '/caja' : money(diasD ? costoM / diasD : 0) + ' por hacienda-día'}</div></div></div>
  <div class="biGrid">
   <div class="card biW2"><h3>Histórico por ${BI.corte.toLowerCase()} · ${M.l} ${BI.hac ? '· ' + esc(BI.hac) : BI.sector ? '· ' + esc(BI.sector) : '· general'}</h3><p class="sub">Barra gris = autorizado · barra de color = real (promedio por día) · % de cumplimiento arriba.</p>${biBar(serie)}</div>
   <div class="card"><h3>Cumplimiento por sector</h3><p class="sub">Clic para filtrar el sector.</p>${biHBar(bySec)}</div>
   <div class="card"><h3>Costo de ${M.l.toLowerCase()} por ${BI.corte.toLowerCase()}</h3><p class="sub">${BI.hac || BI.sector || 'General'}</p>${biLine(serie.map(x => x.costo), serie.map(x => x.lbl))}</div>
   ${BI.met === 'EMPAQUE' ? `<div class="card"><h3>Empaque por grupo · real vs requerido</h3><p class="sub">Personas-día del periodo según la matriz de personal autorizado por rango de cajas.${S.some(s => s.empCajasEst && s.empReal) ? ' Donde no hay proceso registrado en el sistema, las cajas se estiman con lo cosechado ese día.' : ''}</p>${biHBar([{ k: 'ESPECIALISTA', lbl: 'Especialista', r: T.espR, a: T.espA }, { k: 'PROCESO', lbl: 'Proceso', r: T.procR, a: T.procA }, { k: 'PATIO', lbl: 'Patio', r: T.patR, a: T.patA }])}</div>` : ''}
   ${BI.met === 'COSECHA' ? `<div class="card"><h3>Racimos cosechados por ${BI.corte.toLowerCase()}</h3><p class="sub">Autorizado = racimos ÷ ${fmt0(DB.config.racimosPersonaDia)} racimos por persona/día.</p>${biLine(serie.map(x => x.x), serie.map(x => x.lbl)).replace(/k<\/text>/g, 'k</text>')}</div>` : ''}
   ${cg.length ? `<div class="card"><h3>Campo por cargo · real vs autorizado</h3><p class="sub">Total de personas-día en el periodo.</p>${biHBar(cg.filter(x => x.a || x.r).map(x => ({ k: x.c, lbl: x.c.replace('CONTROLADOR DE ', 'CTRL. ').replace('LOTERO POLIVALENTE', 'POLIVALENTE'), r: x.r, a: x.a })))}</div>` : ''}
   <div class="card biW2"><h3>Mapa de calor · hacienda × ${BI.corte.toLowerCase()}</h3><p class="sub">% de cumplimiento ${M.l.toLowerCase()}. Verde en rango · ámbar desvío · rojo crítico. Clic en una hacienda para filtrar.</p>
    <div class="tw" style="max-height:none"><table class="t biHeat"><thead><tr><th>Hacienda</th><th>Sector</th>${bks.map(b => `<th class="n">${pre}${b}</th>`).join('')}<th class="n">Prom./día</th><th class="n">Aut.</th>${BI.met !== 'CAMPO' ? `<th class="n">${BI.met === 'COSECHA' ? 'Racimos' : 'Cajas'}</th>` : ''}<th class="n">Total</th><th class="n">Costo</th></tr></thead><tbody>
    ${heat2.map(x => `<tr data-bh="${esc(x.h)}" class="${BI.hac === x.h ? 'sel' : ''}"><td><b>${esc(x.h)}</b></td><td class="small">${esc(x.sec)}</td>${x.c.map(s => `<td class="n" style="background:${biBg(s.cls)};color:${biCol(s.cls)}" title="${esc(x.h)} · ${fmtP(s.p)}">${s.p == null ? '·' : Math.round(s.p * 100)}</td>`).join('')}<td class="n">${fmt(x.tot.prom, 1)}</td><td class="n muted">${fmt(x.tot.aut, 1)}</td>${BI.met !== 'CAMPO' ? `<td class="n">${fmt0(x.tot.x)}</td>` : ''}<td class="n" style="background:${biBg(x.tot.s.cls)};color:${biCol(x.tot.s.cls)};font-weight:700">${fmtP(x.tot.s.p)}</td><td class="n">${fmt0(x.tot.costo)}</td></tr>`).join('')}</tbody></table></div></div>
  </div>`;
  const re = () => renderBI(H);
  $$('#biHost [data-bm]').forEach(b => b.onclick = () => { BI.met = b.dataset.bm; re(); });
  $('#biA').onchange = e => { BI.anio = +e.target.value; re(); };
  $('#biC').onchange = e => { const o = opInfo(R.fin); BI.corte = e.target.value; if (BI.corte === 'Periodo') { BI.hasta = Math.min(13, Math.ceil(BI.hasta / 4)); BI.desde = Math.max(1, Math.min(BI.hasta, Math.ceil(BI.desde / 4))); } else { BI.hasta = Math.min(weeksOfYear(BI.anio), BI.hasta * 4); BI.desde = Math.max(1, (BI.desde - 1) * 4 + 1); } re(); };
  $('#biD').onchange = e => { BI.desde = +e.target.value; if (BI.hasta < BI.desde) BI.hasta = BI.desde; re(); };
  $('#biH').onchange = e => { BI.hasta = +e.target.value; if (BI.desde > BI.hasta) BI.desde = BI.hasta; re(); };
  $('#biS').onchange = e => { BI.sector = e.target.value; BI.hac = ''; re(); };
  $('#biHa').onchange = e => { BI.hac = e.target.value; re(); };
  if ($('#biX')) $('#biX').onclick = () => { BI.sector = ''; BI.hac = ''; re(); };
  $$('#biHost [data-bs]').forEach(g => g.onclick = () => { if (!sectores.includes(g.dataset.bs)) return; BI.sector = BI.sector === g.dataset.bs ? '' : g.dataset.bs; BI.hac = ''; re(); });
  $$('#biHost [data-bh]').forEach(tr => tr.onclick = () => { BI.hac = BI.hac === tr.dataset.bh ? '' : tr.dataset.bh; re(); });
  $$('#biHost [data-bk]').forEach(g => g.onclick = () => { if (BI.corte === 'Periodo') { const p = +g.dataset.bk; BI.corte = 'Semana'; BI.desde = (p - 1) * 4 + 1; BI.hasta = Math.min(weeksOfYear(BI.anio), p * 4); re(); } });
}
