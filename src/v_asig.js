/* ==== Campo › Asignación de lotes · Propuesta 5 «Asignar lotes con el dedo» ====
   Cargo → trabajador → deslizar sobre sus lotes. Doble toque divide un lote.
   Todo sale de lo registrado en el sistema: lotes (DB.lotes), responsables por lote, personal (matriz de cargos),
   labores por cargo, tarifario, frecuencia y condición de pago (Parámetros › Programa de campo) y FLA autorizado. */
const AL_DIAS = ['L', 'M', 'X', 'J', 'V', 'S'];
const alSt = () => (IC.al = IC.al || { cargo: '', sel: '', gen: false, loan: false, src: 'misma', q: '' });
const alExtras = (hac, c) => (((DB.config.asigExtra || {})[hac] || {})[c] || []);
const alCod = c => progCfg(c === 'DESTALLADOR' ? 'DESHOJADOR' : c).cod;
const alPorHa = c => /^HECT/.test(norm(IX.tar.get(alCod(c))?.unidad || ''));
function alHaSem(c, ha) { const cod = alCod(c); if (!cod || !alPorHa(c)) return 0; return condLabor(cod) === 'C' ? ha / semCiclo(c) : ha * vueltasLabor(cod); }
function alValSem(c, ha, conLotes) { const cod = alCod(c); if (!cod) return 0; return alPorHa(c) ? alHaSem(c, ha) * tarEf(cod) : (conLotes ? 6 * N(IX.tar.get(cod)?.jornal) : 0); }
/* partes de un lote para un cargo: [{n: nombre|null, ha}] */
function alPartes(l, c) { const V = respDe(l, c), ha = N(l.ha), rp = l._rep?.[c] || {}; const P = V.map(n => ({ n, ha: r2(haParte(l, c, n)) })); const lib = r2(ha - sum(P, p => p.ha)); if (lib > 0.009) P.push({ n: null, ha: lib }); return P.length ? P : []; }
function alEscribir(l, c, P) { const M = new Map(); P.forEach(p => { if (!p.n) return; const k = norm(p.n); const x = M.get(k) || { n: p.n, ha: 0 }; x.ha = r2(x.ha + N(p.ha)); M.set(k, x); });
  const V = [...M.values()]; if (V.length > MAX_RESP) { toast(`Un lote admite hasta ${MAX_RESP} responsables por labor`); return false; }
  const ha = N(l.ha), asig = r2(sum(V, x => x.ha)); setResp(l, c, V.map(x => x.n)); l._rep = l._rep || {};
  if (V.length > 1 || (V.length === 1 && ha - asig > 0.009)) l._rep[c] = Object.fromEntries(V.map(x => [norm(x.n), x.ha])); else delete l._rep[c];
  if (!Object.keys(l._rep).length) delete l._rep; return true; }
function alLibre(l, c) { return r2(N(l.ha) - sum(respDe(l, c), n => haParte(l, c, n))); }

function renderAsigDedo(hac, L, cols, ed) {
  const S = alSt(); if (!cols.includes(S.cargo)) S.cargo = cols[0] || ''; const c = S.cargo;
  const PX = new Map(DB.personal.map(p => [norm(p.nombre), p]));
  const base = k => elegiblesCol(hac, k).map(p => p.nombre);
  const lista = k => { const B = base(k), X = alExtras(hac, k).map(x => x.nom), A = uniq(L.flatMap(l => respDe(l, k))); return uniq([...B, ...X, ...A.filter(n => !B.some(b => norm(b) === norm(n)) && !X.some(b => norm(b) === norm(n)))]); };
  const esBase = (k, n) => base(k).some(b => norm(b) === norm(n)), esExtra = (k, n) => alExtras(hac, k).some(x => norm(x.nom) === norm(n));
  const carga = (k, n) => { const lots = [], r = { ha: 0 }; L.forEach(l => { const V = respDe(l, k); if (V.some(v => norm(v) === norm(n))) { lots.push(l.lote + (V.length > 1 || alLibre(l, k) > 0.009 ? '*' : '')); r.ha += haParte(l, k, V.find(v => norm(v) === norm(n))); } }); return { lots, ha: r2(r.ha) }; };
  const libres = k => L.filter(l => alLibre(l, k) > 0.009);
  const ociosos = k => lista(k).filter(n => (esBase(k, n) || esExtra(k, n)) && !carga(k, n).lots.length);
  const origen = (k, n) => { const p = PX.get(norm(n)); if (!p) return 'no registrado en personal'; const oh = hacBase(p.cc) !== hac, oc = !esBase(k, n); return oh || oc ? `${p.subcargo || p.cargo || ''} · ${hacBase(p.cc) || p.cc || ''}` : ''; };
  const auto = k => N(IX.fla.get(hac)?.cargos?.[k]);
  const P = lista(c); if (!S.gen && (!S.sel || !P.some(n => norm(n) === norm(S.sel)))) S.sel = (ociosos(c)[0] || P[0] || '');
  const sel = S.sel, labs = laboresDeCargo(c === 'DESTALLADOR' ? 'DESHOJADOR' : c);
  const pill = n => n ? `<span class="p5n">${n}</span>` : '';
  let h = `<div class="p5tabs" role="tablist">${cols.map(k => { const n = ociosos(k).length + libres(k).length; return `<button role="tab" data-p5c="${esc(k)}" class="${!S.gen && k === c ? 'on' : ''}">${esc(k)}${pill(n)}</button>`; }).join('')}<button data-p5c="__gen" class="gen${S.gen ? ' on' : ''}">📊 Dashboard</button></div>`;
  if (S.gen) { h += alDashboard(hac, L, cols, { lista, carga, libres, ociosos, auto, origen }); return h; }
  const cs = carga(c, sel), fr = libres(c), oc = ociosos(c);
  // valor semana del seleccionado (todos los cargos de la hacienda)
  const filas = cols.map(k => { const x = carga(k, sel); return x.lots.length ? { k, ...x, val: alValSem(k, x.ha, true) } : null; }).filter(Boolean), tot = sum(filas, x => x.val);
  const subSel = PX.get(norm(sel));
  h += `<div class="p5w">
   <nav class="p5nav">
    <section class="p5box"><div class="p5h">LABORES DEL CARGO ${esc(c)}</div>${labs.map(cod => { const t = IX.tar.get(cod); return `<div class="p5lab"><span>${esc(t?.labor || cod)}${cod === alCod(c) ? ' <span class="pill ok" title="labor que se propone en el programa del día">propuesta</span>' : ''}</span><code>${esc(cod)}</code></div>`; }).join('') || '<p class="small muted">Sin labores en Parámetros › Labores por cargo.</p>'}
     <div class="small muted" style="margin-top:4px">${catCargo(c) === 2 ? `Ciclo de ${semCiclo(c)} semanas` : catCargo(c) === 1 ? 'Cada semana' : 'Fija / diaria'}${alCod(c) ? ' · ' + esc(COND_LAB[condLabor(alCod(c))] || '') : ''}${capSem(c) ? ' · capacidad ' + fmt(capSem(c), 1) + ' ha/sem' : ''}</div></section>
    <section class="p5box" id="p5lista"><div class="p5h">${esc(c)} · ${P.length} EN LISTA${auto(c) ? ` · autorizado FLA ${auto(c)}` : ''}</div>
     ${P.map(n => { const x = carga(c, n), o = origen(c, n), idle = !x.lots.length; return `<button class="p5p${norm(n) === norm(sel) ? ' on' : ''}${idle ? ' idle' : ''}${o ? ' out' : ''}" data-p5s="${esc(n)}"><span><b>${esc(n)}</b>${o ? `<i>${esc(o)}</i>` : ''}<small>${idle ? 'Sin lotes asignados' : 'Lotes ' + esc(x.lots.join(', '))}</small></span><span class="p5ha">${idle ? '—' : fmt(x.ha, 2) + ' ha'}</span></button>`; }).join('') || '<p class="small muted">No hay trabajadores de este cargo en la hacienda.</p>'}</section>
    ${ed ? `<section class="p5box"><button class="p5tg" id="p5loan"><span>Añadir otro personal</span><span>${S.loan ? '−' : '+'}</span></button>${S.loan ? `<div class="small muted">Para trabajar como ${esc(c)} en ${esc(hac)}</div>
     <div class="p5seg"><button data-p5src="misma" class="${S.src === 'misma' ? 'on' : ''}">Esta hacienda</button><button data-p5src="otra" class="${S.src === 'otra' ? 'on' : ''}">Otra hacienda</button></div>
     <input type="search" id="p5q" value="${esc(S.q)}" placeholder="${S.src === 'misma' ? 'Nombre o cargo (esta hacienda)' : 'Nombre, hacienda o cargo'}"><div id="p5pool"></div>
     ${alExtras(hac, c).length ? `<div class="p5h" style="margin-top:8px">AÑADIDOS A ${esc(c)}</div>${alExtras(hac, c).map((x, i) => `<div class="p5ad"><div class="row" style="justify-content:space-between;gap:6px"><span><b class="small">${esc(x.nom)}</b><br><i class="small">${esc(origen(c, x.nom) || 'añadido')}</i></span><button class="btn sm" data-p5rm="${i}">Quitar</button></div><div class="p5d">${AL_DIAS.map(d => `<button data-p5d="${i}|${d}" class="${(x.dias || AL_DIAS).includes(d) ? 'on' : ''}">${d}</button>`).join('')}</div></div>`).join('')}` : ''}` : ''}</section>` : ''}
   </nav>
   <main class="p5main">
    ${sel ? `<section class="p5box p5det"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><div class="small muted">Trabajador seleccionado</div><h3 style="margin:2px 0">${esc(sel)}</h3>${origen(c, sel) ? `<div class="small" style="color:var(--warn)">${esc(origen(c, sel))}</div>` : ''}<div class="small">Cargo: <b>${esc(subSel?.subcargo || subSel?.cargo || c)}</b> · Lotes: <b>${esc(cs.lots.join(', ') || 'ninguno en esta labor')}</b></div></div>
      <div class="row" style="gap:18px"><div><div class="small muted">Lotes</div><b class="p5big">${cs.lots.length}</b></div><div><div class="small muted">Hectáreas</div><b class="p5big">${fmt(cs.ha, 2)}</b></div><button class="p5val" id="p5pay"><span class="small">Valor semana ›</span><b class="p5big">${money(tot)}</b></button></div></div>
      ${filas.length ? `<table class="t" style="margin-top:8px"><thead><tr><th>Labor</th><th>Tareas</th><th>Lotes</th><th class="n">Ha</th></tr></thead><tbody>${filas.map(x => `<tr><td><b>${esc(x.k)}</b><div class="small muted">${esBase(x.k, sel) ? 'De su cargo' : 'Tarea extra'}</div></td><td class="small">${laboresDeCargo(x.k === 'DESTALLADOR' ? 'DESHOJADOR' : x.k).map(cd => esc(IX.tar.get(cd)?.labor || cd) + ' ' + esc(cd)).join(' · ')}</td><td class="small">${esc(x.lots.join(', '))}</td><td class="n">${fmt(x.ha, 2)}</td></tr>`).join('')}</tbody></table>` : `<p class="small muted" style="margin-top:8px">Todavía no tiene lotes.${ed ? ' Deslice el dedo (o el mouse) sobre los lotes de abajo para asignarle.' : ''}</p>`}</section>` : ''}
    ${oc.length || fr.length ? `<div class="p5alert">⚠ ${oc.length ? `<a href="#" id="p5goP">${oc.length} trabajador${oc.length > 1 ? 'es' : ''} sin lotes</a>` : ''}${oc.length && fr.length ? ' · ' : ''}${fr.length ? `<a href="#" id="p5goL">${fr.length} lote${fr.length > 1 ? 's' : ''} sin responsable (${fmt(sum(fr, l => alLibre(l, c)), 2)} ha)</a>` : ''}<div class="small muted">${esc(oc.join(', '))}${oc.length && fr.length ? ' · ' : ''}${fr.length ? 'Lotes ' + esc(fr.map(l => l.lote).join(', ')) : ''}</div></div>` : '<div class="p5ok">✓ Todos los lotes tienen responsable y todo el personal tiene lotes.</div>'}
    <section class="p5box" id="p5lotes"><div class="row" style="justify-content:space-between"><div class="p5h">LOTES · ${esc(hac)} · ${esc(c)}</div><div class="p5leg"><span class="lg mio">Del seleccionado</span><span class="lg otro">De otro</span><span class="lg libre">Sin asignar (${fr.length})</span></div></div>
     <div class="p5grid${ed ? '' : ' ro'}" id="p5grid">${L.map(l => { const Pt = alPartes(l, c), split = Pt.length > 1, mio = Pt.some(p => p.n && norm(p.n) === norm(sel));
       if (split) return `<div class="p5lot split" data-lote="${esc(l.lote)}"><div class="p5lh"><b>${esc(l.lote)}</b><span>${fmt(N(l.ha), 2)} ha</span></div><div class="p5parts">${Pt.map((p, i) => `<div class="p5pt ${!p.n ? 'libre' : norm(p.n) === norm(sel) ? 'mio' : 'otro'}" data-key="${esc(l.lote)}~${i}" style="flex:${Math.max(0.3, p.ha)}"><span>${esc(p.n ? p.n.split(' ').slice(0, 2).join(' ') : 'Sin asignar')}</span><small>${fmt(p.ha, 2)}</small></div>`).join('')}</div><small class="p5sec">Sector ${esc(sectorLoteDe(l))}</small></div>`;
       const n = Pt[0]?.n; return `<div class="p5lot ${!n ? 'libre' : mio ? 'mio' : 'otro'}" data-key="${esc(l.lote)}" data-lote="${esc(l.lote)}"><div class="p5lh"><b>${esc(l.lote)}</b><span>${fmt(N(l.ha), 2)} ha</span></div><div class="p5who">${n ? esc(n.split(' ').slice(0, 2).join(' ')) : 'SIN ASIGNAR'}</div><small class="p5sec">Sector ${esc(sectorLoteDe(l))}</small></div>`; }).join('')}</div>
     <p class="small muted" style="margin-top:6px">${ed ? 'Toque o deslice sobre los lotes para asignarlos al trabajador seleccionado; tocar un lote suyo lo libera. <b>Doble toque</b> divide un lote entre varios trabajadores (hasta ' + MAX_RESP + ').' : 'Solo consulta.'} * = lote dividido. Valores según tarifario, frecuencia y condición de pago vigentes.</p></section>
   </main></div>`;
  return h;
}

function alDashboard(hac, L, cols, F) {
  const haT = sum(L, l => N(l.ha)), NL = L.length;
  const R = cols.map(k => { const fr = F.libres(k), haLib = sum(fr, l => alLibre(l, k)), ha = r2(haT - haLib), P = F.lista(k), us = P.filter(n => F.carga(k, n).lots.length).length, au = F.auto(k) || P.length;
    return { k, pct: NL ? Math.round((NL - fr.length) / NL * 100) : 100, us, au, ha, cost: sum(P, n => { const x = F.carga(k, n); return alValSem(k, x.ha, x.lots.length > 0); }), pend: alValSem(k, haLib, false), fr: fr.length, id: F.ociosos(k).length }; });
  const T = { cost: sum(R, r => r.cost), pend: sum(R, r => r.pend), ha: sum(R, r => r.ha), us: sum(R, r => r.us), au: sum(R, r => r.au), fr: sum(R, r => r.fr), id: sum(R, r => r.id) };
  const cov = NL && cols.length ? Math.round(sum(R, r => NL - r.fr) / (NL * cols.length) * 100) : 100;
  const W = new Map(); cols.forEach(k => F.lista(k).forEach(n => { const x = F.carga(k, n); if (!x.lots.length) return; const v = alValSem(k, x.ha, true); const w = W.get(norm(n)) || { n, k, v: 0 }; w.v += v; W.set(norm(n), w); }));
  const top = [...W.values()].sort((a, b) => b.v - a.v), mx = top[0]?.v || 1;
  const ext = uniq(cols.flatMap(k => F.lista(k).filter(n => F.origen(k, n)).map(n => k + '|' + n))).map(s => { const [k, n] = s.split('|'), x = F.carga(k, n); return { k, n, o: F.origen(k, n), v: alValSem(k, x.ha, x.lots.length > 0), con: x.lots.length > 0 }; });
  const extV = sum(ext, x => x.v), wo = opInfo(IC.fecha || todayIso());
  return `<section class="p5box"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Dashboard · ${esc(hac)} · ${esc(sectorDe(hac) || '')}</h3><span class="small muted">Semana ${wo.semana} · todos los cargos · ${NL} lotes · ${fmt(haT, 2)} ha · tarifario vigente</span></div>
   <div class="p5h" style="margin-top:10px">ASIGNACIÓN</div>
   <div class="kpis"><div class="kpi"><div class="l">Cobertura de lotes</div><div class="v">${cov}%</div><div class="p5bar"><i style="width:${cov}%"></i></div></div><div class="kpi"><div class="l">Personal con lotes vs autorizado</div><div class="v">${T.us} / ${T.au}</div><div class="p5bar"><i style="width:${T.au ? Math.min(100, T.us / T.au * 100) : 0}%"></i></div></div><div class="kpi"><div class="l">Lotes sin responsable</div><div class="v" style="color:${T.fr ? 'var(--crit)' : 'inherit'}">${T.fr}</div><div class="small muted">sumando todos los cargos</div></div><div class="kpi"><div class="l">Trabajadores sin lotes</div><div class="v" style="color:${T.id ? 'var(--crit)' : 'inherit'}">${T.id}</div><div class="small muted">${ext.length} de otro cargo u otra hacienda</div></div></div>
   <div class="p5h" style="margin-top:10px">COSTO PROYECTADO DE LA SEMANA</div>
   <div class="kpis"><div class="kpi"><div class="l">Ya reportado (lotes asignados)</div><div class="v" style="color:var(--good)">${money(T.cost)}</div><div class="p5bar"><i style="width:${T.cost + T.pend ? T.cost / (T.cost + T.pend) * 100 : 0}%"></i></div><div class="small">Por reportar: <b style="color:var(--warn)">${money(T.pend)}</b> · Total al completar: <b>${money(T.cost + T.pend)}</b></div></div><div class="kpi"><div class="l">Costo por hectárea</div><div class="v">${money(T.ha ? T.cost / T.ha : 0)}</div><div class="small muted">${fmt(T.ha, 2)} ha-labor asignadas</div></div><div class="kpi"><div class="l">Promedio por trabajador</div><div class="v">${money(top.length ? T.cost / top.length : 0)}</div><div class="small muted">${top.length} trabajadores con lotes</div></div><div class="kpi"><div class="l">Personal de otro cargo / hacienda</div><div class="v">${money(extV)}</div><div class="small muted">${T.cost ? Math.round(extV / T.cost * 100) : 0}% del costo reportado</div></div></div>
   <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>Cargo</th><th>Cumplimiento</th><th>Personal</th><th class="n">Ha asignadas</th><th class="n">Costo reportado</th><th class="n">Por reportar</th><th class="n">Lotes sin resp.</th><th class="n">Sin lotes</th><th></th></tr></thead><tbody>
    ${R.map(r => `<tr class="p5go" data-p5c="${esc(r.k)}" title="Ir a ${esc(r.k)}"><td><b>${esc(r.k)}</b></td><td><span class="p5bar sm"><i style="width:${r.pct}%"></i></span> <b style="color:${r.pct === 100 ? 'var(--good)' : 'var(--warn)'}">${r.pct}%</b></td><td><span class="p5bar sm"><i style="width:${r.au ? Math.min(100, r.us / r.au * 100) : 0}%"></i></span> ${r.us}/${r.au}</td><td class="n">${fmt(r.ha, 2)}</td><td class="n"><b style="color:var(--good)">${money(r.cost)}</b></td><td class="n" style="color:${r.pend > 0.005 ? 'var(--warn)' : 'inherit'}">${money(r.pend)}</td><td class="n" style="color:${r.fr ? 'var(--crit)' : 'inherit'}">${r.fr}</td><td class="n" style="color:${r.id ? 'var(--crit)' : 'inherit'}">${r.id}</td><td>›</td></tr>`).join('')}
    </tbody><tfoot><tr><td>Total hacienda</td><td>${cov}%</td><td>${T.us}/${T.au}</td><td class="n">${fmt(T.ha, 2)}</td><td class="n">${money(T.cost)}</td><td class="n">${money(T.pend)}</td><td class="n">${T.fr}</td><td class="n">${T.id}</td><td></td></tr></tfoot></table></div>
   <div class="p5two"><div class="p5box"><b>Trabajadores con mayor valor en la semana</b>${top.slice(0, 5).map(w => `<div class="p5top"><span><b>${esc(w.n)}</b><small>${esc(w.k)}</small></span><span class="p5bar"><i style="width:${w.v / mx * 100}%"></i></span><b>${money(w.v)}</b></div>`).join('') || '<p class="small muted">Sin lotes asignados.</p>'}</div>
    <div class="p5box"><b>Personal de otro cargo u otra hacienda en uso</b>${ext.map(x => `<div class="p5top"><span><b>${esc(x.n)}</b><small>${esc(x.k)} · ${esc(x.o)}</small></span><span class="small" style="color:${x.con ? 'var(--good)' : 'var(--warn)'}">${x.con ? 'Con lotes' : 'Sin lotes asignados'}</span><b>${money(x.v)}</b></div>`).join('') || '<p class="small muted">No hay personal de otro cargo u otra hacienda añadido.</p>'}</div></div>
   <p class="small muted">Toque un cargo para ir a corregir su asignación. «Por reportar» es lo que costarán las hectáreas que aún no tienen responsable. Costo semanal = ha a reportar por semana (según frecuencia y condición de pago) × tarifa pagada de la labor propuesta del cargo.</p></section>`;
}

function bindAsigDedo(hac, L, cols, ed, rr) {
  const S = alSt(), c = S.cargo, sel = S.sel, root = $('#p5');
  root.querySelectorAll('[data-p5c]').forEach(b => b.onclick = () => { const k = b.dataset.p5c; if (k === '__gen') S.gen = true; else { S.gen = false; S.cargo = k; S.sel = ''; } rr(); });
  if (S.gen) return;
  root.querySelectorAll('[data-p5s]').forEach(b => b.onclick = () => { S.sel = b.dataset.p5s; rr(); });
  const go = id => { const e = root.querySelector(id); e && e.scrollIntoView({ behavior: 'smooth', block: 'center' }); e && e.classList.add('p5flash'); setTimeout(() => e && e.classList.remove('p5flash'), 2500); };
  const gP = root.querySelector('#p5goP'), gL = root.querySelector('#p5goL'); if (gP) gP.onclick = e => { e.preventDefault(); go('#p5lista'); }; if (gL) gL.onclick = e => { e.preventDefault(); go('#p5grid'); };
  const pay = root.querySelector('#p5pay'); if (pay) pay.onclick = () => alPagoModal(hac, L, cols, sel);
  if (!ed) return;
  // añadir otro personal
  const lo = root.querySelector('#p5loan'); if (lo) lo.onclick = () => { S.loan = !S.loan; rr(); };
  root.querySelectorAll('[data-p5src]').forEach(b => b.onclick = () => { S.src = b.dataset.p5src; S.q = ''; rr(); });
  const X = () => { DB.config.asigExtra = DB.config.asigExtra || {}; DB.config.asigExtra[hac] = DB.config.asigExtra[hac] || {}; return (DB.config.asigExtra[hac][c] = DB.config.asigExtra[hac][c] || []); };
  const pool = () => { const box = root.querySelector('#p5pool'); if (!box) return; const q = norm(S.q || ''), ya = new Set([...elegiblesCol(hac, c).map(p => norm(p.nombre)), ...alExtras(hac, c).map(x => norm(x.nom))]);
    const R = DB.personal.filter(p => esPersonalCampo(p) && !ya.has(norm(p.nombre)) && (S.src === 'misma' ? hacBase(p.cc) === hac : hacBase(p.cc) !== hac) && (!q || q.split(/\s+/).every(w => norm(`${p.nombre} ${p.subcargo || ''} ${p.cargo || ''} ${p.cc || ''} ${sectorDe(hacBase(p.cc)) || ''}`).includes(w)))).slice(0, 8);
    box.innerHTML = R.map(p => `<div class="p5pool"><span><b class="small">${esc(p.nombre)}</b><br><i class="small">${esc(p.subcargo || p.cargo || '')} · ${esc(hacBase(p.cc) || '')}${S.src === 'otra' ? ' · ' + esc(sectorDe(hacBase(p.cc)) || '') : ''}</i></span><button class="btn sm" data-p5add="${esc(p.nombre)}">Añadir</button></div>`).join('') || '<p class="small muted">Nadie coincide con la búsqueda.</p>';
    box.querySelectorAll('[data-p5add]').forEach(b => b.onclick = () => { const n = b.dataset.p5add; X().push({ nom: n, ced: PXc(n), dias: [...AL_DIAS], u: USR?.usuario || '', ts: new Date().toISOString() }); audit('Personal añadido a cargo de campo', `${hac} · ${c} · ${n}`); save(); S.sel = n; S.q = ''; toast(`${n.split(' ').slice(0, 2).join(' ')} añadido como ${c}`); rr(); }); };
  const PXc = n => DB.personal.find(p => norm(p.nombre) === norm(n))?.cedula || '';
  const q = root.querySelector('#p5q'); if (q) { q.oninput = () => { S.q = q.value; pool(); }; pool(); }
  root.querySelectorAll('[data-p5d]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.p5d.split('|'), x = X()[+i]; if (!x) return; const D = x.dias || [...AL_DIAS]; x.dias = D.includes(d) ? D.filter(z => z !== d) : AL_DIAS.filter(z => D.includes(z) || z === d); save(); rr(); });
  root.querySelectorAll('[data-p5rm]').forEach(b => b.onclick = async () => { const A = X(), x = A[+b.dataset.p5rm]; if (!x) return; const mis = L.filter(l => respDe(l, c).some(v => norm(v) === norm(x.nom)));
    if (mis.length && !await confirmar(`${x.nom} tiene ${mis.length} lote(s) como ${c} (${mis.map(l => l.lote).join(', ')}). Al quitarlo esos lotes quedan sin asignar. ¿Continuar?`)) return;
    mis.forEach(l => alEscribir(l, c, alPartes(l, c).map(p => p.n && norm(p.n) === norm(x.nom) ? { n: null, ha: p.ha } : p))); A.splice(+b.dataset.p5rm, 1);
    audit('Personal quitado de cargo de campo', `${hac} · ${c} · ${x.nom}${mis.length ? ' · libera lotes ' + mis.map(l => l.lote).join(',') : ''}`); save(); if (norm(S.sel) === norm(x.nom)) S.sel = ''; rr(); });
  // asignar con el dedo
  const grid = root.querySelector('#p5grid'); if (!grid || !sel) return;
  let drag = null, last = null, tmr = null;
  const keyAt = el => el?.closest?.('[data-key]')?.dataset.key || null;
  const mark = () => grid.querySelectorAll('[data-key]').forEach(e => e.classList.toggle('drag', !!drag && drag.includes(e.dataset.key)));
  const aplicar = keys => { const single = keys.length === 1, cambios = [];
    keys.forEach(key => { const [lote, ix] = key.split('~'), l = L.find(x => String(x.lote) === lote); if (!l) return; const Pt = alPartes(l, c);
      if (ix == null) { if (Pt.length > 1) return; const ant = Pt[0]?.n; const nuevo = single && ant && norm(ant) === norm(sel) ? [] : [{ n: sel, ha: N(l.ha) }]; if (alEscribir(l, c, nuevo)) cambios.push(`${lote}: ${ant || '—'} → ${nuevo[0]?.n || '—'}`); }
      else { const p = Pt[+ix]; if (!p) return; const ant = p.n; p.n = single && ant && norm(ant) === norm(sel) ? null : sel; if (alEscribir(l, c, Pt)) cambios.push(`${lote} parte ${+ix + 1}: ${ant || '—'} → ${p.n || '—'}`); } });
    if (!cambios.length) return rr(); audit('Lotes asignados', `${hac} · ${c} · ${cambios.join('; ')}`); save();
    const x = (() => { let ha = 0; L.forEach(l => { const V = respDe(l, c), v = V.find(z => norm(z) === norm(sel)); if (v) ha += haParte(l, c, v); }); return ha; })(), w = x / semCiclo(c), cap = capSem(c);
    if (cap && w > cap * 1.05) toast(`⚠ ${sel.split(' ').slice(0, 2).join(' ')} queda con ${fmt(w, 2)} ha/semana (capacidad ${fmt(cap, 1)})`, 5000); else toast(cambios.length === 1 ? `Lote ${cambios[0]}` : `${cambios.length} lotes actualizados`);
    rr(); };
  grid.addEventListener('pointerdown', e => { const key = keyAt(e.target); if (!key) return; e.preventDefault(); const lote = key.split('~')[0], now = Date.now();
    if (last && last.lote === lote && now - last.t < 400) { clearTimeout(tmr); drag = null; last = null; mark(); alDividirModal(hac, L, c, lote, rr); return; }
    last = { lote, t: now }; drag = [key]; mark(); try { grid.setPointerCapture(e.pointerId); } catch (x) { } });
  grid.addEventListener('pointermove', e => { if (!drag) return; const key = keyAt(document.elementFromPoint(e.clientX, e.clientY)); if (key && !drag.includes(key)) { drag.push(key); mark(); } });
  const fin = () => { if (!drag) return; const keys = drag; drag = null; if (keys.length > 1) { last = null; mark(); aplicar(keys); } else { tmr = setTimeout(() => { mark(); aplicar(keys); }, 380); } }; grid.addEventListener('pointerup', fin); grid.addEventListener('pointercancel', fin);
}

function alDividirModal(hac, L, c, lote, rr) {
  const l = L.find(x => String(x.lote) === lote); if (!l) return; const ha = N(l.ha), S = alSt();
  let Pt = alPartes(l, c).map(p => ({ ...p })); if (!Pt.length) Pt = [{ n: null, ha }];
  const gente = () => uniq([...elegiblesCol(hac, c).map(p => p.nombre), ...alExtras(hac, c).map(x => x.nom), ...Pt.filter(p => p.n).map(p => p.n)]);
  const draw = () => { const tot = r2(sum(Pt, p => N(p.ha))), dif = r2(ha - tot);
    $('#p5dv').innerHTML = Pt.map((p, i) => `<div class="row" style="gap:6px;margin:4px 0;align-items:center"><b class="small" style="width:52px">Parte ${i + 1}</b><select data-dn="${i}" style="flex:1">${opt('', '— sin asignar —', !p.n)}${gente().map(n => opt(n, n, p.n && norm(p.n) === norm(n))).join('')}</select><input type="number" step="0.01" min="0" data-dh="${i}" value="${p.ha}" style="width:90px"> ha${Pt.length > 1 ? `<button class="btn sm" data-dx="${i}">Quitar</button>` : ''}</div>`).join('')
      + `<p class="small" style="color:${Math.abs(dif) < 0.01 && Pt.length > 1 ? 'var(--good)' : 'var(--warn)'}">${Pt.length < 2 ? 'El lote no está dividido. Toque «+ Agregar división».' : Math.abs(dif) < 0.01 ? `División completa: ${fmt(tot, 2)} de ${fmt(ha, 2)} ha` : dif > 0 ? `Faltan ${fmt(dif, 2)} ha por repartir (quedan sin asignar)` : `Se pasa por ${fmt(-dif, 2)} ha`}</p>`;
    $$('#p5dv [data-dn]').forEach(s => s.onchange = () => { Pt[+s.dataset.dn].n = s.value || null; draw(); });
    $$('#p5dv [data-dh]').forEach(s => s.onchange = () => { Pt[+s.dataset.dh].ha = Math.max(0, r2(N(s.value))); draw(); });
    $$('#p5dv [data-dx]').forEach(b => b.onclick = () => { const i = +b.dataset.dx, [g] = Pt.splice(i, 1); const j = Math.max(0, i - 1); if (Pt[j]) Pt[j].ha = r2(N(Pt[j].ha) + N(g.ha)); draw(); }); };
  modal(`<h3>✂ Dividir lote ${esc(lote)} · ${fmt(ha, 2)} ha · ${esc(c)}</h3><p class="sub">Reparta las hectáreas del lote entre los trabajadores (hasta ${MAX_RESP}). Lo que no se asigne queda «sin asignar». Después puede asignar cada parte deslizando el dedo sobre ella, igual que un lote.</p>
   <div id="p5dv"></div><div class="row" style="gap:6px;margin-top:8px"><button class="btn" id="p5dAdd">＋ Agregar división</button><span style="flex:1"></span><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn pri" id="p5dOk">Listo</button></div>`, () => {
    draw();
    $('#p5dAdd').onclick = () => { let b = 0; Pt.forEach((p, i) => { if (N(p.ha) > N(Pt[b].ha)) b = i; }); const half = r2(N(Pt[b].ha) / 2); Pt[b].ha = r2(N(Pt[b].ha) - half); Pt.push({ n: null, ha: half }); draw(); };
    $('#p5dOk').onclick = () => { const tot = r2(sum(Pt, p => N(p.ha))); if (tot - ha > 0.009) return toast(`La suma (${fmt(tot, 2)}) pasa el área del lote (${fmt(ha, 2)} ha)`);
      const P2 = Pt.filter(p => N(p.ha) > 0); if (!alEscribir(l, c, P2)) return;
      audit('Reparto de lote', `${hac} · lote ${lote} · ${c}: ${P2.map(p => (p.n || 'sin asignar').split(' ')[0] + ' ' + fmt(p.ha, 2)).join(', ')}`); save(); closeModal(); toast(`Lote ${lote} dividido`); rr(); }; });
}

function alPagoModal(hac, L, cols, sel) {
  let tot = 0;
  const filas = cols.map(k => { let ha = 0; const lots = []; L.forEach(l => { const V = respDe(l, k), v = V.find(z => norm(z) === norm(sel)); if (v) { ha += haParte(l, k, v); lots.push(l.lote); } }); if (!lots.length) return '';
    const cod = alCod(k), t = IX.tar.get(cod), hs = alHaSem(k, ha), v = alValSem(k, ha, true); tot += v;
    return `<tr><td><b>${esc(k)}</b><div class="small muted">${esc(t?.labor || '—')} ${esc(cod || '')}</div></td><td class="small">${esc(lots.join(', '))}</td><td class="n">${fmt(ha, 2)}</td><td class="small">${alPorHa(k) ? `${condLabor(cod) === 'C' ? '÷ ' + semCiclo(k) + ' sem' : vueltasLabor(cod) > 1 ? '× 2 vueltas' : '× 1'} = <b>${fmt(hs, 2)}</b> ha/sem` : '6 jornales'}</td><td class="n">${fmt(alPorHa(k) ? tarEf(cod) : N(t?.jornal), 3)}</td><td class="n"><b>${money(v)}</b></td></tr>`; }).join('');
  modal(`<h3>Detalle del valor a pagar en la semana · ${esc(sel)}</h3><div class="tw"><table class="t"><thead><tr><th>Labor</th><th>Lotes</th><th class="n">Ha</th><th>A reportar</th><th class="n">Tarifa pagada</th><th class="n">Valor</th></tr></thead><tbody>${filas || '<tr><td colspan="6" class="muted">Sin lotes asignados.</td></tr>'}</tbody><tfoot><tr><td colspan="5">Total proyectado</td><td class="n">${money(tot)}</td></tr></tfoot></table></div>
   <p class="small muted">Labor propuesta de cada cargo (Parámetros › Programa de campo), tarifa del tarifario vigente con la condición de pago (2 vueltas = ½ tarifa) y la frecuencia del cargo. Es una proyección: lo que se paga sale de las labores registradas en el programa del día.</p><div class="row"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
}
