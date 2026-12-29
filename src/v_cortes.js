/* =====================================================================
   CORTES DE PAGO por año (Parámetros) + CIERRES Y RESPALDOS DE PAGO (Nómina)
   - Cada mes: semanas del corte, semana/fecha de pago de quincena y de fin de mes.
   - Sugerencia automática: quincena = último viernes entre el 10 y el 17;
     fin de mes = último viernes del mes si cae desde el 26, si no el primer viernes
     del mes siguiente; el corte termina el domingo anterior a la fecha de pago.
   - Al cerrar una semana, generar la quincena o cerrar el mes se guarda un
     respaldo con el detalle de pago (código RSP-AAAA-00000).
   ===================================================================== */
const CTX = { anio: 0, mes: 0 };
const nombreUsr = u => DB.usuarios.find(x => x.usuario === u)?.nombre || u || '—';
const isoDow = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const diasMes = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function semanaDeFecha(anio, iso) { const c = DB.calendario.find(c => c.anio == anio); if (!c) return 0; return Math.floor((Date.parse(iso) - Date.parse(c.inicio)) / 864e5 / 7) + 1; }
function asegurarAnioCal(anio) {
  if (DB.calendario.find(c => c.anio == anio)) return;
  const prev = DB.calendario.filter(c => c.anio < anio).sort((a, b) => b.anio - a.anio)[0];
  let ini; if (prev) ini = addDays(prev.fin, 1); else { const j1 = ymd(anio, 1, 4), d = (isoDow(j1) + 6) % 7; ini = addDays(j1, -d); }
  const j1n = ymd(anio + 1, 1, 4), dn = (isoDow(j1n) + 6) % 7, iniN = addDays(j1n, -dn), sem = Math.round((Date.parse(iniN) - Date.parse(ini)) / 864e5 / 7);
  DB.calendario.push({ anio, inicio: ini, fin: addDays(iniN, -1), semanas: sem }); DB.calendario.sort((a, b) => a.anio - b.anio); _opCache?.clear?.();
}
function sugerirCortes(anio) {
  asegurarAnioCal(anio); const out = []; let sIni = 1; const nW = weeksOfYear(anio);
  for (let m = 1; m <= 12; m++) {
    const fridays = Array.from({ length: diasMes(anio, m) }, (_, i) => ymd(anio, m, i + 1)).filter(d => isoDow(d) === 5);
    const ult = fridays[fridays.length - 1], fPago = +ult.slice(8) >= 26 ? ult : addDays(ult, 7);
    const q = fridays.filter(d => +d.slice(8) >= 10 && +d.slice(8) <= 17).pop() || fridays[1];
    const fSem = Math.min(nW, semanaDeFecha(anio, addDays(fPago, -5))), qSem = semanaDeFecha(anio, addDays(q, -5));
    out.push({ m, sIni, sFin: m === 12 ? Math.max(fSem, Math.min(nW, 52)) : fSem, qSem, qPago: q, fSem: m === 12 ? Math.max(fSem, Math.min(nW, 52)) : fSem, fPago });
    sIni = fSem + 1;
  }
  return out;
}
function estCortes(anio) { DB.cortesEstado = DB.cortesEstado || {}; if (!DB.cortesEstado[anio] && DB.cortesPago?.[anio] && anio <= 2026) DB.cortesEstado[anio] = { estado: 'GUARDADO', u: 'carga inicial', ts: '' }; return DB.cortesEstado[anio] || { estado: 'PROPUESTA' }; }
function marcarCortesMod(anio) { DB.cortesEstado = DB.cortesEstado || {}; const e = DB.cortesEstado[anio]; DB.cortesEstado[anio] = { ...(e || {}), estado: e?.estado === 'GUARDADO' || e?.estado === 'MODIFICADO' ? 'MODIFICADO' : 'PROPUESTA' }; }
function cortesDe(anio) { DB.cortesPago = DB.cortesPago || {}; if (!DB.cortesPago[anio]) { DB.cortesPago[anio] = sugerirCortes(anio); } return DB.cortesPago[anio]; }
function corteDeSemana(anio, s) { return cortesDe(anio).find(r => s >= r.sIni && s <= r.sFin); }
function validarCorte(anio, r, i, L) {
  const w = []; if (r.sFin < r.sIni) w.push('semanas invertidas'); if (i && r.sIni !== L[i - 1].sFin + 1) w.push('no continúa del mes anterior');
  if (r.qSem < r.sIni || r.qSem > r.sFin) w.push('quincena fuera del corte'); if (r.fSem !== r.sFin) w.push('la semana de pago FDM no es la última del corte');
  if (r.fPago && weekRange(anio, r.sFin) && r.fPago <= weekRange(anio, r.sFin).fin) w.push('fecha de pago FDM antes del fin del corte');
  if (r.qPago && weekRange(anio, r.qSem) && r.qPago <= weekRange(anio, r.qSem).fin) w.push('fecha de pago de quincena antes del fin de su semana');
  return w;
}
/* ---------- Parámetros · Cortes de pago ---------- */
function renderCortesParam(B) {
  const hoy = todayIso(), anioAct = opInfo(hoy).anio; if (!CTX.anio) CTX.anio = anioAct;
  const anios = uniq([...DB.calendario.map(c => c.anio), ...Object.keys(DB.cortesPago || {}).map(Number), anioAct + 1]).sort();
  const L = cortesDe(CTX.anio), nW = weeksOfYear(CTX.anio), semHoy = opInfo(hoy).anio === CTX.anio ? opInfo(hoy).semana : 0, puede = can('param', 'editar') || esPriv();
  const semOpts = (v, a = 1, b = nW + 1) => Array.from({ length: b - a + 1 }, (_, i) => a + i).map(s => opt(s, s > nW ? `S1/${CTX.anio + 1}` : 'S' + s, s === v)).join('');
  const mesDe = s => L.find(r => s >= r.sIni && s <= r.sFin);
  const cols = ['#d6e8ff', '#ffe3d6', '#dcf5df', '#f3dcff', '#fff4c2', '#d6f6f6', '#ffdbe7', '#e6e6ff', '#e8f3d0', '#ffe9c9', '#dbeefe', '#f0e0d0'];
  const tira = Array.from({ length: nW }, (_, i) => i + 1).map(s => { const r = mesDe(s), R = weekRange(CTX.anio, s); return `<div class="wk${s === semHoy ? ' hoy' : ''}" style="background:${r ? cols[r.m - 1] : '#eee'}" title="Semana ${s} · ${fmtDate(R.ini)} al ${fmtDate(R.fin)}${r ? ' · corte ' + MESES[r.m - 1] : ' · sin corte'}"><b>${s}</b>${r?.qSem === s ? '<i class="q">Q</i>' : ''}${r?.fSem === s ? '<i class="f">FDM</i>' : ''}</div>`; }).join('');
  B.innerHTML = `<div class="row" style="align-items:flex-end"><label class="f">Año<select id="ctA">${anios.map(a => opt(a, a + (a === anioAct ? ' (en curso)' : ''), a === CTX.anio)).join('')}</select></label>
    ${(() => { const e = estCortes(CTX.anio); return `<span class="ctEst ${e.estado}">${e.estado === 'GUARDADO' ? '✔ GUARDADO' : e.estado === 'MODIFICADO' ? '✎ MODIFICADO · sin guardar' : '◌ PROPUESTA · sin guardar'}${e.estado === 'GUARDADO' && e.ts ? ` <small>${esc(nombreUsr(e.u))} · ${new Date(e.ts).toLocaleString('es-EC')}</small>` : e.estado === 'GUARDADO' && e.u ? ` <small>${esc(e.u)}</small>` : ''}</span>`; })()}
    <span class="right"></span>${puede ? '<button class="btn" id="ctSug">↻ Proponer según calendario agrícola</button>' : ''}${puede && estCortes(CTX.anio).estado !== 'GUARDADO' ? '<button class="btn pri" id="ctSave">💾 Guardar calendario</button>' : ''}<button class="btn" id="ctXls" ${estCortes(CTX.anio).estado === 'GUARDADO' ? '' : 'disabled title="Guarde el calendario para descargarlo"'}>⬇ Descargar Excel</button><button class="btn" id="ctPrn" ${estCortes(CTX.anio).estado === 'GUARDADO' ? '' : 'disabled title="Guarde el calendario para imprimirlo"'}>🖨️ Imprimir / PDF</button></div>
   <p class="sub" style="margin-top:8px">Calendario de pagos ${CTX.anio}: semanas de cada corte de fin de mes, pago de quincena (Q) y pago de fin de mes (FDM). La nómina mensual consolida los pagos de las semanas del corte. Los cambios se guardan al editar.</p>
   <div class="cpFe"><div class="cpWrap">${calPagosHTML(CTX.anio)}</div>${feriadosHTML(CTX.anio, puede)}</div><details style="margin:10px 0 4px"><summary class="small">Tira de semanas del año</summary><div class="wkStrip">${tira}</div></details><div class="small muted" style="margin:4px 0 10px">Color = mes del corte · <b>Q</b> semana de quincena · <b>FDM</b> semana de fin de mes${semHoy ? ` · borde = semana actual (${semHoy})` : ''}</div>
   <div class="tw" style="max-height:none"><table class="t ctT"><thead><tr><th>Mes</th><th>Desde sem.</th><th>Hasta sem.</th><th>Corte fin de mes</th><th>Sem. quincena</th><th>Pago quincena</th><th>Sem. FDM</th><th>Pago fin de mes</th><th>Nómina mensual</th><th>Validación</th></tr></thead><tbody>
   ${L.map((r, i) => { const a = weekRange(CTX.anio, r.sIni), b = weekRange(CTX.anio, r.sFin), w = validarCorte(CTX.anio, r, i, L), dis = puede ? '' : 'disabled';
     return `<tr${r.sIni <= semHoy && semHoy <= r.sFin ? ' class="sel"' : ''}><td data-l="Mes"><b>${MESES[r.m - 1]}</b></td><td data-l="Desde"><select class="ctE" data-i="${i}" data-k="sIni" ${dis}>${semOpts(r.sIni)}</select></td><td data-l="Hasta"><select class="ctE" data-i="${i}" data-k="sFin" ${dis}>${semOpts(r.sFin)}</select></td>
      <td data-l="Corte" class="small ctCorte">${a && b ? (puede ? `<input type="date" class="ctD" data-i="${i}" data-k="sIni" value="${a.ini}" title="Inicio del corte (se ajusta al lunes de su semana)"><span>al</span><input type="date" class="ctD" data-i="${i}" data-k="sFin" value="${b.fin}" title="Fin del corte (se ajusta al domingo de su semana)">` : `${fmtDate(a.ini)} al ${fmtDate(b.fin)}`) + `<div class="muted">${r.sFin - r.sIni + 1} semanas${r.sFin > nW ? ` · incluye S1/${CTX.anio + 1}` : ''}</div>` : '—'}</td>
      <td data-l="Sem. quincena"><select class="ctE" data-i="${i}" data-k="qSem" ${dis}>${semOpts(r.qSem)}</select></td><td data-l="Pago quincena"><input type="date" class="ctE" data-i="${i}" data-k="qPago" value="${r.qPago || ''}" ${dis}></td>
      <td data-l="Sem. FDM"><select class="ctE" data-i="${i}" data-k="fSem" ${dis}>${semOpts(r.fSem)}</select></td><td data-l="Pago FDM"><input type="date" class="ctE" data-i="${i}" data-k="fPago" value="${r.fPago || ''}" ${dis}></td>
      <td data-l="Nómina mensual" class="small">01/${String(r.m).padStart(2, '0')} al ${diasMes(CTX.anio, r.m)}/${String(r.m).padStart(2, '0')}</td><td data-l="Validación">${w.length ? `<span class="pill wa" title="${esc(w.join(' · '))}">⚠ ${esc(w[0])}</span>` : '<span class="pill ok">OK</span>'}</td></tr>`; }).join('')}</tbody></table></div>
   <p class="small muted" style="margin-top:6px">Sugerencia: quincena = último viernes entre el 10 y el 17 del mes; fin de mes = último viernes del mes si cae desde el día 26, si no el primer viernes del mes siguiente. El corte cierra el domingo anterior al pago.</p>`;
  { const h = B.querySelector('.wk.hoy'), st = B.querySelector('.wkStrip'); if (h && st) st.scrollLeft = Math.max(0, h.offsetLeft - st.offsetLeft - st.clientWidth / 2); }
  feriadosBind(B, () => renderCortesParam(B)); $$('[data-cpv]', B).forEach(b => b.onclick = () => abrirCorte(CTX.anio, +b.dataset.cpv, puede, () => renderCortesParam(B))); $('#ctA').onchange = e => { CTX.anio = +e.target.value; renderCortesParam(B); };
  if ($('#ctSug')) $('#ctSug').onclick = async () => { if (DB.cortesPago?.[CTX.anio] && !await confirmar(`Se reemplazará el calendario de pagos ${CTX.anio} por el sugerido. ¿Continuar?`)) return; marcarCortesMod(CTX.anio); DB.cortesPago[CTX.anio] = sugerirCortes(CTX.anio); audit('Cortes de pago sugeridos', String(CTX.anio)); save(); renderCortesParam(B); toast('Calendario sugerido aplicado'); };
  $$('#prBody .ctD').forEach(x => x.onchange = () => { if (!x.value) return; const r = L[+x.dataset.i], s = semanaDeFecha(CTX.anio, x.value); if (s < 1 || s > nW + 1) { toast('La fecha está fuera del calendario ' + CTX.anio); return renderCortesParam(B); }
    if (x.dataset.k === 'sIni') { r.sIni = s; const pv = L[+x.dataset.i - 1]; if (pv) { pv.sFin = s - 1; pv.fSem = pv.sFin; pv.fPago = addDays(weekRange(CTX.anio, pv.fSem).fin, 5); } }
    else { r.sFin = s; r.fSem = s; r.fPago = addDays(weekRange(CTX.anio, s).fin, 5); const nx = L[+x.dataset.i + 1]; if (nx) nx.sIni = s + 1; }
    if (r.qSem < r.sIni || r.qSem > r.sFin) { r.qSem = Math.min(r.sFin, r.sIni + 1); r.qPago = addDays(weekRange(CTX.anio, r.qSem).fin, 5); }
    marcarCortesMod(CTX.anio); audit('Corte de pago corregido', `${CTX.anio} ${MESES[r.m - 1]} · S${r.sIni}–S${r.sFin}`); save(); renderCortesParam(B); });
  $$('#prBody .ctE').forEach(x => x.onchange = () => { const r = L[+x.dataset.i], k = x.dataset.k; r[k] = x.type === 'date' ? x.value : +x.value;
    if (k === 'sFin') { r.fSem = r.sFin; const nx = L[+x.dataset.i + 1]; if (nx) nx.sIni = r.sFin + 1; }
    if (k === 'qSem' && !x.dataset.keep) { r.qPago = addDays(weekRange(CTX.anio, r.qSem).fin, 5); } if (k === 'fSem') { r.fPago = addDays(weekRange(CTX.anio, r.fSem).fin, 5); }
    marcarCortesMod(CTX.anio); audit('Corte de pago modificado', `${CTX.anio} ${MESES[r.m - 1]} · ${k}`); save(); renderCortesParam(B); });
  if ($('#ctSave')) $('#ctSave').onclick = async () => { const L2 = cortesDe(CTX.anio), w = L2.flatMap((r, i) => validarCorte(CTX.anio, r, i, L2).map(x => MESES[r.m - 1] + ': ' + x)); if (w.length && !await confirmar(`El calendario ${CTX.anio} tiene ${w.length} observación(es):\n${w.slice(0, 8).join('\n')}\n\n¿Guardar de todas formas?`)) return; DB.cortesEstado = DB.cortesEstado || {}; DB.cortesEstado[CTX.anio] = { estado: 'GUARDADO', u: USR?.usuario || '', ts: new Date().toISOString() }; audit('Calendario de pagos guardado', String(CTX.anio)); await saveNow(); toast(`Calendario de pagos ${CTX.anio} guardado: ya puede imprimirlo o descargarlo`); renderCortesParam(B); };
  $('#ctXls').onclick = () => descargarCortes(CTX.anio);
  $('#ctPrn').onclick = () => imprimirCortes(CTX.anio);
}
function filasCortes(anio) { return cortesDe(anio).map(r => { const a = weekRange(anio, r.sIni), b = weekRange(anio, r.sFin); return [MESES[r.m - 1], r.sIni, r.sFin, a?.ini || '', b?.fin || '', r.qSem, r.qPago, r.fSem, r.fPago, ymd(anio, r.m, 1), ymd(anio, r.m, diasMes(anio, r.m))]; }); }
function descargarCortesOld(anio) {
  const L = cortesDe(anio), nW = weeksOfYear(anio);
  const grid = [['', ...Array.from({ length: nW }, (_, i) => i + 1)], ...L.map(r => [MESES[r.m - 1], ...Array.from({ length: nW }, (_, i) => { const s = i + 1; return s === r.qSem ? 'Q' : s === r.fSem ? 'FDM' : (s >= r.sIni && s <= r.sFin ? 'x' : ''); })])];
  XL.write(`CORTES DE NOMINA ${anio}.xlsx`, [
    { name: 'CORTES ' + anio, rows: [[(DB.config.empresa || 'VIESFRUT') + ' · CALENDARIO DE PAGOS QUINCENAS Y CORTES DE FIN DE MES ' + anio], [], ['MES', 'SEMANA DESDE', 'SEMANA HASTA', 'CORTE DESDE', 'CORTE HASTA', 'SEMANA QUINCENA', 'PAGO QUINCENA', 'SEMANA FDM', 'PAGO FIN DE MES', 'NOMINA DESDE', 'NOMINA HASTA'], ...filasCortes(anio), [], ['NOTA: La consolidación de nómina mensual toma como referencia los pagos de cada semana dentro del mes de corte.']], widths: [12, 10, 10, 12, 12, 10, 13, 10, 13, 12, 12] },
    { name: 'CALENDARIO SEMANAS', rows: [['SEMANAS ' + anio + ' · x = semana del corte · Q = pago de quincena · FDM = pago de fin de mes'], ...grid], widths: [12, ...Array(nW).fill(4)] }]);
  audit('Cortes de pago descargados', String(anio));
}
async function imprimirCortesOld(anio) {
  const L = cortesDe(anio), w = await ventanaImpresion('Cortes de nomina ' + anio); if (!w) return;
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cortes ${anio}</title><style>body{font:12px system-ui,Segoe UI,sans-serif;margin:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:5px 7px;text-align:center}th{background:#eef3fa}td:first-child{text-align:left;font-weight:700}</style></head><body><h2>${esc(DB.config.empresa || 'VIESFRUT')} · Calendario de pagos ${anio}</h2><p>Quincenas y cortes de fin de mes</p>
   <table><thead><tr><th>Mes</th><th>Semanas</th><th>Corte fin de mes</th><th>Quincena (semana)</th><th>Pago quincena</th><th>FDM (semana)</th><th>Pago fin de mes</th></tr></thead><tbody>${L.map(r => { const a = weekRange(anio, r.sIni), b = weekRange(anio, r.sFin); return `<tr><td>${MESES[r.m - 1]}</td><td>${r.sIni} – ${r.sFin}</td><td>${fmtDate(a?.ini)} al ${fmtDate(b?.fin)}</td><td>${r.qSem}</td><td>${fmtDate(r.qPago)}</td><td>${r.fSem}</td><td>${fmtDate(r.fPago)}</td></tr>`; }).join('')}</tbody></table>
   <p style="margin-top:10px">La consolidación de nómina mensual toma como referencia los pagos de cada semana dentro del mes de corte.</p><script>setTimeout(()=>window.print(),400)<\/script></body></html>`); w.document.close();
}
/* ---------- Respaldos de pago ---------- */
const CAMPOS_RSP = r => ({ ced: r.ced, nom: r.nom, cia: r.cia, cc: r.hac, nomina: r.nomina || r.p?.nomina || '', dias: r.dias?.length ? r.nd : r.dias, ing: r2(r.totIng ?? r.ingreso ?? 0), eg: r2(r.totEg ?? ((r.iess || 0) + (r.prest || 0) + (r.epp || 0) + (r.movEg || 0))), liq: r2(r.liquido), banco: r.p?.tipoPago || r.pago || '', cta: r.p?.cuenta || r.cuenta || '', det: r.eg ? Object.fromEntries(Object.entries(r.eg).filter(([, v]) => Math.abs(v) > 0.004).map(([k, v]) => [k, r2(v)])) : undefined });
function crearRespaldo(tipo, anio, ref, label, rows, extra = {}) {
  DB.respaldos = DB.respaldos || [];
  DB.respaldos.filter(x => x.tipo === tipo && x.anio === anio && x.ref === ref && x.estado === 'VIGENTE').forEach(x => { x.estado = 'REEMPLAZADO'; x.reemp = new Date().toISOString(); });
  const R = { id: 'R' + Date.now(), cod: genCodigo('RSP', ymd(anio, 1, 1)), tipo, anio, ref, label, ts: new Date().toISOString(), u: USR?.usuario || '', estado: 'VIGENTE', n: rows.length, total: r2(sum(rows, r => r.liq)), ing: r2(sum(rows, r => r.ing)), filas: rows, ...extra };
  DB.respaldos.push(R); audit('Respaldo de pago generado', `${R.cod} · ${tipo} · ${label} · ${money(R.total)}`); return R;
}
const respVig = (tipo, anio, ref) => (DB.respaldos || []).find(x => x.tipo === tipo && x.anio === anio && x.ref === ref && x.estado === 'VIGENTE');
const clon = x => JSON.parse(JSON.stringify(x));
/* quincena reabierta: hasta volver a cerrarla se siguen usando los valores que tenía guardados */
const quinReab = (anio, m) => respVig('QUINCENA', anio, String(m)) ? null : (DB.respaldos || []).filter(x => x.tipo === 'QUINCENA' && x.anio === anio && x.ref === String(m) && x.estado === 'ANULADO' && x.anulado && x.filas?.length).sort((a, b) => b.anulado.ts.localeCompare(a.anulado.ts))[0] || null;
const quinBase = (anio, m) => respVig('QUINCENA', anio, String(m)) || quinReab(anio, m);
async function reabrirRespaldo(R, listo) {
  if (!R || R.estado !== 'VIGENTE') return; if (!puedeReabrir(R)) return avisar(['QUINCENA', 'ADMINISTRATIVA'].includes(R.tipo) ? 'Solo el superadministrador o la Gerencia de Talento Humano pueden reabrirla.' : 'Solo el superadministrador puede reabrirlo.');
  if (R.tipo === 'QUINCENA' && respVig('ADMINISTRATIVA', R.anio, R.ref)) return avisar('El mes administrativo ya está cerrado con esta quincena. Reabra primero el mes.');
  const m = await pedir(`Reabrir ${R.label}.\n\n${R.tipo === 'QUINCENA' ? 'Los valores guardados se conservan y se siguen usando en la nómina hasta que la vuelva a cerrar.' : 'La información guardada se conserva en Cierres y respaldos. Recuerde volver a cerrarlo.'}\n\nMotivo (obligatorio):`); if (!m || !m.trim()) return;
  devolverPrestMes(R); R.estado = 'ANULADO'; R.anulado = { u: USR.usuario, ts: new Date().toISOString(), motivo: m.trim() }; audit(`${R.tipo} reabierta`, `${R.cod} · ${R.label} · ${money(R.total)} · ${m.trim()}`); try { await saveNow(); } catch (e) { console.warn(e); } listo?.();
}
async function restaurarQuincena(anio, m, listo) { const G = quinReab(anio, m); if (!G) return; if (respVig('ADMINISTRATIVA', anio, String(m))) return avisar('El mes administrativo ya está cerrado.');
  if (!await confirmar(`Volver a cerrar la quincena de ${MESES[m - 1]} ${anio} con los mismos valores guardados en ${G.cod}: ${G.filas.filter(f => N(f.liq) > 0).length} personas con pago · ${money(sum(G.filas, f => N(f.liq)))}.`)) return;
  await guardarQuincena(anio, m, clon(G.filas), { restaurado: G.cod, ...(G.archivo ? { archivo: G.archivo } : {}) }); listo?.(); }
function anticipoQuincena(anio, sIni, sFin, ced) { const r = cortesDe(anio).find(c => c.qSem >= sIni && c.qSem <= sFin); if (!r) return 0; const R = quinBase(anio, r.m); return R ? N(R.filas.find(f => f.ced === ced)?.liq) : 0; }
/* fracción de jornada del contrato: 1 = tiempo completo; 0,5 = media jornada (o horas semanales ÷ 40) */
function fraccJornada(p) { const h = N(p.horas); if (!(h > 0)) return 1; return Math.min(1, h <= 1 ? h : h / 40); }
/* ---------- Editar el valor de una persona en la quincena (pedido del usuario, 29/12/2026) ----------
   Solo superusuario o Gerencia de Talento Humano, con observación. Vale solo para ese mes: no cambia la ficha ni la configuración. */
const quinEd = (anio, m) => DB.quinEdit?.[mesKeyRA(anio, m)] || {};
function editarQuincena(anio, m, ced, listo) {
  if (!reabreAdm()) return avisar('Solo el superadministrador o la Gerencia de Talento Humano pueden editar la quincena.');
  if (respVig('ADMINISTRATIVA', anio, String(m))) return avisar('El mes administrativo ya está cerrado con esta quincena. Reabra primero el mes.');
  const R = quinBase(anio, m), vig = !!respVig('QUINCENA', anio, String(m)), f = (R ? R.filas : calcQuincena(anio, m)).find(x => x.ced === ced); if (!f) return;
  const p = IX.pByCed.get(ced), k = mesKeyRA(anio, m), act = N(f.liq), H = [...(DB.quinHist?.[k] || []), ...(R?.cambios || [])].filter(x => x.ced === ced).sort((x, y) => x.ts.localeCompare(y.ts));
  modal(`<h3>Editar quincena · ${esc(nomP(f.nom))}</h3><p class="sub">${MESES[m - 1]} ${anio} · valor actual <b>${money(act)}</b>${!R && f.ed ? ` · calculado ${money(f.derecho)}` : ''}${vig ? ' · quincena cerrada ' + esc(R.cod) : ''}</p>${p ? txtPasQ(ced) : ''}
   <div class="row"><label class="f">Nuevo valor $<input type="number" id="qeV" min="0" step="0.01" value="${act}"></label></div><label class="f" style="margin-top:8px">Observación (obligatoria)<textarea id="qeO" rows="2" placeholder="Motivo del cambio">${esc(!R && f.ed ? f.ed.obs : '')}</textarea></label>
   <p class="small muted">El cambio vale solo para esta quincena y es el valor que se descuenta en la nómina del mes. No modifica la ficha ni la configuración. Queda registrado con usuario, fecha y hora.</p>
   ${H.length ? `<h4 style="margin-top:8px">Cambios registrados</h4>${tableHTML([{ h: 'Fecha', f: x => new Date(x.ts).toLocaleString('es-EC') }, { h: 'Usuario', f: x => nombreUsr(x.u) }, { h: 'Antes', k: 'ant', n: 1 }, { h: 'Después', k: 'v', n: 1 }, { h: 'Observación', k: 'obs', wrap: 1 }], H.slice().reverse(), { h: 160 })}` : ''}
   <div class="row" style="margin-top:12px"><button class="btn pri" id="qeOk">Guardar cambio</button><button class="btn" id="qeNo">Cancelar</button>${!R && f.ed ? '<button class="btn dan" id="qeX">Quitar el cambio</button>' : ''}</div>`);
  const guardar = async (v, obs, quitar) => { const C = { ced, nom: f.nom, ant: act, v, obs, u: USR?.usuario || '', ts: new Date().toISOString() }, ov = DB.rolesAdm?.[k]?.[ced]; if (ov) delete ov.quincena;
    if (R) { Object.assign(f, { liq: v, ing: v, paga: v > 0, qNota: v > 0 ? '' : obs, ed: { v, obs, u: C.u, ts: C.ts, ant: act } }); (R.cambios = R.cambios || []).push(C); R.total = R.ing = r2(sum(R.filas, x => N(x.liq))); R.n = R.filas.filter(x => N(x.liq) > 0).length; if (vig) cbAuto('ADM-QUI', anio, m); }
    else { const E = (DB.quinEdit = DB.quinEdit || {})[k] = DB.quinEdit[k] || {}; if (quitar) delete E[ced]; else E[ced] = { v, obs, u: C.u, ts: C.ts, ant: N(f.ed ? f.ed.ant : act) }; ((DB.quinHist = DB.quinHist || {})[k] = DB.quinHist[k] || []).push({ id: 'QH' + Date.now(), ...C }); }
    audit('Quincena editada', `${MESES[m - 1]} ${anio} · ${ced} ${f.nom} · ${money(act)} → ${money(v)} · ${obs}`); closeModal(); try { await saveNow(); toast(`Quincena de ${nomP(f.nom)}: ${money(v)}`); } catch (e) { console.warn(e); } listo?.(); };
  $('#qeNo').onclick = closeModal; $('#qeOk').onclick = () => { const t = $('#qeV').value, v = r2(N(t)), o = $('#qeO').value.trim(); if (t === '' || v < 0) return toast('Escriba el valor'); if (!o) return toast('Escriba la observación del cambio'); if (Math.abs(v - act) < 0.005 && !(f.ed && f.ed.obs !== o)) return toast('El valor es el mismo'); guardar(v, o); };
  if ($('#qeX')) $('#qeX').onclick = async () => { const v0 = p?.qOff ? 0 : N(f.derecho); if (await confirmar(`¿Quitar el cambio y volver al valor calculado (${money(v0)})?`)) guardar(v0, 'Se quitó el cambio', true); };
}
const txtEdQ = r => r.ed ? `<div class="small" style="color:#1c5cab;white-space:normal">✎ ${fmt(r.ed.ant)} → ${fmt(r.ed.v)}: ${esc(r.ed.obs)} · ${esc(nombreUsr(r.ed.u))} ${fmtDate(r.ed.ts.slice(0, 10))}</div>` : '';
/* consta quien estaba en la empresa el día de pago de la quincena, aunque hoy sea pasivo */
function calcQuincena(anio, m) { const pct = N(DB.config.quincenaPct ?? 0.5), fq = ymd(anio, m, 1) >= PROP_DESDE ? cortesDe(anio).find(c => c.m === m)?.qPago : '', enQ = p => fq ? !(p.fSalida && p.fSalida < fq) && (!esPasivo(p) || p.fSalida) && !(inicioServicio(p, p.fIngreso) > fq) : !esPasivo(p), act = DB.personal.filter(p => enQ(p) && !esContrCC(p) && (p.nomina === 'ADMINISTRATIVA' || /QUINCENA|MENSUAL/.test(norm(p.tipoPagoNomina || ''))));
  return act.filter(p => verAdmin() || p.nomina !== 'ADMINISTRATIVA').map(p => { const s = N(p.sueldo) || DB.config.sbu, jr = fraccJornada(p), v = r2(s * pct * jr); const no = !!p.qOff, E = quinEd(anio, m)[p.cedula], base = { ced: p.cedula, nom: p.nombre, cia: p.empresa || 'VIESFRUT', cc: p.cc, nomina: p.nomina, dias: 15, ing: no ? 0 : v, eg: 0, liq: no ? 0 : v, derecho: v, paga: !no, qNota: p.qOff?.nota || '', banco: p.tipoPago || '', cta: p.cuenta || '', det: { 'SUELDO BASICO': s, 'JORNADA': jr, 'PORCENTAJE': pct } }; return E ? { ...base, ing: E.v, liq: E.v, paga: E.v > 0, qNota: E.v > 0 ? '' : E.obs, ed: E } : base; }); }
/* ---------- Cierre de la quincena: calculada o con los valores de un Excel (cédula y anticipo) ----------
   Una vez cerrada, la pestaña Quincena, los roles, las nóminas y los archivos del banco usan los valores guardados, no la ficha de hoy. */
const filasQuin = R => R.filas.map(f => ({ ...f, derecho: f.derecho ?? f.liq, paga: f.paga ?? N(f.liq) > 0, qNota: f.qNota || '', det: f.det || {} }));
const txtPasQ = ced => { const p = IX.pByCed.get(ced); return p && esPasivo(p) ? `<div class="small c-wa">Pasivo${p.fSalida ? ' · salida ' + fmtDate(p.fSalida) : ''}</div>` : ''; };
const txtQuinReab = G => `<b>Quincena reabierta</b> por ${esc(nombreUsr(G.anulado.u))} el ${new Date(G.anulado.ts).toLocaleString('es-EC')}: ${esc(G.anulado.motivo)}. Se conservan los valores guardados en ${esc(G.cod)} (${money(G.total)}) y la nómina los sigue usando hasta que se vuelva a cerrar.`;
const puedeQuin = () => verAdmin() && (can('nomina', 'cerrar') || esPriv());
async function enNube(id) { // confirma que el cierre quedó en la base y no solo en este equipo
  if (typeof SB === 'undefined' || !SB.on || !SB.listo) return true;
  for (let i = 0; i < 6; i++) { try { const v = (await sbRemotos('docs', 'k', ['respaldos'])).get('respaldos'); if (Array.isArray(v) && v.some(x => x.id === id && x.estado === 'VIGENTE')) return true; } catch (e) { console.warn('verificar cierre', e); } await new Promise(z => setTimeout(z, 1500)); try { await saveNow(); } catch (e) { } }
  return false;
}
async function guardarQuincena(anio, m, rows, extra = {}) {
  const c = cortesDe(anio).find(x => x.m === m), ov = DB.rolesAdm?.[mesKeyRA(anio, m)] || {}, man = Object.keys(ov).filter(k => ov[k].quincena != null);
  const R = crearRespaldo('QUINCENA', anio, String(m), `Quincena ${MESES[m - 1]} ${anio}`, rows, { fechaPago: c?.qPago, ...extra }); R.n = rows.filter(r => N(r.liq) > 0).length;
  if (man.length) { audit('Quincena: ajustes manuales reemplazados por el cierre', man.map(k => `${k}: ${ov[k].quincena}`).join(' · ')); man.forEach(k => { delete ov[k].quincena; }); }
  cbAuto('ADM-QUI', anio, m); try { await saveNow(); } catch (e) { console.warn(e); }
  if (await enNube(R.id)) toast(`Quincena cerrada: ${R.cod} · ${money(R.total)}`); else await avisar(`La quincena se cerró en este equipo (${R.cod}), pero no se pudo confirmar que quedara guardada en la base. No cierre el sistema: revise su conexión y verifique el cierre en Cierres y respaldos.`);
  return R;
}
async function cerrarQuincena(anio, m, listo) {
  if (respVig('QUINCENA', anio, String(m))) return avisar('La quincena de este mes ya está cerrada.');
  const rows = calcQuincena(anio, m); if (!rows.length) return toast('No hay personal de pago mensual');
  if (!await confirmar(`${quinReab(anio, m) ? `Atención: se reemplazan los valores guardados (${money(quinReab(anio, m).total)}) por los calculados hoy con las fichas.\n\n` : ''}Cerrar la quincena de ${MESES[m - 1]} ${anio}: ${rows.filter(r => r.paga).length} personas con pago · ${money(sum(rows, x => x.liq))} (${fmt(N(DB.config.quincenaPct ?? 0.5) * 100, 0)}% del sueldo).\n\nLos valores quedan fijos y se descuentan en la nómina de fin de mes.`)) return;
  await guardarQuincena(anio, m, rows); listo?.();
}
async function leerQuincena(file) {
  const rows = await filasArchivo(file), hi = rows.slice(0, 30).findIndex(r => r && r.some(c => /^(CEDULA|C\.?I\.?)$/.test(norm(c).trim()))); if (hi < 0) throw new Error('No se encontró la columna CEDULA.');
  const h = [...rows[hi]].map(c => norm(c ?? '').trim()), cC = h.findIndex(x => /^(CEDULA|C\.?I\.?)$/.test(x)), cN = h.findIndex(x => /^(NOMBRE|APELLIDO|COLABORADOR)/.test(x)), cV = [/ANTICIPO.*QUINCENA/, /^(?!PAGA).*QUINCENA/, /^ANTICIPO/, /^VALOR/].map(e => h.findIndex(x => e.test(x))).find(i => i >= 0);
  const cO = h.findIndex(x => /^(OBSERVACI|NOTA|MOTIVO)/.test(x)); if (cV == null) throw new Error('No se encontró la columna del valor (ANTICIPO QUINCENA).');
  const M = new Map(), mal = []; rows.slice(hi + 1).forEach((r, i) => { const t = String(r?.[cC] ?? '').trim(); if (!/^\d{8,10}$/.test(t)) { if (t && !/TOTAL/.test(norm(t))) mal.push(`fila ${hi + i + 2}: cédula «${t}»`); return; } const ced = t.padStart(10, '0'), x = r[cV], v = x == null || x === '' ? 0 : typeof x === 'number' ? x : /^-?[\d.,\s$]+$/.test(x) ? N(x) : NaN;
    if (!(v >= 0)) return mal.push(`fila ${hi + i + 2}: valor «${x}»`); if (M.has(ced)) return mal.push(`fila ${hi + i + 2}: cédula ${ced} repetida`); M.set(ced, { ced, nom: String(cN >= 0 ? r[cN] ?? '' : '').trim(), v: r2(v), obs: cO >= 0 ? String(r[cO] ?? '').trim() : '' }); });
  return { L: [...M.values()], mal };
}
function cargarQuincena(anio, m, listo) {
  if (respVig('QUINCENA', anio, String(m))) return avisar('La quincena de este mes ya está cerrada. Para reemplazar sus valores, primero deben reabrirla el superadministrador o la Gerencia de Talento Humano.');
  if (respVig('ADMINISTRATIVA', anio, String(m))) return avisar('El mes administrativo ya está cerrado. Reábralo antes de cambiar la quincena.');
  const inp = document.createElement('input'); inp.type = 'file'; inp.id = 'qzF'; inp.accept = '.xlsx,.xls,.csv'; inp.style.display = 'none'; document.body.appendChild(inp);
  inp.onchange = async () => { const f = inp.files[0]; inp.remove(); if (!f) return; let O; try { O = await leerQuincena(f); } catch (e) { return avisar('No se pudo leer el archivo: ' + (e.message || e)); } if (!O.L.length) return avisar('El archivo no tiene personas con cédula.');
    const calc = calcQuincena(anio, m), C = new Map(calc.map(r => [r.ced, r])), en = new Set(O.L.map(x => x.ced)), rol = new Set(calcRolesAdmin(anio, m).map(r => r.ced));
    const obs = new Map(O.L.filter(x => x.obs).map(x => [x.ced, x.obs])), T = O.L.map(x => { const p = IX.pByCed.get(x.ced), c = C.get(x.ced), n = []; if (!p) n.push('no está en Personal'); else if (p.nomina !== 'ADMINISTRATIVA') n.push('su ficha es de la nómina ' + (p.nomina || 'sin definir').toLowerCase()); else if (!rol.has(x.ced)) n.push('no está en el rol de este mes: no se le podrá descontar');
      return { ...x, p, nom: p?.nombre || x.nom, calc: c ? c.liq : 0, dif: r2(x.v - (c ? c.liq : 0)), nota: n.join(' · ') }; });
    const fuera = calc.filter(r => !en.has(r.ced) && r.liq > 0), tot = r2(sum(T, x => x.v)), alerta = T.filter(x => x.nota && x.v > 0);
    const V = [...T, ...fuera.map(r => ({ ced: r.ced, nom: r.nom, calc: r.liq, v: 0, dif: r2(-r.liq), nota: 'no consta en el archivo: queda en 0' }))].sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif) || a.nom.localeCompare(b.nom)), nd = V.filter(x => Math.abs(x.dif) > 0.004).length; V.sort((a, b) => !b.v - !a.v);
    modal(`<h3>Quincena ${MESES[m - 1]} ${anio} · valores del archivo</h3><p class="sub">${esc(f.name)}</p>
     <div class="kpis"><div class="kpi"><div class="l">Total del archivo</div><div class="v">${money(tot)}</div><div class="d">${T.filter(x => x.v > 0).length} con pago · ${T.filter(x => !x.v).length} en cero</div></div><div class="kpi"><div class="l">Calculado hoy</div><div class="v">${money(sum(calc, r => r.liq))}</div><div class="d">con la ficha actual</div></div><div class="kpi"><div class="l">Personas con diferencia</div><div class="v">${nd}</div><div class="d">se guarda el valor del archivo</div></div></div>
     ${O.mal.length ? `<div class="errbox">No se puede cerrar: corrija el archivo. ${esc(O.mal.slice(0, 8).join(' · '))}${O.mal.length > 8 ? ' …' : ''}</div>` : ''}${alerta.length ? `<div class="warnbox">Revise ${alerta.length === 1 ? 'esta persona' : 'estas personas'} con pago: ${alerta.map(x => `<b>${esc(x.nom)}</b> (${esc(x.nota)})`).join('; ')}.</div>` : ''}${fuera.length ? `<div class="warnbox">${fuera.length} ${fuera.length === 1 ? 'persona que el sistema calcula no consta' : 'personas que el sistema calcula no constan'} en el archivo y ${fuera.length === 1 ? 'queda' : 'quedan'} en cero: ${fuera.map(r => esc(r.nom)).join('; ')}.</div>` : ''}
     ${tableHTML([{ h: 'Cédula', k: 'ced' }, { h: 'Nombre', k: 'nom' }, { h: 'Calculado hoy', k: 'calc', n: 1 }, { h: 'Archivo', html: x => `<b>${fmt(x.v)}</b>`, n: 1 }, { h: 'Diferencia', html: x => Math.abs(x.dif) > 0.004 ? `<span class="c-cr">${fmt(x.dif)}</span>` : '—', n: 1 }, { h: 'Observación', html: x => `${txtPasQ(x.ced)}${x.nota ? `<div>${esc(x.nota)}</div>` : ''}${x.v > 0 ? '' : `<input type="text" class="qzO" data-ced="${esc(x.ced)}" value="${esc(obs.get(x.ced) ?? (IX.pByCed.get(x.ced)?.qOff?.nota || ''))}" placeholder="Motivo por el que no se pagó" style="width:300px">`}` }], V, { h: 340 })}
     <p class="small muted">Quien está en cero consta en la quincena con 0,00 y su observación.</p>
     <div class="row" style="margin-top:12px"><button class="btn pri" id="qzOk" ${O.mal.length ? 'disabled' : ''}>Cerrar la quincena con estos valores</button><button class="btn" id="qzNo">Cancelar</button></div>`);
    $('#qzNo').onclick = closeModal; $('#qzOk').onclick = async () => { $$('#modalBody .qzO').forEach(i => obs.set(i.dataset.ced, i.value.trim())); $('#qzOk').disabled = true; $('#qzOk').textContent = 'Guardando…';
      const rows = [...T.map(x => { const p = x.p || {}; return { ced: x.ced, nom: x.nom, cia: p.empresa || 'VIESFRUT', cc: p.cc || '', nomina: p.nomina || 'ADMINISTRATIVA', dias: 15, ing: x.v, eg: 0, liq: x.v, derecho: x.v, paga: x.v > 0, qNota: x.v > 0 ? '' : obs.get(x.ced) || p.qOff?.nota || 'No se pagó la quincena', banco: p.tipoPago || '', cta: p.cuenta || '', det: { 'SUELDO BASICO': N(p.sueldo) || DB.config.sbu, 'JORNADA': fraccJornada(p) }, ...(E => E && Math.abs(E.v - x.v) < 0.005 ? { ed: E } : {})(quinEd(anio, m)[x.ced]) }; }), ...fuera.map(r => ({ ...r, ing: 0, liq: 0, paga: false, qNota: obs.get(r.ced) || 'No consta en el archivo del cierre' }))];
      await guardarQuincena(anio, m, rows, { archivo: f.name }); closeModal(); listo?.(); }; };
  inp.click();
}
function excelRespaldo(R) {
  const detK = uniq(R.filas.flatMap(f => Object.keys(f.det || {})));
  XL.write(`${R.cod} ${R.tipo} ${R.label}.xlsx`, [{ name: 'RESPALDO', rows: [[`${DB.config.empresa || 'VIESFRUT'} · RESPALDO DE PAGO ${R.cod} · ${R.tipo} · ${R.label}`], [`Generado por ${nombreUsr(R.u)} el ${new Date(R.ts).toLocaleString('es-EC')} · Estado: ${R.estado}${R.fechaPago ? ' · Fecha de pago ' + R.fechaPago : ''}`], [],
    ['N°', 'CEDULA', 'NOMBRE', 'EMPRESA', 'NOMINA', 'CENTRO DE COSTO', 'DIAS', 'TOTAL INGRESOS', 'TOTAL EGRESOS', 'LIQUIDO', 'BANCO / PAGO', 'CUENTA', ...detK], ...R.filas.map((f, i) => [i + 1, f.ced, f.nom, f.cia, f.nomina, f.cc, f.dias, f.ing, f.eg, f.liq, f.banco, f.cta, ...detK.map(k => f.det?.[k] ?? '')]), ['', '', 'TOTAL', '', '', '', '', R.ing, r2(sum(R.filas, f => f.eg)), R.total]], widths: [5, 12, 36, 12, 13, 18, 6, 12, 12, 12, 16, 16] },
    hojaBanco(R.filas.map(f => ({ ced: f.ced, nom: f.nom, cia: f.cia, liquido: f.liq, pago: f.banco, cuenta: f.cta })), 'ARCHIVO PAGO')]);
}
/* ---------- Vista Nómina · Cierres y respaldos ---------- */
function renderCierres() {
  const hoy = todayIso(), oi = opInfo(hoy); if (!CTX.anio) CTX.anio = oi.anio; const L = cortesDe(CTX.anio);
  if (!CTX.mes) CTX.mes = (L.find(r => oi.anio === CTX.anio && oi.semana >= r.sIni && oi.semana <= r.sFin) || L[0]).m;
  const anios = uniq([...DB.calendario.map(c => c.anio), ...Object.keys(DB.cortesPago || {}).map(Number)]).sort(), puedeC = can('nomina', 'cerrar') || esPriv();
  const estMes = r => { const ws = []; for (let s = r.sIni; s <= r.sFin; s++) ws.push(s); const cer = ws.filter(s => DB.cierres[wkKey(CTX.anio, s)]).length, q = respVig('QUINCENA', CTX.anio, String(r.m)), f = respVig('FIN DE MES', CTX.anio, String(r.m)); return { ws, cer, q, f }; };
  const card = r => { const e = estMes(r), on = r.m === CTX.mes, cur = oi.anio === CTX.anio && oi.semana >= r.sIni && oi.semana <= r.sFin;
    return `<button class="mesC${on ? ' on' : ''}${cur ? ' cur' : ''}" data-mes="${r.m}"><b>${MESES[r.m - 1]}</b><span>S${r.sIni}–${r.sFin}</span><span class="st"><i class="${e.cer === e.ws.length ? 'ok' : e.cer ? 'wa' : ''}" title="semanas cerradas">${e.cer}/${e.ws.length} sem</i><i class="${e.q ? 'ok' : ''}" title="quincena">Q</i><i class="${e.f ? 'ok' : ''}" title="fin de mes">FDM</i></span></button>`; };
  const r = L.find(x => x.m === CTX.mes), e = estMes(r);
  const filaSem = s => { const R = weekRange(CTX.anio, s), k = wkKey(CTX.anio, s), c = DB.cierres[k], rs = respVig('SEMANAL', CTX.anio, String(s)), ap = (DB.aprobNomina || {})['SEM|' + k]?.estado;
    return `<tr><td><b>Semana ${s}</b>${s === r.qSem ? ' <span class="pill" style="background:#fff4c2">Q</span>' : ''}${s === r.fSem ? ' <span class="pill" style="background:#dcf5df">FDM</span>' : ''}<div class="small muted">${fmtDate(R.ini)} al ${fmtDate(R.fin)} · pago ${fmtDate(addDays(R.fin, 5))}</div></td>
     <td>${c ? `<span class="pill ok">CERRADA</span><div class="small muted">${esc(nombreUsr(c.u))} · ${new Date(c.fecha).toLocaleDateString('es-EC')}</div>` : '<span class="pill nd">ABIERTA</span>'}${ap ? `<div class="small">aprobación: ${esc(ap)}</div>` : ''}</td>
     <td class="n">${c ? money(c.liquido) : '—'}<div class="small muted">${c ? c.trabajadores + ' roles' : ''}</div></td>
     <td>${rs ? `<b>${esc(rs.cod)}</b><div class="small muted">${rs.n} pagos · ${money(rs.total)}</div>` : c && puedeC ? `<button class="btn sm" data-rsw="${s}">Generar respaldo</button>` : '<span class="muted small">se genera al cerrar</span>'}</td>
     <td>${rs ? `<button class="btn sm" data-rx="${rs.id}">Excel</button> ` : ''}<button class="btn sm" data-gow="${s}">${c ? 'Ver rol' : 'Ir a cerrar'}</button></td></tr>`; };
  const L2 = (DB.respaldos || []).filter(x => x.anio === CTX.anio).sort((a, b) => b.ts.localeCompare(a.ts));
  $('#v-cierres').innerHTML = `<h1 class="vt">Cierres y respaldos de pago</h1><p class="vs">Siga el calendario de pagos: cierre cada semana (anticipo semanal), genere la quincena y cierre el mes. Cada cierre guarda un respaldo con el detalle de pago para consultarlo o descargarlo después.</p>${can('datos') ? `<div class="row" style="margin:-4px 0 12px"><button class="btn pri" id="ciBk">⬇ Descargar respaldo de la base de datos</button><span class="small muted">${DB.config.ultRespaldo ? 'Último: ' + esc(fmtDate(DB.config.ultRespaldo.slice(0, 10))) : 'Aún no se ha descargado ningún respaldo'}</span></div>` : ''}
  <div class="card"><div class="row" style="align-items:flex-end"><label class="f">Año<select id="ciA">${anios.map(a => opt(a, a, a === CTX.anio)).join('')}</select></label><span class="small muted">Calendario según Parámetros → Cortes de pago</span><span class="right"></span><button class="btn sm" id="ciPar">Ver cortes de pago</button></div>
   <div class="mesG">${L.map(card).join('')}</div></div>
  <div class="card"><h3>${MESES[r.m - 1]} ${CTX.anio} · corte semanas ${r.sIni} a ${r.sFin} (${fmtDate(weekRange(CTX.anio, r.sIni).ini)} al ${fmtDate(weekRange(CTX.anio, r.sFin).fin)})</h3>
   <div class="pasosC"><div class="pc ${e.cer === e.ws.length ? 'ok' : ''}"><b>1 · Anticipos semanales</b><span>${e.cer} de ${e.ws.length} semanas cerradas</span></div><div class="pc ${e.q ? 'ok' : ''}"><b>2 · Quincena</b><span>semana ${r.qSem} · pago ${fmtDate(r.qPago)}${e.q ? ' · ' + money(e.q.total) : ''}</span></div><div class="pc ${e.f ? 'ok' : ''}"><b>3 · Fin de mes</b><span>semana ${r.fSem} · pago ${fmtDate(r.fPago)}${e.f ? ' · ' + money(e.f.total) : ''}</span></div></div>
   <h3 style="margin-top:12px">1 · Anticipos semanales</h3><div class="tw" style="max-height:none"><table class="t"><thead><tr><th>Semana</th><th>Estado</th><th class="n">Líquido</th><th>Respaldo</th><th></th></tr></thead><tbody>${e.ws.map(filaSem).join('')}</tbody></table></div>
   <h3 style="margin-top:14px">2 · Quincena (anticipo del personal mensual)</h3>
   <div class="row" style="align-items:center">${e.q ? `<span class="pill ok">CERRADA</span> <b>${esc(e.q.cod)}</b> · ${e.q.n} personas · ${money(e.q.total)} · ${esc(nombreUsr(e.q.u))} ${new Date(e.q.ts).toLocaleString('es-EC')} <button class="btn sm" data-rx="${e.q.id}">Excel / archivo de pago</button>${puedeReabrir(e.q) ? ` <button class="btn sm dan" data-ran="${e.q.id}">Reabrir quincena</button>` : ''}` : `${quinReab(CTX.anio, r.m) ? `<div class="warnbox" style="flex-basis:100%">${txtQuinReab(quinReab(CTX.anio, r.m))}</div>${puedeC || reabreAdm() ? '<button class="btn pri" id="ciQr">Volver a cerrar con los valores guardados</button>' : ''}` : ''}<span class="small">Anticipo de <b>${fmt(N(DB.config.quincenaPct ?? 0.5) * 100, 0)}%</b> del sueldo básico asignado al personal administrativo y de pago mensual; en <b>tiempo parcial</b> es proporcional a las horas de contrato (ej.: media jornada → 25%). Se descuenta automáticamente en la nómina de fin de mes.</span>${puedeC ? `<label class="f" style="flex:0 0 120px">% anticipo<input type="number" id="ciQp" min="0" max="100" value="${fmt(N(DB.config.quincenaPct ?? 0.5) * 100, 0)}"></label><button class="btn pri" id="ciQ">Cerrar quincena</button>${verAdmin() ? '<button class="btn" id="ciQe">Cerrar con valores de un Excel</button>' : ''}` : ''}`}</div>
   <h3 style="margin-top:14px">3 · Cierre de fin de mes</h3>
   <div class="row" style="align-items:center">${e.f ? `<span class="pill ok">MES CERRADO</span> <b>${esc(e.f.cod)}</b> · ${e.f.n} personas · líquido ${money(e.f.total)} · ${esc(nombreUsr(e.f.u))} ${new Date(e.f.ts).toLocaleString('es-EC')} <button class="btn sm" data-rx="${e.f.id}">Excel / archivo de pago</button>${reabreProc() ? ` <button class="btn sm dan" data-ran="${e.f.id}">Reabrir mes</button>` : ''}` : `<span class="small">Consolida las semanas ${r.sIni} a ${r.sFin}: descuenta los anticipos semanales y la quincena, y guarda el respaldo de la nómina de fin de mes.</span>${puedeC ? '<button class="btn pri" id="ciF">Cerrar mes y generar respaldo</button>' : ''}`}<button class="btn sm" id="ciVer">Ver nómina del mes</button></div></div>
  <div class="card"><h3>Respaldos de pago ${CTX.anio} (${L2.length})</h3>${tableHTML([{h: 'Código', html: x => `<b>${esc(x.cod)}</b>`}, {h: 'Tipo', k: 'tipo'}, {h: 'Período', k: 'label'}, {h: 'Pago', f: x => fmtDate(x.fechaPago)}, {h: 'Personas', k: 'n', n: 1, d: 0}, {h: 'Total $', k: 'total', n: 1}, {h: 'Generado', f: x => nombreUsr(x.u) + ' · ' + new Date(x.ts).toLocaleString('es-EC')}, {h: 'Estado', html: x => `<span class="pill ${x.estado === 'VIGENTE' ? 'ok' : x.estado === 'ANULADO' ? 'cr' : 'nd'}">${esc(x.estado)}</span>${x.anulado ? `<div class="small muted" style="white-space:normal;max-width:190px">Reabierto por ${esc(nombreUsr(x.anulado.u))}: ${esc(x.anulado.motivo || '')}</div>` : ''}`}, {h: '', html: x => `<button class="btn sm" data-rx="${x.id}">Excel</button> <button class="btn sm" data-rv="${x.id}">Ver</button>`}], L2, {h: 420})}</div>`;
  if ($('#ciBk')) $('#ciBk').onclick = () => descargarRespaldo().then(() => rr());
  const rr = () => { renderCierres(); applyPerms('cierres'); };
  $('#ciA').onchange = e2 => { CTX.anio = +e2.target.value; CTX.mes = 0; rr(); };
  $$('[data-mes]').forEach(b => b.onclick = () => { CTX.mes = +b.dataset.mes; rr(); });
  $('#ciPar').onclick = () => { PR.tab = 'cortes'; go('param'); };
  $('#ciVer').onclick = () => { NM.modo = 'mensual'; NM.anio = CTX.anio; NM.sIni = r.sIni; NM.sFin = r.sFin; go('nomina'); };
  $$('[data-gow]').forEach(b => b.onclick = () => { NM.modo = 'semanal'; NM.anio = CTX.anio; NM.sem = +b.dataset.gow; go('nomina'); });
  $$('[data-rx]').forEach(b => b.onclick = () => { const R = DB.respaldos.find(x => x.id === b.dataset.rx); excelRespaldo(R); audit('Respaldo descargado', R.cod); });
  $$('[data-rv]').forEach(b => b.onclick = () => { const R = DB.respaldos.find(x => x.id === b.dataset.rv); modal(`<h3>${esc(R.cod)} · ${esc(R.tipo)}</h3><p class="sub">${esc(R.label)} · ${R.n} pagos · ${money(R.total)} · ${esc(R.estado)}</p>${tableHTML([{h: 'Cédula', k: 'ced'}, {h: 'Nombre', k: 'nom'}, {h: 'Empresa', k: 'cia'}, {h: 'C. costo', k: 'cc'}, {h: 'Ingresos', k: 'ing', n: 1}, {h: 'Egresos', k: 'eg', n: 1}, {h: 'Líquido', k: 'liq', n: 1}, {h: 'Pago', k: 'banco'}], R.filas, {h: 420})}<div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cerrar</button></div>`); });
  $$('[data-ran]').forEach(b => b.onclick = () => reabrirRespaldo(DB.respaldos.find(x => x.id === b.dataset.ran), rr));
  $$('[data-rsw]').forEach(b => b.onclick = () => { const s = +b.dataset.rsw, rows = calcRolSemanal(CTX.anio, s).map(CAMPOS_RSP); crearRespaldo('SEMANAL', CTX.anio, String(s), `Semana ${s} ${CTX.anio}`, rows, { fechaPago: addDays(weekRange(CTX.anio, s).fin, 5) }); save(); toast('Respaldo generado'); rr(); });
  if ($('#ciQ')) $('#ciQ').onclick = async () => { DB.config.quincenaPct = Math.max(0, Math.min(100, N($('#ciQp').value))) / 100; cerrarQuincena(CTX.anio, r.m, rr); };
  if ($('#ciQr')) $('#ciQr').onclick = () => restaurarQuincena(CTX.anio, r.m, rr);
  if ($('#ciQe')) $('#ciQe').onclick = () => cargarQuincena(CTX.anio, r.m, rr);
  if ($('#ciF')) $('#ciF').onclick = async () => { const ab = e.ws.filter(s => !DB.cierres[wkKey(CTX.anio, s)]);
    if (ab.length && !await confirmar(`Hay ${ab.length} semana(s) sin cerrar (${ab.join(', ')}). Lo recomendable es cerrarlas primero. ¿Cerrar el mes de todos modos?`)) return;
    if (!e.q && !await confirmar('No se ha generado la quincena de este mes. ¿Continuar con el cierre?')) return;
    const all = calcNominaMensual(CTX.anio, r.sIni, r.sFin, { anticipos: true }); if (!await confirmar(`Cerrar ${MESES[r.m - 1]} ${CTX.anio}: ${all.length} colaboradores · líquido de fin de mes ${money(sum(all, x => x.liquido))}. ¿Generar el respaldo?`)) return;
    const R = crearRespaldo('FIN DE MES', CTX.anio, String(r.m), `Fin de mes ${MESES[r.m - 1]} ${CTX.anio} (S${r.sIni}-${r.sFin})`, all.map(CAMPOS_RSP), { fechaPago: r.fPago, sIni: r.sIni, sFin: r.sFin });
    await saveNow(); toast(`Mes cerrado · respaldo ${R.cod}`); rr(); };
}
