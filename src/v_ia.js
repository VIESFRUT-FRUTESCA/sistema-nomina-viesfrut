/* =====================================================================
   ASISTENTE IA · nube flotante para consultas rápidas (solo administrador)
   Usa la capacidad "sample" de Claude con herramientas que leen la base
   del sistema en el navegador. No modifica datos.
   ===================================================================== */
const IA = { on: false, sample: undefined, msgs: [], busy: false, ctrl: null };
const iaPuede = () => !!USR;
const iaAdm = () => !!(USR && (USR.propietario || verAdmin())); // ve datos de la nómina administrativa
const iaSinAdm = r => iaAdm() || (r.nomina !== 'ADMINISTRATIVA' && r.p?.nomina !== 'ADMINISTRATIVA');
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
    execute: a => { const q = norm(a.texto || ''); const L = DB.personal.filter(p => (iaAdm() || p.nomina !== 'ADMINISTRATIVA') && (a.incluir_salidas || !esPasivo(p)) && norm([p.nombre, p.cedula, p.cargo, p.subcargo, p.cc, p.empresa, p.nomina].join(' ')).includes(q));
      return { total: L.length, ...iaTop(L.map(p => ({ cedula: p.cedula, nombre: p.nombre, empresa: p.empresa, nomina: p.nomina, cc: p.cc, cargo: p.cargo, subcargo: p.subcargo, contrato: p.contrato, horas: p.horas, sueldo: p.sueldo, fIngreso: p.fIngreso, fSalida: p.fSalida, d13: decTxt(p, 'd13'), d14: decTxt(p, 'd14'), fr: p.fr, tipoPago: p.tipoPago, cuenta: p.cuenta, estado: esPasivo(p) ? 'SALIDA' : 'ACTIVO' })), 25) }; } },
  { name: 'consultar_labores', description: 'Suma las labores reportadas (pagos por producción) con filtros y agrupación. Usar semana (y semana_hasta) o mes o desde/hasta (AAAA-MM-DD). area: CAMPO, COSECHA, EMPAQUE o NOVEDAD. agrupar: hacienda, labor, persona, semana, empresa, area, dia, lote.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, semana: { type: 'number' }, semana_hasta: { type: 'number' }, mes: { type: 'number' }, desde: { type: 'string' }, hasta: { type: 'string' }, hacienda: { type: 'string' }, texto_persona: { type: 'string' }, codigo_o_labor: { type: 'string' }, area: { type: 'string' }, empresa: { type: 'string' }, agrupar: { type: 'string' } } },
    execute: a => { const { desde, hasta } = iaRangoLab(a), qp = norm(a.texto_persona || ''), ql = norm(a.codigo_o_labor || ''), qh = norm(a.hacienda || ''), qa = norm(a.area || ''), qe = norm(a.empresa || '');
      const L = DB.labores.filter(l => l.f >= desde && l.f <= hasta && (!qh || norm(l.hac).includes(qh)) && (!qa || l._a === qa) && (!qe || norm(l.col).includes(qe)) && (!qp || norm(l.nom + ' ' + l.ced).includes(qp)) && (!ql || norm(l.cod + ' ' + l.lab).includes(ql)));
      const g = { hacienda: l => hacBase(l.hac), labor: l => l.cod + ' ' + (IX.tar.get(l.cod)?.labor || l.lab), persona: l => l.nom + ' · ' + l.ced, semana: l => 'Sem ' + opInfo(l.f).semana, empresa: l => l.col || '?', area: l => l._a, dia: l => l.f, lote: l => hacBase(l.hac) + ' L' + (l.lote || '?') }[a.agrupar] || (l => 'TOTAL');
      const filas = [...groupBy(L, g)].map(([k, ls]) => ({ clave: k, registros: ls.length, cantidad: r2n(sum(ls, l => l.cant)), unidad: ls[0].uni, total: r2n(sum(ls, l => l.tot)), personas: uniq(ls.map(l => l.ced || l.nom)).length })).sort((x, y) => y.total - x.total);
      return { periodo: { desde, hasta }, registros: L.length, total: r2n(sum(L, l => l.tot)), personas: uniq(L.map(l => l.ced || l.nom)).length, ...iaTop(filas) }; } },
  { name: 'rol_semanal', description: 'Rol de pago semanal (operativa) de una semana: ingreso, IESS, descuentos y líquido por colaborador, con totales por empresa y hacienda.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, semana: { type: 'number' }, texto: { type: 'string' }, hacienda: { type: 'string' } }, required: ['semana'] },
    execute: a => { const anio = +a.anio || opInfo(todayIso()).anio, q = norm(a.texto || ''), qh = norm(a.hacienda || ''); const R = calcRolSemanal(anio, +a.semana).filter(iaSinAdm).filter(r => (!q || norm(r.nom + ' ' + r.ced).includes(q)) && (!qh || norm(r.hac).includes(qh)));
      const tot = ls => ({ personas: ls.length, ingreso: r2n(sum(ls, r => r.ingreso)), iess: r2n(sum(ls, r => r.iess)), descuentos: r2n(sum(ls, r => r.desc)), liquido: r2n(sum(ls, r => r.liquido)) });
      return { anio, semana: +a.semana, cerrada: !!DB.cierres?.[wkKey(anio, +a.semana)], total: tot(R), porEmpresa: Object.fromEntries([...groupBy(R, r => r.cia)].map(([k, v]) => [k, tot(v)])), porHacienda: Object.fromEntries([...groupBy(R, r => r.hac)].map(([k, v]) => [k, tot(v)])),
        ...iaTop(R.sort((x, y) => y.liquido - x.liquido).map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, hacienda: r.hac, estatus: r.estatus, diasTrab: r.nd, labores: r2n(r.total), ingreso: r2n(r.ingreso), iess: r2n(r.iess), descuentos: r2n(r.desc), liquido: r2n(r.liquido), pago: r.pago })), 30) }; } },
  { name: 'nomina_mensual', description: 'Nómina mensual consolidada (operativa y administrativa) del mes de pago: ingresos, beneficios, IESS, egresos y líquido.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, mes: { type: 'number' }, nomina: { type: 'string' }, empresa: { type: 'string' }, texto: { type: 'string' } }, required: ['mes'] },
    execute: a => { const anio = +a.anio || opInfo(todayIso()).anio, c = cortesDe(anio).find(x => x.m === +a.mes); if (!c) return { error: 'Sin corte para ese mes' };
      const q = norm(a.texto || ''); const R = calcNominaMensual(anio, c.sIni, c.sFin, { anticipos: true }).filter(iaSinAdm).filter(r => (!a.nomina || r.nomina === norm(a.nomina)) && (!a.empresa || norm(r.cia).includes(norm(a.empresa))) && (!q || norm(r.nom + ' ' + r.ced).includes(q)));
      const tot = ls => ({ personas: ls.length, totalIngresos: r2n(sum(ls, r => r.totIng)), aportable: r2n(sum(ls, r => r.aport)), iess: r2n(sum(ls, r => r.eg['APORTE PERSONAL IESS'])), totalEgresos: r2n(sum(ls, r => r.totEg)), liquido: r2n(sum(ls, r => r.liquido)) });
      return { anio, mes: MESES[+a.mes - 1], semanas: `${c.sIni}-${c.sFin}`, total: tot(R), porEmpresa: Object.fromEntries([...groupBy(R, r => r.cia)].map(([k, v]) => [k, tot(v)])), ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, nomina: r.nomina, dias: r.dias, totalIngresos: r2n(r.totIng), totalEgresos: r2n(r.totEg), liquido: r2n(r.liquido) })), 25) }; } },
  { name: 'roles_administrativos', description: 'Roles de pago del personal administrativo de un mes calendario (sueldo, días, beneficios, IESS, quincena, préstamos, líquido).', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, mes: { type: 'number' }, texto: { type: 'string' }, empresa: { type: 'string' } }, required: ['mes'] },
    execute: a => { if (!iaAdm()) return { error: 'El usuario no tiene acceso a la nómina administrativa.' }; const anio = +a.anio || +todayIso().slice(0, 4), q = norm(a.texto || ''); const R = calcRolesAdmin(anio, +a.mes).filter(r => (!q || norm(r.nom + ' ' + r.ced + ' ' + r.cargo).includes(q)) && (!a.empresa || norm(r.cia).includes(norm(a.empresa))));
      return { anio, mes: MESES[+a.mes - 1], personas: R.length, totalIngresos: r2n(sum(R, r => r.totIng)), totalDescuentos: r2n(sum(R, r => r.totEg)), liquido: r2n(sum(R, r => r.liq)), cerrado: !!respVig('ADMINISTRATIVA', anio, String(+a.mes)),
        ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, cargo: r.cargo, sueldo: r.sueldo, dias: r.dias, ingresos: Object.fromEntries(Object.entries(r.ing).filter(([, v]) => v).map(([k, v]) => [k, r2n(v)])), descuentos: Object.fromEntries(Object.entries(r.eg).filter(([, v]) => v).map(([k, v]) => [k, r2n(v)])), liquido: r.liq })), 25) }; } },
  { name: 'historial_nominas', description: 'Nóminas mensuales consolidadas ya pagadas (archivos de Compensación y Remuneraciones): totales por mes y detalle por persona. mes en formato AAAA-MM; sin mes devuelve la evolución de todos los meses.', inputSchema: { type: 'object', properties: { mes: { type: 'string' }, nomina: { type: 'string' }, empresa: { type: 'string' }, texto: { type: 'string' } } },
    execute: a => { const ks = Object.keys(DB.nomHist || {}).sort(); const f = r => (iaAdm() || r.nomina !== 'ADMINISTRATIVA') && (!a.nomina || r.nomina === norm(a.nomina)) && (!a.empresa || norm(r.emp).includes(norm(a.empresa))) && (!a.texto || norm(r.nombre + ' ' + r.ced + ' ' + r.cargo).includes(norm(a.texto)));
      const tot = R => ({ personas: R.length, ingresos: r2n(sum(R, r => r.totIng)), aportable: r2n(sum(R, r => r.aport)), iess: r2n(sum(R, r => r.iess)), egresos: r2n(sum(R, r => r.totEg)), liquido: r2n(sum(R, r => r.liq)) });
      if (!a.mes) return { meses: ks.map(k => ({ mes: k, ...tot(histRows(k).filter(f)) })) };
      const R = histRows(a.mes).filter(f); if (!DB.nomHist?.[a.mes]) return { error: 'No hay nómina cargada para ' + a.mes, disponibles: ks };
      return { mes: a.mes, total: tot(R), ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nombre, empresa: r.emp, nomina: r.nomina, cargo: r.cargo, sueldo: r.sueldo, dias: r.dias, ingresos: r.totIng, iess: r.iess, egresos: r.totEg, liquido: r.liq, pago: r.tipoPago })), 25) }; } },
  { name: 'prestamos_y_descuentos', description: 'Préstamos empresariales con saldo y movimientos (ingresos/descuentos) registrados, filtrando por persona.', inputSchema: { type: 'object', properties: { texto: { type: 'string' }, solo_con_saldo: { type: 'boolean' } } },
    execute: a => { const q = norm(a.texto || ''); const P = DB.prestamos.filter(p => (iaAdm() || IX.pByCed.get(p.cedula)?.nomina !== 'ADMINISTRATIVA') && (!q || norm((p.nombre || '') + ' ' + p.cedula).includes(q))).map(p => ({ cedula: p.cedula, nombre: p.nombre || IX.pByCed.get(p.cedula)?.nombre, razon: p.razon, valor: prestBase(p), saldo: prestSaldo(p) })).filter(p => !a.solo_con_saldo || p.saldo > 0.01);
      const M = DB.movimientos.filter(m => (iaAdm() || IX.pByCed.get(m.ced)?.nomina !== 'ADMINISTRATIVA') && (!q || norm(m.nom + ' ' + m.ced).includes(q))).slice(-40).map(m => ({ fecha: m.fecha, nombre: m.nom, tipo: m.tipo, valor: m.valor, obs: m.obs }));
      return { prestamos: iaTop(P, 30), saldoTotal: r2n(sum(P, p => p.saldo)), movimientos: M }; } }
];
IA_TOOLS.push(
  { name: 'manual_sistema', description: 'Manual de uso del sistema: pasos para operar cada pantalla (personal, campo, empaque, cosecha, novedades, aprobaciones, rol operativo, rol administrativo, descuentos, nóminas, beneficios, reportes, estudio actuarial, cierres, parámetros, accesos, problemas frecuentes). Usar SIEMPRE para preguntas de cómo hacer algo.', inputSchema: { type: 'object', properties: { tema: { type: 'string', description: 'palabras clave del tema; vacío = índice completo' } } },
    execute: a => ({ secciones: manualBuscar(a.tema || '') }) },
  { name: 'estado_periodos', description: 'Estado operativo de un año: semanas cerradas/abiertas y aprobación, meses con nómina cerrada (entregada o cierre del sistema), quincenas y fines de mes generados. Útil para saber qué falta cerrar.', inputSchema: { type: 'object', properties: { anio: { type: 'number' }, mes: { type: 'number' } } },
    execute: a => { const anio = +a.anio || opInfo(todayIso()).anio, L = cortesDe(anio).filter(c => !a.mes || c.m === +a.mes);
      return { anio, semanaActual: opInfo(todayIso()).semana, meses: L.map(c => { const ws = []; for (let s = c.sIni; s <= c.sFin; s++) { const k = wkKey(anio, s); ws.push({ semana: s, estado: DB.cierres?.[k] ? 'CERRADA' : 'ABIERTA', aprobacion: (DB.aprobNomina || {})['SEM|' + k]?.estado || 'SIN APROBAR' }); }
        const mk = `${anio}-${String(c.m).padStart(2, '0')}`; return { mes: MESES[c.m - 1], semanas: `${c.sIni}-${c.sFin}`, detalleSemanas: ws, nominaMensual: estadoMesNom(mk), operativaCerrada: !!respVig('OPERATIVA', anio, String(c.m)), administrativaCerrada: iaAdm() ? !!respVig('ADMINISTRATIVA', anio, String(c.m)) : 'sin acceso', quincena: !!respVig('QUINCENA', anio, String(c.m)), finDeMes: !!respVig('FIN DE MES', anio, String(c.m)) }; }) }; } },
  { name: 'decimos', description: 'Cálculo de décimo tercero (d13) o décimo cuarto (d14) de un año: periodo, meses cerrados, valor devengado, pagado en rol, anticipos y saldo a pagar por persona.', inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['d13', 'd14'] }, anio: { type: 'number' }, texto: { type: 'string' }, empresa: { type: 'string' } }, required: ['tipo'] },
    execute: a => { const anio = +a.anio || +todayIso().slice(0, 4), D = calcDecimo(a.tipo, anio, { proy: true }), q = norm(a.texto || '');
      const R = D.rows.filter(r => (iaAdm() || r.nomina !== 'ADMINISTRATIVA') && (!q || norm(r.nom + ' ' + r.ced).includes(q)) && (!a.empresa || norm(r.cia).includes(norm(a.empresa))));
      const v = (r, ...k) => { for (const x of k) if (r[x] != null) return r2n(r[x]); return null; };
      return { tipo: a.tipo === 'd13' ? 'DECIMO TERCERO' : 'DECIMO CUARTO', periodo: D.P.lbl, mesesCerrados: D.meses.filter(k => D.est[k] === 'CERRADA'), mesesProyectados: D.abiertos, personas: R.length, totalNeto: r2n(sum(R, r => N(r.neto))), yaPagado: r2n(sum(R, r => N(r.pagado))), pendiente: r2n(sum(R, r => N(r.pend))),
        ...iaTop(R.map(r => ({ cedula: r.ced, nombre: r.nom, empresa: r.cia, nomina: r.nomina, base: v(r, 'base'), dias: v(r, 'dias'), devengado: v(r, 'dev'), pagadoEnRol: v(r, 'pagRol'), anticipos: v(r, 'ant'), neto: v(r, 'neto'), pagado: v(r, 'pagado'), pendiente: v(r, 'pend') })), 25) }; } },
  { name: 'estudio_actuarial', description: 'Datos del estudio actuarial (jubilación patronal y desahucio) por empresa para un corte de meses (AAAA-MM): estado PRELIMINAR/DEFINITIVO, meses cerrados o proyectados, activos y salidas, observaciones y la fila de un colaborador.', inputSchema: { type: 'object', properties: { desde: { type: 'string' }, hasta: { type: 'string' }, empresa: { type: 'string' }, texto: { type: 'string' } } },
    execute: a => { const d = actDefault(), A = calcActuarial({ ...ACT, desde: a.desde || ACT.desde || d.desde, hasta: a.hasta || ACT.hasta || d.hasta }), q = norm(a.texto || '');
      const emp = [...A.porEmp].filter(([c]) => !a.empresa || norm(c).includes(norm(a.empresa)));
      return { corte: `${A.ini} a ${A.corte}`, estado: A.estado, meses: A.est.map(e => ({ mes: e.k, estado: e.est, fuente: e.fuente })), empresas: emp.map(([c, L]) => ({ empresa: c, activos: L.filter(f => f.tipo === 'A').length, salidas: L.filter(f => f.tipo === 'S').length, observaciones: A.obs.filter(o => o.cia === c).length })),
        filas: q ? emp.flatMap(([, L]) => L).filter(f => norm(f.nom + ' ' + f.ced).includes(q)).slice(0, 10).map(f => Object.fromEntries(ACT_CAB.map((h, i) => [h.replace(/\s+/g, ' ').trim(), f.xl[i]]))) : undefined,
        observaciones: iaTop(A.obs.filter(o => emp.some(([c]) => c === o.cia)).map(o => ({ empresa: o.cia, nombre: o.nom, obs: o.t })), 20) }; } }
);
const iaTools = () => sinSueldo() ? IA_TOOLS.filter(t => t.name === 'manual_sistema') : IA_TOOLS; // sin sueldos: solo la guía de uso
function iaSistema() {
  const hoy = opInfo(todayIso());
  return `Eres el asistente del Sistema de Nómina VIESFRUT (grupo VIESHOLD S.A., Ecuador: VIESFRUT, Frutesca, Ximena Viteri, Rodrigo Viteri). Atiendes al personal de Recursos Humanos y Nómina en español, claro y breve.
Usuario: ${USR?.nombre || USR?.usuario || ''} (perfil ${PERF()?.nombre || ''}${iaAdm() ? '' : '; SIN acceso a la nómina administrativa'}).
Hoy es ${todayIso()} (semana operativa ${hoy.semana} de ${hoy.anio}; la semana va de lunes a domingo). Moneda: dólares (formato $ 1.234,56).
Dos funciones:
1) GUIAR la operación: para preguntas de cómo hacer algo usa la herramienta manual_sistema y responde con pasos numerados indicando el menú y la pantalla exactos (p. ej. «Nómina › Reportes de nómina › pestaña Estudio actuarial»). Si el manual no cubre algo, dilo y sugiere consultar al superusuario.
2) ENTREGAR DATOS: usa SIEMPRE las herramientas para obtener cifras; nunca inventes datos. Si algo no está en el sistema, dilo. Si la pregunta es ambigua (semana, mes, persona), asume lo más razonable (la semana o mes actual/anterior cerrado) y dilo en una línea.
Formato: primero la respuesta en una o dos frases con la cifra clave; luego, si ayuda, una lista corta o una tabla markdown pequeña (máx. 12 filas). No expliques cómo usaste las herramientas.
Solo lectura: no puedes modificar datos; si piden cambiar algo, indica los pasos y la pantalla donde hacerlo. No entregues datos de la nómina administrativa a quien no tiene acceso.`;
}
function iaMd(t) {
  let h = esc(t || '');
  h = h.replace(/^\|(.+)\|\s*\n\|[-:| ]+\|\s*\n((?:\|.*\|\s*\n?)*)/gm, (m, head, body) => `<table class="iaT"><tr>${head.split('|').map(c => `<th>${c.trim()}</th>`).join('')}</tr>${body.trim().split('\n').map(r => `<tr>${r.replace(/^\||\|\s*$/g, '').split('|').map(c => `<td>${c.trim()}</td>`).join('')}</tr>`).join('')}</table>`);
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>').replace(/^[-•] (.+)$/gm, '<li>$1</li>').replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);
  return h.replace(/\n(?!<)/g, '<br>');
}
function iaPintar() {
  const b = $('#iaMsgs'); if (!b) return;
  b.innerHTML = IA.msgs.length ? IA.msgs.map(m => `<div class="iaM ${m.role}">${m.role === 'user' ? esc(m.content) : iaMd(m.content)}</div>`).join('') : `<div class="iaHi">Hola ${esc(nomP((USR?.nombre || '').split(' ').slice(-2).join(' ')))}. Te guío en el uso del sistema y te entrego los datos ingresados. Pregúntame:<div class="iaSug">${['¿Cómo cierro la semana y genero los pagos?', '¿Qué semanas y meses faltan cerrar este año?', '¿Cuánto se pagó en la semana pasada por hacienda?', '¿Cómo descargo el estudio actuarial por empresa?', 'Buscar la ficha de un colaborador'].map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
  $$('#iaMsgs [data-s]').forEach(x => x.onclick = () => { $('#iaIn').value = x.dataset.s; if (!/Buscar la ficha/.test(x.dataset.s)) iaEnviar(); else $('#iaIn').focus(); });
  b.scrollTop = b.scrollHeight;
}
/* Conexión a la IA: dentro de Claude usa window.claude; en el enlace del sistema (GitHub + Supabase) usa la función segura «asistente-ia» de la base, que guarda la clave de la IA. */
const IA_FN = '/functions/v1/asistente-ia';
async function iaApi(system, messages, signal) {
  const at = await sbToken();
  const r = await fetch(SB.url + IA_FN, { method: 'POST', signal, headers: { apikey: SB.key, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ system, messages, tools: iaTools().map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema })) }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || j.message || ('Error ' + r.status)), { status: r.status, code: j.code });
  return j;
}
async function iaCiclo(hist, ans, signal) { // ciclo de herramientas: la IA pide datos, el navegador los calcula con la base cargada y se los devuelve
  const msgs = hist.map(m => ({ role: m.role, content: m.content })); let texto = '';
  for (let i = 0; i < 10; i++) {
    const r = await iaApi(iaSistema(), msgs, signal), C = r.content || [];
    const t = C.filter(c => c.type === 'text').map(c => c.text).join('\n').trim(); if (t) { texto = t; ans.content = t; iaPintar(); }
    msgs.push({ role: 'assistant', content: C });
    const uses = C.filter(c => c.type === 'tool_use'); if (r.stop_reason !== 'tool_use' || !uses.length) break;
    ans.content = (texto ? texto + '\n\n' : '') + 'Consultando datos…'; iaPintar();
    msgs.push({ role: 'user', content: uses.map(u => { let out; try { const tl = iaTools().find(x => x.name === u.name); out = tl ? tl.execute(u.input || {}) : { error: 'herramienta desconocida' }; } catch (e) { out = { error: String(e?.message || e) }; }
      return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out).slice(0, 60000) }; }) });
  }
  return texto || 'No obtuve respuesta. Intente reformular la consulta.';
}
async function iaEnviar() {
  const inp = $('#iaIn'), q = inp.value.trim(); if (!q || IA.busy) return;
  if (IA.sample === undefined) { try { IA.sample = window.claude?.use ? await conTiempo(window.claude.use('sample'), 12000, 'sin respuesta') : null; } catch (e) { IA.sample = null; } }
  const viaBase = !IA.sample && typeof SB !== 'undefined' && SB.on;
  if (!IA.sample && !viaBase) { IA.msgs.push({ role: 'user', content: q }, { role: 'assistant', content: 'El asistente necesita la conexión a la base en línea. Abra el sistema desde su enlace normal (sin ?dropbox=1).' }); inp.value = ''; return iaPintar(); }
  inp.value = ''; IA.msgs.push({ role: 'user', content: q }); const ans = { role: 'assistant', content: 'Consultando…' }; IA.msgs.push(ans); IA.busy = true; $('#iaGo').textContent = '■'; iaPintar();
  let H0 = IA.msgs.slice(0, -1).slice(-10); while (H0.length && H0[0].role !== 'user') H0 = H0.slice(1);
  IA.ctrl = new AbortController();
  try {
    if (viaBase) ans.content = await iaCiclo(H0, ans, IA.ctrl.signal);
    else {
      const hist = H0.map((m, i, a) => ({ role: m.role, content: i === a.length - 1 ? iaSistema() + '\n\nPregunta: ' + m.content : m.content }));
      const r = await IA.sample(hist, { tools: iaTools(), modelTier: 'default', cache: false, signal: IA.ctrl.signal, onText: ({ text }) => { ans.content = text || 'Consultando…'; const last = $('#iaMsgs .iaM.assistant:last-child'); if (last) { last.innerHTML = iaMd(ans.content); $('#iaMsgs').scrollTop = 1e9; } } });
      ans.content = r.text || ans.content;
    }
  } catch (e) {
    ans.content = e?.code === 'not_granted' ? 'No se concedió permiso para usar el asistente.' : e?.code === 'rate_limited' || e?.status === 429 ? 'Demasiadas consultas seguidas. Espere un momento e intente otra vez.' : e?.name === 'AbortError' ? (e?.text || ans.content) + ' (detenido)'
      : e?.status === 404 ? 'El asistente todavía no está instalado en la base (función «asistente-ia» de Supabase). Avise al superusuario.' : e?.code === 'sin_clave' ? 'Falta registrar la clave de la IA en la base (secreto ANTHROPIC_API_KEY en Supabase). Avise al superusuario.' : e?.sinSes || e?.status === 401 ? 'Su sesión expiró: vuelva a ingresar al sistema.' : 'No se pudo responder: ' + (e?.message || e);
    if (e?.code === 'not_granted') IA.sample = undefined;
  }
  IA.busy = false; IA.ctrl = null; if ($('#iaGo')) $('#iaGo').textContent = '➤'; iaPintar();
}
function iaMontar() {
  let w = $('#iaW');
  if (!iaPuede()) { if (w) w.remove(); IA.msgs = []; return; }
  if (w) return;
  w = document.createElement('div'); w.id = 'iaW'; w.className = 'noprint';
  w.innerHTML = `<button id="iaBtn" title="Asistente IA · guía y consultas" aria-label="Asistente IA"><svg viewBox="0 0 64 44" width="34" height="24" aria-hidden="true"><path d="M50 40H16A12 12 0 0 1 14.6 16 17 17 0 0 1 47 13.5 13.5 13.5 0 0 1 50 40Z" fill="currentColor"/><circle cx="25" cy="27" r="2.6" fill="#1b4f8a"/><circle cx="35" cy="27" r="2.6" fill="#1b4f8a"/><circle cx="45" cy="27" r="2.6" fill="#1b4f8a"/></svg></button>
   <div id="iaP" role="dialog" aria-label="Asistente IA"><div class="iaH"><b>Asistente IA</b><span>guía de uso y consultas del sistema</span><button id="iaMan" title="Manual de uso">📖</button><button id="iaClr" title="Nueva conversación">↺</button><button id="iaX" title="Cerrar">✕</button></div>
   <div id="iaMsgs"></div><div class="iaF"><textarea id="iaIn" rows="1" placeholder="Escriba su consulta…"></textarea><button id="iaGo" title="Enviar">➤</button></div></div>`;
  document.body.appendChild(w);
  $('#iaBtn').onclick = () => { w.classList.toggle('open'); if (w.classList.contains('open')) { iaPintar(); setTimeout(() => $('#iaIn').focus(), 50); } };
  $('#iaX').onclick = () => w.classList.remove('open');
  $('#iaMan').onclick = () => verManual();
  $('#iaClr').onclick = () => { if (IA.ctrl) IA.ctrl.abort(); IA.msgs = []; iaPintar(); };
  $('#iaGo').onclick = () => IA.busy ? IA.ctrl?.abort() : iaEnviar();
  $('#iaIn').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); iaEnviar(); } };
}
