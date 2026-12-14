/* =====================================================================
   BASE EN DROPBOX (NUBE) — versión GitHub
   La base se guarda en la nube de Dropbox (carpeta de la aplicación
   "Aplicaciones/Nomina VIESFRUT") usando la API de Dropbox. No usa carpetas
   locales: abre en cualquier equipo con internet.
   Acceso al Dropbox:
     · Equipo ya conectado  → token guardado en este navegador (abre directo).
     · "Clave de empresa"   → descifra la llave de la empresa (llave.json del
                              sitio) y conecta el equipo una sola vez.
     · "Conectar Dropbox"   → inicio con la cuenta de Dropbox (propietario).
   ===================================================================== */
const GH_MODE = true;
const DBX_KEY = '4nt3uedmnifoixc';
const DBX_LS = 'vf_dbx_rt';
const DBF = { dir: null, name: '/NOMINA_VIESFRUT_BASE.json.gz', rev: '', timer: null, busy: false, bkDia: '', at: '', atExp: 0 };
const dbxRedirect = () => location.origin + location.pathname;
const b64u = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function gzBytes(str) { const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function lsSet(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { } }

/* ---------- OAuth (PKCE) ---------- */
async function dbxConectar() {
  const ver = b64u(crypto.getRandomValues(new Uint8Array(48)));
  const ch = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver))));
  try { sessionStorage.setItem('vf_pkce', ver); } catch (e) { }
  location.href = 'https://www.dropbox.com/oauth2/authorize?' + new URLSearchParams({ client_id: DBX_KEY, response_type: 'code', code_challenge: ch, code_challenge_method: 'S256', token_access_type: 'offline', redirect_uri: dbxRedirect() });
}
async function dbxTokenPost(params) {
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: DBX_KEY, ...params }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.error || ('Dropbox ' + r.status)); return j;
}
async function dbxVolverDeOAuth() {
  const q = new URLSearchParams(location.search), code = q.get('code'); if (!code && !q.get('error')) return false;
  history.replaceState(null, '', dbxRedirect() + location.hash);
  if (!code) return false;
  let ver = ''; try { ver = sessionStorage.getItem('vf_pkce') || ''; sessionStorage.removeItem('vf_pkce'); } catch (e) { }
  const j = await dbxTokenPost({ grant_type: 'authorization_code', code, code_verifier: ver, redirect_uri: dbxRedirect() });
  if (j.refresh_token) lsSet(DBX_LS, j.refresh_token); DBF.at = j.access_token; DBF.atExp = Date.now() + (j.expires_in || 3600) * 1000 - 60000;
  return true;
}
async function dbxAT() {
  if (DBF.at && Date.now() < DBF.atExp) return DBF.at;
  const rt = lsGet(DBX_LS); if (!rt) throw Object.assign(new Error('Equipo no conectado a Dropbox'), { sinToken: true });
  const j = await dbxTokenPost({ grant_type: 'refresh_token', refresh_token: rt });
  DBF.at = j.access_token; DBF.atExp = Date.now() + (j.expires_in || 3600) * 1000 - 60000; return DBF.at;
}
async function dbxApi(url, args, body, json = true) {
  const at = await dbxAT();
  const h = { Authorization: 'Bearer ' + at };
  if (json) { h['Content-Type'] = 'application/json'; } else { h['Dropbox-API-Arg'] = JSON.stringify(args).replace(/[\u007f-￿]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)); if (body) h['Content-Type'] = 'application/octet-stream'; }
  const r = await fetch(url, { method: 'POST', headers: h, body: json ? JSON.stringify(args) : body });
  if (r.status === 401) { DBF.at = ''; const j = await r.json().catch(() => ({})); if (/invalid_access_token|expired/.test(JSON.stringify(j))) { lsSet(DBX_LS, ''); } throw Object.assign(new Error('Sesión de Dropbox vencida'), { sinToken: true }); }
  return r;
}

/* ---------- llave de empresa (token cifrado con la clave de empresa) ---------- */
async function llaveDerivar(clave, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function llaveCrear(clave) {
  const rt = lsGet(DBX_LS); if (!rt) throw new Error('Este equipo no está conectado a Dropbox');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llaveDerivar(clave, salt), new TextEncoder().encode(rt)));
  return { v: 1, app: DBX_KEY, s: b64e(salt), iv: b64e(iv), c: b64e(c), creada: new Date().toISOString() };
}
async function llaveAbrir(L, clave) {
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(L.iv) }, await llaveDerivar(clave, b64d(L.s)), b64d(L.c));
  return new TextDecoder().decode(p);
}
async function idUsuario(usr) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vf:' + String(usr).trim().toLowerCase()))); return [...h.slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function llaveCifrar(texto, clave) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llaveDerivar(clave, salt), new TextEncoder().encode(texto)));
  return { s: b64e(salt), iv: b64e(iv), c: b64e(c) };
}
const claveUsuario = (usr, pw) => String(usr).trim().toLowerCase() + '\n' + pw;
/* Llaves de acceso por usuario: el acceso a Dropbox va cifrado con una clave derivada del usuario y de la
   huella de su contraseña (la misma que guarda el sistema). Así TODOS los usuarios activos pueden entrar desde
   cualquier equipo solo con su usuario y contraseña. Un equipo conectado las regenera solo cuando cambian. */
let _llSync = false;
async function llavesSincronizar(publicar = true) {
  if (!GH_MODE || _llSync || !DB?.usuarios || (typeof SB !== 'undefined' && SB.on)) return; const rt = lsGet(DBX_LS); if (!rt) return; _llSync = true;
  try {
    DB.llaves = DB.llaves || {}; DB.llavesH = DB.llavesH || {}; let cambio = false; const vivos = new Set();
    for (const u of DB.usuarios) {
      if (!u.usuario || !u.hash || !u.salt || !estadoUsuario(u).ok) continue;
      const id = await idUsuario(u.usuario); vivos.add(id);
      const firma = u.hash + '|' + rt.slice(-8);
      if (DB.llavesH[id] === firma && DB.llaves[id]?.p) continue;
      DB.llaves[id] = { p: u.salt, ...(await llaveCifrar(rt, claveUsuario(u.usuario, u.hash))) }; DB.llavesH[id] = firma; cambio = true;
    }
    for (const id of Object.keys(DB.llaves)) if (!vivos.has(id)) { delete DB.llaves[id]; delete DB.llavesH[id]; cambio = true; }
    if (cambio) { save(); if (publicar) await llavesPublicar(); }
  } catch (e) { console.warn('llaves', e); } finally { _llSync = false; }
}
function llaveUsuario() { setTimeout(() => llavesSincronizar(), 1500); }
function llavesQuitar() { setTimeout(() => llavesSincronizar(), 1500); }
const GH_REPO = 'VIESFRUT-FRUTESCA/sistema-nomina-viesfrut';
async function llavesPublicar(forzar) {
  const doc = JSON.stringify({ v: 2, app: DBX_KEY, u: DB.llaves || {}, ...(DB.llaveEmpresa ? { s: DB.llaveEmpresa.s, iv: DB.llaveEmpresa.iv, c: DB.llaveEmpresa.c } : {}), act: new Date().toISOString() });
  try { await dbxApi('https://content.dropboxapi.com/2/files/upload', { path: '/llave.json', mode: 'overwrite', mute: true }, new Blob([doc]), false); } catch (e) { }
  const pat = lsGet('vf_gh_pat'); if (!pat) { if (forzar) download(new Blob([doc], { type: 'application/json' }), 'llave.json'); return false; }
  const api = `https://api.github.com/repos/${GH_REPO}/contents/llave.json`, H = { Authorization: 'Bearer ' + pat, Accept: 'application/vnd.github+json' };
  let sha; try { const r = await fetch(api, { headers: H }); if (r.ok) sha = (await r.json()).sha; } catch (e) { }
  const r = await fetch(api, { method: 'PUT', headers: H, body: JSON.stringify({ message: 'Actualiza llaves de acceso', content: b64e(new TextEncoder().encode(doc)), sha }) });
  if (!r.ok) { console.warn('GitHub', r.status); if (forzar) avisar('No se pudo publicar en GitHub (' + r.status + '). Revise el token.'); return false; }
  if (forzar) toast('Llaves publicadas en el sitio'); return true;
}
async function configurarPublicacion() {
  const t = await pedir('Pegue el token de GitHub (permiso Contents: escritura sobre el repositorio del sistema). Se guarda solo en este equipo:', ''); if (t == null) return;
  lsSet('vf_gh_pat', t.trim()); if (await llavesPublicar(true)) avisar('Listo: las llaves de acceso se publicarán solas cada vez que un usuario entre o cambie su contraseña.');
}
async function llaveSitio() { try { const r = await fetch('llave.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && (j.c || j.u)) return j; } } catch (e) { } return null; }
async function generarLlaveEmpresa() {
  const c1 = await pedir('Clave de empresa nueva (mínimo 12 caracteres). Se escribe una sola vez en cada equipo nuevo:', ''); if (c1 == null) return;
  if (c1.length < 12) return avisar('La clave de empresa debe tener al menos 12 caracteres.');
  const c2 = await pedir('Repita la clave de empresa:', ''); if (c2 !== c1) return avisar('Las claves no coinciden.');
  const L = await llaveCrear(c1); DB.llaveEmpresa = L; save(); await llavesPublicar(true);
  audit('Llave de empresa generada');
}

/* ---------- lectura / escritura de la base ---------- */
async function dbfLeer() {
  const r = await dbxApi('https://content.dropboxapi.com/2/files/download', { path: DBF.name }, null, false);
  if (r.status === 409) { const j = await r.json().catch(() => ({})); if (/not_found/.test(JSON.stringify(j))) return null; throw new Error('Dropbox: ' + JSON.stringify(j.error_summary || j)); }
  if (!r.ok) throw new Error('Dropbox ' + r.status);
  try { DBF.rev = JSON.parse(r.headers.get('Dropbox-API-Result') || '{}').rev || ''; } catch (e) { }
  return JSON.parse(await bytesATexto(new Uint8Array(await r.arrayBuffer())));
}
async function dbfRevActual() { const r = await dbxApi('https://api.dropboxapi.com/2/files/get_metadata', { path: DBF.name }); if (!r.ok) return ''; return (await r.json()).rev || ''; }
async function dbfEscribir(forzar) {
  if (!DBF.dir || DBF.busy) { if (DBF.busy) dbfProgramar(800); return; } DBF.busy = true;
  try {
    const hoy = todayIso();
    if (DBF.rev && DBF.bkDia !== hoy) { try { await dbxApi('https://api.dropboxapi.com/2/files/copy_v2', { from_path: DBF.name, to_path: `/RESPALDOS BASE/BASE ${hoy}.json.gz`, autorename: false }); } catch (e) { } DBF.bkDia = hoy;
      try { const r = await dbxApi('https://api.dropboxapi.com/2/files/list_folder', { path: '/RESPALDOS BASE' }); if (r.ok) { const L = (await r.json()).entries.map(e => e.name).filter(n => /^BASE \d{4}-\d{2}-\d{2}\.json\.gz$/.test(n)).sort(); for (const n of L.slice(0, Math.max(0, L.length - 30))) await dbxApi('https://api.dropboxapi.com/2/files/delete_v2', { path: '/RESPALDOS BASE/' + n }); } } catch (e) { } }
    const o = { ...DB, labores: DB.labores.map(({ _a, ...l }) => l), _guardadoPor: USR?.usuario || '', _equipo: navegador() };
    const bytes = await gzBytes(JSON.stringify(o));
    const mode = forzar || !DBF.rev ? 'overwrite' : { '.tag': 'update', update: DBF.rev };
    const r = await dbxApi('https://content.dropboxapi.com/2/files/upload', { path: DBF.name, mode, mute: true, strict_conflict: true }, new Blob([bytes]), false);
    if (r.status === 409) { DBF.busy = false; return dbfConflicto(); }
    if (!r.ok) throw new Error('Dropbox ' + r.status + ' ' + (await r.text()).slice(0, 120));
    DBF.rev = (await r.json()).rev || ''; _pend = false;
    $('#saveState').textContent = 'Guardado en Dropbox ' + new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { console.error(e); $('#saveState').innerHTML = '<b style="color:#ffb4b4">No se pudo guardar en Dropbox.</b> ' + esc(e.message || e); if (navigator.onLine) dbfProgramar(15000); }
  finally { DBF.busy = false; }
}
function dbfProgramar(ms = 1500) { clearTimeout(DBF.timer); DBF.timer = setTimeout(() => dbfEscribir(), ms); }
async function dbfConflicto() {
  const o = await dialogo({ msg: 'La base en Dropbox fue guardada también desde otra ventana o equipo.\n\n• Guardar mis cambios: guarda lo que usted acaba de hacer (recomendado si solo trabaja usted).\n• Descartar y recargar: trae la versión de Dropbox y se pierden sus cambios recientes.', ok: 'Guardar mis cambios', cancel: 'Descartar y recargar' });
  if (o) { await dbfEscribir(true); } else { _pend = false; location.reload(); }
}
async function dbfCambiosExternos() { // al volver a la ventana, revisa si otro equipo guardó
  if (!DBF.dir || _pend || DBF.busy || (typeof SB !== 'undefined' && SB.on)) return; try { const rv = await dbfRevActual(); if (rv && DBF.rev && rv !== DBF.rev) { if (await confirmar('Hay cambios guardados desde otro equipo en Dropbox. ¿Recargar para verlos?')) location.reload(); else DBF.rev = rv; } } catch (e) { }
}
function dbfPantalla(html) { const L = $('#login'); L.classList.add('on'); L.innerHTML = `<div class="lbox" style="max-width:520px"><div class="lbrand"><b>VIESFRUT · Nómina</b><span>Base de datos en Dropbox (nube)</span></div>${html}</div>`; return L; }

/* ---------- arranque ---------- */
async function dbfCargarInicial() {
  try { await dbxVolverDeOAuth(); } catch (e) { toast('No se pudo conectar Dropbox: ' + e.message, 5000); }
  for (;;) {
    if (lsGet(DBX_LS)) { try { await dbxAT(); DBF.dir = true; break; } catch (e) { if (!e.sinToken && !/invalid_grant/.test(e.message)) { dbfPantalla(`<div class="errbox">No hay conexión con Dropbox: ${esc(e.message || e)}</div><button class="btn pri" style="width:100%;margin-top:10px" onclick="location.reload()">Reintentar</button>`); return new Promise(() => { }); } lsSet(DBX_LS, ''); } }
    const L = await llaveSitio();
    await new Promise(res => {
      if (L) {
        const conEmpresa = !!L.c;
        dbfPantalla(`<h3>Iniciar sesión</h3>
          <label class="f">Usuario<input type="text" id="dbxU" autocomplete="username"></label>
          <label class="f">Contraseña<input type="password" id="dbxW" autocomplete="current-password"></label>
          ${conEmpresa ? `<details class="small" style="margin:4px 0"><summary>¿Usuario nuevo en este equipo? Clave de empresa</summary><label class="f">Clave de empresa<input type="password" id="dbxClave" autocomplete="off"></label></details>` : ''}
          <button class="btn pri" id="dbxEntrar" style="width:100%;margin:8px 0">Ingresar</button><div id="dbxMsg"></div>
          <p class="small muted" style="margin-top:14px">¿Propietario de la cuenta de Dropbox? <a href="#" id="dbxOauth">Conectar con Dropbox</a></p>`);
        const go = async () => {
          const b = $('#dbxEntrar'), usr = $('#dbxU').value.trim().toLowerCase(), pw = $('#dbxW').value; b.disabled = true; b.textContent = 'Verificando…';
          let rt = null;
          try { const e = (L.u || {})[await idUsuario(usr)]; if (e) rt = await llaveAbrir(e, claveUsuario(usr, e.p ? hashPwd(pw, e.p) : pw)); } catch (e) { }
          if (!rt && conEmpresa && $('#dbxClave')?.value) { try { rt = await llaveAbrir(L, $('#dbxClave').value); } catch (e) { } }
          if (rt) { lsSet(DBX_LS, rt); window.__preLogin = { u: usr, w: pw }; res(); return; }
          $('#dbxMsg').innerHTML = '<div class="errbox">Usuario o contraseña incorrectos. Si es la primera vez que entra desde un equipo, primero ingrese una vez en un equipo ya conectado (o use la clave de empresa).</div>'; b.disabled = false; b.textContent = 'Ingresar';
        };
        $('#dbxEntrar').onclick = go; ['#dbxU', '#dbxW', '#dbxClave'].forEach(k => { if ($(k)) $(k).onkeydown = e => { if (e.key === 'Enter') go(); }; }); setTimeout(() => $('#dbxU')?.focus(), 50);
        $('#dbxOauth').onclick = e => { e.preventDefault(); dbxConectar(); };
        return;
      }
      dbfPantalla(`<p class="small">Para activar el sistema, el propietario de la cuenta de Dropbox de la empresa debe conectarlo <b>una sola vez</b>.</p>
        <button class="btn pri" id="dbxOauth" style="width:100%;margin:4px 0">☁️ Conectar con la cuenta de Dropbox</button>`);
      $('#dbxOauth').onclick = () => dbxConectar();
    });
  }
  dbfPantalla('<p>Abriendo la base desde Dropbox…</p>');
  let st = null; try { st = await dbfLeer(); } catch (e) { dbfPantalla(`<div class="errbox">No se pudo leer la base: ${esc(e.message || e)}</div><button class="btn pri" style="width:100%;margin-top:10px" onclick="location.reload()">Reintentar</button>`); return new Promise(() => { }); }
  if (st) { $('#login').classList.remove('on'); return st; }
  return await new Promise(res => {
    dbfPantalla(`<p>La base todavía no existe en Dropbox. Cárguela una sola vez desde un respaldo del sistema anterior (<b>Datos → Descargar respaldo de la base</b>).</p>
      <label class="btn pri" style="width:100%;margin:8px 0;text-align:center">⬆ Cargar respaldo (.zip)<input type="file" id="dbfImp" accept=".zip,.json,.gz" hidden></label>
      <button class="btn" id="dbfNew" style="width:100%">Empezar con una base vacía</button><div id="dbfMsg"></div>`);
    $('#dbfImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('#dbfMsg').innerHTML = '<p class="small">Subiendo a Dropbox…</p>'; try { const o = JSON.parse(await leerArchivoTexto(f)); if (!o.labores || !o.personal) throw new Error('El archivo no es un respaldo del sistema'); DB = o; await dbfEscribir(true); if (!DBF.rev) throw new Error('No se pudo guardar en Dropbox'); $('#login').classList.remove('on'); res(o); } catch (x) { $('#dbfMsg').innerHTML = `<div class="errbox">${esc(x.message || x)}</div>`; } };
    $('#dbfNew').onclick = async () => { if (!await confirmar('¿Crear una base nueva vacía en Dropbox?')) return; $('#login').classList.remove('on'); res(null); };
  });
}
if (GH_MODE) { window.addEventListener('focus', () => setTimeout(dbfCambiosExternos, 400)); }
if (GH_MODE) setInterval(() => { if (DBF.dir && typeof USR !== 'undefined' && USR) llavesSincronizar(); }, 60000);
if (GH_MODE && !/[?&]dropbox=1/.test(location.search) ? false : GH_MODE) try { // aviso si el sistema está abierto en otra pestaña del mismo navegador (evita guardar versiones distintas)
  const bc = new BroadcastChannel('vf_nomina'); bc.onmessage = e => { if (e.data === 'hola') bc.postMessage('aqui'); else if (e.data === 'aqui' && !window.__vfAviso) { window.__vfAviso = 1; toast('⚠ El sistema ya está abierto en otra pestaña. Trabaje en una sola para no perder cambios.', 8000); } };
  bc.postMessage('hola');
} catch (e) { }
