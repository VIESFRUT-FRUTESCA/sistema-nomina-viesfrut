/* =====================================================================
   Control de colaboradores reportados en varias áreas el mismo día
   ===================================================================== */
const areaLbl = l => l._a === 'EMPAQUE' ? 'EMPAQUE' + (l.cc ? ' · ' + l.cc : '') : l._a === 'NOVEDAD' ? 'NOVEDAD' : l._a;
function reportesPersona(ced, nom, fecha) { return DB.labores.filter(l => l.f === fecha && (ced ? l.ced === ced : (!l.ced && l.nom === nom))); }
function fraccionJornada(l) {
  const u = norm(l.uni);
  if (l._a === 'COSECHA') return l.cod === 'CO02' ? 1 : (u === 'JORNAL' ? N(l.cant) : 0);
  if (l._a === 'EMPAQUE') return IX.empCod.has(l.cod) ? 1 : (u === 'JORNAL' ? N(l.cant) : 0.25);
  if (l._a === 'NOVEDAD') return 1;
  if (u === 'JORNAL') return N(l.cant);
  if (/^HECT/.test(u)) { const c = IX.codCargo.get(l.cod) || 'LOTERO'; const mx = progCfg(c).max || 2; return N(l.cant) / mx; }
  return 0.25;
}
/* registros del día del colaborador fuera del contexto actual */
function otrosReportes(ced, nom, fecha, excl) { return reportesPersona(ced, nom, fecha).filter(l => !excl || !excl(l)); }
function multiBadge(ced, nom, fecha, excl) {
  const L = otrosReportes(ced, nom, fecha, excl); if (!L.length) return '';
  const areas = uniq(L.map(areaLbl));
  return `<span class="mlt" data-mced="${esc(ced || '')}" data-mnom="${esc(nom || '')}" data-mf="${fecha}" title="Ver lo reportado en otras áreas">⚠ ${esc(areas.join(' + '))}</span>`;
}
function esMulti(ced, nom, fecha) { const L = reportesPersona(ced, nom, fecha); return uniq(L.map(l => areaLbl(l) + '|' + (l.grp || l.id))).length > 1 || uniq(L.map(areaLbl)).length > 1; }
function detalleMulti(ced, nom, fecha) {
  const L = reportesPersona(ced, nom, fecha), carga = sum(L, fraccionJornada), nombreUsr = u => DB.usuarios.find(x => x.usuario === u)?.nombre || u || '—';
  modal(`<h3>Labores reportadas el ${fmtDate(fecha)} · ${esc(nom || IX.pByCed.get(ced)?.nombre || ced)}</h3>
   <div class="kpis"><div class="kpi ${carga > 1.05 ? 'cr' : carga > 0.95 ? 'ok' : 'wa'}"><div class="l">Jornada ocupada</div><div class="v">${fmtP(carga)}</div><div class="d">${carga > 1.05 ? 'excede una jornada: revise el horario' : 'dentro de la jornada'}</div></div><div class="kpi"><div class="l">Áreas</div><div class="v">${uniq(L.map(areaLbl)).length}</div><div class="d">${esc(uniq(L.map(areaLbl)).join(' · '))}</div></div><div class="kpi"><div class="l">Total del día</div><div class="v">${money(sum(L, l => l.tot))}</div></div></div>
   ${tableHTML([{h: 'Área', f: areaLbl}, {h: 'Hacienda / empacadora', k: 'hac'}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Cantidad', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: '% jornada', f: l => fmtP(fraccionJornada(l))}, {h: 'Total $', k: 'tot', n: 1}, {h: 'Registrado por', f: l => nombreUsr(l.usr)}, {h: 'Observación', f: l => l.obsMulti || l.obs || '', wrap: 1}], L)}
   <div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
}
document.addEventListener('click', e => { const b = e.target.closest('.mlt'); if (!b) return; e.preventDefault(); e.stopPropagation(); detalleMulti(b.dataset.mced, b.dataset.mnom, b.dataset.mf); }, true);
/* validación al registrar: personas = [{ced, nom, frac}] ; devuelve null si cancela, '' si no hay conflictos, u observación */
async function validarMultiArea(personas, fecha, areaNueva, excl) {
  const C = personas.map(p => { const L = otrosReportes(p.ced, p.nom, fecha, excl); return { ...p, L, carga: sum(L, fraccionJornada) + N(p.frac ?? 1) }; }).filter(x => x.L.length);
  if (!C.length) return { obs: '', ceds: new Set() };
  const lin = C.slice(0, 12).map(x => `• ${x.nom}: ${uniq(x.L.map(l => areaLbl(l) + ' ' + l.cod + ' ' + fmt(l.cant) + ' ' + (l.uni || '').toLowerCase())).join(' / ')} → jornada ${fmtP(x.carga)}${x.carga > 1.05 ? ' ⚠ EXCEDE' : ''}`).join('\n');
  const exc = C.filter(x => x.carga > 1.05).length;
  if (!await confirmar(`${C.length} colaborador(es) ya fueron reportados hoy en otra área:\n\n${lin}${C.length > 12 ? '\n…' : ''}\n\n${exc ? exc + ' superan una jornada completa. ' : ''}¿Desea continuar con el registro en ${areaNueva}?`)) return null;
  let obs = '';
  while (obs.length < 10) { obs = (await pedir(`Observación obligatoria (mín. 10 caracteres): indique el horario y la coherencia de las labores.\nEj.: "Empaque 06:00-11:00, ${areaNueva.toLowerCase()} 13:00-16:00"`, '') || '').trim(); if (!obs) return null; }
  audit('Registro en varias áreas', `${fecha} ${areaNueva} · ${C.map(x => x.nom).join(', ')} · ${obs}`);
  return { obs: 'MULTIÁREA: ' + obs, ceds: new Set(C.map(x => x.ced || 'N:' + x.nom)) };
}
function marcarMulti(l, v) { if (v && v.ceds.has(l.ced || 'N:' + l.nom)) { l.obsMulti = v.obs; l.multi = true; } return l; }
