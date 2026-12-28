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
  for (const [f, x] of Object.entries(C)) { if (!x) continue; const b = M.get(f); if (b) b.off = !!x.off; else if (!x.off) M.set(f, { f, n: x.n || 'Feriado', t: x.t || 'Local' }); }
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
const DIA_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function feriadosHTML(anio, puede) {
  const nW = weeksOfYear(anio), ini = weekRange(anio, 1).ini, fin = weekRange(anio, nW).fin, L = feriadosEntre(ini, fin), hoy = todayIso(), nac = L.some(x => x.nac);
  return `<div class="card feCard"><h3>Feriados ${anio}</h3><p class="small muted">Los marcados no se laboran y se descuentan de los días hábiles de cada corte.</p>${nac ? '' : `<div class="warnbox">Registre los feriados oficiales de ${anio}: el sistema trae los de 2026 y 2027.</div>`}
   <div class="feL">${L.map(x => `<div class="feI${x.off ? ' off' : ''}${x.f < hoy ? ' pas' : ''}">${x.nac ? `<input type="checkbox" data-feo="${x.f}" ${x.off ? '' : 'checked'} ${puede ? '' : 'disabled'} aria-label="No se labora: ${esc(x.n)} ${fmtDate(x.f)}">` : `<button class="btn sm dan" data-fex="${x.f}" title="Quitar" ${puede ? '' : 'disabled'}>✕</button>`}<b>${DIA_C[isoDow(x.f)]} ${fmtDate(x.f)}</b><span>${esc(x.n)}${x.nac ? '' : ` <i>${esc(x.t)}</i>`}${x.off ? ' · se labora' : esHabil(x.f) ? '' : ' · fin de semana'}</span></div>`).join('') || '<p class="small muted">Sin feriados registrados.</p>'}</div>
   ${puede ? `<div class="feN"><label class="f">Fecha<input type="date" id="feF" min="${ini}" max="${fin}"></label><label class="f">Tipo<select id="feT"><option>Local</option><option>Empresa</option></select></label><label class="f w2">Motivo<input type="text" id="feM" placeholder="Ej.: cantonización"></label><button class="btn" id="feA">＋ Añadir</button></div>` : ''}</div>`;
}
function feriadosBind(B, re) {
  const set = (f, x, t) => { const c = { ...(DB.config.feriados || {}) }; if (x) c[f] = x; else delete c[f]; DB.config.feriados = c; audit('Feriados de la empresa', `${f} · ${t}`); save(); re(); };
  $$('[data-feo]', B).forEach(i => i.onchange = () => set(i.dataset.feo, i.checked ? null : { off: true }, i.checked ? 'no se labora' : 'se labora'));
  $$('[data-fex]', B).forEach(b => b.onclick = async () => { const f = b.dataset.fex; if (await confirmar(`¿Quitar el feriado del ${fmtDate(f)}?`)) set(f, null, 'retirado'); });
  if ($('#feA', B)) $('#feA', B).onclick = () => { const f = $('#feF', B).value, n = $('#feM', B).value.trim(); if (!f || !n) return toast('Indique la fecha y el motivo'); const nW = weeksOfYear(CTX.anio); if (f < weekRange(CTX.anio, 1).ini || f > weekRange(CTX.anio, nW).fin) return toast('La fecha está fuera del calendario ' + CTX.anio); if (feriadosEntre(f, f).length) return toast('Ese día ya está registrado como feriado'); set(f, { n, t: $('#feT', B).value }, n); };
}
/* texto del corte para las tarjetas del calendario */
const txtHabiles = (anio, m) => { const h = habilesCorte(anio, m); return `${h.n} días hábiles${h.fer.length ? ` · feriado${h.fer.length > 1 ? 's' : ''} ${h.fer.map(x => fmtDate(x.f).slice(0, 5)).join(', ')}` : ''}`; };
