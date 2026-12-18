/* =====================================================================
   INGRESO CAMPO · programa de trabajo diario por cargo (plantilla)
   ===================================================================== */
const PROG_DEF = {
  LOTERO: { cod: 'LC01', ciclo: 6, max: 2 }, DESHOJADOR: { cod: 'LC05', ciclo: 6, max: 4 }, 'LOTERO POLIVALENTE': { cod: 'LC01', ciclo: 6, max: 2 },
  SELECTOR: { cod: 'LC10D', ciclo: 30, max: 3 }, 'CONTROLADOR DE MALEZA': { cod: 'LC14G', ciclo: 30, max: 5 }, DESCHANTADOR: { cod: 'LC11', ciclo: 24, max: 2 },
  REGADOR: { cod: 'LC19G', ciclo: 0, max: 0 }, BOMBERO: { cod: 'LC17D', ciclo: 0, max: 0 }, GUARDIA: { cod: 'GU01', ciclo: 0, max: 0 }
};
/* configuración del cargo; el ciclo es por semana: semana cerrada = valor congelado al cierre, semana abierta = último cambio vigente */
function progCfg(c, f) {
  const b = { ...PROG_DEF[c], ...((DB.config.progCampo || {})[c] || {}) }; f = f || IC.fecha || todayIso();
  try { const o = opInfo(f), k = wkKey(o.anio, o.semana), cz = DB.cierres?.[k]?.frecuencias; if (cz && cz[c] != null) return { ...b, ciclo: cz[c] };
    const ini = weekRange(o.anio, o.semana).ini, H = ((DB.config.cicloHist || {})[c] || []).filter(h => h.ini <= ini).sort((a, x) => a.ini.localeCompare(x.ini)); if (H.length) b.ciclo = H[H.length - 1].ciclo; } catch (e) {}
  return b;
}
const esAdminSis = () => !!(USR?.propietario || verAdmin());
const empresaDeHac = h => (DB.config.empresaHac || {})[h] || 'VIESFRUT';
const IC = { fecha: '', hac: '', col: 'VIESFRUT', plan: {}, grp: '', key: '', resumen: false, open: new Set() };
const esPersonalCampo = p => p && !esPasivo(p) && p.nomina !== 'ADMINISTRATIVA' && IX.haciendas.includes(hacBase(p.cc)) && !/EMPAQUE/.test(norm(p.cargo));
function laboresCampoList() { return DB.tarCampo.filter(t => areaDe(t.cod) === 'CAMPO' && norm(t.status) !== 'INACTIVO'); }
/* ---------- División de una hacienda entre administradores por lotes (Configuración › Administradores por lote) ---------- */
const loteKey = x => { const s = String(x ?? '').trim().toUpperCase(); return /^\d+$/.test(s) ? String(+s) : s; };
const parseLotes = s => { const out = []; String(s || '').replace(/(\d)\s*(?:-|al|a|hasta)\s*(\d)/gi, '$1-$2').split(/[,;\s]+/).filter(Boolean).forEach(t => { const m = t.match(/^(\d+)-(\d+)$/), mp = t.toUpperCase().match(/^([A-Z]+\d*\.)(\d+)-(?:\1)?(\d+)$/); if (m) { const a = +m[1], b = +m[2]; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(String(i)); } else if (mp) { const a = +mp[2], b = +mp[3]; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(mp[1] + i); } else if (!/^(Y|E|DEL|LOTE|LOTES)$/i.test(t)) out.push(loteKey(t)); }); return uniq(out); };
const rangoTxt = L => { const n = L.filter(x => /^\d+$/.test(x)).map(Number).sort((a, b) => a - b), o = L.filter(x => !/^\d+$/.test(x)), r = []; for (let i = 0; i < n.length; i++) { let j = i; while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++; r.push(j > i ? n[i] + '-' + n[j] : String(n[i])); i = j; } const g = new Map(), sueltos = []; o.forEach(x => { const m = String(x).match(/^([A-Z]+\d*\.)(\d+)$/i); if (m) { if (!g.has(m[1])) g.set(m[1], []); g.get(m[1]).push(+m[2]); } else sueltos.push(x); }); for (const [p, v] of g) { v.sort((a, b) => a - b); for (let i = 0; i < v.length; i++) { let j = i; while (j + 1 < v.length && v[j + 1] === v[j] + 1) j++; r.push(j > i ? p + v[i] + '-' + p + v[j] : p + v[i]); i = j; } } return [...r, ...sueltos].join(', '); };
function adminsHac(hac) {
  const C = DB.config; if (!C.adminLotes) C.adminLotes = {};
  if (!C.adminLotesIni) {
    C.adminLotesIni = 1; const h = (IX.haciendas || []).find(x => norm(x) === 'PORVENIR');
    if (h && !C.adminLotes[h]) { const busca = ap => { const L = DB.personal.filter(p => !esPasivo(p) && norm(p.nombre).startsWith(ap)), A = L.filter(p => /MAYORDOMO|ADMINISTRADOR/.test(norm((p.cargo || '') + ' ' + (p.subcargo || '')))), x = A.length === 1 ? A[0] : L.length === 1 ? L[0] : null; return x ? { ced: x.cedula, nombre: x.nombre } : { ced: '', nombre: ap }; }; C.adminLotes[h] = [['CAMACHO', '9-20'], ['LUNA', '6, 21-23'], ['CALDERON', '1-9']].map(([ap, l]) => ({ ...busca(ap), lotes: parseLotes(l) })); }
  }
  return C.adminLotes[hac] || [];
}
/* cada administrador de una hacienda dividida es un SECTOR (A, B, C…) con sus lotes; con un solo administrador, toda la hacienda */
const admTieneLote = (a, l) => { const A = adminsHac(l.hacienda); return A.length <= 1 && A[0] === a ? true : (a.lotes || []).includes(loteKey(l.lote)); };
const adminsDeLote = (hac, lote) => { const l = DB.lotes.find(x => x.hacienda === hac && loteKey(x.lote) === loteKey(lote)) || { lote, area: '' }; return adminsHac(hac).filter(a => admTieneLote(a, l)); };
function lotesDeUsuario(hac) { const L = DB.lotes.filter(l => l.hacienda === hac); if (!USR || USR.superusuario || esPriv()) return L; const yo = adminsHac(hac).find(a => a.ced && a.ced === USR.cedula); return yo ? L.filter(l => admTieneLote(yo, l)) : L; }
function renderAdminLotes(B, done) {
  const ed = can('param', 'editar'); if (!PR.alH || !IX.haciendas.includes(PR.alH)) PR.alH = IX.haciendas.find(h => norm(h) === 'PORVENIR') || IX.haciendas[0];
  const hac = PR.alH, A = adminsHac(hac), lotes = DB.lotes.filter(l => l.hacienda === hac).sort((a, b) => String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true }));
  const cands = DB.personal.filter(p => !esPasivo(p) && (hacBase(p.cc) === hac || /MAYORDOMO|ADMINISTRADOR/.test(norm((p.cargo || '') + ' ' + (p.subcargo || ''))))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const optP = ced => '<option value="">— vincular colaborador —</option>' + cands.map(p => `<option value="${esc(p.cedula)}"${p.cedula === ced ? ' selected' : ''}>${esc(p.nombre)} · ${esc(p.subcargo || p.cargo || '')} · ${esc(p.cc || '')}</option>`).join('');
  const porLote = lotes.map(l => ({ l, a: adminsHac(hac).filter(x => admTieneLote(x, l)) })), sinA = porLote.filter(x => !x.a.length), comp = porLote.filter(x => x.a.length > 1);
  B.innerHTML = `<h3>Administradores por sector</h3><p class="sub">Cuando una hacienda tiene más de un administrador, su hectareaje se divide en <b>sectores</b>: cada administrador es un sector (A, B, C… en el orden de la lista) con los lotes que se le asignan (rangos como 9-20 y lotes sueltos separados por comas). Con un solo administrador toda la hacienda es <b>Sector A</b>. El personal operativo se sigue asignando por lotes. Un cambio en la división rige desde el corte que elija (mes o año).</p>
   <div class="row" style="margin-bottom:10px;align-items:flex-end"><label class="f">Hacienda<select id="alH">${opts(IX.haciendas, hac)}</select></label>${ed ? '<button class="btn pri" id="alAdd">+ Administrador</button>' : ''}<span class="small muted">${lotes.length} lotes · ${fmt(sum(lotes, l => N(l.ha)), 2)} ha · ${A.length ? A.length + ' administradores' : 'sin división (un solo administrador)'}</span></div>
   ${A.length ? `<div class="tw"><table class="t"><thead><tr><th>Sector</th><th>Administrador</th><th>Colaborador vinculado</th><th>Lotes del sector</th><th class="n">Lotes</th><th class="n">Ha</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${A.map((a, i) => { const Ls = lotes.filter(l => admTieneLote(a, l)); return `<tr><td><b>${A.length > 1 ? 'Sector ' + (SECTORES_LOTE[i] || i + 1) : 'Sector A (toda la hacienda)'}</b></td><td>${ed ? `<input type="text" data-aln="${i}" value="${esc(a.nombre || '')}" style="width:170px">` : esc(a.nombre)}</td><td>${ed ? `<select data-alp="${i}" style="max-width:320px">${optP(a.ced)}</select>` : esc(IX.pByCed.get(a.ced)?.nombre || '—')}${a.ced && DB.usuarios.some(u => u.cedula === a.ced) ? ' <span class="pill ok">con usuario</span>' : a.ced ? ' <span class="pill nd">sin usuario</span>' : ''}</td><td>${ed ? `<input type="text" data-all="${i}" value="${esc(rangoTxt(a.lotes || []))}" style="width:220px" placeholder="ej.: 9-20 o 6, 21-23">` : esc(rangoTxt(a.lotes || []))}</td><td class="n">${Ls.length}</td><td class="n">${fmt(sum(Ls, l => N(l.ha)), 2)}</td>${ed ? `<td><button class="btn sm dan" data-ald="${i}" title="Quitar de la división">✕</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>
   <h4 style="margin-top:14px">Lotes de ${esc(hac)}</h4><div style="display:flex;flex-wrap:wrap;gap:6px">${porLote.map(({ l, a }) => `<span class="pill ${!a.length ? 'cr' : a.length > 1 ? 'wa' : 'ok'}" title="${esc(a.map(x => x.nombre).join(' y ') || 'sin administrador')}">Lote ${esc(l.lote)} · ${esc(a.map(x => (x.nombre || '').split(' ')[0]).join(' / ') || '—')}</span>`).join('')}</div>
   <p class="small muted" style="margin-top:6px">${comp.length ? 'Compartidos: ' + comp.map(x => esc(x.l.lote)).join(', ') + '. ' : ''}${sinA.length ? '<b class="c-cr">Sin administrador: ' + sinA.map(x => esc(x.l.lote)).join(', ') + '.</b>' : 'Todos los lotes tienen administrador.'}</p>` : '<div class="note">Esta hacienda no está dividida. Pulse “+ Administrador” para asignar lotes a dos o más administradores.</div>'}`;
  $('#alH').onchange = e => { PR.alH = e.target.value; renderParametros(PR._last); };
  if (!ed) return;
  const C = () => { const M = DB.config.adminLotes; if (!M[hac]) M[hac] = []; return M[hac]; };
  const acceso = () => { for (const a of C()) if (a.ced) for (const u of DB.usuarios.filter(u => u.cedula === a.ced)) { if (perfilDe(u)?.alcance === 'HACIENDA' && !(u.haciendas || []).includes(hac)) u.haciendas = [...(u.haciendas || []), hac]; if (perfilDe(u)?.alcance === 'SECTOR') { const sc = IX.fla.get(hac)?.sector; if (sc && !(u.sectores || []).includes(sc)) u.sectores = [...(u.sectores || []), sc]; } } }; // cada administrador queda con acceso a su hacienda/sector
  const ok = det => { acceso(); audit('Administradores por sector', hac + ': ' + det); done(); renderParametros(PR._last); };
  const conCorte = (mutar, det) => divCambio(hac, () => mutar(), det, okk => okk ? ok(det) : renderParametros(PR._last));
  $('#alAdd').onclick = () => conCorte(() => C().push({ ced: '', nombre: 'ADMINISTRADOR ' + (C().length + 1), lotes: [] }), 'nuevo administrador (sector ' + (SECTORES_LOTE[C().length] || '') + ')');
  $$('[data-aln]').forEach(x => x.onchange = () => { C()[+x.dataset.aln].nombre = norm(x.value); ok('nombre ' + norm(x.value)); });
  $$('[data-alp]').forEach(x => x.onchange = () => { const a = C()[+x.dataset.alp], p = IX.pByCed.get(x.value); a.ced = x.value; if (p) a.nombre = p.nombre; ok('vinculado ' + (p?.nombre || '—')); });
  $$('[data-all]').forEach(x => x.onchange = () => { const a = C()[+x.dataset.all], L = parseLotes(x.value); conCorte(() => { a.lotes = L; }, (a.nombre || '') + ' → lotes ' + rangoTxt(L)); });
  $$('[data-ald]').forEach(b => b.onclick = async () => { const i = +b.dataset.ald, a = C()[i]; if (!await confirmar('¿Quitar a ' + (a.nombre || 'este administrador') + ' de la división de ' + hac + '?')) return; conCorte(() => C().splice(i, 1), 'quitado ' + (a.nombre || '')); });
}
/* cambio en la división de una hacienda por sectores: si algún lote cambia de sector, pide desde qué corte rige y lo deja en el historial */
async function divCambio(hac, mutar, det, fin) {
  const M = DB.config.adminLotes || (DB.config.adminLotes = {}); if (!M[hac]) M[hac] = [];
  const mapa = () => new Map(DB.lotes.filter(l => l.hacienda === hac).map(l => [String(l.lote).toUpperCase(), sectorActualLote(l)]));
  const antes = mapa(), copia = JSON.parse(JSON.stringify(M[hac])); mutar(M[hac]); const desp = mapa(), dif = [...desp].filter(([k, v]) => antes.get(k) !== v);
  if (dif.length) {
    const d = await pedirVigencia(`${esc(hac)} · ${esc(det)}<br>Cambian de sector ${dif.length} lote(s): ${dif.slice(0, 12).map(([k, v]) => `${esc(k)} (${esc(antes.get(k))} → ${esc(v)})`).join(', ')}${dif.length > 12 ? '…' : ''}`);
    if (!d) { M[hac] = copia; return fin(false); }
    dif.forEach(([k, v]) => regCambioEstructura('SECTOR', hac + '|' + k, antes.get(k), v, d));
  }
  audit('División por sectores', hac + ': ' + det); fin(true);
}
function adminCampo(hac) {
  if (PERF()?.id === 'JEFE_CAMPO' && (USR.haciendas || []).includes(hac)) return { p: IX.pByCed.get(USR.cedula), fuente: 'clave' };
  const u = DB.usuarios.find(u => u.perfil === 'JEFE_CAMPO' && (u.haciendas || []).includes(hac) && estadoUsuario(u).ok);
  if (u) return { p: IX.pByCed.get(u.cedula), fuente: 'usuario' };
  const p = DB.personal.find(p => !esPasivo(p) && p.cc === hac && /ADMINISTRADOR/.test(norm((p.cargo || '') + ' ' + (p.subcargo || '') + ' ' + (p.cargoFinca || ''))));
  return p ? { p, fuente: 'listado' } : null;
}
/* labores propias de cada cargo (tabla Labores por cargo); el resto se asigna con "+" como extraordinaria */
const cargoBaseLab = c => c === 'LOTERO POLIVALENTE' ? 'LOTERO' : c;
function laboresDeCargo(c) { const cb = norm(cargoBaseLab(c)), L = (DB.laboresCargo || []).filter(x => norm(x.cargo) === cb).map(x => x.cod); const d = progCfg(c).cod; if (d && !L.includes(d)) L.unshift(d); return uniq(L).filter(cod => IX.tar.get(cod)); }
const lotesTxt = s => String(s || '').split(/[-,;\s/]+/).map(x => x.trim()).filter(Boolean);
const esHectCargo = c => /^HECT/.test(norm(IX.tar.get(progCfg(c).cod)?.unidad || 'HECT'));
/* control de hectáreas por lote: lo reportado (ciclo de la labor o semana) no debe superar las ha registradas del lote */
let _labRec = { k: '', L: [] };
function labRecientes() { const k = IC.hac + '|' + IC.fecha + '|' + DB.labores.length; if (_labRec.k !== k) { const d = addDays(IC.fecha, -45); _labRec = { k, L: DB.labores.filter(l => l._a === 'CAMPO' && l.f >= d && l.f <= IC.fecha && hacBase(l.hac) === IC.hac && l.lote) }; } return _labRec.L; }
/* categoría del cargo para ordenar y colorear: 1 culturales · 2 cíclicas · 3 fijas · 4 esporádicas */
const CAT_CARGO = { 'LOTERO': 1, 'LOTERO POLIVALENTE': 1, 'DESHOJADOR': 1, 'DESTALLADOR': 1, 'SELECTOR': 2, 'CONTROLADOR DE MALEZA': 2, 'DESCHANTADOR': 2, 'GUARDIA': 3, 'BOMBERO': 3, 'REGADOR': 3 };
const CAT_ORD = ['LOTERO', 'DESHOJADOR', 'DESTALLADOR', 'LOTERO POLIVALENTE', 'SELECTOR', 'CONTROLADOR DE MALEZA', 'DESCHANTADOR', 'GUARDIA', 'BOMBERO', 'REGADOR'];
function catCargo(c) { if (CAT_CARGO[c]) return CAT_CARGO[c]; if (N(progCfg(c).ciclo)) return 2; return /^JORN/.test(norm(IX.tar.get(progCfg(c).cod)?.unidad || '')) ? 3 : 4; }
const ordenCargos = L => [...L].sort((a, b) => catCargo(a) - catCargo(b) || ((CAT_ORD.indexOf(a) + 1 || 99) - (CAT_ORD.indexOf(b) + 1 || 99)) || a.localeCompare(b));
/* condición de pago de cada labor (por semana, como el ciclo): S = 1 vuelta semanal · D = 2 vueltas semanales (doble ha, ½ tarifa) · C = cíclica (ciclo del cargo) */
const COND_LAB = { S: '1 vuelta por semana · tarifa completa', D: '2 vueltas por semana · ½ tarifa', C: 'Cíclica · según ciclo del cargo' };
const cargoDueno = cod => CARGOS.find(c => laboresDeCargo(c).includes(cod));
function condLabor(cod, f) {
  f = f || IC.fecha || todayIso();
  try { const o = opInfo(f), cz = DB.cierres?.[wkKey(o.anio, o.semana)]?.condLab; if (cz && cz[cod]) return cz[cod];
    const ini = weekRange(o.anio, o.semana).ini, H = ((DB.config.condHist || {})[cod] || []).filter(h => h.ini <= ini).sort((a, x) => a.ini.localeCompare(x.ini)); if (H.length) return H[H.length - 1].cond; } catch (e) {}
  const c = cargoDueno(cod); if (c && catCargo(c) === 2) return 'C';
  const nl = norm(IX.tar.get(cod)?.labor || ''); return /ENFUND|PROTEC|ENSUNCH/.test(nl) && !/1 VUELTA/.test(nl) ? 'D' : 'S';
}
const vueltasLabor = (cod, f) => condLabor(cod, f) === 'D' ? 2 : 1;
/* estándar diario de la labor (máx. ha/día del cargo × vueltas) y alerta de reporte */
function estandarDia(cod) { const t = IX.tar.get(cod); if (!t || !/^HECT/.test(norm(t.unidad))) return 0; const c = cargoDueno(cod); return c ? N(progCfg(c).max) * vueltasLabor(cod) : 0; }
function alertaCant(cod, cant) { const st = estandarDia(cod), q = N(cant); if (!st || !(q > st + 0.009)) return null; return q > st * 1.5 ? { n: 2, st, txt: 'MUY ELEVADO' } : { n: 1, st, txt: 'SOBRE ESTÁNDAR' }; }
const tarEf = (cod, f) => N(IX.tar.get(cod)?.jornal) / vueltasLabor(cod, f);
function cicloDeLabor(cod) { if (condLabor(cod) !== 'C') return 0; for (const c of CARGOS) if (laboresDeCargo(c).includes(cod) && N(progCfg(c).ciclo)) return N(progCfg(c).ciclo); return 0; }
function excesoLote(cod, lote, cant, filaPropia) {
  const t = IX.tar.get(cod); if (!t || !/^HECT/.test(norm(t.unidad)) || !lote || !(N(cant) > 0)) return null;
  const ids = lotesTxt(lote), lots = DB.lotes.filter(l => l.hacienda === IC.hac && ids.includes(String(l.lote)));
  if (!lots.length) return { noReg: true, msg: `Lote ${lote} no está registrado en ${IC.hac}` };
  let ha = sum(lots, l => N(l.ha)); const ciclo = cicloDeLabor(cod), oi = opInfo(IC.fecha), desde = ciclo ? addDays(IC.fecha, -ciclo + 1) : weekRange(oi.anio, oi.semana).ini;
  const cruza = l => lotesTxt(l.lote).some(x => ids.includes(x));
  const prev = sum(labRecientes().filter(l => l.cod === cod && l.f >= desde && !(IC.grp && l.grp === IC.grp) && cruza(l)), l => N(l.cant));
  const hoy = sum(CARGOS.flatMap(c => IC.plan[c] || []).filter(r => r !== filaPropia && r.pres && r.cod === cod && cruza(r)), r => N(r.cant));
  const total = prev + hoy + N(cant), vt = vueltasLabor(cod); ha = ha * vt;
  return total > ha + 0.009 ? { ha, prev, hoy, total, ciclo, msg: `${fmt(total, 2)} ha de ${cod} en lote ${lote} superan las ${fmt(ha, 2)} ha ${vt > 1 ? '(2 vueltas) ' : ''}permitidas ${ciclo ? `en el ciclo de ${ciclo} días` : 'en la semana'} (ya reportado ${fmt(prev + hoy, 2)} ha)` } : null;
}
/* ha pendientes de un lote para la labor: semana (culturales) o ciclo (cíclicas) */
function pendienteLote(cod, lote, filaPropia) {
  const t = IX.tar.get(cod), l0 = DB.lotes.find(l => l.hacienda === IC.hac && String(l.lote) === String(lote)); if (!l0) return null;
  const ha = N(l0.ha); if (!t || !/^HECT/.test(norm(t.unidad))) return { ha, pend: null };
  const ciclo = cicloDeLabor(cod), oi = opInfo(IC.fecha), desde = ciclo ? addDays(IC.fecha, -ciclo + 1) : weekRange(oi.anio, oi.semana).ini, id = String(lote);
  const cruza = l => lotesTxt(l.lote).includes(id);
  const prev = sum(labRecientes().filter(l => l.cod === cod && l.f >= desde && l.f < IC.fecha + 'z' && !(IC.grp && l.grp === IC.grp) && cruza(l)), l => N(l.cant));
  const hoy = sum(CARGOS.flatMap(c => IC.plan[c] || []).filter(r => r !== filaPropia && r.pres && r.cod === cod && cruza(r)), r => N(r.cant));
  const vt = vueltasLabor(cod); return { ha, vt, prev, hoy, pend: Math.max(0, Math.round((ha * vt - prev - hoy) * 100) / 100), ciclo };
}
/* lotes asignados a la persona según la labor (cargo dueño de la labor), si no, su cargo actual */
function lotesPersona(cod, cargo, nom) {
  const due = CARGOS.filter(c => laboresDeCargo(c).includes(cod)); for (const c of [...due, cargo]) { const L = lotesDe(IC.hac, c, nom); if (L.length) return { L, propio: true }; }
  return { L: [], propio: false, cargoA: due[0] || cargo };
}
function loteOpts(cod, sel, fila, cargo) {
  const LP = lotesPersona(cod, cargo, fila?.nom || ''), L = [...LP.L].sort((a, b) => String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true }));
  const ok = !sel || L.some(l => String(l.lote) === String(sel));
  return opt('', LP.propio ? '— lote —' : 'Sin lotes asignados', !sel) + (ok ? '' : opt(sel, sel, true)) + L.map(l => { const pd = cod ? pendienteLote(cod, l.lote, fila) : null; return opt(String(l.lote), `${l.lote}${pd && pd.pend != null ? ` · pend ${fmt(pd.pend, 2)} ha` : ` · ${fmt(N(l.ha), 2)} ha`}`, String(l.lote) === String(sel)); }).join('');
}
/* barra mini de avance del ciclo por colaborador (ha trabajadas en el ciclo ÷ ha a cargo) */
function indiceAvance() { const hac = IC.hac, desde = addDays(IC.fecha, -60), m = new Map(); for (const l of DB.labores) { if (l._a !== 'CAMPO' || l.f > IC.fecha || l.f < desde || hacBase(l.hac) !== hac) continue; const k = l.ced || 'N:' + norm(l.nom); (m.get(k) || m.set(k, []).get(k)).push(l); } return m; }
function avanceDe(r, cargo, idx, nCargo) {
  if (!esHectCargo(cargo)) { const codsJ = laboresDeCargo(cargo), d7 = addDays(IC.fecha, -6), dd = uniq((idx.get(r.ced || 'N:' + norm(r.nom)) || []).filter(l => l.f >= d7 && codsJ.includes(l.cod)).map(l => l.f)).length, pc = dd / 6; return { pc, hecho: dd, haTot: 6, ciclo: 7, jornal: true, c: pc >= 0.9 ? 'var(--good)' : pc >= 0.7 ? '#e0a100' : 'var(--bad,#c0392b)', t: pc >= 0.9 ? 'al día' : pc >= 0.7 ? 'leve atraso' : 'atrasado', propio: true }; }
  const cfg = progCfg(cargo), ciclo = N(cfg.ciclo), mis = lotesDe(IC.hac, cargo, r.nom), vtA = vueltasLabor(cfg.cod), haTot0 = mis.length ? sum(mis, l => haParte(l, cargo, r.nom)) : sum(DB.lotes.filter(l => l.hacienda === IC.hac), l => l.ha) / Math.max(1, nCargo), haTot = haTot0 * (catCargo(cargo) === 2 ? 1 : vtA);
  if (!ciclo || !(haTot > 0)) return null; const codsC = laboresDeCargo(cargo), desde = addDays(IC.fecha, -ciclo + 1);
  const pd = {}; (idx.get(r.ced || 'N:' + norm(r.nom)) || []).forEach(l => { if (l.f >= desde && codsC.includes(l.cod) && /^HECT/.test(norm(l.uni))) pd[l.f] = Math.max(pd[l.f] || 0, N(l.cant)); });
  const hecho = sum(Object.values(pd), v => v), pc = hecho / haTot;
  return { pc, hecho, haTot, ciclo, c: pc >= 0.9 ? 'var(--good)' : pc >= 0.7 ? '#e0a100' : 'var(--bad,#c0392b)', t: pc >= 0.9 ? 'al día' : pc >= 0.7 ? 'leve atraso' : 'atrasado', propio: !!mis.length };
}
function mapaAvance(ced, nom, cargo) {
  const hac = IC.hac, cfg = progCfg(cargo), ciclo = N(cfg.ciclo), mis = lotesDe(hac, cargo, nom), todos = DB.lotes.filter(l => l.hacienda === hac), base = mis.length ? mis : todos;
  const codsC = laboresDeCargo(cargo), hist = DB.labores.filter(l => hacBase(l.hac) === hac && l._a === 'CAMPO' && l.f <= IC.fecha && (l.ced === ced || norm(l.nom) === norm(nom))).sort((a, b) => b.f.localeCompare(a.f));
  const ultimo = lote => { const L = DB.labores.filter(l => hacBase(l.hac) === hac && l._a === 'CAMPO' && l.f <= IC.fecha && codsC.includes(l.cod) && lotesTxt(l.lote).includes(String(lote.lote))).sort((a, b) => b.f.localeCompare(a.f))[0]; return L; };
  const hoyLotes = new Set(lotesTxt(CARGOS.flatMap(c => IC.plan[c] || []).find(r => r.ced === ced)?.lote));
  const tiles = base.map(l => { const u = ultimo(l), dias = u ? Math.round((Date.parse(IC.fecha) - Date.parse(u.f)) / 864e5) : null, p = ciclo && dias != null ? dias / ciclo : null;
    const est = dias == null ? { c: '#9aa5b1', t: 'sin registro' } : !ciclo ? { c: 'var(--accent)', t: `hace ${dias} d` } : p <= 0.8 ? { c: 'var(--good)', t: 'al día' } : p <= 1 ? { c: '#e0a100', t: 'por vencer' } : { c: 'var(--bad,#c0392b)', t: 'atrasado' };
    return { l, u, dias, est, hoy: hoyLotes.has(String(l.lote)) }; });
  const nC = new Set((IC.plan[cargo] || []).map(y => y.ced || y.nom)).size || 1, av = avanceDe({ ced, nom }, cargo, indiceAvance(), nC);
  const haTot = av ? av.haTot : sum(base, l => l.ha), desde = ciclo ? addDays(IC.fecha, -ciclo + 1) : IC.fecha, haCiclo = av ? av.hecho : 0, pc = av ? av.pc : 0, col = av ? av.c : '#9aa5b1';
  const diasRest = ciclo ? Math.max(1, ciclo - 0) : 0, falta = Math.max(0, haTot - haCiclo), ritmo = ciclo ? haTot / ciclo : 0;
  const cnt = k => tiles.filter(x => x.est.t === k).length, urg = x => x.dias == null ? 1e6 : x.dias / (ciclo || 1);
  const ord = tiles.slice().sort((a, b) => (b.hoy - a.hoy) || urg(b) - urg(a));
  const dias = ciclo ? Array.from({ length: Math.min(ciclo, 31) }, (_, i) => addDays(IC.fecha, -Math.min(ciclo, 31) + 1 + i)) : [];
  const haDiaL = d => Math.max(0, ...hist.filter(l => l.f === d && /^HECT/.test(norm(l.uni)) && codsC.includes(l.cod)).map(l => N(l.cant))), maxD = Math.max(ritmo, ...dias.map(haDiaL), 0.01);
  const pct = x => Math.max(0, Math.min(100, x * 100));
  const lotRow = x => { const p = ciclo && x.dias != null ? x.dias / ciclo : null, prox = ciclo && x.dias != null ? ciclo - x.dias : null;
    return `<div class="lr${x.hoy ? ' hoy' : ''}"><div class="lrH"><b>Lote ${esc(x.l.lote)}</b><span class="small muted">${fmt(x.l.ha, 2)} ha${' · sector ' + esc(sectorLoteDe(x.l))}${x.hoy ? ' · <b style="color:var(--accent)">programado hoy</b>' : ''}</span><span class="lrS" style="color:${x.est.c}">${x.est.t}</span></div>
     <div class="lrB"><i style="width:${p == null ? 100 : pct(Math.min(p, 1.25) / 1.25)}%;background:${x.est.c}"></i><span class="mk" style="left:${pct(1 / 1.25)}%"></span></div>
     <div class="lrF small"><span>${x.u ? `última: ${fmtDate(x.u.f)} · ${esc(x.u.cod)}${x.u.ced && x.u.ced !== ced ? ' · ' + esc((x.u.nom || '').split(' ')[0]) : ''}` : 'sin registro de la labor'}</span><span>${x.dias == null ? '' : prox >= 0 ? `próxima en <b>${prox}</b> día(s)` : `<b style="color:var(--bad,#c0392b)">${-prox} día(s) de atraso</b>`}</span></div></div>`; };
  modal(`<div class="mapaA"><div class="maH"><div><h3 style="margin:0">Avance · ${esc(nom)}</h3><p class="sub" style="margin:2px 0 0">${esc(cargo)} · ${esc(hac)} · al ${fmtDate(IC.fecha)}${ciclo ? ` · ciclo ${ciclo} días · ${esc(cfg.cod || '')} ${esc(IX.tar.get(cfg.cod)?.labor || '')}` : ''}</p></div></div>
   <div class="gauge"><div class="gTop"><span class="gP" style="color:${col}">${av ? fmt(Math.min(999, pc * 100), 0) + '%' : '—'}</span><span class="gT">${av ? `<b>${fmt(haCiclo, 2)}</b> de <b>${fmt(haTot, 2)}</b> ha trabajadas en los últimos ${ciclo} días${av.propio ? '' : '<br><span class="muted">sin lotes asignados: meta = hectáreas de la hacienda ÷ personal del cargo</span>'}` : 'Este cargo no tiene ciclo configurado o no hay hectáreas a cargo.'}</span><span class="pill" style="background:${col};color:#fff">${av ? av.t.toUpperCase() : 'SIN DATO'}</span></div>
    <div class="gBar"><i style="width:${pct(Math.min(pc, 1))}%;background:${col}"></i><span class="g70" title="70%"></span><span class="g90" title="90%"></span></div>
    <div class="gLeg small"><span>0%</span><span>70%</span><span>90%</span><span>100%</span></div>
    ${av ? `<div class="gChips"><span><b>${fmt(falta, 2)} ha</b> por cubrir</span><span>ritmo necesario <b>${fmt(ritmo, 2)} ha/día</b></span><span style="color:var(--good)">● ${cnt('al día')} al día</span><span style="color:#b07d00">● ${cnt('por vencer')} por vencer</span><span style="color:var(--bad,#c0392b)">● ${cnt('atrasado')} atrasado(s)</span><span style="color:#8a94a0">● ${cnt('sin registro')} sin registro</span></div>` : ''}</div>
   ${dias.length ? `<h3 style="margin:14px 0 6px">Hectáreas por día (últimos ${dias.length} días)</h3><div class="dChart">${dias.map(d => { const v = haDiaL(d); return `<div class="dC${d === IC.fecha ? ' hoy' : ''}" title="${fmtDate(d)} · ${fmt(v, 2)} ha"><i style="height:${pct(v / maxD)}%;background:${v >= ritmo * 0.9 ? 'var(--good)' : v > 0 ? '#e0a100' : 'transparent'}"></i><span>${d.slice(8)}</span></div>`; }).join('')}<span class="dMeta" style="bottom:${pct(ritmo / maxD)}%" title="ritmo necesario"></span></div>` : ''}
   <h3 style="margin:14px 0 6px">Cumplimiento por lote <span class="small muted">(barra = días desde la última labor frente al ciclo; la línea marca el vencimiento)</span></h3>
   <div class="lrL">${ord.map(lotRow).join('') || '<p class="muted">La hacienda no tiene lotes registrados.</p>'}</div>
   <details style="margin-top:12px"><summary><b>Últimas labores de ${esc(nom.split(' ').slice(-2).join(' '))}</b></summary>${tableHTML([{h: 'Fecha', f: l => fmtDate(l.f)}, {h: 'Labor', f: l => l.cod + ' · ' + l.lab}, {h: 'Lote', k: 'lote'}, {h: 'Cant.', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: 'Total $', k: 'tot', n: 1}], hist.slice(0, 15), {h: 260})}</details>
   <div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cerrar</button></div></div>`);
}
/* responsables de un lote por labor: hasta 3 trabajadores comparten el hectareaje (guardado "A | B | C") */
const MAX_RESP = 3;
const respDe = (l, c) => String(l?.[c === 'LOTERO POLIVALENTE' ? 'LOTERO' : c] || '').split('|').map(x => x.trim()).filter(Boolean);
const setResp = (l, c, arr) => { l[c] = uniq(arr.map(x => String(x || '').trim()).filter(Boolean)).slice(0, MAX_RESP).join(' | '); };
function haParte(l, c, nom) { const V = respDe(l, c), ha = N(l.ha); if (!V.length) return 0; const rp = l._rep?.[c === 'LOTERO POLIVALENTE' ? 'LOTERO' : c]; if (nom && rp && rp[norm(nom)] != null && V.some(v => norm(v) === norm(nom))) return N(rp[norm(nom)]); return V.length <= 1 ? ha : ha / V.length; }
function lotesDe(hac, cargo, nombre) { return DB.lotes.filter(l => l.hacienda === hac && respDe(l, cargo).some(n => norm(n) === norm(nombre))); }
function sugerido(hac, cargo, p, cod) {
  const t = IX.tar.get(cod), cfg = progCfg(cargo), f = IX.fla.get(hac);
  if (!t || !/^HECT/.test(norm(t.unidad))) return { cant: 1, lotes: [] };
  const L = lotesDe(hac, cargo, p.nombre), haCargo = L.length ? sum(L, l => haParte(l, cargo, p.nombre)) : (f && N(f.cargos[cargo]) ? f.ha / N(f.cargos[cargo]) : 0);
  const vt = vueltasLabor(cod); let c = cfg.ciclo ? haCargo * vt / cfg.ciclo : 0; if (cfg.max) c = Math.min(c, cfg.max * vt);
  return { cant: r2(c), lotes: L, haCargo };
}
/* Programa del día = PLAN (DB.progDia, no se paga). Solo el «Cierre de labores» crea las labores que van a pago. */
const pdKey = (f, hac) => f + '|' + hac;
/* ajustes en programas cerrados: solo Asistente y Analista de nómina (y el superusuario) */
const reabreCampo = () => !!(USR?.superusuario || ['ASIST_NOM', 'ANALISTA'].includes(PERF()?.id || USR?.perfil));
const progDiaDe = (f, hac) => (DB.progDia || {})[pdKey(f, hac)] || null;
/* programas guardados de días anteriores que no se cerraron (bloquean el programa de los días siguientes) */
function pendientesAntes(hac, f) { return Object.entries(DB.progDia || {}).filter(([k, v]) => { const [d, h] = k.split('|'); return h === hac && d < f && (v.rows || []).some(r => r.pres && r.cod) && !cierreCampoDe(d, h); }).map(([k]) => k.split('|')[0]).sort(); }
function alertaCierresCampo() { const hoy = todayIso(); return (typeof scopeHacs === 'function' ? scopeHacs() : []).flatMap(h => pendientesAntes(h, hoy).map(f => [f, h])); }
function diasCampoAbiertos(ini, fin) { return Object.entries(DB.progDia || {}).filter(([k, v]) => { const [f, h] = k.split('|'); return f >= ini && f <= fin && (v.rows || []).some(r => r.pres && r.cod) && !cierreCampoDe(f, h); }).map(([k]) => k.split('|')); }
/* lotes que tocan hoy: los de la persona para ese cargo, primero los que hace más tiempo no se reportan, hasta cubrir las ha del día */
function lotesDelDia(hac, c, nom, haDia) {
  const L = lotesDe(hac, c, nom); if (!L.length || !(haDia > 0)) return L;
  const cods = new Set(laboresDeCargo(c)), ult = {};
  DB.labores.forEach(l => { if (!l.lote || !cods.has(l.cod) || hacBase(l.hac) !== hac) return; String(l.lote).split(/[-,;\s]+/).forEach(x => { if (x && (!ult[x] || l.f > ult[x])) ult[x] = l.f; }); });
  const S = L.slice().sort((a, b) => (ult[a.lote] || '').localeCompare(ult[b.lote] || '') || String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true }));
  const out = []; let acc = 0; for (const l of S) { if (acc >= haDia - 0.009) break; out.push(l); acc += haParte(l, c, nom); } return out;
}
function generarProgramaCampo() {
  const hac = IC.hac, plan = {};
  for (const c of CARGOS) plan[c] = [];
  const ya = new Set();
  const add = (c, p) => { if (!p || ya.has(p.cedula)) return; ya.add(p.cedula); const cod = progCfg(c).cod || ''; const s = sugerido(hac, c, p, cod), Ld = s.lotes.length && s.cant > 0 ? lotesDelDia(hac, c, p.nombre, s.cant / vueltasLabor(cod)) : s.lotes; plan[c].push({ ced: p.cedula, nom: p.nombre, cod, cant: s.cant, lote: Ld.map(l => l.lote).join('-'), pres: true }); };
  DB.personal.filter(p => esPersonalCampo(p) && hacBase(p.cc) === hac).sort((a, b) => a.nombre.localeCompare(b.nombre)).forEach(p => { const c = cargoNorm(p.subcargo); if (c) add(c, p); });
  for (const c of CARGOS) { const campo = c === 'LOTERO POLIVALENTE' ? null : c; if (!campo) continue; uniq(DB.lotes.filter(l => l.hacienda === hac).flatMap(l => respDe(l, campo))).forEach(n => { const p = IX.pByNom.get(norm(n)); if (esPersonalCampo(p)) add(c, p); }); }
  IC.plan = plan;
}
function cargarProgramaCampo(grp) {
  const L = DB.labores.filter(l => l.grp === grp); IC.plan = {}; CARGOS.forEach(c => IC.plan[c] = []); IC.grp = grp; IC.col = L[0]?.col || IC.col;
  L.forEach(l => { const c = CARGOS.includes(l.cargoProg) ? l.cargoProg : (cargoNorm(personaDe(l)?.subcargo) || IX.codCargo.get(l.cod) || 'LOTERO'); IC.plan[c].push({ ced: l.ced, nom: l.nom, cod: l.cod, cant: l.cant, lote: l.lote, pres: true, extra: !!l.extra, obsExtra: l.obsExtra || '', obsAl: l.obsAl || '' }); });
}
/* cierre de labores del día (por hacienda): se guarda en cada labor de campo del día como cierreDia {u, ts} */
const cierreCampoDe = (f, hac) => DB.labores.find(l => l.f === f && l.cierreDia && hacBase(l.hac) === hac)?.cierreDia || null;
const pkey = r => r.ced || 'N:' + norm(r.nom), nPers = L => new Set(L.map(pkey)).size;
function renderCampo() {
  if (!IC.fecha) IC.fecha = todayIso(); if (!IC.hac || !scopeHacs().includes(IC.hac)) IC.hac = scopeHacs()[0];
  if (!IC.hac) { $('#v-campo').innerHTML = '<div class="errbox">Su usuario no tiene haciendas asignadas.</div>'; return; }
  if (IC.tab === 'lotes') return renderAsigLotes();
  if (IC.tab === 'mat') return renderLotesCampo();
  if (IC.tab === 'eq') return renderEquiposCampo();
  if (IC.tab === 'cfg') IC.tab = 'prog'; // la configuración de campo está en Parámetros generales
  if (IC.tab === 'rep') { if (!campTabOk(IC.tab)) IC.tab = 'prog'; else return renderCampoExtra(IC.tab); }
  const dk = IC.fecha + '|' + IC.hac;
  if (IC.key !== dk) { IC.key = dk; IC.grp = ''; IC.resumen = false; IC.col = empresaDeHac(IC.hac); const g = DB.labores.find(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l.grp && l.grp.startsWith('CAM-')), pd = progDiaDe(IC.fecha, IC.hac);
    if (g && (cierreCampoDe(IC.fecha, IC.hac) || !pd)) { cargarProgramaCampo(g.grp); IC.resumen = true; }
    else if (pd) { IC.plan = {}; CARGOS.forEach(c => IC.plan[c] = []); (pd.rows || []).forEach(r => { const { cargo, ...x } = r; (IC.plan[CARGOS.includes(cargo) ? cargo : CARGOS[0]]).push(x); }); IC.grp = g?.grp || ''; }
    else generarProgramaCampo(); }
  const cierreDia = cierreCampoDe(IC.fecha, IC.hac), pendAnt = cierreDia ? [] : pendientesAntes(IC.hac, IC.fecha), pendGlob = alertaCierresCampo();
  const f = IX.fla.get(IC.hac), lotes = lotesDeUsuario(IC.hac), adm = adminCampo(IC.hac);
  const labs = laboresCampoList(), tarOf = cod => IX.tar.get(cod);
  const IDX = indiceAvance();
  const filas = ordenCargos(CARGOS).map(c => ({ c, aut: N(f?.cargos[c]), L: IC.plan[c] || [] }));
  const pres = filas.flatMap(x => x.L.filter(r => r.pres).map(r => ({ ...r, cargo: x.c })));
  const tot = r => N(r.cant) * tarEf(r.cod);
  const haProg = sum(pres.filter(r => /^HECT/.test(norm(tarOf(r.cod)?.unidad))), r => r.cant);
  const otros = DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l._a === 'CAMPO' && l.grp !== IC.grp);

  const labCargoOpts = (c, sel) => { const P = laboresDeCargo(c), o = cod => { const t = tarOf(cod); return `<option value="${esc(cod)}" title="${esc(cod + ' · ' + (t?.unidad || ''))}"${cod === sel ? ' selected' : ''}>${esc(t?.labor || cod)}</option>`; };
    return P.map(o).join('') + (sel && !P.includes(sel) ? o(sel) : '') + `<option value="__OTRAS__">➕ Otras labores…</option>` + opt('', 'Sin labor', !sel); };
  const labOpts = sel => opt('', '— labor —', !sel) + labs.map(t => opt(t.cod, `${t.cod} · ${t.labor} (${t.unidad})`, t.cod === sel)).join('');
  const sem = semaforo(nPers(pres), sum(filas, x => x.aut));
  // avance semanal por labor
  const R = weekRange(opInfo(IC.fecha).anio, opInfo(IC.fecha).semana);
  const semL = DB.labores.filter(l => l.f >= R.ini && l.f <= R.fin && hacBase(l.hac) === IC.hac && l._a === 'CAMPO' && /^HECT/.test(norm(l.uni)));
  const avance = [...groupBy(semL, l => l.cod)].map(([cod, L]) => ({ cod, lab: IX.tar.get(cod)?.labor || L[0].lab, ha: sum(L, l => l.cant), hoy: sum(L.filter(l => l.f === IC.fecha), l => l.cant), dias: uniq(L.map(l => l.f)).length })).sort((a, b) => b.ha - a.ha);
  let h = `<h1 class="vt">Ingreso de labores · Campo</h1><p class="vs">Programa de trabajo diario por cargo: el sistema propone al personal de la hacienda en su labor con el hectareaje sugerido; ajústelo y registre.</p>
  ${dlNombres('dlCampo', DB.personal.filter(esPersonalCampo))}
  <div class="card"><div class="row"><label class="f">Fecha<input type="date" id="icF" value="${IC.fecha}"></label><label class="f">Hacienda<select id="icH">${opts(scopeHacs(), IC.hac)}</select></label>
   <label class="f">Empresa<select id="icC">${opts(['VIESFRUT', 'FRUTESCA'], IC.col)}</select></label>
   <span class="muted small">Semana ${opInfo(IC.fecha).semana} · ${DIAS[dowIdx(IC.fecha)]} · ${esc(f?.sector || '')}${IC.grp ? ' · <b>programa registrado (editando)</b>' : ''}</span></div>
   <div class="row" style="margin-top:10px"><div class="pcard" style="cursor:default;flex:1;min-width:320px"><div class="ph"><div class="av" style="background:var(--accent)">${adm?.p ? esc(iniciales(adm.p.nombre)) : '?'}</div><div class="pn"><b>Administrador a cargo: ${esc(adm?.p?.nombre || 'No asignado')}</b><span>${adm ? (adm.fuente === 'clave' ? `ingresó con su clave (${esc(USR.usuario)})` : adm.fuente === 'usuario' ? 'usuario Jefe de campo asignado a la hacienda' : 'según listado de personal') : 'Asigne un usuario con perfil Jefe de área · Campo a esta hacienda'}${IC.grp ? ` · registrado por ${esc(nombreUsr(DB.labores.find(l => l.grp === IC.grp)?.usr))}` : ''}</span></div></div></div></div></div>
  <div class="kpis"><div class="kpi"><div class="l">Hectáreas a cargo</div><div class="v">${fmt(f?.ha || 0)}</div><div class="d">${lotes.length} lotes · sectores ${esc(uniq(lotes.map(l => sectorLoteDe(l))).join(', ') || '—')}</div></div>
   <div class="kpi ${sem.cls} kpiBtn" id="kpiPA" role="button" tabindex="0" title="Ver detalle por cargo"><div class="l">Personal programado / autorizado <span class="small">▸ detalle</span></div><div class="v">${nPers(pres)} / ${fmt0(sum(filas, x => x.aut))}</div><div class="d">${pill(sem)} ${fmtP(sem.p)}</div></div>
   <div class="kpi"><div class="l">Hectareaje programado hoy</div><div class="v">${fmt(haProg, 1)} ha</div><div class="d">labores por hectárea</div></div>
   <div class="kpi"><div class="l">Costo estimado del día</div><div class="v">${money(sum(pres, tot))}</div><div class="d">según tarifario de campo</div></div></div>
  <div class="card"><h3>Programa de trabajo del día — ${esc(IC.hac)}</h3><p class="sub">Desmarque a quien no asistió, cambie la labor, el lote o la cantidad, mueva a otro cargo o agregue personal de campo con el buscador del cargo. Sugerido = hectáreas a cargo ÷ ciclo del cargo (Parámetros → Programa de campo).</p>
  <div class="row" style="margin:6px 0"><button class="btn sm" id="icExp">▾ Expandir todo</button><button class="btn sm" id="icCol">▸ Contraer todo</button><span class="small muted">Toque un cargo para ver y editar su personal.</span></div><div class="tw" style="max-height:none"><table class="t" id="tProg"><thead><tr><th>✓</th><th>Colaborador</th><th>Labor</th><th>Lote</th><th class="n">Cantidad</th><th>Unidad</th><th class="n">Tarifa</th><th class="n">Total</th><th class="acc">Acciones</th></tr></thead><tbody>
  ${filas.map(x => { const s = semaforo(nPers(x.L.filter(r => r.pres)), x.aut), ab = IC.open.has(x.c), prs = x.L.filter(r => r.pres), faltan = prs.filter(r => r.cod && !(N(r.cant) > 0)).length, haG = sum(prs.filter(r => /^HECT/.test(norm(tarOf(r.cod)?.unidad))), r => N(r.cant)); return `<tr class="grpH cat${catCargo(x.c)}${ab ? ' ab' : ''}" style="background:var(--wash)"><td colspan="9"><div class="row" style="gap:12px;align-items:center"><button class="grpT" data-tog="${esc(x.c)}" aria-expanded="${ab}"><span class="car">${ab ? '▾' : '▸'}</span><b>${esc(x.c)}</b><span class="cntP" title="personas programadas">${nPers(prs)}</span>${faltan ? `<span class="pill cr">${faltan} sin cantidad</span>` : ''}${(() => { const sl = uniq(prs.filter(r => !r.cod && !prs.some(y => y.cod && pkey(y) === pkey(r))).map(pkey)).length; return sl ? `<span class="pill wa">${sl} sin labor</span>` : ''; })()}${(() => { const m = x.L.filter(r => r.ced && esMulti(r.ced, r.nom, IC.fecha)).length; return m ? `<span class="mlt" style="pointer-events:none">⚠ ${m} en varias áreas</span>` : ''; })()}</button>${ab ? `<input type="text" list="dlCampo" class="icAddP" data-c="${esc(x.c)}" placeholder="+ colaborador de campo" style="width:240px;margin-left:auto">` : ''}</div></td></tr>`
    + (!ab ? '' : x.L.map((r, i) => { const exL = r.pres ? excesoLote(r.cod, r.lote, r.cant, r) : null, av = avanceDe(r, x.c, IDX, nPers(x.L)), t = tarOf(r.cod), L = lotesDe(IC.hac, x.c, r.nom), sub = x.L.findIndex(y => pkey(y) === pkey(r)) < i, mias = x.L.filter(y => pkey(y) === pkey(r) && y.pres), jor = sum(mias, y => fraccionJornada({ _a: 'CAMPO', uni: tarOf(y.cod)?.unidad, cant: y.cant, cod: y.cod })); const mb = multiBadge(r.ced, r.nom, IC.fecha, l => l.grp && l.grp === IC.grp), malo = r.pres && r.cod && !(N(r.cant) > 0); return `<tr class="cat${catCargo(x.c)} ${r.pres ? '' : 'muted'}${mb ? ' multi' : ''}${malo ? ' falta' : ''}${r.pres && !r.cod ? ' sinL' : ''}${sub ? ' subL' : ''}"><td class="ck">${sub ? '' : `<input type="checkbox" class="pP" data-c="${esc(x.c)}" data-i="${i}" ${r.pres ? 'checked' : ''}>`}</td><td data-l="Colaborador">${sub ? `<span class="subT">↳ labor ${x.L.slice(0, i + 1).filter(y => pkey(y) === pkey(r)).length} de ${esc(r.nom.split(' ').slice(0, 2).join(' '))}</span>` : `<b class="pnm" title="${esc(r.nom)}">${esc(nomP(r.nom))}</b> <button class="avB" data-map="${esc(x.c)}|${i}" title="${av ? av.jornal ? `Jornadas de su labor en los últimos 7 días: ${av.hecho} de 6 · ${av.t}. Toque para ver el reporte.` : `Avance del ciclo (${av.ciclo} días): ${fmt(av.hecho, 2)} de ${fmt(av.haTot, 2)} ha${av.propio ? '' : ' (sin lotes asignados: promedio de la hacienda)'} · ${av.t}. Toque para ver el mapa.` : 'Sin ciclo o sin hectáreas a cargo. Toque para ver el mapa.'}"><span class="avT"><i style="width:${av ? Math.min(100, av.pc * 100) : 0}%;background:${av ? av.c : '#9aa5b1'}"></i></span><b style="color:${av ? av.c : '#8a94a0'}">${av ? fmt(Math.min(999, av.pc * 100), 0) + '%' : '—'}</b></button>${mb}${mias.length > 1 ? `<div class="small ${jor > 1.05 ? 'c-cr' : 'muted'}">${mias.length} labores · ${fmt(jor, 2)} jornada${jor > 1.05 ? ' ⚠ excede 1 jornada' : ''}</div>` : ''}`}</td>
      <td data-l="Labor"><div class="labSel"><select class="pL${r.extra ? ' ext' : ''}" data-c="${esc(x.c)}" data-i="${i}">${labCargoOpts(x.c, r.cod)}</select></div>${r.extra ? '<span class="pill wa" style="font-size:10px">EXTRAORDINARIA</span>' : ''}${!r.cod ? (() => { const ns = solNovDe(r.ced, r.nom, IC.fecha); return ns ? `<button class="novBtn ok" data-nsv="${esc(ns.codDoc)}" title="Ver novedad">📝 ${esc(ns.codDoc)} · ${esc(ns.estado)}</button>` : `<button class="novBtn" data-nov="${esc(x.c)}|${i}" title="Registrar novedad por ausencia">📝 Registrar novedad</button>`; })() : ''}</td><td data-l="Lote"><select ${!r.cod ? 'disabled ' : ''}class="pLo${exL ? ' exc' : ''}" data-c="${esc(x.c)}" data-i="${i}" title="${exL ? esc(exL.msg) : 'Seleccione el lote: se coloca lo pendiente de la semana o del ciclo'}">${loteOpts(r.cod, r.lote, r, x.c)}</select>${r.cod && !lotesPersona(r.cod, x.c, r.nom).propio ? (can('param', 'editar') ? `<button class="lnkL" data-asl="${esc(x.c)}|${i}">📍 Asignar lotes</button>` : '<div class="small muted">sin lotes asignados</div>') : ''}${r.lote ? `<button class="lnkL" data-ol="${esc(x.c)}|${i}" title="Misma labor en otro lote">＋ otro lote</button>` : ''}${exL ? `<div class="exW">⚠ ${exL.noReg ? 'no registrado' : 'excede ' + fmt(exL.ha, 2) + ' ha'}</div>` : ''}</td>
      <td class="n" data-l="Cantidad"><input type="number" step="0.01" min="0" class="pQ" data-c="${esc(x.c)}" data-i="${i}" value="${r.cod ? r.cant : 0}"${!r.cod ? ' disabled' : ''}>${(() => { const a = r.pres && r.cod ? alertaCant(r.cod, r.cant) : null; return a ? `<div class="alC${a.n}" title="estándar ${fmt(a.st, 2)} ha/día">⚠ ${a.txt} · std ${fmt(a.st, 2)}</div><input type="text" class="pObs" data-c="${esc(x.c)}" data-i="${i}" value="${esc(r.obsAl || '')}" placeholder="observación obligatoria">` : ''; })()}</td><td data-l="Unidad">${esc(t?.unidad || '')}</td><td class="n" data-l="Tarifa">${r.cod && vueltasLabor(r.cod) > 1 ? `<span class="tH" title="2 vueltas por semana: tarifa ${fmt(N(t?.jornal), 3)} ÷ 2">½</span>` : ''}${fmt(r.cod ? tarEf(r.cod) : 0, 3)}</td><td class="n" data-l="Total">${r.pres ? fmt(r.cod ? tot(r) : 0) : ''}</td>
      <td class="acc" data-l=""><div class="accB"><button class="abtn add" data-plus="${esc(x.c)}|${i}" title="Agregar línea con la siguiente labor del cargo" aria-label="Agregar labor">＋</button><button class="abtn del" data-xl="${esc(x.c)}|${i}" title="Quitar esta labor" aria-label="Quitar labor">✕</button><button class="abtn mov" data-mv="${esc(x.c)}|${i}" title="Cambiar de cargo" aria-label="Cambiar de cargo">⇄</button></div></td></tr>`; }).join('') || `<tr><td></td><td colspan="8" class="small muted">Sin personal registrado para este cargo en la hacienda.</td></tr>`); }).join('')}</tbody>
  <tfoot><tr><td></td><td>${nPers(pres)} personas · ${pres.length} labores</td><td></td><td></td><td class="n">${fmt(haProg, 1)} ha</td><td></td><td></td><td class="n">${fmt(sum(pres, tot))}</td><td></td></tr></tfoot></table></div>
  <div class="row" style="margin-top:10px">${pendAnt.length ? `<div class="errbox" style="flex-basis:100%">⛔ <b>No se puede trabajar el programa del ${fmtDate(IC.fecha)}</b>: ${esc(IC.hac)} tiene ${pendAnt.length === 1 ? 'el programa del ' + fmtDate(pendAnt[0]) : pendAnt.length + ' programas (' + pendAnt.map(fmtDate).join(', ') + ')'} sin «Cierre de labores». Cierre primero ese día. <button class="btn sm" data-keep="1" data-gopend="${esc(pendAnt[0])}|${esc(IC.hac)}">Ir al ${fmtDate(pendAnt[0])}</button></div>` : ''}${!cierreDia ? (() => { const pd = progDiaDe(IC.fecha, IC.hac); return `<div class="note" style="flex-basis:100%;border-left:4px solid var(--warn)">📝 <b>Programa del día · PLAN</b>: todavía no se paga. Revise y ajuste durante el día; al final registre lo realmente hecho y pulse <b>«Cierre de labores»</b>: lo cerrado es lo que se paga. ${pd ? `Guardado por ${esc(nombreUsr(pd.u) || pd.u || '')} · ${esc(new Date(pd.ts).toLocaleString('es-EC'))}` : 'Propuesta automática según la asignación de lotes y los rendimientos (sin guardar).'}</div>`; })() : ''}${cierreDia ? `<div class="note" style="flex:1;border-left:4px solid var(--bad)">🔒 <b>Labores del día cerradas</b> por ${esc(nombreUsr(cierreDia.u) || cierreDia.u || '')} el ${esc(new Date(cierreDia.ts).toLocaleString('es-EC'))}: es la base de pago del día y ya no admite cambios${reabreCampo() ? '' : '; para corregirlo solicite el ajuste al Asistente o Analista de nómina'}.</div>${reabreCampo() ? '<button class="btn" id="icReab" data-keep="1">🔓 Reabrir día</button>' : ''}` : pendAnt.length ? '' : `<button class="btn pri" id="icSave" title="Guarda el avance del programa del día; se puede seguir modificando">💾 Guardar</button><button class="btn" id="icCierre" style="border-color:var(--bad);color:var(--bad)" title="Guarda y cierra el reporte del día: después ya no se puede modificar">🔒 Cierre de labores</button><button class="btn" id="icGen">Regenerar programa</button><button class="btn" id="icCopy">Copiar programa de otro día…</button>`}</div></div>
  ${IC.resumen || avance.length ? `<div class="card" style="border-left:4px solid var(--good)"><h3>Resumen de lo reportado — ${esc(IC.hac)} · ${fmtDate(IC.fecha)}</h3>
   ${tableHTML([{h: 'Cargo', k: 'c'}, {h: 'Personas', k: 'n', n: 1, d: 0}, {h: 'Hectáreas hoy', k: 'ha', n: 1, d: 2}, {h: 'Jornales', k: 'jo', n: 1, d: 0}, {h: 'Costo $', k: 'tot', n: 1}], (() => { const D = DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l._a === 'CAMPO'); return [...groupBy(D, l => l.cargoProg || cargoNorm(personaDe(l)?.subcargo) || 'OTROS')].map(([c, L]) => ({ c, n: uniq(L.map(l => l.ced || l.nom)).length, ha: sum(L.filter(l => /^HECT/.test(norm(l.uni))), l => l.cant), jo: sum(L.filter(l => norm(l.uni) === 'JORNAL'), l => l.cant), tot: sum(L, l => l.tot) })); })())}
   <h3 style="margin-top:12px">Avance de la semana ${opInfo(IC.fecha).semana} por labor (hectáreas)</h3>
   ${tableHTML([{h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Hoy (ha)', k: 'hoy', n: 1}, {h: 'Acumulado semana (ha)', k: 'ha', n: 1}, {h: 'Días reportados', k: 'dias', n: 1, d: 0}, {h: '% de la hacienda', html: a => { const p = f?.ha ? a.ha / f.ha : 0; return `<div class="row" style="gap:6px;align-items:center"><div class="bar" style="width:120px"><i style="width:${Math.min(100, p * 100)}%;background:${p >= 1 ? 'var(--good)' : 'var(--s1)'}"></i></div>${fmtP(p)}</div>`; }}], avance)}</div>` : ''}
  <div class="card"><h3>Labor adicional (fuera del programa)</h3><div class="row"><label class="f w2">Colaborador de campo<input type="text" id="icW" list="dlCampo"></label><label class="f w2">Labor<select id="icL">${labOpts('')}</select></label><label class="f">Lote<input type="text" id="icLote" style="width:80px"></label><label class="f">Cantidad<input type="number" id="icQ" step="0.01"></label><button class="btn" id="icAdd">Agregar</button></div>
   <h3 style="margin-top:14px">Registros del día — ${esc(IC.hac)} (${DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l._a === 'CAMPO').length})</h3>
   ${tableHTML([{h: 'Colaborador', html: l => esc(l.nom) + multiBadge(l.ced, l.nom, l.f, x => x._a === 'CAMPO' && hacBase(x.hac) === IC.hac)}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Lote', k: 'lote'}, {h: 'Cant.', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: 'Total', k: 'tot', n: 1}, {h: 'Origen', f: l => l.grp === IC.grp && IC.grp ? 'PROGRAMA' : 'ADICIONAL'}, {h: 'Registrado por', f: l => nombreUsr(l.usr)}, {h: '', html: l => l.grp && l.grp === IC.grp ? '' : `<button class="btn sm dan" data-del="${l.id}">✕</button>`}], DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l._a === 'CAMPO').map(l => esMulti(l.ced, l.nom, l.f) ? { ...l, _attr: 'class="multi"' } : l), {h: 360})}
   ${otros.filter(l => !l.grp).length && !IC.grp ? `<div class="warnbox small">Este día ya tiene ${otros.filter(l => !l.grp).length} registros cargados antes (sin programa). Al registrar el programa se sumarán a ellos; revise que no se dupliquen.</div>` : ''}</div>`;
  $('#v-campo').innerHTML = h.replace('</h1>', '</h1>' + tabsCampo() + (pendGlob.length ? `<div class="errbox">🔔 <b>Programas del día sin cerrar</b> (no se pagan hasta cerrarlos y no dejan abrir el día siguiente): ${pendGlob.map(([f, hh]) => `<a href="#" data-gopend="${esc(f)}|${esc(hh)}">${esc(hh)} · ${fmtDate(f)}</a>`).join(' · ')}</div>` : '')); bindTabsCampo();
  $$('#v-campo [data-gopend]').forEach(a => a.onclick = e => { e.preventDefault(); const [f, hh] = a.dataset.gopend.split('|'); IC.fecha = f; IC.hac = hh; IC.key = ''; renderCampo(); applyPerms('campo'); });
  const rr = () => { renderCampo(); applyPerms('campo'); };
  $('#icF').onchange = e => { IC.fecha = e.target.value; rr(); };
  $('#icH').onchange = e => { IC.hac = e.target.value; rr(); };
  $('#icC').onchange = e => { IC.col = e.target.value; rr(); };
  const row = el => IC.plan[el.dataset.c][+el.dataset.i];
  $$('.pP').forEach(el => el.onchange = () => { const r0 = row(el); IC.plan[el.dataset.c].filter(y => pkey(y) === pkey(r0)).forEach(y => y.pres = el.checked); rr(); });
  $$('[data-al]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.al.split('|'), L = IC.plan[c], r0 = L[+i]; let k = +i; while (k + 1 < L.length && pkey(L[k + 1]) === pkey(r0)) k++; L.splice(k + 1, 0, { ced: r0.ced, nom: r0.nom, cod: '', cant: 0, lote: '', pres: true }); IC.open.add(c); rr(); setTimeout(() => { const sel = document.querySelector(`.pL[data-c="${c}"][data-i="${k + 1}"]`); sel && sel.focus(); }, 50); });
  $$('.pL').forEach(el => el.onchange = () => { const r = row(el); if (el.value === '__OTRAS__') { el.value = r.cod || ''; return elegirLabor(el.dataset.c, el.dataset.i, 'cambiar'); } r.cod = el.value; if (!r.cod) { Object.assign(r, { cant: 0, lote: '', extra: false }); rr(); return toast('Sin labor: valores en cero. Si hubo ausencia, registre la novedad con el botón 📝'); } r.extra = !laboresDeCargo(el.dataset.c).includes(el.value); const p = IX.pByCed.get(r.ced) || { nombre: r.nom }; r.cant = sugerido(IC.hac, el.dataset.c, p, r.cod).cant; rr(); });
  $$('[data-asl]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.asl.split('|'), r = IC.plan[c][+i], ca = lotesPersona(r.cod, c, r.nom).cargoA; asignarLotesModal(IC.hac, ca === 'LOTERO POLIVALENTE' ? 'LOTERO' : ca, r.nom, rr); });
  $$('.pObs').forEach(el => el.onchange = () => { IC.plan[el.dataset.c][+el.dataset.i].obsAl = el.value.trim(); });
  $$('[data-nov]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.nov.split('|'); formNovCampo(IC.plan[c][+i], c); });
  $$('[data-nsv]').forEach(b => b.onclick = () => verSolNov(b.dataset.nsv));
  if ($('#kpiPA')) $('#kpiPA').onclick = () => detallePA(filas);
  $$('[data-tog]').forEach(b => b.onclick = () => { const c = b.dataset.tog; IC.open.has(c) ? IC.open.delete(c) : IC.open.add(c); rr(); });
  $('#icExp').onclick = () => { CARGOS.forEach(c => IC.open.add(c)); rr(); }; $('#icCol').onclick = () => { IC.open.clear(); rr(); };
  $$('[data-map]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.map.split('|'), r = IC.plan[c][+i]; reporteAvance(r.ced, r.nom, c); });
  const elegirLabor = (c, i, modo) => { const r = IC.plan[c][+i], P = laboresDeCargo(c), otras = DB.tarCampo.filter(t => t.cod && areaDe(t.cod) !== 'NOVEDAD' && norm(t.status) !== 'INACTIVO' && !P.includes(t.cod)).sort((a, b) => (areaDe(a.cod) === 'CAMPO' ? 0 : 1) - (areaDe(b.cod) === 'CAMPO' ? 0 : 1) || String(a.cod).localeCompare(String(b.cod))), yaP = IC.plan[c].filter(y => pkey(y) === pkey(r)).map(y => y.cod);
    const btn = t => `<button class="exI${yaP.includes(t.cod) ? ' ya' : ''}" data-ex="${esc(t.cod)}"><b>${esc(t.labor)}</b><span>${esc(t.cod)} · ${esc(areaDe(t.cod) === 'CAMPO' ? 'Campo' : areaDe(t.cod) === 'COSECHA' ? 'Cosecha' : 'Empaque')} · ${esc(t.unidad || '')} · $${fmt(N(t.jornal), 3)}${yaP.includes(t.cod) ? ' · ya registrada hoy' : ''}</span></button>`;
    modal(`<h3>${modo === 'add' ? '＋ Agregar labor' : 'Cambiar labor'} · ${esc(r.nom)}</h3><p class="sub">Cargo ${esc(c)} · ${fmtDate(IC.fecha)}${modo === 'add' ? ' · se agrega como otra labor del día, con su propio lote y hectareaje' : ''}</p>
     ${modo === 'add' && r.cod ? `<button class="exI" id="exSame" style="border-color:var(--accent)"><b>↻ ${esc(tarOf(r.cod)?.labor || r.cod)} en otro lote</b><span>misma labor, nueva fila para registrar otro lote y su hectareaje</span></button>` : ''}
     ${modo === 'add' ? `<h4 style="margin:10px 0 6px">Labores del cargo</h4><div class="exList" style="max-height:none">${P.map(cod => tarOf(cod)).filter(Boolean).map(btn).join('')}</div>` : ''}
     <details ${modo === 'add' ? '' : 'open'} style="margin-top:10px"><summary><b>Otras labores de campo</b> <span class="small muted">(quedan marcadas como extraordinarias)</span></summary>
      <label class="f" style="margin-top:6px">Buscar<input type="search" id="exQ" placeholder="código (ej. CO05A) o nombre de la labor"></label><div id="exL" class="exList"></div>
      <label class="f" style="margin-top:8px">Motivo (opcional)<input type="text" id="exM" placeholder="ej. apoyo por lluvia, falta de personal…"></label></details>
     <div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
      const pick = cod => { const extra = !P.includes(cod), p = IX.pByCed.get(r.ced) || { nombre: r.nom }, cant = sugerido(IC.hac, c, p, cod).cant, obs = extra ? ($('#exM')?.value || '').trim() : '';
        if (modo === 'add') { const L = IC.plan[c]; let k = +i; while (k + 1 < L.length && pkey(L[k + 1]) === pkey(r)) k++; L.splice(k + 1, 0, { ced: r.ced, nom: r.nom, cod, cant, lote: '', pres: true, extra, obsExtra: obs }); }
        else Object.assign(r, { cod, cant, extra, obsExtra: obs });
        IC.open.add(c); closeModal(); rr(); toast(modo === 'add' ? `Labor ${cod} agregada a ${r.nom.split(' ').slice(0, 2).join(' ')}` : `Labor cambiada a ${cod}`); };
      $$('.modal [data-ex]').forEach(x => x.onclick = () => pick(x.dataset.ex)); if ($('#exSame')) $('#exSame').onclick = () => pick(r.cod);
      const draw = () => { const q = norm($('#exQ').value); $('#exL').innerHTML = otras.filter(t => !q || q.split(/\s+/).every(w => norm(t.cod + ' ' + t.labor + ' ' + (t.grupo || '') + ' ' + areaDe(t.cod)).includes(w))).sort((a, b) => (q && norm(a.cod).startsWith(q) ? 0 : 1) - (q && norm(b.cod).startsWith(q) ? 0 : 1)).slice(0, 80).map(btn).join('') || '<p class="muted small">Sin resultados</p>'; $$('#exL [data-ex]').forEach(x => x.onclick = () => pick(x.dataset.ex)); };
      $('#exQ').oninput = draw; draw(); });
  };
  $$('[data-plus]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.plus.split('|'), L = IC.plan[c], r = L[+i], P = laboresDeCargo(c);
    const mias = L.filter(y => pkey(y) === pkey(r)), usadas = mias.map(y => y.cod), base = r.cod && P.includes(r.cod) ? r.cod : usadas.filter(x => P.includes(x)).pop();
    let cod = P.length > 1 ? (P.find(x => !usadas.includes(x)) || P[(P.indexOf(base) + 1) % P.length]) : (P[0] || r.cod || '');
    let k = +i; while (k + 1 < L.length && pkey(L[k + 1]) === pkey(r)) k++;
    const p = IX.pByCed.get(r.ced) || { nombre: r.nom }, cant = cod ? sugerido(IC.hac, c, p, cod).cant : 0;
    L.splice(k + 1, 0, { ced: r.ced, nom: r.nom, cod, cant, lote: '', pres: true, extra: false }); rr();
    toast(`Nueva línea: ${IX.tar.get(cod)?.labor || 'sin labor'} · cámbiela en la misma lista si necesita otra`); });
  $$('[data-xl]').forEach(b => b.onclick = async () => { const [c, i] = b.dataset.xl.split('|'), r = IC.plan[c][+i], n = IC.plan[c].filter(y => pkey(y) === pkey(r)).length;
    if (!await confirmar(n > 1 ? `¿Quitar la labor «${tarOf(r.cod)?.labor || r.cod || 'sin labor'}» de ${r.nom}?` : `${r.nom} solo tiene esta labor. ¿Quitarlo del programa del día? (si no asistió, puede desmarcar la casilla en lugar de quitarlo)`)) return;
    IC.plan[c].splice(+i, 1); rr(); toast(n > 1 ? 'Labor quitada' : 'Colaborador quitado del programa'); });
  $$('[data-mv]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.mv.split('|'), r = IC.plan[c][+i];
    modal(`<h3>⇄ Cambiar de cargo · ${esc(r.nom)}</h3><p class="sub">Cargo actual: <b>${esc(c)}</b>. Se mueven todas sus labores del día; la primera toma la labor del nuevo cargo.</p><div class="exList" style="max-height:none">${CARGOS.filter(k => k !== c).map(k => `<button class="exI" data-mvc="${esc(k)}"><b>${esc(k)}</b><span>${esc(IX.tar.get(progCfg(k).cod)?.labor || 'sin labor definida')}</span></button>`).join('')}</div><div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
      $$('[data-mvc]').forEach(x => x.onclick = () => { const k = x.dataset.mvc, mine = IC.plan[c].filter(y => pkey(y) === pkey(r)); IC.plan[c] = IC.plan[c].filter(y => pkey(y) !== pkey(r));
        mine.forEach((y, j) => { if (j === 0) { y.cod = progCfg(k).cod || y.cod; y.extra = false; const p = IX.pByCed.get(y.ced) || { nombre: y.nom }; y.cant = sugerido(IC.hac, k, p, y.cod).cant; } else y.extra = !laboresDeCargo(k).includes(y.cod); });
        IC.plan[k].push(...mine); IC.open.add(k); closeModal(); rr(); toast(`${r.nom.split(' ').slice(0, 2).join(' ')} pasó a ${k}`); }); }); });
  $$('.pLo').forEach(el => el.onchange = () => { const r = row(el); r.lote = el.value.trim(); const pd = r.lote ? pendienteLote(r.cod, r.lote, r) : null;
    if (pd && pd.pend != null) { r.cant = pd.pend; toast(pd.pend > 0 ? `Lote ${r.lote}: ${fmt(pd.pend, 2)} ha pendientes ${pd.ciclo ? 'en el ciclo de ' + pd.ciclo + ' días' : 'en la semana'}` : `⚠ Lote ${r.lote} ya completo ${pd.ciclo ? 'en el ciclo' : 'en la semana'} para esta labor`, 4000); }
    else { const e = excesoLote(r.cod, r.lote, r.cant, r); if (e) toast('⚠ ' + e.msg, 5000); } rr(); });
  $$('[data-ol]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.ol.split('|'), L = IC.plan[c], r = L[+i]; let k = +i; while (k + 1 < L.length && pkey(L[k + 1]) === pkey(r)) k++;
    L.splice(k + 1, 0, { ced: r.ced, nom: r.nom, cod: r.cod, cant: 0, lote: '', pres: true, extra: r.extra, obsExtra: r.obsExtra || '' }); rr(); toast('Nueva línea con la misma labor: seleccione el lote'); });
  $$('.pQ').forEach(el => el.onchange = () => { const r = row(el); r.cant = N(el.value); const e = excesoLote(r.cod, r.lote, r.cant, r); if (e) toast('⚠ ' + e.msg, 5000); rr(); });
  $$('.pM').forEach(el => el.onchange = () => { if (!el.value) return; const r = IC.plan[el.dataset.c].splice(+el.dataset.i, 1)[0]; r.cod = progCfg(el.value).cod || r.cod; const p = IX.pByCed.get(r.ced) || { nombre: r.nom }; r.cant = sugerido(IC.hac, el.value, p, r.cod).cant; IC.plan[el.value].push(r); rr(); });
  $$('[data-pr]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.pr.split('|'); IC.plan[c].splice(+i, 1); rr(); });
  $$('.icAddP').forEach(inp => inp.onchange = () => {
    const w = pickPersona(inp.value); if (!w?.p) { toast('Seleccione un colaborador de campo del listado'); inp.value = ''; return; }
    if (!esPersonalCampo(w.p)) { toast('Solo se permite personal de labores de campo'); inp.value = ''; return; }
    if (CARGOS.some(c => IC.plan[c].some(r => r.ced === w.ced))) { toast(`${w.nom} ya está en el programa`); inp.value = ''; return; }
    const c = inp.dataset.c, cod = progCfg(c).cod || ''; IC.plan[c].push({ ced: w.ced, nom: w.nom, cod, cant: sugerido(IC.hac, c, w.p, cod).cant, lote: lotesDe(IC.hac, c, w.nom).map(l => l.lote).join('-'), pres: true }); rr();
  });
  if ($('#icGen')) $('#icGen').onclick = async () => { if (!await confirmar('Se volverá a generar el programa sugerido de la hacienda. ¿Continuar?')) return; const g = IC.grp; generarProgramaCampo(); IC.grp = g; rr(); };
  if ($('#icCopy')) $('#icCopy').onclick = async () => {
    let src = addDays(IC.fecha, -1); if (dowIdx(src) === 6) src = addDays(src, -1);
    const d = await pedir('Copiar el programa de ' + IC.hac + ' desde la fecha (AAAA-MM-DD):', src); if (!d) return;
    const g = DB.labores.find(l => l.f === d && hacBase(l.hac) === IC.hac && l.grp && l.grp.startsWith('CAM-')); if (!g) return toast('No hay programa registrado en esa fecha');
    const keep = IC.grp; cargarProgramaCampo(g.grp); IC.grp = keep; toast('Programa copiado del ' + fmtDate(d) + ': revise y registre'); rr();
  };
  const guardarProg = async cierre => {
    if (cierreCampoDe(IC.fecha, IC.hac)) return toast('Las labores de este día ya están cerradas');
    { const pa = pendientesAntes(IC.hac, IC.fecha); if (pa.length) return toast(`Cierre primero el programa del ${fmtDate(pa[0])}`, 5000); }
    const P0 = CARGOS.flatMap(c => IC.plan[c].filter(r => r.pres).map(r => ({ ...r, cargo: c }))), P = P0.filter(r => r.cod);
    const sinL = uniq(P0.filter(r => !r.cod && !P.some(y => pkey(y) === pkey(r))).map(r => r.nom)), sinN = sinL.filter(n => { const r = P0.find(y => y.nom === n); return !solNovDe(r.ced, r.nom, IC.fecha); });
    if (cierre && sinN.length && !await confirmar(`${sinN.length} colaborador(es) quedan SIN LABOR y sin novedad registrada (${sinN.slice(0, 4).join(', ')}). No se les pagará el día. ¿Registrar de todos modos?`)) return;
    if (!cierre) { // guardar solo el plan
      const leg = IC.grp && DB.labores.some(l => l.grp === IC.grp);
      if (leg && !await confirmar('Este día tiene labores registradas con el método anterior (contaban para pago). Ahora el programa guardado es solo el plan: esas labores dejan de contar para pago hasta que cierre el día. ¿Continuar?')) return;
      if (leg) { DB.labores = DB.labores.filter(l => l.grp !== IC.grp); IC.grp = ''; IC.resumen = false; }
      DB.progDia = DB.progDia || {}; DB.progDia[pdKey(IC.fecha, IC.hac)] = { u: USR?.usuario || '', ts: new Date().toISOString(), rows: CARGOS.flatMap(c => IC.plan[c].map(r => ({ ...r, cargo: c }))) };
      const lim = addDays(todayIso(), -120); Object.keys(DB.progDia).forEach(k => { const [f, h] = k.split('|'); if (f < lim && cierreCampoDe(f, h)) delete DB.progDia[k]; });
      audit('Programa de campo guardado (plan)', `${IC.fecha} ${IC.hac} · ${P.length} labores planificadas · ${money(sum(P, r => N(r.cant) * tarEf(r.cod)))}`); save(); toast('Programa guardado como plan: se paga al cerrar el día'); return rr();
    }
    { const o = opInfo(IC.fecha); if (DB.cierres?.[wkKey(o.anio, o.semana)]) return toast(`La semana ${o.semana} ya está cerrada en nómina: no se puede cerrar el día`); }
    if (!P.length) return toast('No hay labores para registrar');
    const sinObs = P.filter(r => alertaCant(r.cod, r.cant) && !String(r.obsAl || '').trim()); if (sinObs.length) { sinObs.forEach(r => IC.open.add(r.cargo)); rr(); return toast(`Escriba la observación de las cantidades sobre el estándar: ${sinObs.slice(0, 3).map(r => r.nom).join(', ')}`, 5000); }
    const bad = P.filter(r => !(N(r.cant) > 0)); if (bad.length) { bad.forEach(r => IC.open.add(r.cargo)); rr(); } if (bad.length) return toast(`Falta labor o cantidad en ${bad.length} fila(s) marcadas en rojo: ${bad.slice(0, 3).map(r => r.nom).join(', ')}`, 4500);
    const sobre = P.filter(r => { const L = lotesDe(IC.hac, r.cargo, r.nom); const t = IX.tar.get(r.cod); return /^HECT/.test(norm(t?.unidad)) && L.length && N(r.cant) > sum(L, l => l.ha) * 1.0001; });
    if (sobre.length && !await confirmar(`${sobre.length} persona(s) reportan más hectáreas que las de sus lotes a cargo (${sobre.slice(0, 3).map(r => r.nom).join(', ')}). ¿Registrar de todos modos?`)) return;
    const exc0 = P.map(r => ({ r, e: excesoLote(r.cod, r.lote, r.cant, IC.plan[r.cargo]?.find(y => y.ced === r.ced && y.cod === r.cod && y.lote === r.lote)) })).filter(x => x.e && !x.e.noReg);
    if (exc0.length && !await confirmar(`${exc0.length} registro(s) superan las hectáreas del lote:\n${exc0.slice(0, 10).map(x => '• ' + x.r.nom + ': ' + x.e.msg).join('\n')}\n\n¿Registrar de todos modos?`)) return;
    const agg = new Map(); P.forEach(r => { const k = pkey(r), f = fraccionJornada({ _a: 'CAMPO', uni: IX.tar.get(r.cod)?.unidad, cant: r.cant, cod: r.cod }); const a = agg.get(k) || { ced: r.ced, nom: r.nom, frac: 0 }; a.frac += f; agg.set(k, a); });
    const exc = [...agg.values()].filter(a => a.frac > 1.05); if (exc.length && !await confirmar(`${exc.length} colaborador(es) superan una jornada con sus labores del día:\n${exc.slice(0, 10).map(a => '• ' + a.nom + ' → ' + fmt(a.frac, 2) + ' jornadas').join('\n')}\n\n¿Registrar de todos modos?`)) return;
    const vm = await validarMultiArea([...agg.values()], IC.fecha, 'CAMPO', l => l.grp && l.grp === IC.grp); if (!vm) return;
    if (IC.grp) DB.labores = DB.labores.filter(l => l.grp !== IC.grp);
    const grp = IC.grp || ('CAM-' + Date.now());
    for (const r of P) { const t = IX.tar.get(r.cod), p = IX.pByCed.get(r.ced); const l = nuevaLabor(labFromTar(t, { f: IC.fecha, col: IC.col, ced: r.ced, nom: r.nom, cant: N(r.cant), vu: Math.round(tarEf(t.cod) * 10000) / 10000, tot: N(r.cant) * tarEf(t.cod), hac: IC.hac, lote: r.lote, est: estDe(p, IC.col), tipo: estDe(p, IC.col), grp, src: 'PROGRAMA CAMPO' })); l.cargoProg = r.cargo; { const a = alertaCant(r.cod, r.cant); if (a) { l.alerta = a.txt; l.obsAl = r.obsAl; l.obs = `${a.txt} (std ${fmt(a.st, 2)}): ${r.obsAl}` + (l.obs ? ' · ' + l.obs : ''); } } if (r.extra) { l.extra = true; l.obsExtra = r.obsExtra || ''; l.obs = ('LABOR EXTRAORDINARIA' + (r.obsExtra ? ': ' + r.obsExtra : '') + (l.obs ? ' · ' + l.obs : '')); } marcarMulti(l, vm); }
    IC.grp = grp; IC.resumen = true;
    if (cierre) { const c = { u: USR?.usuario || '', ts: new Date().toISOString() }; const pk = pdKey(IC.fecha, IC.hac); DB.progDia = DB.progDia || {}; DB.progDia[pk] = { ...(DB.progDia[pk] || { rows: CARGOS.flatMap(cg => IC.plan[cg].map(r => ({ ...r, cargo: cg }))) }), cerrado: c }; DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && (l._a === 'CAMPO' || l.grp === grp)).forEach(l => { l.cierreDia = c; }); }
    audit(cierre ? 'Cierre de labores de campo' : 'Programa de campo guardado', `${IC.fecha} ${IC.hac} · ${P.length} personas · ${money(sum(P, r => N(r.cant) * tarEf(r.cod)))}`); save(); toast(cierre ? `Día cerrado: ${P.length} labores pasan a pago` : `Programa guardado: ${P.length} registros`); rr();
    setTimeout(() => { const c = $$('#v-campo .card').find(x => x.textContent.includes('Resumen de lo reportado')); c && c.scrollIntoView({ behavior: 'smooth' }); }, 100);
  };
  if ($('#icSave')) $('#icSave').onclick = () => guardarProg(false);
  if ($('#icCierre')) $('#icCierre').onclick = async () => { if (!await confirmar(`¿Cerrar las labores del ${fmtDate(IC.fecha)} en ${IC.hac}? Lo que está en pantalla es lo que se reporta y se PAGA del día. Después el administrador ya no podrá modificarlo (solo el Asistente o el Analista de nómina pueden reabrirlo para ajustes).`)) return; guardarProg(true); };
  if ($('#icReab')) $('#icReab').onclick = async () => { if (!reabreCampo()) return toast('Sin permiso para reabrir'); if (!await confirmar(`¿Reabrir las labores del ${fmtDate(IC.fecha)} en ${IC.hac}? El administrador podrá modificarlas de nuevo hasta un nuevo cierre.`)) return;
    { const o = opInfo(IC.fecha); if (DB.cierres?.[wkKey(o.anio, o.semana)]) return toast(`La semana ${o.semana} está cerrada en nómina: reabra primero la semana`); }
    const L = DB.labores.filter(l => l.f === IC.fecha && hacBase(l.hac) === IC.hac && l.cierreDia), Lp = L.filter(l => l.grp && l.grp.startsWith('CAM-'));
    DB.progDia = DB.progDia || {}; DB.progDia[pdKey(IC.fecha, IC.hac)] = { u: USR?.usuario || '', ts: new Date().toISOString(), reabierto: true, rows: Lp.map(l => ({ cargo: CARGOS.includes(l.cargoProg) ? l.cargoProg : (cargoNorm(personaDe(l)?.subcargo) || 'LOTERO'), ced: l.ced, nom: l.nom, cod: l.cod, cant: l.cant, lote: l.lote, pres: true, extra: !!l.extra, obsExtra: l.obsExtra || '', obsAl: l.obsAl || '' })) };
    const ids = new Set(Lp.map(l => l.id)); DB.labores = DB.labores.filter(l => !ids.has(l.id)); L.forEach(l => { delete l.cierreDia; });
    audit('Reapertura de labores de campo', `${IC.fecha} ${IC.hac} · ${Lp.length} labores vuelven a plan (no se pagan hasta volver a cerrar)`); save(); IC.key = ''; toast('Día reabierto: vuelve a plan; ciérrelo de nuevo para pagarlo'); rr(); };
  if (cierreDia || pendAnt.length) { // día cerrado o bloqueado por un día anterior sin cerrar: solo consulta
    $$('#v-campo input, #v-campo select, #v-campo textarea, #v-campo button').forEach(x => { if (x.closest('.tabs, .tabsC') || ['icF', 'icH', 'icExp', 'icCol', 'kpiPA'].includes(x.id) || x.dataset.keep || x.dataset.tog !== undefined || x.dataset.map !== undefined || x.dataset.nsv !== undefined || x.dataset.ct !== undefined || x.dataset.tab !== undefined) return; x.disabled = true; });
  }
  $('#icAdd').onclick = async () => {
    if (cierreCampoDe(IC.fecha, IC.hac)) return toast('Las labores de este día ya están cerradas');
    const w = pickPersona($('#icW').value), t = IX.tar.get($('#icL').value), q = N($('#icQ').value);
    if (!w?.p || !esPersonalCampo(w.p)) return toast('Solo se permite personal de labores de campo'); if (!t) return toast('Seleccione la labor'); if (!(q > 0)) return toast('Ingrese la cantidad');
    const vm = await validarMultiArea([{ ced: w.ced, nom: w.nom, frac: fraccionJornada({ _a: 'CAMPO', uni: t.unidad, cant: q, cod: t.cod }) }], IC.fecha, 'CAMPO'); if (!vm) return;
    { const cg = CARGOS.includes(cargoNorm(w.p.subcargo)) ? cargoNorm(w.p.subcargo) : CARGOS[0]; IC.plan[cg].push({ ced: w.ced, nom: w.nom, cod: t.cod, cant: q, lote: $('#icLote').value.trim(), pres: true, extra: true, obsExtra: 'labor adicional' }); IC.open.add(cg);
      DB.progDia = DB.progDia || {}; DB.progDia[pdKey(IC.fecha, IC.hac)] = { ...(DB.progDia[pdKey(IC.fecha, IC.hac)] || {}), u: USR?.usuario || '', ts: new Date().toISOString(), rows: CARGOS.flatMap(c => IC.plan[c].map(r => ({ ...r, cargo: c }))) }; }
    audit('Labor adicional de campo (plan)', `${IC.fecha} ${IC.hac} ${w.nom} ${t.cod}`); save(); toast('Labor agregada al programa del día: se paga al cerrar el día'); rr();
  };
  $$('#v-campo [data-del]').forEach(b => b.onclick = async () => { if (cierreCampoDe(IC.fecha, IC.hac)) return toast('Las labores de este día ya están cerradas'); if (!await confirmar('¿Eliminar este registro?')) return; const x = DB.labores.find(l => l.id === +b.dataset.del); audit('Labor eliminada', x ? `${x.f} ${x.hac} ${x.nom} ${x.cod} $${x.tot}` : ''); DB.labores = DB.labores.filter(l => l.id !== +b.dataset.del); save(); rr(); });
}
/* ---------- Reporte semanal de avance (tabla, filtros por semana y trabajador) ---------- */
const RA = { cargo: '', ced: '', anio: 0, sem: 0, vista: 'todos' };
function reporteAvance(ced, nom, cargo) { const oi = opInfo(IC.fecha); RA.cargo = cargo; RA.ced = ced || ''; RA.nom = nom || ''; RA.anio = oi.anio; RA.sem = oi.semana; RA.vista = ced ? 'uno' : 'todos'; dibujarRA(); }
function dibujarRA() {
  const hac = IC.hac, cargo = RA.cargo, cfg = progCfg(cargo, weekRange(RA.anio, RA.sem).ini), ciclo = N(cfg.ciclo) || 7, codsC = laboresDeCargo(cargo), W = weekRange(RA.anio, RA.sem), oiHoy = opInfo(todayIso());
  const key = wkKey(RA.anio, RA.sem), cer = DB.cierres?.[key], ap = (DB.aprobNomina || {})['SEM|' + key]?.estado, dias = Array.from({ length: 7 }, (_, i) => addDays(W.ini, i));
  const LW = DB.labores.filter(l => l._a === 'CAMPO' && hacBase(l.hac) === hac && l.f >= W.ini && l.f <= W.fin);
  const pk = l => l.ced || 'N:' + norm(l.nom);
  const plan = new Map((IC.plan[cargo] || []).map(r => [pk(r), { ced: r.ced, nom: r.nom }]));
  LW.filter(l => codsC.includes(l.cod) || l.cargoProg === cargo).forEach(l => { if (!plan.has(pk(l))) plan.set(pk(l), { ced: l.ced, nom: l.nom }); });
  const ROL = new Map(calcRolSemanal(RA.anio, RA.sem).filter(r => r.ced).map(r => [r.ced, r])), C0 = DB.config;
  const integ = (ced, L) => { const r = ROL.get(ced); if (r) return { nd: r.nd, gan: r.gan, valGan: r.valGan, total: r.total, ingreso: r.ingreso }; const nd = uniq(L.map(l => l.f)).length, gan = nd >= 5 ? C0.ganados5 : nd === 4 ? C0.ganados4 : 0, total = sum(L, l => N(l.tot)); return { nd, gan, valGan: gan * C0.valorDiaGanado, total, ingreso: total + gan * C0.valorDiaGanado }; };
  const nC = Math.max(1, plan.size), haHac = sum(DB.lotes.filter(l => l.hacienda === hac), l => l.ha);
  const filaT = p => { const L = LW.filter(l => pk(l) === pk(p)), mis = lotesDe(hac, cargo, p.nom), haCargo = mis.length ? sum(mis, l => haParte(l, cargo, p.nom)) : haHac / nC, meta = catCargo(cargo) === 2 ? haCargo * 7 / ciclo : haCargo * vueltasLabor(cfg.cod, W.ini);
    const pd = {}; L.filter(l => codsC.includes(l.cod) && /^HECT/.test(norm(l.uni))).forEach(l => pd[l.f] = Math.max(pd[l.f] || 0, N(l.cant)));
    const jor = !esHectCargo(cargo), dJ = uniq(L.filter(l => codsC.includes(l.cod)).map(l => l.f)).length, hecho = jor ? dJ : sum(Object.values(pd), v => v), adic = L.filter(l => !codsC.includes(l.cod) || l.extra), pc = (jor ? dJ / 6 : (meta ? hecho / meta : 0));
    return { ...p, L, mis, haCargo: jor ? 0 : haCargo, meta: jor ? 6 : meta, hecho, pc, jor, dTrab: uniq(L.map(l => l.f)).length, adic, haAdic: sum(adic.filter(l => /^HECT/.test(norm(l.uni))), l => N(l.cant)), tot: sum(L, l => N(l.tot)), ig: integ(p.ced, L) }; };
  const col = pc => pc >= 0.9 ? 'var(--good)' : pc >= 0.7 ? '#e0a100' : 'var(--bad,#c0392b)';
  const barra = pc => `<span class="raBar"><i style="width:${Math.min(100, pc * 100)}%;background:${col(pc)}"></i></span><b style="color:${col(pc)}">${fmt(pc * 100, 0)}%</b>`;
  const T = [...plan.values()].map(filaT).sort((a, b) => a.pc - b.pc), sel = RA.vista === 'uno' ? T.find(t => pk(t) === pk({ ced: RA.ced, nom: RA.nom })) || filaT({ ced: RA.ced, nom: RA.nom }) : null;
  const semOpts = Array.from({ length: weeksOfYear(RA.anio) }, (_, i) => i + 1).filter(s => RA.anio < oiHoy.anio || s <= oiHoy.semana + 1).map(s => opt(s, `Semana ${s} · ${fmtDate(weekRange(RA.anio, s).ini).slice(0, 5)}–${fmtDate(weekRange(RA.anio, s).fin).slice(0, 5)}`, s === RA.sem)).join('');
  const kp = L => ({ meta: sum(L, t => t.meta), hecho: sum(L, t => t.hecho), adic: sum(L, t => t.adic.length), tot: sum(L, t => t.tot), valGan: sum(L, t => t.ig.valGan), ingreso: sum(L, t => t.ig.ingreso), gan: sum(L, t => t.ig.gan), nd: sum(L, t => t.ig.nd) });
  const K = kp(sel ? [sel] : T), pcK = K.meta ? K.hecho / K.meta : 0;
  let cuerpo;
  if (!sel) cuerpo = `<div class="tw" style="max-height:52vh"><table class="t raT"><thead><tr><th>Trabajador</th><th class="n">${esHectCargo(cargo) ? 'Ha a cargo' : '—'}</th><th class="n">Meta semana</th><th class="n">${esHectCargo(cargo) ? 'Ha realizadas' : 'Jornadas'}</th><th>Cumplimiento</th><th class="n">Días</th><th class="n">Adicionales</th><th class="n">$ labores</th><th class="n">Integrales</th><th class="n">Ingreso semana</th></tr></thead><tbody>
    ${T.map(t => `<tr data-raw="${esc(t.ced || t.nom)}" style="cursor:pointer"><td data-l="Trabajador"><b>${esc(t.nom)}</b>${t.mis.length ? '' : ' <span class="small muted" title="sin lotes asignados">≈</span>'}</td><td class="n" data-l="Ha a cargo">${fmt(t.haCargo, 2)}</td><td class="n" data-l="Meta">${fmt(t.meta, 2)}</td><td class="n" data-l="Realizadas">${fmt(t.hecho, 2)}</td><td data-l="Cumplimiento">${barra(t.pc)}</td><td class="n" data-l="Días">${t.dTrab}</td><td class="n" data-l="Adicionales">${t.adic.length ? `<span class="pill wa">${t.adic.length}${t.haAdic ? ' · ' + fmt(t.haAdic, 1) + ' ha' : ''}</span>` : '—'}</td><td class="n" data-l="$ labores">${fmt(t.tot)}</td><td class="n" data-l="Integrales">${t.ig.gan ? `${t.ig.gan} · ${fmt(t.ig.valGan)}` : '—'}</td><td class="n" data-l="Ingreso semana"><b>${fmt(t.ig.ingreso)}</b></td></tr>`).join('') || '<tr><td colspan="10" class="muted">Sin personal ni registros en esta semana.</td></tr>'}</tbody>
    <tfoot><tr><td>${T.length} trabajadores</td><td></td><td class="n">${fmt(K.meta, 2)}</td><td class="n">${fmt(K.hecho, 2)}</td><td>${barra(pcK)}</td><td></td><td class="n">${K.adic}</td><td class="n">${fmt(K.tot)}</td><td class="n">${fmt(K.valGan)}</td><td class="n"><b>${fmt(K.ingreso)}</b></td></tr></tfoot></table></div>`;
  else { const tipo = l => l.extra ? '<span class="pill wa">extraordinaria</span>' : codsC.includes(l.cod) ? '<span class="pill ok">del cargo</span>' : '<span class="pill" style="background:#e6e6ff">adicional</span>';
    const porDia = dias.map(d => ({ d, L: sel.L.filter(l => l.f === d) }));
    const lotes = (sel.mis.length ? sel.mis : DB.lotes.filter(l => l.hacienda === hac)).map(lo => { const u = DB.labores.filter(l => l._a === 'CAMPO' && hacBase(l.hac) === hac && l.f <= W.fin && codsC.includes(l.cod) && lotesTxt(l.lote).includes(String(lo.lote))).sort((a, b) => b.f.localeCompare(a.f))[0]; const dd = u ? Math.round((Date.parse(W.fin) - Date.parse(u.f)) / 864e5) : null; const enSem = sel.L.filter(l => codsC.includes(l.cod) && lotesTxt(l.lote).includes(String(lo.lote))).length; return { lo, u, dd, enSem }; }).sort((a, b) => (b.dd ?? 1e6) - (a.dd ?? 1e6));
    cuerpo = `<h3 style="margin:12px 0 6px">Labores de la semana</h3><div class="tw" style="max-height:none"><table class="t raT"><thead><tr><th>Día</th><th>Labor</th><th>Tipo</th><th>Lote</th><th class="n">Cantidad</th><th>Unidad</th><th class="n">$</th></tr></thead><tbody>
     ${porDia.map(x => x.L.length ? x.L.map((l, j) => `<tr><td data-l="Día">${j ? '' : `<b>${DIAS3[(new Date(x.d + 'T12:00:00Z').getUTCDay() + 6) % 7]}</b> ${fmtDate(x.d).slice(0, 5)}`}</td><td data-l="Labor">${esc(l.cod)} · ${esc(l.lab || '')}</td><td data-l="Tipo">${tipo(l)}</td><td data-l="Lote">${esc(l.lote || '—')}</td><td class="n" data-l="Cantidad">${fmt(l.cant)}</td><td data-l="Unidad">${esc(l.uni || '')}</td><td class="n" data-l="$">${fmt(l.tot)}</td></tr>`).join('') : `<tr class="muted"><td data-l="Día"><b>${DIAS3[(new Date(x.d + 'T12:00:00Z').getUTCDay() + 6) % 7]}</b> ${fmtDate(x.d).slice(0, 5)}</td><td colspan="6" class="small">sin registro</td></tr>`).join('')}</tbody>
     <tfoot><tr><td>${sel.ig.nd} día(s)</td><td colspan="5">Subtotal labores · ${fmt(sel.hecho, 2)} ha de la labor del cargo · ${sel.adic.length} adicional(es)</td><td class="n">${fmt(sel.ig.total)}</td></tr>
     <tr><td></td><td colspan="5">Integrales (días ganados): <b>${sel.ig.gan}</b> × ${fmt(C0.valorDiaGanado, 3)} <span class="small muted">— 4 días trabajados = ${C0.ganados4} · 5 o más = ${C0.ganados5}</span></td><td class="n">${fmt(sel.ig.valGan)}</td></tr>
     <tr class="raTot"><td></td><td colspan="5"><b>TOTAL INGRESO DE LA SEMANA</b>${cer ? '' : ' <span class="small muted">(a la fecha)</span>'}</td><td class="n"><b>${fmt(sel.ig.ingreso)}</b></td></tr></tfoot></table></div>
     <h3 style="margin:12px 0 6px">Estado por lote al cierre de la semana <span class="small muted">(${sel.mis.length ? 'lotes asignados' : 'sin lotes asignados: todos los lotes de la hacienda'})</span></h3><div class="tw" style="max-height:40vh"><table class="t raT"><thead><tr><th>Lote</th><th class="n">Ha</th><th>Última labor</th><th class="n">Días desde</th><th>Estado</th><th class="n">Veces en la semana</th></tr></thead><tbody>
     ${lotes.map(x => { const p = x.dd == null ? null : x.dd / ciclo, e = p == null ? ['#8a94a0', 'sin registro'] : p <= 0.8 ? ['var(--good)', 'al día'] : p <= 1 ? ['#b07d00', 'por vencer'] : ['var(--bad,#c0392b)', 'atrasado']; return `<tr><td data-l="Lote"><b>${esc(x.lo.lote)}</b></td><td class="n" data-l="Ha">${fmt(x.lo.ha, 2)}</td><td data-l="Última">${x.u ? fmtDate(x.u.f) + ' · ' + esc(x.u.cod) + (x.u.ced && x.u.ced !== sel.ced ? ' · ' + esc((x.u.nom || '').split(' ')[0]) : '') : '—'}</td><td class="n" data-l="Días desde">${x.dd ?? '—'}</td><td data-l="Estado"><b style="color:${e[0]}">${e[1]}</b></td><td class="n" data-l="En la semana">${x.enSem || '—'}</td></tr>`; }).join('')}</tbody></table></div>`; }
  modal(`<div class="raM"><div class="row" style="align-items:center"><h3 style="margin:0">Avance semanal · ${esc(cargo)} · ${esc(hac)}</h3><span class="right"></span>${cer ? `<span class="pill ok">SEMANA CERRADA</span>` : '<span class="pill nd">SEMANA ABIERTA</span>'}${ap ? ` <span class="pill">${esc(ap)}</span>` : ''}</div>
   <div class="row raF" style="align-items:flex-end;margin-top:8px"><button class="btn sm" id="raPrev" title="Semana anterior">◀</button><label class="f">Semana<select id="raS">${semOpts}</select></label><button class="btn sm" id="raNext" title="Semana siguiente">▶</button>
    <label class="f w2">Trabajador<select id="raW"><option value="">Todos los trabajadores del cargo</option>${T.slice().sort((a, b) => a.nom.localeCompare(b.nom)).map(t => opt(t.ced || t.nom, t.nom, sel && pk(t) === pk(sel))).join('')}</select></label>
    <label class="f">Cargo<select id="raC">${CARGOS.map(c => opt(c, c, c === cargo)).join('')}</select></label>${RA.anio === oiHoy.anio && RA.sem === oiHoy.semana ? '' : '<button class="btn sm" id="raHoy">Semana actual</button>'}</div>
   <p class="small muted" style="margin:6px 0">${fmtDate(W.ini)} al ${fmtDate(W.fin)} · ciclo ${ciclo} días · ${esHectCargo(cargo) ? 'meta semanal = ha a cargo × 7 ÷ ciclo' : 'labor por jornal: meta = 6 jornadas en la semana'} · labor del cargo: ${esc(codsC.join(', '))}</p>
   <div class="kpis"><div class="kpi"><div class="l">Cumplimiento</div><div class="v" style="color:${col(pcK)}">${fmt(pcK * 100, 0)}%</div><div class="d"><span class="raBar wide"><i style="width:${Math.min(100, pcK * 100)}%;background:${col(pcK)}"></i></span></div></div>
    <div class="kpi"><div class="l">${esHectCargo(cargo) ? 'Ha realizadas / meta' : 'Jornadas de la labor / meta'}</div><div class="v">${fmt(K.hecho, 1)} / ${fmt(K.meta, 1)}</div><div class="d">${sel ? esc(sel.nom) : T.length + ' trabajadores'}</div></div>
    <div class="kpi"><div class="l">Días trabajados · integrales</div><div class="v">${sel ? `${sel.ig.nd} · ${sel.ig.gan}` : fmt0(K.nd) + ' · ' + fmt0(K.gan)}</div><div class="d">integral ${money(K.valGan)} · ${K.adic} labor(es) adicional(es)</div></div>
    <div class="kpi ok"><div class="l">Total ingreso de la semana</div><div class="v">${money(K.ingreso)}</div><div class="d">labores ${money(K.tot)} + integrales ${money(K.valGan)} · ${cer ? 'según cierre' : 'a la fecha'}</div></div></div>
   ${cuerpo}
   <div class="row" style="margin-top:10px"><button class="btn" id="raXls">Excel</button><button class="btn" onclick="closeModal()">Cerrar</button></div></div>`, () => {
    const set = (a, s) => { RA.anio = a; RA.sem = s; dibujarRA(); };
    $('#raS').onchange = e => set(RA.anio, +e.target.value);
    $('#raPrev').onclick = () => RA.sem > 1 ? set(RA.anio, RA.sem - 1) : set(RA.anio - 1, weeksOfYear(RA.anio - 1));
    $('#raNext').onclick = () => RA.sem < weeksOfYear(RA.anio) ? set(RA.anio, RA.sem + 1) : set(RA.anio + 1, 1);
    if ($('#raHoy')) $('#raHoy').onclick = () => set(oiHoy.anio, oiHoy.semana);
    $('#raW').onchange = e => { const t = T.find(x => (x.ced || x.nom) === e.target.value); RA.vista = t ? 'uno' : 'todos'; RA.ced = t?.ced || ''; RA.nom = t?.nom || ''; dibujarRA(); };
    $('#raC').onchange = e => { RA.cargo = e.target.value; RA.vista = 'todos'; RA.ced = ''; dibujarRA(); };
    $$('[data-raw]').forEach(tr => tr.onclick = () => { const t = T.find(x => (x.ced || x.nom) === tr.dataset.raw); RA.vista = 'uno'; RA.ced = t.ced; RA.nom = t.nom; dibujarRA(); });
    $('#raXls').onclick = () => XL.write(`AVANCE ${cargo} ${hac} S${RA.sem} ${RA.anio}.xlsx`, [{ name: 'AVANCE', rows: [[`Avance semanal ${cargo} · ${hac} · semana ${RA.sem} (${W.ini} a ${W.fin})`], [], ['Trabajador', 'Ha a cargo', 'Meta semana', 'Ha realizadas', 'Cumplimiento %', 'Días trabajados', 'Adicionales', '$ labores', 'Integrales (días)', 'Valor integral', 'Total ingreso semana'], ...T.map(t => [t.nom, r2(t.haCargo), r2(t.meta), r2(t.hecho), r2(t.pc * 100), t.ig.nd, t.adic.length, r2(t.tot), t.ig.gan, r2(t.ig.valGan), r2(t.ig.ingreso)])] }, { name: 'DETALLE', rows: [['Fecha', 'Trabajador', 'Labor', 'Descripción', 'Lote', 'Cantidad', 'Unidad', 'Valor', 'Tipo'], ...T.flatMap(t => t.L.map(l => [l.f, t.nom, l.cod, l.lab, l.lote, l.cant, l.uni, r2(l.tot), l.extra ? 'EXTRAORDINARIA' : codsC.includes(l.cod) ? 'DEL CARGO' : 'ADICIONAL']))] }]);
  });
}

function detallePA(filas) {
  const pr = x => x.L.filter(r => r.pres), progAll = new Set(filas.flatMap(x => pr(x).map(pkey)));
  const rows = filas.map(x => { const P = pr(x), n = nPers(P), d = n - (x.aut || 0), s = semaforo(n, x.aut), haG = sum(P.filter(r => /^HECT/.test(norm(IX.tar.get(r.cod)?.unidad))), r => N(r.cant)), noAs = uniq(x.L.filter(r => !r.pres && !progAll.has(pkey(r))).map(r => r.nom)), nombres = uniq(P.map(r => r.nom));
    return { x, n, d, s, haG, noAs, nombres, cost: sum(P, r => N(r.cant) * tarEf(r.cod)) }; });
  const exc = rows.filter(r => r.x.aut && r.d > 0), def = rows.filter(r => r.x.aut && r.d < 0), disp = rows.flatMap(r => r.noAs.map(n => ({ n, c: r.x.c })));
  const T = (a, b) => sum(rows, a);
  modal(`<h3>Personal programado vs autorizado · ${esc(IC.hac)} · ${esc(IC.fecha)}</h3>
   <div class="kpis" style="margin:8px 0"><div class="kpi"><div class="l">Programado</div><div class="v">${T(r => r.n)}</div></div><div class="kpi"><div class="l">Autorizado</div><div class="v">${fmt0(T(r => r.x.aut || 0))}</div></div><div class="kpi ${exc.length ? 'bad' : ''}"><div class="l">Excedente</div><div class="v">${sum(exc, r => r.d)}</div><div class="d">${exc.length} cargos</div></div><div class="kpi"><div class="l">Disponibles sin programar</div><div class="v">${disp.length}</div></div></div>
   <div class="tw"><table class="t"><thead><tr><th>Cargo</th><th class="n">Prog.</th><th class="n">Autor.</th><th class="n">Dif.</th><th>Estado</th><th class="n">Ha</th><th class="n">Costo</th><th>Personal programado</th></tr></thead><tbody>
   ${rows.map(r => `<tr><td><b>${esc(r.x.c)}</b></td><td class="n">${r.n}</td><td class="n">${fmt0(r.x.aut || 0)}</td><td class="n" style="color:${r.d > 0 ? 'var(--bad,#c0392b)' : r.d < 0 ? '#b7791f' : 'inherit'};font-weight:700">${r.d > 0 ? '+' : ''}${r.x.aut ? r.d : '—'}</td><td>${r.x.aut ? pill(r.s) : '<span class="small muted">sin autorizado</span>'}</td><td class="n">${r.haG ? fmt(r.haG, 1) : ''}</td><td class="n">${money(r.cost)}</td><td class="small">${r.nombres.map(n => esc(n.split(' ').slice(0, 3).join(' '))).join(', ') || '—'}</td></tr>`).join('')}
   </tbody></table></div>
   ${exc.length ? `<h4 style="margin:14px 0 6px">Cargos con excedente</h4><ul class="small">${exc.map(r => `<li><b>${esc(r.x.c)}</b>: ${r.n} programados para ${r.x.aut} autorizados → <b>+${r.d}</b> de más. Revise y mueva (⇄) o desmarque a quien corresponda.</li>`).join('')}</ul>` : ''}
   ${def.length ? `<h4 style="margin:14px 0 6px">Cargos con déficit</h4><ul class="small">${def.map(r => `<li><b>${esc(r.x.c)}</b>: faltan ${-r.d} (${r.n} de ${r.x.aut}).</li>`).join('')}</ul>` : ''}
   <h4 style="margin:14px 0 6px">Personal disponible sin programar</h4>${disp.length ? `<div class="tw"><table class="t"><thead><tr><th>Colaborador</th><th>Cargo habitual</th></tr></thead><tbody>${disp.map(d => `<tr><td>${esc(d.n)}</td><td>${esc(d.c)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Todo el personal de la hacienda está programado hoy.</p>'}
   <div class="row" style="margin-top:12px"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
}

/* ---------- novedades solicitadas desde el programa de campo (pendientes de revisión) ---------- */
function solNovDe(ced, nom, f) { return (DB.novSol || []).find(n => n.estado !== 'RECHAZADA' && (ced ? n.ced === ced : norm(n.nom) === norm(nom)) && f >= n.f && f <= addDays(n.f, Math.max(1, N(n.dias)) - 1)); }
function formNovCampo(r, cargo) {
  const tipos = DB.tarCampo.filter(t => areaDe(t.cod) === 'NOVEDAD'), adm = nombreUsr(USR?.usuario) || USR?.usuario || '';
  modal(`<h3>📝 Novedad de personal · ${esc(r.nom)}</h3><p class="sub">${esc(IC.hac)} · ${esc(cargo)} · ${fmtDate(IC.fecha)}. Se envía a <b>Novedades de personal</b> como <b>pendiente de revisión</b>; RRHH la aprueba o rechaza.</p>
   <div class="row"><label class="f w2">Tipo de novedad<select id="ncT">${tipos.map(t => opt(t.cod, t.labor)).join('')}</select></label><label class="f">Días<input type="number" id="ncD" value="1" min="1" style="width:70px"></label></div>
   <div class="row"><label class="f" style="flex:1">Motivo / observación<input type="text" id="ncO" placeholder="Ej.: no asistió, presentó certificado médico, calamidad…"></label></div>
   <p class="small muted">Solicitado por: <b>${esc(adm)}</b> (administrador)</p>
   <div class="row" style="margin-top:10px"><button class="btn pri" id="ncOk">Registrar novedad</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    $('#ncOk').onclick = () => { const t = IX.tar.get($('#ncT').value); if (!t) return toast('Seleccione el tipo de novedad'); const obs = $('#ncO').value.trim(); if (!obs) return toast('Indique el motivo');
      DB.novSol = DB.novSol || []; const codDoc = genCodigo('NOV', IC.fecha);
      DB.novSol.push({ id: 'NS' + Date.now(), codDoc, f: IC.fecha, dias: Math.max(1, N($('#ncD').value)), ced: r.ced, nom: r.nom, cod: t.cod, lab: t.labor, hac: IC.hac, cargo, col: IC.col, obs, sol: USR?.usuario || '', solNom: adm, ts: new Date().toISOString(), estado: 'PENDIENTE' });
      audit('Novedad solicitada desde campo', `${codDoc} · ${r.nom} · ${t.cod}`); save(); closeModal(); renderCampo(); applyPerms('campo');
      modal(`<h3>Novedad enviada a revisión</h3><p>Anote este código en el documento físico:</p><div style="font-size:28px;font-weight:800;letter-spacing:1px;margin:10px 0">${esc(codDoc)}</div><p class="small muted">${esc(r.nom)} · ${esc(t.labor)} · pendiente de aprobación en Novedades de personal</p><div class="row"><button class="btn" onclick="closeModal()">Cerrar</button></div>`); }; });
}
function verSolNov(cod) { const n = (DB.novSol || []).find(x => x.codDoc === cod); if (!n) return;
  modal(`<h3>${esc(n.codDoc)} · ${esc(n.estado)}</h3><p><b>${esc(n.nom)}</b> · ${esc(n.lab)} · ${n.dias} día(s) desde ${fmtDate(n.f)}</p><p class="small">Motivo: ${esc(n.obs)}<br>Solicitó: ${esc(n.solNom)}${n.revNom ? `<br>${n.estado === 'APROBADA' ? 'Aprobó' : 'Revisó'}: ${esc(n.revNom)}${n.motRech ? ' · ' + esc(n.motRech) : ''}` : ''}</p>
   <div class="row">${n.estado === 'PENDIENTE' && n.sol === USR?.usuario ? '<button class="btn dan" id="nsDel">Anular solicitud</button>' : ''}<button class="btn" onclick="closeModal()">Cerrar</button></div>`, () => { if ($('#nsDel')) $('#nsDel').onclick = async () => { if (!await confirmar('¿Anular esta solicitud de novedad?')) return; DB.novSol = DB.novSol.filter(x => x !== n); save(); closeModal(); renderCampo(); applyPerms('campo'); }; }); }

/* ================= ASIGNACIÓN DE LOTES POR TRABAJADOR ================= */
const COL_LOTE = ['LOTERO', 'DESHOJADOR', 'DESTALLADOR', 'SELECTOR', 'CONTROLADOR DE MALEZA', 'DESCHANTADOR', 'REGADOR'];
const ELEG_COL = { LOTERO: ['LOTERO', 'LOTERO POLIVALENTE'], DESHOJADOR: ['DESHOJADOR', 'LOTERO POLIVALENTE'], DESTALLADOR: ['DESHOJADOR', 'LOTERO POLIVALENTE'] };
function tabsCampo() { return `<div class="tabs2">${[['prog', 'Programa del día'], ['lotes', 'Asignación de lotes'], ['mat', 'Lotes y áreas'], ['eq', 'Equipos y labores'], ['rep', 'Reportes']].filter(([k]) => campTabOk(k)).map(([k, l]) => `<button data-ct="${k}" class="${(IC.tab || 'prog') === k ? 'on' : ''}">${l}</button>`).join('')}</div>`; }
function bindTabsCampo() { $$('#v-campo [data-ct]').forEach(b => b.onclick = () => { IC.tab = b.dataset.ct; renderCampo(); applyPerms('campo'); }); }
const semCiclo = c => catCargo(c) === 2 ? Math.max(1, Math.round(N(progCfg(c).ciclo || 30) / 6)) : 1;
const capSem = c => N(progCfg(c === 'DESTALLADOR' ? 'DESHOJADOR' : c).max) * 6;
function elegiblesCol(hac, col) { const ok = ELEG_COL[col] || [col]; return DB.personal.filter(p => esPersonalCampo(p) && hacBase(p.cc) === hac && ok.includes(cargoNorm(p.subcargo))).sort((a, b) => a.nombre.localeCompare(b.nombre)); }
const puedeAsig = () => verAdmin() || can('param', 'editar') || !!restrPerfil().asignar;
/* Frecuencia de cada labor y condición de pago: se consultan en Campo y se modifican solo en Parámetros › Programa de campo */
function frecCondHTML(wo, frEd, cols) {
  const wCer = !!DB.cierres?.[wkKey(wo.anio, wo.semana)]; frEd = frEd && !wCer;
  const freqTxt = c => catCargo(c) === 1 ? 'Cada semana' : catCargo(c) === 2 ? `Ciclo de ${semCiclo(c)} semana${semCiclo(c) > 1 ? 's' : ''}` : 'Fija / diaria';
  return `  <div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Frecuencia de cada labor</h3><div class="row" style="gap:6px;align-items:center"><button class="btn sm" id="frPrev">◀</button><b>Semana ${wo.semana} · ${wo.anio}</b><button class="btn sm" id="frNext">▶</button>${wCer ? '<span class="pill ok">cerrada · valores registrados</span>' : '<span class="pill wa">abierta</span>'}</div></div>
   <p class="sub">Culturales: todas las semanas en cada lote. Cíclicas: una vuelta a todos sus lotes por ciclo. ${wCer ? 'Semana cerrada: se muestran los valores con que se cerró y ya no se modifican.' : frEd ? 'Como administrador puede cambiar el ciclo: rige desde esta semana en adelante; las semanas ya cerradas conservan el valor con que se cerraron.' : 'Solo consulta: la frecuencia se modifica en Parámetros generales › Programa de campo.'}</p>
   <div class="frG">${cols.map(c => { const H = ((DB.config.cicloHist || {})[c] || []).slice().sort((a, x) => a.ini.localeCompare(x.ini)).slice(-3); return `<div class="frI cat${catCargo(c)}"><b>${esc(c)}</b><span>${catCargo(c) === 2 && frEd ? `Ciclo de <input type="number" min="1" max="12" class="frS" data-c="${esc(c)}" value="${semCiclo(c)}"> semanas` : freqTxt(c)}</span><small>${capSem(c) ? 'capacidad ' + fmt(capSem(c), 1) + ' ha/semana' : ''}</small>${catCargo(c) === 2 && H.length ? `<small class="frH">${H.map(h => `S${h.sem}: ${Math.round(h.ciclo / 6)} sem`).join(' → ')}</small>` : ''}</div>`; }).join('')}</div></div>
  <div class="card"><h3>Condición de pago por labor · semana ${wo.semana}</h3><p class="sub">Define cuántas vueltas se reportan por semana sobre las hectáreas asignadas. <b>2 vueltas</b> (enfunde, protección, ensunche): se reporta el doble de hectáreas y se paga la mitad de la tarifa, así el pago no se excede. Cíclicas: según el ciclo del cargo. ${frEd ? 'Rige desde esta semana; las semanas cerradas conservan su condición.' : 'Solo consulta: la condición se modifica en Parámetros generales › Programa de campo.'}</p>
   <div class="tw"><table class="t clT"><thead><tr><th>Labor</th><th>Cargo</th><th>Condición</th><th class="n">Tarifa</th><th class="n">Tarifa pagada</th><th>Ha a reportar</th></tr></thead><tbody>
   ${uniq(cols.flatMap(c => laboresDeCargo(c === 'DESTALLADOR' ? 'DESHOJADOR' : c).map(cod => cod + '|' + c))).filter((k, i, a) => a.findIndex(z => z.split('|')[0] === k.split('|')[0]) === i).map(k => { const [cod, c] = k.split('|'), t = IX.tar.get(cod); if (!t || !/^HECT/.test(norm(t.unidad))) return ''; const cd = condLabor(cod), vt = vueltasLabor(cod);
     return `<tr class="cat${catCargo(c)}"><td><b>${esc(t.labor)}</b></td><td class="small">${esc(c)}</td><td>${frEd ? `<select class="clS" data-cod="${esc(cod)}">${Object.entries(COND_LAB).map(([v, l]) => opt(v, l, v === cd)).join('')}</select>` : esc(COND_LAB[cd])}</td><td class="n">${fmt(N(t.jornal), 3)}</td><td class="n"><b>${fmt(tarEf(cod), 3)}</b>${vt > 1 ? ' <span class="tH">½</span>' : ''}</td><td class="small">${cd === 'C' ? `ha a cargo ÷ ${semCiclo(c)} semanas por semana` : vt > 1 ? '<b>× 2</b> ha a cargo por semana (ej.: 5 ha → 10 ha)' : '× 1 ha a cargo por semana'}</td></tr>`; }).join('')}
   </tbody></table></div></div>`;
}
function bindFrecCond(wo, rr) {
  $$('.frS').forEach(x => x.onchange = async () => { const c = x.dataset.c, n = Math.max(1, Math.min(12, N(x.value))), ini = weekRange(wo.anio, wo.semana).ini, ant = semCiclo(c);
    if (n === ant) return; if (!await confirmar(`${c}: cambiar el ciclo de ${ant} a ${n} semanas desde la semana ${wo.semana} (${wo.anio}). Las semanas cerradas no cambian. ¿Continuar?`)) return rr();
    const CH = DB.config.cicloHist = DB.config.cicloHist || {}; CH[c] = (CH[c] || []).filter(h => h.ini !== ini); CH[c].push({ ini, anio: wo.anio, sem: wo.semana, ciclo: n * 6, u: USR?.usuario, ts: new Date().toISOString() });
    audit('Frecuencia de labor', `${c}: ciclo ${ant} → ${n} semanas desde S${wo.semana}-${wo.anio}`); save(); toast(`${c}: ciclo de ${n} semanas desde la semana ${wo.semana}`); rr(); });
  $$('.clS').forEach(x => x.onchange = async () => { const cod = x.dataset.cod, ant = condLabor(cod), v = x.value, ini = weekRange(wo.anio, wo.semana).ini, t = IX.tar.get(cod);
    if (!await confirmar(`${t?.labor || cod}: cambiar a «${COND_LAB[v]}» desde la semana ${wo.semana}. Las semanas cerradas no cambian; lo ya registrado en la semana abierta conserva su valor. ¿Continuar?`)) return rr();
    const CH = DB.config.condHist = DB.config.condHist || {}; CH[cod] = (CH[cod] || []).filter(h => h.ini !== ini); CH[cod].push({ ini, anio: wo.anio, sem: wo.semana, cond: v, u: USR?.usuario, ts: new Date().toISOString() });
    audit('Condición de labor', `${cod} ${t?.labor || ''}: ${ant} → ${v} desde S${wo.semana}-${wo.anio}`); save(); toast('Condición actualizada'); rr(); });
}
function renderAsigLotes() {
  const hac = IC.hac, L = lotesDeUsuario(hac).sort((a, b) => String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true })), haT = sum(L, l => N(l.ha)), ed = puedeAsig();
  const cols = COL_LOTE.filter(c => (c !== 'DESTALLADOR' || DB.config.destalleSeparado) && (c !== 'REGADOR' || L.some(l => l.REGADOR) || elegiblesCol(hac, c).length));
  const E = Object.fromEntries(cols.map(c => [c, elegiblesCol(hac, c)]));
  const coh = (c, n) => !n ? '' : E[c].some(p => norm(p.nombre) === norm(n)) ? 'ok' : 'inc';
  // carga por persona
  const carga = c => { const m = new Map(); E[c].forEach(p => m.set(norm(p.nombre), { nom: p.nombre, L: [], ha: 0, ok: true }));
    L.forEach(l => respDe(l, c).forEach(nm => { const n = norm(nm); const x = m.get(n) || { nom: nm, L: [], ha: 0, ok: false }; x.L.push(l.lote + (respDe(l, c).length > 1 ? '*' : '')); x.ha += haParte(l, c, nm); m.set(n, x); }));
    return [...m.values()].map(x => ({ ...x, sem: x.ha / semCiclo(c), cap: capSem(c) })).sort((a, b) => (b.L.length ? 1 : 0) - (a.L.length ? 1 : 0) || (a.ok ? 1 : 0) - (b.ok ? 1 : 0) || a.nom.localeCompare(b.nom)); };
  const wo = opInfo(IC.fecha || todayIso());
  const freqTxt = c => catCargo(c) === 1 ? 'Cada semana' : catCargo(c) === 2 ? `Ciclo de ${semCiclo(c)} semana${semCiclo(c) > 1 ? 's' : ''}` : 'Fija / diaria';
  let h = `<h1 class="vt">Ingreso de labores · Campo</h1>${tabsCampo()}
  <div class="card"><div class="row"><label class="f">Hacienda<select id="alH">${opts(scopeHacs(), hac)}</select></label><span class="muted small">${L.length} lotes · ${fmt(haT, 2)} ha · ${esc(IX.fla.get(hac)?.sector || '')}</span>${ed ? '' : '<span class="pill wa">solo lectura</span>'}</div></div>
  <div class="card" id="p5">${renderAsigDedo(hac, L, cols, ed)}</div>`;
  $('#v-campo').innerHTML = h; bindTabsCampo();
  $('#alH').onchange = e => { IC.hac = e.target.value; renderCampo(); applyPerms('campo'); };
  const rr = () => { const y = window.scrollY; renderCampo(); applyPerms('campo'); window.scrollTo(0, y); };
  bindAsigDedo(hac, L, cols, ed, rr);
  $$('.alS').forEach(x => x.onchange = () => { const l = L.find(y => String(y.lote) === x.dataset.lote), c = x.dataset.c, ant = respDe(l, c), V = [...ant];
    if (+x.dataset.j < V.length) { if (x.value) V[+x.dataset.j] = x.value; else V.splice(+x.dataset.j, 1); } else if (x.value) V.push(x.value);
    setResp(l, c, V); if (l._rep) delete l._rep[c]; const C = x.value && carga(c).find(y => norm(y.nom) === norm(x.value));
    audit('Lote asignado', `${hac} · lote ${l.lote} · ${c}: ${ant.join(', ') || '—'} → ${respDe(l, c).join(', ') || '—'}`); save();
    if (C && C.cap && C.sem > C.cap * 1.05) toast(`⚠ ${x.value.split(' ').slice(0, 2).join(' ')} queda con ${fmt(C.sem, 2)} ha/semana (capacidad ${fmt(C.cap, 1)})`, 5000); else toast(`Lote ${l.lote} · ${c}: ${respDe(l, c).map(n => n.split(' ').slice(0, 2).join(' ')).join(', ') || 'sin asignar'}`);
    rr(); });
  $$('.alHa').forEach(x => x.onchange = () => { const l = L.find(y => String(y.lote) === x.dataset.lote), c = x.dataset.c, V = respDe(l, c), ha = N(l.ha), me = norm(x.dataset.n);
    const rp = {}; V.forEach(v => rp[norm(v)] = r2(haParte(l, c, v))); rp[me] = Math.min(ha, Math.max(0, r2(N(x.value))));
    const otros = V.map(norm).filter(k => k !== me), resto = r2(ha - sum(V.map(norm), k => rp[k])); if (otros.length && Math.abs(resto) > 0.009) { const k = otros[otros.length - 1]; rp[k] = Math.max(0, r2(rp[k] + resto)); }
    l._rep = l._rep || {}; l._rep[c] = rp; audit('Reparto de lote', `${hac} · lote ${l.lote} · ${c}: ${V.map(v => v.split(' ')[0] + ' ' + rp[norm(v)]).join(', ')}`); save(); toast(`Lote ${l.lote}: reparto ${V.map(v => v.split(' ')[0] + ' ' + fmt(rp[norm(v)], 2)).join(' · ')} ha`); rr(); });
  $$('[data-alp]').forEach(b => b.onclick = () => { const [c, nom] = b.dataset.alp.split('|'); asignarLotesModal(hac, c, nom, rr); });
}
function asignarLotesModal(hac, col, nom, done) {
  const L = DB.lotes.filter(l => l.hacienda === hac).sort((a, b) => String(a.lote).localeCompare(String(b.lote), 'es', { numeric: true })), cap = capSem(col), sc = semCiclo(col);
  const tot = () => sum($$('.aslI input:checked').map(x => L.find(l => String(l.lote) === x.value)), l => { const V = respDe(l, col); return N(l?.ha) / (V.some(n => norm(n) === norm(nom)) ? Math.max(1, V.length) : V.length + 1); });
  const info = () => { const t = tot(), w = t / sc; $('#aslT').innerHTML = `${fmt(t, 2)} ha${sc > 1 ? ' · ' + fmt(w, 2) + ' ha/semana' : ' por semana'}${cap ? ` · capacidad ${fmt(cap, 1)} ha/semana ${w > cap * 1.05 ? '<b style="color:var(--bad,#c0392b)">⚠ excede</b>' : '✓'}` : ''}`; };
  modal(`<h3>📍 Asignar lotes · ${esc(nom)}</h3><p class="sub">${esc(hac)} · cargo <b>${esc(col)}</b> · ${catCargo(col) === 2 ? `ciclo de ${sc} semanas` : 'cada semana'}. Marque los lotes a cargo de esta persona. Un lote puede compartirse hasta con 3 trabajadores; el hectareaje se reparte entre ellos.</p>
   <div class="aslG">${L.map(l => `${(() => { const V = respDe(l, col), mio = V.some(n => norm(n) === norm(nom)), otros = V.filter(n => norm(n) !== norm(nom)), lleno = !mio && V.length >= MAX_RESP; return `<label class="aslI${mio ? ' on' : ''}${lleno ? ' full' : ''}" title="${esc(V.join(', '))}"><input type="checkbox" value="${esc(l.lote)}"${mio ? ' checked' : ''}${lleno ? ' disabled' : ''}><b>${esc(l.lote)}</b><span>${fmt(N(l.ha), 2)} ha</span><small>${otros.length ? esc(otros.map(n => n.split(' ')[0]).join(', ')) + (lleno ? ' · lleno' : '') : 'libre'}</small></label>`; })()}`).join('')}</div>
   <p class="small" id="aslT" style="margin-top:8px"></p>
   <div class="row" style="margin-top:8px"><button class="btn pri" id="aslOk">Guardar asignación</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    info(); $$('.aslI input').forEach(x => x.onchange = () => { x.parentElement.classList.toggle('on', x.checked); info(); });
    $('#aslOk').onclick = () => { const sel = new Set($$('.aslI input:checked').map(x => x.value)); L.forEach(l => { const A = respDe(l, col), V = A.filter(n => norm(n) !== norm(nom)); if (sel.has(String(l.lote))) V.push(nom); setResp(l, col, V); if (l._rep && respDe(l, col).length !== A.length) delete l._rep[col]; });
      audit('Lotes asignados', `${hac} · ${col} · ${nom} · ${[...sel].join(',')}`); save(); closeModal(); done && done(); toast(`${sel.size} lote(s) asignados a ${nom.split(' ').slice(0, 2).join(' ')}`); }; });
}
