/* =====================================================================
   PERSONAL (ficha en 3 pestañas) · CARGAS FAMILIARES · UTILIDADES
   ===================================================================== */
const EST_CIVIL = [{v: 'S', l: 'S - Soltero(a)'}, {v: 'C', l: 'C - Casado(a)'}, {v: 'UL', l: 'UL - Unión libre'}, {v: 'UDH', l: 'UDH - Unión de hecho'}, {v: 'D', l: 'D - Divorciado(a)'}, {v: 'V', l: 'V - Viudo(a)'}];
const PGROUPS = {
  lista: { t: 'Lista de personal', f: [['cedula', 'Cédula', 's'], ['nombre', 'Apellidos y nombres', 's'], ['genero', 'Género', 'sel', ['M', 'F']], ['fNac', 'Fecha de nacimiento', 'd'], ['lugarNac', 'Lugar de nacimiento', 'dl'], ['estadoCivil', 'Estado civil', 'sel', EST_CIVIL], ['nivelEstudios', 'Nivel de estudios', 'dl', ['1-PRIMARIA', '2-SECUNDARIA', '3-SUPERIOR', '4-POSGRADO', 'NINGUNO']], ['tipoVivienda', 'Tipo de vivienda', 'dl', ['F-VIVE CON FAMILIARES', 'VIVE SOLO', 'VIVE CON PARIENTES', 'PROPIA', 'ARRENDADA', 'PRESTADA']], ['provincia', 'Provincia (domicilio)', 'dl'], ['canton', 'Cantón (domicilio)', 'dl'], ['parroquia', 'Parroquia (domicilio)', 'dl'], ['direccion', 'Dirección domicilio', 's'], ['referencia', 'Referencia', 's'], ['celular', 'Celular', 's'], ['correo', 'Correo electrónico', 's'], ['tipoDiscap', 'Tipo de discapacidad', 'dl', ['FISICA', 'AUDITIVA', 'VISUAL', 'INTELECTUAL', 'PSICOSOCIAL', 'LENGUAJE']], ['pctDiscap', '% de discapacidad', 'n'], ['contactoEmerg', 'Contacto de emergencia', 's'], ['celEmerg', 'Celular de emergencia', 's'], ['tipoSangre', 'Tipo de sangre', 'sel', ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']], ['licencia', 'Licencia de conducir', 'sel', ['NO', 'TIPO A', 'TIPO B', 'TIPO C', 'TIPO D', 'TIPO E', 'TIPO G']], ['telefono2', 'Teléfono 2', 's']] },
  contrato: { t: 'Datos de contrato', f: [['contrato', 'Tipo de contrato', 'dl', ['CONTRATO EVENTUAL', 'CONTRATO INDEFINIDO', 'CONTRATO FACTURACIÓN', 'CONTRATO T PARCIAL', 'CONTRATO POR OBRA', 'CONTRATO DE TEMPORADA']], ['relacionTrabajo', 'Relación de trabajo (IESS)', 'dl'], ['actSectorial', 'Actividad sectorial', 'dl'], ['codSectorial', 'Código sectorial', 'dl'], ['horas', 'Horas (1 = jornada completa)', 'n'], ['sueldo', 'Sueldo', 'n'], ['fIngresoReal', 'F. ingreso real', 'd'], ['fIngreso', 'F. ingreso (IESS)', 'd'], ['fSalida', 'F. salida', 'd'], ['motivoSalida', 'Motivo de salida', 'dl', ['RENUNCIA VOLUNTARIA', 'TERMINACIÓN DE CONTRATO', 'DESPIDO INTEMPESTIVO', 'VISTO BUENO', 'ABANDONO', 'FALLECIMIENTO', 'JUBILACIÓN']], ['d13', '13ro mensualizado en rol', 'sel', ['SI', 'NO']], ['d14', '14to mensualizado en rol', 'sel', ['SI', 'NO']], ['fr', 'Fondo de reserva en rol', 'sel', ['SI', 'NO']], ['tipoPago', 'Tipo de pago / banco', 'sel', []], ['cuenta', '# Cuenta', 's'], ['regimen', 'Régimen', 'sel', ['COSTA', 'SIERRA']], ['nroContrato', 'N° de contrato', 's'], ['fContrato', 'Fecha del contrato', 'd'], ['tipoRemun', 'Tipo de remuneración', 'sel', ['FIJA', 'VARIABLE']], ['fSalidaIess', 'F. salida IESS', 'd'], ['tipoCuenta', 'Tipo de cuenta', 'sel', ['AHORROS', 'CORRIENTE']], ['estado', 'Estado', 'sel', [{v: 'A', l: 'Activo'}, {v: 'I', l: 'Inactivo'}]]] },
  empresa: { t: 'Datos de empresa', f: [['empresa', 'Empresa', 'dl'], ['nomina', 'Nómina', 'sel', ['OPERATIVA', 'ADMINISTRATIVA']], ['cc', 'Centro de costo', 'dl'], ['cargo', 'Cargo', 'dl'], ['subcargo', 'Sub cargo', 'dl'], ['cargoFinca', 'Cargo finca', 'dl'], ['depto', 'Departamento', 'dl']] }
};
/* orden de columnas del archivo LISTADO DE PERSONAL (41 columnas) */
const LISTADO_COLS = [['empresa', 'EMPRESA'], ['nomina', 'NOMINA'], ['cc', 'CENTRO DE COSTO'], ['cargo', 'CARGO'], ['subcargo', 'SUB CARGO'], ['cargoFinca', 'CARGO FINCA'], ['depto', 'DEPARTAMENTO'], ['contrato', 'TIPO CONTRATO'], ['horas', 'HORAS'], ['cedula', 'CEDULA'], ['nombre', 'NOMBRES'], ['sueldo', 'SUELDO'], ['genero', 'GENERO'], ['fIngresoReal', 'F INGRESO REAL'], ['fIngreso', 'F. INGRESO'], ['fSalida', 'F. SALIDA'], ['d13', '13 ER EN ROL'], ['d14', '14 TO EN ROL'], ['fr', 'FR EN ROL'], ['tipoPago', 'TIPO PAGO'], ['cuenta', '# CUENTA'], ['', ''], ['fNac', 'Fecha de nacimiento'], ['lugarNac', 'Lugar de nacimiento'], ['actSectorial', 'ACTIVIDAD SECTORIAL'], ['codSectorial', 'CODIGO SECTORIAL'], ['relacionTrabajo', 'RELACION DE TRABAJO'], ['estadoCivil', 'Estado Civil'], ['nivelEstudios', 'Nivel de estudios'], ['tipoVivienda', 'Tipo de vivienda (Datos de vivienda)'], ['provincia', 'Provincia (Datos domicilio)'], ['canton', 'Cantón (Datos domicilio)'], ['parroquia', 'Parroquia (Datos domicilio)'], ['direccion', 'Dirección Domicilio'], ['referencia', 'Referencia'], ['celular', 'Celular'], ['tipoDiscap', 'Tipo de discapacidad'], ['pctDiscap', '% de de discapacidad'], ['celEmerg', 'Cel. Emerg.'], ['contactoEmerg', 'Contacto emergencia'], ['correo', 'Correo electrónico'], ['motivoSalida', 'MOTIVO SALIDA'], ['estado', 'ESTADO'], ['nacionalidad', 'NACIONALIDAD'], ['apellidos', 'APELLIDOS'], ['nombres', 'NOMBRES COMPLETOS'], ['vacTomados', 'VACACIONES TOMADAS (DIAS)'], ['vacSaldoIni', 'SALDO INICIAL VACACIONES']];
const FICHA_KEYS_X = [...PGROUPS.lista.f, ...PGROUPS.contrato.f, ...PGROUPS.empresa.f].map(f => f[0]).filter(k => !['tipoDiscap', 'pctDiscap', 'fSalida', 'motivoSalida', 'cargoFinca', 'depto', 'referencia', 'fIngresoReal', 'tipoSangre', 'licencia', 'telefono2', 'regimen', 'nroContrato', 'fContrato', 'tipoRemun', 'fSalidaIess', 'banco', 'tipoCuenta'].includes(k));
const FICHA_KEYS = FICHA_KEYS_X.filter(k => !['actSectorial', 'codSectorial', 'relacionTrabajo', 'd13', 'd14', 'fr', 'fIngreso', 'horas', 'sueldo'].includes(k));
const fichaPct = p => p.nomina === 'CONTRATISTA' ? 1 : FICHA_KEYS.filter(k => p[k] !== undefined && p[k] !== null && String(p[k]).trim() !== '').length / FICHA_KEYS.length;
const edadA = (fNac, corte) => { if (!fNac) return null; const a = new Date(isoToT(fNac)), b = new Date(isoToT(corte || todayIso())); let e = b.getUTCFullYear() - a.getUTCFullYear(); if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) e--; return e; };
const cargasDe = ced => (DB.cargas || []).filter(c => c.ced === ced);
function esCargaUtil(c, corte) {
  if (norm(c.esCarga) === 'NO') return false;
  const t = norm(c.tipo);
  if (t.startsWith('CONYUGE') || t.startsWith('CONVIVIENTE') || t.includes('UNION')) return true;
  if (t.startsWith('HIJ')) { const e = edadA(c.fNac, corte); return c.discapacidad === 'SI' || e == null || e < 18; }
  return false;
}

const PF = { tab: 'A', vista: 'lista', q: '', cf: {} };
const esPasivo = p => p.estado === 'I' || !!p.fSalida;
const iniciales = n => String(n || '').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('');
function antig(desde, hasta) { if (!desde) return ''; const d = (isoToT(hasta || todayIso()) - isoToT(desde)) / DAY; if (d < 0) return ''; const a = Math.floor(d / 365.25), m = Math.floor((d % 365.25) / 30.44); return a ? `${a} a ${m} m` : `${m} m`; }
const esContrCC = cc => /^CONTRATISTA/.test(norm(cc));
const conContrato = c => /INDEFINIDO|PARCIAL/.test(norm(c));
function partirNombre(p) { if (p.apellidos || p.nombres) return [p.apellidos || '', p.nombres || '']; const w = norm(p.nombre).split(' '); return [w.slice(0, 2).join(' '), w.slice(2).join(' ')]; }

/* ---------- beneficios sociales (Código del Trabajo, Ecuador) ---------- */
function dias360(a, b) { const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number); return Math.max(0, (y2 - y1) * 360 + (m2 - m1) * 30 + (Math.min(30, d2) - Math.min(30, d1)) + 1); }
function beneficiosDe(p, hoy = todayIso()) {
  const ini = p.fIess || p.fIngreso; if (!ini || !conContrato(p.contrato)) return null; // fecha de afiliación al IESS
  const fin = p.fSalida && p.fSalida < hoy ? p.fSalida : hoy, d = dias360(ini, fin), anios = Math.floor(d / 360);
  let adic = 0; for (let n = 6; n <= anios; n++) adic += Math.min(n - 5, 15);
  const vacGen = d / 360 * 15 + adic, vacTom = N(p.vacTomados), vacIni = N(p.vacSaldoIni), vacSaldo = vacGen + vacIni - vacTom;
  const base = N(p.sueldo) * (N(p.horas) || 1), diario = base / 30;
  const y = +fin.slice(0, 4), m = +fin.slice(5, 7);
  const i13 = m === 12 ? `${y}-12-01` : `${y - 1}-12-01`, d13ini = ini > i13 ? ini : i13, d13 = dias360(d13ini, fin);
  const i14 = m >= 3 ? `${y}-03-01` : `${y - 1}-03-01`, d14ini = ini > i14 ? ini : i14, d14 = dias360(d14ini, fin);
  const frDesde = addDays(ini, 365);
  return { ini, anios, dias: d, diasAdic: Math.min(anios >= 6 ? anios - 5 : 0, 15), vacGen, vacTom, vacIni, vacSaldo, vacValor: vacSaldo * diario,
    d13Acum: p.d13 === 'SI' ? 0 : base / 360 * d13, d13Desde: d13ini, d14Acum: p.d14 === 'SI' ? 0 : DB.config.sbu * (N(p.horas) || 1) / 360 * d14, d14Desde: d14ini,
    frDesde, frDerecho: fin >= frDesde || !!p.frIess?.der, frMes: fin >= frDesde || p.frIess?.der ? base * 0.0833 : 0 };
}
function beneficiosHTML(p) {
  const b = beneficiosDe(p); if (!b) return '<p class="small muted">Registre tipo de contrato indefinido o tiempo parcial, sueldo y fecha de ingreso para calcular los beneficios.</p>';
  const k = (l, v, d, cl = '') => `<div class="kpi ${cl}" style="padding:9px 11px"><div class="l">${l}</div><div class="v" style="font-size:18px">${v}</div><div class="d">${d}</div></div>`;
  return `<div class="kpis" style="margin:6px 0 0">${k('Vacaciones · saldo', fmt(b.vacSaldo, 1) + ' días', `generados ${fmt(b.vacGen, 1)} (${b.diasAdic ? 15 + b.diasAdic + ' días/año con adicionales' : '15 días/año'}) − tomados ${fmt(b.vacTom, 1)}${b.vacIni ? ' + saldo inicial ' + fmt(b.vacIni, 1) : ''} · valor aprox. ${money(b.vacValor)}`, b.vacSaldo > 30 ? 'wa' : 'ok')}
   ${k('13ro sueldo', p.d13 === 'SI' ? 'Mensualizado' : money(b.d13Acum), p.d13 === 'SI' ? 'se paga cada mes en el rol' : `acumulado desde ${fmtDate(b.d13Desde)} (se paga hasta el 20 de diciembre)`)}
   ${k('14to sueldo', p.d14 === 'SI' ? 'Mensualizado' : money(b.d14Acum), p.d14 === 'SI' ? 'se paga cada mes en el rol' : `acumulado desde ${fmtDate(b.d14Desde)} (Costa: se paga hasta el 15 de marzo)`)}
   ${k('Fondo de reserva', b.frDerecho ? money(b.frMes) + '/mes' : 'Sin derecho aún', b.frDerecho ? (p.fr === 'SI' ? 'pagado mensualmente en el rol (8,33%)' : 'acumulado en el IESS (8,33%)') : `derecho desde ${fmtDate(b.frDesde)} (después del primer año)`, b.frDerecho ? 'ok' : '')}
   ${k('Antigüedad', b.anios + ' año(s)', `desde ${fmtDate(b.ini)} · ${fmt0(b.dias)} días`)}</div>
   <p class="small muted" style="margin:6px 0 0">Valores estimados sobre el sueldo registrado; el valor final se liquida con todas las remuneraciones del periodo.</p>`;
}
/* ---------- columnas de la tabla por vista ---------- */
const esContrP = p => p?.nomina === 'CONTRATISTA' || esContratista(p?.empresa) || esContrCC(p?.cc);
/* Salidas dentro de una nómina todavía abierta (regla del usuario, 29/12/2026): el listado de personal las lleva junto a los activos hasta que se cierre esa nómina.
   Operativa: el corte de semanas del mes; administrativa: el mes calendario. */
function mesNomSalida(p) {
  const f = p.fSalida; if (!f) return null; const cal = [+f.slice(0, 4), +f.slice(5, 7)];
  if (p.nomina === 'ADMINISTRATIVA') return f >= PROP_DESDE ? cal : null; if (f < heOperDesde()) return null;
  const o = opInfo(f), c = cortesDe(o.anio).find(x => o.semana >= x.sIni && o.semana <= x.sFin); return c ? [o.anio, c.m] : cal;
}
function salidasAbiertas(L = DB.personal) { return L.filter(p => { if (!esPasivo(p)) return false; const x = mesNomSalida(p); if (!x) return false; const area = p.nomina === 'ADMINISTRATIVA' ? 'ADMINISTRATIVA' : 'OPERATIVA'; return !respVig(area, x[0], String(x[1])) && !histDelMes(x[0], x[1], area).length; }); }
/* Meses operativos abiertos que ya empezaron (desde el corte de diciembre 2026) */
function cortesAbiertos() { const hoy = todayIso(), O = []; for (let a = 2026; a <= +hoy.slice(0, 4) + 1; a++) for (const c of cortesDe(a)) { const w = weekRange(a, c.sIni); if (w && w.ini >= heOperDesde() && w.ini <= hoy && !respVig('OPERATIVA', a, String(c.m)) && !histDelMes(a, c.m, 'OPERATIVA').length) O.push({ a, ...c }); } return O; }
/* «Exportar personal nómina» (pedido del usuario, 29/12/2026): todo el personal que entra en la nómina abierta, activos y pasivos, sin filtros de pantalla */
function personalNomina() {
  const P = DB.personal.filter(p => verPersona(p) && !esContrP(p)), M = new Map(P.filter(p => !esPasivo(p)).map(p => [p.cedula, 'ACTIVO'])); salidasAbiertas(P).forEach(p => M.set(p.cedula, 'SALIDA EN LA NOMINA ABIERTA'));
  const C = cortesAbiertos(); for (const c of C) for (const r of calcNominaMensualSis(c.a, c.sIni, c.sFin)) if (r.nomina === 'OPERATIVA' && Math.abs(N(r.totIng)) > 0.004 && r.ced && !M.has(r.ced)) M.set(r.ced, 'PASIVO CON PAGO EN EL CORTE');
  return { L: P.filter(p => M.has(p.cedula)).sort((a, b) => a.nombre.localeCompare(b.nombre)), M, mes: C.length ? `${MESES[C[0].m - 1].toUpperCase()} ${C[0].a}` : '' };
}
function exportPersonalNomina() {
  const { L, M, mes } = personalNomina(), pas = L.filter(esPasivo).length; if (!L.length) return toast('No hay personal para exportar');
  exportListado(L, `PERSONAL NOMINA${mes ? ' ' + mes : ''}.xlsx`, [['CONDICION EN LA NOMINA', p => M.get(p.cedula)]]); audit('Personal de nómina exportado', `${mes} · ${L.length - pas} activos · ${pas} pasivos`); toast(`Personal de nómina ${mes}: ${fmt0(L.length - pas)} activos y ${fmt0(pas)} pasivos`, 6000);
}
const VISTAS_P = [['lista', 'Lista de personal'], ['empleado', 'Datos del empleado'], ['empresa', 'Datos de empresa e IESS']];
/* Tipo de pago / banco (pedido del usuario, 29/12/2026): solo COOPERCO, BCO MACHALA, BCO PICHINCHA y CHEQUE; el banco ya no se registra aparte.
   Se guarda como antes («MACHALA AHO», «PICHINCHA CTE»), porque de ahí leen los roles y las cargas bancarias. */
const TIPOS_PAGO = [{ v: 'COOPERCO', l: 'COOPERCO' }, { v: 'MACHALA', l: 'BCO MACHALA' }, { v: 'PICHINCHA', l: 'BCO PICHINCHA' }, { v: 'CHEQUE', l: 'CHEQUE' }];
const tpBase = v => TIPOS_PAGO.find(x => norm(v).includes(x.v))?.v || norm(v);
const tpGuarda = (v, cta) => { const b = tpBase(v); return b === 'MACHALA' || b === 'PICHINCHA' ? `${b} ${/CTE|CORRIENTE/.test(norm(cta || v)) ? 'CTE' : 'AHO'}` : b; };
const bancoDe = p => /CHEQUE|EFECTIVO/.test(norm(p.tipoPago)) ? '' : tpBase(p.tipoPago);
const tipoCtaDe = p => p.tipoCuenta || (/CTE|CORRIENTE/.test(norm(p.tipoPago)) ? 'CORRIENTE' : /AHO/.test(norm(p.tipoPago)) || (p.cuenta && p.cuenta !== '0') ? 'AHORROS' : '');
const formaPagoDe = p => /CHEQUE/.test(norm(p.tipoPago)) ? 'CHEQUE' : /EFECTIVO/.test(norm(p.tipoPago)) ? 'EFECTIVO' : p.tipoPago ? 'TRANSFERENCIA' : '';
function faltaIess(p) {
  if (esContrP(p) || !esAfiliado(p)) return [];
  const f = [];
  if (!p.fIngreso) f.push('F. ingreso IESS'); if (!(N(p.sueldo) > 0)) f.push('sueldo'); if (!p.relacionTrabajo) f.push('relación de trabajo'); if (!p.codSectorial) f.push('código sectorial');
  if (formaPagoDe(p) === 'TRANSFERENCIA' && (!p.cuenta || p.cuenta === '0') && !/COOPERCO/.test(norm(p.tipoPago))) f.push('cuenta');
  return f;
}
function columnasPersonal(ncar) {
  const fic = p => Math.round(fichaPct(p) * 100) + '%', est = p => esContrP(p) ? 'CONTRATISTA' : esAfiliado(p) ? 'AFILIADO' : 'EVENTUAL';
  const b = [{h: 'Cédula / código', g: p => p.cedula}, {h: 'Apellidos y nombres', g: p => p.nombre}];
  const hijos = p => (DB.cargas || []).filter(c => c.ced === p.cedula && /HIJ/.test(norm(c.tipo))).length;
  const V = {
    lista: [{h: 'Empresa / contratista', g: p => esContrP(p) ? 'CONTRATISTA' : p.empresa}, ...b, {h: 'Cargo', g: p => p.cargo}, {h: 'Centro de costo', g: p => p.cc}, {h: 'Contratista (pagos)', g: p => esContrP(p) ? String(p.empresa || '').replace(/^CONTRATISTA\s*/, '') : ''}, {h: 'Condición', g: est}],
    empleado: [...b, {h: 'Nacionalidad', g: p => p.nacionalidad || 'ECUATORIANA'}, {h: 'Sexo', g: p => p.genero}, {h: 'Estado civil', g: p => p.estadoCivil}, {h: 'F. nacimiento', g: p => fmtDate(p.fNac)}, {h: 'Edad', g: p => edadA(p.fNac) ?? '', n: 1}, {h: 'Tipo sangre', g: p => p.tipoSangre}, {h: 'Cargas', g: p => ncar.get(p.cedula) || 0, n: 1}, {h: 'Hijos', g: hijos, n: 1}, {h: 'Celular', g: p => p.celular}, {h: 'Teléfono 2', g: p => p.telefono2}, {h: 'Correo', g: p => p.correo}, {h: 'Dirección', g: p => p.direccion}, {h: 'Cantón', g: p => p.canton}, {h: 'Notificar a', g: p => p.contactoEmerg}, {h: 'Teléfono notificar', g: p => p.celEmerg}, {h: 'Discapacidad', g: p => p.tipoDiscap ? p.tipoDiscap + ' ' + (p.pctDiscap || '') + '%' : ''}, {h: 'Ficha', g: fic}],
    empresa: [...b, {h: 'Empresa', g: p => p.empresa}, {h: 'Nómina', g: p => p.nomina}, {h: 'Departamento', g: p => p.depto}, {h: 'Centro de costo', g: p => p.cc}, {h: 'Cargo', g: p => p.cargo}, {h: 'Tipo empleado', g: p => p.contrato}, {h: 'Condición', g: est}, {h: 'Salario', g: p => fmt(N(p.sueldo)), n: 1}, {h: 'Jornada', g: p => p.horas, n: 1}, {h: 'Ing. empresa', g: p => fmtDate(p.fIngresoReal || p.fIngreso)}, {h: 'Antigüedad', g: p => antig(p.fIngresoReal || p.fIngreso, p.fSalida)}, {h: 'Ing. IESS', g: p => esAfiliado(p) ? fmtDate(p.fIngreso) : ''}, {h: 'N° contrato', g: p => p.nroContrato}, {h: 'Relación trabajo', g: p => p.relacionTrabajo}, {h: 'Cód. sectorial', g: p => p.codSectorial}, {h: 'Forma de pago', g: formaPagoDe}, {h: 'Banco', g: bancoDe}, {h: 'Tipo cuenta', g: tipoCtaDe}, {h: 'Cuenta', g: p => p.cuenta && p.cuenta !== '0' ? p.cuenta : ''}, {h: '13ro', g: p => decTxt(p, 'd13')}, {h: '14to', g: p => decTxt(p, 'd14')}, {h: 'F. reserva', g: p => p.fr}, {h: 'Datos IESS', g: p => { const f = faltaIess(p); return esAfiliado(p) ? (f.length ? 'FALTA: ' + f.join(', ') : 'COMPLETO') : 'NO APLICA'; }}]
  };
  return sinVal(V[PF.vista] || V.lista).filter(c => !sinSueldo() || !/^(Forma de pago|Datos IESS)$/.test(c.h));
}
function renderPersonal() {
  if (!VISTAS_P.some(v => v[0] === PF.vista)) PF.vista = 'lista';
  const P = DB.personal.filter(verPersona), act = P.filter(p => !esPasivo(p)), pas = P.filter(esPasivo), soloEmp = PF.vista !== 'lista', base = (PF.tab === 'A' ? act : pas).filter(p => !soloEmp || !esContrP(p)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const ncar = new Map(); (DB.cargas || []).forEach(c => ncar.set(c.ced, (ncar.get(c.ced) || 0) + 1));
  const cols = columnasPersonal(ncar), vals = base.map(p => cols.map(c => String(c.g(p) ?? '')));
  const filtro = (c, i) => { const dist = uniq(vals.map(v => v[i])).filter(Boolean).sort(); const v = PF.cf[PF.vista + '|' + c.h] || '';
    return dist.length && dist.length <= 25 && !c.n ? `<select class="cf" data-i="${i}" data-k="${esc(c.h)}"><option value="">Todos</option>${dist.map(d => opt(d, d, d === v)).join('')}<option value="(vacío)" ${v === '(vacío)' ? 'selected' : ''}>(vacío)</option></select>` : `<input type="search" class="cf" data-i="${i}" data-k="${esc(c.h)}" value="${esc(v)}" placeholder="filtrar…">`; };
  const anio = todayIso().slice(0, 4);
  $('#v-personal').innerHTML = `<h1 class="vt">Personal</h1><p class="vs">Use los filtros bajo cada encabezado; haga clic en una fila para abrir la ficha.${verAdmin() || PERF()?.verPersAdm ? '' : ' <b>Su perfil solo visualiza personal de nómina OPERATIVA.</b>'}</p>
  <div class="tabs2 big"><button data-pt="A" class="${PF.tab === 'A' ? 'on' : ''}">🟢 Personal activo <span class="cnt">${fmt0(act.length)}</span></button><button data-pt="I" class="${PF.tab === 'I' ? 'on' : ''}">⚪ Personal pasivo <span class="cnt">${fmt0(pas.length)}</span></button></div>
  <div class="kpis">${PF.tab === 'A' ? `<div class="kpi ok"><div class="l">Activos</div><div class="v">${fmt0(act.length)}</div><div class="d">${fmt0(act.filter(p => p.nomina === 'OPERATIVA').length)} operativa · ${fmt0(act.filter(p => p.nomina === 'ADMINISTRATIVA').length)} administrativa · ${fmt0(act.filter(esContrP).length)} contratistas</div></div><div class="kpi"><div class="l">Afiliados / eventuales</div><div class="v">${fmt0(act.filter(p => !esContrP(p) && esAfiliado(p)).length)} / ${fmt0(act.filter(p => !esContrP(p) && !esAfiliado(p)).length)}</div></div><div class="kpi ${act.filter(p => faltaIess(p).length).length ? 'wa' : 'ok'}"><div class="l">Afiliados sin datos IESS completos</div><div class="v">${fmt0(act.filter(p => faltaIess(p).length).length)}</div><div class="d">ver «Datos de empresa e IESS»</div></div>${can('personal', 'editar') ? (n => `<div class="kpi ${n ? 'cr' : 'ok'}"><div class="l">Nómina distinta a la matriz</div><div class="v">${fmt0(n)}</div><div class="d">${n ? 'use «Revisar nómina según matriz»' : 'todas cumplen'}</div></div>`)(revisarNomina().cambios.filter(x => x.n !== norm(x.p.nomina)).length) : ''}<div class="kpi"><div class="l">Hombres / mujeres</div><div class="v">${fmt0(act.filter(p => p.genero === 'M').length)} / ${fmt0(act.filter(p => p.genero === 'F').length)}</div></div><div class="kpi ${act.filter(p => !esContrP(p) && fichaPct(p) < .6).length ? 'wa' : 'ok'}"><div class="l">Fichas incompletas (&lt; 60%)</div><div class="v">${fmt0(act.filter(p => !esContrP(p) && fichaPct(p) < .6).length)}</div></div>`
    : `<div class="kpi cr"><div class="l">Pasivos</div><div class="v">${fmt0(pas.length)}</div></div><div class="kpi"><div class="l">Salidas en ${anio}</div><div class="v">${fmt0(pas.filter(p => (p.fSalida || '').startsWith(anio)).length)}</div></div><div class="kpi"><div class="l">Últimos 30 días</div><div class="v">${fmt0(pas.filter(p => p.fSalida && p.fSalida >= addDays(todayIso(), -30)).length)}</div></div>`}</div>
  <div class="card"><div class="row" style="margin-bottom:10px">${PF.tab === 'A' && can('personal', 'crear') ? '<button class="btn pri" id="pfNew">+ Nuevo colaborador</button>' : ''}<label class="f w2">Buscar en todas las columnas<input type="search" id="pfQ" value="${esc(PF.q)}" placeholder="Nombre, cédula, cargo…"></label>
   <button class="btn" id="pfClr">Quitar filtros</button><button class="btn" id="pfPrint" title="Imprimir o guardar como PDF lo filtrado">🖨️ Imprimir / PDF</button><button class="btn" id="pfXls">Exportar lo filtrado</button><button class="btn" id="pfNom" title="Activos y pasivos que entran en la nómina abierta (salida dentro del corte o con pagos en él). No usa los filtros de la pantalla.">Exportar personal nómina</button>${can('personal', 'editar') ? '<button class="btn" id="pfReg" title="Compara la nómina, el cargo y los décimos de cada ficha con la matriz de cargos">⚖ Revisar nómina según matriz</button>' : ''}${can('personal', 'editar') ? `<label class="btn">Importar listado (.xlsx)<input type="file" id="pfImp" accept=".xlsx" hidden></label>` : ''}<span class="small muted" id="pfCnt"></span></div>
   <div class="tabs2">${VISTAS_P.map(([k, t]) => `<button data-pv="${k}" class="${PF.vista === k ? 'on' : ''}">${t}</button>`).join('')}</div>
   <p class="small muted" style="margin:-4px 0 8px">${PF.vista === 'lista' ? 'Todo el personal activo, incluidos los colaboradores de contratistas.' : PF.vista === 'empleado' ? 'Solo empleados de las empresas (no incluye contratistas).' : 'Solo empleados de las empresas. Los afiliados deben tener completos los datos de contrato e IESS.'}${PF.vista === 'lista' && verAdmin() ? ' <button class="btn sm" id="pfSync">Registrar colaboradores de contratistas desde las labores</button>' : ''}</p>
   <div class="tw" style="max-height:640px"><table class="t" id="tPers"><thead><tr>${cols.map((c, i) => `<th class="s${c.n ? ' n' : ''}" data-i="${i}">${esc(c.h)}</th>`).join('')}</tr>
   <tr class="frow">${cols.map(filtro).map(f => `<th style="top:31px;padding:3px 4px;background:var(--card)">${f}</th>`).join('')}</tr></thead>
   <tbody>${base.map((p, r) => `<tr data-ed="${esc(p.cedula)}" style="cursor:pointer">${vals[r].map((v, i) => `<td class="${cols[i].n ? 'n' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  const tb = $('#tPers').tBodies[0];
  const cumple = () => { const q = norm(PF.q), F = $$('#tPers .cf').map(el => ({ i: +el.dataset.i, v: el.value, sel: el.tagName === 'SELECT' })).filter(f => f.v);
    return cells => (!q || norm(cells.join(' ')).includes(q)) && F.every(f => { const c = cells[f.i]; return f.sel ? (f.v === '(vacío)' ? !c.trim() : c === f.v) : norm(c).includes(norm(f.v)); }); };
  const aplicar = () => {
    const va = cumple(); let n = 0;
    [...tb.rows].forEach(tr => { const ok = va([...tr.cells].map(td => td.textContent)); tr.style.display = ok ? '' : 'none'; if (ok) n++; });
    $('#pfCnt').textContent = `${fmt0(n)} de ${fmt0(base.length)} colaboradores`;
  };
  $$('#tPers .cf').forEach(el => { el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { PF.cf[PF.vista + '|' + el.dataset.k] = el.value; aplicar(); }); el.addEventListener('click', e => e.stopPropagation()); });
  $('#pfQ').oninput = e => { PF.q = e.target.value; aplicar(); };
  $('#pfClr').onclick = () => { PF.cf = {}; PF.q = ''; renderPersonal(); };
  aplicar();
  $$('#v-personal [data-pt]').forEach(b => b.onclick = () => { PF.tab = b.dataset.pt; renderPersonal(); });
  $$('#v-personal [data-pv]').forEach(b => b.onclick = () => { PF.vista = b.dataset.pv; renderPersonal(); });
  tb.onclick = e => { const tr = e.target.closest('tr[data-ed]'); if (tr) editPersona(tr.dataset.ed); };
  if ($('#pfNew')) $('#pfNew').onclick = () => editPersona(null);
  if ($('#pfSync')) $('#pfSync').onclick = async () => { const n = sincronizarContratistas(4); if (n) { await saveNow(); toast(n + ' colaboradores de contratistas registrados con código único', 5000); } else toast('No hay colaboradores de contratistas nuevos en las labores recientes'); renderPersonal(); };
  $('#pfXls').onclick = () => { const vis = new Set([...tb.rows].filter(r => r.style.display !== 'none').map(r => r.dataset.ed)); exportListado(base.filter(p => vis.has(p.cedula))); };
  $('#pfNom').onclick = exportPersonalNomina;
  if ($('#pfImp')) $('#pfImp').onchange = e => importListado(e.target.files[0]); if ($('#pfReg')) $('#pfReg').onclick = regularizarCargos;
  $('#pfPrint').onclick = () => {
    const vis = [...tb.rows].filter(r => r.style.display !== 'none'); if (!vis.length) return toast('No hay filas para imprimir');
    const filtros = [PF.q ? 'Búsqueda: ' + PF.q : '', ...$$('#tPers .cf').filter(el => el.value).map(el => el.dataset.k + ': ' + el.value)].filter(Boolean);
    imprimirTabla(`Personal ${PF.tab === 'A' ? 'activo' : 'pasivo'} · ${(VISTAS_P.find(v => v[0] === PF.vista) || VISTAS_P[0])[1]}`, filtros.length ? 'Filtros: ' + filtros.join(' · ') : 'Sin filtros', cols.map(c => c.h), vis.map(r => [...r.cells].map(td => td.textContent)), cols.map(c => !!c.n));
    audit('Listado de personal impreso', `${vis.length} filas · ${filtros.join(' · ')}`);
  };
}
async function imprimirTabla(titulo, sub, heads, rows, nums = []) {
  const w = await ventanaImpresion(titulo); if (!w) return;
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>@page{size:landscape;margin:10mm}body{font:10.5px system-ui,Segoe UI,sans-serif;color:#111;margin:0}h1{font-size:15px;margin:0}.sub{color:#555;margin:2px 0 8px}table{border-collapse:collapse;width:100%}th{background:#1c5cab;color:#fff;text-align:left;padding:4px 5px;font-weight:600}td{padding:3px 5px;border-bottom:1px solid #ddd}tr:nth-child(even) td{background:#f5f7fa}.n{text-align:right}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1c5cab;padding-bottom:6px;margin-bottom:8px}thead{display:table-header-group}.bar{position:sticky;top:0;background:#fff;padding:8px 0}@media print{.bar{display:none}}</style></head><body>
   <div class="bar"><button onclick="window.print()" style="padding:6px 14px;font-weight:600">🖨️ Imprimir / Guardar como PDF</button> <span style="color:#666">En el diálogo de impresión elija “Guardar como PDF” para compartir.</span></div>
   <div class="top"><div><h1>${esc(DB.config.empresa)} · ${esc(titulo)}</h1><div class="sub">${esc(sub)}</div></div><div class="sub" style="text-align:right">${rows.length} registro(s)<br>Generado: ${new Date().toLocaleString('es-EC')} · ${esc(USR?.nombre || '')}</div></div>
   <table><thead><tr><th>#</th>${heads.map((h, i) => `<th class="${nums[i] ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, j) => `<tr><td>${j + 1}</td>${r.map((v, i) => `<td class="${nums[i] ? 'n' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
   <script>setTimeout(()=>window.print(),400)<\/script></body></html>`);
  w.document.close();
}
function exportListado(L, archivo = 'LISTADO DE PERSONAL.xlsx', extra = []) {
  const COLS = [...LISTADO_COLS, ['obsSalida', 'OBSERVACION SALIDA']].filter(c => !sinSueldo() || !['sueldo', 'tipoPago', 'cuenta'].includes(c[0]) && !/^ret|^banco$|^tipoCuenta$/.test(c[0]));
  const val = (p, k) => !k ? '' : k === 'd13' || k === 'd14' ? decTxt(p, k) : /^f[A-Z]/.test(k) ? fmtDate(p[k]) : (k === 'horas' || k === 'sueldo' || k === 'pctDiscap') ? (p[k] === '' || p[k] == null ? '' : N(p[k])) : (p[k] ?? '');
  XL.write(archivo, [
    { name: 'Hoja1', rows: [[...COLS.map(c => c[1]), ...extra.map(e => e[0])], ...L.map(p => [...COLS.map(c => val(p, c[0])), ...extra.map(e => e[1](p) || '')])], widths: sinSueldo() ? COLS.map(c => c[0] === 'nombre' ? 36 : 15) : [11, 14, 18, 24, 22, 14, 14, 22, 7, 12, 36, 9, 7, 11, 11, 11, 7, 7, 7, 14, 14, 3, 12, 16, 30, 16, 26, 8, 14, 22, 12, 14, 14, 26, 22, 12, 12, 8, 12, 22, 28] },
    { name: 'CARGAS FAMILIARES', rows: [['Número de identificación del trabajador', 'Trabajador', 'TIPO', 'CARGAS FAMILIARES', 'NOMBRE', 'CEDULA CARGA', 'FECHA DE NACIMIENTO', 'EDAD', 'GENERO', 'DISCAPACIDAD', '% DISCAPACIDAD', 'OBSERVACION'], ...(DB.cargas || []).filter(c => L.some(p => p.cedula === c.ced)).map(c => [c.ced, IX.pByCed.get(c.ced)?.nombre || c.trabajador, c.tipo, c.esCarga, c.nombre, c.cedCarga, fmtDate(c.fNac), edadA(c.fNac), c.genero, c.discapacidad, c.pctDiscap, c.obs])], widths: [14, 36, 12, 10, 36, 12, 12, 6] }
  ]);
}
/* ---------- MATRIZ DE CARGOS (RRHH): se administra en Parámetros › Matriz de cargos ---------- */
const MATRIZ_BASE = [["ADMINISTRATIVA","ADMINISTRADOR GENERAL","ADMINISTRADOR GENERAL","ADMIN"],["ADMINISTRATIVA","ANALISTA CONTABLE","ANALISTA CONTABLE","ADMIN"],["ADMINISTRATIVA","ANALISTA DE RECURSOS HUMANOS","ANALISTA DE RECURSOS HUMANOS","ADMIN"],["ADMINISTRATIVA","ANOTADORA DE CINTA","ANOTADORA DE CINTA","EMPAQUE"],["ADMINISTRATIVA","ASISTENTE ADMINISTRATIVO","ASISTENTE ADMINISTRATIVO","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE COMPRAS","ASISTENTE DE COMPRAS","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE CONTABILIDAD","ASISTENTE DE CONTABILIDAD","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE CONTABILIDAD","ASISTENTE TRIBUTARIO","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE MANTENIMIENTO","ASISTENTE DE MANTENIMIENTO","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE MANTENIMIENTO","AYUDANTE DE MANTENIMIENTO","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE RECURSOS HUMANOS","ASISTENTE ADMINISTRATIVO AGRICOLA","ADMIN"],["ADMINISTRATIVA","ASISTENTE DE RECURSOS HUMANOS","ASISTENTE DE SELECCIÓN","ADMIN"],["ADMINISTRATIVA","AYUDANTE DE BODEGA","AYUDANTE DE BODEGA","ADMIN"],["ADMINISTRATIVA","BODEGUERO","BODEGUERO","ADMIN"],["ADMINISTRATIVA","CHOFER","CHOFER","ADMIN"],["ADMINISTRATIVA","CONTADORA","CONTADOR","ADMIN"],["ADMINISTRATIVA","CONTRALOR","CONTRALOR","ADMIN"],["ADMINISTRATIVA","COORDINADOR DE LOGISTICA Y BODEGA","COORDINADOR DE LOGISTICA Y BODEGA","ADMIN"],["ADMINISTRATIVA","COORDINADOR DE PRODUCCION","COORDINADOR DE PRODUCCION","ADMIN"],["ADMINISTRATIVA","COORDINADOR LOGISTICO","COORDINADOR LOGISTICO","ADMIN"],["ADMINISTRATIVA","COORDINADOR PRODUCCION","COORDINADOR PRODUCCION","ADMIN"],["ADMINISTRATIVA","GERENTE DE RECURSOS HUMANOS","GERENTE DE RECURSOS HUMANOS","ADMIN"],["ADMINISTRATIVA","GERENTE GENERAL","GERENTE GENERAL","ADMIN"],["ADMINISTRATIVA","GUARDIA","GUARDIA","ADMIN"],["ADMINISTRATIVA","JEFE DE COMPRAS, BODEGA, LOGISTICA","JEFE DE COMPRAS, BODEGA, LOGISTICA","ADMIN"],["ADMINISTRATIVA","MAYORDOMO DE CAMPO","ADMINISTRADOR AGRICOLA","ADMIN"],["ADMINISTRATIVA","MAYORDOMO DE CAMPO","MAYORDOMO DE CAMPO","ADMIN"],["ADMINISTRATIVA","MAYORDOMO DE PLANTA","JEFE DE PLANTA","ADMIN"],["ADMINISTRATIVA","MENSAJERO","MENSAJERO","ADMIN"],["ADMINISTRATIVA","OPERADOR DE RETRO","OPERADOR DE RETRO","ADMIN"],["ADMINISTRATIVA","PRESIDENTE","PRESIDENTE","ADMIN"],["ADMINISTRATIVA","SERVICIOS GENERALES","LIMPIEZA Y SERVICIOS","ADMIN"],["ADMINISTRATIVA","SUPERINTENDENTE","SUPERINTENDENTE","ADMIN"],["ADMINISTRATIVA","SUPERVISOR DE FERTILIZACION","SUPERVISOR DE FERTILIZACION","ADMIN"],["ADMINISTRATIVA","TECNICO DE MANTENIMIENTO","TECNICO DE MANTENIMIENTO","ADMIN"],["ADMINISTRATIVA","TRABAJADOR DE OBRA CIVIL","AYUDANTE DE ALBAÑIL","ADMIN"],["ADMINISTRATIVA","TRABAJADOR DE OBRA CIVIL","MAESTRO ALBAÑIL","ADMIN"],["ADMINISTRATIVA","TRABAJADOR SOCIAL","TRABAJADOR SOCIAL","ADMIN"],["OPERATIVA","AYUDANTE DE RETRO","AYUDANTE DE RETRO","OTROS"],["OPERATIVA","SERVICIOS GENERALES","LIMPIEZA Y SERVICIOS","GENERAL"],["OPERATIVA","TRABAJADOR DE CAMPO","AYUDANTE DE MAYORDOMO","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","BOMBERO","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","CONTROLADOR DE MALEZA","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","DESCHANTADOR","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","DESHOJADOR","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","GUARDIA","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","LOTERO","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","LOTERO POLIVALENTE","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","REGADOR","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","SELECTOR","CAMPO"],["OPERATIVA","TRABAJADOR DE CAMPO","TRABAJADOR DE FERTILIZACION","CAMPO"],["OPERATIVA","TRABAJADOR DE COSECHA","ARRUMADOR","COSECHA"],["OPERATIVA","TRABAJADOR DE COSECHA","GARRUCHERO","COSECHA"],["OPERATIVA","TRABAJADOR DE COSECHA","VIRADOR","COSECHA"],["OPERATIVA","TRABAJADOR DE EMPAQUE","ASPIRADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","BOTADOR DE CARTON","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","DESFLORADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","DESMANADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","EMBALADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","EMPUJADOR DE PLATOS","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","ESTIBADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","ESTIBADOR / PALETIZADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","ETIQUETADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","FUMIGADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","LAVADOR DE RACIMOS","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","LIGADORA","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","LLENADOR DE PLATOS","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","PASADOR DE BANDEJAS","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","PEGADOR DE CARTON","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","PESADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","SACADOR DE PROTECTORES","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","SACADOR DE TALLOS","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","SANEADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","SELLADOR","EMPAQUE"],["OPERATIVA","TRABAJADOR DE EMPAQUE","TAPADOR DE CARTON","EMPAQUE"],["OPERATIVA","TRABAJADOR DE OBRA CIVIL","ALBAÑIL","OTROS"],["OPERATIVA","TRABAJADOR DE OBRA CIVIL","OFICIAL DE ALBAÑIL","OTROS"]].map(([n, c, s, a]) => ({ n, c, s, a }));
const MZ_AREAS = { CAMPO: 'Campo', COSECHA: 'Cosecha', EMPAQUE: 'Empaque', OTROS: 'Apoyo operativo', GENERAL: 'Todas las áreas operativas', ADMIN: 'Administrativo' };
function mzAll() { const C = DB?.config; return C && Array.isArray(C.matrizCargos) && C.matrizCargos.length ? C.matrizCargos : MATRIZ_BASE; }
function mzEditable() { if (!Array.isArray(DB.config.matrizCargos) || !DB.config.matrizCargos.length) DB.config.matrizCargos = MATRIZ_BASE.map(r => ({ ...r })); return DB.config.matrizCargos; }
const MZ_ALIAS = { 'CHOFER CUSTODIO': 'CHOFER', 'RECIBIDOR DE FRUTA': 'ANOTADORA DE CINTA', 'ANOTADOR DE CINTA': 'ANOTADORA DE CINTA', 'ANOTADORA': 'ANOTADORA DE CINTA', 'SACADOR DE TALLO': 'SACADOR DE TALLOS', 'CONTROLADOR': 'CONTROLADOR DE MALEZA', 'FERTILIZADOR': 'TRABAJADOR DE FERTILIZACION', 'ADMINISTRADOR': 'ADMINISTRADOR AGRICOLA', 'CONTADORA': 'CONTADOR' };
const mzKey = s => { const k = norm(s).replace(/\s+/g, ' ').trim(); return MZ_ALIAS[k] || (typeof DB !== 'undefined' && DB?.config?.mzAlias?.[k]) || k; };
const mzIgual = (r, k) => norm(r.s) === k || norm(r.s).replace(/S$/, '') === k.replace(/S$/, '');
function matrizDe(sub, nomina) { const k = mzKey(sub); if (!k) return null; const L = mzAll().filter(r => mzIgual(r, k)); return L.find(r => r.n === norm(nomina || '') && !r.bloq) || L.find(r => r.n === norm(nomina || '')) || L.find(r => !r.bloq) || L[0] || null; }
function areaCargo(nomina, cc, contr) { if (norm(nomina) === 'ADMINISTRATIVA') return 'ADMIN'; const c = norm(cc); if (/EMPAQUE/.test(c)) return 'EMPAQUE'; if (/COSECHA/.test(c)) return 'COSECHA'; if (contr || /FERTILIZ/.test(c) || (IX.haciendas || []).includes(hacBase(cc)) || IX.fla?.has?.(cc)) return 'CAMPO'; return 'OTROS'; }
function cargosArea(a, conBloq) { const L = mzAll().filter(r => conBloq || !r.bloq); if (a === 'ADMIN') return L.filter(r => r.n === 'ADMINISTRATIVA'); return L.filter(r => r.a === a || r.a === 'GENERAL' || (a === 'CAMPO' && r.a === 'COSECHA')); }
function renderMatrizCargosParam(B) {
  const ed = can('param', 'editar'), L = mzAll(), AR = MZ_AREAS, uso = new Map();
  for (const p of DB.personal) if (!esPasivo(p)) { const m = matrizDe(p.subcargo, p.nomina); if (m) uso.set(m, (uso.get(m) || 0) + 1); }
  const q = norm(PR.mcQ || ''), V = L.filter(r => !q || norm(r.n + ' ' + r.c + ' ' + r.s + ' ' + (AR[r.a] || '')).includes(q)).sort((a, b) => (a.n + a.c + a.s).localeCompare(b.n + b.c + b.s));
  const selA = (v, attr) => '<select ' + attr + '>' + Object.entries(AR).map(([k, l]) => '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
  B.innerHTML = '<h3>Matriz de cargos</h3><p class="sub">Cargos y sub cargos que se pueden asignar en la ficha del personal. El <b>área</b> define en qué centros de costo aparece cada sub cargo (campo, cosecha, empaque, apoyo operativo o administrativo). Un sub cargo <b>bloqueado</b> deja de aparecer para nuevas asignaciones (quien ya lo tiene lo conserva); uno <b>suprimido</b> sale de la matriz. El sub cargo define la <b>nómina</b> de la persona. Condiciones generales: OPERATIVA, ' + condPar(condNomina('OPERATIVA')) + '; ADMINISTRATIVA, ' + condPar(condNomina('ADMINISTRATIVA')) + ' (se cambian en Configuración).</p>'
    + (ed ? '<div class="row" style="align-items:flex-end;margin-bottom:10px"><label class="f">Nómina<select id="mcN"><option>OPERATIVA</option><option>ADMINISTRATIVA</option></select></label><label class="f">Cargo<input type="text" id="mcC" list="mcDl"><datalist id="mcDl">' + uniq(L.map(r => r.c)).sort().map(c => '<option value="' + esc(c) + '">').join('') + '</datalist></label><label class="f">Sub cargo<input type="text" id="mcS"></label><label class="f">Área' + selA('CAMPO', 'id="mcA"') + '</label><button class="btn pri" id="mcAdd">+ Agregar</button></div>' : '')
    + '<div class="row" style="margin-bottom:8px;align-items:flex-end"><label class="f w2">Buscar<input type="search" id="mcQ" value="' + esc(PR.mcQ || '') + '" placeholder="cargo, sub cargo, área…"></label><span class="small muted">' + L.length + ' sub cargos · ' + L.filter(r => r.bloq).length + ' bloqueados</span><button class="btn" id="mcX">Exportar (Excel)</button></div>'
    + '<div class="tw" style="max-height:620px"><table class="t mzT" style="width:100%;table-layout:auto"><thead><tr>' + (ed ? '<th style="width:1%">Editar</th>' : '') + '<th>Nómina</th><th>Cargo</th><th>Sub cargo</th><th>Área</th><th>13ro / 14to</th><th class="n">Activos</th><th>Estado</th>' + (ed ? '<th style="width:1%">Acciones</th>' : '') + '</tr></thead><tbody>'
    + V.map(r => { const i = L.indexOf(r); return '<tr' + (r.bloq ? ' style="opacity:.6"' : '') + '>' + (ed ? '<td><button class="btn sm pri" data-mce="' + i + '" title="Editar nómina, cargo, sub cargo o área (muestra a las personas afectadas)">✏️ Editar</button></td>' : '') + '<td class="small">' + esc(r.n) + '</td><td>' + esc(r.c) + '</td><td><b>' + esc(r.s) + '</b></td><td>' + (ed ? selA(r.a, 'data-mca="' + i + '" style="width:160px"') : esc(AR[r.a] || r.a || '')) + '</td><td class="small">' + (c => esc(c.d13 === c.d14 ? condTxt(c.d13) : condTxt(c.d13) + ' / ' + condTxt(c.d14)) + (r.d13 || r.d14 ? ' <b title="Condición propia del cargo">(propia)</b>' : ''))(condCargo(r)) + '</td><td class="n">' + (uso.get(r) || 0) + '</td><td>' + (r.bloq ? '<span class="pill wa">BLOQUEADO</span>' : '<span class="pill ok">ACTIVO</span>') + '</td>' + (ed ? '<td><div style="display:flex;gap:4px;flex-wrap:nowrap"><button class="btn sm" data-mcb="' + i + '" title="' + (r.bloq ? 'Volver a ofrecerlo en nuevas asignaciones' : 'Deja de ofrecerse para nuevas asignaciones') + '">' + (r.bloq ? '🔓 Desbloquear' : '🔒 Bloquear') + '</button><button class="btn sm dan" data-mcd="' + i + '" title="Quitar de la matriz">🗑</button></div></td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
  const guardar = (acc, det) => { audit(acc, det); save(); toast(acc); renderParametros(PR._last); };
  $('#mcQ').oninput = e => { PR.mcQ = e.target.value; clearTimeout(PR._mcT); PR._mcT = setTimeout(() => { renderParametros(PR._last); const x = $('#mcQ'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 350); };
  $('#mcX').onclick = () => XL.write('MATRIZ DE CARGOS.xlsx', [{ name: 'MATRIZ', rows: [['NOMINA', 'CARGO', 'SUB CARGO', 'AREA', '13RO', '14TO', 'ESTADO', 'ACTIVOS'], ...L.map(r => [r.n, r.c, r.s, AR[r.a] || r.a || '', condTxt(condCargo(r).d13).toUpperCase(), condTxt(condCargo(r).d14).toUpperCase(), r.bloq ? 'BLOQUEADO' : 'ACTIVO', uso.get(r) || 0])], widths: [16, 34, 34, 24, 16, 16, 12, 9] }]);
  if (!ed) return;
  $('#mcAdd').onclick = () => { const n = $('#mcN').value, c = norm($('#mcC').value).replace(/\s+/g, ' ').trim(), s = norm($('#mcS').value).replace(/\s+/g, ' ').trim(), a = $('#mcA').value; if (!c || !s) return toast('Ingrese el cargo y el sub cargo'); const M = mzEditable(); if (M.some(r => r.n === n && norm(r.s) === s)) return toast('Ese sub cargo ya existe en la nómina ' + n); M.push({ n, c, s, a: n === 'ADMINISTRATIVA' && a !== 'ADMIN' && a !== 'EMPAQUE' ? 'ADMIN' : a }); guardar('Cargo agregado a la matriz', n + ' · ' + c + ' / ' + s); };
  $$('[data-mca]').forEach(x => x.onchange = () => { const r = mzEditable()[+x.dataset.mca]; r.a = x.value; guardar('Área de cargo modificada', r.c + ' / ' + r.s + ' → ' + AR[r.a]); });
  $$('[data-mce]').forEach(b => b.onclick = () => mzEditar(+b.dataset.mce));
  $$('[data-mcb]').forEach(b => b.onclick = () => { const r = mzEditable()[+b.dataset.mcb]; if (!r.bloq && mzAfectados(r).length) return mzRevisar(r, 'bloquear'); r.bloq = !r.bloq; guardar(r.bloq ? 'Cargo bloqueado' : 'Cargo desbloqueado', r.c + ' / ' + r.s); });
  $$('[data-mcd]').forEach(b => b.onclick = async () => { const r = mzEditable()[+b.dataset.mcd]; if (mzAfectados(r).length) return mzRevisar(r, 'suprimir'); if (!await confirmar('¿Eliminar de la matriz el sub cargo ' + r.s + ' (' + r.c + ')? Nadie lo tiene asignado.')) return; mzEditable().splice(mzEditable().indexOf(r), 1); guardar('Cargo suprimido de la matriz', r.c + ' / ' + r.s); });
}
/* ---- Edición de la matriz con revisión de las personas afectadas ---- */
const MZ_COL_LOTE = ['LOTERO', 'LOTERO POLIVALENTE', 'DESHOJADOR', 'DESTALLADOR', 'REGADOR', 'CONTROLADOR DE MALEZA', 'SELECTOR', 'DESCHANTADOR']; // nombres que también son columnas de responsables por lote
function mzAfectados(r, todos) { return DB.personal.filter(p => (todos || !esPasivo(p)) && !esContrP?.(p) && matrizDe(p.subcargo, p.nomina) === r).sort((a, b) => a.nombre.localeCompare(b.nombre)); }
function mzEditar(i) {
  const M = mzEditable(), r = M[i], AR = MZ_AREAS, fijo = MZ_COL_LOTE.includes(norm(r.s)), af = mzAfectados(r);
  modal(`<h3>✏️ Editar cargo de la matriz</h3><p class="sub">${esc(r.n)} · <b>${esc(r.c)} / ${esc(r.s)}</b> · ${af.length} colaborador(es) activo(s) con este sub cargo.</p>
   <div class="fgrid"><label class="f">Nómina<select id="meN">${opts(['OPERATIVA', 'ADMINISTRATIVA'], r.n)}</select></label><label class="f">Cargo<input type="text" id="meC" value="${esc(r.c)}" list="mcDl2"><datalist id="mcDl2">${uniq(M.map(x => x.c)).sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
   <label class="f">Sub cargo<input type="text" id="meS" value="${esc(r.s)}" ${fijo ? 'readonly style="background:#f4f6f8" title="Es una columna de responsables por lote (Asignación de lotes): su nombre no se cambia"' : ''}></label><label class="f">Área<select id="meA">${Object.entries(AR).map(([k, l]) => `<option value="${k}"${r.a === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
   ${['d13', 'd14'].map(k => `<label class="f">${k === 'd13' ? 'Décimo tercero' : 'Décimo cuarto'}<select id="me_${k}">${[['', 'Según la nómina'], ['NO', 'Se acumula'], ['SI', 'Se mensualiza']].map(([v, l]) => opt(v, l, v === (r[k] || ''))).join('')}</select></label>`).join('')}</div>
   ${fijo ? '<div class="note small">Este sub cargo es también una columna de responsables por lote y de labores por cargo; puede cambiar su cargo, nómina o área, pero no su nombre.</div>' : ''}
   <div class="row" style="margin-top:12px"><button class="btn pri" id="meOk">Revisar cambio</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    $('#meOk').onclick = () => {
      const nv = { n: $('#meN').value, c: norm($('#meC').value).replace(/\s+/g, ' ').trim(), s: norm($('#meS').value).replace(/\s+/g, ' ').trim(), a: $('#meA').value };
      if (nv.n === 'ADMINISTRATIVA' && nv.a !== 'ADMIN' && nv.a !== 'EMPAQUE') nv.a = 'ADMIN';
      if (!nv.c || !nv.s) return toast('Ingrese el cargo y el sub cargo');
      if (M.some(x => x !== r && x.n === nv.n && norm(x.s) === nv.s)) return toast('Ya existe el sub cargo ' + nv.s + ' en la nómina ' + nv.n);
      const cd = { d13: $('#me_d13').value, d14: $('#me_d14').value }, cdCh = cd.d13 !== (r.d13 || '') || cd.d14 !== (r.d14 || '');
      if (nv.n === r.n && nv.c === r.c && nv.s === r.s && nv.a === r.a) { if (cdCh) { Object.assign(r, cd); audit('Condición de décimos del cargo', `${r.c} / ${r.s} · ${condPar(condCargo(r))}`); save(); toast('Condición guardada. Revise las fichas con «Revisar nómina según matriz»', 5000); renderParametros(PR._last); } return closeModal(); }
      if (cdCh) Object.assign(nv, cd);
      mzRevisar(r, 'editar', nv);
    };
  });
}
/* accion: editar (nv = nuevos valores) · bloquear · suprimir. Muestra a las personas afectadas con la opción de corregir o ajustar cada una. */
function mzRevisar(r, accion, nv) {
  const M = mzEditable(), af = mzAfectados(r), AR = MZ_AREAS, ren = accion === 'editar';
  const otros = M.filter(x => x !== r && !x.bloq).sort((a, b) => (a.n + a.c + a.s).localeCompare(b.n + b.c + b.s));
  const defOpc = ren ? 'NUEVO' : accion === 'bloquear' ? 'MANTENER' : '';
  const sel = p => `<select data-mz="${esc(p.cedula)}"><option value="NUEVO"${defOpc === 'NUEVO' ? ' selected' : ''}${ren ? '' : ' hidden'}>Aplicar el cambio: ${ren ? esc(nv.c + ' / ' + nv.s) : ''}</option><option value="MANTENER"${defOpc === 'MANTENER' ? ' selected' : ''}${ren ? ' hidden' : ''}>${accion === 'suprimir' ? 'Dejar como está (quedará fuera de la matriz)' : 'Mantener ' + esc(r.c + ' / ' + r.s) + (accion === 'editar' ? ' (sin cambio en su ficha)' : '')}</option>${accion === 'suprimir' ? `<option value=""${defOpc === '' ? ' selected' : ''}>— elegir otro sub cargo —</option>` : ''}<optgroup label="Reasignar a otro sub cargo">${otros.filter(x => x.n === p.nomina || !p.nomina).map(x => `<option value="M${M.indexOf(x)}">${esc(x.c)} / ${esc(x.s)}</option>`).join('')}</optgroup></select>`;
  const titulo = ren ? `Cambio en la matriz: <b>${esc(r.c)} / ${esc(r.s)}</b> → <b>${esc(nv.c)} / ${esc(nv.s)}</b>${nv.n !== r.n ? ' · nómina ' + esc(nv.n) : ''}${nv.a !== r.a ? ' · área ' + esc(AR[nv.a]) : ''}` : accion === 'bloquear' ? `Bloquear <b>${esc(r.c)} / ${esc(r.s)}</b>: deja de ofrecerse para nuevos ingresos` : `Suprimir <b>${esc(r.c)} / ${esc(r.s)}</b> de la matriz`;
  const lc = (DB.laboresCargo || []).filter(x => norm(x.cargo) === norm(r.s)).length;
  modal(`<h3>Personas afectadas por el cambio</h3><p class="sub">${titulo}</p>
   ${af.length ? `<p class="small">${af.length} colaborador(es) activo(s) tienen este sub cargo. Elija para cada uno si se aplica el cambio o se reasigna a otro sub cargo. Con <b>Abrir ficha</b> puede revisar y corregir la ficha completa.</p>
   <div class="row" style="gap:6px;margin-bottom:6px">${ren ? '<button class="btn sm" data-todo="NUEVO">Aplicar el cambio a todos</button>' : ''}${ren ? '' : '<button class="btn sm" data-todo="MANTENER">Mantener a todos</button>'}<label class="f" style="margin:0">Reasignar a todos a<select id="mzTodos"><option value="">—</option>${otros.map(x => `<option value="M${M.indexOf(x)}">${esc(x.n.slice(0, 3))} · ${esc(x.c)} / ${esc(x.s)}</option>`).join('')}</select></label><button class="btn sm" id="mzXls">⬇ Exportar lista</button></div>
   <div class="tw" style="max-height:380px"><table class="t"><thead><tr><th>Colaborador</th><th>Nómina · centro de costo</th><th>Ajuste</th><th></th></tr></thead><tbody>
   ${af.map(p => `<tr><td><b>${esc(p.nombre)}</b><div class="small muted">${esc(p.cedula)}</div></td><td class="small">${esc(p.nomina || '')} · ${esc(p.cc || '')}</td><td>${sel(p)}</td><td><button class="btn sm" data-fi="${esc(p.cedula)}">Abrir ficha</button></td></tr>`).join('')}
   </tbody></table></div>` : '<div class="note">Ningún colaborador activo tiene este sub cargo.</div>'}
   ${ren && nv.s !== r.s && lc ? `<div class="note small">También se actualiza el nombre en Labores por cargo (${lc} labor(es)).</div>` : ''}
   ${ren && nv.s !== r.s ? '<div class="small muted">El nombre anterior queda como equivalencia: importaciones, nóminas cerradas y fichas pasivas que lo usen se reconocen con el nuevo nombre.</div>' : ''}
   <div id="mzMsg"></div><div class="row" style="margin-top:12px"><button class="btn pri" id="mzOk">${ren ? 'Aplicar cambio' : accion === 'bloquear' ? 'Bloquear' : 'Suprimir'}</button><button class="btn" onclick="closeModal()">Cancelar</button></div>`, () => {
    $$('[data-todo]').forEach(b => b.onclick = () => $$('[data-mz]').forEach(s => s.value = b.dataset.todo));
    if ($('#mzTodos')) $('#mzTodos').onchange = e => { if (e.target.value) $$('[data-mz]').forEach(s => s.value = e.target.value); };
    if ($('#mzXls')) $('#mzXls').onclick = () => XL.write(`AFECTADOS ${r.s} ${todayIso()}.xlsx`, [{ name: 'AFECTADOS', rows: [['CEDULA', 'NOMBRES', 'NOMINA', 'CENTRO DE COSTO', 'CARGO ACTUAL', 'SUB CARGO ACTUAL', 'AJUSTE PROPUESTO'], ...af.map(p => { const v = $(`[data-mz="${p.cedula}"]`)?.value || ''; const d = v === 'NUEVO' ? nv.c + ' / ' + nv.s : v === 'MANTENER' ? 'Mantener' : v ? M[+v.slice(1)].c + ' / ' + M[+v.slice(1)].s : 'Sin definir'; return [p.cedula, p.nombre, p.nomina, p.cc, p.cargo, p.subcargo, d]; })] }]);
    $$('[data-fi]').forEach(b => b.onclick = () => { closeModal(); editPersona(b.dataset.fi); });
    $('#mzOk').onclick = () => {
      const dec = af.map(p => ({ p, v: $(`[data-mz="${p.cedula}"]`).value }));
      if (accion === 'suprimir' && dec.some(d => d.v === '')) { $('#mzMsg').innerHTML = '<div class="errbox">Elija para cada colaborador un sub cargo de reemplazo o «Dejar como está».</div>'; return; }
      DB.respaldoPersonal = { ts: new Date().toISOString(), motivo: 'antes de cambiar la matriz de cargos: ' + r.c + ' / ' + r.s, personal: JSON.parse(JSON.stringify(af)) };
      const ant = { ...r }; let nP = 0;
      if (ren) {
        if (nv.s !== r.s) { DB.config.mzAlias = { ...(DB.config.mzAlias || {}), [norm(r.s)]: nv.s }; (DB.laboresCargo || []).forEach(x => { if (norm(x.cargo) === norm(r.s)) x.cargo = nv.s; }); }
        Object.assign(r, nv);
      } else if (accion === 'bloquear') r.bloq = true;
      for (const { p, v } of dec) {
        let dest = null; if (v === 'NUEVO' && ren) dest = r; else if (v && v[0] === 'M') dest = M[+v.slice(1)];
        if (dest) { const a0 = (p.cargo || '') + ' / ' + (p.subcargo || ''); const n0 = p.nomina; p.cargo = dest.c; p.subcargo = dest.s; p.nomina = dest.n; nP++; audit('Cargo de colaborador ajustado por la matriz', `${p.cedula} ${p.nombre}: ${a0} → ${dest.c} / ${dest.s}${n0 !== dest.n ? ` · nómina ${n0} → ${dest.n}` : ''}`); }
      }
      if (accion === 'suprimir') M.splice(M.indexOf(r), 1);
      audit(ren ? 'Cargo de la matriz modificado' : accion === 'bloquear' ? 'Cargo bloqueado' : 'Cargo suprimido de la matriz', `${ant.n} · ${ant.c} / ${ant.s}${ren ? ` → ${r.n} · ${r.c} / ${r.s} · área ${MZ_AREAS[r.a]}` : ''} · ${nP} ficha(s) ajustada(s)`);
      reindex(); save(); closeModal(); toast(`Matriz actualizada · ${nP} ficha(s) ajustada(s)`); renderParametros(PR._last);
    };
  });
}
async function importListado(f) {
  if (!f || !can('personal', 'editar')) return;
  try {
    const { rows } = await XL.read(f); const hi = rows.findIndex(r => r && r.some(c => norm(c) === 'CEDULA'));
    if (hi < 0) throw new Error('No se encontró la columna CEDULA');
    const H = rows[hi].map(norm), map = {}; LISTADO_COLS.forEach(([k, h]) => { if (k) { const i = H.indexOf(norm(h)); if (i >= 0) map[k] = i; } });
    [['estado', 'ESTADO'], ['motivoSalida', 'MOTIVO DE SALIDA'], ['obsSalida', 'OBSERVACION SALIDA']].forEach(([k, h]) => { const i = H.indexOf(norm(h)); if (i >= 0) map[k] = i; });
    let nuevos = 0, act = 0, nomFix = 0; const ixM = mzIndice(); // la nómina la define el sub cargo (matriz de cargos)
    for (const r of rows.slice(hi + 1)) {
      let ced = String(r[map.cedula] ?? '').trim(); if (!ced) continue; if (/^\d{9}$/.test(ced)) ced = '0' + ced;
      const rec = {};
      for (const [k, i] of Object.entries(map)) {
        let v = r[i]; if (v === undefined || v === null || v === '') continue;
        if (/^f[A-Z]/.test(k)) v = serialToIso(v); else if (k === 'horas' || k === 'sueldo' || k === 'pctDiscap') v = N(v); else v = String(v).trim();
        if (['nombre', 'estadoCivil', 'nivelEstudios', 'tipoVivienda', 'provincia', 'canton', 'parroquia'].includes(k)) v = norm(v);
        if (k === 'tipoPago') { v = tpGuarda(v); if (/ (AHO|CTE)$/.test(v)) rec.tipoCuenta = /CTE$/.test(v) ? 'CORRIENTE' : 'AHORROS'; }
        rec[k] = v;
      }
      rec.cedula = ced; if (rec.estado) rec.estado = /^(A|ACTIVO)$/i.test(rec.estado) ? 'A' : 'I'; if (rec.estado === 'A') { rec.fSalida = ''; rec.motivoSalida = ''; } if (rec.fSalida) rec.estado = 'I'; if (rec.fIngreso && !rec.fIngresoReal) rec.fIngresoReal = rec.fIngreso; { const q = { ...(IX.pByCed.get(ced) || {}), ...rec }; if (esContrP(q)) { const mz = matrizDe(rec.subcargo, q.nomina) || matrizDe(rec.cargo, rec.nomina); if (mz) { rec.cargo = mz.c; rec.subcargo = mz.s; } } else { const R = mzResolver(q, ixM); if (R.mz) { rec.cargo = R.mz.c; rec.subcargo = R.mz.s; } if (R.n && !esPasivo(q)) { if (R.n !== norm(q.nomina)) nomFix++; rec.nomina = R.n; } } }
      const ex = IX.pByCed.get(ced); if (ex && rec.fSalida && !ex.fSalida) audit('Salida procesada', `${ced} ${ex.nombre} · ${rec.fSalida} ${rec.motivoSalida || ''}${rec.obsSalida ? ' · obs: ' + rec.obsSalida : ''}`); if (ex) { Object.assign(ex, rec); act++; } else { DB.personal.push({ estado: 'A', horas: 1, sueldo: DB.config.sbu, d13: 'NO', d14: 'NO', fr: 'NO', ...rec }); nuevos++; }
    }
    let fx = 0; for (const p of DB.personal) { let c = false; if (p.fIngreso && conContrato(p.contrato) && p.fIess !== p.fIngreso) { p.fIess = p.fIngreso; c = true; } if (p.fIngreso && !p.fIngresoReal) { p.fIngresoReal = p.fIngreso; c = true; } if (c) fx++; } // F. IESS = F. ingreso al sistema; F. real igual si no tiene otra
    audit('Listado de personal importado', `${f.name}: ${nuevos} nuevos, ${act} actualizados, ${fx} fechas de ingreso unificadas, ${nomFix} nóminas ajustadas a la matriz`);
    reindex(); save(); toast(`Listado importado: ${nuevos} nuevos, ${act} actualizados, ${fx} fechas unificadas, ${nomFix} nóminas ajustadas a la matriz`); renderPersonal();
  } catch (err) { await avisar('No se pudo importar: ' + err.message); }
}
/* ---------- ficha en tres etapas ---------- */
function editPersona(ced, tab) {
  const nuevo = !ced, p0 = ced ? IX.pByCed.get(ced) : null;
  const p = p0 ? { ...p0 } : { nacionalidad: 'ECUATORIANA', empresa: 'VIESFRUT', nomina: 'OPERATIVA', horas: 1, sueldo: DB.config.sbu, d13: 'NO', d14: 'NO', fr: 'NO', estado: 'A', contrato: 'CONTRATO EVENTUAL', fIngresoReal: todayIso() };
  if (p0 && !p.fIngresoReal && p.fIngreso) p.fIngresoReal = p.fIngreso; // fichas antiguas sin fecha de ingreso real: se toma la del sistema
  p.horas = N(p.horas) || 1; if (esEvDec(p)) p.d13 = p.d14 = 'SI'; // eventual o facturación: décimos en el rol
  const [ape, nom] = partirNombre(p);
  const fromData = k => uniq(DB.personal.map(x => x[k]).filter(Boolean)).sort();
  const ccEmpresa = uniq([...IX.haciendas, ...EMP_CC, ...fromData('cc').filter(c => !esContrCC(c))]).filter(c => verAdmin() || PERF()?.verPersAdm || c !== 'ADMINISTRATIVO');
  const ccContr = uniq([...DB.cuadrillas.filter(esContratista), ...fromData('cc').filter(esContrCC)]);
  const F = (k, l, t, list, extra = '') => {
    const v = p[k] ?? '';
    if (t === 'sel') return `<label class="f">${l}<select name="${k}" ${extra}>${opts(list, v, list.some(x => (x.v ?? x) === '') ? null : '—')}</select></label>`;
    if (t === 'd') return `<label class="f">${l}<input type="date" name="${k}" value="${esc(v)}" ${extra}></label>`;
    if (t === 'n') return `<label class="f">${l}<input type="number" step="0.01" name="${k}" value="${esc(v)}" ${extra}></label>`;
    if (t === 'dl') { const items = uniq([...(k === 'empresa' ? empEnUso(false) : (list || [])), ...fromData(k)]); return `<label class="f">${l}<input type="text" name="${k}" value="${esc(v)}" list="dlp_${k}" ${extra}><datalist id="dlp_${k}">${items.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>`; }
    return `<label class="f">${l}<input type="text" name="${k}" value="${esc(v)}" ${extra}></label>`;
  };
  const L = k => PGROUPS.lista.f.find(f => f[0] === k) || PGROUPS.contrato.f.find(f => f[0] === k) || PGROUPS.empresa.f.find(f => f[0] === k);
  const FF = k => { const f = L(k); return F(f[0], f[1], f[2], f[3]); };
  const cg = ced ? cargasDe(ced) : [];
  const paso = (n, t, sub, body, id) => `<div class="paso" id="${id}"><div class="pasoH"><span class="pasoN">${n}</span><div><b>${t}</b><div class="small muted">${sub}</div></div><span class="pasoE"></span></div><div class="pasoB">${body}</div></div>`;
  modal(`<h3>${nuevo ? 'Nuevo colaborador' : esc(p.nombre)} ${!nuevo ? `<span class="muted small">· ${esc(p.cedula)} · ficha ${Math.round(fichaPct(p) * 100)}% ${esPasivo(p) ? '· <span class="pill cr">PASIVO</span>' : ''}</span>` : ''}</h3>
   ${!nuevo ? `<div class="tabs2" id="ptabs"><button type="button" data-pt="ficha" class="on">Ficha del colaborador</button><button type="button" data-pt="cargas">Cargas familiares (${cg.length})</button><button type="button" data-pt="hlab">Historial laboral (${(p.histEmp || []).length})</button></div>` : ''}
   <form id="pForm" autocomplete="off"><div class="psec" data-sec="ficha">
   ${paso(1, 'Ingreso primario · Lista de personal', 'Identificación, nómina, centro de costo y cargo según la matriz', `<div class="fgrid">
     <label class="f">Condición<select name="condicion">${opts([{v: 'EMPRESA', l: 'Empleado de la empresa'}, {v: 'CONTRATISTA', l: 'Colaborador de contratista'}], nuevo ? '' : (esContrP(p) ? 'CONTRATISTA' : 'EMPRESA'), nuevo ? '— seleccione —' : undefined)}</select></label>
     <label class="f" id="lbContr">Contratista (con el que se registran sus pagos)<select name="contratista">${opts(uniq([...DB.cuadrillas.filter(esContratista), ...fromData('empresa').filter(esContratista)]).sort(), esContrP(p) ? p.empresa : '', '— seleccione —')}</select></label>
     <label class="f">Nacionalidad<select name="nacionalidad">${opts(['ECUATORIANA', 'EXTRANJERA'], p.nacionalidad || 'ECUATORIANA')}</select></label>
     <label class="f"><span id="lblId">${(p.nacionalidad || 'ECUATORIANA') === 'EXTRANJERA' ? 'Pasaporte' : 'Cédula de ciudadanía'}</span><input type="text" name="cedula" value="${esc(p.cedula || '')}" ${nuevo ? '' : 'readonly'} maxlength="20"><span class="small" id="idMsg"></span></label>
     <label class="f">Apellidos completos<input type="text" name="apellidos" value="${esc(ape)}"></label><label class="f">Nombres completos<input type="text" name="nombres" value="${esc(nom)}"></label>
     ${F('genero', 'Género', 'sel', [{v: 'M', l: 'Masculino'}, {v: 'F', l: 'Femenino'}])}
     <label class="f">Centro de costo<select name="cc"><option value="">— seleccione —</option><optgroup label="Centros de costo">${uniq([...ccEmpresa, 'COSECHA']).map(c => opt(c, c, c === p.cc)).join('')}</optgroup>${ccContr.length ? `<optgroup label="Contratistas">${ccContr.map(c => opt(c, c, c === p.cc)).join('')}</optgroup>` : ''}</select></label>
     <label class="f">Sub cargo (matriz de cargos)<select name="subcargo"></select><span class="small muted" id="subMsg"></span></label>
     <label class="f">Cargo (según matriz de cargos)<input type="text" name="cargo" value="${esc(p.cargo || '')}" readonly data-ro="1" style="background:#f4f6f8" title="Se completa al elegir el sub cargo"></label>
     <label class="f" id="lbNomina">Nómina (según matriz de cargos)<input type="text" name="nomina" value="${esc(nuevo ? '' : p.nomina || '')}" readonly data-ro="1" style="background:#f4f6f8;font-weight:650" title="La define el sub cargo"></label>
</div><div id="condMsg" class="note small hide" style="margin-top:8px"></div>
     <div id="contrMsg" class="note small hide">Colaborador de contratista: solo se registran identificación, cargo, centro de costo y el contratista con el que se le paga. Si no tiene cédula ni pasaporte, deje el documento vacío y el sistema genera un código único (${esc(codigoContr())}). No aparece en los datos de empleado ni de empresa/IESS.</div>`, 'p1')}
   ${paso(2, 'Datos del trabajador', 'Información personal que la empresa resguarda, empresa y tipo de contrato', `
     <div class="small" style="font-weight:700;margin:4px 0">Datos personales</div><div class="fgrid">${['fNac', 'lugarNac', 'estadoCivil', 'tipoSangre', 'nivelEstudios', 'tipoVivienda', 'provincia', 'canton', 'parroquia', 'direccion', 'referencia', 'celular', 'telefono2', 'correo', 'licencia', 'tipoDiscap', 'pctDiscap', 'contactoEmerg', 'celEmerg'].map(FF).join('')}</div>
     <div class="small" style="font-weight:700;margin:12px 0 4px">Empresa, ingreso y pago</div><div class="fgrid">
      ${F('empresa', 'Empresa', 'sel', ['VIESFRUT', 'FRUTESCA', ...fromData('empresa').filter(e => !['VIESFRUT', 'FRUTESCA'].includes(e))])}
      ${FF('cargoFinca')}${FF('depto')}
      ${F('fIngresoReal', 'F. ingreso real (empezó a trabajar)', 'd')}${F('fIngreso', 'F. ingreso al sistema (pagos)', 'd')}
      ${F('contrato', 'Tipo de contrato', 'sel', ['CONTRATO EVENTUAL', 'CONTRATO INDEFINIDO', 'CONTRATO T PARCIAL', 'CONTRATO FACTURACIÓN', 'CONTRATO POR OBRA', 'CONTRATO DE TEMPORADA'])}
      ${F('sueldo', 'Sueldo mensual $ (condición de pago)', 'n')}${F('horas', 'Jornada (1 = completa, 0,5 = medio tiempo)', 'n')}${(b => `<label class="f">Tipo de pago / banco<select name="tipoPago">${opts([...TIPOS_PAGO, ...(b && !TIPOS_PAGO.some(x => x.v === b) ? [{ v: b, l: b + ' (registro anterior)' }] : [])], b, '— seleccione —')}</select></label>`)(tpBase(p.tipoPago))}<label class="f">Tipo de cuenta<select name="tipoCuenta">${opts(['AHORROS', 'CORRIENTE'], /MACHALA|PICHINCHA/.test(norm(p.tipoPago)) ? tipoCtaDe(p) : p.tipoCuenta || '', '—')}</select></label>${FF('cuenta')}</div>${tramoMalHTML(p, nuevo)}`, 'p2')}
   ${paso(3, 'Datos del contrato', 'Se habilita para contrato indefinido o a tiempo parcial (afiliación IESS)', `<div class="fgrid">
      ${['regimen', 'nroContrato', 'fContrato', 'tipoRemun', 'relacionTrabajo', 'actSectorial', 'codSectorial'].map(FF).join('')}
      ${F('fIess', 'F. aviso de entrada IESS (inicio del contrato)', 'd')}
      ${F('d13', '13ro: SI = mensualiza · NO = acumula', 'sel', ['SI', 'NO'])}${F('d14', '14to: SI = mensualiza · NO = acumula', 'sel', ['SI', 'NO'])}${F('fr', 'Fondo de reserva: SI = en rol · NO = IESS', 'sel', ['SI', 'NO'])}</div>
      <div id="hcBox"></div>
      <div class="small" style="font-weight:700;margin:12px 0 4px">Vacaciones y beneficios sociales</div><div class="fgrid">${F('vacTomados', 'Días de vacaciones tomados (acumulado)', 'n')}${F('vacSaldoIni', 'Saldo inicial de vacaciones (días, migración)', 'n')}${F('vacUltimas', 'Últimas vacaciones (fecha de regreso)', 'd')}</div>
      <div id="benBox"></div>
      <div><div class="small" style="font-weight:700;margin:12px 0 4px">⚖ Retención judicial (pensión alimenticia)</div><div class="fgrid">
       ${F('retJud', '¿Tiene retención judicial?', 'sel', ['NO', 'SI'])}${F('retJuicio', 'N.º de juicio / proceso', 't')}${F('retBenef', 'Beneficiario (alimentario)', 't')}${F('retPension', 'Pensión mensual fijada $', 'n')}
       ${F('retModo', 'Retención en décimos', 'sel', [{ v: 'HIST', l: 'Histórica (último décimo retenido o pensión)' }, { v: 'FIJO', l: 'Valor fijo por décimo' }, { v: 'PORC', l: 'Porcentaje del décimo' }])}${F('retValor', 'Valor fijo por décimo $', 'n')}${F('retPorc', '% del décimo', 'n')}${F('retDesde', 'Vigente desde', 'd')}</div>
       <div class="small muted">Con «SI», en Beneficios sociales el sistema propone la retención en el detalle de décimos (según esta ficha o el histórico) para confirmarla o cambiarla antes de cerrar.</div></div>
      <div class="small" style="font-weight:700;margin:12px 0 4px">Cargas familiares</div><div id="cgBox" class="small"></div>`, 'p3')}
   ${!nuevo ? `<div class="paso" id="pSal"><div class="pasoH"><span class="pasoN">⏏</span><div><b>Salida del colaborador</b><div class="small muted">Al registrar la fecha de salida pasa a personal pasivo y se bloquea su acceso al sistema</div></div></div><div class="pasoB"><div class="fgrid">${F('fSalida', 'F. salida', 'd')}<label class="f" style="grid-column:span 2">Causa de salida<select name="motivoSalida" id="motSal"></select><span class="small muted" id="motTip"></span></label>${F('estado', 'Estado', 'sel', [{v: 'A', l: 'Activo'}, {v: 'I', l: 'Inactivo'}])}</div><label class="f" style="margin-top:8px">Observación de la salida (detalle interno de lo que ocurrió)<textarea name="obsSalida" rows="3" placeholder="Ej.: registrada como renuncia voluntaria; tuvo un altercado con el jefe inmediato el 05/12">${esc(p.obsSalida || '')}</textarea></label></div></div>` : ''}
   </div><div class="psec hide" data-sec="cargas">${ced ? (conContrato(p.contrato) ? cargasMiniHTML(ced) : '<div class="note">Las cargas familiares se registran para el personal afiliado (contrato indefinido o tiempo parcial).</div>') : ''}</div><div class="psec hide" data-sec="hlab">${ced ? histLabHTML(ced) : ''}</div>
   <div id="pMsg"></div><div class="row sticky-actions"><button class="btn pri" type="submit" id="pSave">Guardar</button><button class="btn" type="button" onclick="closeModal()">Cancelar</button>
   ${!nuevo ? (esPasivo(p) ? '<button class="btn right" type="button" id="pRe">↩ Reingresar</button>' : '<button class="btn right" type="button" id="pBaja">Dar de baja</button>') + '<button class="btn dan" type="button" id="pDel">Eliminar</button>' : ''}</div></form>`, () => {
    const form = $('#pForm'), g = n => form.elements[n];
    const setPaso = (id, on, estado) => { const el = $('#' + id); if (!el) return; if (!nuevo) on = true; /* ficha registrada: todos los pasos editables */ el.classList.toggle('off', !on); $$('input,select,textarea', el).forEach(i => { if (i.dataset.ro) return; i.disabled = !on; }); if (estado !== undefined) el.querySelector('.pasoE').innerHTML = estado; };
    const validaId = () => {
      const ext = g('nacionalidad').value === 'EXTRANJERA', v = g('cedula').value.trim().toUpperCase(); g('cedula').value = v;
      if (g('condicion').value === 'CONTRATISTA') { $('#lblId').textContent = 'Cédula, pasaporte o código (vacío = código automático)'; let ok = !v || /^[A-Z0-9-]{5,20}$/.test(v), msg = !v ? '<span class="muted">Se generará un código único</span>' : ok ? '<span class="c-ok">✔</span>' : '<span class="c-cr">5 a 20 letras o números</span>'; if (v && ok && nuevo && IX.pByCed.has(v)) { ok = false; msg = '<span class="c-cr">Ya existe un colaborador con este documento</span>'; } $('#idMsg').innerHTML = msg; return ok || !nuevo; }
      $('#lblId').textContent = ext ? 'Pasaporte' : 'Cédula de ciudadanía';
      let ok = ext ? /^[A-Z0-9]{5,20}$/.test(v) : cedulaValida(v), msg = !v ? '' : ok ? '<span class="c-ok">✔ válida</span>' : `<span class="c-cr">${ext ? 'Pasaporte: 5 a 20 letras o números' : 'Cédula no válida (10 dígitos, provincia y dígito verificador)'}</span>`;
      if (ok && nuevo && IX.pByCed.has(v)) { ok = false; msg = '<span class="c-cr">Ya existe un colaborador con este documento</span>'; }
      $('#idMsg').innerHTML = msg; return ok || !nuevo;
    };
    const flujo = () => {
      const cond = g('condicion').value, contr = cond === 'CONTRATISTA', emp = cond === 'EMPRESA';
      const okId = validaId(), p1 = !!cond && okId && g('apellidos').value.trim() && g('nombres').value.trim() && g('genero').value && g('cargo').value.trim() && g('cc').value && (!contr || g('contratista').value);
      $('#contrMsg').classList.toggle('hide', !contr); $('#lbNomina')?.classList.toggle('hide', contr); $('#lbContr').classList.toggle('hide', !contr); $('#p2')?.classList.toggle('hide', !emp); /* la ficha siguiente aparece solo al elegir «Empleado de la empresa» */
      setPaso('p1', true, !cond ? '<span class="pill wa">ELIJA LA CONDICIÓN</span>' : p1 ? '<span class="pill ok">COMPLETO</span>' : '<span class="pill wa">PENDIENTE</span>');
      const on2 = emp; setPaso('p2', on2, (g('fNac').value && g('fIngresoReal').value && g('contrato').value) ? '<span class="pill ok">COMPLETO</span>' : '<span class="pill wa">PENDIENTE</span>');
      const on3 = on2 && conContrato(g('contrato').value);
      $('#p3')?.classList.toggle('hide', !on3); /* datos del contrato solo para indefinido / tiempo parcial */
      const pv = { ...p, contrato: g('contrato').value, sueldo: N(g('sueldo').value), horas: N(g('horas').value) || 1, fIngreso: g('fIngreso').value, fIess: g('fIess').value, fIngresoReal: g('fIngresoReal').value, d13: g('d13').value, d14: g('d14').value, fr: g('fr').value, vacTomados: g('vacTomados').value, vacSaldoIni: g('vacSaldoIni').value, fSalida: g('fSalida')?.value || '' };
      $('#benBox').innerHTML = on3 ? beneficiosHTML(pv) : '';
      if ($('#motSal')) llenarCausas($('#motSal'), g('contrato').value, p.motivoSalida);
      if (sinSueldo()) { $('#benBox').innerHTML = ''; }
      if ($('#hcBox')) $('#hcBox').innerHTML = histContHTML(p, g('contrato').value, g('fIess').value);
      $('#cgBox').innerHTML = !on3 ? '' : nuevo ? 'Afiliado: al guardar podrá registrar sus cargas familiares (cónyuge/conviviente e hijos) para utilidades.' : `${cargasDe(ced).length} carga(s) registradas · ${cargasDe(ced).filter(c => esCargaUtil(c, todayIso().slice(0, 4) + '-12-31')).length} válidas para utilidades <button type="button" class="btn sm" id="goCg">Ver / registrar cargas</button>`;
      if ($('#goCg')) $('#goCg').onclick = () => $('#ptabs [data-pt="cargas"]').click();
      const tabCg = $('#ptabs [data-pt="cargas"]'); if (tabCg) tabCg.classList.toggle('hide', !on3);
      setPaso('p3', on3, !on2 ? '<span class="pill nd">NO APLICA</span>' : on3 ? ((N(g('sueldo').value) > 0 && g('fIess').value) ? '<span class="pill ok">COMPLETO</span>' : '<span class="pill wa">PENDIENTE</span>') : '<span class="pill nd">SOLO INDEFINIDO / T. PARCIAL</span>');
    };
    /* el sub cargo define cargo y nómina; aplicar = true (cambio del usuario o ficha nueva) también pone las condiciones de esa nómina */
    const mzSel = () => { const o = g('subcargo').selectedOptions[0], i = o?.dataset.i; return i === undefined ? null : mzAll()[+i]; };
    const subSel = aplicar => { const s = g('subcargo'), contr = g('condicion').value === 'CONTRATISTA', prev = s.dataset.ini ? mzSel() : null; const cur = s.dataset.ini ? s.value : (p.subcargo || ''), nom = s.dataset.ini ? (prev?.n || g('nomina').value) : p.nomina; s.dataset.ini = 1;
      s.innerHTML = subcargoNomHTML(g('cc').value, contr, cur, nom); const mz = mzSel(), c = mz && !contr ? condCargo(mz, g('contrato').value) : null, noAf = !!g('contrato').value && !conContrato(g('contrato').value);
      g('cargo').value = mz ? mz.c : (s.value ? (p.cargo || '') : ''); g('nomina').value = contr ? 'CONTRATISTA' : mz ? mz.n : (nuevo ? '' : p.nomina || '');
      if (aplicar && c) ['d13', 'd14'].forEach(k => { if (c[k] || nuevo) g(k).value = c[k] || 'NO'; });
      $('#subMsg').innerHTML = s.value && !mz ? '<b class="c-cr">elija un sub cargo de la lista</b>' : 'Define el cargo y la nómina';
      $('#condMsg').classList.toggle('hide', !c); if (c) $('#condMsg').innerHTML = `<b>Nómina ${esc(mz.n)}</b> · Pago: ${esc(COND_PAGO[mz.n] || '')} · ${noAf && !c.d13 && !c.d14 ? 'sin décimos por el tipo de contrato' : condPar(c) + (noAf ? ' (se pagan en el rol por ser contrato eventual o de facturación)' : '')}${!nuevo && p.nomina && p.nomina !== mz.n ? `<br><b class="c-cr">La ficha guardada dice ${esc(p.nomina)}; al guardar quedará ${esc(mz.n)}.</b>` : ''}`;
      flujo(); };
    subSel(nuevo); form.addEventListener('change', e => { if (['cc', 'condicion', 'subcargo', 'contrato'].includes(e.target.name)) subSel(e.target.name === 'subcargo' || e.target.name === 'contrato' || nuevo); });
    form.addEventListener('input', flujo); form.addEventListener('change', e => {
      if (e.target.name === 'contrato' && conContrato(e.target.value)) { if (/PARCIAL/.test(norm(e.target.value)) && N(g('horas').value) >= 1) g('horas').value = 0.5; g('fIess').value = g('fIngreso').value || g('fIess').value || g('fIngresoReal').value; ['d13', 'd14'].forEach(k => g(k).value = g(k).value || 'NO'); }
      if (e.target.name === 'fIngresoReal' && !g('fIngreso').value) g('fIngreso').value = e.target.value;
      if (e.target.name === 'fIngreso' && g('fIess') && e.target.value && conContrato(g('contrato').value)) g('fIess').value = e.target.value;
      if (e.target.name === 'fIess' && e.target.value && g('fIngreso') && !g('fIngreso').disabled) g('fIngreso').value = e.target.value;
      if (e.target.name === 'actSectorial') { const m = DB.personal.find(x => x.actSectorial === e.target.value && x.codSectorial); if (m && !g('codSectorial').value) g('codSectorial').value = m.codSectorial; }
      flujo();
    });
    flujo();
    if (!nuevo) { $$('#ptabs button').forEach(b => b.onclick = () => { $$('#ptabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.psec').forEach(s => s.classList.toggle('hide', s.dataset.sec !== b.dataset.pt)); }); if (tab === 'cargas') $('#ptabs [data-pt="cargas"]').click(); if (conContrato(p.contrato)) bindCargasMini(ced); bindHistLab(ced); }
    const soloLectura = !nuevo && !can('personal', 'editar');
    if (soloLectura) { $$('[data-sec="ficha"] input, [data-sec="ficha"] select').forEach(i => { i.disabled = true; i.dataset.ro = 1; }); ['#pBaja', '#pRe', '#pDel', '#pSave'].forEach(s => $(s) && $(s).classList.add('hide')); $('#pMsg').innerHTML = '<div class="note">Solo lectura: su perfil puede ingresar colaboradores nuevos pero no modificar los ya registrados. Los cambios los realiza el Analista de nómina, el Administrador o la Gerencia de RRHH.</div>'; }
    if (sinSueldo()) { ['sueldo', 'tipoPago', 'banco', 'tipoCuenta', 'cuenta', 'tipoRemun', 'retJud', 'retJuicio', 'retBenef', 'retPension', 'retModo', 'retValor', 'retPorc', 'retDesde'].forEach(k => { const i = g(k); if (!i) return; i.value = ''; i.removeAttribute?.('value'); if (i.list) i.list.remove(); i.closest('label')?.classList.add('hide'); }); const rj = g('retJud')?.closest('.fgrid')?.parentElement; if (rj) rj.classList.add('hide'); $('#pMsg').innerHTML = '<div class="note">Solo consulta: su perfil no ve sueldos ni cuentas bancarias y no modifica fichas.</div>'; }
    if (!nuevo && !can('cargas', 'crear')) { const a = $('#cAdd'); a && a.closest('.fgrid').classList.add('hide'); }
    if (!nuevo && !can('cargas', 'editar')) $$('[data-dc]').forEach(b => b.classList.add('hide'));
    if ($('#pBaja')) $('#pBaja').onclick = () => { const fs = g('fSalida'); if (!fs.value) fs.value = todayIso(); g('estado').value = 'I'; $('#pSal').scrollIntoView({ behavior: 'smooth' }); g('motivoSalida').focus(); $('#pMsg').innerHTML = '<div class="warnbox">Confirme fecha y motivo de salida y pulse Guardar.</div>'; };
    if ($('#pRe')) $('#pRe').onclick = () => { const old = g('fSalida').value; g('fSalida').value = ''; g('estado').value = 'A'; g('motivoSalida').value = ''; g('fIngresoReal').value = todayIso(); if (g('fIngreso') && !g('fIngreso').disabled) g('fIngreso').value = todayIso(); $('#pMsg').innerHTML = `<div class="warnbox">Reingreso: se limpió la salida${old ? ' del ' + fmtDate(old) : ''} y la fecha de ingreso es hoy. Revise y pulse Guardar.</div>`; };
    if ($('#pDel')) $('#pDel').onclick = async () => { if (!await confirmar('¿Eliminar este colaborador del maestro? Sus labores registradas se conservan.')) return; audit('Colaborador eliminado', ced); DB.personal = DB.personal.filter(x => x.cedula !== ced); reindex(); save(); closeModal(); renderPersonal(); };
    form.onsubmit = async e => {
      e.preventDefault(); flujo();
      if (!g('condicion').value) { $('#pMsg').innerHTML = '<div class="errbox">Elija la condición del colaborador (empleado de la empresa o colaborador de contratista).</div>'; $('#p1')?.scrollIntoView({ behavior: 'smooth' }); return; }
      const err = (m, paso) => { $('#pMsg').innerHTML = `<div class="errbox">${m}</div>`; if (paso) $('#' + paso)?.scrollIntoView({ behavior: 'smooth' }); avisar('No se guardó la ficha:\n\n' + String(m).replace(/<[^>]+>/g, '')); };
      const avisos = []; // ficha registrada: los datos faltantes no impiden actualizar (se advierten)
      const falta = (m, paso) => { if (nuevo) { err(m, paso); return true; } avisos.push(m); return false; };
      if (!validaId()) return err('Revise la cédula, el pasaporte o el código.', 'p1');
      const fd = {}; [...form.elements].forEach(i => { if (i.name && !i.name.startsWith('c_') && !i.disabled) fd[i.name] = i.value.trim(); });
      fd.apellidos = norm(fd.apellidos); fd.nombres = norm(fd.nombres); fd.nombre = (fd.apellidos + ' ' + fd.nombres).trim();
      if (!fd.apellidos || !fd.nombres) return err('Registre apellidos y nombres.', 'p1');
      if ((!fd.genero || !fd.cargo || !fd.cc) && falta('Paso 1: falta género, cargo o centro de costo.', 'p1')) return;
      fd.cargo = norm(fd.cargo);
      if (fd.tipoPago !== undefined) { fd.tipoPago = tpGuarda(fd.tipoPago, fd.tipoCuenta || 'AHORROS'); fd.tipoCuenta = /CTE$/.test(fd.tipoPago) ? 'CORRIENTE' : /AHO$/.test(fd.tipoPago) ? 'AHORROS' : fd.tipoPago === 'CHEQUE' ? '' : fd.tipoCuenta; fd.banco = ''; }
      const contr = fd.condicion === 'CONTRATISTA', contrN = fd.contratista; delete fd.condicion; delete fd.contratista;
      const mzF = mzSel(); if (!mzF) return err('Elija el sub cargo de la lista (matriz de cargos): con él se definen el cargo y la nómina.', 'p1'); fd.cargo = mzF.c; fd.subcargo = mzF.s; if (!contr) fd.nomina = mzF.n;
      if (contr) { if (!contrN) return err('Seleccione el contratista con el que se registran sus pagos.', 'p1'); if (nuevo && !fd.cedula) fd.cedula = codigoContr();
        Object.assign(fd, { empresa: contrN, nomina: 'CONTRATISTA', contrato: 'CONTRATISTA', horas: 1, sueldo: 0, d13: 'NO', d14: 'NO', fr: 'NO', docTipo: /^CT-/.test(fd.cedula) ? 'CODIGO' : /^\d{10}$/.test(fd.cedula) ? 'CEDULA' : 'PASAPORTE' }); }
      else {
        if ((!fd.fNac || !fd.fIngresoReal || !fd.contrato || !fd.empresa || !fd.nomina) && falta('Paso 2: falta fecha de nacimiento, fecha de ingreso, empresa, nómina o tipo de contrato.', 'p2')) return;
        const ed = fd.fNac && fd.fIngresoReal ? edadA(fd.fNac, fd.fIngresoReal) : null; if (ed != null && ed < 15 && falta('La edad al ingreso es menor a 15 años: revise la fecha de nacimiento.', 'p2')) return;
        if (fd.nomina === 'ADMINISTRATIVA' && !verAdmin()) return err('Su perfil no puede registrar personal administrativo.', 'p2');
        fd.fIngreso = fd.fIngreso || p.fIngreso || fd.fIngresoReal || fd.fIess; if (conContrato(fd.contrato) && fd.fIngreso) fd.fIess = fd.fIngreso; if (!fd.fIngresoReal) fd.fIngresoReal = fd.fIngreso; // F. ingreso al sistema = F. IESS; la F. real solo cambia si es distinta
        fd.horas = N(fd.horas) || 1; if ((fd.horas < 0 || fd.horas > 1) && fd.horas !== N(p0?.horas)) return err('Jornada: escriba 1 para jornada completa o una fracción (0,5 = medio tiempo). No van las horas del día.', 'p2');
        if (conContrato(fd.contrato)) { fd.sueldo = N(fd.sueldo); fd.vacTomados = fd.vacTomados === '' ? '' : N(fd.vacTomados); fd.vacSaldoIni = fd.vacSaldoIni === '' ? '' : N(fd.vacSaldoIni); if ((!(fd.sueldo > 0) || !fd.fIess) && falta('Paso 3: falta el sueldo o la fecha de aviso de entrada al IESS (los beneficios se calculan con esos datos).', 'p3')) return; }
        else Object.assign(fd, { sueldo: N(fd.sueldo) || N(p.sueldo) || DB.config.sbu, d13: 'NO', d14: 'NO', fr: 'NO', fIess: '' }, esEvDec(fd) ? { d13: 'SI', d14: 'SI', decExc: null } : {});
        fd.fIngreso = fd.fIngreso || p.fIngreso || fd.fIngresoReal;
        fd.pctDiscap = fd.pctDiscap === '' || fd.pctDiscap == null ? '' : N(fd.pctDiscap);
        ['estadoCivil', 'nivelEstudios', 'tipoVivienda', 'provincia', 'canton', 'parroquia', 'lugarNac', 'subcargo'].forEach(k => { if (fd[k]) fd[k] = norm(fd[k]); });
      }
      if (fd.fSalida && !fd.motivoSalida && falta('Falta la causa de salida.', 'pSal')) return;
      if (fd.fSalida && fd.motivoSalida && conContrato(fd.contrato) && !CAUSAS_MDT.some(([x]) => x === fd.motivoSalida) && (!p0 || fd.motivoSalida !== p0.motivoSalida)) return err('Para contrato indefinido o a tiempo parcial la causa de salida debe ser una de las causales legales del MDT.', 'pSal');
      if (fd.fSalida) fd.estado = 'I'; else if (!nuevo && fd.estado === 'I' && !fd.fSalida) fd.estado = 'I';
      if (!contr && conContrato(fd.contrato)) { // décimos distintos a la condición de la nómina: solo con motivo registrado
        const dif = condDif(fd, mzF), toco = nuevo || ['d13', 'd14'].some(k => (fd[k] || 'NO') !== (p0[k] || 'NO'));
        if (dif.length && toco) { const m = await pedir(`${fd.nombre}: la nómina ${mzF.n} indica ${condPar(condCargo(mzF, fd.contrato))}.\n\nPara guardar una modalidad distinta, indique el motivo (por ejemplo, la solicitud escrita del trabajador y su fecha):`, p.decExc?.nota || ''); if (m === null) return; if (!String(m).trim()) return err('Indique el motivo de la excepción de décimos o use la condición de la nómina.', 'p3'); fd.decExc = { nota: String(m).trim(), u: USR?.usuario || '', ts: new Date().toISOString() }; audit('Excepción de décimos', `${fd.cedula || ced} ${fd.nombre} · ${fd.decExc.nota}`); }
        else if (!dif.length && p.decExc) fd.decExc = null; }
      if (!nuevo && !contr && p0.nomina && !esContrP(p0) && p0.nomina !== fd.nomina) { if (!await confirmar(`${fd.nombre} pasa de la nómina ${p0.nomina} a la ${fd.nomina}.\n\nEl mes abierto se calculará con la nueva nómina (${COND_PAGO[fd.nomina].toLowerCase()}). Los meses cerrados no cambian. ¿Continuar?`)) return; audit('Cambio de nómina', `${fd.cedula || ced} ${fd.nombre}: ${p0.nomina} → ${fd.nomina} (${fd.cargo} / ${fd.subcargo})`); }
      if (avisos.length && !await confirmar('La ficha tiene datos incompletos:\n\n• ' + avisos.join('\n• ') + '\n\n¿Guardar los cambios de todos modos? Los cálculos usarán los datos que haya.')) return;
      if (!nuevo && !contr && p0.contrato && norm(p0.contrato) !== norm(fd.contrato)) { // cambio de contrato: se guarda el tramo anterior con sus condiciones
        const desde = (conContrato(fd.contrato) ? fd.fIess : '') || todayIso(), ini0 = p0.contDesde || p0.fIngreso || p0.fIngresoReal || desde, K = corregirTramos(p0, ini0, fd.nomina), real = desde > K.desde;
        const corr = `CORRECCIÓN, si estaba mal ingresado:\n${fd.contrato} desde el ${fmtDate(K.desde)}: toda la nómina abierta se calcula con este contrato.${ini0 < K.desde ? ' Lo anterior, ya cerrado, se mantiene como estaba.' : ''}`;
        const rsp = await dialogo(real ? { ok: 'Corrección', alt: 'Cambio real', msg: `${fd.nombre}: ¿estaba mal ingresado o cambió de contrato?\n\n${corr}\n\nCAMBIO REAL:\n${p0.contrato} hasta el ${fmtDate(addDays(desde, -1))} y ${fd.contrato} desde el ${fmtDate(desde)}. Cada tramo se calcula con su contrato.` } : { ok: 'Corrección', msg: `${fd.nombre}:\n\n${corr}` }); if (!rsp) return;
        const h = { desde: ini0, hasta: addDays(desde, -1), u: USR?.usuario || '', ts: new Date().toISOString() }; for (const k of COND_KEYS) h[k] = p0[k] ?? ''; if (esEvDec(p0)) h.d13 = h.d14 = 'SI'; /* décimos en el rol */ if (!conContrato(p0.contrato) && !esEvDec(p0)) Object.assign(h, { d13: 'NO', d14: 'NO', fr: 'NO' });
        if (rsp === 'alt') { fd.histCont = [...(p0.histCont || []), h]; fd.contDesde = desde; audit('Cambio de contrato', `${fd.cedula || ced} ${fd.nombre}: ${p0.contrato} → ${fd.contrato} desde ${desde}`); }
        else { fd.histCont = ini0 < K.desde ? [...K.H, { ...h, hasta: addDays(K.desde, -1) }] : K.H; fd.contDesde = K.desde; audit('Contrato corregido', `${fd.cedula || ced} ${fd.nombre}: ${p0.contrato} → ${fd.contrato} desde ${K.desde} (estaba mal ingresado)`); } }
      fd._mod = true;
      const salida = !nuevo && fd.fSalida && !p0.fSalida;
      audit(nuevo ? 'Colaborador creado' : (salida ? 'Salida procesada' : 'Colaborador modificado'), `${fd.cedula || ced} ${fd.nombre}${salida ? ' · ' + fd.fSalida + ' ' + (fd.motivoSalida || '') + (fd.obsSalida ? ' · obs: ' + fd.obsSalida : '') : ''}`);
      if (salida) { const us = DB.usuarios.filter(u => u.cedula === ced); if (us.length) audit('Acceso bloqueado por salida', us.map(u => u.usuario).join(', ')); }
      const fAnt = nuevo ? [] : [p0.fSalida, p0.fIngreso, p0.fIess];
      if (nuevo) DB.personal.push({ estado: 'A', ...fd }); else Object.assign(p0, fd);
      reindex(); let aj = ''; if (!nuevo && p0.nomina === 'ADMINISTRATIVA' && [p0.fSalida, p0.fIngreso, p0.fIess].some((f, i) => (f || '') !== (fAnt[i] || ''))) { const x = ajustarMovRol(cortesDeFechas([...fAnt, p0.fSalida, p0.fIngreso, p0.fIess]), p0.cedula); if (x.hecho.length) aj = ' · proporcional de movilización y fijos actualizado en el rol'; }
      closeModal(); toast((nuevo ? 'Colaborador registrado' : 'Ficha actualizada') + aj + ' · guardando…', 2500);
      (async () => { try { await saveNow(); if (typeof GH_MODE !== 'undefined' && GH_MODE && _pend) avisar('La ficha se actualizó en pantalla pero NO se pudo guardar en la nube todavía. ' + ($('#saveState')?.innerText || '') + '\n\nNo cierre ni recargue: el sistema reintentará. Revise la conexión a internet.'); else toast('✔ ' + (fd.nombre || '') + ': cambios guardados en la nube', 3500); } catch (x) { avisar('No se pudo guardar: ' + (x.message || x)); } })();
      if (CUR === 'personal') renderPersonal(); else if (typeof go === 'function' && CUR) go(CUR); // recalcula la vista abierta con la ficha actualizada
      if (nuevo && !contr && conContrato(fd.contrato)) setTimeout(async () => { if (await confirmar('Colaborador afiliado registrado. ¿Desea registrar ahora sus cargas familiares?')) editPersona(fd.cedula, 'cargas'); }, 150);
    };
  });
}
const CAUSAS_MDT = [ // Código del Trabajo, art. 169 y relacionados · causales del acta de finiquito (SUT - MDT)
  ['DESAHUCIO - RENUNCIA VOLUNTARIA', 'Desahucio / renuncia voluntaria del trabajador (art. 169 num. 9 y art. 184)'],
  ['ACUERDO DE LAS PARTES', 'Acuerdo de las partes (art. 169 num. 2)'],
  ['VISTO BUENO SOLICITADO POR EL EMPLEADOR', 'Visto bueno solicitado por el empleador (art. 169 num. 7 y art. 172)'],
  ['VISTO BUENO SOLICITADO POR EL TRABAJADOR', 'Visto bueno solicitado por el trabajador (art. 169 num. 8 y art. 173)'],
  ['DESPIDO INTEMPESTIVO', 'Despido intempestivo (art. 188)'],
  ['TERMINACION DEL PERIODO DE PRUEBA', 'Terminación durante el periodo de prueba (art. 15)'],
  ['CAUSAS PREVISTAS EN EL CONTRATO', 'Causas legalmente previstas en el contrato (art. 169 num. 1)'],
  ['CONCLUSION DE LA OBRA O SERVICIO', 'Conclusión de la obra, periodo de labor o servicio (art. 169 num. 3)'],
  ['MUERTE O INCAPACIDAD DEL EMPLEADOR / EXTINCION DE LA PERSONA JURIDICA', 'Muerte o incapacidad del empleador o extinción de la persona jurídica (art. 169 num. 4)'],
  ['MUERTE DEL TRABAJADOR O INCAPACIDAD PERMANENTE Y TOTAL', 'Muerte del trabajador o incapacidad permanente y total (art. 169 num. 5)'],
  ['CASO FORTUITO O FUERZA MAYOR', 'Caso fortuito o fuerza mayor (art. 169 num. 6)'],
  ['JUBILACION', 'Jubilación']];
const CAUSAS_OTRAS = ['TERMINACION DE CONTRATO', 'RENUNCIA VOLUNTARIA', 'FIN DE TEMPORADA / OBRA', 'ABANDONO DE TRABAJO', 'FALLECIMIENTO', 'OTRA'];
function llenarCausas(sel, contrato, actual) {
  const afil = conContrato(contrato), v = sel.dataset.ini !== undefined ? sel.value : (actual || ''); sel.dataset.ini = '1';
  const L = afil ? CAUSAS_MDT : CAUSAS_OTRAS.map(c => [c, c]), extra = v && !L.some(([x]) => x === v) ? `<option value="${esc(v)}" selected>${esc(v)} (registro anterior)</option>` : '';
  const key = afil ? 'A' : 'E'; if (sel.dataset.k === key && sel.options.length) return; sel.dataset.k = key;
  sel.innerHTML = `<option value="">— seleccione —</option>${L.map(([x, l]) => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}${extra}`;
  const t = document.getElementById('motTip'); if (t) t.textContent = afil ? 'Solo causales legales del MDT (contrato indefinido / tiempo parcial)' : 'Contrato eventual / facturación';
}
/* Regla del usuario (29/12/2026): mientras la nómina está abierta, el contrato corregido rige todo el mes abierto; lo cerrado conserva el suyo y ya no se modifica.
   Inicio de la nómina abierta: operativa, primer día del corte; administrativa, primer día del mes. */
function inicioAbierto(nomina) { const area = nomina === 'ADMINISTRATIVA' ? nomina : 'OPERATIVA'; for (let a = 2026, m = 12; a < 2100; m === 12 ? (a++, m = 1) : m++) { if (respVig(area, a, String(m)) || histDelMes(a, m, area).length) continue; if (area === 'ADMINISTRATIVA') return `${mesK(a, m)}-01`; const c = cortesDe(a).find(x => x.m === m); return c ? weekRange(a, c.sIni).ini : `${mesK(a, m)}-01`; } }
function corregirTramos(p, ini, nomina) { const ab = inicioAbierto(nomina), H0 = p.histCont || [], toca = H0.filter(h => h.hasta >= ab).map(h => h.desde), min = [ini, ...toca].sort()[0]; return { ab, desde: min > ab ? min : ab, H: H0.filter(h => h.desde < ab).map(h => h.hasta >= ab ? { ...h, hasta: addDays(ab, -1) } : h) }; }
/* Cambio de contrato reciente que en realidad era una corrección: se quita el tramo y el contrato actual rige desde el inicio de ese tramo */
function tramoMalHTML(p, nuevo) { const h = (p.histCont || []).slice(-1)[0]; return nuevo || !h || !h.ts || h.hasta < inicioAbierto(p.nomina) || conContrato(p.contrato) || norm(h.contrato) === norm(p.contrato) || !can('personal', 'editar') || sinSueldo() ? '' : `<div class="note small" id="hcMal" style="margin-top:10px">Consta <b>${esc(h.contrato)}</b> del ${fmtDate(h.desde)} al ${fmtDate(h.hasta)} y <b>${esc(p.contrato)}</b> desde el ${fmtDate(p.contDesde || addDays(h.hasta, 1))}. <button type="button" class="btn sm" data-hcmal="${esc(p.cedula)}">Corregir: estaba mal ingresado</button></div>`; }
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-hcmal]'); if (!b) return; const p = IX.pByCed.get(b.dataset.hcmal), h = p?.histCont?.slice(-1)[0]; if (!h) return; const K = corregirTramos(p, p.contDesde || h.desde, p.nomina); if (h.hasta < K.ab) return avisar('Esa nómina ya está cerrada: el contrato de ese periodo no se modifica.');
  if (!await confirmar(`${p.nombre}: queda ${p.contrato} desde el ${fmtDate(K.desde)}, y toda la nómina abierta se calcula con ese contrato.${h.desde < K.desde ? ` Hasta el ${fmtDate(addDays(K.desde, -1))}, ya cerrado, se mantiene ${h.contrato}.` : ''}\n\nSi cambió otros datos en la ficha, guárdelos antes. ¿Continuar?`)) return;
  p.histCont = K.H; p.contDesde = K.desde; p._mod = true; audit('Contrato corregido', `${p.cedula} ${p.nombre}: ${h.contrato} → ${p.contrato} desde ${K.desde} (estaba mal ingresado)`);
  reindex(); closeModal(); await saveNow(); toast(`${p.nombre}: ${p.contrato} desde el ${fmtDate(K.desde)}`, 5000); if (typeof go === 'function' && CUR) go(CUR);
});
function histContHTML(p, contAct, fIess) {
  const H = p.histCont || [], ini = p.contDesde || p.fIngreso || p.fIngresoReal, cambia = p.contrato && contAct && norm(contAct) !== norm(p.contrato);
  if (!H.length && !cambia) return '';
  const fila = (h, act) => `<tr${act ? ' class="sel"' : ''}><td>${fmtDate(h.desde)}</td><td>${h.hasta ? fmtDate(h.hasta) : 'vigente'}</td><td><b>${esc(h.contrato)}</b></td><td>${esc(h.nomina || '')}</td>${sinSueldo() ? '' : `<td class="n">${fmt(N(h.sueldo))}</td>`}<td class="n">${N(h.horas) || 1}</td><td>${esc(h.hasta ? h.d13 || '' : decTxt(h, 'd13'))}/${esc(h.hasta ? h.d14 || '' : decTxt(h, 'd14'))}/${esc(h.fr || '')}</td></tr>`;
  return `<div class="small" style="font-weight:700;margin:12px 0 4px">Historial de contratos</div><table class="t hcT"><thead><tr><th>Desde</th><th>Hasta</th><th>Contrato</th><th>Nómina</th>${sinSueldo() ? '' : '<th class="n">Sueldo</th>'}<th class="n">Jornada</th><th>13 / 14 / FR</th></tr></thead><tbody>${H.map(h => fila(h)).join('')}${fila({ ...p, desde: ini, hasta: cambia ? addDays(fIess || todayIso(), -1) : '' }, !cambia)}${cambia ? fila({ contrato: contAct, nomina: p.nomina, sueldo: p.sueldo, horas: p.horas, desde: fIess || todayIso(), hasta: '' }, true) : ''}</tbody></table>
   <p class="small muted">${cambia ? '⚠ Al guardar se registra el cambio de contrato: el tramo anterior se conserva con sus condiciones y los pagos desde la fecha de aviso al IESS se calculan con el nuevo contrato.' : 'Los pagos de cada periodo usan las condiciones del contrato vigente en esas fechas.'}</p>`;
}
/* Historial laboral en el grupo: periodos trabajados en cada empresa (incluye salidas y reingresos y traspasos).
   Lo usa el estudio actuarial (fecha de primer ingreso, traspasos con RUC). No cambia vacaciones, décimos ni roles. */
const HL_TRASPASO = 'TRASPASO ENTRE EMPRESAS DEL GRUPO';
const HL_MOTIVOS = () => [HL_TRASPASO, ...CAUSAS_MDT.map(([c]) => c)];
function histLabHTML(ced) {
  const p = IX.pByCed.get(ced) || {}, H = (p.histEmp || []).slice().sort((a, b) => String(a.desde).localeCompare(String(b.desde))), ed = can('personal', 'editar');
  const dur = h => { const d = (isoToT(h.hasta || todayIso()) - isoToT(h.desde)) / DAY + 1; return d >= 365 ? fmt(d / 365.25, 1) + ' años' : fmt0(d) + ' días'; };
  return `<div class="note small" style="margin-bottom:8px">Periodos trabajados en las empresas del grupo, incluidos los anteriores con salida y reingreso y los traspasos entre empresas. Se usan en el <b>estudio actuarial</b>: la fecha de primer ingreso cuenta los periodos en la misma empresa (servicio interrumpido) y los traspasos; solo el motivo <b>«traspaso entre empresas del grupo»</b> informa RUC de origen/destino. No modifican vacaciones, décimos ni roles.</div>
   ${H.length ? `<table class="t"><thead><tr><th>Empresa</th><th>Desde</th><th>Hasta</th><th class="n">Tiempo</th><th>Motivo de salida</th><th>Registrado por</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${H.map(h => `<tr><td><b>${esc(h.empresa)}</b></td><td>${fmtDate(h.desde)}</td><td>${h.hasta ? fmtDate(h.hasta) : '<span class="pill ok">vigente</span>'}</td><td class="n">${dur(h)}</td><td class="small">${h.hasta ? esc(h.motivo || 'SIN REGISTRAR') : ''}</td><td class="small muted">${esc(h.u || '')}</td>${ed ? `<td><button type="button" class="btn sm" data-hld="${esc(h.id)}">Eliminar</button></td>` : ''}</tr>`).join('')}</tbody></table>` : '<p class="small muted">Sin periodos registrados: se toma la fecha de ingreso de la ficha.</p>'}
   ${ed ? `<div class="fgrid" style="margin-top:10px"><label class="f">Empresa<select name="c_hlE">${opts(EMPRESAS_NOM, p.empresa)}</select></label><label class="f">Desde<input type="date" name="c_hlD"></label><label class="f">Hasta (vacío = vigente)<input type="date" name="c_hlH"></label><label class="f">Motivo de salida<select name="c_hlM">${opts(HL_MOTIVOS(), 'DESAHUCIO - RENUNCIA VOLUNTARIA')}</select></label><div class="f" style="justify-content:flex-end"><button type="button" class="btn pri" id="hlAdd">＋ Agregar periodo</button></div></div>` : ''}`;
}
function bindHistLab(ced) {
  const re = () => { const s = $('[data-sec="hlab"]'); if (!s) return; s.innerHTML = histLabHTML(ced); bindHistLab(ced); const b = $('#ptabs [data-pt="hlab"]'); if (b) b.textContent = `Historial laboral (${(IX.pByCed.get(ced)?.histEmp || []).length})`; };
  const p = IX.pByCed.get(ced); if (!p) return;
  $$('[data-hld]').forEach(b => b.onclick = async () => { const h = (p.histEmp || []).find(x => x.id === b.dataset.hld); if (!h || !await confirmar(`¿Eliminar el periodo ${h.empresa} del ${fmtDate(h.desde)}?`)) return; p.histEmp = p.histEmp.filter(x => x !== h); audit('Historial laboral', `${ced} ${p.nombre}: eliminado ${h.empresa} ${h.desde} a ${h.hasta || 'vigente'}`); save(); re(); });
  const add = $('#hlAdd'); if (!add) return;
  add.onclick = () => {
    const g = n => $(`[name=${n}]`).value, e = g('c_hlE'), d = g('c_hlD'), h = g('c_hlH'), m = h ? g('c_hlM') : '';
    if (!e || !d) return toast('Indique la empresa y la fecha desde');
    if (h && h < d) return toast('La fecha hasta debe ser posterior a la fecha desde');
    const H = p.histEmp || [], cruza = H.find(x => d <= (x.hasta || '9999') && (h || '9999') >= x.desde);
    if (cruza) return toast(`Se cruza con el periodo ${cruza.empresa} del ${fmtDate(cruza.desde)}`);
    p.histEmp = [...H, { id: 'HL' + Date.now(), empresa: e, desde: d, hasta: h, motivo: m, u: USR?.usuario || '', ts: new Date().toISOString() }].sort((a, b) => a.desde.localeCompare(b.desde));
    audit('Historial laboral', `${ced} ${p.nombre}: ${e} ${d} a ${h || 'vigente'}${m ? ' · ' + m : ''}`); save(); re(); toast('Periodo registrado');
  };
}
const TIPOS_CARGA = ['HIJO', 'HIJA', 'CONYUGE', 'CONVIVIENTE (UNION DE HECHO)', 'PADRE', 'MADRE', 'OTRO'];
function cargasMiniHTML(ced) {
  const L = cargasDe(ced), corte = `${new Date().getFullYear()}-12-31`;
  return `<table class="t"><thead><tr><th>Tipo</th><th>Nombre</th><th>Cédula</th><th>F. nacimiento</th><th class="n">Edad</th><th>Discap.</th><th>Carga para utilidades</th><th></th></tr></thead><tbody>
  ${L.map(c => `<tr><td>${esc(c.tipo)}</td><td>${esc(c.nombre)}</td><td>${esc(c.cedCarga)}</td><td>${fmtDate(c.fNac)}</td><td class="n">${edadA(c.fNac) ?? ''}</td><td>${esc(c.discapacidad)}</td><td>${esCargaUtil(c, corte) ? '<span class="pill ok">SÍ</span>' : '<span class="pill nd">NO</span>'}</td><td><button type="button" class="btn sm dan" data-dc="${c.id}">✕</button></td></tr>`).join('') || '<tr><td colspan="8" class="muted">Sin cargas registradas</td></tr>'}</tbody></table>
  <div class="fgrid" style="margin-top:10px"><label class="f">Tipo<select name="c_tipo">${opts(TIPOS_CARGA)}</select></label><label class="f">Nombre completo<input type="text" name="c_nombre"></label><label class="f">Cédula de la carga<input type="text" name="c_ced"></label><label class="f">Fecha de nacimiento<input type="date" name="c_fnac"></label>
  <label class="f">Género<select name="c_gen">${opts(['', 'M', 'F'])}</select></label><label class="f">Discapacidad<select name="c_dis">${opts(['NO', 'SI'])}</select></label><label class="f">% discapacidad<input type="number" name="c_pct"></label><label class="f"><span>&nbsp;</span><button type="button" class="btn" id="cAdd">+ Agregar carga</button></label></div>
  <p class="small muted">Cuentan para el 5% de utilidades: cónyuge o conviviente en unión de hecho, hijos menores de 18 años e hijos con discapacidad de cualquier edad.</p>`;
}
function bindCargasMini(ced) {
  const re = () => { const s = $('[data-sec="cargas"]'); s.innerHTML = cargasMiniHTML(ced); bindCargasMini(ced); $('#ptabs [data-pt="cargas"]').textContent = `Cargas familiares (${cargasDe(ced).length})`; };
  $$('[data-dc]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar esta carga?')) return; DB.cargas = DB.cargas.filter(c => c.id !== b.dataset.dc); save(); re(); });
  $('#cAdd').onclick = () => {
    const g = n => $(`[name=${n}]`).value; if (!g('c_nombre').trim()) return toast('Ingrese el nombre de la carga');
    DB.cargas.push({ id: 'C' + Date.now(), ced, trabajador: IX.pByCed.get(ced)?.nombre || '', tipo: g('c_tipo'), nombre: norm(g('c_nombre')), cedCarga: g('c_ced').trim(), fNac: g('c_fnac'), genero: g('c_gen'), discapacidad: g('c_dis'), pctDiscap: g('c_pct'), esCarga: 'SI', obs: '' });
    save(); re(); toast('Carga registrada');
  };
}

/* ---------------- CARGAS FAMILIARES Y UTILIDADES ---------------- */
const CU = { tab: 'cargas', q: '', tipo: '', anio: 0, emp: '' };
function renderCargas() {
  if (!CU.anio) CU.anio = new Date().getFullYear() - 1;
  $('#v-cargas').innerHTML = `<h1 class="vt">Cargas familiares y utilidades</h1><p class="vs">Registro de cargas familiares del personal y cálculo de la participación de utilidades (15%: 10% por días trabajados y 5% por días × cargas familiares).</p>${dlPersonal()}
  <div class="tabs2">${[['cargas', 'Cargas familiares'], ['util', 'Utilidades: cálculo y cierre']].map(([k, l]) => `<button data-t="${k}" class="${CU.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="cuBody"></div>`;
  $$('#v-cargas [data-t]').forEach(b => b.onclick = () => { CU.tab = b.dataset.t; renderCargas(); });
  if (CU.tab === 'cargas') renderCargasLista(); else renderUtilidades();
}
function renderCargasLista() {
  const corte = `${new Date().getFullYear()}-12-31`;
  const L = (DB.cargas || []).map(c => ({ ...c, _p: IX.pByCed.get(c.ced) })).filter(c => verPersonaCed(c.ced)).filter(c => (!CU.q || norm(c.nombre + ' ' + c.ced + ' ' + (c._p?.nombre || c.trabajador)).includes(norm(CU.q))) && (!CU.tipo || norm(c.tipo).startsWith(norm(CU.tipo))));
  const util = L.filter(c => esCargaUtil(c, corte));
  $('#cuBody').innerHTML = `<div class="card"><h3>Registrar carga familiar</h3><div class="row">
   <label class="f w2">Colaborador<input type="text" id="cfW" list="dlPers"></label><label class="f">Tipo<select id="cfT">${opts(TIPOS_CARGA)}</select></label><label class="f w2">Nombre completo de la carga<input type="text" id="cfN"></label>
   <label class="f">Cédula carga<input type="text" id="cfC" style="width:120px"></label><label class="f">F. nacimiento<input type="date" id="cfF"></label><label class="f">Género<select id="cfG">${opts(['', 'M', 'F'])}</select></label><label class="f">Discapacidad<select id="cfD">${opts(['NO', 'SI'])}</select></label><label class="f">%<input type="number" id="cfP" style="width:70px"></label>
   <button class="btn pri" id="cfAdd">Registrar</button></div><div id="cfInfo" class="small muted" style="margin-top:6px"></div></div>
  <div class="kpis"><div class="kpi"><div class="l">Trabajadores con cargas</div><div class="v">${fmt0(uniq(L.map(c => c.ced)).length)}</div></div><div class="kpi"><div class="l">Cargas registradas</div><div class="v">${fmt0(L.length)}</div><div class="d">${fmt0(L.filter(c => norm(c.tipo).startsWith('HIJ')).length)} hijos · ${fmt0(L.filter(c => /CONYUGE|CONVIVIENTE/.test(norm(c.tipo))).length)} cónyuges/convivientes</div></div>
   <div class="kpi ok"><div class="l">Válidas para utilidades al ${fmtDate(corte)}</div><div class="v">${fmt0(util.length)}</div><div class="d">${fmt0(L.length - util.length)} no cuentan (hijos ≥ 18 sin discapacidad, padres u otros)</div></div>
   <div class="kpi ${L.filter(c => !c.fNac && norm(c.tipo).startsWith('HIJ')).length ? 'wa' : ''}"><div class="l">Hijos sin fecha de nacimiento</div><div class="v">${fmt0(L.filter(c => !c.fNac && norm(c.tipo).startsWith('HIJ')).length)}</div><div class="d">necesaria para validar la edad</div></div></div>
  <div class="card"><div class="row" style="margin-bottom:10px"><label class="f w2">Buscar<input type="search" id="cfQ" value="${esc(CU.q)}"></label><label class="f">Tipo<select id="cfTF">${opts(['HIJ', 'CONYUGE', 'CONVIVIENTE', 'PADRE', 'MADRE', 'OTRO'].map(x => ({v: x, l: x === 'HIJ' ? 'HIJOS' : x})), CU.tipo, 'TODOS')}</select></label>
   <button class="btn" id="cfXls">Exportar cargas</button><label class="btn">Importar cargas (.xlsx)<input type="file" id="cfImp" accept=".xlsx" hidden></label><span class="small muted">Importación: columnas “Número de identificación del trabajador”, “TIPO”, “NOMBRE”, “FECHA DE NACIMIENTO” (formato CARGAS FAMILIARES).</span></div>
  ${tableHTML([{h: 'Cédula trabajador', k: 'ced'}, {h: 'Trabajador', f: c => c._p?.nombre || c.trabajador}, {h: 'C. costo', f: c => c._p?.cc || ''}, {h: 'Estado', html: c => c._p ? (c._p.estado === 'I' || c._p.fSalida ? '<span class="pill cr">INACTIVO</span>' : '<span class="pill ok">ACTIVO</span>') : '<span class="pill nd">NO EN LISTADO</span>'}, {h: 'Tipo', k: 'tipo'}, {h: 'Nombre carga', k: 'nombre'}, {h: 'Cédula carga', k: 'cedCarga'}, {h: 'F. nacimiento', f: c => fmtDate(c.fNac)}, {h: 'Edad', f: c => edadA(c.fNac), n: 1, d: 0}, {h: 'Discap.', k: 'discapacidad'}, {h: 'Utilidades', html: c => esCargaUtil(c, corte) ? '<span class="pill ok">SÍ</span>' : '<span class="pill nd">NO</span>'}, {h: '', html: c => `<button class="btn sm" data-ec="${esc(c.ced)}">Ficha</button> <button class="btn sm dan" data-dc="${c.id}">✕</button>`}], L, {h: 560})}</div>`;
  $('#cfW').onchange = () => { const w = pickPersona($('#cfW').value); $('#cfInfo').innerHTML = w ? `Cargas actuales de ${esc(w.nom)}: ${cargasDe(w.ced).map(c => esc(c.tipo + ' ' + c.nombre)).join(' · ') || 'ninguna'}` : ''; };
  $('#cfAdd').onclick = async () => {
    const w = pickPersona($('#cfW').value); if (!w || !w.ced) return toast('Seleccione un colaborador del listado'); if (w.p && !conContrato(w.p.contrato) && !await confirmar(w.nom + ' no tiene contrato indefinido ni a tiempo parcial (no es afiliado). Las cargas familiares aplican al personal afiliado. ¿Registrar de todos modos?')) return; if (!$('#cfN').value.trim()) return toast('Ingrese el nombre de la carga');
    DB.cargas.push({ id: 'C' + Date.now(), ced: w.ced, trabajador: w.nom, tipo: $('#cfT').value, nombre: norm($('#cfN').value), cedCarga: $('#cfC').value.trim(), fNac: $('#cfF').value, genero: $('#cfG').value, discapacidad: $('#cfD').value, pctDiscap: $('#cfP').value, esCarga: 'SI', obs: '' });
    save(); toast('Carga registrada'); const keep = $('#cfW').value; renderCargas(); $('#cfW').value = keep; $('#cfW').dispatchEvent(new Event('change')); $('#cfN').focus();
  };
  $('#cfQ').oninput = e => { CU.q = e.target.value; clearTimeout(CU._t); CU._t = setTimeout(() => { renderCargas(); const q = $('#cfQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); };
  $('#cfTF').onchange = e => { CU.tipo = e.target.value; renderCargas(); };
  $$('#cuBody [data-dc]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar esta carga?')) return; DB.cargas = DB.cargas.filter(c => c.id !== b.dataset.dc); save(); renderCargas(); });
  $$('#cuBody [data-ec]').forEach(b => b.onclick = () => { if (IX.pByCed.get(b.dataset.ec)) editPersona(b.dataset.ec, 'cargas'); else toast('El trabajador no está en el listado de personal'); });
  $('#cfXls').onclick = () => XL.write('CARGAS FAMILIARES.xlsx', [{ name: 'CARGAS FAMILIARES', rows: [['Número de identificación del trabajador', 'Trabajador', 'Centro de costo', 'TIPO', 'CARGAS FAMILIARES', 'NOMBRE', 'CEDULA CARGA', 'FECHA DE NACIMIENTO', 'EDAD', 'GENERO', 'DISCAPACIDAD', '% DISCAPACIDAD', 'CARGA PARA UTILIDADES'], ...L.map(c => [c.ced, c._p?.nombre || c.trabajador, c._p?.cc || '', c.tipo, c.esCarga, c.nombre, c.cedCarga, fmtDate(c.fNac), edadA(c.fNac), c.genero, c.discapacidad, c.pctDiscap, esCargaUtil(c, corte) ? 'SI' : 'NO'])], widths: [14, 36, 16, 12, 10, 36, 12, 12, 6] }]);
  $('#cfImp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const { names } = await XL.read(f, 0); let rows = null;
      for (let i = 0; i < names.length; i++) { const r = (await XL.read(f, i)).rows; if (r.some(x => x && x.some(c => norm(c) === 'TIPO')) && r.some(x => x && x.some(c => norm(c).startsWith('NOMBRE')))) { rows = r; break; } }
      if (!rows) throw new Error('No se encontró una hoja con columnas TIPO y NOMBRE');
      const hi = rows.findIndex(r => r && r.some(c => norm(c) === 'TIPO')), H = rows[hi].map(norm);
      const ix = pre => H.findIndex(h => h && h.startsWith(pre));
      const iC = ix('NUMERO DE IDENTIFICACION'), iT = H.indexOf('TIPO'), iN = H.findIndex(h => h === 'NOMBRE' || h === 'NOMBRE CARGA'), iF = ix('FECHA DE NACIMIENTO'), iS = ix('CARGAS FAMILIARES'), iCC = ix('CEDULA CARGA');
      let n = 0, dup = 0; const ex = new Set(DB.cargas.map(c => c.ced + '|' + norm(c.nombre)));
      for (const r of rows.slice(hi + 1)) {
        let ced = String(r[iC] ?? '').trim(); if (/^\d{9}$/.test(ced)) ced = '0' + ced; const nom = norm(r[iN]); if (!ced || !nom || !r[iT]) continue;
        if (ex.has(ced + '|' + nom)) { dup++; continue; } ex.add(ced + '|' + nom);
        DB.cargas.push({ id: 'C' + Date.now() + '_' + n, ced, trabajador: IX.pByCed.get(ced)?.nombre || '', tipo: norm(r[iT]), nombre: nom, cedCarga: iCC >= 0 ? String(r[iCC] ?? '') : '', fNac: iF >= 0 ? serialToIso(r[iF]) : '', genero: '', discapacidad: 'NO', pctDiscap: '', esCarga: iS >= 0 ? (norm(r[iS]) || 'SI') : 'SI', obs: '' }); n++;
      }
      save(); toast(`Cargas importadas: ${n} · ${dup} ya existían`); renderCargas();
    } catch (err) { await avisar('No se pudo importar: ' + err.message); }
  };
}
/* días trabajados en el año fiscal */
function diasUtilidades(anio) {
  const ini = `${anio}-01-01`, fin = `${anio}-12-31`, out = new Map();
  // por labores: semanas operativas, días trabajados + días ganados (máx. 7 por semana)
  const L = DB.labores.filter(l => l.f >= ini && l.f <= fin && !esContratista(l.col) && (l.ced || l.nom));
  const byW = new Map(), xl = Object.keys(DB).filter(k => k.startsWith('rolExcel_') && rolX(k.slice(9))).map(k => [k.slice(9), rolX(k.slice(9))]), xS = new Set(xl.map(x => { const [a, b] = x[0].split('-'); return a + '-' + (+b); }));
  for (const l of L) { const o = opInfo(l.f); if (xS.has(o.anio + '-' + (+o.semana))) continue; const k = (l.ced || 'N:' + l.nom) + '|' + o.anio + '-' + o.semana; let s = byW.get(k); if (!s) { s = new Set(); byW.set(k, s); } s.add(l.f); }
  const C = DB.config;
  for (const [k, s] of byW) { const w = k.split('|')[0], nd = s.size, gan = nd >= 5 ? C.ganados5 : nd === 4 ? C.ganados4 : 0; out.set(w, Math.min(360, (out.get(w) || 0) + Math.min(7, nd + gan))); }
  for (const [k, X] of xl) { const w = weekRange(+k.slice(0, 4), +k.slice(5)); if (!w || w.ini < ini || w.ini > fin) continue; for (const f of X.filas) out.set(f.ced, Math.min(360, (out.get(f.ced) || 0) + Math.min(7, f.d.filter(v => Math.abs(v) > 0.001).length + N(f.gan)))); }
  return out;
}
function diasContrato(p, anio) {
  const ini = `${anio}-01-01`, fin = `${anio}-12-31`; const a = p.fIess || p.fIngreso; // fecha de afiliación al IESS
  if (!a || a > fin || (p.fSalida && p.fSalida < ini)) return 0;
  const d1 = a > ini ? a : ini, d2 = p.fSalida && p.fSalida < fin ? p.fSalida : fin;
  const [y1, m1, dd1] = d1.split('-').map(Number), [y2, m2, dd2] = d2.split('-').map(Number);
  return Math.max(0, Math.min(360, (y2 - y1) * 360 + (m2 - m1) * 30 + (Math.min(30, dd2) - Math.min(30, dd1)) + 1));
}
function calcUtilSis(anio, emp) {
  const U = (DB.util[anio] = DB.util[anio] || { monto: 0, dias: {} }); U.montos = U.montos || {}; const corte = `${anio}-12-31`;
  const dl = diasUtilidades(anio), rows = new Map();
  const add = (key, p, nom) => { if (!rows.has(key)) rows.set(key, { key, ced: p?.cedula || (key.startsWith('N:') ? '' : key), nom: p?.nombre || nom, p }); return rows.get(key); };
  for (const p of DB.personal) { const dc = diasContrato(p, anio); if (dc > 0 || dl.has(p.cedula)) add(p.cedula, p); }
  for (const k of dl.keys()) add(k, IX.pByCed.get(k) || (k.startsWith('N:') ? IX.pByNom.get(norm(k.slice(2))) : null), k.replace(/^N:/, ''));
  for (const k of Object.keys(U.dias)) add(k, IX.pByCed.get(k), (DB.utilNombres || {})[k] || k);
  const out = [];
  for (const r of rows.values()) {
    const p = r.p, dLab = dl.get(r.key) || (r.ced ? dl.get(r.ced) : 0) || 0, dCon = p ? diasContrato(p, anio) : 0;
    const admin = p?.nomina === 'ADMINISTRATIVA' || (esAfiliado(p) && !dLab);
    let dias = admin ? dCon : (dLab || dCon), fuente = admin ? 'CONTRATO' : dLab ? 'LABORES' : 'CONTRATO';
    if (U.dias[r.key] != null) { dias = N(U.dias[r.key]); fuente = 'MANUAL'; }
    const cargas = r.ced ? cargasDe(r.ced).filter(c => esCargaUtil(c, corte)).length : 0;
    if (emp && (p?.empresa || 'VIESFRUT') !== emp) continue;
    const rl = typeof esRepLegal === 'function' && esRepLegal(p, p?.cargo, p?.empresa || 'VIESFRUT');
    if (dias > 0) out.push({ repL: rl, ...r, cc: p?.cc || '', cargo: p?.cargo || '', genero: p?.genero || '', empresa: p?.empresa || '', dLab, dCon, dias: Math.min(360, dias), fuente, cargas, dc: Math.min(360, dias) * cargas });
  }
  const T = N(emp ? U.montos[emp] : U.monto), p10 = T * 10 / 15, p5 = T * 5 / 15, part = out.filter(r => !r.repL), sd = sum(part, r => r.dias), sdc = sum(part, r => r.dc);
  out.forEach(r => { r.u10 = !r.repL && sd ? p10 * r.dias / sd : 0; r.u5 = !r.repL && sdc ? p5 * r.dc / sdc : 0; r.total = r.u10 + r.u5; }); // representante legal / presidente: no participa (solo referencia)
  return { rows: out.sort((a, b) => a.nom.localeCompare(b.nom)), repL: out.filter(r => r.repL), U, T, p10, p5, sd, sdc, vDia: sd ? p10 / sd : 0, vCarga: sdc ? p5 / sdc : 0 };
}
/* Registra en el maestro a los colaboradores de contratistas que aparecen en las labores recientes (código único CT-xxxxxx si no tienen cédula) */
function sincronizarContratistas(semanas = 4) {
  const desde = addDays(IX.maxFecha || todayIso(), -7 * semanas), key = (e, n) => e + '|' + norm(n), idx = new Map();
  DB.personal.filter(esContrP).forEach(p => idx.set(key(p.empresa, p.nombre), p));
  let n = 0;
  for (const l of DB.labores) {
    if (l.f < desde || !esContratista(l.col) || norm(l.nom).split(' ').length < 2 || idx.has(key(l.col, l.nom))) continue;
    const okCed = /^\d{10}$/.test(l.ced || '') && !IX.pByCed.has(l.ced), ced = okCed ? l.ced : codigoContr(), cos = l._a === 'COSECHA';
    const p = { empresa: l.col, nomina: 'CONTRATISTA', cc: cos ? 'COSECHA' : hacBase(l.hac), cargo: cos ? 'COSECHADOR' : 'TRABAJADOR DE CAMPO', subcargo: '', cargoFinca: '', depto: l._a, contrato: 'CONTRATISTA', horas: 1, cedula: ced, nombre: norm(l.nom), sueldo: 0, genero: '', fIngresoReal: l.f, fIngreso: l.f, fSalida: '', d13: 'NO', d14: 'NO', fr: 'NO', tipoPago: '', cuenta: '', estado: 'A', origen: 'LABORES CONTRATISTA', docTipo: okCed ? 'CEDULA' : 'CODIGO', regPor: USR?.usuario || '', regTs: new Date().toISOString() };
    DB.personal.push(p); IX.pByCed.set(ced, p); idx.set(key(l.col, l.nom), p); n++;
  }
  if (n) { reindex(); audit('Colaboradores de contratistas registrados desde labores', n + ' personas'); }
  return n;
}
