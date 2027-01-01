const DEMO = /*__DEMO__*/false;
/* el propietario de la página en Claude entra directo como administrador; si aún no existe un administrador, se crea solo */
function adminPropietario() {
  let a = DB.usuarios.find(u => u.propietario && estadoUsuario(u).ok) || DB.usuarios.find(u => u.perfil === 'ADMIN' && estadoUsuario(u).ok);
  if (a) return a;
  const act = DB.personal.filter(p => !esPasivo(p));
  const p = act.find(x => /ANALISTA_NOMINA_X/.test(x.nombre)) || act.find(x => x.nomina === 'ADMINISTRATIVA' && /HUMAN|NOMINA|RRHH/.test(norm((x.cargo || '') + ' ' + (x.cc || '')))) || act.find(x => x.nomina === 'ADMINISTRATIVA') || act[0];
  if (!p) return null;
  a = { id: 'U' + Date.now(), usuario: 'administrador', cedula: p.cedula, nombre: p.nombre, perfil: 'ADMIN', sectores: [], haciendas: [], ccEmp: [], activo: true, propietario: true, salt: randStr(12), creado: new Date().toISOString(), creadoPor: 'propietario' };
  a.hash = hashPwd(randStr(16), a.salt); DB.usuarios.push(a); audit('Administrador creado automáticamente', 'cuenta propietaria en Claude · ' + p.nombre); save(); return a;
}
/* =====================================================================
   Parámetros · Datos (consulta, importación, exportación, respaldo) · App
   ===================================================================== */
function editGrid(rows, fields, o = {}) {
  return `<div class="tw" style="max-height:${o.h || 560}px"><table class="t"><thead><tr>${fields.map(f => `<th class="${f.type === 'n' ? 'n' : ''}">${esc(f.h)}</th>`).join('')}${o.del ? '<th></th>' : ''}</tr></thead><tbody>
  ${rows.map((r, i) => `<tr>${fields.map(f => { const v = f.get ? f.get(r) : r[f.k]; return f.ro ? `<td class="${f.type === 'n' ? 'n' : ''}">${f.type === 'n' ? fmt(v, f.d ?? 4) : esc(v)}</td>` : `<td><input data-i="${i}" data-k="${f.k}" data-t="${f.type || 's'}" ${f.type === 'n' ? `type="number" step="any" style="width:${f.w || 90}px"` : `type="text" style="width:${f.w || 140}px"`} value="${esc(v ?? '')}"></td>`; }).join('')}${o.del ? `<td><button class="btn sm dan" data-di="${i}">✕</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function bindGrid(root, rows, onChange, onDel) {
  $$('input[data-i]', root).forEach(inp => inp.onchange = () => { const r = rows[+inp.dataset.i], k = inp.dataset.k; const v = inp.dataset.t === 'n' ? N(inp.value) : inp.value; if (k.includes('.')) { const [a, b] = k.split('.'); r[a][b] = v; } else r[k] = v; onChange && onChange(r, k); });
  $$('[data-di]', root).forEach(b => b.onclick = async () => { if (!await confirmar('¿Eliminar la fila?')) return; rows.splice(+b.dataset.di, 1); onDel && onDel(); });
}
const PR = { tab: 'gen', hac: '' };
/* Celda «Representante(s) legal(es)»: sociedad = gerente general y presidente; persona natural = su titular */
function repsCelda(e, i) {
  const r = repsDe(e.cod), nom = c => IX.pByCed.get(c)?.nombre || '';
  if (e.tipo !== 'SOCIEDAD') return `<div class="small"><b>${esc(r.titular ? nom(r.titular) || e.razon : '—')}</b></div><div class="small muted" style="white-space:normal;max-width:270px">Titular · único representante (automático por su RUC / cédula)</div>`;
  const f = k => `<label class="f" style="margin-bottom:4px">${REP_CARGO[k]}<input type="text" data-rep="${i}|${k}" list="rlDl" value="${esc(r[k] ? r[k] + (nom(r[k]) ? ' · ' + nom(r[k]) : '') : '')}" placeholder="cédula o nombre" style="width:330px;font-size:12px"></label>`;
  return f('gerente') + f('presidente') + (r.completo ? '' : `<div class="small c-wa" style="white-space:normal;max-width:270px">${r.gerente || r.presidente ? 'Falta registrar uno' : 'Sin registrar'}: mientras tanto se evalúa por el cargo de la ficha</div>`);
}
function renderParametros(host) {
  PR._last = host || null;
  const tabs = [['gen', 'Configuración'], ['mc', 'Matriz de cargos'], ['rub', 'Rubros de nómina'], ['mlot', 'Lotes y áreas de producción'], ['fla', 'Esquema autorizado (FLA)'], ['prog', 'Programa de campo'], ['lc', 'Labores por cargo'], ['adm', 'Administradores por sector'], ['tc', 'Tarifario campo'], ['tco', 'Tarifario contratista'], ['cal', 'Calendario'], ['cortes', 'Calendario de pagos']];
  $$('#prBody').forEach(e => e.remove()); // evita dos #prBody (Parámetros y Configuración de campo)
  if (host) { const vp = $('#v-param'); if (vp) vp.innerHTML = ''; PR.tab = host.tab; $(host.el).innerHTML = '<div id="prBody"></div>'; }
  else { if (PR.tab === 'lot') PR.tab = 'mlot'; // la asignación de responsables por lote está en Campo › Asignación de lotes
  $('#v-param').innerHTML = `<h1 class="vt">Parámetros del sistema</h1><p class="vs">Tarifarios, esquemas autorizados y reglas de cálculo. Los cambios se aplican a los nuevos registros y a todos los cálculos de cumplimiento y nómina.</p>
  <div class="tabs2">${tabs.map(([k, l]) => `<button data-t="${k}" class="${PR.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="card" id="prBody"></div>`;
  $$('#v-param [data-t]').forEach(b => b.onclick = () => { PR.tab = b.dataset.t; renderParametros(PR._last); });
  }
  const B = $('#prBody'), done = () => { reindex(); audit('Parámetro modificado', PR.tab); save(); toast('Parámetro actualizado'); };
  if (PR.tab === 'cortes') return renderCortesParam(B);
  if (PR.tab === 'adm') return renderAdminLotes(B, done);
  if (PR.tab === 'rub') return renderRubrosParam(B, done);
  if (PR.tab === 'mc') return renderMatrizCargosParam(B);
  if (PR.tab === 'mlot') return renderMatrizLotes(B, done);
  if (PR.tab === 'gen') {
    const C = DB.config, F = [['empresa', 'Empresa (encabezado de roles)', 's'], ['sbu', 'Salario básico unificado (SBU)', 'n'], ['valorDiaGanado', 'Valor por día ganado (fin de semana)', 'n'], ['ganados5', 'Días ganados si trabaja ≥ 5 días', 'n'], ['ganados4', 'Días ganados si trabaja 4 días', 'n'], ['iess', 'Aporte personal IESS (fracción)', 'n'], ['iessDirectivo', 'Aporte IESS gerente/presidente', 'n'], ['diasMesCompleto', 'Días trabajados para mes completo (30)', 'n'], ['racimosPersonaDia', 'Racimos por persona/día (cosecha autorizada)', 'n'], ['integral', 'Integral por persona ($/día)', 'n'], ['tarifaCosechaContratista', 'Tarifa racimo contratista ($)', 'n'], ['bonoCosechaFinde', 'Bono cosecha sáb/dom ($)', 'n'], ['inicioAprob', 'Inicio del flujo de aprobación (AAAA-MM-DD)', 's']];
    B.innerHTML = `<h3>Reglas de cálculo</h3><div class="fgrid">${F.map(([k, l, t]) => `<label class="f">${l}<input type="${t === 'n' ? 'number' : 'text'}" step="any" data-k="${k}" value="${esc(C[k])}"></label>`).join('')}
    <label class="f">Semáforo verde desde<input type="number" step="0.01" data-s="semVerde.0" value="${C.semVerde[0]}"></label><label class="f">Semáforo verde hasta<input type="number" step="0.01" data-s="semVerde.1" value="${C.semVerde[1]}"></label>
    <label class="f">Semáforo amarillo desde<input type="number" step="0.01" data-s="semAmarillo.0" value="${C.semAmarillo[0]}"></label><label class="f">Semáforo amarillo hasta<input type="number" step="0.01" data-s="semAmarillo.1" value="${C.semAmarillo[1]}"></label></div>
    ${condNominaHTML()}
    <h3 style="margin-top:16px">Empresas del grupo</h3><p class="sub">Registro general de cada empresa y su aplicación en el sistema. <b>Activa</b>: opera en personal, nómina y reportes · <b>Histórica</b>: sin personal actual, se mantiene en historial, nóminas cerradas y reportes · <b>No aplica</b>: solo registrada. Empleador doméstico se registra con la cédula (10 dígitos); sociedades y personas naturales con RUC de 13 dígitos (001).</p>
    <div class="tw"><table class="t"><thead><tr><th>Código en el sistema</th><th>Logo (formularios)</th><th>Razón social / nombre</th><th>RUC / cédula</th><th>Tipo de empleador</th><th>Aplicación en el sistema</th><th>Se contabiliza en</th><th>Representante(s) legal(es)</th><th class="n">Personal activo</th><th></th></tr></thead><tbody>
    ${empresasGrupo().map((e, i) => { const v = empValidaRuc(e), n = DB.personal.filter(p => p.empresa === e.cod && !esPasivo(p)).length; return `<tr><td><b>${esc(e.cod)}</b></td><td><div class="row" style="gap:6px;flex-wrap:nowrap">${e.logo || e.cod === 'FRUTESCA' ? `<img src="${e.logo || LOGO_SOL}" alt="Logo de ${esc(e.cod)}" style="height:34px;max-width:80px;object-fit:contain;background:#fff">` : ''}<label class="btn sm">${e.logo || e.cod === 'FRUTESCA' ? 'Cambiar' : 'Subir logo'}<input type="file" accept="image/png,image/jpeg,image/webp" data-egl="${i}" hidden></label></div></td><td><input type="text" data-eg="${i}" data-f="razon" value="${esc(e.razon)}" style="width:170px"></td><td><input type="text" data-eg="${i}" data-f="ruc" value="${esc(e.ruc)}" maxlength="13" style="width:130px">${v ? `<div class="small c-wa">${esc(v)}</div>` : ''}</td><td><select data-eg="${i}" data-f="tipo">${opts(EMP_TIPOS, e.tipo)}</select></td><td><select data-eg="${i}" data-f="estado">${opts(EMP_ESTADOS, e.estado)}</select></td><td><select data-eg="${i}" data-f="contableEn">${opts(empresasGrupo().filter(x => x.cod !== e.cod).map(x => x.cod), e.contableEn, '(la misma)')}</select></td><td>${repsCelda(e, i)}</td><td class="n">${n}</td><td>${n ? '' : `<button class="btn sm" data-egd="${i}">Quitar</button>`}</td></tr>`; }).join('')}
    </tbody></table></div><datalist id="rlDl">${DB.personal.filter(p => !esPasivo(p)).map(p => `<option value="${esc(p.cedula)} · ${esc(p.nombre)}">`).join('')}</datalist>
    <p class="small muted"><b>Representantes legales.</b> Sociedades: gerente general y presidente. Personas naturales y empleadores domésticos: solo su titular. Con este registro el sistema calcula solo: en la empresa que representan no perciben décimos ni utilidades, no constan en el estudio actuarial y aportan al IESS con la tasa de directivos (${fmt((C.iessDirectivo || 0.176) * 100, 2)} %). Si están afiliados en otra empresa del grupo, ahí se calculan como cualquier trabajador.</p>
    <div class="row" style="margin-top:8px;gap:6px;align-items:flex-end"><label class="f">Código nuevo<input type="text" id="egCod" placeholder="Ej. NUEVA EMPRESA"></label><label class="f">RUC / cédula<input type="text" id="egRuc" maxlength="13"></label><label class="f">Tipo<select id="egTipo">${opts(EMP_TIPOS, 'SOCIEDAD')}</select></label><button class="btn pri" id="egAdd">＋ Incorporar empresa</button></div>
    <h3 style="margin-top:16px">Cuadrillas / empresas</h3><p class="sub">Use el prefijo CONTRATISTA para que se liquiden con tarifario de contratista y no entren al rol.</p><textarea id="prCu">${esc(DB.cuadrillas.join('\n'))}</textarea>`;
    $$('#prBody [data-k]').forEach(i => i.onchange = () => { C[i.dataset.k] = i.type === 'number' ? N(i.value) : i.value; done(); });
    $$('#prBody [data-s]').forEach(i => i.onchange = () => { const [a, b] = i.dataset.s.split('.'); C[a][+b] = N(i.value); done(); });
    condNominaBind(B, done);
    const egSet = () => { if (!Array.isArray(C.empresasGrupo) || !C.empresasGrupo.length) C.empresasGrupo = JSON.parse(JSON.stringify(EMP_DEF)); return C.empresasGrupo; };
    $$('#prBody [data-eg]').forEach(i => i.onchange = () => { const L = egSet(), e = L[+i.dataset.eg]; const v = i.dataset.f === 'ruc' ? i.value.replace(/\D/g, '') : i.value; e[i.dataset.f] = v; const m = i.dataset.f === 'ruc' ? empValidaRuc(e) : ''; if (m) toast(m); audit('Empresa del grupo modificada', `${e.cod} · ${i.dataset.f}: ${v}`); done(); renderParametros(PR._last); });
    $$('#prBody [data-egl]').forEach(x => x.onchange = async () => { const f = x.files[0]; if (!f) return; try { const e = egSet()[+x.dataset.egl]; e.logo = await leerLogo(f); audit('Logo de empresa', e.cod); done(); renderParametros(PR._last); } catch (er) { avisar('No se pudo leer la imagen. Use un archivo PNG o JPG.'); } });
    $$('#prBody [data-egd]').forEach(b => b.onclick = async () => { const L = egSet(), e = L[+b.dataset.egd]; if (!await confirmar(`¿Quitar ${e.cod} del registro de empresas?`)) return; L.splice(+b.dataset.egd, 1); audit('Empresa del grupo quitada', e.cod); done(); renderParametros(PR._last); });
    $$('#prBody [data-rep]').forEach(x => x.onchange = () => { const [i, k] = x.dataset.rep.split('|'), v = x.value.trim(), nom = REP_CARGO[k].toLowerCase(), volver = m => { toast(m); renderParametros(PR._last); };
      const ced = !v ? '' : (v.match(/^\d{10}/) || [])[0] || DB.personal.find(p => norm(p.nombre) === norm(v))?.cedula; if (v && (!ced || (!IX.pByCed.get(ced) && !cedulaValida(ced)))) return volver('Elija un colaborador de la lista o escriba una cédula válida');
      const act = repsDe(empresasGrupo()[+i].cod), otro = k === 'gerente' ? 'presidente' : 'gerente'; if (ced && act[otro] === ced) return volver('Ya está registrado como ' + REP_CARGO[otro].toLowerCase());
      const e = egSet()[+i]; e.gerente = act.gerente || ''; e.presidente = act.presidente || ''; e[k] = ced; audit('Representante legal', `${e.cod} · ${nom}: ${ced ? ced + ' ' + (IX.pByCed.get(ced)?.nombre || '') : 'sin registrar'}`); done(); renderParametros(PR._last); });
    $('#egAdd').onclick = () => { const L = egSet(), cod = norm($('#egCod').value), ruc = $('#egRuc').value.replace(/\D/g, ''), tipo = $('#egTipo').value; if (!cod) return toast('Indique el código de la empresa'); if (L.some(e => e.cod === cod)) return toast('Esa empresa ya está registrada'); const e = { cod, razon: cod, ruc, tipo, estado: 'ACTIVA', contableEn: '' }, m = empValidaRuc(e); if (m) return toast(m); L.push(e); audit('Empresa del grupo incorporada', `${cod} · ${ruc} · ${tipo}`); done(); renderParametros(PR._last); };
    $('#prCu').onchange = e => { DB.cuadrillas = uniq(e.target.value.split('\n').map(norm).filter(Boolean)); done(); };
  } else if (PR.tab === 'tc' || PR.tab === 'tco') {
    const rows = PR.tab === 'tc' ? DB.tarCampo : DB.tarContr;
    const F = [{k: 'cod', h: 'Código', w: 70}, {k: 'labor', h: 'Nombre labor', w: 320}, {k: 'grupo', h: 'Sub-grupo', w: 130}, {k: 'cc', h: 'CC', w: 50}, {k: 'cuenta', h: 'Cuenta principal', w: 150}, {k: 'unidad', h: 'Unidad', w: 70}, {k: 'jornal', h: 'Jornal / tarifa', type: 'n'}, {k: 'integral', h: 'Integral', type: 'n'}, {k: 'diario', h: 'S. diario', type: 'n', ro: 1, get: r => N(r.jornal) + N(r.integral)}, {k: 'status', h: 'Status', w: 80}];
    B.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn pri" id="tAdd">+ Nueva labor</button><button class="btn" id="tXls">Exportar</button><span class="small muted">${rows.length} labores. El área se deduce del código: CO = cosecha, EM = empaque, CI = novedades, resto = campo.</span></div>${editGrid(rows, F, {del: 1, h: 600})}`;
    bindGrid(B, rows, (r, k) => { if (k === 'jornal' || k === 'integral') r.diario = N(r.jornal) + N(r.integral); if (k === 'cod') r.cod = norm(r.cod); done(); }, () => { done(); renderParametros(PR._last); });
    $('#tAdd').onclick = () => { rows.unshift({ cod: 'NUEVO', contab: '', grupo: '', cc: '', labor: 'Nueva labor', status: 'activo', cuenta: 'Labores de Campo', subgrupo: '', unidad: 'JORNAL', jornal: 15.43, integral: 6.267, diario: 21.697 }); done(); renderParametros(PR._last); };
    $('#tXls').onclick = () => XL.write(PR.tab === 'tc' ? 'TARIFARIO CAMPO.xlsx' : 'TARIFARIO CONTRATISTA.xlsx', [{ name: 'Hoja1', rows: [['Cod.', 'Cod Contab.', 'SUB-GRUPO', 'CC', 'Nombre Labor', 'STATUS', 'Cuenta Principal', 'UNID', 'JORNAL', 'INTEGRAL', 'S. DIARIO'], ...rows.map(t => [t.cod, t.contab, t.grupo, t.cc, t.labor, t.status, t.cuenta, t.unidad, t.jornal, t.integral, N(t.jornal) + N(t.integral)])], widths: [8, 8, 18, 6, 50] }]);
  } else if (PR.tab === 'emp') {
    const T = DB.empAut;
    B.innerHTML = `<h3>Personal autorizado de empaque por rango de cajas</h3><p class="sub">Se usa la columna del primer rango mayor o igual a las cajas procesadas. Grupos: ESPECIALISTA (pago + adicional), PROCESO (reparto del costo por caja), PATIO (jornal fijo).</p>
    <div class="tw"><table class="t"><thead><tr><th>Código</th><th>Labor</th><th>Grupo</th>${T.cajas.map((c, i) => `<th class="n"><input type="number" class="eaC" data-ci="${i}" value="${c}" style="width:64px"></th>`).join('')}<th class="n">Jornal patio</th></tr></thead><tbody>
    ${T.filas.map((f, fi) => `<tr><td>${f.cod}</td><td>${esc(f.labor)}</td><td><select class="eaG" data-fi="${fi}">${opts(['ESPECIALISTA', 'PROCESO', 'PATIO'], f.grupo)}</select></td>${f.req.map((v, i) => `<td class="n"><input type="number" step="any" class="eaV" data-fi="${fi}" data-ci="${i}" value="${r2(v)}" style="width:60px"></td>`).join('')}<td class="n"><input type="number" step="any" class="eaJ" data-fi="${fi}" value="${f.jornal ?? ''}" style="width:70px"></td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="3">TOTAL</td>${T.cajas.map((c, i) => `<td class="n">${fmt(sum(T.filas, f => f.req[i]), 1)}</td>`).join('')}<td></td></tr></tfoot></table></div>`;
    $$('.eaC').forEach(i => i.onchange = () => { T.cajas[+i.dataset.ci] = N(i.value); done(); });
    $$('.eaV').forEach(i => i.onchange = () => { T.filas[+i.dataset.fi].req[+i.dataset.ci] = N(i.value); done(); renderParametros(PR._last); });
    $$('.eaG').forEach(i => i.onchange = () => { T.filas[+i.dataset.fi].grupo = i.value; done(); });
    $$('.eaJ').forEach(i => i.onchange = () => { T.filas[+i.dataset.fi].jornal = i.value === '' ? null : N(i.value); done(); });
  } else if (PR.tab === 'fla') {
    const F = [{k: 'sector', h: 'Zona', ro: 1, get: r => zonaTxt(r.sector)}, {k: 'hacienda', h: 'Hacienda', w: 150}, {k: 'ha', h: 'Hectáreas', type: 'n', w: 80}, ...CARGOS.map(c => ({k: 'cargos.' + c, h: c, type: 'n', w: 60, get: r => r.cargos[c]})), {k: 'tot', h: 'Total', ro: 1, type: 'n', d: 0, get: r => sum(CARGOS, c => r.cargos[c])}, {k: 'pha', h: 'Pers/ha', ro: 1, type: 'n', d: 3, get: r => r.ha ? sum(CARGOS, c => r.cargos[c]) / r.ha : 0}, {k: 'admin', h: 'Admin.', type: 'n', w: 55}, {k: 'bodeguero', h: 'Bodeg.', type: 'n', w: 55}];
    B.innerHTML = `<h3>Fuerza laboral autorizada (FLA) por hacienda y cargo</h3><p class="sub">Personas autorizadas por día. Referencia: deshojador ≈ ha/14 y lotero ≈ ha/7.</p><div class="row" style="margin-bottom:10px"><button class="btn" id="flaAdd">+ Hacienda</button></div>${editGrid(DB.fla, F, {del: 1})}
    <p class="small">Total autorizado: <b>${fmt0(sum(DB.fla, f => sum(CARGOS, c => f.cargos[c])))}</b> personas en ${fmt(sum(DB.fla, f => f.ha))} ha.</p>`;
    bindGrid(B, DB.fla, () => { done(); }, () => { done(); renderParametros(PR._last); });
    $('#flaAdd').onclick = async () => { const n = await pedir('Nombre de la hacienda:'); if (!n) return; DB.fla.push({ sector: 'ZONA I', hacienda: norm(n), ha: 0, cargos: Object.fromEntries(CARGOS.map(c => [c, 0])), admin: 0, bodeguero: 0 }); done(); renderParametros(PR._last); };
  } else if (PR.tab === 'prog') {
    DB.config.progCampo = DB.config.progCampo || {}; DB.config.empresaHac = DB.config.empresaHac || {};
    const labs = DB.tarCampo.filter(t => areaDe(t.cod) === 'CAMPO');
    B.innerHTML = `<h3>Programa de trabajo diario de campo</h3><p class="sub">Con estos parámetros el sistema arma la plantilla diaria de cada hacienda: labor que se propone a cada cargo y hectareaje sugerido por persona = hectáreas de sus lotes a cargo (o hectáreas de la hacienda ÷ personal autorizado) ÷ ciclo en días laborables, sin pasar del máximo diario. Ciclo 0 = labor por jornal (cantidad 1).</p>
    <table class="t"><thead><tr><th>Cargo</th><th>Labor que se propone</th><th class="n">Ciclo (días laborables)</th><th class="n">Máximo ha por persona/día</th><th>Ejemplo · Fruta de Pan</th></tr></thead><tbody>
    ${CARGOS.map(c => { const g = progCfg(c), f = IX.fla.get('FRUTA DE PAN'), aut = N(f?.cargos[c]); const ej = g.ciclo && aut ? Math.min(f.ha / aut / g.ciclo, g.max || 99) : null; return `<tr><td><b>${esc(c)}</b></td><td><select class="pgC" data-c="${esc(c)}" style="max-width:340px">${opt('', '— sin labor por defecto —', !g.cod)}${labs.map(t => opt(t.cod, t.cod + ' · ' + t.labor + ' (' + t.unidad + ')', t.cod === g.cod)).join('')}</select></td><td class="n"><input type="number" min="0" class="pgK" data-c="${esc(c)}" data-k="ciclo" value="${g.ciclo}"></td><td class="n"><input type="number" min="0" step="0.1" class="pgK" data-c="${esc(c)}" data-k="max" value="${g.max}"></td><td class="small muted">${ej != null ? `${fmt(f.ha / aut, 1)} ha por persona ÷ ${g.ciclo} = <b>${fmt(ej, 2)} ha/día</b>` : 'por jornal'}</td></tr>`; }).join('')}</tbody></table>
    <h3 style="margin-top:16px">Empresa que reporta cada hacienda</h3><p class="sub">Se selecciona automáticamente al elegir la hacienda en el ingreso de campo.</p>
    <table class="t" style="max-width:520px"><thead><tr><th>Hacienda</th><th>Empresa</th></tr></thead><tbody>${IX.haciendas.map(h => `<tr><td>${esc(h)}</td><td><select class="pgE" data-h="${esc(h)}">${opts(['VIESFRUT', 'FRUTESCA'], empresaDeHac(h))}</select></td></tr>`).join('')}</tbody></table>
    <h3 style="margin-top:16px">Administradores de finca</h3><p class="sub">El administrador a cargo se toma del usuario con perfil “Jefe de área · Campo” asignado a la hacienda (Accesos y seguridad); si no hay, del listado de personal (cargo Administrador en esa hacienda).</p>
    <table class="t" style="max-width:720px"><thead><tr><th>Hacienda</th><th>Administrador</th><th>Origen</th></tr></thead><tbody>${IX.haciendas.map(h => { const a = adminCampo(h); return `<tr><td>${esc(h)}</td><td>${esc(a?.p?.nombre || '—')}</td><td class="small muted">${a ? (a.fuente === 'listado' ? 'listado de personal' : 'usuario del sistema') : 'sin asignar'}</td></tr>`; }).join('')}</tbody></table>`;
    { PR.frF = PR.frF || todayIso(); const woP = opInfo(PR.frF), colsP = COL_LOTE.filter(c => c !== 'DESTALLADOR' || DB.config.destalleSeparado), rrP = () => renderParametros(PR._last);
      B.insertAdjacentHTML('beforeend', `<h3 style="margin-top:16px">Frecuencia de cada labor y condición de pago</h3><p class="sub">Aquí se modifican; en Campo (Asignación de lotes) se muestran solo como consulta.</p>` + frecCondHTML(woP, esAdminSis() || can('param', 'editar'), colsP));
      B.querySelector('#frPrev').onclick = () => { PR.frF = addDays(PR.frF, -7); rrP(); }; B.querySelector('#frNext').onclick = () => { PR.frF = addDays(PR.frF, 7); rrP(); };
      bindFrecCond(woP, rrP); }
    const setP = (c, k, v) => { DB.config.progCampo[c] = { ...(DB.config.progCampo[c] || {}), [k]: v }; done(); renderParametros(PR._last); };
    $$('.pgC').forEach(i => i.onchange = () => setP(i.dataset.c, 'cod', i.value));
    $$('.pgK').forEach(i => i.onchange = () => setP(i.dataset.c, i.dataset.k, N(i.value)));
    $$('.pgE').forEach(i => i.onchange = () => { DB.config.empresaHac[i.dataset.h] = i.value; done(); });
  } else if (PR.tab === 'lc') {
    const ed = can('param', 'editar'), T = [...(DB.tarCampo || [])].sort((a, b) => String(a.labor).localeCompare(String(b.labor))), U = c => String(c || '').toUpperCase();
    const CG = uniq([...cargosArea('CAMPO').filter(r => r.c === 'TRABAJADOR DE CAMPO' || r.c === 'TRABAJADOR DE COSECHA').map(r => r.s), ...(DB.laboresCargo || []).map(x => x.cargo)].filter(Boolean)).sort();
    const optLab = v => '<option value="">— labor del tarifario —</option>' + T.map(t => `<option value="${esc(t.cod)}"${U(t.cod) === U(v) ? ' selected' : ''}>${esc(t.cod)} · ${esc(t.labor)}</option>`).join('');
    const optCar = v => CG.map(c => `<option${c === v ? ' selected' : ''}>${esc(c)}</option>`).join('');
    const L = (DB.laboresCargo || []).map((x, i) => ({ x, i })).sort((a, b) => String(a.x.cargo).localeCompare(String(b.x.cargo)) || String(a.x.labor).localeCompare(String(b.x.labor)));
    const st = DB.config.lcEstandar, sep = !!DB.config.destalleSeparado;
    B.innerHTML = `<h3>Labores asignadas por cargo</h3><p class="sub">Define qué labores realiza cada cargo de campo. Se usan al ingresar labores, en la asignación por lote y para contar a un colaborador sin cargo en el listado. Cambie el cargo de una labor en la lista o asigne una labor nueva con su cargo.</p>
     <div class="row" style="margin-bottom:10px;align-items:flex-end"><label class="f w2">Destalle<select id="lcDest" ${ed ? '' : 'disabled'}><option value="0"${sep ? '' : ' selected'}>Lo realiza el DESHOJADOR del lote (otra labor del deshojador)</option><option value="1"${sep ? ' selected' : ''}>Responsable de destalle aparte en cada lote</option></select></label>${ed ? '<button class="btn" id="lcStd" title="Labores culturales: enfunde, ensunche, deshoje, desvío de hijos, destalle, selección, control químico, deschante, riego, precalibrado y cosecha">Aplicar asignación estándar</button>' : ''}</div>
     ${st?.pend?.length ? `<div class="warnbox small" style="margin-bottom:10px">Labores de la asignación estándar que no se encontraron en el tarifario de campo: <b>${st.pend.map(esc).join(', ')}</b>. Asígnelas abajo eligiendo la labor equivalente del tarifario.</div>` : ''}
     ${ed ? `<div class="row" style="margin-bottom:10px;align-items:flex-end"><label class="f w2">Labor<select id="lcNL">${optLab('')}</select></label><label class="f">Cargo<select id="lcNC">${optCar('LOTERO')}</select></label><button class="btn pri" id="lcAdd">+ Asignar labor</button></div>` : ''}
     <div class="tw" style="max-height:560px"><table class="t"><thead><tr><th>Cargo</th><th>Código</th><th>Labor</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${L.map(({ x, i }) => `<tr><td>${ed ? `<select data-lcc="${i}">${optCar(x.cargo)}</select>` : esc(x.cargo)}</td><td>${esc(x.cod)}</td><td>${esc(IX.tar.get(U(x.cod))?.labor || x.labor || '')}${x.cod && !IX.tar.get(U(x.cod)) ? ' <span class="pill wa">no está en el tarifario</span>' : ''}</td>${ed ? `<td><button class="btn sm dan" data-lcd="${i}" title="Quitar la labor de este cargo">✕</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    if (ed) {
      $('#lcDest').onchange = e => { DB.config.destalleSeparado = e.target.value === '1'; done(); renderParametros(PR._last); };
      $('#lcStd').onclick = async () => { if (!await confirmar('¿Aplicar la asignación estándar de labores por cargo? Las 13 labores culturales quedan con el cargo indicado (deshoje, desvío de hijos y destalle al DESHOJADOR; precalibrado y cosecha al LOTERO POLIVALENTE, etc.).')) return; const r = aplicarLcEstandar(); done(); toast(`${r.ok.length} labores asignadas${r.pend.length ? ' · ' + r.pend.length + ' sin encontrar en el tarifario' : ''}`); renderParametros(PR._last); };
      $('#lcAdd').onclick = () => { const cod = U($('#lcNL').value), cargo = $('#lcNC').value; if (!cod) return toast('Elija la labor del tarifario'); DB.laboresCargo = DB.laboresCargo || []; if (DB.laboresCargo.some(x => U(x.cod) === cod && x.cargo === cargo)) return toast('Esa labor ya está asignada a ' + cargo); DB.laboresCargo.push({ cod, labor: IX.tar.get(cod)?.labor || '', cargo }); done(); renderParametros(PR._last); };
      $$('[data-lcc]').forEach(s => s.onchange = () => { DB.laboresCargo[+s.dataset.lcc].cargo = s.value; done(); renderParametros(PR._last); });
      $$('[data-lcd]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Quitar esta labor del cargo?')) return; DB.laboresCargo.splice(+b.dataset.lcd, 1); done(); renderParametros(PR._last); });
    }
  } else if (PR.tab === 'lot') {
    if (!PR.hac) PR.hac = IX.haciendas[0];
    const rows = DB.lotes.filter(l => l.hacienda === PR.hac);
    const asig = ['LOTERO', 'DESHOJADOR', 'DESTALLADOR', 'REGADOR', 'CONTROLADOR DE MALEZA', 'SELECTOR', 'DESCHANTADOR'].filter(c => c !== 'DESTALLADOR' || DB.config.destalleSeparado);
    B.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="f">Hacienda<select id="loH">${opts(IX.haciendas, PR.hac)}</select></label><button class="btn" id="loAdd">+ Lote</button><span class="small muted">${rows.length} lotes · ${fmt(sum(rows, l => l.ha))} ha</span></div>
    ${editGrid(rows, [{k: 'sector', h: 'Zona', ro: 1}, {k: 'area', h: 'Sector', ro: 1, get: r => sectorLoteDe(r)}, {k: 'lote', h: 'Lote', w: 50}, {k: 'ha', h: 'Ha', type: 'n', w: 70}, ...asig.map(a => ({k: a, h: a, w: 210}))], {del: 1, h: 600})}<datalist id="dlNom">${DB.personal.map(p => `<option value="${esc(p.nombre)}">`).join('')}</datalist>`;
    $$('#prBody input[type=text]').forEach(i => { if (asig.includes(i.dataset.k)) i.setAttribute('list', 'dlNom'); });
    bindGrid(B, rows, () => done(), () => { DB.lotes = DB.lotes.filter(l => l.hacienda !== PR.hac).concat(rows); done(); renderParametros(PR._last); });
    $('#loH').onchange = e => { PR.hac = e.target.value; renderParametros(PR._last); };
    $('#loAdd').onclick = () => { DB.lotes.push({ sector: sectorDe(PR.hac), hacienda: PR.hac, area: 'A', lote: String(rows.length + 1), ha: 0 }); done(); renderParametros(PR._last); };
  } else if (PR.tab === 'cal') {
    B.innerHTML = `<h3>Calendario operativo</h3><p class="sub">Semanas de lunes a domingo; 13 periodos de 4 semanas (el periodo 13 absorbe la semana 53).</p>${editGrid(DB.calendario, [{k: 'anio', h: 'Año operativo', type: 'n', w: 80}, {k: 'inicio', h: 'Inicio semana 1 (AAAA-MM-DD)', w: 120}, {k: 'fin', h: 'Fin del año', w: 120}, {k: 'semanas', h: '# semanas', type: 'n', w: 60}])}`;
    bindGrid(B, DB.calendario, () => { _opCache.clear(); done(); });
  }
}

/* ---------------- DATOS Y REPORTES ---------------- */
const DT = { area: '', hac: '', cod: '', col: '', q: '' };
const COLS21 = ['Fecha', 'Columna', 'Cédula', 'Nombre Trabajador', 'Código', 'Nombre Labor', 'Cantidad', 'Racimo', 'Ratio', 'Cajas cosecha', 'Unidad', 'Valor Unitario', 'Total', 'Tipo', 'Cuenta Principal', 'Sub grupo', 'Día', 'Semana', 'Hacienda', 'Estatus', 'Lote', 'Observación'];
const row21 = l => [serialDate(l.f), l.col, l.ced, l.nom, l.cod, l.lab, r2x(l.cant, 4), l.rac || '', l.ratio || '', l.cajas ? r2x(l.cajas, 4) : '', l.uni, r2x(l.vu, 6), r2(l.tot), l.tipo, l.cta, l.sg, DIAS[dowIdx(l.f)], opInfo(l.f).semana, l.hac, l.est, l.lote, l.obs];
const r2x = (v, d) => Math.round(N(v) * 10 ** d) / 10 ** d;
const serialDate = iso => new Date(isoToT(iso));
function renderDatos() {
  if (!DT.anio) Object.assign(DT, defaultPeriodo());
  const { ini, fin } = corteRange(DT.anio, DT.corte, DT.desde, DT.hasta);
  const L = DB.labores.filter(l => l.f >= ini && l.f <= fin && enScopeLabor(l) && (!l.ced || verPersonaCed(l.ced)) && (!DT.area || l._a === DT.area) && (!DT.hac || hacBase(l.hac) === DT.hac) && (!DT.cod || l.cod === DT.cod) && (!DT.col || l.col === DT.col) && (!DT.q || norm(l.nom + ' ' + l.ced + ' ' + l.lab).includes(norm(DT.q))));
  const piv = [...groupBy(L, l => l.cod)].map(([c, ls]) => ({ c, lab: IX.tar.get(c)?.labor || ls[0].lab, area: ls[0]._a, n: ls.length, cant: sum(ls, l => l.cant), uni: ls[0].uni, tot: sum(ls, l => l.tot), pers: uniq(ls.map(l => l.ced || l.nom)).length })).sort((a, b) => b.tot - a.tot);
  const srcs = [...groupBy(DB.labores, l => l.src)].map(([s, ls]) => ({ s, n: ls.length, ini: ls.reduce((m, l) => l.f < m ? l.f : m, '9999'), fin: ls.reduce((m, l) => l.f > m ? l.f : m, '') }));
  $('#v-datos').innerHTML = `<h1 class="vt">Datos y reportes</h1><p class="vs">Consulta de todas las labores (formato de 21 columnas de los archivos de ingreso), salidas a Excel, importación de archivos y respaldo del sistema.</p>
  <div class="card"><div class="row">${periodoFiltrosHTML('dt', DT)}<label class="f">Área<select id="dtA">${opts(['CAMPO', 'COSECHA', 'EMPAQUE', 'NOVEDAD'], DT.area, 'TODAS')}</select></label>
   <label class="f">Hacienda<select id="dtH">${opts(uniq(DB.labores.map(l => hacBase(l.hac))).filter(Boolean).sort(), DT.hac, 'TODAS')}</select></label>
   <label class="f">Código<select id="dtC">${opts(uniq(DB.labores.map(l => l.cod)).sort(), DT.cod, 'TODOS')}</select></label>
   <label class="f">Columna / empresa<select id="dtCol">${opts(uniq(DB.labores.map(l => l.col)).filter(Boolean).sort(), DT.col, 'TODAS')}</select></label>
   <label class="f w2">Buscar<input type="search" id="dtQ" value="${esc(DT.q)}"></label></div>
   <div class="row" style="margin-top:10px"><button class="btn pri" id="dtXls">Exportar labores filtradas (Excel)</button><button class="btn" id="dtPiv">Exportar resumen por labor</button><button class="btn dan" id="dtDel">Eliminar registros filtrados</button><span class="small muted">${fmt0(L.length)} registros · ${money(sum(L, l => l.tot))} · ${fmtDate(ini)} al ${fmtDate(fin)}</span></div></div>
  <div class="grid2"><div class="card"><h3>Resumen por labor</h3>${tableHTML([{h: 'Código', k: 'c'}, {h: 'Labor', k: 'lab'}, {h: 'Área', k: 'area'}, {h: 'Registros', k: 'n', n: 1, d: 0}, {h: 'Personas', k: 'pers', n: 1, d: 0}, {h: 'Cantidad', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: 'Total $', k: 'tot', n: 1}], piv, {h: 420, foot: ['TOTAL', '', '', fmt0(L.length), '', '', '', fmt(sum(L, l => l.tot))]})}</div>
  <div class="card"><h3>Importar y respaldar</h3>
   <p class="sub"><b>Importar labores</b>: archivo Excel con el formato de los ingresos por sector (Fecha, Columna, Cédula, Nombre Trabajador, Código, … Hacienda, Estatus, Lote). Se omiten filas idénticas ya existentes.</p>
   <label class="btn">Seleccionar archivo de labores (.xlsx)<input type="file" id="dtImp" accept=".xlsx" hidden multiple></label>
   <p class="sub" style="margin-top:14px"><b>Base 2026 desde Dropbox</b>: carga las labores de campo, empaque y contratistas de las carpetas semanales 2026 (RECURSOS HUMANO › ANALISTA DE NOMINA › 2026). Reemplaza las semanas que vienen en el paquete y agrega al personal nuevo. Antes de cargar se descarga un respaldo.</p>
   <div class="row"><button class="btn pri" id="dtDbx">Cargar base 2026 (Dropbox)</button><label class="btn">Cargar paquete de datos (.json / .gz)<input type="file" id="dtPk" accept=".zip,.json,.gz" hidden></label></div>
   <p class="sub" style="margin-top:14px"><b>Respaldo completo</b>: descarga toda la base (personal, labores, parámetros, descuentos, cierres, usuarios) en un archivo comprimido .zip. Descárguelo cuando quiera; para recuperar use «Restaurar respaldo».</p>
   <div class="row"><button class="btn pri" id="dtBk">⬇ Descargar respaldo de la base</button><label class="btn">Restaurar respaldo<input type="file" id="dtRs" accept=".zip,.json,.gz" hidden></label><button class="btn dan" id="dtReset">Restablecer datos originales</button></div>
   ${(DB.config.importaciones || []).length ? `<p class="small muted" style="margin-top:8px">Últimas cargas: ${DB.config.importaciones.slice(-3).reverse().map(x => esc(fmtDate(x.fecha.slice(0, 10)) + ' · ' + x.nombre + ' · ' + fmt0(x.n) + ' reg.')).join(' — ')}</p>` : ''}
   ${DB.config.ultRespaldo ? `<p class="small muted">Último respaldo descargado: ${esc(fmtDate(DB.config.ultRespaldo.slice(0, 10)))} ${esc(DB.config.ultRespaldo.slice(11, 16))}</p>` : ''}
   <h3 style="margin-top:14px">Origen de los datos</h3>${tableHTML([{h: 'Archivo / origen', k: 's'}, {h: 'Registros', k: 'n', n: 1, d: 0}, {h: 'Desde', f: x => fmtDate(x.ini)}, {h: 'Hasta', f: x => fmtDate(x.fin)}], srcs, {h: 260})}</div></div>
  <div class="card"><h3>Detalle de labores (primeros 1.000)</h3>${tableHTML([{h: 'Fecha', f: l => fmtDate(l.f)}, {h: 'Sem', f: l => opInfo(l.f).semana, n: 1, d: 0}, {h: 'Columna', k: 'col'}, {h: 'Cédula', k: 'ced'}, {h: 'Nombre', k: 'nom'}, {h: 'Código', k: 'cod'}, {h: 'Labor', k: 'lab'}, {h: 'Cant.', k: 'cant', n: 1}, {h: 'Unidad', k: 'uni'}, {h: 'V. unit.', k: 'vu', n: 1, d: 4}, {h: 'Total', k: 'tot', n: 1}, {h: 'Hacienda', k: 'hac'}, {h: 'Estatus', k: 'est'}, {h: 'Lote', k: 'lote'}, {h: 'Origen', k: 'src'}], L.slice(0, 1000), {h: 520})}</div>`;
  bindPeriodo('dt', DT, renderDatos);
  [['#dtA', 'area'], ['#dtH', 'hac'], ['#dtC', 'cod'], ['#dtCol', 'col']].forEach(([id, k]) => $(id).onchange = e => { DT[k] = e.target.value; renderDatos(); });
  $('#dtQ').onchange = e => { DT.q = e.target.value; renderDatos(); };
  $('#dtXls').onclick = () => XL.write(`LABORES REPORTADAS ${fmtDate(ini).replace(/\//g, '-')} al ${fmtDate(fin).replace(/\//g, '-')}.xlsx`, [{ name: 'Hoja1', rows: [COLS21, ...L.map(row21)], widths: [11, 18, 12, 34, 8, 34, 9, 7, 7, 9, 9, 9, 9, 11, 16, 14, 10, 7, 18, 11, 8, 20] }]);
  $('#dtPiv').onclick = () => XL.write('RESUMEN POR LABOR.xlsx', [{ name: 'Resumen', rows: [['Código', 'Labor', 'Área', 'Registros', 'Personas', 'Cantidad', 'Unidad', 'Total'], ...piv.map(p => [p.c, p.lab, p.area, p.n, p.pers, r2(p.cant), p.uni, r2(p.tot)])] }]);
  $('#dtDel').onclick = async () => { if (!L.length) return; if (!await confirmar(`¿Eliminar ${L.length} registros filtrados? Esta acción no se puede deshacer (salvo con un respaldo).`)) return; const ids = new Set(L.map(l => l.id)); DB.labores = DB.labores.filter(l => !ids.has(l.id)); reindex(); save(); renderDatos(); };
  $('#dtImp').onchange = async e => {
    let total = 0, omit = 0;
    const exist = new Set(DB.labores.map(l => [l.f, l.ced || l.nom, l.cod, r2(l.tot), l.hac].join('|')));
    for (const file of e.target.files) {
      try {
        const { rows } = await XL.read(file); const hi = rows.findIndex(r => r && r.some(c => norm(c) === 'CODIGO') && r.some(c => norm(c) === 'FECHA')); if (hi < 0) throw new Error('No se encontraron las columnas Fecha y Código');
        const H = rows[hi].map(norm), ix = n => H.indexOf(n);
        const g = (r, n) => { const i = ix(n); return i >= 0 ? r[i] : ''; };
        for (const r of rows.slice(hi + 1)) {
          const f = serialToIso(g(r, 'FECHA')), cod = norm(g(r, 'CODIGO')); if (!f || !cod) continue;
          let ced = String(g(r, 'CEDULA') ?? '').trim(); if (/^\d{9}$/.test(ced)) ced = '0' + ced; if (ced === '0') ced = '';
          const hac = norm(g(r, 'HACIENDA')), tot = N(g(r, 'TOTAL')), nom = norm(g(r, 'NOMBRE TRABAJADOR'));
          const k = [f, ced || nom, cod, r2(tot), hac].join('|'); if (exist.has(k)) { omit++; continue; } exist.add(k);
          nuevaLabor({ f, col: norm(g(r, 'COLUMNA')), ced, nom, cod, lab: String(g(r, 'NOMBRE LABOR') || ''), cant: N(g(r, 'CANTIDAD')), rac: N(g(r, 'RACIMO')), ratio: N(g(r, 'RATIO')), cajas: N(g(r, 'CAJAS COSECHA')), uni: norm(g(r, 'UNIDAD')), vu: N(g(r, 'VALOR UNITARIO')), tot, tipo: norm(g(r, 'TIPO')), cta: String(g(r, 'CUENTA PRINCIPAL') || ''), sg: String(g(r, 'SUB GRUPO') || ''), hac, est: norm(g(r, 'ESTATUS')), lote: String(g(r, 'LOTE') ?? ''), obs: String(g(r, 'OBSERVACION') || ''), src: file.name });
          total++;
        }
      } catch (err) { await avisar(file.name + ': ' + err.message); }
    }
    reindex(); save(); toast(`Importados ${total} registros · ${omit} duplicados omitidos`, 4000); renderDatos();
  };
  $('#dtBk').onclick = () => descargarRespaldo();
  $('#dtRs').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const o = JSON.parse(await leerArchivoTexto(f)); if (!o.labores || !o.personal) throw new Error('Archivo no válido'); if (!await confirmar('Se reemplazará toda la información actual por la del respaldo. ¿Continuar?')) return; DB = migrar(o); DB.config = { ...DEF_CONFIG, ...DB.config }; _opCache.clear(); reindex(); audit('Respaldo restaurado: ' + f.name); save(); toast('Respaldo restaurado'); go(CUR); } catch (err) { avisar('No se pudo restaurar: ' + err.message); } };
  $('#dtDbx').onclick = () => cargarBaseDropbox();
  $('#dtPk').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await cargarPaquete(await leerArchivoTexto(f)); } catch (err) { avisar('No se pudo cargar: ' + err.message); } e.target.value = ''; };
  $('#dtReset').onclick = async () => { if (!await confirmar('Se descartarán TODOS los cambios (incluidos usuarios, aprobaciones y auditoría) y se volverá a los datos originales de las hojas de Excel. ¿Continuar?')) return; if (await pedir('Escriba RESTABLECER para confirmar') !== 'RESTABLECER') return; DB = buildFromBase(); _opCache.clear(); reindex(); save(); cerrarSesion('Datos restablecidos: cree nuevamente el administrador.'); };
}

/* ---------------- RESPALDOS Y PAQUETES DE DATOS ---------------- */
async function bytesATexto(u) {
  if (u[0] === 0x50 && u[1] === 0x4b && typeof JSZip !== 'undefined') { const z = await JSZip.loadAsync(u); const f = Object.values(z.files).find(x => !x.dir && /\.json$/i.test(x.name)) || Object.values(z.files).find(x => !x.dir); if (!f) throw new Error('El .zip no contiene el respaldo'); return f.async('string'); }
  if (u[0] === 0x1f && u[1] === 0x8b) { const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(u); w.close(); return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer()); }
  return new TextDecoder().decode(u);
}
async function leerArchivoTexto(f) { return bytesATexto(new Uint8Array(await f.arrayBuffer())); }
async function descargarRespaldo(motivo) {
  const o = { ...DB, labores: DB.labores.map(({ _a, ...l }) => l) };
  const t0 = new Date(), nb = `RESPALDO NOMINA VIESFRUT ${todayIso()} ${String(t0.getHours()).padStart(2, '0') + String(t0.getMinutes()).padStart(2, '0')}`;
  const z = new JSZip(); z.file(nb + '.json', JSON.stringify(o));
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  const t = new Date(), hh = String(t.getHours()).padStart(2, '0') + String(t.getMinutes()).padStart(2, '0');
  DB.config.ultRespaldo = t.toISOString(); audit('Respaldo descargado' + (motivo ? ' (' + motivo + ')' : '')); save();
  return download(blob, nb + '.zip');
}
const tipoCarga = l => esContratista(l.col) ? 'CON' : (areaDe(l.cod) === 'EMPAQUE' ? 'EMP' : 'CAM');
async function cargarBaseDropbox() { try { toast('Descargando base Dropbox 2026…', 3000); const r = await fetch('dropbox2026.txt', { cache: 'no-store' }); if (!r.ok) throw new Error('paquete no disponible (' + r.status + ')'); const b = (await r.text()).trim(), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await cargarPaquete(await bytesATexto(u)); } catch (err) { avisar('No se pudo cargar: ' + err.message); } }
async function cargarPaquete(txt) {
  const pk = JSON.parse(txt); if (!pk.cols || !pk.labores) throw new Error('El archivo no es un paquete de datos del sistema');
  const C = pk.cols, R = pk.reemplazar || [], rg = new Map(); for (const [t, a, b] of R) rg.set(t + a, b);
  const lun = f => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  const enRango = l => rg.has(tipoCarga(l) + lun(l.f));
  const quitar = DB.labores.filter(enRango), nuevosP = (pk.personal || []).filter(p => !DB.personal.some(x => x.cedula === p.cedula));
  const sem = uniq(pk.labores.map(r => opInfo(r[0]).semana)).sort((a, b) => a - b);
  if (!await confirmar(`${pk.nombre || 'Paquete de datos'}\n\n• ${fmt0(pk.labores.length)} labores (${money(sum(pk.labores, r => r[C.indexOf('tot')]))}) de las semanas ${sem[0]} a ${sem[sem.length - 1]}\n• Se reemplazan ${fmt0(quitar.length)} registros existentes de esas mismas semanas (campo, empaque y contratistas por separado)\n• ${fmt0(nuevosP.length)} trabajadores nuevos se agregan al personal\n• Se actualizan fichas de personal (nómina consolidada de noviembre, forma de pago, cuenta) y se completan datos vacíos\n• Conciliación con las nóminas pagadas: ${fmt0(pk.labores.filter(r => r[C.indexOf('cod')] === 'AJCN').length)} ajustes y ${fmt0(pk.conciliacion?.obs?.length || 0)} observaciones\n• ${Object.keys(pk.nomHist || {}).length} nóminas mensuales consolidadas (historial para décimos, vacaciones y consultas)\n\nPrimero se descargará un respaldo de la base actual. ¿Continuar?`)) return;
  try { await descargarRespaldo('antes de carga'); } catch (e) { }
  const q = new Set(quitar.map(l => l.id)); DB.labores = DB.labores.filter(l => !q.has(l.id));
  for (const r of pk.labores) {
    const o = {}; C.forEach((c, i) => o[c] = r[i]); let grp = '', src = String(o.src || ''); const k = src.indexOf(' · '); if (k > 0) { grp = src.slice(0, k); src = src.slice(k + 3); }
    delete o.t; nuevaLabor({ ...o, grp, src: 'DROPBOX · ' + src });
  }
  for (const p of nuevosP) DB.personal.push({ ...p });
  const pIx = new Map(DB.personal.map(p => [p.cedula, p])); let pAct = 0, pFill = 0, pAdd = 0;
  for (const x of pk.personalSet || []) { const p = pIx.get(x.cedula); if (p) { let ch = 0; for (const k in x) if (x[k] !== '' && x[k] != null && String(p[k] ?? '') !== String(x[k])) { p[k] = x[k]; ch = 1; } pAct += ch; } else if (x.nombre) { const n = { estado: 'A', origen: 'DROPBOX 2026', fIngresoReal: '', ...x }; DB.personal.push(n); pIx.set(n.cedula, n); pAdd++; } }
  for (const x of pk.personalFill || []) { const p = pIx.get(x.cedula); if (!p) continue; let ch = 0; for (const k in x) if ((p[k] === '' || p[k] == null) && x[k] !== '' && x[k] != null) { p[k] = x[k]; ch = 1; } pFill += ch; }
  let nHist = 0, nVac = 0;
  if (pk.cortes2026) { const CC = cortesDe(2026); for (const c of pk.cortes2026) { const e = CC.find(x => x.m === c.m); if (!e) continue; e.sIni = c.sIni; if (c.sFin) { e.sFin = c.sFin; e.fSem = c.sFin; } } }
  if (pk.movConcil) { const ids = new Set(DB.movimientos.map(m => m.id)); for (const m of pk.movConcil) if (!ids.has(m.id)) DB.movimientos.push({ ...m }); }
  if (pk.semOficial) { DB.semOficial = DB.semOficial || {}; for (const k in pk.semOficial) DB.semOficial[k] = pk.semOficial[k]; }
  if (pk.ganOficial) { DB.ganOficial = DB.ganOficial || {}; for (const k in pk.ganOficial) DB.ganOficial[k] = pk.ganOficial[k]; }
  if (pk.conciliacion) { const prevOk = new Set((DB.conciliacion?.obs || []).filter(o => o.ok).map(o => o.sem + '|' + o.ced + '|' + o.tipo)); DB.conciliacion = pk.conciliacion; DB.conciliacion.obs.forEach(o => { if (prevOk.has(o.sem + '|' + o.ced + '|' + o.tipo)) o.ok = true; }); }
  if (pk.nomHist) { DB.nomHist = DB.nomHist || {}; DB.nomHistCols = pk.nomHistCols; for (const k in pk.nomHist) { DB.nomHist[k] = pk.nomHist[k]; nHist++; } }
  if (pk.vacIess) { DB.vacIESS = DB.vacIESS || {}; for (const c in pk.vacIess) { const t = DB.vacIESS[c] = DB.vacIESS[c] || {}; for (const ym in pk.vacIess[c]) if (!t[ym]) { t[ym] = pk.vacIess[c][ym]; nVac++; } } }
  (DB.config.importaciones = DB.config.importaciones || []).push({ fecha: new Date().toISOString(), nombre: pk.nombre || 'Paquete', n: pk.labores.length, reemplazados: quitar.length, personal: nuevosP.length + pAdd, actualizados: pAct, completados: pFill, nominasMes: nHist, usr: USR?.usuario || '' });
  DB.labores.sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : (a.id > b.id ? 1 : -1));
  aplicarMatriz(true); reindex(); sincronizarCategoria(true);
  _opCache.clear(); reindex(); const nCt = sincronizarContratistas(4); DB.config.importaciones[DB.config.importaciones.length - 1].contratistas = nCt; audit(`Carga de datos: ${pk.nombre} · ${pk.labores.length} labores · ${quitar.length} reemplazadas · ${nuevosP.length} personas nuevas`); save();
  toast(`Base cargada: ${fmt0(pk.labores.length)} labores · ${fmt0(nuevosP.length + pAdd)} personas nuevas · ${fmt0(pAct)} fichas actualizadas · ${fmt0(pFill)} completadas`, 7000); go(CUR);
}

/* ---------------- APP / NAVEGACIÓN ---------------- */
const VIEWS = { administrativo: renderAdministrativo, operativa: renderOperativa, beneficios: renderBeneficios, cierres: renderCierres, bancos: renderBancos, reportes: renderReportes, aprob: renderAprob, pagos: renderPagos, accesos: renderAccesos, cargas: renderCargas, dash: renderDash, registro: renderRegistro, campo: renderCampo, cosecha: renderCosecha, contrat: renderContrat, empaque: renderEmpaque, novedades: renderNovedades, vacaciones: renderVacMod, personal: renderPersonal, descuentos: renderOtros, prestamos: renderPrestamos, nomina: renderNomina, param: renderParametros, datos: renderDatos };
let CUR = 'dash';
function go(v) {
  if (!USR) return; if (!can(v) || oculto(v)) v = primeraVista();
  if (v === 'descuentos' && CUR !== v) OT.area = 'AMBAS';
  CUR = v; if (['operativa', 'administrativo', 'descuentos'].includes(v)) NAVN.ab = true; navNominas();
  document.body.classList.remove('navon'); const nb = navBtn(v); if ($('#mview')) $('#mview').textContent = nb ? nb.textContent.trim() : '';
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  try { VIEWS[v](); applyPerms(v); applyNav(); } catch (e) { console.error(e); $('#v-' + v).innerHTML = `<div class="errbox">Error al mostrar la vista: ${esc(e.message)}</div>`; }
  window.scrollTo(0, 0); try { location.hash = v; } catch (e) { }
  navPush();
}
/* ===== Navegación atrás / adelante (vistas y pestañas) ===== */
const NAVH = { pila: [], i: -1, mov: false };
function navSnap() { return { v: CUR, nm: NM.modo, ad: { ...AD.tabs }, bs: BS.tab, ot: { cl: OT.cl, tab: { ...OT.tab } } }; }
function navPush() {
  if (NAVH.mov || !CUR) return; const s = navSnap(), cur = NAVH.pila[NAVH.i];
  if (cur && JSON.stringify(cur) === JSON.stringify(s)) return navBtns();
  NAVH.pila = NAVH.pila.slice(0, NAVH.i + 1); NAVH.pila.push(s); if (NAVH.pila.length > 60) NAVH.pila.shift(); NAVH.i = NAVH.pila.length - 1; navBtns();
}
function navIr(d) {
  const j = NAVH.i + d; if (j < 0 || j >= NAVH.pila.length) return; NAVH.i = j; const s = NAVH.pila[j];
  NM.modo = s.nm; Object.assign(AD.tabs, s.ad); BS.tab = s.bs; if (s.ot) Object.assign(OT, { area: 'AMBAS', cl: s.ot.cl, tab: { ...s.ot.tab } }); closeModal();
  NAVH.mov = true; try { go(s.v); } finally { NAVH.mov = false; } navBtns();
}
function navNombre(s) { const b = s && (s.v === 'descuentos' && s.ot ? $(`aside nav button[data-cl="${s.ot.cl}"]`) : navBtn(s.v)); return b ? b.textContent.trim() : ''; }
function navBtns() {
  $$('[data-nav]').forEach(b => { const d = +b.dataset.nav, s = NAVH.pila[NAVH.i + d]; b.disabled = !s; b.title = s ? (d < 0 ? 'Atrás: ' : 'Adelante: ') + navNombre(s) + ' (Alt + ' + (d < 0 ? '←' : '→') + ')' : (d < 0 ? 'No hay pantalla anterior' : 'No hay pantalla siguiente'); });
}
document.addEventListener('click', e => { const t = e.target.closest('.tabs2 button, .tabs button'); if (t && !NAVH.mov) setTimeout(navPush, 0); }, true);
async function guardarGlobal() {
  if (typeof CLOUD !== 'undefined' && CLOUD.on && CLOUD.ro) return toast('Modo solo lectura: no hay cambios que guardar.');
  const ae = document.activeElement; if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) { ae.dispatchEvent(new Event('change', { bubbles: true })); ae.blur(); }
  await new Promise(r => setTimeout(r, 120)); $$('[data-gsave]').forEach(b => b.classList.add('busy'));
  try { await saveNow(); toast('✔ Cambios guardados'); } catch (e) { avisar('No se pudo guardar: ' + e.message); } finally { $$('[data-gsave]').forEach(b => b.classList.remove('busy', 'pend')); }
}
document.addEventListener('click', e => { if (e.target.closest('[data-gsave]')) guardarGlobal(); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); guardarGlobal(); } });
document.addEventListener('change', e => { if (e.target.closest('main, #dlg')) $$('[data-gsave]').forEach(b => b.classList.add('pend')); }, true);
document.addEventListener('keydown', e => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); navIr(e.key === 'ArrowLeft' ? -1 : 1); } });
$$('[data-nav]').forEach(b => b.onclick = () => navIr(+b.dataset.nav)); navBtns();
async function init() {
  $('#saveState').textContent = 'Cargando…';
  let st = null;
  const enNube = DEMO || GH_MODE ? false : await nubeDetectar();
  if (GH_MODE) { st = SB.on ? await supaCargarInicial() : await dbfCargarInicial(); if (st && st.labores) st = migrar(st); }
  if (enNube) {
    try { st = await nubeCargar(); } catch (e) { console.warn(e); $('#login').classList.add('on'); $('#login').innerHTML = `<div class="lbox"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Sistema de labores, cumplimiento y nómina</span></div><div class="errbox">No se pudo conectar con la base de datos compartida (${esc(e.message || e)}). Revise su conexión y vuelva a abrir el sistema.</div></div>`; return; }
    if (!st && !CLOUD.owner) { $('#login').classList.add('on'); $('#login').innerHTML = `<div class="lbox"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Sistema de labores, cumplimiento y nómina</span></div><div class="note">El administrador todavía no ha inicializado el sistema en línea. Intente más tarde.</div></div>`; return; }
    if (!st) { DB = buildFromBase(); reindex(); await nubeGuardar(); st = DB; }
    nubeSuscribir();
    if (CLOUD.ro) setTimeout(() => toast('Su acceso en Claude es de solo lectura: puede consultar pero no guardar cambios. Pida al administrador acceso de Colaborador.', 6000), 1500);
  } else if (!GH_MODE) { try { st = await idbGet('db'); } catch (e) { persistOK = false; console.warn(e); } }
  if (st && st.labores && !GH_MODE) st = migrar(st);
  if (st && st.version === VERSION && st.labores) { DB = st; DB.config = { ...DEF_CONFIG, ...DB.config }; if (CLOUD.on && URL_PUBLICADA && !DB.config.urlSistema) DB.config.urlSistema = URL_PUBLICADA; if (CLOUD.on) estadoNube('Conectado · datos compartidos'); else $('#saveState').textContent = 'Datos guardados ' + (DB.modificado ? new Date(DB.modificado).toLocaleString('es-EC') : ''); }
  else { DB = buildFromBase(); if (GH_MODE) { if (!SB.on) dbfEscribir(true); } else try { await idbSet('db', DB); $('#saveState').textContent = 'Datos iniciales cargados'; } catch (e) { persistOK = false; $('#saveState').innerHTML = '<b style="color:#ffb4b4">El navegador no permite guardar.</b> Use Datos → Respaldo.'; } }
  reindex();
  if (GH_MODE && SB.on) sbActivar();
  if (!(CLOUD.on && CLOUD.ro)) { try { if (enteroEmpAut() | fixCal2027(DB) | migrarFIess(DB)) save(); setTimeout(() => { try { if (migrarHistCont()) save(); } catch (e) { console.warn(e); } }, 1500); } catch (e) { console.warn(e); } }
  if (!GH_MODE && !(CLOUD.on && CLOUD.ro)) { try { const nh = await asegurarNominasEntregadas(); if (nh) { setTimeout(() => toast(`Nóminas entregadas incorporadas: ${nh} meses (base SUBTOTAL APORTABLE)`, 5000), 2500); if (CLOUD.on) nubeProgramar(900); else save(); } } catch (e) { console.warn('nomHist', e); } }
  if (!GH_MODE && !(CLOUD.on && CLOUD.ro)) { const mz = aplicarMatriz(false); if (mz) reindex(); try { if (aplicarAltas()) { reindex(); save(); } } catch (e) { console.warn(e); } const nc = sincronizarCategoria(!!mz); if (nc) { reindex(); setTimeout(() => toast(`Fichas actualizadas con la categorización de la última nómina: ${nc}`, 5000), 3500); if (CLOUD.on) nubeProgramar(900); else save(); } if (mz) { reindex(); setTimeout(() => toast(`Listado de personal actualizado con la matriz de RRHH: ${mz.act} actualizados · ${mz.nue} nuevos · ${mz.mant} mantenidos activos`, 5000), 1200); if (CLOUD.on) nubeProgramar(800); else save(); } }
  $$('aside nav button').forEach(b => b.onclick = () => { const v = b.dataset.v; if (v === 'descuentos') { OT.area = 'AMBAS'; OT.cl = b.dataset.cl; } if (v === 'nomina') { const abre = CUR !== v && can(v) && !oculto(v); NAVN.ab = abre || !NAVN.ab; if (!abre) return navNominas(); } go(v); });
  $('#themeBtn') && ($('#themeBtn').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? '' : 'dark'; });
  $('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  $('#appBtn').onclick = mostrarApp; $('#mApp').onclick = mostrarApp;
  $('#mburger').onclick = () => document.body.classList.toggle('navon'); $('#mshade').onclick = () => document.body.classList.remove('navon');
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  let ses = null; try { ses = sessionStorage.getItem('vf_sess'); } catch (e) { }
  const su = ses && DB.usuarios.find(u => u.id === ses.split('|')[0]);
  if (DEMO) { let du = DB.usuarios.find(u => u.usuario === 'demo'); if (!du) { const pp = DB.personal.find(x => !esPasivo(x) && x.nomina === 'ADMINISTRATIVA') || DB.personal[0]; du = { id: 'Udemo', usuario: 'demo', cedula: pp.cedula, nombre: pp.nombre, perfil: 'ADMIN', sectores: [], haciendas: [], ccEmp: [], activo: true, salt: 'demo' }; du.hash = hashPwd('demo2026', du.salt); DB.usuarios.push(du); save(); }
    const bn = document.createElement('div'); bn.id = 'demoBan'; bn.innerHTML = '🧪 <b>DEMO</b> · datos ficticios'; bn.title = 'Versión de demostración: los nombres y cédulas son ficticios y lo que registre queda solo en este dispositivo'; document.body.appendChild(bn);
    if (!su) { iniciarSesion(du); return; } }
  let noAuto = false; try { noAuto = sessionStorage.getItem('vf_noauto') === '1'; } catch (e) { }
  const adm = CLOUD.on && CLOUD.owner && !noAuto && !su ? adminPropietario() : null;
  if (su && estadoUsuario(su).ok) { USR = su; applyNav(); const h = (location.hash || '').slice(1); go(VIEWS[h] && can(h) ? h : primeraVista()); }
  else if (adm) { iniciarSesion(adm); audit('Ingreso directo del propietario', 'sin contraseña (cuenta propietaria en Claude)'); toast('Bienvenido ' + adm.nombre + ' · ingreso directo como administrador', 3000); }
  else loginScreen();
  if (CLOUD.on && st && st !== DB) nubeProgramar(500);
}
window.addEventListener('DOMContentLoaded', init);

/* ---------- instalar en el celular (Android / iPhone) ---------- */
const QR_SVG = `/*__QR__*/`;
function mostrarApp() {
  const url = URL_PUBLICADA || (DB?.config?.urlSistema || '').trim(), ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/i.test(ua), and = /Android/i.test(ua), cel = ios || and;
  if (!url) return avisar('El sistema todavía no está publicado en línea. Ábralo desde el ícono "Ingreso Sistema Nomina VIESFRUT" del escritorio para obtener el link.');
  const wa = 'https://wa.me/?text=' + encodeURIComponent('Sistema de Nómina VIESFRUT: ' + url);
  modal(`<div class="appM"><h3>📲 Instalar el sistema en el celular</h3><p class="sub">Funciona en Android y iPhone. Queda un ícono en la pantalla de inicio que abre el sistema como una aplicación.</p>
   <div class="row" style="align-items:center;gap:16px">${cel ? '' : `<div class="qr">${QR_SVG}</div>`}<div style="flex:1;min-width:220px">${cel ? '' : '<p style="margin-top:0"><b>Escanee el código con la cámara del celular</b> o envíe el link:</p>'}
     <div class="lnk">${esc(url)}</div><div class="row" style="margin-top:8px;gap:6px"><button class="btn pri" id="apCopy">Copiar link</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Abrir</a><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Enviar por WhatsApp</a></div></div></div>
   <div class="pl ${and ? 'on' : ''}"><b>🤖 Android (Chrome)</b><ol class="pasos"><li>Abra el link en <b>Chrome</b>${GH_MODE ? '' : ' e inicie sesión en Claude (la primera vez)'}.</li><li>Toque el menú <b>⋮</b> (arriba a la derecha).</li><li>Elija <b>“Agregar a la pantalla principal”</b> o <b>“Instalar app”</b> y confirme.</li><li>Abra el sistema desde el nuevo ícono e ingrese con su usuario y contraseña.</li></ol></div>
   <div class="pl ${ios ? 'on' : ''}"><b>🍎 iPhone (Safari)</b><ol class="pasos"><li>Abra el link en <b>Safari</b>${GH_MODE ? '' : ' e inicie sesión en Claude (la primera vez)'}.</li><li>Toque el botón <b>Compartir</b> (cuadro con flecha hacia arriba).</li><li>Deslice y elija <b>“Agregar a inicio”</b>, luego <b>Agregar</b>.</li><li>Abra el sistema desde el nuevo ícono e ingrese con su usuario y contraseña.</li></ol></div>
   ${GH_MODE ? '' : `<div class="pl"><b>💬 Opción con la app de Claude</b><p class="small" style="margin:4px 0 0">También puede instalar la app <b>Claude</b> (Google Play o App Store), iniciar sesión y abrir el link desde ahí.</p></div>
   <div class="note" style="margin-top:10px">Para entrar, cada persona necesita: <b>1)</b> su cuenta de Claude con la página compartida por el administrador (nivel Colaborador) y <b>2)</b> su usuario y contraseña del sistema (Accesos y seguridad).</div>`}
   <div class="row" style="margin-top:10px"><button class="btn" onclick="closeModal()">Cerrar</button></div></div>`, () => {
    $('#apCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch (e) { copiarTexto ? copiarTexto(url) : avisar(url); } };
  });
}
