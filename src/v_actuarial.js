/* =====================================================================
   ESTUDIO ACTUARIAL · archivo anual para el actuario (jubilación patronal
   y desahucio). Un libro por empresa con la «Plantilla de empleados».
   - Fuente: nóminas mensuales CERRADAS (nóminas entregadas de Compensación
     y Remuneraciones; si no están, el cierre del sistema OPERATIVA /
     ADMINISTRATIVA). Base de remuneración = SUBTOTAL APORTABLE.
   - Corte libre (por defecto 1 de enero a 31 de diciembre). Los meses del
     corte que aún no se cierran se pueden PROYECTAR con el promedio de cada
     persona (p. ej. diciembre); al cerrarse el mes el archivo toma los
     valores definitivos automáticamente.
   ===================================================================== */
const ACT = { desde: '', hasta: '', proy: true, pob: 'AFIL', cia: '' };
const ACT_CAB = ['Tipo de\nidentificación', 'Identificación', 'Tipo de empleado (incluir Jubilados y Jubilados en curso de pago) ', 'Apellidos', 'Nombres', 'Cargo ', 'Centro de costos ', 'Sexo', 'RUC de empresa de origen/destino (Solo traspasos)', 'Último sueldo/pensión mensual ', 'Comisiones mensuales promedio  ', 'Horas extras mensuales promedio ', 'Otros mensuales promedio ', 'Fecha de nacimiento', 'Total Remuneración meses 1-12 (más recientes)                             (Solo tiempo de servicio mayor a 20 años)', 'Total Remuneración meses 13-24 (Solo tiempo de servicio mayor a 20 años)', 'Total Remuneración meses 25-36 (Solo tiempo de servicio mayor a 20 años)', 'Total Remuneración meses 37-48 (Solo tiempo de servicio mayor a 20 años)', 'Total Remuneración meses 49-60 (más antiguas)                              (Solo tiempo de servicio mayor a 20 años)', 'Fecha de primer ingreso', 'Fecha de \nsalida 1'];
const ACT_W = [10, 14, 15, 30, 30, 40, 17, 5, 15, 14, 14, 14, 14, 19, 25, 16, 16, 16, 25, 23, 18];
const actEmpNom = c => empRazon(c);
const actRuc = c => empRuc(c);
const actIso = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : '';
const actFecha = iso => iso ? fmtDate(iso) : '';
function actDefault() { const t = todayIso(), y = +t.slice(0, 4), m = +t.slice(5, 7), a = m >= 11 ? y : y - 1; return { desde: `${a}-01`, hasta: `${a}-12` }; }
function actMeses(a, b) { return a && b && a <= b ? mesesPeriodo(a, b) : []; }
const actFinMes = k => { const [y, m] = k.split('-').map(Number); return ymd(y, m, diasMes(y, m)); };
const actMesLbl = k => { const [y, m] = k.split('-'); return MESES[+m - 1].slice(0, 3).toUpperCase() + '-' + y; };
function actMesAnt(k, n) { let [y, m] = k.split('-').map(Number); m -= n; while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; }

/* Filas normalizadas de una nómina mensual cerrada: primero la nómina entregada; si no está, el cierre del sistema */
function actFilasMes(k, cache) {
  if (cache?.has(k)) return cache.get(k);
  let out = { fuente: '', rows: [] };
  if ((DB.nomHist?.[k]?.rows || []).length) {
    out = { fuente: 'NÓMINA ENTREGADA', rows: histRows(k).map(h => ({ ced: String(h.ced || '').trim(), nom: h.nombre || '', cia: h.emp || 'VIESFRUT', nomina: h.nomina || '', contrato: h.contrato || '', cc: h.cc || '', cargo: h.cargo || '', genero: h.genero || '', sueldo: N(h.sueldo), horas: N(h.horas) || 1, dias: N(h.dias), basico: N(h.basico), dif: N(h.dif), he: N(h.he), bon: N(h.bon), aport: N(h.aport), fIngreso: actIso(h.fIngreso) })) };
  } else {
    const [y, m] = k.split('-').map(Number), fin = actFinMes(k), R = ['OPERATIVA', 'ADMINISTRATIVA'].map(t => respVig(t, y, String(m))).filter(Boolean);
    if (R.length) out = { fuente: 'CIERRE DEL SISTEMA', rows: R.flatMap(rs => rs.filas.map(f => {
      const d = Object.fromEntries(Object.entries(f.det || {}).map(([a, v]) => [norm(a), N(v)])), g = (...ks) => { for (const x of ks) if (x in d) return d[x]; return 0; };
      const p = condEn(IX.pByCed.get(String(f.ced)), fin) || {}, basico = g('SUELDO BASICO', 'SUELDO'), he = g('HORAS EXTRAS'), bon = g('BONIFICACION');
      return { ced: String(f.ced || '').trim(), nom: f.nom || p.nombre || '', cia: f.cia || p.empresa || 'VIESFRUT', nomina: f.nomina || rs.tipo, contrato: p.contrato || '', cc: f.cc || p.cc || '', cargo: p.cargo || '', genero: p.genero || '', sueldo: N(p.sueldo), horas: N(p.horas) || 1, dias: N(f.dias), basico, dif: 0, he, bon, aport: basico + he + bon, fIngreso: '' };
    })) };
  }
  if (!verAdmin()) out = { ...out, rows: out.rows.filter(r => r.nomina !== 'ADMINISTRATIVA'), sinAdmin: true };
  cache?.set(k, out); return out;
}
const actIncluye = (r, pob) => { const c = norm(r.contrato || IX.pByCed.get(r.ced)?.contrato); if (/FACTURACI/.test(c)) return false; return pob === 'TODOS' || esAfiliado({ contrato: r.contrato || IX.pByCed.get(r.ced)?.contrato }); };
/* Historial laboral (ficha › Historial laboral): periodos por empresa con motivo de salida */
const actHL = p => (p?.histEmp || []).filter(h => actIso(h.desde)).slice().sort((x, y) => x.desde.localeCompare(y.desde));
const actEsTrasp = h => /TRASPASO/.test(norm(h?.motivo || ''));
function actHLIngreso(H, cia) { // primer ingreso en la empresa: sus periodos (servicio interrumpido) + los traspasos encadenados hacia ella
  let f = ''; for (let i = 0; i < H.length; i++) if (H[i].empresa === cia) { f = f && f < H[i].desde ? f : H[i].desde; let j = i; while (j > 0 && actEsTrasp(H[j - 1]) && H[j - 1].hasta && (isoToT(H[j].desde) - isoToT(H[j - 1].hasta)) / DAY <= 1) { j--; if (H[j].desde < f) f = H[j].desde; } }
  return f;
}
function actHLCambio(H, de, a) { // periodo en «de» seguido inmediatamente de uno en «a»
  for (let i = 1; i < H.length; i++) if (H[i - 1].empresa === de && H[i].empresa === a && H[i - 1].hasta && (isoToT(H[i].desde) - isoToT(H[i - 1].hasta)) / DAY <= 1) return H[i - 1];
  return null;
}
const actOtros = r => r2(N(r.bon)); // OTROS = BONIFICACIÓN de la nómina (regla VIESHOLD 16/12/2026)

function calcActuarial(o = ACT) {
  const meses = actMeses(o.desde, o.hasta), cache = new Map();
  if (!meses.length) return { meses: [], est: [], porEmp: new Map(), corte: '', ini: '', estado: '', obs: [] };
  const est = meses.map(k => { const F = actFilasMes(k, cache), est = F.fuente ? 'CERRADA' : o.proy ? 'PROYECTADA' : 'SIN NÓMINA'; return { k, est, fuente: F.fuente || (o.proy ? 'PROMEDIO DE LOS MESES CERRADOS' : '—'), n: F.rows.filter(r => actIncluye(r, o.pob) && !esRepLegalCed(r.ced, r.cia)).length, aport: sum(F.rows.filter(r => actIncluye(r, o.pob) && !esRepLegalCed(r.ced, r.cia)), r => r.aport) }; });
  const cerr = est.filter(e => e.est === 'CERRADA').map(e => e.k), ultCer = cerr[cerr.length - 1], corte = actFinMes(meses[meses.length - 1]), ini = meses[0] + '-01';
  const estado = est.every(e => e.est === 'CERRADA') ? 'DEFINITIVO' : 'PRELIMINAR';
  // por persona y empresa: meses con nómina cerrada (se suman las filas del mismo mes)
  const P = new Map(), key = (cia, ced) => cia + '|' + ced;
  for (const k of cerr) for (const r of actFilasMes(k, cache).rows) { if (!r.ced || !actIncluye(r, o.pob)) continue;
    let x = P.get(key(r.cia, r.ced)); if (!x) { x = { cia: r.cia, ced: r.ced, m: {} }; P.set(key(r.cia, r.ced), x); }
    const a = x.m[k]; if (!a) x.m[k] = { ...r }; else { for (const f of ['dias', 'basico', 'dif', 'he', 'bon', 'aport']) a[f] = N(a[f]) + N(r[f]); if (r.nomina === 'ADMINISTRATIVA') Object.assign(a, { cargo: r.cargo || a.cargo, cc: r.cc || a.cc, sueldo: r.sueldo || a.sueldo }); } }
  const porCed = groupBy([...P.values()], x => x.ced), obs = [], porEmp = new Map();
  const hist = ced => { const m = {}; for (const k of [...Array(60)].map((_, i) => actMesAnt(meses[meses.length - 1], i))) { if (meses.includes(k)) continue; const F = actFilasMes(k, cache); if (!F.fuente) continue; const s = sum(F.rows.filter(r => r.ced === ced), r => r.aport); m[k] = s; } return m; };
  for (const x of P.values()) {
    const p = IX.pByCed.get(x.ced), ks = Object.keys(x.m).sort(), last = x.m[ks[ks.length - 1]], otras = (porCed.get(x.ced) || []).filter(y => y.cia !== x.cia);
    const lastGlobal = Math.max(...(porCed.get(x.ced) || []).map(y => Object.keys(y.m).sort().pop()).map(k => +k.replace('-', ''))), soyUlt = +ks[ks.length - 1].replace('-', '') === lastGlobal;
    const nom = last.nom || p?.nombre || '', [ape, nmb] = p ? partirNombre(p) : [nom.split(' ').slice(0, 2).join(' '), nom.split(' ').slice(2).join(' ')];
    const O = t => obs.push({ cia: x.cia, ced: x.ced, nom, t });
    if (esRepLegalCed(x.ced, x.cia)) { O(`Representante legal de ${x.cia}: excluido de los archivos del estudio actuarial`); continue; }
    // salida / traspaso
    let tipo = 'A', fSal = '', ruc = '', motivo = '';
    const fsP = actIso(p?.fSalida), dentro = f => f && f >= ini && f <= corte;
    if (otras.length) { const dest = otras.find(y => Object.keys(y.m).sort().pop() > ks[ks.length - 1]), orig = otras.find(y => Object.keys(y.m).sort()[0] < ks[0]);
      const HLp = actHL(p);
      if (!soyUlt && dest) { const hc = actHLCambio(HLp, x.cia, dest.cia); tipo = 'S'; fSal = hc?.hasta || actFinMes(ks[ks.length - 1]); motivo = hc && !actEsTrasp(hc) ? (hc.motivo || 'SIN REGISTRAR') : 'TRASPASO ENTRE EMPRESAS DEL GRUPO';
        if (hc && !actEsTrasp(hc)) O(`Salida ${actFecha(fSal)} por ${hc.motivo || 'motivo sin registrar'} y luego ingreso en ${dest.cia} (no es traspaso: sin RUC de destino)`);
        else { ruc = actRuc(dest.cia); O(`Traspaso a ${dest.cia}: salida ${actFecha(fSal)}${hc ? '' : ' (fin del último mes con nómina en ' + x.cia + ')'}`); } }
      else if (orig) { const hc = actHLCambio(HLp, orig.cia, x.cia);
        if (hc && !actEsTrasp(hc)) O(`Ingreso tras ${hc.motivo || 'salida'} en ${orig.cia} (no es traspaso: sin RUC de origen)`);
        else { ruc = actRuc(orig.cia); O(`Traspaso desde ${orig.cia}: se informa el RUC de origen`); } } }
    if (tipo === 'A') {
      if (dentro(fsP)) { tipo = 'S'; fSal = fsP; motivo = p?.motivoSalida || 'SIN REGISTRAR'; }
      else if (ks[ks.length - 1] !== ultCer && soyUlt) { tipo = 'S'; fSal = fsP && fsP >= ks[ks.length - 1] + '-01' ? fsP : actFinMes(ks[ks.length - 1]); motivo = p?.motivoSalida || 'SIN REGISTRAR'; if (!fsP) O(`Sin fecha de salida en la ficha: se usa el fin de su último mes con nómina (${actMesLbl(ks[ks.length - 1])})`); }
      else if (p && p.estado === 'I' && !fsP) O('Ficha inactiva sin fecha de salida, pero consta en la última nómina cerrada: se informa como activo');
    }
    if (ruc === '' && otras.length && !actRuc(otras[0].cia)) O(`Falta el RUC de ${otras[0].cia} en Parámetros › Configuración › Empresas del grupo`);
    { const H2 = (p?.histEmp || []).filter(h => actIso(h.desde)).slice().sort((x, y) => x.desde.localeCompare(y.desde)), iA = H2.map(h => h.empresa).lastIndexOf(x.cia);
      if (!ruc && iA > 0 && H2[iA - 1].empresa !== x.cia && actEsTrasp(H2[iA - 1]) && H2[iA - 1].hasta && (isoToT(H2[iA].desde) - isoToT(H2[iA - 1].hasta)) / DAY <= 1) { ruc = actRuc(H2[iA - 1].empresa); if (!otras.length) O(`Traspaso desde ${H2[iA - 1].empresa} el ${actFecha(H2[iA].desde)} (historial laboral)`); if (!ruc) O(`Falta el RUC de ${H2[iA - 1].empresa} en Parámetros › Configuración › Empresas del grupo`); } }
    // proyección de los meses abiertos con el promedio de la persona
    const proy = {}, base = ks.map(k => x.m[k]), nb = base.length || 1, avg = f => sum(base, r => N(f(r))) / nb;
    if (tipo === 'A' && o.proy) for (const e of est) if (e.est === 'PROYECTADA' && e.k > ks[0] && !(fsP && fsP < e.k + '-01')) proy[e.k] = { basico: avg(r => r.basico), dif: avg(r => r.dif), he: avg(r => r.he), otros: avg(actOtros), aport: avg(r => r.aport) };
    const filas = [...base.map(r => ({ dif: N(r.dif), he: N(r.he), otros: actOtros(r), aport: N(r.aport) })), ...Object.values(proy)].filter(r => r.aport > 0.004), n = filas.length || 1;
    // primer ingreso, servicio y bloques de 12 meses (más de 20 años de servicio)
    const HL = actHL(p), fHL = HL.length ? actHLIngreso(HL, x.cia) : '';
    const fRow = base.map(r => actIso(r.fIngreso)).filter(Boolean).pop() || ''; // fecha de contrato según la nómina entregada de esta empresa (la más reciente)
    const fIng = fHL || (p && (p.empresa || 'VIESFRUT') === x.cia ? actIso(fechaContrato(p)) || fRow : fRow || actIso(fechaContrato(p))); // fecha del contrato; la fecha de ingreso real no se usa
    if (HL.length) O('Historial laboral en el grupo: ' + HL.map(h => `${h.empresa} ${actFecha(h.desde)} – ${h.hasta ? actFecha(h.hasta) + (h.motivo ? ' (' + h.motivo + ')' : '') : 'vigente'}`).join(' · '));
    const refF = fSal || corte, anios = fIng ? (isoToT(refF) - isoToT(fIng)) / DAY / 365.25 : 0, bloques = [0, 0, 0, 0, 0];
    if (anios >= 20) { const H = hist(x.ced), falt = [];
      for (let i = 0; i < 5; i++) { let s = 0, ok = true; for (let j = 0; j < 12; j++) { const k = actMesAnt(meses[meses.length - 1], i * 12 + j); if (x.m[k]) s += N(x.m[k].aport); else if (proy[k]) s += proy[k].aport; else if (k in H) s += H[k]; else if (!meses.includes(k)) ok = false; }
        bloques[i] = ok ? r2(s) : null; if (!ok) falt.push(`${i * 12 + 1}-${i * 12 + 12}`); }
      if (falt.length) O(`Más de 20 años de servicio (${fmt(anios, 1)}): completar manualmente la remuneración de los meses ${falt.join(', ')} (no hay nóminas cerradas de esos meses en el sistema)`); }
    if (!p) O('No tiene ficha en el personal: revisar fecha de nacimiento, sexo e ingreso');
    else { if (!actIso(p.fNac)) O('Falta la fecha de nacimiento en la ficha'); if (!(p.genero || last.genero)) O('Falta el sexo en la ficha'); }
    if (!fIng) O('Falta la fecha de ingreso');
    if (!/^\d{10}$/.test(x.ced)) O('Identificación distinta de cédula de 10 dígitos: se informa como pasaporte (P)');
    const sueldo = r2((N(last.sueldo) || N(p?.sueldo) || DB.config.sbu) * Math.min(1, N(last.horas) || 1));
    const fila = { cia: x.cia, ced: x.ced, nom, tipo, fSal, motivo, obsSal: tipo === 'S' ? (p?.obsSalida || '') : '', ruc, fIng, anios, proy, m: x.m, ks, sueldo, com: 0 /* la nómina no tiene comisiones */, he: r2(sum(filas, r => r.he) / n), otros: r2(sum(filas, r => r.otros) / n), prom: r2(sum(filas, r => r.aport) / n), nMes: filas.length,
      xl: [/^\d{10}$/.test(x.ced) ? 'C' : 'P', x.ced, tipo, ape, nmb, last.cargo || p?.cargo || '', last.cc || p?.cc || '', (p?.genero || last.genero || '').slice(0, 1).toUpperCase(), actRuc(x.cia), sueldo, /* RUC: siempre el de la empresa que se reporta (también en traspasos; el origen/destino queda en OBSERVACIONES) */ 0, 0, 0, actFecha(actIso(p?.fNac)), ...bloques.map(b => b == null ? '' : b), actFecha(fIng), actFecha(fSal)], edad: p?.fNac ? edadA(p.fNac, corte) : '' };
    fila.xl[10] = fila.com; fila.xl[11] = fila.he; fila.xl[12] = fila.otros;
    if (!porEmp.has(x.cia)) porEmp.set(x.cia, []); porEmp.get(x.cia).push(fila);
  }
  for (const L of porEmp.values()) L.sort((a, b) => (a.tipo === 'A' ? 0 : 1) - (b.tipo === 'A' ? 0 : 1) || String(a.xl[3]).localeCompare(String(b.xl[3])) || String(a.xl[4]).localeCompare(String(b.xl[4])));
  return { meses, est, porEmp, corte, ini, estado, obs, sinAdmin: !verAdmin() };
}

function libroActuarial(A, cia, o = ACT, tipo = '') { // tipo 'A' = solo activos (archivo para el actuario) · 'S' = solo salidas (guía)
  const L = (A.porEmp.get(cia) || []).filter(f => actFiltro(f, tipo, A)), enL = new Set(L.map(f => f.ced)), per = `${actFecha(A.ini)} al ${actFecha(A.corte)}`, O = A.obs.filter(x => x.cia === cia && (enL.has(x.ced) || (tipo !== 'S' && /^Representante legal/.test(x.t)))), proyK = A.est.filter(e => e.est === 'PROYECTADA').map(e => e.k);
  const plantilla = tipo !== 'A' ? { name: 'Plantilla de empleados', rows: [[...ACT_CAB, 'Causa de salida', 'Observación de la salida'], ...L.map(f => [...f.xl, f.tipo === 'S' ? f.motivo || 'SIN REGISTRAR' : '', f.tipo === 'S' ? f.obsSal || '' : ''])], widths: [...ACT_W, 34, 40] } : { name: 'Plantilla de empleados', rows: [ACT_CAB, ...L.map(f => f.xl)], widths: ACT_W };
  const detCab = ['IDENTIFICACION', 'APELLIDOS Y NOMBRES', 'TIPO', 'CENTRO DE COSTOS', ...A.meses.map(k => actMesLbl(k) + (proyK.includes(k) ? ' (PROY.)' : '')), 'TOTAL APORTABLE', 'MESES', 'PROMEDIO APORTABLE', 'COMISIONES PROM. (NO APLICA = 0)', 'HORAS EXTRAS PROM.', 'OTROS PROM. (BONIFICACIONES)', 'ULTIMO SUELDO', 'AÑOS COMPLETOS DE SERVICIO', 'EDAD AL CORTE'];
  const det = L.map(f => { const v = A.meses.map(k => f.m[k] ? r2(N(f.m[k].aport)) : f.proy[k] ? r2(f.proy[k].aport) : ''); return [f.ced, f.nom, f.tipo, f.xl[6], ...v, r2(sum(v, N)), f.nMes, f.prom, f.com, f.he, f.otros, f.sueldo, r2(f.anios), f.edad]; });
  const detalle = { name: 'DETALLE MENSUAL', rows: [detCab, ...det, ['', 'TOTAL · ' + L.length + ' personas', '', '', ...A.meses.map((_, i) => r2(sum(det, r => N(r[4 + i])))), r2(sum(det, r => N(r[4 + A.meses.length])))]], widths: [13, 36, 6, 18, ...A.meses.map(() => 12), 13, 7, 12, 14, 12, 14, 11, 9, 8] };
  const nA = L.filter(f => f.tipo === 'A').length, nS = L.length - nA;
  const resumen = { name: 'RESUMEN', headerRow: 1, rows: [['ESTUDIO ACTUARIAL · ' + actEmpNom(cia) + (tipo === 'A' ? ' · PERSONAL ACTIVO (archivo para el actuario)' : tipo === 'S' ? ' · PERSONAL SALIENTE (guía de salidas)' : tipo === '' ? ' · ACTIVOS Y PASIVOS (libro completo)' : '')], ['Empresa', actEmpNom(cia)], ['RUC', actRuc(cia) || '(registrar en Parámetros › Empresas del grupo)'], ['Periodo', per], ['Fecha de corte', actFecha(A.corte)], ['Estado del archivo', A.estado === 'DEFINITIVO' ? 'DEFINITIVO · todos los meses del corte tienen nómina cerrada' : `PRELIMINAR · ${proyK.length} mes(es) proyectado(s) con el promedio: ${proyK.map(actMesLbl).join(', ')}`], ['Población', o.pob === 'TODOS' ? 'Todo el personal de nómina (afiliados y eventuales; sin servicios prestados por facturación)' : 'Personal afiliado al IESS (contratos indefinido, parcial, plazo fijo y prueba)'], ['Activos al corte (A)', nA], ['Salidas en el periodo (S)', nS], ['Total registros', L.length], ['Generado', new Date().toLocaleString('es-EC') + ' · ' + (USR?.usuario || '')], [],
    ['MES', 'ESTADO', 'FUENTE', 'PERSONAS EN NÓMINA (EMPRESA)', 'SUBTOTAL APORTABLE (EMPRESA)'], ...A.est.map(e => { const v = L.map(f => f.m[e.k] ? N(f.m[e.k].aport) : f.proy[e.k] ? N(f.proy[e.k].aport) : null).filter(x => x != null); return [actMesLbl(e.k), e.est, e.fuente, v.length, r2(sum(v, x => x))]; }), [],
    ['CRITERIOS'], ['Último sueldo: sueldo de contrato de la última nómina (× fracción de jornada en tiempo parcial).'], ['Comisiones: se informa 0 (la nómina del grupo no registra comisiones).'], ['Horas extras: promedio mensual de HORAS EXTRAS tal como constan en la nómina.'], ['Otros: promedio mensual de las BONIFICACIONES de la nómina.'], ['Promedios: total del periodo ÷ meses con valor aportable de la persona (incluye el mes proyectado).'], ['Mes proyectado: promedio de los meses cerrados de cada persona activa; al cerrar el mes se reemplaza por el valor reportado.'], ['Fecha de primer ingreso: fecha del contrato (aviso de entrada al IESS) de la ficha, o la de la nómina entregada de la empresa; si hay historial laboral, sus periodos. La fecha de ingreso real es solo referencia y no se usa.'], ['Remuneración meses 1-60: SUBTOTAL APORTABLE por bloques de 12 meses hacia atrás desde la fecha de corte, solo con más de 20 años de servicio.'], ['Tipo de empleado: A = activo al corte · S = salida en el periodo. RUC de origen/destino solo para traspasos (motivo «traspaso entre empresas del grupo» en Ficha › Historial laboral); una renuncia y nuevo ingreso en otra empresa del grupo no es traspaso. Primer ingreso: periodos en la misma empresa (servicio interrumpido) más traspasos. Jubilados: agregar manualmente.'], ...(A.sinAdmin ? [['ATENCIÓN: el usuario no tiene acceso a la nómina administrativa; ese personal NO está incluido.']] : [])], widths: [30, 22, 34, 18, 18] };
  const observ = { name: 'OBSERVACIONES', rows: [['IDENTIFICACION', 'APELLIDOS Y NOMBRES', 'OBSERVACION'], ...O.map(x => [x.ced, x.nom, x.t])], widths: [13, 36, 110] };
  return [plantilla, resumen, detalle, observ];
}
/* Bonificación por desahucio de una salida: 25 % del último mes aportable completo por cada año de servicio
   (años desde la fecha de contrato hasta la salida, con la fracción proporcional). Traspasos entre empresas del grupo: 0 (no hay liquidación). */
function actDesahucio(f) {
  const ks = (f.ks || []).slice().sort(), comp = ks.filter(k => N(f.m[k]?.dias) >= 30 && N(f.m[k]?.aport) > 0), k = comp.length ? comp[comp.length - 1] : ks.filter(k => N(f.m[k]?.aport) > 0).pop();
  const base = k ? r2(N(f.m[k].aport)) : 0, tr = /TRASPASO/.test(norm(f.motivo || ''));
  // años COMPLETOS de servicio (sin proporcional): aniversarios cumplidos hasta el día de salida inclusive
  let anios = 0; if (f.fIng && f.fSal) { const [y1, m1, d1] = f.fIng.split('-').map(Number), fin = new Date(isoToT(f.fSal) + DAY), y2 = fin.getUTCFullYear(), m2 = fin.getUTCMonth() + 1, d2 = fin.getUTCDate(); anios = Math.max(0, y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0)); }
  return { mes: k || '', completo: !!comp.length, base, anios, valor: tr ? 0 : r2(base * 0.25 * anios), tr };
}
/* Entregable de salidas para el actuario: formato «Pagos por trabajador» */
function libroPagosSalidas(A, cia, tipo = 'S') {
  const L = (A.porEmp.get(cia) || []).filter(f => actFiltro(f, tipo, A));
  return [{ name: 'Sheet1', widths: [20, 50, 40, 40], rows: [['Identificación', 'Nombre', 'Pago total de Jubilación Patronal', 'Pago total de Bonificación por Desahucio'],
    ['', '', 'Pago real efectuado por jubilación patronal. En el caso de pensionistas, incluir el total de las pensiones canceladas durante el año (pensión mensual * meses pagados).', 'Pago real efectuado por desahucio, se puede validar el monto pagado por este concepto en la liquidación de haberes.'],
    ...L.map(f => [f.ced, f.nom, 0, actDesahucio(f).valor])] }];
}
function hojaDesahucio(A, cia) {
  const L = (A.porEmp.get(cia) || []).filter(f => f.tipo === 'S');
  return { name: 'DESAHUCIO (CÁLCULO)', widths: [13, 36, 12, 12, 30, 10, 16, 14, 14, 40], rows: [['IDENTIFICACION', 'APELLIDOS Y NOMBRES', 'FECHA CONTRATO', 'FECHA SALIDA', 'CAUSA DE SALIDA', 'AÑOS COMPLETOS DE SERVICIO', 'ÚLTIMO MES APORTABLE COMPLETO', 'BASE (APORTABLE)', 'DESAHUCIO (25 % × AÑOS)', 'NOTA'],
    ...L.map(f => { const d = actDesahucio(f); return [f.ced, f.nom, actFecha(f.fIng), actFecha(f.fSal), f.motivo || 'SIN REGISTRAR', d.anios, d.mes ? actMesLbl(d.mes) : '', d.base, d.valor, d.tr ? 'Traspaso entre empresas del grupo: sin liquidación de desahucio' : d.completo ? '' : 'Sin mes completo: se usó el último mes con aporte']; }),
    ['', 'TOTAL', '', '', '', '', '', '', r2(sum(L, f => actDesahucio(f).valor)), '']] };
}
/* tipos de archivo: '' = libro completo (activos y pasivos, con resumen) · 'A' activos · 'S' salidas · 'AL' archivo actuarial (solo plantilla de activos)
   · 'SA' salidas de personas que ingresaron antes del inicio del corte (solo plantilla) */
const actFiltro = (f, t, A) => !t ? true : t === 'AL' || t === 'A' ? f.tipo === 'A' : t === 'SA' ? f.tipo === 'S' && !!f.fIng && f.fIng < A.ini : f.tipo === t;
const actArchivo = (cia, A, tipo = '') => { const full = A.meses.length === 12 && A.meses[0].endsWith('-01'); return `ESTUDIO ACTUARIAL ${actEmpNom(cia)} ${full ? A.meses[0].slice(0, 4) : A.meses[0] + ' A ' + A.meses[A.meses.length - 1]}${tipo === 'AL' ? ' ARCHIVO ACTUARIAL' : tipo === 'S' ? ' PAGOS POR TRABAJADOR (SALIDAS)' : tipo === 'SA' ? ' PAGOS POR TRABAJADOR (SALIDAS INGRESO ANTERIOR A ' + A.meses[0].slice(0, 4) + ')' : tipo === 'A' ? ' ACTIVOS' : tipo === 'S' ? ' SALIDAS' : ' COMPLETO (ACTIVOS Y PASIVOS)'} ${A.estado}.xlsx`; };
const actN = (A, cia, tipo) => (A.porEmp.get(cia) || []).filter(f => actFiltro(f, tipo, A)).length;
const actLibro = (A, c, t) => t === 'S' ? libroPagosSalidas(A, c) : t === '' ? [...libroActuarial(A, c, ACT, ''), hojaDesahucio(A, c)] : t === 'AL' ? libroActuarial(A, c, ACT, 'A').slice(0, 1) : t === 'SA' ? libroPagosSalidas(A, c, 'SA') : libroActuarial(A, c, ACT, t);
function actLog(cia, A, tipo = '') { DB.actuarialLog = DB.actuarialLog || []; DB.actuarialLog.push({ ts: new Date().toISOString(), u: USR?.usuario || '', cia, desde: A.meses[0], hasta: A.meses[A.meses.length - 1], estado: A.estado, tipo: tipo === 'AL' ? 'ARCHIVO ACTUARIAL' : tipo === 'SA' ? 'SALIDAS INGRESO ANTERIOR' : tipo === 'A' ? 'ACTIVOS' : tipo === 'S' ? 'SALIDAS' : 'TODOS', n: actN(A, cia, tipo), proy: A.est.filter(e => e.est === 'PROYECTADA').map(e => e.k) }); if (DB.actuarialLog.length > 200) DB.actuarialLog.splice(0, DB.actuarialLog.length - 200); audit('Estudio actuarial descargado', `${cia} · ${tipo === 'A' ? 'ACTIVOS' : tipo === 'S' ? 'SALIDAS' : 'TODOS'} · ${A.meses[0]} a ${A.meses[A.meses.length - 1]} · ${A.estado} · ${actN(A, cia, tipo)} personas`); save(); }
async function descargarActuarial(cias, A, tipos = ['A', 'S']) { // un archivo por empresa y tipo (activos / salidas)
  const L = cias.flatMap(c => tipos.map(t => [c, t])).filter(([c, t]) => actN(A, c, t) || (t === 'SA' && tipos.includes('AL') && actN(A, c, 'AL')));
  if (!L.length) return toast(tipos.length === 1 && tipos[0] === 'S' ? 'No hay salidas en ese corte' : 'No hay personal con nómina cerrada en ese corte');
  if (L.length === 1 || cias.length === 1) { for (const [c, t] of L) { await XL.write(actArchivo(c, A, t), actLibro(A, c, t)); actLog(c, A, t); await new Promise(r => setTimeout(r, 600)); } return; }
  const zip = new JSZip(), d0 = download; try { for (const [c, t] of L) { let b; download = x => { b = x; }; await XL.write('x.xlsx', actLibro(A, c, t)); zip.file(actArchivo(c, A, t), b); } } finally { download = d0; }
  const per = A.meses.length === 12 && A.meses[0].endsWith('-01') ? A.meses[0].slice(0, 4) : A.meses[0] + ' A ' + A.meses[A.meses.length - 1];
  download(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `ESTUDIO ACTUARIAL ${per} ${A.estado} (por empresa).zip`); L.forEach(([c, t]) => actLog(c, A, t));
}
/* resumen liviano para la tarjeta de Reportes */
function actEstadoCorte() { if (!ACT.desde) Object.assign(ACT, actDefault()); const M = actMeses(ACT.desde, ACT.hasta), c = M.filter(k => (DB.nomHist?.[k]?.rows || []).length || estadoMesNom(k) === 'CERRADA').length; return { M, c, p: M.length - c }; }

function abrirActuarial() { RP.tab = 'act'; renderReportes(); try { applyPerms('reportes'); } catch (e) { } }
function renderActuarial(C) {
  if (!ACT.desde) Object.assign(ACT, actDefault());
  const puedeX = can('reportes', 'exportar') || esPriv();
  const pinta = () => {
    const A = calcActuarial(), emps = EMPRESAS_NOM.filter(c => A.porEmp.has(c)).concat([...A.porEmp.keys()].filter(c => !EMPRESAS_NOM.includes(c))), proyK = A.est.filter(e => e.est === 'PROYECTADA');
    const pill = e => e.est === 'CERRADA' ? '<span class="pill ok">🔒 CERRADA</span>' : e.est === 'PROYECTADA' ? '<span class="pill wa">◐ PROYECTADA</span>' : '<span class="pill nd">SIN NÓMINA</span>';
    const H = (DB.actuarialLog || []).slice(-6).reverse();
    C.innerHTML = `<div class="card"><h3 style="margin-top:0">📐 Estudio actuarial · archivo por empresa</h3>
     <p class="small muted" style="margin-top:0">Plantilla de empleados que solicita el actuario (jubilación patronal y desahucio), con los valores de las nóminas mensuales <b>cerradas</b>. Por empresa: <b>Excel de activos</b> (archivo que se carga para el actuario) y <b>Excel de salidas</b> (guía del personal saliente con fecha y causa de salida).</p>
     <div class="row" style="align-items:flex-end;gap:8px"><label class="f">Desde (mes)<input type="month" id="acD" value="${ACT.desde}"></label><label class="f">Hasta (mes)<input type="month" id="acH" value="${ACT.hasta}"></label>
      <label class="f">Población<select id="acP">${opts([{ v: 'AFIL', l: 'Afiliados IESS' }, { v: 'TODOS', l: 'Todo el personal de nómina' }], ACT.pob)}</select></label>
      <label class="f" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="acY" ${ACT.proy ? 'checked' : ''}> Proyectar meses sin cierre con el promedio</label></div>
     <div class="note small" style="margin:8px 0">${A.meses.length ? `Corte: <b>${actFecha(A.ini)} al ${actFecha(A.corte)}</b> · Estado: <b>${A.estado}</b>${proyK.length ? ` · ${proyK.map(e => actMesLbl(e.k)).join(', ')} con valores supuestos (promedio). Cuando se cierre ${proyK.length > 1 ? 'esos meses' : 'el mes'}, vuelva a descargar: el archivo tomará los valores definitivos reportados.` : ' · todos los meses con nómina cerrada.'}` : 'Seleccione un rango de meses válido.'}${A.sinAdmin ? '<br><b>Su usuario no ve la nómina administrativa: ese personal no se incluye.</b>' : ''}</div>
     <div class="g2" style="gap:12px"><div>${tableHTML([{ h: 'Mes', f: e => actMesLbl(e.k) }, { h: 'Estado', html: pill }, { h: 'Fuente', k: 'fuente' }, { h: 'Personas', k: 'n', n: 1, d: 0 }], A.est, { h: 300 })}</div>
      <div>${tableHTML([{ h: 'Empresa', k: 'cia' }, { h: 'Activos', k: 'a', n: 1, d: 0 }, { h: '', html: r => puedeX && r.a ? `<button class="btn sm pri" data-acx="${esc(r.cia)}" data-act="" title="Excel completo: activos y pasivos (salidas) con resumen, detalle mensual y observaciones">Excel</button> <button class="btn sm" data-acx="${esc(r.cia)}" data-act="AL" title="Descarga 1) el archivo actuarial: solo la plantilla del personal activo, sin hojas de resumen; y 2) el archivo de salidas en formato Pagos por trabajador (jubilación 0, desahucio calculado) de las personas que ingresaron antes del inicio del corte (sale aunque no haya salidas). Excluye a los representantes legales">Archivo actuarial</button>` : '' }, { h: 'Salidas', k: 's', n: 1, d: 0 }, { h: '', html: r => puedeX && r.s ? `<button class="btn sm" data-acx="${esc(r.cia)}" data-act="S" title="Pagos por trabajador (formato del actuario): salidas con jubilación patronal 0 y bonificación por desahucio = 25 % del último mes aportable completo por año de servicio">Excel</button>` : '' }, { h: 'Obs.', k: 'o', n: 1, d: 0 }], emps.map(c => { const L = A.porEmp.get(c); return { cia: c, a: L.filter(f => f.tipo === 'A').length, s: L.filter(f => f.tipo === 'S').length, o: A.obs.filter(x => x.cia === c).length }; }), { h: 300 })}
       <div class="small muted" style="margin-top:8px">RUC: ${EMPRESAS_NOM.map(c => `${esc(c)} ${esc(empRuc(c) || 'sin registrar')}`).join(' · ')} — se editan en <b>Parámetros › Configuración › Empresas del grupo</b>.</div></div></div>
     ${H.length ? `<div class="small muted" style="margin-top:8px">Últimas descargas: ${H.map(h => `${fmtDate(h.ts.slice(0, 10))} ${esc(h.cia)}${h.tipo && h.tipo !== 'TODOS' ? ' ' + esc(h.tipo) : ''} ${esc(h.desde)}→${esc(h.hasta)} <b>${esc(h.estado)}</b> (${esc(h.u)})`).join(' · ')}</div>` : ''}
     <div class="row" style="margin-top:12px;justify-content:flex-end;gap:6px">${puedeX ? `<button class="btn pri" id="acZ" ${emps.length ? '' : 'disabled'}>Descargar todas las empresas (ZIP: activos y salidas)</button>` : '<span class="small muted">Sin permiso de descarga</span>'}</div></div>`; (B => {
      const re = () => { if (ACT.desde > ACT.hasta) [ACT.desde, ACT.hasta] = [ACT.hasta, ACT.desde]; pinta(); };
      $('#acD').onchange = e => { if (e.target.value) { ACT.desde = e.target.value; re(); } }; $('#acH').onchange = e => { if (e.target.value) { ACT.hasta = e.target.value; re(); } };
      $('#acP').onchange = e => { ACT.pob = e.target.value; re(); }; $('#acY').onchange = e => { ACT.proy = e.target.checked; re(); };
      $$('[data-acx]', B).forEach(b => b.onclick = () => descargarActuarial([b.dataset.acx], A, b.dataset.act === 'AL' ? ['AL', 'SA'] : [b.dataset.act]));
      if ($('#acZ')) $('#acZ').onclick = () => descargarActuarial(emps, A, ['AL', 'SA', 'S', '']);
    })(C);
  };
  pinta();
}
