/* =====================================================================
   BASE EN CARPETA (versión GitHub): la base de datos se guarda como archivo
   en una carpeta del computador (Dropbox) usando el acceso a archivos del
   navegador (Chrome / Edge). Dropbox sincroniza el archivo entre equipos.
   ===================================================================== */
const GH_MODE = true;
const DBF = { dir: null, name: 'NOMINA_VIESFRUT_BASE.json.gz', lastMod: 0, timer: null, busy: false, bkDia: '' };
const dbfSoportado = () => 'showDirectoryPicker' in window;
async function dbfPermiso(h, pedir) { const o = { mode: 'readwrite' }; if (await h.queryPermission(o) === 'granted') return true; return pedir ? (await h.requestPermission(o)) === 'granted' : false; }
async function gzBytes(str) { const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
async function dbfLeer() {
  try { const fh = await DBF.dir.getFileHandle(DBF.name); const f = await fh.getFile(); DBF.lastMod = f.lastModified; const o = JSON.parse(await leerArchivoTexto(f)); return o; }
  catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
}
async function dbfEscribir(forzar) {
  if (!DBF.dir || DBF.busy) { if (DBF.busy) dbfProgramar(800); return; } DBF.busy = true;
  try {
    let fh = null; try { fh = await DBF.dir.getFileHandle(DBF.name); } catch (e) { }
    if (fh && !forzar) { const f = await fh.getFile(); if (DBF.lastMod && f.lastModified > DBF.lastMod + 1500) { DBF.busy = false; return dbfConflicto(f); } }
    const hoy = todayIso();
    if (fh && DBF.bkDia !== hoy) { try { const bd = await DBF.dir.getDirectoryHandle('RESPALDOS BASE', { create: true }), src = await (await fh.getFile()).arrayBuffer(), bf = await bd.getFileHandle(`BASE ${hoy}.json.gz`, { create: true }), w0 = await bf.createWritable(); await w0.write(src); await w0.close(); DBF.bkDia = hoy;
      const L = []; for await (const [n] of bd.entries()) if (/^BASE \d{4}-\d{2}-\d{2}\.json\.gz$/.test(n)) L.push(n); L.sort(); for (const n of L.slice(0, Math.max(0, L.length - 30))) await bd.removeEntry(n); } catch (e) { console.warn('respaldo diario', e); } }
    const o = { ...DB, labores: DB.labores.map(({ _a, ...l }) => l), _guardadoPor: USR?.usuario || '', _equipo: navegador() };
    const bytes = await gzBytes(JSON.stringify(o)); if (!fh) fh = await DBF.dir.getFileHandle(DBF.name, { create: true });
    const w = await fh.createWritable(); await w.write(bytes); await w.close(); DBF.lastMod = (await fh.getFile()).lastModified; _pend = false;
    $('#saveState').textContent = 'Guardado en Dropbox ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { console.error(e); $('#saveState').innerHTML = '<b style="color:#ffb4b4">No se pudo guardar en la carpeta.</b> ' + esc(e.message || e); }
  finally { DBF.busy = false; }
}
function dbfProgramar(ms = 1500) { clearTimeout(DBF.timer); DBF.timer = setTimeout(() => dbfEscribir(), ms); }
async function dbfConflicto(f) {
  const o = await dialogo({ msg: `La base de la carpeta fue modificada desde otro equipo (${new Date(f.lastModified).toLocaleString('es-EC')}).\n\n• Recargar: trae la versión de la carpeta (se pierden sus cambios no guardados).\n• Sobrescribir: guarda su versión encima.`, ok: 'Recargar', cancel: 'Sobrescribir' });
  if (o) { location.reload(); } else { await dbfEscribir(true); }
}
async function dbfCambiosExternos() { // al volver a la ventana, revisa si otro equipo guardó
  if (!DBF.dir || _pend) return; try { const f = await (await DBF.dir.getFileHandle(DBF.name)).getFile(); if (DBF.lastMod && f.lastModified > DBF.lastMod + 1500) { if (await confirmar('Hay cambios guardados desde otro equipo en la base de Dropbox. ¿Recargar para verlos?')) location.reload(); else DBF.lastMod = f.lastModified; } } catch (e) { }
}
function dbfPantalla(html) { const L = $('#login'); L.classList.add('on'); L.innerHTML = `<div class="lbox" style="max-width:520px"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Base de datos en su carpeta de Dropbox</span></div>${html}</div>`; return L; }
async function dbfCargarInicial() {
  if (!dbfSoportado()) { dbfPantalla(`<div class="errbox">Este navegador no permite trabajar con carpetas. Abra el sistema en <b>Google Chrome</b> o <b>Microsoft Edge</b> en una computadora con Dropbox instalado.</div>`); return new Promise(() => { }); }
  let h = null; try { h = await idbGet('dbDir'); } catch (e) { }
  for (;;) {
    if (h && await dbfPermiso(h, false)) { DBF.dir = h; break; }
    await new Promise(res => {
      const L = dbfPantalla(`<p class="small">La base de datos del sistema se guarda en un archivo dentro de su carpeta de Dropbox (por ejemplo <b>VIESFRUT SA Dropbox › RECURSOS HUMANO</b>) y Dropbox la sincroniza con los demás equipos.</p>
        ${h ? `<button class="btn pri" id="dbfRe" style="width:100%;margin:8px 0">🔓 Abrir la carpeta «${esc(h.name)}»</button>` : ''}
        <button class="btn ${h ? '' : 'pri'}" id="dbfSel" style="width:100%;margin:4px 0">📁 ${h ? 'Elegir otra carpeta' : 'Elegir la carpeta de Dropbox'}</button>
        <p class="small muted" style="margin-top:8px">El navegador pedirá permiso para ver y guardar archivos en esa carpeta. Use Chrome o Edge.</p>`);
      if ($('#dbfRe')) $('#dbfRe').onclick = async () => { if (await dbfPermiso(h, true)) { DBF.dir = h; res(); } };
      $('#dbfSel').onclick = async () => { try { const d = await window.showDirectoryPicker({ id: 'vfnomina', mode: 'readwrite' }); h = d; await idbSet('dbDir', d); DBF.dir = d; res(); } catch (e) { if (e.name !== 'AbortError') toast(e.message); } };
    });
    if (DBF.dir) break;
  }
  let st = null; try { st = await dbfLeer(); } catch (e) { dbfPantalla(`<div class="errbox">No se pudo leer la base: ${esc(e.message || e)}</div>`); return new Promise(() => { }); }
  if (st) { $('#login').classList.remove('on'); return st; }
  return await new Promise(res => {
    dbfPantalla(`<p>La carpeta <b>${esc(DBF.dir.name)}</b> todavía no tiene la base del sistema.</p>
      <p class="small">Para pasar la información del sistema actual: en el sistema de Claude vaya a <b>Datos → Descargar respaldo de la base</b> y luego cárguelo aquí.</p>
      <label class="btn pri" style="width:100%;margin:8px 0;text-align:center">⬆ Cargar respaldo (.zip)<input type="file" id="dbfImp" accept=".zip,.json,.gz" hidden></label>
      <button class="btn" id="dbfNew" style="width:100%">Empezar con una base vacía</button><div id="dbfMsg"></div>`);
    $('#dbfImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const o = JSON.parse(await leerArchivoTexto(f)); if (!o.labores || !o.personal) throw new Error('El archivo no es un respaldo del sistema'); DB = o; await dbfEscribir(true); $('#login').classList.remove('on'); res(o); } catch (x) { $('#dbfMsg').innerHTML = `<div class="errbox">${esc(x.message || x)}</div>`; } };
    $('#dbfNew').onclick = async () => { if (!await confirmar('¿Crear una base nueva vacía en esta carpeta?')) return; $('#login').classList.remove('on'); res(null); };
  });
}
if (GH_MODE) { window.addEventListener('focus', () => setTimeout(dbfCambiosExternos, 400)); }
