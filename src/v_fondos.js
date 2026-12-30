/* =====================================================================
   FONDOS DE RESERVA: calificación de derecho del IESS (Otros ingresos y descuentos › Ingresos › Fondos de reserva; ambas nóminas)
   Tiene derecho y no solicitó acumulación → se paga en el rol (p.fr = 'SI').
   Tiene derecho y hay fecha de solicitud → se paga en la planilla del IESS (p.fr = 'NO').
   Sin derecho → la ficha no se modifica (si hoy cobra en el rol, se avisa).
   ===================================================================== */
/* Lector mínimo de Excel 97-2003 (.xls / .xlt): primera hoja, solo valores */
const LibroXls = {
  libro(buf) { // contenedor OLE2 → flujo «Workbook»
    const d = new DataView(buf), u = o => d.getUint32(o, true), SS = 1 << d.getUint16(30, true), MS = 1 << d.getUint16(32, true), LIBRE = 0xFFFFFFFA, off = s => (s + 1) * SS, fat = [], dif = [];
    for (let i = 0; i < 109; i++) dif.push(u(76 + 4 * i)); for (let s = u(68), n = 0; s < LIBRE && n++ < 1e4; s = u(off(s) + SS - 4)) for (let i = 0; i < SS / 4 - 1; i++) dif.push(u(off(s) + 4 * i));
    for (const s of dif) if (s < LIBRE) for (let i = 0; i < SS / 4; i++) fat.push(u(off(s) + 4 * i));
    const leer = (s, T, tam, pos, src) => { const L = []; for (let n = 0; s < LIBRE && n++ <= T.length; s = T[s]) L.push(src.subarray(pos(s), pos(s) + tam)); const o = new Uint8Array(sum(L, x => x.length)); let p = 0; for (const x of L) { o.set(x, p); p += x.length; } return o; };
    const all = new Uint8Array(buf), gran = s => leer(s, fat, SS, off, all), dir = gran(u(48)), dv = new DataView(dir.buffer); let raiz, wb;
    for (let o = 0; o + 128 <= dir.length; o += 128) { const n = dv.getUint16(o + 64, true); if (!n) continue; let t = ''; for (let i = 0; i < n / 2 - 1; i++) t += String.fromCharCode(dv.getUint16(o + 2 * i, true)); const e = { ini: dv.getUint32(o + 116, true), tam: dv.getUint32(o + 120, true) }; if (dir[o + 66] === 5) raiz = e; else if (/^(workbook|book)$/i.test(t)) wb = e; }
    if (!wb) throw new Error('El archivo no contiene un libro de Excel');
    if (wb.tam >= u(56)) return gran(wb.ini).subarray(0, wb.tam);
    const mf = gran(u(60)), md = new DataView(mf.buffer), mt = Array.from({ length: mf.length / 4 }, (_, i) => md.getUint32(4 * i, true)); return leer(wb.ini, mt, MS, s => s * MS, gran(raiz.ini)).subarray(0, wb.tam);
  },
  leer(buf, cual) { // cual: expresión con el nombre de la hoja; sin ella, la primera
    const b = LibroXls.libro(buf), d = new DataView(b.buffer, b.byteOffset, b.byteLength), R = []; for (let p = 0; p + 4 <= b.length;) { const t = d.getUint16(p, true), n = d.getUint16(p + 2, true); if (!t && !n) break; R.push({ t, p: p + 4, n, o: p }); p += 4 + n; }
    if (R[0]?.t !== 0x809 || d.getUint16(R[0].p, true) !== 0x600) throw new Error('Versión de Excel no admitida: guárdelo como .xlsx'); if (R.some(r => r.t === 0x2F)) throw new Error('El archivo tiene contraseña');
    const ss = [], i0 = R.findIndex(r => r.t === 0xFC);
    if (i0 >= 0) { // tabla de textos: puede seguir en registros CONTINUE, incluso a mitad de un texto
      let k = i0, p = R[k].p, fin = p + R[k].n; const sig = () => { k++; if (R[k]?.t !== 0x3C) throw new Error('Archivo incompleto'); p = R[k].p; fin = p + R[k].n; }, by = () => { if (p >= fin) sig(); return b[p++]; }, w = () => by() | by() << 8, q = () => w() + w() * 65536;
      q(); const N0 = q(); for (let i = 0; i < N0; i++) { let n = w(), f = by(); const rich = f & 8 ? w() : 0, ext = f & 4 ? q() : 0; let s = ''; while (n > 0) { if (p >= fin) { sig(); f = f & ~1 | b[p++] & 1; } s += String.fromCharCode(f & 1 ? w() : by()); n--; } for (let x = rich * 4 + ext; x > 0; x--) by(); ss.push(s); } }
    const HJ = R.filter(r => r.t === 0x85), nHoja = r => { const n = b[r.p + 6], f = b[r.p + 7]; let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(f & 1 ? d.getUint16(r.p + 8 + 2 * i, true) : b[r.p + 8 + i]); return s; }, hoja = cual ? HJ.find(r => cual.test(nHoja(r))) : HJ[0]; if (!hoja) throw new Error('No se encontró la hoja'); const ini = d.getUint32(hoja.p, true), out = [], pon = (r, c, v) => { (out[r] = out[r] || [])[c] = v; }, rk = o => { const v = d.getInt32(o, true); let x; if (v & 2) x = v >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setInt32(4, v & ~3, true); x = t.getFloat64(0, true); } return v & 1 ? x / 100 : x; };
    const txt = o => { const n = d.getUint16(o, true), f = b[o + 2]; let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(f & 1 ? d.getUint16(o + 3 + 2 * i, true) : b[o + 3 + i]); return s; }; let ult = null;
    for (const r of R) { if (r.o <= ini) continue; const p = r.p; if (r.t === 0x0A) break; const F = () => d.getUint16(p, true), C = () => d.getUint16(p + 2, true);
      if (r.t === 0xFD) pon(F(), C(), ss[d.getUint32(p + 6, true)]); else if (r.t === 0x203) pon(F(), C(), d.getFloat64(p + 6, true)); else if (r.t === 0x27E) pon(F(), C(), rk(p + 6)); else if (r.t === 0x204) pon(F(), C(), txt(p + 6));
      else if (r.t === 0xBD) { const c0 = C(), n = (r.n - 6) / 6; for (let i = 0; i < n; i++) pon(F(), c0 + i, rk(p + 6 + 6 * i)); }
      else if (r.t === 0x06) { if (d.getUint16(p + 12, true) !== 0xFFFF) pon(F(), C(), d.getFloat64(p + 6, true)); else if (b[p + 6] === 0) ult = [F(), C()]; } else if (r.t === 0x207 && ult) { pon(ult[0], ult[1], txt(p)); ult = null; } }
    return Array.from(out, x => x || []);
  }
};
/* Primera hoja de cualquier formato en que se baja o se guarda el archivo del IESS: .xls, .xlt, .xlsx, .csv o tabla HTML */
async function filasArchivo(file) {
  const buf = await file.arrayBuffer(), h = new Uint8Array(buf.slice(0, 4)); if (h[0] === 0xD0 && h[1] === 0xCF) return LibroXls.leer(buf); if (h[0] === 0x50 && h[1] === 0x4B) return (await XL.read(file)).rows;
  let t = new TextDecoder('utf-8').decode(buf); if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(buf);
  if (/<t[dr][\s>]/i.test(t)) return [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('tr')].map(r => [...r.cells].map(c => c.textContent.trim()));
  const L = t.split(/\r?\n/), c = L.find(x => /cedula|cédula/i.test(x)) || '', sep = [';', '\t', ','].sort((a, b) => c.split(b).length - c.split(a).length)[0]; return L.map(x => x.split(sep).map(y => y.trim().replace(/^"|"$/g, '')));
}
const FR_SI = v => /^(SI|OK|S|X|1|VERDADERO|TRUE)$/.test(norm(v));
/* Interpreta las columnas del archivo «Nómina de Solicitud de Acumulación de Fondos de Reserva» */
function leerFondos(rows) {
  const h = rows.findIndex(r => (r || []).some(c => /^CEDULA/.test(norm(c)))); if (h < 0) throw new Error('No se encontró la columna «Cédula». Use el archivo del IESS «Nómina de Solicitud de Acumulación de Fondos de Reserva».');
  const H = Array.from(rows[h], x => norm(x)), col = re => H.findIndex(x => re.test(x)), cC = col(/^CEDULA/), cN = col(/NOMBRE/), cF = col(/FECHA/), cP = col(/CARGO/), cS = H.findIndex(x => /SOLICITUD/.test(x) && !/FECHA/.test(x)); let cD = col(/DERECHO/); if (cD < 0) cD = H.findLastIndex((x, i) => /^TIENE/.test(x) && i !== cS && i !== cP); // el IESS entrega el título cortado: «Tiene »
  const falta = [[cF, 'Fecha de Solicitud'], [cD, 'Tiene Derecho']].filter(x => x[0] < 0).map(x => x[1]); if (falta.length) throw new Error('Falta la columna: ' + falta.join(', '));
  const cab = rows.slice(0, h).map(r => (r || []).join(' ')).join(' '), m = norm(cab).match(/APORTES DE:?\s*([A-Z]+)\s*\/\s*(\d{4})/), im = m ? MESES.findIndex(x => norm(x) === m[1]) : -1, X = new Map(), dup = new Set(), mal = [];
  for (const r of rows.slice(h + 1)) { if (!r?.length) continue; let c = String(r[cC] ?? '').trim(); if (!c) continue; if (/^\d{9}$/.test(c)) c = '0' + c; if (!/^[A-Z0-9]{6,13}$/i.test(c)) continue; const f = r[cF], sol = typeof f === 'number' ? serialToIso(Math.floor(f)) : serialToIso(f), dt = norm(r[cD]);
    if (!FR_SI(dt) && !/^(NO|N|0|FALSO|FALSE)$/.test(dt)) { mal.push(c); continue; } const x = { ced: c, nom: String(r[cN] ?? '').trim(), der: FR_SI(dt), sol, acu: !!String(f ?? '').trim() || (cS >= 0 && FR_SI(r[cS])), pend: cP >= 0 && FR_SI(r[cP]) }, y = X.get(c);
    if (y && (y.der !== x.der || y.acu !== x.acu)) dup.add(c); if (!y || (x.der && !y.der)) X.set(c, x); }
  return { filas: [...X.values()], per: im >= 0 ? mesK(+m[2], im + 1) : '', dup, mal };
}
const FR_L = { SI: 'En el rol', NO: 'Planilla IESS', SD: 'Sin derecho', PC: 'No cobra en el rol' };
const frCond = p => p.fr === 'SI' ? 'SI' : !p.frIess ? 'PC' : p.frIess.der ? 'NO' : 'SD'; // PC = aún sin calificación del IESS
function compararFondos(D) {
  const out = { cambia: [], igual: [], fuera: [], sin: [] }, en = new Set(D.filas.map(x => x.ced));
  for (const x of D.filas) { const p = IX.pByCed.get(x.ced); if (!p || !verPersona(p)) { out.fuera.push(x); continue; }
    const act = p.fr === 'SI' ? 'SI' : 'NO', nv = x.der ? (x.acu ? 'NO' : 'SI') : act, nota = [];
    if (D.dup.has(x.ced)) nota.push('Consta más de una vez con datos distintos: verifique'); if (esPasivo(p)) nota.push('Colaborador pasivo'); if (x.pend) nota.push('Tiene cargos pendientes en el IESS');
    if (!x.der && act === 'SI') nota.push('Hoy cobra en el rol y el IESS indica que no tiene derecho'); if (nv === 'SI' && !esAfiliado(p)) nota.push(`Su ficha dice ${norm(p.contrato) || 'sin contrato'}: el fondo no se paga en el rol hasta corregir el contrato`);
    const o = { p, x, act, nv, nota: nota.join(' · '), seguro: !D.dup.has(x.ced) && !esPasivo(p) }; (nv !== act || (!x.der && act === 'SI') ? out.cambia : out.igual).push(o); }
  out.sin = DB.personal.filter(p => !esPasivo(p) && !esContrP(p) && verPersona(p) && conContrato(p.contrato) && !en.has(p.cedula)); out.cambia.sort((a, b) => a.p.nombre.localeCompare(b.p.nombre)); return out;
}
async function cargarFondos(file, done) {
  if (!file) return; let D; try { D = leerFondos(await filasArchivo(file)); } catch (e) { return avisar('No se pudo leer el archivo.\n\n' + (e?.message || e)); } if (!D.filas.length) return avisar('El archivo no tiene colaboradores.');
  if (D.per && DB.config.frIess?.per > D.per && !await confirmar(`Ya se cargó la calificación de ${DB.config.frIess.per} y este archivo es de ${D.per}, más antiguo. ¿Continuar?`)) return;
  const C = compararFondos(D), T = [...C.cambia, ...C.igual], n = f => T.filter(f).length, tb = (H, f) => `<div class="tw" style="max-height:260px"><table class="t"><thead><tr>${H.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${f}</tbody></table></div>`, per = D.per ? `${MESES[+D.per.slice(5) - 1]} ${D.per.slice(0, 4)}` : 'periodo no indicado', kpi = (l, v, c = '') => `<div class="kpi ${c}"><div class="l">${l}</div><div class="v">${v}</div></div>`;
  modal(`<div id="frV"><h3>Fondos de reserva · calificación del IESS</h3><p class="sub">Aportes de ${esc(per)} · ${D.filas.length} colaboradores. Nada cambia hasta que pulse «Aplicar».</p>
   <div class="kpis">${kpi('Cobran en el rol', n(o => o.x.der && !o.x.acu), 'ok')}${kpi('Planilla IESS', n(o => o.x.der && o.x.acu))}${kpi('Sin derecho todavía', n(o => !o.x.der))}${kpi('Fichas por cambiar', C.cambia.length, C.cambia.length ? 'wa' : 'ok')}</div>
   ${C.cambia.length ? `<h4>Cambios</h4>${tb(['', 'Colaborador', 'Solicitud de acumulación', 'Condición', 'Observación'], C.cambia.map((o, i) => `<tr><td><input type="checkbox" data-fr="${i}"${o.seguro && o.nv !== o.act ? ' checked' : ''} aria-label="Cambiar ${esc(o.p.nombre)}"></td><td><b>${esc(nomP(o.p.nombre))}</b><div class="small muted">${esc(o.p.cedula)} · ${esc(o.p.nomina)} · ${esc(o.p.empresa || '')}</div></td><td>${o.x.sol ? fmtDate(o.x.sol) : o.x.acu ? 'Sí' : 'No'}</td><td>${FR_L[frCond(o.p)]} → <b>${o.x.der ? FR_L[o.nv] : FR_L.SD}</b></td><td class="wrap small c-wa">${esc(o.nota)}</td></tr>`).join(''))}` : '<p>Todas las fichas ya tienen la condición que corresponde.</p>'}
   ${C.igual.some(o => o.nota) ? `<h4 style="margin-top:12px">Sin cambio, con observación</h4>${tb(['Colaborador', 'Condición', 'Observación'], C.igual.filter(o => o.nota).map(o => `<tr><td>${esc(nomP(o.p.nombre))}</td><td>${FR_L[o.x.der ? o.nv : 'SD']}</td><td class="wrap small">${esc(o.nota)}</td></tr>`).join(''))}` : ''}
   ${C.fuera.length || D.mal.length ? `<p class="small c-wa">No se procesan ${C.fuera.length + D.mal.length}: ${esc([...C.fuera.map(x => `${x.nom || x.ced} (${IX.pByCed.has(x.ced) ? 'sin acceso' : 'no está en el sistema'})`), ...D.mal.map(c => c + ' (derecho sin SI o NO)')].join(', '))}.</p>` : ''}
   ${C.sin.length ? `<p class="small muted">Con contrato pero no constan en el archivo (se mantienen como están): ${esc(C.sin.map(p => `${nomP(p.nombre)} · ${FR_L[frCond(p)]}`).join(', '))}.</p>` : ''}
   <div class="row" style="margin-top:12px"><button class="btn pri" id="frOk"></button><button class="btn right" id="frC">Cancelar</button></div></div>`, () => {
    const B = $('#frV'), mar = () => $$('[data-fr]:checked', B).map(e => C.cambia[+e.dataset.fr]), pinta = () => { const k = mar().length; $('#frOk').textContent = k ? `Aplicar (${k} ficha${k > 1 ? 's' : ''})` : 'Guardar calificación'; }; B.onchange = pinta; pinta(); $('#frC').onclick = closeModal;
    $('#frOk').onclick = async () => { const M = mar(), ts = new Date().toISOString(); $('#frOk').disabled = true;
      if (M.length) DB.respaldoPersonal = { ts, motivo: 'antes de la calificación de fondos de reserva', personal: JSON.parse(JSON.stringify(M.map(o => o.p))) };
      for (const o of T) o.p.frIess = { per: D.per, der: o.x.der, sol: o.x.sol || '', acu: o.x.acu };
      for (const o of M) { const v = o.x.der ? o.nv : 'NO'; o.p.fr = v; audit('Fondos de reserva', `${o.p.cedula} ${o.p.nombre}: ${o.act === 'SI' ? FR_L.SI : FR_L.PC} → ${o.x.der ? FR_L[v] : FR_L.SD}${o.x.sol ? ' · solicitud ' + o.x.sol : ''}`); }
      DB.config.frIess = { per: D.per, ts, u: USR?.usuario || '', archivo: file.name, n: T.length }; audit('Calificación de fondos de reserva cargada', `${file.name} · ${per} · ${T.length} colaboradores · ${M.length} fichas actualizadas`);
      reindex(); closeModal(); await saveNow(); toast(M.length ? `Fondos de reserva: ${M.length} ficha(s) actualizada(s)` : 'Calificación guardada'); done(); };
  });
}
/* Otros ingresos y descuentos › Ingresos › Fondos de reserva (de la nómina elegida) */
const verFondos = () => verAdmin() || can('personal', 'editar'); // muestra valores del sueldo: no la ven jefes de área ni supervisores
function fondoMes(a, m) { // fondo del mes = aportable / 12, se pague en el rol o en la planilla
  const o = new Map(); try { const c = cortesDe(a).find(x => x.m === m); if (c) for (const r of calcNominaMensualSis(a, c.sIni, c.sFin)) if (r.nomina === 'OPERATIVA') o.set(r.ced, r.aport / 12); } catch (e) { console.warn('fondos', e); }
  if (verAdmin()) for (const r of calcRolesAdminSis(a, m)) o.set(r.ced, N(o.get(r.ced)) + r.aport / 12); return o;
}
function renderFondos(B) {
  const g = DB.config.frIess, ed = can('personal', 'editar'), val = fondoMes(RAD.anio, RAD.m), mes = MESES[RAD.m - 1];
  const L = DB.personal.filter(p => areasOt().includes(p.nomina) && !esPasivo(p) && !esContrP(p) && verPersona(p) && (conContrato(p.contrato) || p.frIess)).sort((a, b) => a.nombre.localeCompare(b.nombre)).map(p => { const c = frCond(p); return { p, ced: p.cedula, nom: p.nombre, c, v: c === 'SD' || c === 'PC' || !esAfiliado(p) ? 0 : r2(N(val.get(p.cedula))) }; });
  const der = x => x.p.frIess ? (x.p.frIess.der ? 'Sí' : 'No') : 'Sin calificar', obs = x => x.c === 'SI' && x.p.frIess && !x.p.frIess.der ? 'Cobra en el rol y el IESS indica sin derecho' : x.p.frIess?.der && !esAfiliado(x.p) ? 'Contrato sin afiliación: no se paga en el rol' : g && !x.p.frIess ? 'No consta en el archivo del IESS' : '';
  L.sort((a, b) => !obs(a) - !obs(b)); const T = c => v => v.filter(x => x.c === c), kpi = (l, v, d, c = '') => `<div class="kpi ${c}"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  B.innerHTML = `<div class="card noprint"><div class="row">${ed ? '<label class="btn pri" style="cursor:pointer">⬆ Cargar archivo del IESS<input type="file" id="frU" accept=".xls,.xlt,.xlsx,.xlsm,.csv" hidden></label>' : ''}<button class="btn" id="frX">Excel</button></div>
   <p class="small muted" style="margin:8px 0 0">${g ? `Última calificación: aportes de ${g.per ? MESES[+g.per.slice(5) - 1] + ' ' + g.per.slice(0, 4) : 'periodo no indicado'} · cargada el ${fmtDate(g.ts.slice(0, 10))} por ${esc(g.u)}.` : 'Aún no se ha cargado la calificación del IESS.'} Con derecho y sin solicitud de acumulación: se paga en el rol. Con fecha de solicitud: se paga en la planilla del IESS. El archivo actualiza las dos nóminas a la vez; la tabla muestra la elegida arriba.</p></div>
   <div id="frK"></div><div class="card"><h3>Validación de fondos de reserva · ${mes} ${RAD.anio}</h3><div id="frT"></div></div>`;
  let vis = L;
  tablaFiltros($('#frT'), 'fondos', [{ h: 'Nombre', f: x => nomP(x.nom) }, { h: 'Cédula', k: 'ced' }, { h: 'Nómina', f: x => nomP(x.p.nomina || '') }, { h: 'Empresa', f: x => x.p.empresa || '' }, { h: 'Derecho', f: der }, { h: 'Solicitud', f: x => x.p.frIess?.sol ? fmtDate(x.p.frIess.sol) : x.p.frIess?.acu ? 'Sí' : '' }, { h: 'Condición', fv: x => FR_L[x.c], wrap: 1, html: x => `<b>${FR_L[x.c]}</b>${obs(x) ? `<div class="small c-wa">${esc(obs(x))}</div>` : ''}` }, { h: 'Fondo del mes', k: 'v', n: 1 }], L, { h: 520, ph: 'Nombre, cédula, empresa…', busca: x => x.ced, foot: v => ['TOTAL', '', '', '', '', '', '', fmt(sum(v, x => x.v))],
    alCambiar: v => { vis = v; const k = c => T(c)(v), $s = c => money(sum(k(c), x => x.v)), ob = v.filter(x => obs(x)).length; $('#frK').innerHTML = `<div class="kpis">${kpi('Cobran en el rol', k('SI').length, $s('SI'), 'ok')}${kpi('Planilla IESS', k('NO').length, $s('NO'))}${kpi('Sin derecho todavía', k('SD').length, 'no se paga')}${k('PC').length ? kpi('Sin calificar', k('PC').length, 'no cobran en el rol') : ''}${kpi('Con observación', ob, ob ? 'primeros en la tabla' : 'ninguna', ob ? 'wa' : 'ok')}</div>`; } });
  if (ed) $('#frU').onchange = e => { const f = e.target.files[0]; e.target.value = ''; cargarFondos(f, reArea); };
  $('#frX').onclick = () => XL.write(`FONDOS DE RESERVA ${mesK(RAD.anio, RAD.m)}.xlsx`, [{ name: 'FONDOS DE RESERVA', rows: [['CEDULA', 'NOMBRES', 'NOMINA', 'EMPRESA', 'CONTRATO', 'FECHA CONTRATO', 'DERECHO IESS', 'FECHA SOLICITUD', 'CONDICION', 'FONDO DEL MES', 'OBSERVACION'], ...vis.map(x => [x.ced, x.nom, x.p.nomina, x.p.empresa, x.p.contrato, fmtDate(fechaContrato(x.p)), der(x), x.p.frIess?.sol ? fmtDate(x.p.frIess.sol) : '', FR_L[x.c], x.v, obs(x)])], widths: [12, 36, 16, 14, 22, 13, 13, 14, 18, 12, 44] }]);
}
