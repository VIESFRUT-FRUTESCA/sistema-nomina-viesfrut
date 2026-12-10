/* Nóminas mensuales entregadas (Compensación y Remuneraciones) Dic 2025 – Nov 2026: base oficial (SUBTOTAL APORTABLE) */
const NOMHIST_ID = 'NOMINAS ENTREGADAS 2025-12 A 2026-11 + RV/XV DIC-FEB';
const NOMHIST_B64 = '';
/* Correcciones puntuales de RRHH sobre nóminas ya entregadas (se aplican una vez) */
const NOMHIST_CORR = [];
function corregirNominas() {
  let n = 0; DB.config.nomHistCorr = DB.config.nomHistCorr || {};
  for (const c of NOMHIST_CORR) { if (DB.config.nomHistCorr[c.id]) continue; const H = DB.nomHist?.[c.k]; if (!H) continue; const cols = DB.nomHistCols, ci = cols.indexOf('ced'), ni = cols.indexOf('nomina');
    const L = H.rows.filter(x => x[ci] === c.ced && (!c.nomina || x[ni] === c.nomina)), R = c.todas ? L : L.slice(0, 1); if (!R.length) continue;
    for (const r of R) for (const [f, v] of Object.entries(c.set)) { const j = cols.indexOf(f); if (j >= 0) r[j] = v; }
    DB.config.nomHistCorr[c.id] = new Date().toISOString(); n++; try { audit('Corrección de nómina entregada', `${c.k} · ${c.ced} · ${c.nota}`); } catch (e) { } }
  return n;
}
async function asegurarNominasEntregadas() {
  if (!DB) return 0; DB.nomHist = DB.nomHist || {};
  const bin = atob(NOMHIST_B64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const d = JSON.parse(await bytesATexto(u)); let n = 0;
  if (!DB.nomHistCols) DB.nomHistCols = d.nomHistCols;
  const ver = DB.config.nomHistCargado === NOMHIST_ID, ci = d.nomHistCols.indexOf('ced'), ei = d.nomHistCols.indexOf('emp'), ni = d.nomHistCols.indexOf('nomina');
  for (const [k, v] of Object.entries(d.nomHist)) {
    if (!DB.nomHist[k] || !(DB.nomHist[k].rows || []).length) { DB.nomHist[k] = v; n++; continue; }
    if (ver) continue; // filas que faltan (p. ej. nóminas aisladas RV / XV de Dic 2025 – Feb 2026)
    const have = new Set(DB.nomHist[k].rows.map(r => r[ci] + '|' + r[ei] + '|' + r[ni])); let a = 0;
    for (const r of v.rows) if (!have.has(r[ci] + '|' + r[ei] + '|' + r[ni])) { DB.nomHist[k].rows.push(r); a++; }
    if (a) n++;
  }
  n += corregirNominas();
  if (n || !ver) { DB.config.nomHistCargado = NOMHIST_ID; try { audit('Nóminas entregadas incorporadas', `${n} meses (${NOMHIST_ID})`); } catch (e) { } }
  return n;
}
