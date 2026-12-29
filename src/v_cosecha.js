/* =====================================================================
   COSECHA por proceso · Reporte de asistencia de cosecha (formato VF-PRO)
   Recibidor de fruta: contratista, palancas (VR/AR/GR), lote, proyección,
   racimos cortados por palanca, adicionales con autorización del superior.
   ===================================================================== */
const ROLES_COS = [['VR', 'Virador'], ['AR', 'Arrumador'], ['GR', 'Garruchero']];
const ROLES_BASE = ['VR', 'AR', 'AR', 'AR', 'GR'];
const CSX = { tab: 'proc', fecha: '', pid: '' };
const procesosDia = f => (DB.procesos || []).filter(p => p.fecha === f);
function verProceso(p) { const pf = PERF(); if (!pf || pf.alcance === 'TODO') return true; if (p.recib?.ced === USR.cedula || p.jefe?.ced === USR.cedula) return true; if (pf.alcance === 'EMPAQUE') return (USR.ccEmp || []).includes(p.cuad); return scopeHacs().includes(hacBase(p.emp1)); }
function ratioPlanDe(p) {
  const prev = (DB.procesos || []).filter(x => x.id !== p.id && hacBase(x.emp1) === hacBase(p.emp1) && x.cos?.estado === 'CERRADO' && N(x.cos.ratioReal) > 0 && x.fecha <= p.fecha).sort((a, b) => (b.fecha + (b.cos.ts || '')).localeCompare(a.fecha + (a.cos.ts || '')))[0];
  if (prev) return { r: N(prev.cos.ratioReal), fuente: `proceso del ${fmtDate(prev.fecha)} (${prev.cuad})` };
  const l = DB.labores.filter(l => l.cod === 'CO02' && hacBase(l.hac) === hacBase(p.emp1) && N(l.ratio) > 0 && l.f <= p.fecha).sort((a, b) => b.f.localeCompare(a.f))[0];
  return l ? { r: N(l.ratio), fuente: `cosecha del ${fmtDate(l.f)}` } : { r: 0.85, fuente: 'valor de referencia' };
}
const tarifaCos = (contratista) => contratista ? N(DB.config.tarifaCosechaContratista) : N(IX.tar.get('CO02')?.jornal || 0.275);
const tarifaOrig = o => tarifaCos(o !== 'HACIENDA');
const contratistasCos = () => DB.cuadrillas.filter(esContratista);
function repartir(total, n) { total = Math.round(N(total)); if (!n) return []; const b = Math.floor(total / n), r = total - b * n; return Array.from({ length: n }, (_, i) => b + (i < r ? 1 : 0)); }
function nuevaPalanca(contr) { return { lote: '', rac: 0, filas: ROLES_BASE.map(rol => ({ ced: '', nom: '', rol, orig: contr || '' })) }; }
/* formato anterior {v,a1,a2,a3,g,ad} → filas */
function normPalanca(pl, contr) {
  if (pl.filas) return pl;
  const m = [['v', 'VR'], ['a1', 'AR'], ['a2', 'AR'], ['a3', 'AR'], ['g', 'GR'], ['ad', 'AR']];
  return { lote: pl.lote || '', rac: N(pl.rac), filas: m.filter(([k]) => pl[k] || k !== 'ad').map(([k, rol]) => ({ ced: pl[k]?.ced || '', nom: pl[k]?.nom || '', rol, orig: pl[k] ? (pl[k].finca ? 'HACIENDA' : contr) : contr })) };
}
function personaCos(str, origDef) { const w = pickPersona(str); if (!w || !w.nom) return null; return w.p && !esPasivo(w.p) ? { ced: w.p.cedula, nom: w.p.nombre, orig: esContratista(w.p.empresa) ? w.p.empresa : 'HACIENDA', p: w.p } : { ced: '', nom: norm(w.nom), orig: origDef === 'HACIENDA' ? '' : origDef }; }
function sugerirPalancas(p) {
  const c = p.cos, rac = c.ratioPlan ? N(p.cajasPlan) / c.ratioPlan : 0, pers = Math.ceil(rac / DB.config.racimosPersonaDia), n = Math.max(1, Math.ceil(pers / 5));
  const prev = (DB.procesos || []).filter(x => x.id !== p.id && x.cos?.contr === c.contr && hacBase(x.emp1) === hacBase(p.emp1) && x.cos?.palancas?.length).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  c.palancas = Array.from({ length: n }, (_, i) => { const pv = prev?.cos.palancas[i] ? normPalanca(JSON.parse(JSON.stringify(prev.cos.palancas[i])), c.contr) : null; if (pv) { pv.rac = 0; pv.lote = ''; return pv; } return nuevaPalanca(c.contr); });
  return { rac, pers, n, prev };
}
const puedeAutorizar = m => esPriv() || can(m, 'aprobar');
const horaDe = ts => ts ? new Date(ts).toLocaleString('es-EC', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
function renderCosecha() {
  const tabs = [['proc', 'Procesos de cosecha'], ['manual', 'Registro manual']];
  $('#v-cosecha').innerHTML = `<h1 class="vt">Ingreso de labores · Cosecha</h1><div class="tabs2">${tabs.map(([k, l]) => `<button data-ct="${k}" class="${CSX.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="cosBody"></div>`;
  $$('#v-cosecha [data-ct]').forEach(b => b.onclick = () => { CSX.tab = b.dataset.ct; renderCosecha(); applyPerms('cosecha'); });
  if (CSX.tab === 'manual') return renderCosechaManual();
  if (!CSX.fecha) CSX.fecha = todayIso();
  const P = procesosDia(CSX.fecha).filter(verProceso);
  if (CSX.pid && !P.some(p => p.id === CSX.pid)) CSX.pid = '';
  if (!CSX.pid && P.length === 1) CSX.pid = P[0].id;
  const est = p => p.estado === 'CERRADO' ? '<span class="pill ok">EMPAQUE CERRADO</span>' : '<span class="pill wa">EMPAQUE ABIERTO</span>';
  const estC = p => p.cos?.estado === 'CERRADO' ? '<span class="pill ok">COSECHA CERRADA</span>' : (p.cos?.palancas?.length || p.cos?.estado === 'EN CURSO') ? '<span class="pill wa">COSECHA EN CURSO</span>' : '<span class="pill nd">COSECHA PENDIENTE</span>';
  let h = `<p class="vs">El proceso lo abre el jefe de empaque. El recibidor de fruta (anotadora de cinta) lo toma aquí, elige el contratista, arma las palancas y al terminar registra el ratio real y los racimos del día.</p>
  <div class="card"><div class="row"><label class="f">Fecha<input type="date" id="cxF" value="${CSX.fecha}"></label><span class="small muted">${P.length} proceso(s) disponibles para su usuario</span></div>
   <div class="pgrid" style="margin-top:10px">${P.map(p => `<div class="pcard ${CSX.pid === p.id ? 'sel' : ''}" data-pid="${p.id}" style="${CSX.pid === p.id ? 'border-color:var(--accent);box-shadow:0 0 0 2px var(--sel)' : ''}"><div class="row" style="align-items:center"><b>${esc(p.cuad)} · ${esc(p.emp1)}${p.proceso === 'CAMBIO' ? ' → ' + esc(p.emp2) : ''}</b></div><div class="small">Jefe: ${esc(p.jefe?.nom || '—')}<br>Recibidor: ${esc(p.recib?.nom || '—')}<br>Cajas plan: ${fmt0(p.cajasPlan || 0)}${p.estado === 'CERRADO' ? ' · procesadas: ' + fmt0(p.cajasFis) : ''}</div><div class="tags">${est(p)} ${estC(p)}</div></div>`).join('') || '<div class="muted">No hay procesos abiertos para esta fecha. El jefe de empaque debe abrir el proceso en la pestaña Empaque.</div>'}</div></div><div id="cxDet"></div>`;
  $('#cosBody').innerHTML = h;
  $('#cxF').onchange = e => { CSX.fecha = e.target.value; CSX.pid = ''; renderCosecha(); applyPerms('cosecha'); };
  $$('#cosBody [data-pid]').forEach(c => c.onclick = () => { CSX.pid = c.dataset.pid; renderCosecha(); applyPerms('cosecha'); });
  if (CSX.pid) renderProcesoCosecha(P.find(p => p.id === CSX.pid));
}

function cosCalc(p) {
  const c = p.cos, pals = c.palancas, programados = c.ratioPlan ? N(p.cajasPlan) / c.ratioPlan : 0;
  const nPers = sum(pals, pl => pl.filas.filter(f => f.nom).length), nSlots = sum(pals, pl => pl.filas.length), rppProj = (nPers || nSlots) ? programados / (nPers || nSlots) : 0;
  const cortados = sum(pals, pl => N(pl.rac)), cajas = p.estado === 'CERRADO' ? N(p.cajasFis) : N(c.cajasManual), ratioReal = cortados && cajas ? cajas / cortados : 0;
  const det = pals.map((pl, i) => { const m = pl.filas.filter(f => f.nom), proj = (nPers ? m.length : pl.filas.length) * rppProj, base = N(pl.rac) || Math.round(proj), rep = repartir(base, m.length); return { i, pl, m, proj, real: N(pl.rac), rep, rpp: m.length ? base / m.length : 0, pago: m.reduce((t, f, j) => t + rep[j] * tarifaOrig(f.orig), 0) }; });
  const adic = (c.adic || []), adicOk = adic.filter(a => a.estado === 'AUTORIZADO'), pagoAdic = a => (det[a.pal]?.rpp || 0) * tarifaOrig(a.orig);
  return { programados, req: Math.ceil(programados / DB.config.racimosPersonaDia), nPers, rppProj, cortados, cajas, ratioReal, det, adic, adicOk, pagoAdic, pago: sum(det, d => d.pago) + sum(adicOk, pagoAdic) };
}
function laborAdicCos(p, a, K) { const t = tarifaOrig(a.orig), pago = K.pagoAdic(a), per = a.ced ? IX.pByCed.get(a.ced) : null, T = IX.tar.get('CO02');
  const l = nuevaLabor({ f: p.fecha, col: a.orig === 'HACIENDA' ? (p.col || empresaDeHac(hacBase(p.emp1))) : a.orig, ced: a.ced, nom: a.nom, cod: 'CO02', lab: 'COSECHA (ADICIONAL)', cant: 0, uni: 'ADICIONAL', vu: pago, tot: pago, cta: T?.cuenta || 'Labores de Campo', sg: 'COSECHA', hac: hacBase(p.emp1), lote: K.det[a.pal]?.pl.lote || '', est: a.orig === 'HACIENDA' ? estDe(per, 'VIESFRUT') : 'CONTRATISTA', tipo: a.orig === 'HACIENDA' ? estDe(per, 'VIESFRUT') : 'CONTRATISTA', obs: 'ADICIONAL: ' + a.motivo, grp: 'COS-' + p.id, src: 'PROCESO ' + p.cuad });
  l.adicional = true; l.adicId = a.id; l.palanca = a.pal + 1; l.rol = a.rol; l.procId = p.id; l.tarifa = t; return l; }
function renderProcesoCosecha(p) {
  p.cos = p.cos || { estado: 'PENDIENTE', contr: '', palancas: [], adic: [] };
  const c = p.cos; c.adic = c.adic || []; c.palancas = (c.palancas || []).map(pl => normPalanca(pl, c.contr));
  const rp = ratioPlanDe(p); if (!c.ratioPlan) { c.ratioPlan = rp.r; c.ratioFuente = rp.fuente; }
  const cerr = c.estado === 'CERRADO', edit = !cerr && can('cosecha', 'crear'), K = cosCalc(p), sem = semaforo(K.nPers, K.req), aut = puedeAutorizar('cosecha');
  const hacP = hacBase(p.emp1), CONTR = contratistasCos(), origOpts = sel => [opt('HACIENDA', 'HACIENDA (personal de finca)', sel === 'HACIENDA'), ...CONTR.map(x => opt(x, x, x === sel))].join('');
  const fincaDl = DB.personal.filter(x => esPersonalCampo(x) && !esPasivo(x)), prevNames = uniq(DB.labores.filter(l => l.cod === 'CO02' && !l.ced && l.nom && CONTR.includes(l.col)).map(l => l.nom)).slice(0, 400);
  const fila = (i, j, f, rac, cls) => { const mb = f.ced ? multiBadge(f.ced, f.nom, p.fecha, x => x.grp === 'COS-' + p.id) : '';
    const esH = f.orig === 'HACIENDA', dl = esH ? (f.oh ? 'dlHall' : 'dlHac') : f.orig ? 'dlC' + CONTR.indexOf(f.orig) : 'dlHac', pp = f.ced ? IX.pByCed.get(f.ced) : null, otraH = esH && pp && hacBase(pp.cc) !== hacP;
    return `<tr class="${cls || ''}"><td class="n">${j + 1}</td>
    <td>${edit ? `<select class="cxO" data-i="${i}" data-j="${j}" style="${esH ? 'border-color:var(--good);color:var(--good)' : ''}"><option value="">— condición —</option>${origOpts(f.orig)}</select>` : `<span class="${esH ? 'c-ok' : ''}">${esc(f.orig || '—')}</span>`}</td>
    <td>${edit ? `<input type="text" class="cxN" data-i="${i}" data-j="${j}" list="${dl}" value="${esc(f.nom)}" placeholder="${esH ? (f.oh ? 'personal de cualquier hacienda' : 'personal de ' + esc(hacP)) : f.orig ? 'personal de ' + esc(f.orig) : 'elija la condición'}" style="width:100%;min-width:190px">` : esc(f.nom || '—')}${mb}
     ${edit && esH && !f.nom ? `<button class="lnkL" data-oh="${i}|${j}">${f.oh ? '↩ solo ' + esc(hacP) : '↗ trabajador de otra hacienda'}</button>` : ''}${pp ? `<div class="small muted">${esc(pp.cc || '')}${otraH ? ' · <b style="color:#b7791f">otra hacienda</b>' : ''}${esContratista(pp.empresa) ? ' · ' + esc(pp.cedula) : ''}</div>` : ''}</td>
    <td>${edit ? `<select class="cxR" data-i="${i}" data-j="${j}">${ROLES_COS.map(([k, l]) => opt(k, k + ' · ' + l, k === f.rol)).join('')}</select>` : esc(f.rol)}</td>
    <td class="n">${f.nom ? fmt0(rac) : ''}</td><td class="n">${f.nom ? fmt(rac * tarifaOrig(f.orig)) : ''}</td><td>${edit ? `<button class="btn sm dan" data-fx="${i}|${j}" title="Quitar fila">✕</button>` : ''}</td></tr>`; };
  const tarjetaPal = d => { const { i, pl, m } = d; let k = -1;
    return `<div class="card palC" style="padding:10px"><div class="row" style="align-items:center;gap:10px"><b style="font-size:15px">Palanca ${i + 1}</b>
      <label class="f" style="flex:0 1 150px">Lote asignado<input type="text" class="cxLote" data-i="${i}" value="${esc(pl.lote || '')}" ${edit ? '' : 'disabled'} placeholder="ej. 16-15"></label>
      <div class="small" style="flex:0 1 auto">Proyección<br><b style="font-size:16px">${fmt0(d.proj)}</b> racimos</div>
      <label class="f" style="flex:0 1 170px">Racimos cortados (total palanca)<input type="number" min="0" class="cxRac" data-i="${i}" value="${pl.rac || ''}" ${edit ? '' : 'disabled'} placeholder="al finalizar" style="font-weight:700"></label>
      <div class="small muted">${m.length} personas · ${fmt(d.rpp, 1)} rac/persona · ${money(d.pago)}</div>${edit ? `<button class="btn sm dan right" data-plx="${i}">Quitar palanca</button>` : ''}</div>
     <div class="tw" style="max-height:none;margin-top:6px"><table class="t"><thead><tr><th>Nº</th><th>Condición</th><th>Nombres y apellidos</th><th>Labor</th><th class="n">Racimos</th><th class="n">Pago $</th><th></th></tr></thead><tbody>
     ${pl.filas.map((f, j) => { if (f.nom) k++; return fila(i, j, f, f.nom ? d.rep[k] : 0); }).join('')}</tbody></table></div>
     ${edit ? `<button class="btn sm" data-fa="${i}" style="margin-top:6px">+ fila</button>` : ''}</div>`; };
  const adicRow = (a, idx) => `<tr><td>${esc(a.nom)}${a.ced ? '<div class="small muted">C.I. ' + esc(a.ced) + '</div>' : ''}</td><td>Palanca ${a.pal + 1}</td><td>${esc(a.rol)}</td><td class="${a.orig === 'HACIENDA' ? 'c-ok' : ''}">${esc(a.orig)}</td><td>${esc(a.motivo)}</td><td class="n">${fmt(K.pagoAdic(a))}</td>
    <td>${a.estado === 'AUTORIZADO' ? `<span class="pill ok">AUTORIZADO</span><div class="small muted">${esc(a.por || '')} · ${horaDe(a.tsA)}</div>` : a.estado === 'RECHAZADO' ? `<span class="pill cr">RECHAZADO</span><div class="small muted">${esc(a.por || '')}</div>` : '<span class="pill wa">PENDIENTE</span>'}</td>
    <td>${a.estado === 'PENDIENTE' && aut ? `<button class="btn sm pri" data-ado="${idx}">Autorizar</button> <button class="btn sm dan" data-adr="${idx}">Rechazar</button>` : ''}${a.estado === 'PENDIENTE' && edit ? ` <button class="btn sm" data-adx="${idx}">Quitar</button>` : ''}</td></tr>`;
  const dlP = (id, L) => dlNombres(id, L);
  const dlsCond = dlP('dlHac', fincaDl.filter(x => hacBase(x.cc) === hacP)) + dlP('dlHall', fincaDl) + CONTR.map((ct, k) => dlP('dlC' + k, DB.personal.filter(x => x.empresa === ct && !esPasivo(x))).replace('</datalist>', uniq(DB.labores.filter(l => l.cod === 'CO02' && !l.ced && l.nom && l.col === ct).map(l => l.nom)).filter(n => !IX.pByNom.get(norm(n))).slice(0, 200).map(n => `<option value="${esc(n)}">sin documento</option>`).join('') + '</datalist>')).join('');
  $('#cxDet').innerHTML = dlsCond + `<datalist id="dlPal">${fincaDl.map(x => `<option value="${esc(x.nombre)}">${esc('HACIENDA · ' + (x.cc || '') + ' · ' + (x.subcargo || ''))}</option>`).join('')}${prevNames.map(n => `<option value="${esc(n)}">CONTRATISTA</option>`).join('')}</datalist>
  <div class="card"><div class="row" style="align-items:center"><h3 style="margin:0">Reporte de asistencia · Cosecha</h3><span class="right">${cerr ? '<span class="pill ok">COSECHA CERRADA</span>' : '<span class="pill wa">EN CURSO</span>'}</span></div>
   <div class="fgrid" style="margin-top:8px">
    <div class="small">Hacienda / empacadora<br><b>${esc(p.emp1)}${p.proceso === 'CAMBIO' ? ' → ' + esc(p.emp2) : ''}</b></div>
    <div class="small">Fecha · semana<br><b>${fmtDate(p.fecha)} · S${opInfo(p.fecha).semana}</b></div>
    <div class="small">Jefe de empaque<br><b>${esc(p.jefe?.nom || '—')}</b></div>
    <div class="small">Recibidor de fruta<br><b>${esc(p.recib?.nom || '—')}</b></div>
    <div class="small">Inicio del proceso<br><b>${horaDe(p.abierto?.ts)}</b></div>
    <div class="small">Fin de la cosecha<br><b>${cerr ? horaDe(c.ts) : 'en curso'}</b></div></div>
   <div class="row" style="margin-top:10px"><label class="f">Contratista a cargo<select id="cxC" ${edit ? '' : 'disabled'}><option value="">— seleccione —</option>${CONTR.map(x => opt(x, x, x === c.contr)).join('')}</select></label>
    <label class="f">Ratio estimado<input type="number" step="0.0001" id="cxRP" value="${c.ratioPlan}" ${edit ? '' : 'disabled'}><span class="small muted">${esc(c.ratioFuente || '')}</span></label>
    <label class="f">Cajas ${p.estado === 'CERRADO' ? 'finales (empaque)' : 'iniciales'}<input type="number" id="cxCJ" value="${p.estado === 'CERRADO' ? p.cajasFis : (c.cajasManual || p.cajasPlan || '')}" disabled></label>
    <div class="small">Ratio real<br><b style="font-size:16px">${K.ratioReal ? fmt(K.ratioReal, 4) : '—'}</b><br><span class="muted">cajas ÷ racimos cortados</span></div>
    <label class="f">Tarifa contratista $/racimo<input type="number" step="0.001" id="cxT" value="${DB.config.tarifaCosechaContratista}" ${edit && can('param', 'editar') ? '' : 'disabled'}></label></div></div>
  <div class="kpis">
   <div class="kpi"><div class="l">Racimos programados</div><div class="v">${fmt0(K.programados)}</div><div class="d">${fmt0(p.cajasPlan || 0)} cajas ÷ ratio ${fmt(c.ratioPlan, 4)}</div></div>
   <div class="kpi ${K.cortados ? (K.cortados >= K.programados * 0.95 ? 'ok' : 'wa') : ''}"><div class="l">Racimos cortados</div><div class="v">${fmt0(K.cortados)}</div><div class="d">${K.programados ? fmt(K.cortados / K.programados * 100, 0) + '% de lo programado' : ''}</div></div>
   <div class="kpi"><div class="l">Personas requeridas</div><div class="v">${K.req}</div><div class="d">a ${DB.config.racimosPersonaDia} racimos por persona</div></div>
   <div class="kpi ${sem.cls}"><div class="l">Personas utilizadas</div><div class="v">${K.nPers}${K.adicOk.length ? ' + ' + K.adicOk.length : ''}</div><div class="d">${pill(sem)} ${K.adicOk.length ? K.adicOk.length + ' adicional(es) autorizado(s)' : ''}</div></div>
   <div class="kpi"><div class="l">Promedio racimos / persona</div><div class="v">${fmt(K.nPers ? (K.cortados || K.programados) / K.nPers : 0, 1)}</div><div class="d">${K.cortados ? 'real' : 'proyectado'} · estándar ${DB.config.racimosPersonaDia}</div></div>
   <div class="kpi"><div class="l">Pago estimado</div><div class="v">${money(K.pago)}</div><div class="d">${c.palancas.length} palanca(s)</div></div></div>
  ${cerr ? resultadoCosHTML(p, K) : p.estado !== 'CERRADO' ? '<div class="small" style="margin:4px 0;color:#8a6100">🔒 La cosecha se podrá cerrar cuando el jefe de empaque cierre el proceso de empaque (cajas finales).</div>' : '<div class="small" style="margin:4px 0;color:var(--good)">✓ Empaque cerrado: escriba los racimos cortados por palanca y cierre la cosecha.</div>'}
  <div class="row" style="align-items:center;margin:4px 0 8px"><h3 style="margin:0">Palancas</h3><span class="small muted">La proyección reparte los racimos programados según las personas de cada palanca. Al terminar la jornada escriba los racimos cortados de cada palanca: el sistema los reparte por persona.</span>
   ${edit ? '<span class="right"></span><button class="btn sm" id="cxGen">Generar palancas sugeridas</button><button class="btn sm" id="cxAdd">+ palanca</button>' : ''}</div>
  ${K.det.map(tarjetaPal).join('') || '<div class="note">Seleccione el contratista a cargo y pulse “Generar palancas sugeridas”. Se arman con los nombres de la última cosecha de ese contratista.</div>'}
  <div class="card"><h3>Personal adicional</h3><p class="sub">Ganan lo mismo que una persona de la palanca asignada, sin repartir racimos ni afectar el pago de la palanca. Requieren una nota del motivo y la autorización del superior; solo los autorizados se pagan.</p>
   ${c.adic.length ? `<div class="tw" style="max-height:none"><table class="t"><thead><tr><th>Colaborador</th><th>Palanca</th><th>Labor</th><th>Contratista / empresa</th><th>Motivo</th><th class="n">Pago $</th><th>Estado</th><th></th></tr></thead><tbody>${c.adic.map(adicRow).join('')}</tbody></table></div>` : '<p class="muted small">Sin personal adicional.</p>'}
   ${edit ? `<div class="row" style="margin-top:8px"><label class="f w2">Colaborador<input type="text" id="adN" list="dlPal" placeholder="nombre o cédula"></label><label class="f">Palanca<select id="adP">${c.palancas.map((_, i) => opt(i, 'Palanca ' + (i + 1))).join('')}</select></label><label class="f">Labor<select id="adR">${ROLES_COS.map(([k, l]) => opt(k, k + ' · ' + l)).join('')}</select></label><label class="f">Contratista / empresa<select id="adO">${origOpts(c.contr)}</select></label><label class="f w2">Motivo del adicional<input type="text" id="adM" placeholder="ej. ausencia de un arrumador, lote lejano…"></label><button class="btn" id="adAdd">Agregar adicional</button></div>` : ''}</div>
  <div class="card"><div class="row">${cerr ? `<span class="pill ok">CERRADO por ${esc(DB.usuarios.find(u => u.usuario === c.u)?.nombre || c.u || '')} · ${horaDe(c.ts)}</span>${can('cosecha', 'editar') && reabreDia() ? ' <button class="btn sm dan" id="cxReab">Reabrir cosecha</button>' : ''}` : edit ? `<button class="btn" id="cxSave">Guardar avance</button><button class="btn pri" id="cxCerrar">Cerrar cosecha del día</button><span class="small muted">Al cerrar se registran los racimos y pagos de cada persona y se calcula el ratio real.</span>` : ''}</div></div>`;
  const rr = () => { save(); renderCosecha(); applyPerms('cosecha'); };
  const autor = async (idx, ok) => { const a = c.adic[idx]; if (!ok) { const m = await pedir('Motivo del rechazo:'); if (m === null) return; a.obsR = m; }
    a.estado = ok ? 'AUTORIZADO' : 'RECHAZADO'; a.por = USR.nombre; a.tsA = new Date().toISOString();
    if (ok && cerr) { const l = laborAdicCos(p, a, cosCalc(p)); if (a.ced) marcarMulti(l, null); }
    audit(ok ? 'Adicional de cosecha autorizado' : 'Adicional de cosecha rechazado', `${p.fecha} ${p.emp1} · ${a.nom} · ${a.motivo}`); toast(ok ? 'Adicional autorizado' : 'Adicional rechazado'); rr(); };
  $$('[data-ado]').forEach(b => b.onclick = () => autor(+b.dataset.ado, true));
  $$('[data-adr]').forEach(b => b.onclick = () => autor(+b.dataset.adr, false));
  if (cerr) { if ($('#cxReab')) $('#cxReab').onclick = async () => { if (!reabreDia() || semanaGuardada(p.fecha)) return; if (!await confirmar('¿Reabrir la cosecha de este proceso? Se eliminarán los registros de pago generados para volver a cerrarla.')) return; DB.labores = DB.labores.filter(l => l.grp !== 'COS-' + p.id); c.estado = 'EN CURSO'; audit('Cosecha reabierta', `${p.fecha} ${p.cuad} ${p.emp1}`); rr(); }; return; }
  if (!edit) return;
  $('#cxC').onchange = e => { const old = c.contr; c.contr = e.target.value; c.palancas.forEach(pl => pl.filas.forEach(f => { if (!f.orig || f.orig === old) f.orig = c.contr; })); if (!c.palancas.length && c.contr) sugerirPalancas(p); c.estado = 'EN CURSO'; if (!c.inicio) c.inicio = new Date().toISOString(); rr(); };
  $('#cxRP').onchange = e => { c.ratioPlan = N(e.target.value); c.ratioFuente = 'ajustado manualmente'; rr(); };
  $('#cxT').onchange = e => { DB.config.tarifaCosechaContratista = N(e.target.value); audit('Tarifa cosecha contratista', e.target.value); rr(); };
  if ($('#cxGen')) $('#cxGen').onclick = async () => { if (!c.contr) return toast('Seleccione el contratista a cargo'); if (c.palancas.some(pl => pl.filas.some(f => f.nom)) && !await confirmar('Se reemplazarán las palancas actuales. ¿Continuar?')) return; const s = sugerirPalancas(p); c.estado = 'EN CURSO'; toast(`${s.n} palanca(s) para ${fmt0(s.rac)} racimos${s.prev ? ' · nombres del ' + fmtDate(s.prev.fecha) : ''}`); rr(); };
  $('#cxAdd').onclick = () => { c.palancas.push(nuevaPalanca(c.contr)); rr(); };
  $$('[data-plx]').forEach(b => b.onclick = async () => { const i = +b.dataset.plx; if (c.palancas[i].filas.some(f => f.nom) && !await confirmar(`¿Quitar la palanca ${i + 1} con su personal?`)) return; c.palancas.splice(i, 1); c.adic.forEach(a => { if (a.pal >= c.palancas.length) a.pal = Math.max(0, c.palancas.length - 1); }); rr(); });
  $$('[data-fa]').forEach(b => b.onclick = () => { c.palancas[+b.dataset.fa].filas.push({ ced: '', nom: '', rol: 'AR', orig: c.contr }); rr(); });
  $$('[data-fx]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.fx.split('|').map(Number); c.palancas[i].filas.splice(j, 1); rr(); });
  $$('.cxLote').forEach(x => x.onchange = () => { c.palancas[+x.dataset.i].lote = x.value.trim(); rr(); });
  $$('.cxRac').forEach(x => x.onchange = () => { c.palancas[+x.dataset.i].rac = Math.round(N(x.value)); rr(); });
  $$('.cxR').forEach(x => x.onchange = () => { c.palancas[+x.dataset.i].filas[+x.dataset.j].rol = x.value; rr(); });
  $$('.cxO').forEach(x => x.onchange = () => { const f = c.palancas[+x.dataset.i].filas[+x.dataset.j], ant = f.orig; f.orig = x.value; f.oh = false;
    if (f.nom && ant !== x.value) { const pp = f.ced ? IX.pByCed.get(f.ced) : null, okH = x.value === 'HACIENDA' ? pp && !esContratista(pp.empresa) : !pp || pp.empresa === x.value; if (!okH) Object.assign(f, { ced: '', nom: '' }); } rr(); });
  $$('[data-oh]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.oh.split('|'), f = c.palancas[+i].filas[+j]; f.oh = !f.oh; rr(); setTimeout(() => $(`.cxN[data-i="${i}"][data-j="${j}"]`)?.focus(), 50); });
  $$('.cxN').forEach(x => x.onchange = async () => { const f = c.palancas[+x.dataset.i].filas[+x.dataset.j];
    if (!x.value.trim()) { Object.assign(f, { ced: '', nom: '' }); return rr(); }
    let v = personaCos(x.value, f.orig || c.contr); if (!v) return;
    if (!v.p && f.orig && f.orig !== 'HACIENDA') { if (x._reg) return; x._reg = true; v = await registrarColContr(f.orig, v.nom, p); x._reg = false; if (!v) { x.value = ''; return; } }
    if (!v.p && f.orig === 'HACIENDA') { toast('No está en el personal de hacienda: búsquelo en otra hacienda o regístrelo en Personal'); x.value = ''; return; }
    if (v.ced && (c.palancas.some(pl => pl.filas.some(y => y !== f && y.ced === v.ced)) || c.adic.some(a => a.ced === v.ced && a.estado !== 'RECHAZADO'))) { toast(`${v.nom} ya está registrado en esta cosecha`); x.value = ''; return; }
    Object.assign(f, { ced: v.ced, nom: v.nom, orig: v.orig || f.orig || c.contr }); if (!c.inicio) c.inicio = new Date().toISOString(); c.estado = 'EN CURSO'; rr(); });
  $('#adAdd').onclick = () => { const v = personaCos($('#adN').value, $('#adO').value), mot = $('#adM').value.trim();
    if (!v) return toast('Escriba el colaborador adicional'); if (mot.length < 5) return toast('Escriba el motivo del adicional'); if (!c.palancas.length) return toast('Primero arme las palancas');
    if (v.ced && c.palancas.some(pl => pl.filas.some(y => y.ced === v.ced))) return toast(`${v.nom} ya está en una palanca`);
    c.adic.push({ id: 'A' + Date.now(), ced: v.ced, nom: v.nom, pal: +$('#adP').value, rol: $('#adR').value, orig: v.ced ? 'HACIENDA' : $('#adO').value, motivo: mot, estado: 'PENDIENTE', u: USR.usuario, ts: new Date().toISOString() });
    audit('Adicional de cosecha registrado', `${p.fecha} ${p.emp1} · ${v.nom} · ${mot}`); toast('Adicional registrado: pendiente de autorización'); rr(); };
  $$('[data-adx]').forEach(b => b.onclick = () => { c.adic.splice(+b.dataset.adx, 1); rr(); });
  $('#cxSave').onclick = () => { c.estado = 'EN CURSO'; toast('Avance guardado'); rr(); };
  $('#cxCerrar').onclick = async () => {
    if (p.estado !== 'CERRADO') return avisar('No se puede cerrar la cosecha todavía: primero el jefe de empaque debe cerrar el proceso de empaque con las cajas finales. Con esas cajas se calcula el ratio real.');
    const K2 = cosCalc(p);
    if (!c.contr) return toast('Seleccione el contratista a cargo'); if (!K2.nPers) return toast('Registre el personal de las palancas');
    const sinRac = K2.det.filter(d => d.m.length && !(d.real > 0)); if (sinRac.length) return toast(`Escriba los racimos cortados de la palanca ${sinRac.map(d => d.i + 1).join(', ')}`);
    const sinO = K2.det.flatMap(d => d.m).filter(f => !f.orig); if (sinO.length) return toast('Indique el contratista o HACIENDA de: ' + sinO.map(f => f.nom).join(', '));
    const pend = c.adic.filter(a => a.estado === 'PENDIENTE').length;
    if (!await confirmar(`¿Cerrar la cosecha con ${fmt0(K2.cortados)} racimos cortados, ${K2.nPers} personas${pend ? ` y ${pend} adicional(es) pendiente(s) de autorización` : ''}? Ratio real: ${K2.ratioReal ? fmt(K2.ratioReal, 4) : '—'}.`)) return;
    const vm = await validarMultiArea(K2.det.flatMap(d => d.m).filter(f => f.ced).map(f => ({ ced: f.ced, nom: f.nom, frac: 1 })), p.fecha, 'COSECHA', l => l.grp === 'COS-' + p.id); if (!vm) return;
    DB.labores = DB.labores.filter(l => l.grp !== 'COS-' + p.id); const T = IX.tar.get('CO02');
    for (const d of K2.det) d.m.forEach((f, j) => { const t = tarifaOrig(f.orig), rac = d.rep[j], per = f.ced ? IX.pByCed.get(f.ced) : null, fin = f.orig === 'HACIENDA';
      const l = nuevaLabor({ f: p.fecha, col: fin ? (p.col || empresaDeHac(hacBase(p.emp1))) : f.orig, ced: f.ced, nom: f.nom, cod: 'CO02', lab: 'COSECHA', cant: rac, ratio: r2(K2.ratioReal * 10000) / 10000, cajas: K2.cortados ? K2.cajas * rac / K2.cortados : 0, uni: 'RACIMOS', vu: t, tot: rac * t, cta: T?.cuenta || 'Labores de Campo', sg: 'COSECHA', hac: hacBase(p.emp1), lote: d.pl.lote, est: fin ? estDe(per, 'VIESFRUT') : 'CONTRATISTA', tipo: fin ? estDe(per, 'VIESFRUT') : 'CONTRATISTA', grp: 'COS-' + p.id, src: 'PROCESO ' + p.cuad });
      l.rol = f.rol; l.palanca = d.i + 1; l.procId = p.id; marcarMulti(l, vm); });
    for (const a of K2.adicOk) laborAdicCos(p, a, K2);
    Object.assign(c, { estado: 'CERRADO', racimos: K2.cortados, ratioReal: Math.round(K2.ratioReal * 10000) / 10000, u: USR.usuario, ts: new Date().toISOString(), personas: K2.nPers });
    audit('Cosecha cerrada', `${p.fecha} ${p.cuad} ${p.emp1} · ${fmt0(K2.cortados)} racimos · ratio ${c.ratioReal} · ${K2.nPers} personas + ${K2.adicOk.length} adicionales · ${c.contr}`); toast(`Cosecha cerrada: ${fmt0(K2.cortados)} racimos · ${K2.nPers} personas`); rr(); resumenCierreCos(p, K2);
  };
}

/* registro rápido de colaborador de contratista (queda en el maestro de personal, CC COSECHA) */
function codigoContr() { let mx = 0; DB.personal.forEach(p => { const m = /^CT-(\d+)$/.exec(p.cedula || ''); if (m) mx = Math.max(mx, +m[1]); }); return 'CT-' + String(mx + 1).padStart(6, '0'); }
function registrarColContr(contr, nom, proc) {
  return new Promise(res => {
    let ok = false;
    modal(`<h3>Registrar colaborador de ${esc(contr)}</h3><p class="sub">No está registrado. Se agrega al <b>registro de personal</b> con centro de costo <b>COSECHA</b> del contratista.</p>
     <div class="row"><label class="f w2">Nombres y apellidos<input type="text" id="rcN" value="${esc(nom)}"></label><label class="f">Género<select id="rcG"><option value="">—</option><option value="M">Masculino</option><option value="F">Femenino</option></select></label></div>
     <div class="row"><label class="f w2">Cédula o pasaporte<input type="text" id="rcD" placeholder="opcional"></label><span class="small muted" style="align-self:end">Si no tiene documento, el sistema genera un código único (${esc(codigoContr())}).</span></div>
     <div class="row" style="margin-top:10px"><button class="btn pri" id="rcOk">Registrar y usar</button><button class="btn" id="rcNo">Cancelar</button></div>`, () => {
      $('#rcNo').onclick = () => closeModal();
      $('#rcOk').onclick = () => { const n = norm($('#rcN').value), g = $('#rcG').value, d = $('#rcD').value.trim().toUpperCase().replace(/\s+/g, '');
        if (!n || n.split(' ').length < 2) return toast('Escriba nombres y apellidos'); if (!g) return toast('Seleccione el género');
        if (d && IX.pByCed.get(d)) { const q = IX.pByCed.get(d); return toast(`El documento ${d} ya pertenece a ${q.nombre} (${q.empresa})`); }
        const ced = d || codigoContr(), per = { empresa: contr, nomina: 'CONTRATISTA', cc: 'COSECHA', cargo: 'COSECHADOR', subcargo: 'COSECHA ' + contr, cargoFinca: '', depto: 'COSECHA', contrato: 'CONTRATISTA', horas: 0, cedula: ced, nombre: n, sueldo: 0, genero: g, fIngresoReal: proc?.fecha || todayIso(), fIngreso: proc?.fecha || todayIso(), fSalida: '', d13: 'NO', d14: 'NO', fr: 'NO', tipoPago: '', cuenta: '', estado: 'A', origen: 'CONTRATISTA', docTipo: d ? (/^\d{10}$/.test(d) ? 'CEDULA' : 'PASAPORTE') : 'CODIGO', regPor: USR?.usuario, regTs: new Date().toISOString() };
        DB.personal.push(per); reindex(); audit('Colaborador de contratista registrado', `${ced} · ${n} · ${contr}`); save(); ok = true; closeModal(); toast(`${n} registrado · ${ced}`); res({ ced, nom: n, orig: contr, p: per }); };
    });
    const iv = setInterval(() => { if (!document.querySelector('#rcOk') || !$('#modal').classList.contains('on')) { clearInterval(iv); if (!ok) res(null); } }, 300);
  });
}

/* resultado al cerrar: ratio y racimos por palanca resaltados */
function resultadoCosHTML(p, K) {
  const c = p.cos, dr = K.ratioReal && c.ratioPlan ? K.ratioReal - c.ratioPlan : 0, dRac = K.cortados - K.programados;
  return `<div class="card resCos"><h3>Resultado de la cosecha</h3><div class="kpis">
   <div class="kpi hi"><div class="l">Ratio real (actualizado)</div><div class="v">${K.ratioReal ? fmt(K.ratioReal, 4) : '—'}</div><div class="d">estimado ${fmt(c.ratioPlan, 4)} · <b style="color:${dr >= 0 ? 'var(--good)' : 'var(--bad,#c0392b)'}">${dr >= 0 ? '+' : ''}${fmt(dr, 4)}</b></div></div>
   <div class="kpi hi"><div class="l">Racimos cortados</div><div class="v">${fmt0(K.cortados)}</div><div class="d">programados ${fmt0(K.programados)} · <b style="color:${dRac >= 0 ? 'var(--good)' : 'var(--bad,#c0392b)'}">${dRac >= 0 ? '+' : ''}${fmt0(dRac)}</b></div></div>
   <div class="kpi"><div class="l">Cajas (empaque)</div><div class="v">${fmt0(K.cajas)}</div><div class="d">cierre del proceso de empaque</div></div>
   <div class="kpi"><div class="l">Racimos / persona</div><div class="v">${fmt(K.nPers ? K.cortados / K.nPers : 0, 1)}</div><div class="d">estándar ${DB.config.racimosPersonaDia}</div></div></div>
   <div class="tw"><table class="t"><thead><tr><th>Palanca</th><th>Lote</th><th class="n">Personas</th><th class="n">Proyectado</th><th class="n">Cortados</th><th class="n">Diferencia</th><th class="n">Rac/persona</th><th class="n">Pago</th></tr></thead><tbody>
   ${K.det.filter(d => d.m.length).map(d => { const df = d.real - d.proj; return `<tr><td><b>Palanca ${d.i + 1}</b></td><td>${esc(d.pl.lote || '')}</td><td class="n">${d.m.length}</td><td class="n">${fmt0(d.proj)}</td><td class="n hiC"><b>${fmt0(d.real)}</b></td><td class="n" style="color:${df >= 0 ? 'var(--good)' : 'var(--bad,#c0392b)'};font-weight:700">${df >= 0 ? '+' : ''}${fmt0(df)}</td><td class="n">${fmt(d.rpp, 1)}</td><td class="n">${money(d.pago)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
function resumenCierreCos(p, K) { modal(resultadoCosHTML(p, K) + '<div class="row" style="margin-top:10px"><button class="btn pri" onclick="closeModal()">Entendido</button></div>'); }
