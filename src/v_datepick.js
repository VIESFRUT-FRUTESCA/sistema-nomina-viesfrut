/* ===== Selector de fecha con semana agrícola (reemplaza el calendario nativo en todos los campos de fecha) ===== */
const DPK = { el: null, inp: null, y: 0, m: 0 };
const MES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function dpInicioSemana(iso) { try { const o = opInfo(iso); return weekRange(o.anio, o.semana).ini; } catch (e) { return addDays(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7)); } }
function dpRender() {
  const { y, m, inp } = DPK, sel = inp.value, hoy = todayIso(), first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const last = tToIso(isoToT(`${m === 11 ? y + 1 : y}-${String(m === 11 ? 1 : m + 2).padStart(2, '0')}-01`) - DAY);
  let ini = dpInicioSemana(first); const rows = [];
  while (ini <= last) { rows.push(ini); ini = addDays(ini, 7); }
  const conDatos = new Set(typeof fechasConDatos === 'function' ? fechasConDatos() : []), mn = inp.min || '', mx = inp.max || '';
  const dn = ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SA'], hdr = Array.from({ length: 7 }, (_, k) => dn[new Date(addDays(rows[0], k) + 'T12:00:00').getDay()]);
  DPK.el.innerHTML = `<div class="dpH"><button data-dpn="-1" title="Mes anterior">‹</button><b>${MES_ES[m]} ${y}</b><button data-dpn="1" title="Mes siguiente">›</button></div>
   <table class="dpT"><thead><tr><th class="dpS">Sem</th>${hdr.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${rows.map(r => { const o = opInfo(r); return `<tr><td class="dpS" data-dpw="${r}" title="Semana agrícola ${o.semana} · ${o.anio} (clic: elegir el primer día)">${o.semana}</td>${Array.from({ length: 7 }, (_, k) => { const d = addDays(r, k), fuera = d.slice(5, 7) !== String(m + 1).padStart(2, '0'), dis = (mn && d < mn) || (mx && d > mx); return `<td><button data-dpd="${d}" class="${fuera ? 'out ' : ''}${d === sel ? 'sel ' : ''}${d === hoy ? 'hoy ' : ''}${conDatos.has(d) ? 'dat' : ''}" ${dis ? 'disabled' : ''}>${+d.slice(8)}</button></td>`; }).join('')}</tr>`; }).join('')}</tbody></table>
   <div class="dpF"><button data-dpx="clr">Borrar</button><span class="small muted">${sel ? 'Sem. agrícola ' + opInfo(sel).semana : ''}<i class="dpDot"></i> con datos</span><button data-dpx="hoy">Hoy</button></div>`;
  DPK.el.querySelectorAll('[data-dpn]').forEach(b => b.onclick = e => { e.stopPropagation(); DPK.m += +b.dataset.dpn; if (DPK.m < 0) { DPK.m = 11; DPK.y--; } if (DPK.m > 11) { DPK.m = 0; DPK.y++; } dpRender(); });
  DPK.el.querySelectorAll('[data-dpd]').forEach(b => b.onclick = () => dpSet(b.dataset.dpd));
  DPK.el.querySelectorAll('[data-dpw]').forEach(b => b.onclick = () => dpSet(b.dataset.dpw));
  DPK.el.querySelector('[data-dpx="clr"]').onclick = () => dpSet('');
  DPK.el.querySelector('[data-dpx="hoy"]').onclick = () => dpSet(hoy);
}
function dpSet(v) { const i = DPK.inp; dpClose(); if (!i) return; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }
function dpClose() { if (DPK.el) DPK.el.remove(); DPK.el = null; DPK.inp = null; }
function dpOpen(inp) {
  dpClose(); const v = inp.value || todayIso(); DPK.inp = inp; DPK.y = +v.slice(0, 4); DPK.m = +v.slice(5, 7) - 1;
  const el = DPK.el = document.createElement('div'); el.className = 'dpPop'; document.body.appendChild(el); dpRender();
  const r = inp.getBoundingClientRect(), w = 300, h = el.offsetHeight; let x = r.left, yy = r.bottom + 4;
  if (x + w > innerWidth - 8) x = innerWidth - w - 8; if (yy + h > innerHeight - 8) yy = Math.max(8, r.top - h - 4);
  el.style.left = x + 'px'; el.style.top = yy + 'px';
}
document.addEventListener('click', e => {
  const i = e.target.closest && e.target.closest('input[type=date]');
  if (i && !i.disabled && !i.readOnly) { e.preventDefault(); if (DPK.inp !== i) dpOpen(i); return; }
  if (DPK.el && !e.target.closest('.dpPop')) dpClose();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && DPK.el) dpClose(); if (DPK.inp && e.target === DPK.inp && e.key !== 'Tab') dpClose(); });
window.addEventListener('scroll', () => { if (DPK.el) dpClose(); }, true);
