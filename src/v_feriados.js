/* =====================================================================
   FERIADOS DE LA EMPRESA (Parámetros › Calendario de pagos)
   Nacionales con su día de descanso oficial (calendario del Viceministerio de Turismo)
   + locales y de la empresa (DB.config.feriados: { fecha: { n, t } | { off } }).
   Definen los días hábiles de cada corte, base de la movilización diaria.
   ===================================================================== */
const FERIADOS_NAC = [['2026-01-01', 'Año Nuevo'], ['2026-02-16', 'Carnaval'], ['2026-02-17', 'Carnaval'], ['2026-04-03', 'Viernes Santo'], ['2026-05-01', 'Día del Trabajo'], ['2026-05-25', 'Batalla de Pichincha (24 de mayo)'], ['2026-08-10', 'Primer Grito de Independencia'], ['2026-10-09', 'Independencia de Guayaquil'], ['2026-11-02', 'Día de los Difuntos'], ['2026-11-03', 'Independencia de Cuenca'], ['2026-12-25', 'Navidad'],
  ['2027-01-01', 'Año Nuevo'], ['2027-02-08', 'Carnaval'], ['2027-02-09', 'Carnaval'], ['2027-03-26', 'Viernes Santo'], ['2027-04-30', 'Día del Trabajo (1 de mayo)'], ['2027-05-24', 'Batalla de Pichincha'], ['2027-08-09', 'Primer Grito de Independencia (10 de agosto)'], ['2027-10-08', 'Independencia de Guayaquil (9 de octubre)'], ['2027-11-01', 'Difuntos e Independencia de Cuenca'], ['2027-11-02', 'Difuntos e Independencia de Cuenca'], ['2027-12-25', 'Navidad']];
/* todos los feriados entre dos fechas; off = la empresa labora ese día */
function feriadosEntre(ini, fin) {
  const C = DB.config.feriados || {}, M = new Map(FERIADOS_NAC.map(([f, n]) => [f, { f, n, t: 'Nacional', nac: true }]));
  for (const [f, x] of Object.entries(C)) { if (!x) continue; const b = M.get(f); if (b) { b.off = !!x.off; b.mv = x.mv; } else if (!x.off) M.set(f, { f, n: x.n || 'Feriado', t: x.t || 'Local', de: x.de }); }
  return [...M.values()].filter(x => x.f >= ini && x.f <= fin).sort((a, b) => a.f.localeCompare(b.f));
}
const esHabil = f => { const d = isoDow(f); return d > 0 && d < 6; };
const memoHab = new Map();
/* Días de lunes a viernes del corte del mes, sin feriados */
function habilesCorte(anio, m) {
  const c = cortesDe(anio).find(x => x.m === m), a = c && weekRange(anio, c.sIni), b = c && weekRange(anio, c.sFin); if (!a || !b) return { ini: '', fin: '', bruto: 0, fer: [], dias: [], n: 0 };
  const F = feriadosEntre(a.ini, b.fin), k = a.ini + b.fin + F.map(x => x.f + (x.off ? 0 : 1)).join(); if (memoHab.has(k)) return memoHab.get(k);
  const no = new Set(F.filter(x => !x.off).map(x => x.f)), L = []; for (let f = a.ini; f <= b.fin; f = addDays(f, 1)) if (esHabil(f)) L.push(f);
  const dias = L.filter(f => !no.has(f)), o = { ini: a.ini, fin: b.fin, sIni: c.sIni, sFin: c.sFin, bruto: L.length, fer: F.filter(x => !x.off && esHabil(x.f)), dias, n: dias.length }; memoHab.set(k, o); return o;
}
/* ---------- cambios: registrar, quitar o trasladar un festivo ---------- */
function feQuitar(c, f) { const x = c[f]; delete c[f]; if (x?.de) delete c[x.de]; if (x?.mv) delete c[x.mv]; } // un traslado se deshace completo: el festivo vuelve a su fecha
function feTrasladar(c, f, a) { const x = feriadosEntre(f, f)[0], de = x.nac ? f : x.de; feQuitar(c, f); if (a === de) return; c[a] = { n: x.n, t: x.nac ? 'Trasladado' : x.t, ...(de ? { de } : {}) }; if (de) c[de] = { off: true, mv: a }; }
/* Los días hábiles se leen siempre del calendario. Si la movilización de un corte abierto ya estaba en el rol, su valor se corrige aquí mismo; los meses cerrados no cambian. */
function guardarFeriados(cambia, txt, fechas) {
  const c = { ...(DB.config.feriados || {}) }, antes = new Set(Object.keys(c)); cambia(c); DB.config.feriados = c; audit('Feriados de la empresa', txt);
  const cortes = new Map(); for (const f of new Set([...fechas, ...Object.keys(c).filter(k => !antes.has(k)), ...[...antes].filter(k => !(k in c))])) { const o = opInfo(f), r = cortesDe(o.anio).find(x => o.semana >= x.sIni && o.semana <= x.sFin); if (r) cortes.set(mesK(o.anio, r.m), [o.anio, r.m]); }
  const hecho = [], cerr = []; for (const [k, [a, m]] of cortes) { const per = perRub(a, m, 'ADMINISTRATIVA'), L = DB.movimientos.filter(x => x.per === per && x.src === 'MOVI' && !x.man), e = estadoRub(a, m, 'ADMINISTRATIVA'); if (e.bloq || e.aviso) { cerr.push(MESES[m - 1]); continue; } if (!L.length) continue;
    const A = ausenciasMov(a, m); let n = 0; for (const x of L) { const p = IX.pByCed.get(x.ced); if (!p) continue; const g = calcMov(p, a, m, A); if (!esDiaria(g.c) || Math.abs(g.valor - N(x.valor)) < 0.005) continue; x.valor = g.valor; x.obs = `${MOV_COND.find(y => y.v === g.c).l}: ${g.dias} días × $${fmt(g.v)}`; n++; } if (n) { hecho.push(`${MESES[m - 1]}: ${n} persona(s)`); audit('Movilización ajustada por festivo', `${k} · ${n} persona(s) · ${habilesCorte(a, m).n} días hábiles`); } }
  save(); toast(hecho.length ? 'Movilización actualizada en el rol · ' + hecho.join(' · ') : cerr.length ? `Festivo guardado. ${cerr.join(', ')} está cerrado: su pago no cambia` : 'Festivo guardado: días hábiles actualizados', 4500);
}
const DIA_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function feriadosHTML(anio, puede) {
  const nW = weeksOfYear(anio), ini = weekRange(anio, 1).ini, fin = weekRange(anio, nW).fin, L = feriadosEntre(ini, fin), hoy = todayIso(), nac = L.some(x => x.nac);
  return `<div class="card feCard"><h3>Feriados ${anio}</h3><p class="small muted">Los marcados no se laboran y se descuentan de los días hábiles de cada corte.</p>${nac ? '' : `<div class="warnbox">Registre los feriados oficiales de ${anio}: el sistema trae los de 2026 y 2027.</div>`}
   <div class="feL">${L.map(x => `<div class="feI${x.off ? ' off' : ''}${x.f < hoy ? ' pas' : ''}">${x.nac ? `<input type="checkbox" data-feo="${x.f}" ${x.off ? '' : 'checked'} ${puede ? '' : 'disabled'} aria-label="No se labora: ${esc(x.n)} ${fmtDate(x.f)}">` : `<button class="btn sm dan" data-fex="${x.f}" title="Quitar" ${puede ? '' : 'disabled'}>✕</button>`}<b>${DIA_C[isoDow(x.f)]} ${fmtDate(x.f)}</b><span>${esc(x.n)}${x.nac ? '' : ` <i>${esc(x.t)}</i>`}${x.off ? x.mv ? ` · trasladado al ${fmtDate(x.mv)}` : ' · se labora' : x.de ? ` · era el ${fmtDate(x.de)}` : esHabil(x.f) ? '' : ' · fin de semana'}</span></div>`).join('') || '<p class="small muted">Sin feriados registrados.</p>'}</div>
   ${puede ? `<div class="feN"><label class="f">Fecha<input type="date" id="feF" min="${ini}" max="${fin}"></label><label class="f">Tipo<select id="feT"><option>Local</option><option>Empresa</option></select></label><label class="f w2">Motivo<input type="text" id="feM" placeholder="Ej.: cantonización"></label><button class="btn" id="feA">＋ Añadir</button></div>` : ''}</div>`;
}
function feriadosBind(B, re) {
  const set = (f, x, t) => { guardarFeriados(c => { feQuitar(c, f); if (x) c[f] = x; }, `${f} · ${t}`, [f]); re(); };
  $$('[data-feo]', B).forEach(i => i.onchange = () => set(i.dataset.feo, i.checked ? null : { off: true }, i.checked ? 'no se labora' : 'se labora'));
  $$('[data-fex]', B).forEach(b => b.onclick = async () => { const f = b.dataset.fex; if (await confirmar(`¿Quitar el feriado del ${fmtDate(f)}?`)) set(f, null, 'retirado'); });
  if ($('#feA', B)) $('#feA', B).onclick = () => { const f = $('#feF', B).value, n = $('#feM', B).value.trim(); if (!f || !n) return toast('Indique la fecha y el motivo'); const nW = weeksOfYear(CTX.anio); if (f < weekRange(CTX.anio, 1).ini || f > weekRange(CTX.anio, nW).fin) return toast('La fecha está fuera del calendario ' + CTX.anio); if (feriadosEntre(f, f).length) return toast('Ese día ya está registrado como feriado'); set(f, { n, t: $('#feT', B).value }, n); };
}
/* cuenta del corte para las tarjetas del calendario: lunes a viernes − festivos = días hábiles */
function habilesHTML(anio, m) { const h = habilesCorte(anio, m); return `<div class="cpR cpHb">${h.bruto} de lun. a vie.${h.fer.length ? ` − ${h.fer.length} festivo${h.fer.length > 1 ? 's' : ''}` : ''} = <b>${h.n} días hábiles</b></div>${h.fer.length ? `<div class="cpF">${h.fer.map(x => `<div><b>${DIA_C[isoDow(x.f)]} ${fmtDate(x.f).slice(0, 5)}</b> ${esc(x.n)}</div>`).join('')}</div>` : ''}`; }
/* Corte día por día: se marcan aquí los festivos o días de descanso y se ve cuántos días quedan hábiles */
function abrirCorte(anio, m, puede, re) {
  let sel = '';
  const aplica = (fn, t, fs) => { guardarFeriados(fn, t, fs); sel = ''; re(); pinta(); }, guarda = (f, x, t) => aplica(c => { feQuitar(c, f); if (x) c[f] = x; }, `${f} · ${t}`, [f]);
  const tras = `<span class="row" style="align-items:flex-end"><label class="f">Trasladar al<input type="date" id="fcF"></label><button class="btn" id="fcG">Trasladar</button></span>`;
  const detalle = () => { if (!sel) return `<p class="small muted">${puede ? 'Pulse un día verde para registrar un festivo local o de la empresa. Pulse uno rojo para trasladarlo, quitarlo o indicar que sí se labora.' : 'Solo consulta.'}</p>`; const x = feriadosEntre(sel, sel)[0], d = `<b>${DIA_L[isoDow(sel)]} ${fmtDate(sel)}</b>`;
    if (x?.nac) return `<div class="row">${d}<span>${esc(x.n)} · ${x.off ? x.mv ? `trasladado al ${fmtDate(x.mv)}` : 'la empresa labora este día' : 'no se labora'}</span><button class="btn pri" id="fcN">${x.off ? 'Volver a su fecha' : 'La empresa sí labora este día'}</button>${x.off ? '' : tras}</div>`;
    if (x) return `<div class="row">${d}<span>${esc(x.n)} (${x.de ? 'era el ' + fmtDate(x.de) : esc(x.t)})</span><button class="btn dan" id="fcQ">${x.de ? 'Volver a su fecha' : 'Quitar festivo'}</button>${tras}</div>`;
    return `<div class="row" style="align-items:flex-end">${d}<label class="f w2">Motivo<input type="text" id="fcM" placeholder="Ej.: cantonización, día libre de la empresa"></label><label class="f">Tipo<select id="fcT"><option>Local</option><option>Empresa</option></select></label><button class="btn pri" id="fcA">Registrar festivo</button></div>${esHabil(sel) ? '' : '<p class="small muted">Es fin de semana: queda registrado, pero no cambia los días hábiles.</p>'}`; };
  const pinta = () => { const h = habilesCorte(anio, m), man = DB.movMes?.[mesK(anio, m)]?.d, F = new Map(feriadosEntre(h.ini, h.fin).map(x => [x.f, x])), T = movTar(), filas = [];
    for (let s = h.sIni; s <= h.sFin; s++) { const w = weekRange(anio, s), D = Array.from({ length: 7 }, (_, i) => addDays(w.ini, i)); filas.push(`<tr><th scope="row">S${s}</th>${D.map(f => { const x = F.get(f), fe = x && !x.off, c = fe ? 'fe' : esHabil(f) ? 'ha' : 'fs'; return `<td class="${c}${f === sel ? ' sel' : ''}"><button type="button" data-fcd="${f}" ${puede ? '' : 'disabled'} aria-label="${DIA_L[isoDow(f)]} ${fmtDate(f)}${x ? ', ' + esc(x.n) : ''}"><b>${fmtDate(f).slice(0, 5)}</b>${x ? `<i>${esc(x.n)}${x.off ? x.mv ? ` → ${fmtDate(x.mv).slice(0, 5)}` : ' (se labora)' : ''}</i>` : ''}</button></td>`; }).join('')}<td class="tot">${D.filter(f => h.dias.includes(f)).length}</td></tr>`); }
    const b = $('#fcB'); b.innerHTML = `<h3>${MESES[m - 1]} ${anio} · días hábiles del corte</h3><p class="sub">Corte del ${fmtDate(h.ini)} al ${fmtDate(h.fin)} (S${h.sIni}–S${h.sFin}).</p>
      <div class="fcS">${h.bruto} de lunes a viernes − ${h.fer.length} festivo${h.fer.length === 1 ? '' : 's'} = <b>${h.n} días hábiles</b><span>Movilización por persona: local ${money(h.n * T.LOCAL)} · provincial ${money(h.n * T.PROVINCIAL)}, antes de vacaciones y permisos.</span></div>${man != null ? `<div class="warnbox">La movilización de este mes usa <b>${man} días escritos a mano</b>, no los del calendario.${puede ? ' <button class="btn sm" id="fcU">Usar los del calendario</button>' : ''}</div>` : ''}
      <div class="tw"><table class="fcT"><thead><tr><th></th>${DIAS3.map(d => `<th>${d}</th>`).join('')}<th>Hábiles</th></tr></thead><tbody>${filas.join('')}</tbody></table></div>
      <div class="fcL"><span><i class="ha"></i>Se labora</span><span><i class="fe"></i>Festivo o descanso</span><span><i class="fs"></i>Fin de semana</span></div><div class="fcD">${detalle()}</div>
      <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn" id="fcX">Cerrar</button></div>`;
    $('#fcX').onclick = closeModal; $$('[data-fcd]', b).forEach(x => x.onclick = () => { sel = x.dataset.fcd; pinta(); $('#fcM')?.focus(); });
    if ($('#fcN')) $('#fcN').onclick = () => { const x = feriadosEntre(sel, sel)[0]; guarda(sel, x.off ? null : { off: true }, x.off ? 'no se labora' : 'se labora'); };
    if ($('#fcU')) $('#fcU').onclick = () => { delete DB.movMes[mesK(anio, m)].d; aplica(() => { }, `${mesK(anio, m)} · días del calendario`, [h.ini]); };
    if ($('#fcG')) $('#fcG').onclick = () => { const f = sel, a = $('#fcF').value, x = feriadosEntre(f, f)[0]; if (!a || a === f) return toast('Elija la nueva fecha'); if (!opInfo(a)?.anio) return toast('Esa fecha está fuera del calendario'); if (a !== x.de && feriadosEntre(a, a).some(y => !y.off || y.nac)) return toast('Ese día ya está registrado como festivo'); aplica(c => feTrasladar(c, f, a), `${x.n}: del ${f} al ${a}`, [f, a]); };
    if ($('#fcQ')) $('#fcQ').onclick = () => guarda(sel, null, 'retirado');
    if ($('#fcA')) $('#fcA').onclick = () => { const n = $('#fcM').value.trim(); if (!n) return toast('Escriba el motivo'); guarda(sel, { n, t: $('#fcT').value }, n); }; };
  modal('<div id="fcB"></div>', pinta);
}
