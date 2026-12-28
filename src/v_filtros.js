/* =====================================================================
   TABLA CON FILTROS · un solo buscador + filtro por columna con búsqueda
   Uso: tablaFiltros(contenedor, clave, columnas, filas, opciones)
     columnas: las mismas de tableHTML; fv(r) = valor para filtrar/buscar
               (obligatorio solo en columnas que únicamente tienen html)
     opciones: h (alto), foot(filas) (totales de lo filtrado), ph (texto del
               buscador), busca(r) (texto extra a buscar), alCambiar(filas, hayFiltro)
   Los filtros se conservan al cambiar de mes o de pestaña (FT[clave]).
   ===================================================================== */
const FT = {}, FT_VACIO = '(vacío)', FT_TOPE = 200;
let ftPop = null;
function ftCerrar() { if (!ftPop) return; ftPop.el.remove(); ftPop.btn.classList.remove('abierto'); ftPop = null; }
document.addEventListener('pointerdown', e => { if (ftPop && !ftPop.el.contains(e.target) && !ftPop.btn.contains(e.target)) ftCerrar(); }, true);
function ftUbicar() { /* la ventana acompaña a su columna; si la columna sale de la pantalla, se cierra */
  const { el, btn } = ftPop, R = btn.getBoundingClientRect(); if (!btn.isConnected || R.bottom < 0 || R.top > innerHeight || R.right < 0 || R.left > innerWidth) return ftCerrar();
  el.style.left = Math.max(8, Math.min(R.left - 8, innerWidth - el.offsetWidth - 8)) + 'px'; el.style.top = Math.max(8, Math.min(R.bottom + 6, innerHeight - el.offsetHeight - 8)) + 'px';
}
document.addEventListener('scroll', e => { if (ftPop && !ftPop.el.contains(e.target)) ftUbicar(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ftPop) { const b = ftPop.btn; e.stopPropagation(); ftCerrar(); b.focus(); } }, true);
function tablaFiltros(host, key, cols, rows, o = {}) {
  ftCerrar();
  const st = FT[key] = FT[key] || { q: '', c: {} };
  const crudo = (c, r) => c.fv ? c.fv(r) : c.f ? c.f(r) : c.k ? r[c.k] : '';
  const F = cols.map((c, i) => ({ c, i, h: c.h, num: !!c.n })).filter(x => x.h);
  for (const h of Object.keys(st.c)) if (!F.some(x => x.h === h)) delete st.c[h];
  const val = (x, r) => x.num ? r2(N(crudo(x.c, r))) : String(crudo(x.c, r) ?? '').trim() || FT_VACIO;
  const txt = new Map(rows.map(r => [r, norm(F.filter(x => !x.num).map(x => crudo(x.c, r) ?? '').join(' ') + ' ' + (o.busca ? o.busca(r) : ''))]));
  const pasaCol = (x, r) => { const f = st.c[x.h]; if (!f) return true; const v = val(x, r); return x.num ? (f.min == null || v >= f.min) && (f.max == null || v <= f.max) : f.v.includes(v); };
  const pasa = (r, salvo) => norm(st.q).split(' ').every(p => txt.get(r).includes(p)) && F.every(x => x === salvo || pasaCol(x, r));
  host.innerHTML = `<div class="ftBar noprint"><input type="search" class="ftQ" value="${esc(st.q)}" placeholder="🔍 ${esc(o.ph || 'Buscar en la tabla')}" aria-label="Buscar en la tabla"><span class="ftN" aria-live="polite"></span><span class="ftChips"></span><button class="btn sm ftX" type="button">Quitar filtros</button></div>${tableHTML(cols, rows, { h: o.h, foot: o.foot && o.foot(rows) })}<div class="ftNada" hidden>Ningún registro coincide con los filtros.</div>`;
  const tb = $('table', host), tr = new Map(rows.map((r, i) => [r, tb.tBodies[0].rows[i]])), ths = tb.tHead.rows[0].cells;
  F.forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ftB noprint'; b.title = b.ariaLabel = 'Filtrar ' + x.h; b.innerHTML = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M1 2h10L7.2 6.6V11L4.8 9.6v-3z" fill="currentColor"/></svg>';
    b.onclick = e => { e.stopPropagation(); if (ftPop?.btn === b) ftCerrar(); else abrir(x, b); }; x.b = b; ths[x.i].appendChild(b); });
  const fijar = (x, f) => { if (f) st.c[x.h] = f; else delete st.c[x.h]; aplicar(); };
  const lbl = x => { const f = st.c[x.h]; return x.num ? (f.min != null && f.max != null ? `${fmt(f.min)} a ${fmt(f.max)}` : f.min != null ? `desde ${fmt(f.min)}` : `hasta ${fmt(f.max)}`) : f.v.length === 1 ? f.v[0] : f.v.length + ' valores'; };
  function aplicar() {
    const vis = rows.filter(r => pasa(r)), s = new Set(vis), act = F.filter(x => st.c[x.h]), hay = !!st.q.trim() || act.length > 0;
    tr.forEach((t, r) => { t.style.display = s.has(r) ? '' : 'none'; });
    F.forEach(x => x.b.classList.toggle('on', !!st.c[x.h]));
    $('.ftN', host).textContent = hay ? `${fmt0(vis.length)} de ${fmt0(rows.length)}` : `${fmt0(rows.length)} registros`;
    $('.ftChips', host).innerHTML = act.map(x => `<button type="button" class="ftChip" data-i="${x.i}" title="Quitar este filtro">${esc(x.h)}: <b>${esc(lbl(x))}</b> ✕</button>`).join('');
    $$('.ftChip', host).forEach(b => b.onclick = () => fijar(F.find(x => x.i === +b.dataset.i), null));
    $('.ftX', host).hidden = !hay; $('.ftNada', host).hidden = !(hay && !vis.length);
    if (o.foot && tb.tFoot) o.foot(vis).forEach((v, i) => { if (tb.tFoot.rows[0].cells[i]) tb.tFoot.rows[0].cells[i].innerHTML = v ?? ''; });
    if (o.alCambiar) o.alCambiar(vis, hay);
  }
  function abrir(x, btn) {
    ftCerrar(); const el = document.createElement('div'); el.className = 'ftPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Filtrar ' + x.h);
    const pie = '<div class="ftPie"><button type="button" class="btn sm" data-l>Limpiar</button><button type="button" class="btn sm pri" data-ok>Listo</button></div>';
    if (x.num) {
      const f = st.c[x.h] || {};
      el.innerHTML = `<b class="ftT">${esc(x.h)}</b><div class="ftR"><label class="f">Desde<input type="number" step="any" data-a value="${f.min ?? ''}"></label><label class="f">Hasta<input type="number" step="any" data-z value="${f.max ?? ''}"></label></div>${pie}`;
      const a = $('[data-a]', el), z = $('[data-z]', el), num = i => i.value === '' ? null : +i.value;
      a.oninput = z.oninput = () => fijar(x, num(a) == null && num(z) == null ? null : { min: num(a), max: num(z) });
      a.onkeydown = z.onkeydown = e => { if (e.key === 'Enter') ftCerrar(); };
    } else {
      /* solo se ofrecen los valores que quedan con los demás filtros, más los ya marcados */
      const n = new Map(); rows.forEach(r => { if (pasa(r, x)) { const v = val(x, r); n.set(v, (n.get(v) || 0) + 1); } }); (st.c[x.h]?.v || []).forEach(v => n.has(v) || n.set(v, 0));
      const ord = v => v === FT_VACIO ? '\uffff' : /^\d\d\/\d\d\/\d{4}$/.test(v) ? v.slice(6) + v.slice(3, 5) + v.slice(0, 2) : v, L = [...n.keys()].sort((a, b) => ord(a).localeCompare(ord(b), 'es', { numeric: true }));
      el.innerHTML = `<b class="ftT">${esc(x.h)}</b><input type="search" data-q placeholder="🔍 Buscar ${esc(x.h.toLowerCase())}" aria-label="Buscar ${esc(x.h)}"><label class="ftO ftTodo"><input type="checkbox" data-t><span></span></label><div class="ftL"></div>${pie}`;
      const q = $('[data-q]', el), todo = $('[data-t]', el), caja = $('.ftL', el); let hall = L;
      const sel = () => new Set(st.c[x.h]?.v || []), poner = s => fijar(x, s.size ? { v: [...s] } : null);
      const marcaTodo = () => { const s = sel(), k = hall.filter(v => s.has(v)).length; todo.checked = k > 0 && k === hall.length; todo.indeterminate = k > 0 && k < hall.length; };
      const lista = () => { const s = sel(), t = norm(q.value).split(' '); hall = L.filter(v => t.every(p => norm(v).includes(p)));
        $('.ftTodo span', el).textContent = q.value.trim() ? `Marcar lo encontrado (${hall.length})` : 'Marcar todo'; todo.disabled = !hall.length;
        caja.innerHTML = hall.slice(0, FT_TOPE).map((v, i) => `<label class="ftO"><input type="checkbox" data-v="${i}" ${s.has(v) ? 'checked' : ''}><span>${esc(v)}</span><i>${n.get(v)}</i></label>`).join('') + (hall.length > FT_TOPE ? `<p class="small muted">Hay ${hall.length - FT_TOPE} más: escriba para encontrarlos.</p>` : '') || '<p class="small muted">Sin coincidencias</p>'; marcaTodo(); };
      caja.onchange = e => { const s = sel(), v = hall[+e.target.dataset.v]; e.target.checked ? s.add(v) : s.delete(v); poner(s); marcaTodo(); };
      todo.onchange = () => { const s = sel(); hall.forEach(v => todo.checked ? s.add(v) : s.delete(v)); poner(s); lista(); };
      q.oninput = lista; q.onkeydown = e => { if (e.key !== 'Enter') return; if (q.value.trim() && hall.length) { const s = sel(); hall.forEach(v => s.add(v)); poner(s); } ftCerrar(); };
      lista();
    }
    $('[data-l]', el).onclick = () => { fijar(x, null); ftCerrar(); }; $('[data-ok]', el).onclick = ftCerrar;
    document.body.appendChild(el); btn.classList.add('abierto'); ftPop = { el, btn }; ftUbicar();
    if (ftPop && matchMedia('(pointer:fine)').matches) $('input', el)?.focus({ preventScroll: true });
  }
  $('.ftQ', host).oninput = e => { st.q = e.target.value; aplicar(); };
  $('.ftX', host).onclick = () => { ftCerrar(); st.q = ''; st.c = {}; $('.ftQ', host).value = ''; aplicar(); };
  aplicar();
}
