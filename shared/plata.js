/* G243 💰 Tu plata real (propio de Despega, no del núcleo): tarjeta del Inicio y números de Caja → Finanzas, SOLO para el dueño.
   Los números los da el servidor (plata_real: Caja + equipo + pedidos). Sin internet, calcular() usa la MISMA fórmula con lo del teléfono.
   Si cambia la fórmula: cambiarla en plata_real (supabase/instalar.sql) y aquí. */
(function () {
  'use strict';
  const IC = (n, c) => (window.CodeFixIconos ? window.CodeFixIconos.ic(n, c) : '');
  const esc = (s) => Core.esc(s == null ? '' : String(s));
  const $$ = (n) => { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + Core.money(Math.abs(n)); };
  const dia = (menos) => new Date(Date.now() - (menos || 0) * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });  // fecha de Chile
  const PER = { hoy: 'Hoy', semana: '7 días', mes: 'Mes' };
  const rango = (p) => { const h = dia(); return { p_desde: p === 'mes' ? h.slice(0, 8) + '01' : p === 'semana' ? dia(6) : h, p_hasta: h }; };
  const sinRed = (e) => navigator.onLine === false || /conexión/i.test((e && e.message) || '');

  // Lo último que dio el servidor queda en este teléfono (por cuenta) para mostrarlo al tiro y sin internet.
  const caja = () => Core.store('plata:' + ((window.Cuenta && Cuenta.account) || {}).id);
  const guardado = (p) => { const d = caja().get(p, null), r = rango(p); return d && d.desde === r.p_desde && d.hasta === r.p_hasta ? d : null; };
  async function traer(p) {
    const d = await Cuenta.rpc('plata_real', rango(p));
    if (!d || d.ganancia == null) throw new Error('Sin datos');
    caja().set(p, d); if (d.ajustes) caja().set('ajustes', d.ajustes);
    return d;
  }
  const ajustes = () => Object.assign({ vende_iva: true, costos_iva: true }, caja().get('ajustes', null));

  // Misma fórmula que plata_real(). Montos con IVA.
  function calcular(x) {
    const a = ajustes(), iva = (n) => Math.round(n - n / 1.19), v = Math.round(x.vendido), c = Math.round(x.costo), g = Math.round(x.gastos);
    const iv = a.vende_iva ? iva(x.vendido) : 0, ic = a.vende_iva && a.costos_iva ? iva(x.costo) : 0, guardar = Math.max(0, iv - ic);
    return { vendido: v, costo: c, iva_ventas: iv, iva_compras: ic, iva_guardar: guardar, gastos: g, ganancia: v - c - guardar - g, ajustes: a };
  }

  if (!document.getElementById('plata-css')) {
    const s = document.createElement('style'); s.id = 'plata-css';
    s.textContent = '.plata .seg{flex-wrap:nowrap;margin:0 0 10px}.plata .seg button{flex:1;min-width:0;min-height:40px;padding:8px 6px}' +
      '.plata-g{font-size:28px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums;margin:2px 0 8px}.plata-g.mal{color:var(--cfx-mal-tx,var(--bad))}' +
      '.plata-f{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:36px;border-top:1px solid var(--line)}.plata-f b{white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.plata-av{border:1px solid #f59e0b;border-radius:12px;padding:10px 12px;margin:10px 0 0}.plata-av p{margin:0 0 8px}.plata-c{display:flex;align-items:center;gap:10px;margin:8px 0}.plata-c span{flex:1;min-width:0;overflow-wrap:anywhere}.plata-c input{flex:none;width:112px}' +
      '.plata-d{margin-top:8px}.plata-d summary{cursor:pointer;font-weight:700;min-height:40px;display:flex;align-items:center}.plata-d p{margin:0 0 8px}.plata-d label.plata-sw{display:flex;align-items:center;gap:10px;min-height:44px;margin:0}.plata-d .plata-sw input{flex:none}';
    document.head.appendChild(s);
  }

  // Aviso de productos sin costo + "¿Cómo se calcula?". d = respuesta del servidor; local = números solo de este teléfono.
  function extrasHtml(d, local) {
    const a = d.ajustes || ajustes(), l = d.productos_sin_costo || [], n = +d.n_productos_sin_costo || 0, vs = +d.ventas_sin_costo || 0;
    let h = '';
    if (n) h = '<div class="plata-av"><p>' + IC('alerta', 'ambar') + '<b>' + n + (n === 1 ? ' producto' : ' productos') + ' sin costo:</b> la ganancia sale más alta de lo real.</p>' +
      '<button type="button" class="small" data-plata="costos">Poner ' + (n === 1 ? 'el costo' : 'los costos') + '</button>' +
      '<div data-plata-lista hidden>' + l.map((x) => '<label class="plata-c"><span>' + esc(x.nombre || 'Producto') + '</span><input data-clave="' + esc(x.clave) + '" inputmode="decimal" maxlength="12" placeholder="Costo $" aria-label="Costo de ' + esc(x.nombre || 'Producto') + '"></label>').join('') +
      '<p class="muted">Lo que te cuesta a ti cada unidad. Solo lo ves tú.' + (n > l.length ? ' Van los ' + l.length + ' que más vendes.' : '') + '</p><button type="button" class="small ok" data-plata="guardar">Guardar costos</button></div></div>';
    else if (vs) h = '<div class="plata-av"><p style="margin:0">' + IC('alerta', 'ambar') + vs + (vs === 1 ? ' venta' : ' ventas') + ' sin costo (montos sueltos o encargos): la ganancia sale más alta de lo real.</p></div>';
    h += '<details class="plata-d"><summary>¿Cómo se calcula?</summary>' +
      '<p><b>Ganaste</b> = lo que vendiste − lo que te costó − el IVA por guardar − tus gastos.</p>' +
      '<p><b>IVA por guardar:</b> ' + (a.vende_iva ? 'el IVA de tus ventas (' + $$(d.iva_ventas) + ')' + (a.costos_iva ? ' menos el de tus compras (' + $$(d.iva_compras) + ').' : '. Tus costos van sin IVA a favor.') : 'no se aparta, porque marcaste que no vendes con IVA.') + '</p>' +
      '<label class="plata-sw"><input type="checkbox" data-aj="p_vende_iva"' + (a.vende_iva ? ' checked' : '') + (local ? ' disabled' : '') + '><span>Vendo con IVA</span></label>' +
      '<label class="plata-sw"><input type="checkbox" data-aj="p_costos_iva"' + (a.costos_iva ? ' checked' : '') + (local || !a.vende_iva ? ' disabled' : '') + '><span>Mis costos incluyen IVA</span></label>' +
      (local ? '<p class="muted">Estos dos ajustes se cambian con internet.</p>' : '') +
      '<p class="muted">Suma la Caja (tuya y de tu equipo) y los pedidos pagados o entregados. Las ventas anuladas no cuentan y Mercado Libre no está incluido.</p></details>' +
      '<p class="muted" style="margin:8px 0 0">Es un estimado: no reemplaza a tu contador.</p>';
    return h;
  }
  const ocupado = (el) => { const f = document.activeElement; return [...el.querySelectorAll('[data-clave]')].some((i) => i === f || i.value.trim()); };
  // Pinta sin cerrar lo que la persona tenía abierto.
  function poner(el, html) {
    const det = el.querySelector('details'), ab = det && det.open;
    el.innerHTML = html;
    const d2 = el.querySelector('details'); if (d2 && ab) d2.open = true;
  }
  // Botones de extrasHtml: alCambiar() se llama cuando el servidor ya guardó.
  function escuchar(el, alCambiar) {
    if (el.dataset.plataOk) return; el.dataset.plataOk = '1';
    const aviso = (e, d) => { if (window.CFX_ERRORES) CFX_ERRORES.falla(e, d); Core.toast('⚠️ ' + (e.message || e)); };
    el.addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-plata]'); if (!b) return;
      if (b.dataset.plata === 'costos') { el.querySelector('[data-plata-lista]').hidden = false; b.hidden = true; const i = el.querySelector('[data-clave]'); if (i) i.focus(); return; }
      const campos = [...el.querySelectorAll('[data-clave]')].filter((i) => i.value.trim());
      const lista = campos.map((i) => ({ clave: i.dataset.clave, costo: Core.precioNum(i.value) }));
      const mal = lista.findIndex((x) => !(x.costo > 0 && x.costo < 1e9));
      if (!lista.length || mal >= 0) { (campos[mal] || el.querySelector('[data-clave]')).focus(); return Core.toast('Escribe el costo en pesos (ej: 2.500)'); }
      b.disabled = true;
      try {
        await Cuenta.rpc('costos_guardar', { p_lista: lista });
        campos.forEach((i) => { i.value = ''; }); b.blur();
        Core.toast(lista.length === 1 ? 'Costo guardado' : lista.length + ' costos guardados'); await alCambiar('costos');
      } catch (e) { aviso(e, 'plata: costos'); } finally { b.disabled = false; }
    });
    el.addEventListener('change', async (ev) => {
      const c = ev.target.closest('[data-aj]'); if (!c) return;
      c.disabled = true;
      try { const a = await Cuenta.rpc('plata_ajustar', { [c.dataset.aj]: c.checked }); if (a) caja().set('ajustes', a); Object.keys(PER).forEach((p) => caja().set(p, null)); await alCambiar('ajustes'); }
      catch (e) { c.checked = !c.checked; aviso(e, 'plata: ajustes'); } finally { c.disabled = false; }
    });
  }

  // 💰 Tarjeta del Inicio. Se puede llamar de nuevo: solo refresca los números.
  let per = 'hoy', vez = 0;
  function tarjeta(el) {
    if (!el.dataset.lista) {
      el.dataset.lista = '1'; el.classList.add('plata');
      el.innerHTML = '<h2>' + IC('billete', 'verde') + 'Tu plata real</h2><div class="seg" role="group" aria-label="Período">' +
        Object.keys(PER).map((k) => '<button type="button" class="small" data-per="' + k + '">' + PER[k] + '</button>').join('') + '</div><div data-plata-c></div>';
      el.querySelector('.seg').onclick = (ev) => { const b = ev.target.closest('[data-per]'); if (!b || b.dataset.per === per) return; per = b.dataset.per; refrescar(el, true); };
      escuchar(el.querySelector('[data-plata-c]'), () => refrescar(el, true));
    }
    return refrescar(el);
  }
  async function refrescar(el, obliga) {
    const c = el.querySelector('[data-plata-c]'), p = per, yo = ++vez;
    el.querySelectorAll('[data-per]').forEach((b) => { const on = b.dataset.per === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const pintar = (d, nota) => {
      const g = Math.round(d.ganancia), f = (t, v) => '<div class="plata-f"><span class="muted">' + t + '</span><b>' + $$(v) + '</b></div>';
      poner(c, '<div class="plata-g' + (g < 0 ? ' mal' : '') + '">' + (g < 0 ? 'Perdiste ' : 'Ganaste ') + $$(Math.abs(g)) + '</div>' +
        f('Vendiste', d.vendido) + f('Te costó', d.costo) + f('Guarda para el IVA', d.iva_guardar) + f('Gastos', d.gastos) +
        (nota ? '<p class="muted" style="margin:8px 0 0">' + nota + '</p>' : '') + extrasHtml(d, !!nota));
    };
    const ya = guardado(p), escribiendo = () => !obliga && ocupado(c);
    if (!escribiendo()) { if (ya) pintar(ya); else poner(c, '<div class="plata-g">…</div><p class="muted" style="min-height:144px;margin:0">Calculando…</p>'); }
    try { const d = await traer(p); if (yo === vez && !escribiendo()) pintar(d); }
    catch (e) {
      if (yo !== vez) return;
      // Base sin actualizar todavía: la tarjeta no sale (el resto del Inicio sigue igual).
      if (/plata_real|schema cache/i.test(e.message || '')) { el.classList.add('hidden'); return; }
      if (!sinRed(e) && window.CFX_ERRORES) CFX_ERRORES.falla(e, 'plata: inicio');
      if (escribiendo()) return;
      if (ya) pintar(ya, 'Sin conexión: es lo último que se calculó.');
      else poner(c, '<p class="muted" style="margin:0">' + (sinRed(e) ? 'Sin conexión: se calcula al volver el internet.' : 'No se pudo calcular: ' + esc(e.message)) + '</p>');
    }
  }
  window.CFX_PLATA = { tarjeta, traer, guardado, calcular, extrasHtml, escuchar, poner, ocupado, sinRed, pesos: $$ };
})();
