/* =====================================================================
   ASISTENTE IA · nube flotante para consultas rápidas (solo administrador)
   Usa la capacidad "sample" de Claude con herramientas que leen la base
   del sistema en el navegador. No modifica datos.
   ===================================================================== */
const IA = { on: false, sample: undefined, msgs: [], busy: false, ctrl: null };
const iaPuede = () => !!(USR && (USR.propietario || verAdmin()));
const r2n = v => Math.round(N(v) * 100) / 100;
function iaTop(arr, n = 40) { return arr.length > n ? { filas: arr.slice(0, n), nota: `mostrando ${n} de ${arr.length}` } : { filas: arr }; }
function iaRangoLab(a) {
  let { desde, hasta } = a; const anio = +a.anio || opInfo(todayIso()).anio;
  if (a.semana) { const s1 = +a.semana, s2 = +(a.semana_hasta || a.semana), R1 = weekRange(anio, s1), R2 = weekRange(anio, s2); if (R1) desde = R1.ini; if (R2) hasta = R2.fin; }
  else if (a.mes) { desde = ymd(anio, +a.mes, 1); hasta = ymd(anio, +a.mes, diasMes(anio, +a.mes)); }
  return { desde: desde || '0000', hasta: hasta || '9999' };
}
const IA_TOOLS = [
  { name: 'resumen_general', description: 'Panorama del sistema: personal activo por nómina y empresa, rango de fechas de labores, semana operativa actual, últimas cargas de datos.', inputSchema: { type: 'object', properties: {} },
    execute: () => { const act = DB.personal.filter(p => !esPasivo(p)), f = DB.labores.map(l => l.f); const hoy = opInfo(todayIso());
      return { hoy: todayIso(), semanaActual: hoy.semana, anioOperativo: hoy.anio, personalActivo: act.length, porNomina: Object.fromEntries([...groupBy(act, p => p.nomina || '?')].map(([k, v]) => [k, v.length])), porEmpresa: Object.fromEntries([...groupBy(act, p => p.empresa || '?')].map(([k, v]) => [k, v.length])),
        labores: { registros: DB.labores.length, desde: f.reduce((m, x) => x < m ? x : m, '9999'), hasta: IX.maxFecha }, haciendas: IX.haciendas, ultimasCargas: (DB.config.importaciones || []).slice(-3) }; } },
  { name: 'buscar_personal', description: 'Busca colaboradores por nombre, cédula, cargo, hacienda/centro de costo o empresa. Devuelve su ficha (sueldo, contrato, fechas, forma de pago).', inputSchema: { type: 'object', properties: { texto: { type: 'string' }, incluir_salidas: { type: 'boolean' } }, required: ['texto'] },
    execute: a => { const q = norm(a.texto || ''); const L = DB.personal.filter(p => (a.incluir_salidas || !esPasivo(p)) && norm([p.nombre, p.cedula, p.cargo, p.subcargo, p.cc, p.empresa, p.nomina].join(' ')).includes(q));
      return { total: L.length, ...iaTop(L.map(p => ({ cedula: p.cedula, nombre: p.nombre, empresa: p.empresa, nomina: p.nomina, cc: p.cc, cargo: p.cargo, subcargo: p.subcargo, contrato: p.contrato, horas: p.horas, sueldo: p.sueldo, fIngreso: p.fIngreso, fSalida: p.fSalida, d13: p.d13, d14: p.d14, fr: p.fr, tipoPago: p.tipoPago, cuenta: p.cuenta, estado: esPasivo(p) ? 'SALIDA' : 'ACTIVO' })), 25) }; } },
  { name: 'consultar_labores', description: 'Suma las labores reportadas (pagos por producción) con filtros y agrupación. Usar semana (y semana_hasta) o mes o desde/hasta (AAAA-MM-DD). area: CAMPO, COSECHA, EMPAQUE o NOVEDAD. agrupar: hacienda, labor, persona, semana, empresa, area, dia, lote.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, semana: { type: 'number' }, semana_hasta: { type: 'number' }, mes: { type: 'number' }, desde: { type: 'string' }, hasta: { type: 'string' }, hacienda: { type: 'string' }, texto_persona: { type: 'string' }, codigo_o_labor: { type: 'string' }, area: { type: 'string' }, empresa: { type: 'string' }, agrupar: { type: 'string' } } },
    execute: a => { const { desde, hasta } = iaRangoLab(a), qp = norm(a.texto_persona || ''), ql = norm(a.codigo_o_labor || ''), qh = norm(a.hacienda || ''), qa = norm(a.area || ''), qe = norm(a.empresa || '');
      const L = DB.labores.filter(l => l.f >= desde && l.f <= hasta && (!qh || norm(l.hac).includes(qh)) && (!qa || l._a === qa) && (!qe || norm(l.col).includes(qe)) && (!qp || norm(l.nom + ' ' + l.ced).includes(qp)) && (!ql || norm(l.cod + ' ' + l.lab).includes(ql)));
      const g = { hacienda: l => hacBase(l.hac), labor: l => l.cod + ' ' + (IX.tar.get(l.cod)?.labor || l.lab), persona: l => l.nom + ' · ' + l.ced, semana: l => 'Sem ' + opInfo(l.f).semana, empresa: l => l.col || '?', area: l => l._a, dia: l => l.f, lote: l => hacBase(l.hac) + ' L' + (l.lote || '?') }[a.agrupar] || (l => 'TOTAL');
      const filas = [...groupBy(L, g)].map(([k, ls]) => ({ clave: k, registros: ls.length, cantidad: r2n(sum(ls, l => l.cant)), unidad: ls[0].uni, total: r2n(sum(ls, l => l.tot)), personas: uniq(ls.map(l => l.ced || l.nom)).length })).sort((x, y) => y.total - x.total);
      return { periodo: { desde, hasta }, registros: L.length, total: r2n(sum(L, l => l.tot)), personas: uniq(L.map(l => l.ced || l.nom)).length, ...iaTop(filas) }; } },
  { name: 'rol_semanal', description: 'Rol de pago semanal (operativa) de una semana: ingreso, IESS, descuentos y líquido por colaborador, con totales por empresa y hacienda.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, semana: { type: 'number' }, texto: { type: 'string' }, hacienda: { type: 'string' } }, required: ['semana'] },
    execute: a => { const anio = +a.anio || opInfo(todayIso()).anio, q = norm(a.texto || ''), qh = norm(a.hacienda || ''); const R = calcRolSemanal(anio, +a.semana).filter(r => (!q || norm(r.nom + ' ' + r.ced).includes(q)) && (!qh || norm(r.hac).includes(qh)));
      const tot = ls => ({ personas: ls.length, ingreso: r2n(sum(ls, r => r.ingreso)), iess: r2n(sum(ls, r => r.iess)), descuentos: r2n(sum(ls, r => r.desc)), liquido: r2n(sum(ls, r => r.liquido)) });
      return { anio, semana: +a.semana, cerrada: !!DB.cierres?.[wkKey(anio, +a.semana)], total: tot(R), porEmpresa: Object.fromEntries([...groupBy(R, r => r.cia)].map(([k, v]) => [k, tot(v)])), porHacienda: Object.fromEntries([...groupBy(R, r => r.hac)].map(([k, v]) => [k, tot(v)])),
        ...iaTop(R.sort((x, y) => y.liquido - x.liquido).map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, hacienda: r.hac, estatus: r.estatus, diasTrab: r.nd, labores: r2n(r.total), ingreso: r2n(r.ingreso), iess: r2n(r.iess), descuentos: r2n(r.desc), liquido: r2n(r.liquido), pago: r.pago })), 30) }; } },
  { name: 'nomina_mensual', description: 'Nómina mensual consolidada (operativa y administrativa) del mes de pago: ingresos, beneficios, IESS, egresos y líquido.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, mes: { type: 'number' }, nomina: { type: 'string' }, empresa: { type: 'string' }, texto: { type: 'string' } }, required: ['mes'] },
    execute: a => { const anio = +a.anio || opInfo(todayIso()).anio, c = cortesDe(anio).find(x => x.m === +a.mes); if (!c) return { error: 'Sin corte para ese mes' };
      const q = norm(a.texto || ''); const R = calcNominaMensual(anio, c.sIni, c.sFin, { anticipos: true }).filter(r => (!a.nomina || r.nomina === norm(a.nomina)) && (!a.empresa || norm(r.cia).includes(norm(a.empresa))) && (!q || norm(r.nom + ' ' + r.ced).includes(q)));
      const tot = ls => ({ personas: ls.length, totalIngresos: r2n(sum(ls, r => r.totIng)), aportable: r2n(sum(ls, r => r.aport)), iess: r2n(sum(ls, r => r.eg['APORTE PERSONAL IESS'])), totalEgresos: r2n(sum(ls, r => r.totEg)), liquido: r2n(sum(ls, r => r.liquido)) });
      return { anio, mes: MESES[+a.mes - 1], semanas: `${c.sIni}-${c.sFin}`, total: tot(R), porEmpresa: Object.fromEntries([...groupBy(R, r => r.cia)].map(([k, v]) => [k, tot(v)])), ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, nomina: r.nomina, dias: r.dias, totalIngresos: r2n(r.totIng), totalEgresos: r2n(r.totEg), liquido: r2n(r.liquido) })), 25) }; } },
  { name: 'roles_administrativos', description: 'Roles de pago del personal administrativo de un mes calendario (sueldo, días, beneficios, IESS, quincena, préstamos, líquido).', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, mes: { type: 'number' }, texto: { type: 'string' }, empresa: { type: 'string' } }, required: ['mes'] },
    execute: a => { const anio = +a.anio || +todayIso().slice(0, 4), q = norm(a.texto || ''); const R = calcRolesAdmin(anio, +a.mes).filter(r => (!q || norm(r.nom + ' ' + r.ced + ' ' + r.cargo).includes(q)) && (!a.empresa || norm(r.cia).includes(norm(a.empresa))));
      return { anio, mes: MESES[+a.mes - 1], personas: R.length, totalIngresos: r2n(sum(R, r => r.totIng)), totalDescuentos: r2n(sum(R, r => r.totEg)), liquido: r2n(sum(R, r => r.liq)), cerrado: !!respVig('ADMINISTRATIVA', anio, String(+a.mes)),
        ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, cargo: r.cargo, sueldo: r.sueldo, dias: r.dias, ingresos: Object.fromEntries(Object.entries(r.ing).filter(([, v]) => v).map(([k, v]) => [k, r2n(v)])), descuentos: Object.fromEntries(Object.entries(r.eg).filter(([, v]) => v).map(([k, v]) => [k, r2n(v)])), liquido: r.liq })), 25) }; } },
  { name: 'historial_nominas', description: 'Nóminas mensuales consolidadas ya pagadas (archivos de Compensación y Remuneraciones): totales por mes y detalle por persona. mes en formato AAAA-MM; sin mes devuelve la evolución de todos los meses.', inputSchema: { type: 'object', properties: { mes: { type: 'string' }, nomina: { type: 'string' }, empresa: { type: 'string' }, texto: { type: 'string' } } },
    execute: a => { const ks = Object.keys(DB.nomHist || {}).sort(); const f = r => (!a.nomina || r.nomina === norm(a.nomina)) && (!a.empresa || norm(r.emp).includes(norm(a.empresa))) && (!a.texto || norm(r.nombre + ' ' + r.ced + ' ' + r.cargo).includes(norm(a.texto)));
      const tot = R => ({ personas: R.length, ingresos: r2n(sum(R, r => r.totIng)), aportable: r2n(sum(R, r => r.aport)), iess: r2n(sum(R, r => r.iess)), egresos: r2n(sum(R, r => r.totEg)), liquido: r2n(sum(R, r => r.liq)) });
      if (!a.mes) return { meses: ks.map(k => ({ mes: k, ...tot(histRows(k).filter(f)) })) };
      const R = histRows(a.mes).filter(f); if (!DB.nomHist?.[a.mes]) return { error: 'No hay nómina cargada para ' + a.mes, disponibles: ks };
      return { mes: a.mes, total: tot(R), ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nombre, empresa: r.emp, nomina: r.nomina, cargo: r.cargo, sueldo: r.sueldo, dias: r.dias, ingresos: r.totIng, iess: r.iess, egresos: r.totEg, liquido: r.liq, pago: r.tipoPago })), 25) }; } },
  { name: 'prestamos_y_descuentos', description: 'Préstamos empresariales con saldo y movimientos (ingresos/descuentos) registrados, filtrando por persona.', inputSchema: { type: 'object', properties: { texto: { type: 'string' }, solo_con_saldo: { type: 'boolean' } } },
    execute: a => { const q = norm(a.texto || ''); const P = DB.prestamos.filter(p => (!q || norm((p.nombre || '') + ' ' + p.cedula).includes(q))).map(p => ({ cedula: p.cedula, nombre: p.nombre || IX.pByCed.get(p.cedula)?.nombre, razon: p.razon, valor: prestBase(p), saldo: prestSaldo(p) })).filter(p => !a.solo_con_saldo || p.saldo > 0.01);
      const M = DB.movimientos.filter(m => !q || norm(m.nom + ' ' + m.ced).includes(q)).slice(-40).map(m => ({ fecha: m.fecha, nombre: m.nom, tipo: m.tipo, valor: m.valor, obs: m.obs }));
      return { prestamos: iaTop(P, 30), saldoTotal: r2n(sum(P, p => p.saldo)), movimientos: M }; } }
];
function iaSistema() {
  const hoy = opInfo(todayIso());
  return `Eres el asistente de consultas del Sistema de Nómina VIESFRUT (grupo VIESHOLD S.A., Ecuador: VIESFRUT, Frutesca, Ximena Viteri, Rodrigo Viteri). Respondes al administrador de Recursos Humanos en español, breve y directo.
Hoy es ${todayIso()} (semana operativa ${hoy.semana} de ${hoy.anio}; la semana va de lunes a domingo). Moneda: dólares (formato $ 1.234,56).
Usa SIEMPRE las herramientas para obtener cifras; nunca inventes datos. Si algo no está en el sistema, dilo. Si la pregunta es ambigua (semana, mes, persona), asume lo más razonable (la semana o mes actual/anterior cerrado) y dilo en una línea.
Formato: primero la respuesta en una o dos frases con la cifra clave; luego, si ayuda, una lista corta o una tabla markdown pequeña (máx. 12 filas). No expliques cómo usaste las herramientas.
Solo consultas: no puedes modificar datos; si piden cambiar algo, indica en qué pantalla del sistema hacerlo.`;
}
function iaMd(t) {
  let h = esc(t || '');
  h = h.replace(/^\|(.+)\|\s*\n\|[-:| ]+\|\s*\n((?:\|.*\|\s*\n?)*)/gm, (m, head, body) => `<table class="iaT"><tr>${head.split('|').map(c => `<th>${c.trim()}</th>`).join('')}</tr>${body.trim().split('\n').map(r => `<tr>${r.replace(/^\||\|\s*$/g, '').split('|').map(c => `<td>${c.trim()}</td>`).join('')}</tr>`).join('')}</table>`);
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>').replace(/^[-•] (.+)$/gm, '<li>$1</li>').replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);
  return h.replace(/\n(?!<)/g, '<br>');
}
function iaPintar() {
  const b = $('#iaMsgs'); if (!b) return;
  b.innerHTML = IA.msgs.length ? IA.msgs.map(m => `<div class="iaM ${m.role}">${m.role === 'user' ? esc(m.content) : iaMd(m.content)}</div>`).join('') : `<div class="iaHi">Hola ${esc(nomP((USR?.nombre || '').split(' ').slice(-2).join(' ')))}. Pregúntame lo que necesites del sistema:<div class="iaSug">${['¿Cuánto se pagó en la semana pasada por hacienda?', '¿Cuál es el líquido de la nómina administrativa de este mes?', '¿Qué labores costaron más en noviembre?', 'Buscar la ficha de un colaborador'].map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
  $$('#iaMsgs [data-s]').forEach(x => x.onclick = () => { $('#iaIn').value = x.dataset.s; if (!/Buscar la ficha/.test(x.dataset.s)) iaEnviar(); else $('#iaIn').focus(); });
  b.scrollTop = b.scrollHeight;
}
async function iaEnviar() {
  const inp = $('#iaIn'), q = inp.value.trim(); if (!q || IA.busy) return;
  if (IA.sample === undefined) { try { IA.sample = window.claude?.use ? await conTiempo(window.claude.use('sample'), 12000, 'sin respuesta') : null; } catch (e) { IA.sample = null; } }
  if (!IA.sample) { IA.msgs.push({ role: 'user', content: q }, { role: 'assistant', content: 'El asistente solo funciona en el sistema en línea (publicado en Claude). Abra el enlace del sistema para usarlo.' }); inp.value = ''; return iaPintar(); }
  inp.value = ''; IA.msgs.push({ role: 'user', content: q }); const ans = { role: 'assistant', content: 'Consultando…' }; IA.msgs.push(ans); IA.busy = true; $('#iaGo').textContent = '■'; iaPintar();
  let H0 = IA.msgs.slice(0, -1).slice(-10); while (H0.length && H0[0].role !== 'user') H0 = H0.slice(1);
  const hist = H0.map((m, i, a) => ({ role: m.role, content: i === a.length - 1 ? iaSistema() + '\n\nPregunta: ' + m.content : m.content }));
  IA.ctrl = new AbortController();
  try {
    const r = await IA.sample(hist, { tools: IA_TOOLS, modelTier: 'default', cache: false, signal: IA.ctrl.signal, onText: ({ text }) => { ans.content = text || 'Consultando…'; const last = $('#iaMsgs .iaM.assistant:last-child'); if (last) { last.innerHTML = iaMd(ans.content); $('#iaMsgs').scrollTop = 1e9; } } });
    ans.content = r.text || ans.content;
  } catch (e) {
    ans.content = e?.code === 'not_granted' ? 'No se concedió permiso para usar el asistente.' : e?.code === 'rate_limited' ? 'Demasiadas consultas seguidas. Espere un momento e intente otra vez.' : e?.name === 'AbortError' ? (e?.text || ans.content) + ' (detenido)' : 'No se pudo responder: ' + (e?.message || e);
    if (e?.code === 'not_granted') IA.sample = undefined;
  }
  IA.busy = false; IA.ctrl = null; if ($('#iaGo')) $('#iaGo').textContent = '➤'; iaPintar();
}
function iaMontar() {
  let w = $('#iaW');
  if (GH_MODE || !iaPuede()) { if (w) w.remove(); IA.msgs = []; return; }
  if (w) return;
  w = document.createElement('div'); w.id = 'iaW'; w.className = 'noprint';
  w.innerHTML = `<button id="iaBtn" title="Asistente IA · consultas rápidas" aria-label="Asistente IA"><svg viewBox="0 0 64 44" width="34" height="24" aria-hidden="true"><path d="M50 40H16A12 12 0 0 1 14.6 16 17 17 0 0 1 47 13.5 13.5 13.5 0 0 1 50 40Z" fill="currentColor"/><circle cx="25" cy="27" r="2.6" fill="#1b4f8a"/><circle cx="35" cy="27" r="2.6" fill="#1b4f8a"/><circle cx="45" cy="27" r="2.6" fill="#1b4f8a"/></svg></button>
   <div id="iaP" role="dialog" aria-label="Asistente IA"><div class="iaH"><b>Asistente IA</b><span>consultas del sistema · solo administrador</span><button id="iaClr" title="Nueva conversación">↺</button><button id="iaX" title="Cerrar">✕</button></div>
   <div id="iaMsgs"></div><div class="iaF"><textarea id="iaIn" rows="1" placeholder="Escriba su consulta…"></textarea><button id="iaGo" title="Enviar">➤</button></div></div>`;
  document.body.appendChild(w);
  $('#iaBtn').onclick = () => { w.classList.toggle('open'); if (w.classList.contains('open')) { iaPintar(); setTimeout(() => $('#iaIn').focus(), 50); } };
  $('#iaX').onclick = () => w.classList.remove('open');
  $('#iaClr').onclick = () => { if (IA.ctrl) IA.ctrl.abort(); IA.msgs = []; iaPintar(); };
  $('#iaGo').onclick = () => IA.busy ? IA.ctrl?.abort() : iaEnviar();
  $('#iaIn').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); iaEnviar(); } };
}
