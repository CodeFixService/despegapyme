(async function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // QA 1.4 · Íconos escritos en el código (núcleo iconos.js, cargado en el <head>): IC('carro') → <span class="ic-e"><svg>…</svg></span>.
  // Avisos (toast), preguntas (confirmar/pedir), el comprobante y lo que se manda por WhatsApp siguen con emoji.
  // Botones y links con texto van sin "+" delante: el núcleo (ayuda.js sinMas) lo quita igual; queda solo en textos ("Usa + Otro").
  const IC = (n, c) => CodeFixIconos.ic(n, c);
  // QA 1.8 🔎 barra universal (núcleo CFX_FILTRO, modo datos): se monta una vez; pintar() usa filtrar(lista, acc).
  let fxRep = null, fxGas = null;  // barras en modo pantalla (Reporte → Detalle y Gastos)
  function barraDatos(id, cfg, pintar) {
    let fx = null, listo = false; const nodo = document.getElementById(id);
    if (nodo && window.CFX_FILTRO) CFX_FILTRO.montar(nodo, Object.assign({ alCambiar: (e, c) => { fx = c; if (listo) pintar(); } }, cfg));
    listo = true;
    return { filtrar: (L, acc) => (fx ? fx.filtrar(L, acc) : L), estado: () => (fx ? fx.estado : { q: '', g: {} }) };
  }
  Core.registerSW('../../');
  Core.marca();
  const cuenta = await Cuenta.require('../../');
  // Clientes: Caja privada solo con Premium (sus productos no se publican en ningún lado).
  const esCliente = cuenta.role === 'client';
  if (esCliente && !cuenta.is_pro) { location.replace('../../#plan'); return; }
  const equipo = cuenta.role === 'equipo';
  Cuenta.nav(esCliente ? 'cuenta' : 'caja');
  const db = Core.store('caja:' + cuenta.id);
  let gruposAbiertos = db.get('gruposAbiertos', []);  // G202 #24: categorías abiertas en Productos
  if (!localStorage.getItem('caja:migrado')) {
    const viejo = Core.store('caja').dump();
    Object.keys(viejo).forEach((k) => { localStorage.setItem(k.replace(/^caja:/, 'caja:' + cuenta.id + ':'), viejo[k]); localStorage.removeItem(k); });
    localStorage.setItem('caja:migrado', '1');
  }
  // G199 📴 Sin internet: cada venta/gasto se sube sola por la bandeja del núcleo (CFX_COLA) a caja_registros, una fila por registro
  // (varios celulares de la misma cuenta se juntan; nunca se pisa el archivo entero). El respaldo diario caja.json sigue igual.
  const COLA = window.CFX_COLA || null;
  if (COLA) COLA.usar(Cuenta.sb, { app: 'despega', uid: cuenta.id });
  async function escribir(rpc, args, etiqueta) {  // hecho → respuesta · sin red → queda ⏳ (undefined) · rechazo → error (no queda en la bandeja)
    if (!COLA) return Cuenta.rpc(rpc, args);
    const r = await COLA.poner(rpc, args, { etiqueta });
    if (r.estado === 'error') { await COLA.descartar(r.op_id, true); throw new Error(r.motivo); }
    return r.resultado;
  }
  const subirReg = (tipo, o, borrado) => escribir('caja_registro_guardar', { p_tipo: tipo, p_id: String(o.id), p_datos: borrado ? {} : o, p_borrado: !!borrado },
    (tipo === 'venta' ? (borrado ? 'Anular venta' : 'Venta ' + '$' + Math.round(o.items ? o.items.reduce((a, l) => a + l.precio * l.cant, 0) : 0).toLocaleString('es-CL')) : (borrado ? 'Borrar gasto' : 'Gasto ' + (o.concepto || '')))).catch(() => {});
  const pro = Cuenta.isPro();
  const FREE_PRODUCTOS = 50, PRO_PRODUCTOS = 200;
  const LIMITE = pro ? PRO_PRODUCTOS : FREE_PRODUCTOS;
  const alLimite = () => Core.toast(pro ? 'Llegaste al máximo de ' + PRO_PRODUCTOS + ' productos'
    : '⭐ Llegaste a ' + FREE_PRODUCTOS + ' productos. Pásate a Pro para tener hasta ' + PRO_PRODUCTOS + ' (o agrupa colores y tallas como opciones).');
  const soloPro = (que) => Core.toast('⭐ ' + que + ' es de la versión Pro');

  // Montos en pesos: sin decimales cuando son enteros.
  const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL', { maximumFractionDigits: 0 });
  // "1.500" = mil quinientos (punto de miles); "2,5" o "2.5" = dos coma cinco.
  const num = (v) => {
    let t = String(v == null ? '' : v).trim().replace(/[$\s]/g, '');
    t = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.');
    const n = parseFloat(t);
    return isNaN(n) ? NaN : n;
  };

  let productos = db.get('productos', []).map((p) => Object.assign({ categoria: '', publicado: false, premium: null }, p));
  // Equipo: vende los productos publicados del negocio (sin editar precios ni ver finanzas).
  // Rol en el equipo: vendedor (vende), bodega (inventario) o admin (las dos cosas). Nadie del equipo edita productos ni ve Finanzas.
  const rol = equipo ? (cuenta.equipo_rol || 'vendedor') : '';
  const vende = !equipo || rol !== 'bodega', invEquipo = equipo && rol !== 'vendedor';
  if (equipo) {
    ['tabProd', 'tabFin'].forEach((id) => $(id).classList.add('hidden'));
    if (invEquipo) {
      $('tabProd').classList.remove('hidden');
      $('tabProd').lastChild.textContent = 'Inventario';
      document.querySelectorAll('#v-productos > .card:not(#invCard)').forEach((c) => c.classList.add('hidden'));
    }
    if (!vende) document.querySelectorAll('nav.tabs button[data-v="vender"], nav.tabs button[data-v="reporte"]').forEach((b) => b.classList.add('hidden'));
    try {
      const l = await Cuenta.rpc('catalog_of', { p_negocio: cuenta.negocio_id });
      productos = l.map((x) => ({ id: x.clave, nombre: x.nombre, precio: Number(x.precio), costo: 0, stock: '', categoria: x.categoria || '', publicado: true, ops: x.opciones || '' }));
      db.set('productos', productos);
    } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); /* sin red: usa la copia */ }
  }
  // G156: celular vacío (app limpiada u otro celular) → vuelve solo el último respaldo en la nube de tu Caja (ventas, gastos, productos).
  if (!equipo && !productos.length && !db.get('ventas', []).length && !db.get('gastos', []).length) {
    let ya = false; try { ya = !!sessionStorage.getItem('cajaNube'); sessionStorage.setItem('cajaNube', '1'); } catch (e) { /* sin almacenamiento */ }
    if (!ya) {
      try {
        // QA 0.13: primero se mira si existe (list responde 200 aunque no haya nada); download de un archivo que no está deja un 400 en la consola.
        const st = Cuenta.sb.storage.from('respaldos');
        const { data: hay } = await st.list(cuenta.id, { search: 'caja.json', limit: 10 });
        const { data, error } = (hay || []).some((f) => f.name === 'caja.json') ? await st.download(cuenta.id + '/caja.json') : { error: 1 };
        const o = !error && data ? JSON.parse(await data.text()) : null;
        if (o && o.datos && Object.keys(o.datos).length) { db.load(o.datos); Core.toast('♻️ Recuperamos tu Caja de la nube'); location.reload(); return; }
      } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); /* sin respaldo o sin red: sigue normal */ }
    }
  }
  // G87 E: lo publicado en la vitrina que este teléfono no tiene (caché borrada u otro teléfono) vuelve a aparecer aquí, para editarlo o borrarlo.
  if (!equipo && !esCliente) {
    try {
      const l = await Cuenta.rpc('catalog_of', { p_negocio: cuenta.id });
      const faltan = (l || []).filter((x) => !productos.some((p) => p.id === x.clave));
      if (faltan.length) {
        faltan.forEach((x) => productos.push({ id: x.clave, nombre: x.nombre, precio: Number(x.precio), premium: x.precio_premium == null ? null : Number(x.precio_premium), costo: 0, stock: '', categoria: x.categoria || '', publicado: true, vip: !!x.solo_premium, desc: x.descripcion || '', ops: x.opciones || '' }));
        db.set('productos', productos);
        const nube = db.get('costosNube', {}); faltan.forEach((x) => { delete nube[x.clave]; }); db.set('costosNube', nube);  // G243: vuelve sin costo → se trae el de la base (no se borra)
      }
    } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); /* sin red: queda la copia del teléfono */ }
  }
  // Un solo stock: el del servidor (lo descuentan la Caja y los pedidos online aprobados).
  let pendStock = db.get('stockPend', []);
  async function enviarStock() {
    if (esCliente || !pendStock.length) return;
    if (COLA) {  // G199: el descuento queda en la bandeja (se sube solo y una sola vez); el teléfono ya no lo guarda aparte
      const items = pendStock; pendStock = []; db.set('stockPend', []);
      try { await escribir('caja_descontar', { p_items: items }, '📦 Descontar stock (' + items.length + ')'); } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); Core.toast('⚠️ Stock: ' + e.message); }
      return;
    }
    try { await Cuenta.rpc('caja_descontar', { p_items: pendStock }); pendStock = []; db.set('stockPend', []); } catch (e) { /* sin red: se envía después */ }
  }
  // G220: cada línea de la venta guarda lo que DE VERDAD bajó (vendiste 5 y quedaban 3 → 3) y el servidor lo anota con el id de la venta.
  function bajarStock(venta) {
    venta.items.forEach((l) => {
      const p = productos.find((x) => x.id === l.id); if (!p) return;
      const v = l.opcion && varDe(p, l.opcion), d = { n: 0, v: 0 };
      if (p.stock !== '' && p.stock != null) { d.n = Math.min(+p.stock, l.cant); p.stock = Math.max(0, p.stock - l.cant); }
      if (v && v.stock != null) { d.v = Math.min(+v.stock, l.cant); v.stock = Math.max(0, v.stock - l.cant); }
      if (d.n > 0 || d.v > 0) l.bajo = d; else delete l.bajo;
      if (p.publicado) for (let q = l.cant; q > 0; q -= 999) pendStock.push(Object.assign({ clave: p.id, cant: Math.min(q, 999), venta: venta.id }, l.opcion ? { opcion: l.opcion } : {}, sucursal ? { bodega: sucursal } : {}));  // el servidor descuenta hasta 999 por línea
    });
  }
  // Anular: primero vuelve el stock y recién después se borra la venta (si algo falla, no se borra y se puede reintentar: nunca vuelve dos veces).
  // → texto para avisar ('' = todo bien). Una venta de antes de G220 no dice cuánto bajó: se anula igual y se avisa.
  const anulando = new Set();
  // G243 🧾 Venta con boleta SII: al anularla falta la nota de crédito. La boleta puede estar solo en la base o solo en este teléfono: se miran las dos.
  const sinRedMsg = (e) => !navigator.onLine || /sin conexi|fetch|network|timeout|abort/i.test((e && e.message) || '');
  const sinBase = (e) => /no existe public|could not find|does not exist|schema cache/i.test((e && e.message) || '');
  // → { folio, nota } · null = sin boleta · { dudosa } = sin internet y este teléfono no sabe de ninguna: se revisa sola al volver la red.
  async function boletaDe(venta) {
    if (esCliente) return null;
    const local = (venta.boleta && venta.boleta.folio) || '';
    try {
      const r = (await Cuenta.rpc('nota_credito_ver', { p_origen: 'caja', p_ref: String(venta.id) })) || {};
      if (r.doc) return { folio: r.doc.folio, nota: r.nota, auto: !!r.auto };
      return local ? { folio: local, auto: !!r.auto } : null;
    } catch (e) {
      if (local) throw new Error(sinRedMsg(e) ? 'esta venta tiene la boleta N° ' + local + ' y sin internet no se puede guardar su nota de crédito. Conéctate e intenta de nuevo.'
        : sinBase(e) ? 'esta venta tiene la boleta N° ' + local + ' y para guardar su nota de crédito falta actualizar la base de datos.' : e.message);
      if (sinRedMsg(e)) return { dudosa: true };
      if (sinBase(e) || /sin permiso/i.test(e.message || '')) return null;  // igual que antes de G243
      throw e;
    }
  }
  // Guarda la nota pendiente (repetir no duplica). Siempre ANTES de borrar la venta: si no queda guardada, la venta no se anula.
  async function guardarNota(venta, folio) {
    const ref = String(venta.id), crear = async () => ((await Cuenta.rpc('nota_credito_crear', { p_origen: 'caja', p_ref: ref, p_motivo: 'Anulación de la venta' })) || {}).nota;
    const v = Object.assign({}, venta, { boleta: venta.boleta && venta.boleta.folio ? venta.boleta : { folio } });
    await subirReg('venta', v);  // la base copia de ahí los productos
    let n = await crear();
    if (!n) {  // la boleta estaba solo en el teléfono y la venta no alcanzó a subir: se anota su folio (con folio nunca se emite otra)
      const r = await Cuenta.rpc('boleta_caja', { p: { venta: ref, items: venta.items.map((l) => ({ nombre: l.nombre, cant: l.cant, precio: l.precio })), folio: String(folio) } });
      if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo guardar la boleta');
      n = await crear();
    }
    if (!n) throw new Error('no se pudo guardar la nota de crédito. Intenta de nuevo.');
    return n;
  }
  // Emite la nota en OpenFactura. → '' = emitida · texto = por qué quedó pendiente. La base anota el intento antes de enviar (paso): nunca sale dos veces.
  async function emitirNota(n) {
    const pide = (rev) => Cuenta.rpc('nota_credito_emitir', { p_id: n.id, p_revisado: !!rev });
    try {
      Core.toast('🧾 Emitiendo la nota de crédito…');
      let r = await pide(), rev = false;
      if (r && r.revisar) {
        if (!await Core.confirmar(r.error + '. ¿Ya revisaste y NO está?')) return r.error;
        rev = true; r = await pide(rev);
      }
      if (r && r.paso) r = await pide(rev);
      return r && r.ok ? '' : (r && r.error) || 'OpenFactura no respondió';
    } catch (e) { return sinRedMsg(e) ? 'se cortó la conexión. Vuelve a intentar desde Más → 🧾 Boletas: no se emite dos veces' : e.message; }
  }
  // Pregunta y anula. → null = no quiso (o ya se está anulando) · texto = aviso ('' = todo bien). sinPreguntar: "Deshacer" ya es la confirmación, salvo si hay boleta.
  let preguntando = false;
  async function pedirAnular(id, sinPreguntar) {
    const venta = ventas.find((v) => v.id === id); if (preguntando || !venta) return null;
    preguntando = true;
    try {
      const b = await boletaDe(venta); let aviso = '';
      if (!b || b.dudosa) {
        if (!sinPreguntar && !await Core.confirmar('¿Anular esta venta? El stock vuelve solo.')) return null;
        if (b && COLA) await escribir('nota_credito_crear', { p_origen: 'caja', p_ref: String(id), p_motivo: 'Anulación de la venta' }, '🧾 Revisar boleta de la venta anulada');
      } else if (b.nota && b.nota.estado === 'emitida') {
        if (!await Core.confirmar('Esta venta tiene la boleta N° ' + b.folio + ' y ya tiene su nota de crédito' + (b.nota.folio ? ' N° ' + b.nota.folio : '') + '. ¿Anular la venta? El stock vuelve solo.')) return null;
      } else {
        const EMITIR = 'Anular y emitir la nota', ANOTAR = 'Anular y anotar el N° de la nota', DEJAR = 'Anular y dejarla pendiente';
        const q = Core.elegir('Esta venta tiene la boleta N° ' + b.folio + '. Para anularla en el SII falta la nota de crédito' + (b.auto ? '.' : ' (se hace en sii.cl).'), b.auto ? [EMITIR, ANOTAR, DEJAR] : [ANOTAR, DEJAR]);
        const hoja = [...document.querySelectorAll('dialog[open]')].pop(), el = [...document.querySelectorAll('.elegir')].pop();
        if (hoja && el) hoja.appendChild(el);  // "Deshacer" del asistente: su hoja es un diálogo y taparía las opciones
        const op = await q; if (!op) return null;
        let num = '';
        if (op === ANOTAR) {
          const t = await Core.pedir('N° (folio) de la nota de crédito que hiciste en sii.cl:', '');
          if (t == null) return null;
          num = t.replace(/[\s.]/g, '');
          if (!/^\d{1,10}$/.test(num)) throw new Error('escribe solo el N° de la nota de crédito.');
        }
        const n = await guardarNota(venta, b.folio);
        aviso = 'Venta anulada. Queda pendiente la nota de crédito de la boleta N° ' + n.folio_doc + '.';
        if (num) {
          try { await Cuenta.rpc('nota_credito_anotar', { p_id: n.id, p_folio: num }); aviso = ''; }
          catch (e) { aviso = 'Venta anulada, pero la nota de crédito quedó pendiente: ' + e.message; }
        }
        if (op === EMITIR) {  // primero se anula y al final se emite: un documento del SII no se puede deshacer
          const stock = await anularVenta(id), mal = await emitirNota(n);
          return [mal ? 'Venta anulada, pero la nota de crédito quedó pendiente: ' + mal + '.' : 'Venta anulada y nota de crédito emitida.', stock].filter(Boolean).join(' ');
        }
      }
      const stock = await anularVenta(id);
      return [aviso, stock].filter(Boolean).join(' ');
    } finally { preguntando = false; }
  }
  async function anularVenta(id) {  // siempre a través de pedirAnular (revisa la boleta)
    const venta = ventas.find((v) => v.id === id); if (!venta || anulando.has(id)) return '';
    anulando.add(id);
    try {
      let nota = ''; const L = venta.items.map((l) => ({ l, p: productos.find((x) => x.id === l.id) })).filter((x) => x.p), REV = 'Venta anulada. Revisa el stock de lo que vuelve: esta venta no guardó cuánto bajó.';
      if (!esCliente && L.some((x) => x.p.publicado)) {
        if (COLA && navigator.onLine) {  // si el descuento seguía esperando, sube primero (si no, volvería el stock antes de bajar)
          const esp = async () => (await COLA.pendientes()).some((o) => o.estado === 'pendiente' && o.rpc === 'caja_descontar' && JSON.stringify(o.args).includes(id));
          if (await esp()) { await COLA.enviar(); if (navigator.onLine && await esp()) throw new Error('Esa venta todavía se está subiendo. Intenta en un momento.'); }
        }
        try { const r = await escribir('caja_devolver', { p_venta: id }, '📦 Devolver stock'); if (r && !r.n && L.some((x) => x.p.publicado && stockDe(x.p, x.l.opcion) != null)) nota = REV; }
        catch (e) { if (!/no existe public|could not find|does not exist|schema cache/i.test(e.message || '')) throw e; nota = 'Venta anulada, pero el stock no volvió: falta actualizar la base de datos.'; }
      }
      L.forEach(({ l, p }) => {
        if (!l.bajo) { if (!p.publicado && stockDe(p, l.opcion) != null) nota = nota || REV; return; }
        if (nota && p.publicado) return;
        const v = l.opcion && varDe(p, l.opcion);
        if (l.bajo.n && p.stock !== '' && p.stock != null) p.stock = +p.stock + l.bajo.n;
        if (l.bajo.v && v && v.stock != null) v.stock = +v.stock + l.bajo.v;
      });
      ventas = ventas.filter((v) => v.id !== id); db.set('ventas', ventas); guardarProductos();
      if (ultimaVenta === id) { ultimaVenta = null; $('bComp').hidden = true; $('bBol').hidden = true; }
      await subirReg('venta', { id }, true);
      renderInv(); renderProds(); renderReporte(); renderFinanzas();
      if (navigator.onLine) traerStock();
      return nota;
    } finally { anulando.delete(id); }
  }
  async function traerStock() {
    if (esCliente) return;
    try {
      const l = await Cuenta.rpc('inventario');
      productos.forEach((p) => { if (p.publicado) p.apartado = 0; });
      l.forEach((x) => {
        const p = productos.find((y) => y.id === x.clave && y.publicado);
        if (!p) return;
        if (x.opcion == null) { p.stock = x.stock; p.apartado = x.apartado; return; }
        p.vars = p.vars || [];
        const v = p.vars.find((y) => y.nombre.toLowerCase() === x.opcion.toLowerCase());
        const d = { stock: x.stock, apartado: x.apartado, precio: x.precio == null ? null : Number(x.precio) };
        if (v) Object.assign(v, d); else p.vars.push(Object.assign({ nombre: x.opcion }, d));
      });
      guardarProductos(); renderProds(); renderInv();
    } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); /* sin red */ }
  }
  // G196 #14: 🏷️ código (SKU) de cada producto físico: lo pone el servidor (correlativo) y se puede cambiar en Editar.
  async function traerCodigos() {
    if (esCliente) return;
    try {
      const m = await Cuenta.rpc('catalogo_codigos', { p_negocio: equipo ? cuenta.negocio_id : cuenta.id }) || {};
      productos.forEach((p) => { if (p.publicado && m[p.id]) p.codigo = m[p.id]; else delete p.codigo; });
      guardarProductos(); renderLista(); renderProds();
    } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); /* sin red: queda lo del teléfono */ }
  }
  let ventas = db.get('ventas', []);
  let ticket = [];
  let medio = 'efectivo';
  let editId = null;

  document.querySelectorAll('nav.tabs button').forEach((b) => { b.onclick = () => show(b.dataset.v); });
  function show(v) {
    document.querySelectorAll('nav.tabs button').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
    document.querySelectorAll('.view').forEach((x) => x.classList.toggle('on', x.id === 'v-' + v));
    scrollTo(0, 0);
    if (v === 'productos') { renderLista(); renderInv(); }
    if (v === 'reporte') { renderReporte(); cierreCaja(); contadorCaja(); }
    if (v === 'finanzas') renderFinanzas();
    if (v === 'vender') renderProds();
  }
  const categorias = () => [...new Set(productos.map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const guardarProductos = () => { db.set('productos', productos); costosLuego(); };
  // G243 💰 El costo de cada producto sube solo a una tabla privada del dueño (caja_costos): con eso se calcula "Tu plata real".
  // costosNube = lo último que este teléfono y la base tenían igual: así se sabe quién cambió (varios celulares no se pisan).
  const costoNum = (v) => { const n = Math.round(Number(v) * 100) / 100; return n > 0 && n < 1e9 ? n : 0; };
  let costosT = 0, costosYa = false, costosOtra = false;
  function costosLuego() { if (equipo || esCliente) return; clearTimeout(costosT); costosT = setTimeout(() => sincronizarCostos(false), 1500); }
  async function sincronizarCostos(traer) {
    if (equipo || esCliente || !navigator.onLine) return;
    if (costosYa) { costosOtra = true; return; }
    costosYa = true;
    try {
      const nube = db.get('costosNube', {});
      if (traer) {
        const base = (await Cuenta.rpc('costos_mios')) || {}; let cambio = false;
        productos.forEach((p) => {
          const aqui = costoNum(p.costo), alla = costoNum(base[p.id]), antes = nube[p.id];
          if (aqui === alla) { if (alla || antes != null) nube[p.id] = alla; return; }
          // Este teléfono no lo cambió (o nunca lo había subido y la base ya tiene uno): manda la base.
          if (antes != null ? aqui === antes : alla > 0) { p.costo = alla; nube[p.id] = alla; cambio = true; }
          else nube[p.id] = alla;  // lo cambió este teléfono: sube aquí abajo
        });
        db.set('costosNube', nube);
        if (cambio) { db.set('productos', productos); renderLista(); renderInv(); renderProds(); }
      }
      const subir = productos.map((p) => ({ clave: String(p.id), costo: costoNum(p.costo) })).filter((x) => x.costo !== (nube[x.clave] || 0));
      for (let i = 0; i < subir.length; i += 400) {
        const parte = subir.slice(i, i + 400);
        await Cuenta.rpc('costos_guardar', { p_lista: parte });
        parte.forEach((x) => { nube[x.clave] = x.costo; }); db.set('costosNube', nube);
      }
    } catch (e) { /* sin red o base sin actualizar: se intenta de nuevo al abrir la Caja o al guardar un producto */ }
    finally { costosYa = false; if (costosOtra) { costosOtra = false; costosLuego(); } }
  }
  window.addEventListener('online', () => sincronizarCostos(true));

  /* ---------- Vender ---------- */
  function renderCats() {
    const cs = categorias();
    $('listaCats').innerHTML = cs.map((c) => '<option value="' + Core.esc(c) + '">').join('');
  }
  // Vender: buscar + Categoría (todas las de tus productos), en la barra universal.
  // G186 a: con el cajón del núcleo (CFX_CAJON) los productos van en un cajón con categorías y buscador propio; sin él, la grilla de antes.
  const CJ = !!window.CFX_CAJON;
  let cjVen = null;
  const fxVen = CJ ? { filtrar: (L) => L, estado: () => ({ q: cjVen ? cjVen.raiz.querySelector('.cj-bus input').value : '', g: {} }) } : barraDatos('fxVen', { buscar: 'Buscar producto…', clave: 'dp-caja-vender', grupos: [{ k: 'cat', t: 'Categoría', todos: 'Todas', auto: true }], vacio: 'Ningún producto coincide' }, () => renderProds());
  const cat = () => fxVen.estado().g.cat || '';

  function renderProds() {
    renderCats();
    // Aviso de stock bajo (3 o menos).
    const bajos = [];
    productos.forEach((p) => {
      if (p.stock !== '' && p.stock != null && p.stock <= 3) bajos.push(p.nombre + ' (' + p.stock + ')');
      if (p.ops) (p.vars || []).forEach((v) => { if (v.stock != null && v.stock <= 3 && opsDe(p).some((o) => o.toLowerCase() === v.nombre.toLowerCase())) bajos.push(p.nombre + ' ' + v.nombre + ' (' + v.stock + ')'); });
    });
    $('stockBajo').classList.toggle('hidden', !bajos.length);
    $('stockBajo').innerHTML = IC('alerta', 'ambar') + '<b>Stock bajo:</b> ' + bajos.map(Core.esc).join(', ');
    if (CJ) return pintarCajon();
    const l = fxVen.filtrar(productos, { texto: (p) => p.nombre + ' ' + (p.categoria || '') + ' ' + Core.codBuscar(p.codigo), nombre: (p) => p.nombre, cat: (p) => p.categoria || '' });
    $('prods').innerHTML = '<button class="prod otro" id="bOtro"><b>Otro</b><small>sin registrar</small></button>' +
      l.map((p) => '<button class="prod' + (p.stock !== '' && p.stock <= 3 ? ' low' : '') + '" data-id="' + p.id + '" title="' + Core.esc(p.nombre) + '">' + (p.vip ? '<small>' + IC('estrella', 'oro') + 'VIP</small>' : '') +
        '<b>' + Core.esc(p.nombre) + '</b><span>' + money(p.precio) + '</span>' +
        '<small>' + (p.stock === '' ? Core.esc(p.categoria || '') : 'Stock: ' + p.stock) + '</small></button>').join('') +
      (productos.length && !l.length ? '<p class="empty" style="grid-column:1/-1">Ningún producto coincide</p>' : '') +
      (!productos.length ? '<p class="empty" style="grid-column:1/-1">Agrega tus productos en ' + IC('caja', 'en') + ' o usa ' + IC('mas', 'en') + ' Otro para vender algo al tiro.</p>' : '');
  }
  // Cajón: tocar un producto lo suma a la venta (el número = cuántos van); "Otro" arriba de la lista.
  function pintarCajon() {
    if (!cjVen) {
      $('fxVen').hidden = true;
      cjVen = CFX_CAJON.montar($('prods'), { titulo: 'Productos y servicios', ico: 'carro', sumar: true, buscar: 'Buscar producto…', vacio: 'Aún no tienes productos',
        antes: '<button type="button" class="alt small" id="bOtro">' + IC('mas', 'en') + 'Otro (sin registrar)</button>',
        items: () => productos.map((p) => ({ id: p.id, t: p.nombre, cat: p.categoria || '', precio: money(p.precio), extra: Core.codBuscar(p.codigo),
          sub: [p.vip ? 'VIP' : '', p.codigo ? 'Cód. ' + p.codigo : '', p.stock === '' || p.stock == null ? '' : 'Stock: ' + p.stock, opsDe(p).length ? 'Con opciones' : ''].filter(Boolean).join(' · ') })),
        cuenta: (id) => ticket.reduce((s, l) => s + (l.id === id ? l.cant : 0), 0),
        resumen: (els, L) => els.length ? els.length + (els.length === 1 ? ' en la venta' : ' distintos en la venta') + ' · toca para agregar más' : L.length ? 'Toca para elegir (' + L.length + ')' : 'Agrega tus productos en Productos o usa Otro',
        alTocar: (id) => tocarProd(id) });
      $('prods').classList.remove('prods');
      $('prods').addEventListener('click', (e) => { if (e.target.closest('#bOtro')) { cjVen.cerrar(); abrirOtro(); } });
    }
    cjVen.pintar();
  }
  $('prods').onclick = (e) => {
    if (CJ) return;
    const b = e.target.closest('.prod');
    if (!b) return;
    if (b.id === 'bOtro') return abrirOtro();
    tocarProd(b.dataset.id);
  };
  function tocarProd(pid) {
    const p = productos.find((x) => x.id === pid);
    if (!p) return;
    const ops = opsDe(p);
    if (!ops.length) return agregar({ id: p.id, nombre: p.nombre, precio: +p.precio, costo: +p.costo || 0 });
    const txt = ops.map((o) => { const v = varDe(p, o); return o + (v && v.stock != null ? ' · stock ' + v.stock : '') + (v && v.precio != null ? ' · ' + money(v.precio) : ''); });
    Core.elegir(p.nombre + ': ¿qué opción?', txt).then((t) => {
      if (t == null) return;
      const o = ops[txt.indexOf(t)], v = varDe(p, o);
      agregar({ id: p.id, opcion: o, nombre: p.nombre + ' (' + o + ')', precio: v && v.precio != null ? +v.precio : +p.precio, costo: +p.costo || 0 });
    });
  }
  const opsDe = (p) => (p.ops || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20);
  const varDe = (p, o) => (p.vars || []).find((v) => v.nombre.toLowerCase() === String(o).toLowerCase());

  function agregar(item) {
    const line = ticket.find((l) => l.id === item.id && l.precio === item.precio && (l.opcion || '') === (item.opcion || ''));
    if (line) line.cant++; else ticket.push(Object.assign({ cant: 1 }, item));
    $('bComp').hidden = true; $('bBol').hidden = true;
    if (navigator.vibrate) navigator.vibrate(12);
    renderTicket();
  }

  /* ---------- 🎤 G20: venta por voz en la misma pantalla ----------
     "2 cortinas rojas, 50 globos rojos de 9 pulgadas" → busca cada producto (aproximado, núcleo CFX_PEDIDO), arma las líneas y las
     agrega a la venta; al Cobrar se descuenta el stock y queda el comprobante, como siempre. Elige mejor entre parecidos con lo más
     vendido: ventas de esta Caja + lo que calculó el análisis de anoche (analisis.py → voz). */
  let vozL = [], vozFrec = null, vozRec = null;
  async function frecuentes() {
    if (vozFrec) return vozFrec;
    const f = {}, lin = {}, desde = Date.now() - 90 * 864e5;
    ventas.filter((v) => (v.fecha || v.t || 0) >= desde || !(v.fecha || v.t)).forEach((v) => (v.items || []).forEach((l) => {
      const k = l.id; if (!k) return; (f[k] = f[k] || { u: 0, cant: 1 }).u += l.cant || 1; (lin[k] = lin[k] || []).push(l.cant || 1);
    }));
    try {
      const an = await Cuenta.rpc('cfx_analisis_mio');
      ((an && an.voz) || []).forEach((x) => { (f[x.k] = f[x.k] || { u: 0, cant: x.cant || 1 }).u += x.u || 0; if (!lin[x.k]) f[x.k].cant = x.cant || 1; });
    } catch (e) { /* sin módulo de análisis o sin red */ }
    Object.keys(lin).forEach((k) => { const a = lin[k].slice().sort((x, y) => x - y); f[k].cant = a[a.length >> 1]; });
    return (vozFrec = f);
  }
  const vozCat = () => productos.map((p) => ({ id: p.id, nombre: p.nombre, ops: opsDe(p), alias: p.categoria || '' }));
  const stockDe = (p, o) => { const v = o ? varDe(p, o) : null; return v && v.stock != null ? +v.stock : p.stock === '' || p.stock == null ? null : +p.stock; };
  async function vozArmar(txt) {
    $('vozTxt').value = txt;
    if (!txt.trim()) { $('vozEstado').innerHTML = 'No se escuchó nada. Toca ' + IC('microfono', 'en') + ' Otra vez o escríbelo.'; return; }
    const r = window.CFX_PEDIDO.leer(txt, vozCat(), await frecuentes());
    vozL = r.lineas.map((l) => ({ id: l.prod.id, opcion: l.opcion || (opsDe(productos.find((p) => p.id === l.prod.id)).length ? null : ''), cant: l.cant, texto: l.texto, dicha: l.dicha,
      otros: [{ prod: l.prod, opcion: l.opcion }].concat(l.otros) }));
    $('vozEstado').innerHTML = vozL.length ? 'Revisa y toca "Agregar a la venta".' + (r.sin.length ? ' No encontré: ' + Core.esc(r.sin.join(', ')) + '.' : '')
      : 'No encontré esos productos' + (r.sin.length ? ': ' + Core.esc(r.sin.join(', ')) : '') + '. Usa ' + IC('mas', 'en') + ' Otro o búscalo.';
    vozPintar();
  }
  function vozPintar() {
    $('vozBtns').classList.toggle('hidden', !vozL.length);
    $('vozLista').innerHTML = vozL.map((l, i) => {
      const p = productos.find((x) => x.id === l.id), ops = p ? opsDe(p) : [], st = p ? stockDe(p, l.opcion) : null;
      const prods = [...new Map(l.otros.map((o) => [o.prod.id, o.prod])).values()];
      return '<div class="vozL" data-i="' + i + '"><input inputmode="numeric" data-c="' + i + '" value="' + l.cant + '" aria-label="Cantidad">' +
        '<select data-p="' + i + '" aria-label="Producto">' + prods.map((x) => '<option value="' + Core.esc(x.id) + '"' + (x.id === l.id ? ' selected' : '') + '>' + Core.esc(x.nombre) + '</option>').join('') +
        '<option value="">— No agregar</option></select>' +
        (ops.length ? '<select class="vozOp" data-o="' + i + '" aria-label="Opción">' + (l.opcion ? '' : '<option value="">¿Qué opción?</option>') +
          ops.map((o) => '<option' + (o === l.opcion ? ' selected' : '') + '>' + Core.esc(o) + '</option>').join('') + '</select>' : '') +
        '<small' + (st != null && l.cant > st ? ' class="mal"' : '') + '>"' + Core.esc(l.texto) + '"' + (p ? ' · ' + money(precioVoz(p, l.opcion)) + ' c/u' : '') +
        (st != null ? ' · stock ' + st + (l.cant > st ? ' ' + IC('alerta', 'ambar en') + ' no alcanza' : '') : '') + (!l.dicha ? ' · cantidad de siempre' : '') + '</small></div>';
    }).join('');
  }
  const precioVoz = (p, o) => { const v = o ? varDe(p, o) : null; return v && v.precio != null ? +v.precio : +p.precio; };
  $('vozLista').onchange = (e) => {
    const t = e.target, i = +(t.dataset.c ?? t.dataset.p ?? t.dataset.o); const l = vozL[i]; if (!l) return;
    if (t.dataset.c !== undefined) l.cant = Math.max(0, Math.round(num(t.value)) || 0);
    if (t.dataset.p !== undefined) { if (!t.value) { vozL.splice(i, 1); } else { l.id = t.value; const o = l.otros.find((x) => x.prod.id === t.value); l.opcion = o && o.opcion || ''; } }
    if (t.dataset.o !== undefined) l.opcion = t.value || null;
    vozPintar(); $('vozBtns').classList.toggle('hidden', !vozL.length);
  };
  function vozEscuchar() {
    if (!window.CodeFixVoz || !CodeFixVoz.escuchar) { $('vozEstado').textContent = 'Este navegador no permite dictar: escribe el pedido y toca Armar.'; $('vozTxt').focus(); return; }
    if (vozRec) { vozRec.parar && vozRec.parar(); return; }
    vozRec = { parcial: (t) => { $('vozTxt').value = t; } };
    $('bVoz').classList.add('on'); $('vozEstado').innerHTML = IC('microfono') + 'Escuchando… habla y espera 2 segundos.';
    CodeFixVoz.escuchar(vozRec).then(vozArmar).catch((e) => { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); $('vozEstado').textContent = e.message + ' También puedes escribirlo.'; })
      .finally(() => { vozRec = null; $('bVoz').classList.remove('on'); });
  }
  $('bVoz').onclick = () => { $('vozCard').classList.remove('hidden'); $('otroForm').classList.add('hidden'); vozEscuchar(); };
  $('vozOtra').onclick = vozEscuchar;
  $('vozLeer').onclick = () => { if (vozRec && vozRec.parar) vozRec.parar(); vozArmar($('vozTxt').value); };
  $('vozTxt').addEventListener('keydown', (e) => { if (e.key === 'Enter') vozArmar($('vozTxt').value); });
  $('vozX').onclick = () => { if (vozRec && vozRec.parar) vozRec.parar(); vozL = []; $('vozCard').classList.add('hidden'); $('vozLista').innerHTML = ''; $('vozTxt').value = ''; $('vozBtns').classList.add('hidden'); };
  $('vozAgregar').onclick = () => {
    const falta = vozL.find((l) => l.cant > 0 && l.opcion === null);
    if (falta) { Core.toast('Elige la opción de ' + (productos.find((p) => p.id === falta.id) || {}).nombre); return; }
    let n = 0;
    vozL.forEach((l) => {
      const p = productos.find((x) => x.id === l.id); if (!p || !(l.cant > 0)) return;
      const item = { id: p.id, nombre: p.nombre + (l.opcion ? ' (' + l.opcion + ')' : ''), precio: precioVoz(p, l.opcion), costo: +p.costo || 0 };
      if (l.opcion) item.opcion = l.opcion;
      const line = ticket.find((x) => x.id === item.id && x.precio === item.precio && (x.opcion || '') === (item.opcion || ''));
      if (line) line.cant += l.cant; else ticket.push(Object.assign({ cant: l.cant }, item));
      n++;
    });
    if (!n) return;
    $('bComp').hidden = true; $('bBol').hidden = true; renderTicket(); $('vozX').click();
    Core.toast('🎤 ' + n + ' producto(s) en la venta. Revisa y toca Cobrar.');
    const c = document.querySelector('.ticketCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* "Otro": producto sin registrar, con nombre y precio en el momento */
  function abrirOtro() {
    $('otroForm').classList.remove('hidden');
    $('oNombre').value = (fxVen.estado().q || '').trim();
    $('oPrecio').value = '';
    $('oGuardar').checked = false;
    $('oCatRow').classList.add('hidden');
    $('oCat').value = cat();
    ($('oNombre').value ? $('oPrecio') : $('oNombre')).focus();
  }
  $('oGuardar').onchange = (e) => $('oCatRow').classList.toggle('hidden', !e.target.checked);
  $('bOtroCancelar').onclick = () => $('otroForm').classList.add('hidden');
  $('oPrecio').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('bOtroAgregar').click(); });
  $('bOtroAgregar').onclick = () => {
    const nombre = $('oNombre').value.trim() || 'Varios';
    const precio = num($('oPrecio').value);
    if (isNaN(precio) || precio < 0) { Core.toast('Escribe el precio'); $('oPrecio').focus(); return; }
    let id = 'otro-' + Core.uid();
    if ($('oGuardar').checked) {
      if (productos.length >= LIMITE) alLimite();
      else {
        const p = { id: Core.uid(), nombre, precio, costo: 0, stock: '', categoria: $('oCat').value.trim(), publicado: !esCliente, premium: null };
        productos.push(p); guardarProductos(); id = p.id;
        sincronizar(p).then((ok) => { if (!ok) { p.publicado = false; guardarProductos(); } });
      }
    }
    agregar({ id, nombre, precio, costo: 0 });
    $('otroForm').classList.add('hidden');
    const qi = document.querySelector('#fxVen .cfx-fx-q'); if (qi && qi.value) { qi.value = ''; qi.dispatchEvent(new Event('input', { bubbles: true })); }
    renderProds();
  };

  const totalTicket = () => ticket.reduce((s, l) => s + l.precio * l.cant, 0);
  function renderTicket() {
    $('ticketTotal').textContent = money(totalTicket());
    $('ticket').innerHTML = ticket.length ? ticket.map((l, i) =>
      '<div class="linea"><div class="grow">' + Core.esc(l.nombre) + '<div><button type="button" class="pu" data-pu="' + i + '" aria-label="Cambiar el precio de ' + Core.esc(l.nombre) + '">' + money(l.precio) + ' c/u ' + IC('calculadora', 'solo') + '</button></div></div>' +
      '<div class="qty"><button class="alt" data-i="' + i + '" data-d="-1" aria-label="Quitar uno">−</button><button type="button" class="cn" data-cn="' + i + '" aria-label="Cantidad: ' + l.cant + '. Toca para escribirla">' + l.cant +
      '</button><button class="alt" data-i="' + i + '" data-d="1" aria-label="Agregar uno">+</button></div>' +
      '<b style="min-width:70px;text-align:right">' + money(l.precio * l.cant) + '</b></div>').join('')
      : '<p class="muted" style="margin:12px 0">Toca un producto para agregarlo.</p>';
    calcVuelto();
    if (cjVen) cjVen.pintar();  // el número al lado de cada producto del cajón
  }
  $('ticket').onclick = (e) => {
    // G193 🧮 tocar el precio o la cantidad abre la calculadora (igual que la venta universal del núcleo).
    const pu = e.target.closest('[data-pu]'), cn = e.target.closest('[data-cn]');
    if ((pu || cn) && window.CFX_CALC) {
      const l = ticket[+(pu || cn).dataset[pu ? 'pu' : 'cn']]; if (!l) return;
      if (pu) return CFX_CALC.abrir({ valor: l.precio, titulo: 'Precio · ' + l.nombre, alUsar: (n) => { if (n < 0) return Core.toast('El precio no puede ser negativo'); l.precio = Math.round(n); renderTicket(); } });
      return CFX_CALC.abrir({ valor: l.cant, titulo: 'Cantidad · ' + l.nombre, alUsar: (n) => { n = Math.round(n); if (n <= 0) ticket.splice(ticket.indexOf(l), 1); else l.cant = Math.min(n, 9999); renderTicket(); } });
    }
    const { i, d } = e.target.dataset;
    if (i === undefined) return;
    ticket[i].cant += +d;
    if (ticket[i].cant <= 0) ticket.splice(i, 1);
    renderTicket();
  };
  $('pago').onclick = (e) => {
    const m = e.target.closest('button') && e.target.closest('button').dataset.m;
    if (!m) return;
    medio = m;
    $('pago').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
    $('rowRecibido').classList.toggle('hidden', m !== 'efectivo');
  };
  function calcVuelto() {
    const r = num($('recibido').value), t = totalTicket();
    $('vuelto').textContent = !isNaN(r) && r > 0 && t > 0 ? (r >= t ? 'Vuelto: ' + money(r - t) : 'Faltan ' + money(t - r)) : '';
  }
  $('recibido').oninput = calcVuelto;
  // G186 b: 🧮 calculadora del núcleo al lado de "Recibido" y del precio de "Otro".
  if (window.CFX_CALC) { CFX_CALC.boton($('recibido'), { titulo: 'Recibido' }); CFX_CALC.boton($('oPrecio'), { titulo: 'Precio' }); }
  // G192 🧮 Calculadora FLOTANTE (núcleo): solo en "Vender", se mueve con el dedo. "Usar" → el monto entra al tiro a la venta (como "Otro").
  if (vende && window.CFX_CALC && CFX_CALC.flotante) CFX_CALC.flotante({ en: $('v-vender'), id: 'caja', titulo: 'Calculadora', alUsar: (n) => {
    const p = Math.round(n);
    if (!(p > 0)) return Core.toast('El monto debe ser mayor a $0');
    agregar({ id: 'otro-' + Core.uid(), nombre: 'Monto calculado', precio: p, costo: 0 });
    Core.toast('🧮 ' + money(p) + ' agregado a la venta');
  } });
  $('bLimpiar').onclick = () => { ticket = []; $('recibido').value = ''; renderTicket(); };
  /* ---------- 🧾 Comprobante de venta (no es boleta): se envía al cliente por WhatsApp ---------- */
  let ultimaVenta = null;
  function comprobante(id) {
    const v = ventas.find((x) => x.id === id);
    if (!v || !window.CFX_COMPROBANTE) return;
    CFX_COMPROBANTE.abrir({ negocio: equipo ? cuenta.negocio : cuenta.empresa, fecha: v.t, numero: String(v.id).slice(-6).toUpperCase(),
      items: v.items, total: v.items.reduce((s, l) => s + l.precio * l.cant, 0), medio: v.medio || 'efectivo', boleta: v.boleta });
  }
  $('bComp').onclick = () => comprobante(ultimaVenta);
  /* G32: 🧾 Boleta SII de una venta de Caja: Automática (OpenFactura, la emite el servidor) o Manual (gratis en sii.cl y se anota el N°). */
  let BOL = {};
  const bolTxt = () => IC('recibo') + (BOL.modo === 'openfactura' ? 'Emitir boleta SII' : 'Anotar N° boleta SII');
  if (!esCliente) Cuenta.rpc('boleta_estado').then((b) => { BOL = b || {}; $('bBol').innerHTML = bolTxt(); }).catch(() => {});
  async function boletaVenta(id, btn) {
    const v = ventas.find((x) => x.id === id);
    if (!v) return;
    if (v.boleta && v.boleta.folio) return comprobante(id);
    if (!BOL.conectado) {
      if (equipo) return Core.toast('Pídele al dueño completar Ajustes → 🧾 Boletas');
      if (await Core.confirmar('Para dar boleta SII, primero completa tus datos en Ajustes → 🧾 Boletas. ¿Ir ahora?')) location.href = '../../#boleta';
      return;
    }
    const items = v.items.map((l) => ({ nombre: l.nombre, cant: l.cant, precio: l.precio }));
    let folio = null;
    if (BOL.modo !== 'openfactura') {
      folio = await Core.pedir('Emite la boleta gratis en sii.cl (Boleta electrónica) por ' + money(items.reduce((s, l) => s + l.precio * l.cant, 0)) + ' y escribe aquí su N° (folio):');
      if (!folio) return;
    }
    if (btn) btn.disabled = true;
    try {
      const r = await Cuenta.rpc('boleta_caja', { p: { venta: v.id, items, folio } });
      if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo emitir');
      v.boleta = { folio: r.folio, url: r.url || null }; db.set('ventas', ventas); subirReg('venta', v);
      Core.toast('🧾 Boleta N° ' + r.folio + (folio ? ' anotada' : ' emitida'));
      if (id === ultimaVenta) $('bBol').hidden = true;
      renderReporte();
      comprobante(id);
    } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('⚠️ ' + err.message); } finally { if (btn) btn.disabled = false; }
  }
  $('bBol').onclick = (e) => boletaVenta(ultimaVenta, e.currentTarget);
  // G96 🎁 Gift card como medio de pago (módulo): el servidor descuenta el saldo antes de registrar la venta.
  if (!esCliente && Cuenta.puede('giftcards') && $('mGift')) $('mGift').hidden = false;
  // G96 b 🏬 Sucursales (módulo): elige desde qué sucursal vendes; la venta baja también ahí (la principal = lo de siempre).
  let sucursal = '';
  if (!esCliente && Cuenta.puede('sucursales') && $('sucursal')) {
    Cuenta.rpc('bodegas_lista').then((d) => {
      const B = (d && d.bodegas) || []; if (B.length < 2) return;
      const g = db.get('sucursal', ''); sucursal = B.some((b) => b.id === g && !b.principal) ? g : '';
      $('sucursal').innerHTML = B.map((b) => '<option value="' + (b.principal ? '' : Core.esc(b.id)) + '">' + Core.esc(b.nombre) + '</option>').join('');
      $('sucursal').value = sucursal; $('rowSucursal').hidden = false;
      $('sucursal').onchange = () => { sucursal = $('sucursal').value; db.set('sucursal', sucursal); };
    }).catch(() => { /* base sin sucursales: como siempre */ });
  }
  let cobrando = false;  // G226: tocar Cobrar dos veces con gift card descontaba el saldo dos veces
  $('bCobrar').onclick = async () => {
    if (cobrando) return;
    if (!ticket.length) return Core.toast('La venta está vacía');
    cobrando = $('bCobrar').disabled = true;
    try { await cobrar(ticket.slice(), medio); } finally { cobrando = $('bCobrar').disabled = false; }
  };
  async function cobrar(vendido, medio) {  // lo que había al tocar Cobrar: si mientras se paga agregas algo, queda para la venta siguiente
    const lineas = vendido.map((l) => Object.assign({}, l)), total = lineas.reduce((s, l) => s + l.precio * l.cant, 0);
    if (medio === 'giftcard') {
      const cod = await Core.pedir('🎁 Código de la gift card', '');
      if (!cod) return;
      try {
        const g = await Cuenta.rpc('giftcard_canjear', { p_codigo: cod, p_monto: total });
        Core.toast('🎁 Gift card ' + g.codigo + ': le quedan ' + money(g.saldo));
      } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); return Core.toast('⚠️ ' + e.message); }
    }
    // G32 e 📲 Tarjeta en el celular (Tap on Phone): se cobra en la app del proveedor; aquí queda como 💳 Tarjeta.
    let tap = null;
    if (medio === 'tap') {
      if (!window.CFX_TAP) return Core.toast('⚠️ Recarga la página e intenta de nuevo');
      tap = await CFX_TAP.cobrar(total, { titulo: 'Cobrar con el celular' });
      if (!tap) return;
    }
    const venta = Object.assign({ id: Core.uid(), t: Date.now(), medio: tap ? 'tarjeta' : medio, items: lineas }, tap ? { tap: tap.proveedor } : {});
    bajarStock(venta);
    ventas.push(venta); ultimaVenta = venta.id; $('bComp').hidden = false; $('bBol').hidden = esCliente;
    db.set('ventas', ventas); guardarProductos(); renderInv(); subirReg('venta', venta);
    db.set('stockPend', pendStock); enviarStock();
    const low = productos.filter((p) => p.stock !== '' && p.stock <= 3);
    if (low.length) Core.notify('Stock bajo', { body: low.map((p) => p.nombre + ' (' + p.stock + ')').join(', ') });
    Core.toast('✅ Venta registrada: ' + money(total));
    ticket = ticket.filter((l) => !vendido.includes(l)); $('recibido').value = '';
    renderTicket(); renderProds();
  }

  /* ---------- Inventario: stock real de productos y opciones + "Entró mercadería" ---------- */
  // Stock de un producto (con sus opciones): agotado · bajo (3 o menos) · ok · sin (no controla stock).
  const estadoStock = (p) => {
    const vs = opsDe(p).map((o) => varDe(p, o)).filter((v) => v && v.stock != null), st = p.stock === '' || p.stock == null ? null : +p.stock;
    const L = vs.length ? vs.map((v) => +v.stock) : st == null ? [] : [st];
    if (!L.length) return 'sin';
    return L.every((n) => n <= 0) ? 'agotado' : L.some((n) => n <= 3) ? 'bajo' : 'ok';
  };
  const OP_STOCK = [['agotado', 'Agotado'], ['bajo', 'Bajo (3 o menos)'], ['ok', 'Con stock'], ['sin', 'Sin control de stock']];
  const fxInv = barraDatos('fxInv', { buscar: 'Buscar producto…', clave: 'dp-caja-inv', min: 6, grupos: [{ k: 'stock', t: 'Stock', op: OP_STOCK.slice(0, 3) }],
    orden: [['', 'Como vienen'], ['az', 'A–Z']], vacio: 'Ningún producto coincide' }, () => renderInv());
  function renderInv() {
    if (!$('invLista')) return;
    const filas = [];
    let unidades = 0, valor = 0, agotados = 0;
    const conStock = productos.filter((p) => estadoStock(p) !== 'sin');
    const ver = new Set(fxInv.filtrar(conStock, { texto: (p) => p.nombre + ' ' + (p.ops || '') + ' ' + Core.codBuscar(p.codigo), nombre: (p) => p.nombre, stock: estadoStock }));
    const orden = fxInv.estado().o === 'az' ? productos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)) : productos;
    orden.forEach((p) => {
      const vs = opsDe(p).map((o) => varDe(p, o)).filter((v) => v && v.stock != null);
      const st = p.stock === '' || p.stock == null ? null : +p.stock;
      if (st == null && !vs.length) return;
      const u = vs.length ? vs.reduce((a, v) => a + v.stock, 0) : st;
      unidades += u; valor += u * (+p.costo || 0);
      if ((st != null && st <= 0) || (vs.length && vs.every((v) => v.stock <= 0))) agotados++;
      if (!ver.has(p)) return;
      const ap = (n) => n ? ' · ' + n + ' apartado(s)' : '';
      const btn = (o) => '<button class="small alt" data-inv="' + p.id + '"' + (o ? ' data-op="' + Core.esc(o) + '"' : '') + ' aria-label="Entró mercadería">Entró</button>';
      filas.push('<div class="linea"><div class="grow"><b>' + Core.esc(p.nombre) + '</b><div class="muted">' +
        (st == null ? 'Stock por opción' : 'Stock ' + st + ap(p.apartado)) + '</div></div>' + (st == null ? '' : btn('')) + '</div>' +
        vs.map((v) => '<div class="linea" style="padding-left:16px"><div class="grow">' + IC('paleta') + Core.esc(v.nombre) + '<div class="muted">' +
          (v.stock <= 0 ? IC('prohibido', 'rojo') + 'Agotado' : 'Stock ' + v.stock) + ap(v.apartado) + '</div></div>' + btn(v.nombre) + '</div>').join(''));
    });
    $('invKpis').innerHTML = '<div class="card"><b>' + conStock.length + '</b>con stock</div><div class="card"><b>' + unidades + '</b>unidades</div>' +
      (equipo ? '' : '<div class="card"><b>' + money(valor) + '</b>valor a costo</div>') + '<div class="card"><b>' + agotados + '</b>agotados</div>';
    $('invLista').innerHTML = filas.join('') || '<p class="empty">' + (conStock.length ? 'Ningún producto coincide' : 'Pon un stock a tus productos (o a sus opciones) y aquí verás tu inventario.') + '</p>';
  }
  $('invLista') && ($('invLista').onclick = async (e) => {
    const b = e.target.closest('[data-inv]');
    if (!b) return;
    const p = productos.find((x) => x.id === b.dataset.inv), o = b.dataset.op || '';
    const t = await Core.pedir('¿Cuántas unidades entraron de ' + p.nombre + (o ? ' (' + o + ')' : '') + '?\n(Para restar, escribe con signo menos: -2)', '');
    const n = parseInt(t, 10);
    if (!t || isNaN(n) || !n) return;
    const v = o && varDe(p, o);
    try {
      let nuevo;
      if (!esCliente && p.publicado) nuevo = await Cuenta.rpc('stock_sumar', { p_clave: p.id, p_opcion: o || null, p_cant: n });
      else nuevo = Math.max(0, (+(v ? v.stock : p.stock) || 0) + n);
      if (v) v.stock = nuevo; else p.stock = nuevo;
      guardarProductos(); renderInv(); renderLista();
      Core.toast('📦 ' + p.nombre + (o ? ' ' + o : '') + ': stock ' + nuevo);
    } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('⚠️ ' + (err.message || err)); }
  });

  /* ---------- Productos ---------- */
  const fxProd = barraDatos('fxProd', { buscar: 'Buscar producto…', clave: 'dp-caja-productos', grupos: [{ k: 'cat', t: 'Categoría', todos: 'Todas', auto: true },
    { k: 'pub', t: 'En catálogo', op: [['si', 'Publicado'], ['no', 'No publicado']] }, { k: 'tipo', t: 'Tipo', op: [['producto', 'Producto'], ['servicio', 'Servicio'], ['digital', 'Digital']] },
    { k: 'stock', t: 'Stock', op: OP_STOCK }, { k: 'foto', t: 'Foto', op: [['si', 'Con foto'], ['no', 'Sin foto']] }],
    orden: [['', 'Por categoría'], ['az', 'A–Z'], ['precio', 'Mayor precio'], ['barato', 'Menor precio', 'asc']], vacio: 'Ningún producto coincide' }, () => renderLista());
  // G202 #24: Editar abre el formulario en una ventana emergente; al cerrar, la lista queda donde estaba.
  let velo = null, huecoForm = null;
  function abrirEdicion() {
    const f = $('prodForm'); if (f.classList.contains('prod-modal')) { f.scrollTop = 0; return; }
    huecoForm = document.createElement('div'); huecoForm.style.height = f.offsetHeight + 'px'; f.before(huecoForm);
    velo = document.createElement('div'); velo.className = 'prod-velo'; velo.onclick = () => limpiarForm();
    // La vista entra con una animación (transform): mientras está abierta se le quita, si no la ventana "fija" queda relativa a la vista y sale fuera de la pantalla.
    const v = f.closest('.view'); if (v) v.classList.add('con-modal');
    document.body.appendChild(velo); f.classList.add('prod-modal'); f.scrollTop = 0;
  }
  function cerrarEdicion() {
    const f = $('prodForm'); if (!f.classList.contains('prod-modal')) return;
    const y = scrollY; f.classList.remove('prod-modal'); const v = f.closest('.view'); if (v) v.classList.remove('con-modal');
    if (velo) velo.remove(); if (huecoForm) huecoForm.remove(); velo = huecoForm = null; scrollTo(0, y);
  }
  // Tarjetas de Productos en cajón: Cargar muchos, Inventario y la lista se pliegan tocando su título (se recuerda).
  const plegadas = db.get('cajonesProd', ['impCard', 'invCard']);
  ['impCard', 'invCard', 'listaCard'].forEach((id) => {
    const c = $(id), h = c && c.querySelector(':scope > h2'); if (!h) return;
    h.classList.add('cajon-t'); h.setAttribute('role', 'button'); h.tabIndex = 0;
    c.classList.toggle('plegada', plegadas.includes(id));
    const t = () => { c.classList.toggle('plegada'); const i = plegadas.indexOf(id); if (i < 0) plegadas.push(id); else plegadas.splice(i, 1); db.set('cajonesProd', plegadas); };
    h.onclick = t; h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } };
  });
  function renderLista() {
    renderCats();
    const o = fxProd.estado().o || '';
    let l = productos.slice().sort((a, b) => (a.categoria || 'zzz').localeCompare(b.categoria || 'zzz') || a.nombre.localeCompare(b.nombre));
    l = fxProd.filtrar(l, { texto: (p) => [p.nombre, p.categoria, p.ops, p.desc, Core.codBuscar(p.codigo)].join(' '), nombre: (p) => p.nombre, cat: (p) => p.categoria || '', pub: (p) => (p.publicado ? 'si' : 'no'),
      tipo: (p) => p.tipo || 'producto', stock: estadoStock, foto: (p) => (p.foto ? 'si' : 'no'), precio: (p) => +p.precio || 0, barato: (p) => +p.precio || 0 });
    let grupo = null, cerrado = false;
    // G202 #24: cada categoría es un cajón (se abre al tocarla). Buscando o con otro orden se ve todo abierto.
    const plegar = !o && l.length === productos.length && productos.length > 6;
    const cuenta_ = {}; l.forEach((p) => { const g = p.categoria || 'Sin categoría'; cuenta_[g] = (cuenta_[g] || 0) + 1; });
    $('listaProds').innerHTML = l.length ? l.map((p) => {
      const g = p.categoria || 'Sin categoría';
      let head = '';
      if (!o && g !== grupo) {
        grupo = g; cerrado = plegar && !gruposAbiertos.includes(g);
        head = plegar ? '<button type="button" class="grupo" data-a="grupo" data-g="' + Core.esc(g) + '" aria-expanded="' + !cerrado + '">' + Core.esc(g) + '<small>' + cuenta_[g] + '</small></button>' : '<div class="grupo">' + Core.esc(g) + '</div>';
      }
      if (cerrado) return head;
      return head + '<div class="linea"><div class="grow"><b>' + Core.esc(p.nombre) + '</b><div class="muted">' + money(p.precio) + (p.codigo ? ' · Cód. ' + Core.esc(p.codigo) : '') +
        (p.stock === '' ? '' : ' · stock ' + p.stock) + (p.publicado ? ' · ' + IC('carro', 'en') + ' en catálogo' : '') + (p.foto ? ' · ' + IC('camara', 'en') : '') +
        (p.ops ? '<br>' + IC('paleta', 'en') + ' ' + Core.esc(p.ops) : '') + '</div></div>' +
        '<button class="small alt" data-a="edit" data-id="' + p.id + '">Editar</button>' +
        '<button class="small danger" data-a="del" data-id="' + p.id + '" aria-label="Eliminar">' + IC('cerrar', 'solo') + '</button></div>';
    }).join('') : '<p class="empty">' + (productos.length ? 'Ningún producto coincide' : 'Sin productos') + '</p>';
    $('formTitulo').textContent = editId ? 'Editar producto' : 'Nuevo producto (' + productos.length + '/' + LIMITE + ')';
    const sinPublicar = esCliente ? 0 : productos.filter((p) => !p.publicado).length;
    $('rowPublicar').classList.toggle('hidden', !sinPublicar);
    $('txtPublicar').textContent = sinPublicar + ' producto(s) no aparecen en el catálogo de tus clientes.';
  }

  // Publica de una vez los productos que aún no están en el catálogo.
  // G226: al publicar uno que ya tenía stock aquí, la tienda también lo recibe (quedaba "sin límite" y se podía vender de más).
  async function subirStock(p) {
    if (p.stock !== '' && p.stock != null) await Cuenta.rpc('set_stock', { p_key: p.id, p_stock: +p.stock });
    if (p.ops && (p.vars || []).length) await Cuenta.rpc('variantes_guardar', { p_clave: p.id, p_lista: p.vars });
  }
  $('bPublicarTodos').onclick = async () => {
    const l = productos.filter((p) => !p.publicado);
    if (!l.length) return;
    $('bPublicarTodos').disabled = true;
    let n = 0;
    try {
      for (const p of l) {
        try {
          await Cuenta.rpc('catalog_upsert', { p_key: p.id, p_nombre: p.nombre, p_precio: p.precio, p_premium: p.premium, p_categoria: p.categoria, p_vip: !!p.vip, p_descripcion: p.desc || '', p_opciones: p.ops || '' });
        } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); Core.toast('Se publicaron ' + n + '. ' + e.message); break; }
        await subirStock(p);
        p.publicado = true; n++;
      }
      guardarProductos();
      if (n === l.length) Core.toast('✅ ' + n + ' producto(s) publicados: tus clientes ya los ven');
    } finally { $('bPublicarTodos').disabled = false; renderLista(); }
  };
  /* ---------- 📥 D21 + D22 · Cargar muchos productos de una vez: Excel/CSV, lista pegada (WhatsApp), varias fotos o plantilla del rubro ---------- */
  let imp = []; // { nombre, precio, categoria, ops, stock, costo, desc, foto, ok }
  const precioDe = (t) => { // "$15.000" · "15000" · "15,990" (miles) · "2.500,50"
    const m = String(t || '').replace(/\s/g, '').match(/\d{1,3}(?:[.,]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?/);
    if (!m) return NaN;
    const x = /^\d{1,3}(,\d{3})+$/.test(m[0]) ? m[0].replace(/,/g, '') : m[0];
    return Math.round(num(x));
  };
  const limpiar = (t) => String(t || '').replace(/https?:\/\/\S+/g, '').replace(/[*_~`]/g, '').replace(/^[\s•·\-–—>]+|^\d{1,3}[.)]\s+/, '').replace(/[\s:\-–—|·•,]+$/, '').trim();
  // Lista pegada: "Nombre - $precio" por línea, o el nombre en una línea y el precio en la siguiente (así copia WhatsApp su catálogo).
  function deTexto(t) {
    const out = []; let nombre = '', cat = '';
    String(t || '').split(/\r?\n/).map((l) => l.replace(/https?:\/\/\S+/g, '').trim()).filter(Boolean).forEach((l) => {
      const pm = l.match(/\$\s?\d[\d.,]*|\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b|\b\d{3,7}\b(?!\s*(?:ml|cc|gr?|kg|cm|mm|personas|unid|u\b|x\b))/i);
      const resto = pm ? limpiar(l.slice(0, pm.index) + ' ' + l.slice(pm.index + pm[0].length)) : limpiar(l);
      const precio = pm ? precioDe(pm[0]) : NaN;
      if (pm && resto && !/^(precio|valor)$/i.test(resto)) { out.push({ nombre: resto, precio, categoria: cat }); nombre = ''; }
      else if (pm && nombre) { out.push({ nombre, precio, categoria: cat }); nombre = ''; }
      else if (!pm) { if (/:$/.test(l.trim()) || (resto.length > 2 && resto === resto.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(resto))) { cat = resto.slice(0, 40); nombre = ''; } else nombre = resto; }
    });
    return out;
  }
  // Excel o CSV: busca la fila de títulos (Nombre, Precio, Categoría, Stock, Costo, Descripción, Opciones); si no hay, adivina las columnas.
  function deFilas(filas) {
    const T = { nombre: /^(nombre|producto|art[ií]culo|item|servicio|t[ií]tulo)/i, precio: /^(precio|valor|\$|monto|venta)/i, categoria: /^(categor|tipo|secci|familia|grupo)/i,
      stock: /^(stock|cantidad|existencia|inventario)/i, costo: /^(costo|compra)/i, desc: /^(descrip|detalle)/i, ops: /^(opci|talla|color|variante)/i };
    const ti = filas.findIndex((f) => f.some((c) => T.nombre.test(c)) && f.some((c) => T.precio.test(c)));
    const col = {};
    if (ti >= 0) filas[ti].forEach((c, i) => { const k = Object.keys(T).find((x) => T[x].test(String(c).trim()) && col[x] == null); if (k) col[k] = i; });
    else {
      const muestra = filas.slice(0, 20), ancho = Math.max(...muestra.map((f) => f.length));
      for (let i = 0; i < ancho; i++) {
        const nums = muestra.filter((f) => !isNaN(precioDe(f[i])) && /^[$\s\d.,]+$/.test(f[i] || '')).length;
        if (col.precio == null && nums >= muestra.length / 2) col.precio = i; else if (col.nombre == null && nums < muestra.length / 2) col.nombre = i;
      }
    }
    if (col.nombre == null || col.precio == null) throw new Error('No encontré las columnas Nombre y Precio');
    return filas.slice(ti + 1).map((f) => ({ nombre: limpiar(f[col.nombre]).slice(0, 60), precio: precioDe(f[col.precio]), categoria: col.categoria != null ? String(f[col.categoria] || '').trim().slice(0, 40) : '',
      stock: col.stock != null && /^\d+$/.test(String(f[col.stock] || '').trim()) ? parseInt(f[col.stock], 10) : '', costo: col.costo != null ? precioDe(f[col.costo]) || 0 : 0,
      desc: col.desc != null ? String(f[col.desc] || '').trim().slice(0, 300) : '', ops: col.ops != null ? String(f[col.ops] || '').split(/[,;/]/).map((x) => x.trim()).filter(Boolean).slice(0, 20).join(', ') : '' }))
      .filter((x) => x.nombre);
  }
  const ya = (n) => productos.some((p) => p.nombre.trim().toLowerCase() === n.trim().toLowerCase());
  function verImp(lista, de) {
    imp = lista.slice(0, 300).map((x) => Object.assign({ categoria: '', ops: '', stock: '', costo: 0, desc: '' }, x, { nombre: String(x.nombre || '').slice(0, 60), ok: !ya(x.nombre || '') }));
    $('impVista').classList.toggle('hidden', !imp.length);
    $('impPubW').classList.toggle('hidden', esCliente);
    if (!imp.length) return Core.toast('No encontré productos con precio en ' + de);
    pintarImp();
    $('impVista').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function pintarImp() {
    const n = imp.filter((x) => x.ok).length, libres = LIMITE - productos.length;
    $('impRes').textContent = imp.length + ' encontrados · ' + n + ' marcados' + (imp.some((x) => !x.ok && ya(x.nombre)) ? ' · los que ya tienes van sin marcar' : '') + (n > libres ? ' · te caben ' + Math.max(0, libres) : '') + '. Corrige el nombre o el precio si hace falta.';
    $('impLista').innerHTML = imp.map((x, i) => '<div class="impF' + (x.ok ? '' : ' no') + '" data-i="' + i + '"><input type="checkbox" data-k="ok"' + (x.ok ? ' checked' : '') + ' aria-label="Agregar">' +
      (x.foto ? '<img src="' + Core.esc(CFX_URL(x.foto)) + '" alt="">' : '<span class="sinF"></span>') +
      '<input data-k="nombre" value="' + Core.esc(x.nombre) + '" maxlength="60" aria-label="Nombre" placeholder="Nombre">' +
      '<input data-k="precio" value="' + (isNaN(x.precio) ? '' : x.precio) + '" inputmode="decimal" aria-label="Precio" placeholder="Precio">' +
      ((x.categoria || x.ops || x.stock !== '') ? '<small>' + [x.categoria && Core.esc(x.categoria), x.ops && (x.categoria ? IC('paleta', 'en') + ' ' : IC('paleta')) + Core.esc(x.ops), x.stock !== '' && 'stock ' + Core.esc(x.stock)].filter(Boolean).join(' · ') + '</small>' : '') + '</div>').join('');
    $('impAgregar').textContent = 'Agregar ' + n + ' producto' + (n === 1 ? '' : 's');
    $('impAgregar').disabled = !n;
  }
  $('impLista').oninput = $('impLista').onchange = (e) => {
    const f = e.target.closest('[data-i]'), k = e.target.dataset.k; if (!f || !k) return;
    const x = imp[f.dataset.i];
    if (k === 'ok') { x.ok = e.target.checked; f.classList.toggle('no', !x.ok); $('impAgregar').textContent = 'Agregar ' + imp.filter((y) => y.ok).length + ' productos'; $('impAgregar').disabled = !imp.some((y) => y.ok); }
    else if (k === 'precio') x.precio = precioDe(e.target.value); else x.nombre = e.target.value.trim();
  };
  const cerrarImp = () => { imp = []; $('impLista').innerHTML = ''; ['impVista', 'impTexto', 'impRubroW'].forEach((id) => $(id).classList.add('hidden')); };
  $('impCancelar').onclick = cerrarImp;
  $('impArch').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { verImp(deFilas(await CFX_RESPALDO.leer(f)), 'el archivo'); } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('📄 ' + err.message); }
  };
  $('impPegar').onclick = () => { $('impTexto').classList.toggle('hidden'); $('impRubroW').classList.add('hidden'); if (!$('impTexto').classList.contains('hidden')) $('impTxt').focus(); };
  $('impLeer').onclick = () => verImp(deTexto($('impTxt').value), 'el texto');
  $('impFotos').onchange = async (e) => {
    const l = [...e.target.files].slice(0, 30); e.target.value = ''; if (!l.length) return;
    if (esCliente) return Core.toast('📷 Las fotos son para los productos de tu catálogo');
    const out = [];
    for (const f of l) {
      try { out.push({ nombre: limpiar(f.name.replace(/\.[a-z0-9]+$/i, '').replace(/^(img|dsc|pxl|photo|foto|image|screenshot|captura|wa)[\w -]*\d{4,}[\w -]*$/i, '').replace(/[_-]+/g, ' ')), precio: NaN, foto: await Core.fotoChica(f) }); }
      catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('📷 ' + f.name + ': ' + err.message); }
    }
    verImp(out, 'las fotos');
    if (imp.length) Core.toast('Escribe el nombre y el precio de cada foto');
  };
  $('impPlant').onclick = async () => {
    $('impTexto').classList.add('hidden');
    let rubro = '';
    try { rubro = (await Cuenta.rpc('tienda_info', { p_negocio: cuenta.id }) || {}).rubro || ''; } catch (e) { /* sin red: que elija */ }
    if (!Core.RUBROS.some((x) => x[1] === rubro)) rubro = '';
    if (!$('impRubro').options.length) $('impRubro').innerHTML = '<option value="">Elige tu rubro…</option>' + Core.RUBROS.map(([, n]) => '<option value="' + Core.esc(n) + '">' + Core.esc(n) + '</option>').join('');
    $('impRubroW').classList.remove('hidden');
    $('impRubro').value = rubro;
    if (rubro) verImp(Core.plantilla(rubro), 'la plantilla'); else $('impRubro').focus();
  };
  // G118 📊 Planilla única (núcleo CFX_RESPALDO.planilla): ⬇️ con ejemplos de TU rubro · ⬆️ subir o 💬 pegar (Claude) → vista previa → crea o ACTUALIZA por nombre.
  // El servidor valida cada producto publicado (catalog_upsert / set_stock); nunca se borra nada.
  $('impPlanD').ontoggle = async () => {
    const w = $('impPlanilla'); if (!$('impPlanD').open || w.dataset.listo || !window.CFX_RESPALDO || !CFX_RESPALDO.planilla) return; w.dataset.listo = 1;
    let rubro = ''; try { rubro = (await Cuenta.rpc('tienda_info', { p_negocio: cuenta.id }) || {}).rubro || ''; } catch (e) { /* sin red: ejemplo general */ }
    let ej = []; try { ej = (Core.plantilla(rubro) || []).slice(0, 3); } catch (e) { /* nada */ }
    if (!ej.length) ej = [{ nombre: 'Polera básica', precio: 9990, categoria: 'Poleras' }, { nombre: 'Jeans clásico', precio: 19990, categoria: 'Pantalones' }];
    ej = ej.map((x, i) => Object.assign({ stock: 10, costo: Math.round((x.precio || 0) * 0.5), desc: '', ops: i ? '' : 'S, M, L', pub: 'sí', tipo: '', periodo: '', acceso: '' }, x));
    // G196 #15: carga masiva de SERVICIOS (sin stock ni envío): 2.º ejemplo = un servicio (también sale en el texto para Claude).
    if (!esCliente) ej.splice(1, 0, { nombre: 'Asesoría de ejemplo (1 hora)', precio: 25000, categoria: 'Servicios', stock: '', costo: 0, desc: 'Se coordina por mensaje', ops: '', pub: 'sí', tipo: 'servicio', periodo: '', acceso: '' });
    if (!esCliente) ej.push({ nombre: 'Curso online de ejemplo', precio: 15000, categoria: 'Cursos', stock: '', costo: 0, desc: '', ops: '', pub: 'sí', tipo: 'digital', periodo: 'mensual', acceso: 'https://tu-link-del-curso' });
    const mismo = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    CFX_RESPALDO.planilla(w, { que: 'productos', archivo: 'planilla-productos', max: 500, rubro, clave: 'nombre',
      cols: [{ k: 'nombre', t: 'Nombre', req: true, max: 60, al: /^(producto|articulo|item)/ }, { k: 'precio', t: 'Precio', tipo: 'plata', req: true, al: /^(valor|precio venta)/ },
        { k: 'categoria', t: 'Categoría', max: 40, al: /^(tipo|seccion|familia)/ }, { k: 'stock', t: 'Stock', tipo: 'entero', tope: 100000, al: /^(cantidad|existencia|inventario)/ },
        { k: 'costo', t: 'Costo', tipo: 'plata', ayuda: 'lo que te cuesta a ti (no lo ve el cliente)' }, { k: 'desc', t: 'Descripción', max: 300, al: /^detalle/ },
        { k: 'ops', t: 'Opciones', max: 200, ayuda: 'tallas o colores separados por coma' }].concat(esCliente ? [] : [{ k: 'pub', t: 'En catálogo', tipo: 'si_no', ayuda: 'sí = lo ven tus clientes' },
        // G160 b: tipo de venta (vacío = automático por nombre y stock) · 🔑 período y acceso de lo digital.
        { k: 'tipo', t: 'Tipo', tipo: 'lista', ops: ['producto', 'servicio', 'digital'], al: /^(clase|tipo de venta)/, ayuda: 'producto (con stock y envío), servicio (sin stock ni envío) o digital (llega al pagar); vacío = automático' },
        { k: 'periodo', t: 'Período', tipo: 'lista', ops: ['único', 'mensual', 'anual'], al: /^(pago|cada)/, ayuda: 'solo digital: único (no vence), mensual (30 días) o anual (365 días)' },
        { k: 'acceso', t: 'Acceso', max: 500, al: /^(link|codigo de acceso|clave)/, ayuda: 'solo digital: link, código o instrucciones que recibe al pagar' },
        { k: 'codigo', t: 'Código', max: 20, al: /^(sku|cod)/, ayuda: 'G196: código del producto (SKU); vacío = se pone solo' }]),
      ejemplos: ej,
      existe: (f) => productos.some((p) => mismo(p.nombre, f.nombre)),
      guardar: async (filas) => {
        let creados = 0, actualizados = 0; const errores = [], pubDef = !esCliente;
        for (const f of filas) {
          let p = productos.find((x) => mismo(x.nombre, f.nombre)); const nuevo = !p;
          if (nuevo) {
            if (productos.length >= LIMITE) { errores.push({ fila: f._fila, msg: 'llegaste al máximo de ' + LIMITE + ' productos' }); continue; }
            p = { id: Core.uid(), nombre: String(f.nombre).slice(0, 60), precio: 0, costo: 0, stock: '', categoria: '', publicado: pubDef, premium: null, vip: false, desc: '', ops: '', vars: [] };
          }
          const antes = JSON.stringify(p), estaba = !nuevo && p.publicado;
          ['precio', 'costo', 'categoria', 'desc', 'ops', 'stock'].forEach((k) => { if (f[k] != null) p[k] = f[k]; });
          if (f.pub != null && !esCliente) p.publicado = f.pub;
          if (!esCliente && (p.publicado || estaba)) {
            try {
              if (p.publicado) await Cuenta.rpc('catalog_upsert', { p_key: p.id, p_nombre: p.nombre, p_precio: p.precio, p_premium: p.premium, p_categoria: p.categoria, p_vip: !!p.vip, p_descripcion: p.desc || '', p_opciones: p.ops || '' });
              else { await Cuenta.rpc('catalog_delete', { p_key: p.id }); p.foto = false; }
              if (p.publicado && f.stock != null) await Cuenta.rpc('set_stock', { p_key: p.id, p_stock: f.stock });
              if (p.publicado && (f.tipo || f.periodo || f.acceso)) {  // G160 b
                const tp = f.tipo || (f.acceso || f.periodo ? 'digital' : 'producto'), pe = f.periodo === 'mensual' || f.periodo === 'anual' ? f.periodo : 'unico';
                p.venta = await Cuenta.rpc('catalogo_venta', { p_key: p.id, p: { tipo: tp, manual: true, periodo: tp === 'digital' ? pe : 'unico', cobro: 'ahora', acceso: f.acceso || '' } });
                if (p.venta.tipo !== 'producto') p.stock = '';
              }
              if (p.publicado && f.codigo) p.codigo = await Cuenta.rpc('catalogo_codigo', { p_key: p.id, p_codigo: String(f.codigo) });  // G196 #14
            } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); errores.push({ fila: f._fila, msg: e.message }); if (!nuevo) Object.assign(p, JSON.parse(antes)); continue; }
          }
          if (nuevo) { productos.push(p); creados++; } else actualizados++;
        }
        guardarProductos(); renderProds(); renderLista(); traerCodigos();
        return { creados, actualizados, errores };
      } });
  };
  $('impRubro').onchange = (e) => e.target.value && verImp(Core.plantilla(e.target.value), 'la plantilla');
  $('impAgregar').onclick = async () => {
    const l = imp.filter((x) => x.ok), malos = l.filter((x) => !x.nombre || isNaN(x.precio));
    if (malos.length) return Core.toast('Falta nombre o precio en ' + malos.length + ' (ej: ' + (malos[0].nombre || 'sin nombre') + ')');
    const libres = LIMITE - productos.length;
    if (libres <= 0) return alLimite();
    const pub = !esCliente && $('impPub').checked, nuevos = l.slice(0, libres).map((x) => ({ id: Core.uid(), nombre: x.nombre.slice(0, 60), precio: x.precio, costo: x.costo || 0, stock: x.stock,
      categoria: x.categoria || '', publicado: false, premium: null, vip: false, desc: x.desc || '', ops: x.ops || '', vars: [], _foto: x.foto || null }));
    productos.push(...nuevos); guardarProductos();
    $('impAgregar').disabled = true;
    let ok = 0, fotosOk = 0;
    try {
      if (pub) for (const p of nuevos) {
        p.publicado = true;
        if (!(await sincronizar(p))) { p.publicado = false; break; }
        ok++;
        try { await subirStock(p); } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('📦 Stock de ' + p.nombre + ': ' + err.message); }
        if (p._foto) { try { await Cuenta.rpc('set_foto_producto', { p_key: p.id, p_foto: window.CFX_NUBE ? await CFX_NUBE.subir(p._foto) : p._foto }); p.foto = true; fotosOk++; } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('📷 ' + err.message); } }
      }
    } finally {
      nuevos.forEach((p) => delete p._foto);
      guardarProductos(); cerrarImp(); renderProds(); renderLista();
      $('impAgregar').disabled = false;
    }
    Core.toast('✅ ' + nuevos.length + ' agregados' + (pub ? ' · ' + ok + ' en tu catálogo' + (fotosOk ? ' · ' + fotosOk + ' con foto' : '') : '') + (l.length > nuevos.length ? ' · llegaste al máximo de ' + LIMITE : ''));
  };

  $('p-pub').onchange = (e) => $('rowPrem').classList.toggle('hidden', !e.target.checked);

  /* ---------- 📷 Foto del producto (1 por producto; se guarda en el servidor, liviana) ---------- */
  let fotoNueva = null, fotoQuitar = false, fotoVieja = null;
  $('rowFoto').classList.toggle('hidden', esCliente); // la Caja del cliente es privada: sin fotos
  function verFoto(src) {
    $('p-fotoPrev').classList.toggle('hidden', !src);
    if (src) $('p-fotoPrev').src = src; else $('p-fotoPrev').removeAttribute('src');
    $('bQuitarFoto').classList.toggle('hidden', !src);
  }
  $('p-foto').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { fotoNueva = await Core.fotoChica(f); fotoQuitar = false; verFoto(fotoNueva); }
    catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast(err.message); }
    e.target.value = '';
  };
  $('bQuitarFoto').onclick = () => { fotoNueva = null; fotoQuitar = true; verFoto(null); };
  async function guardarFoto(prod) {
    if (esCliente || (!fotoNueva && !fotoQuitar)) return;
    if (!prod.publicado) { if (fotoNueva) Core.toast('📷 Para mostrar la foto, marca "Mostrar en mi catálogo"'); return; }
    try {
      const nueva = fotoQuitar ? null : (window.CFX_NUBE ? await CFX_NUBE.subir(fotoNueva) : fotoNueva); // G122 🖼️ a Storage (si no se puede, base64)
      await Cuenta.rpc('set_foto_producto', { p_key: prod.id, p_foto: nueva });
      if (window.CFX_NUBE && fotoVieja && fotoVieja !== nueva) CFX_NUBE.borrar(fotoVieja);
      fotoVieja = nueva; prod.foto = !fotoQuitar;
    } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('📷 Foto: ' + err.message); }
  }

  // Precio y stock por opción (tabla variantes): una fila por cada opción escrita arriba.
  function pintarVars(lista) {
    const ant = {}; (lista || leerVars()).forEach((x) => { ant[x.nombre.toLowerCase()] = x; });
    const ops = $('p-ops').value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20);
    $('p-varsW').classList.toggle('hidden', !ops.length || esCliente);
    $('p-vars').innerHTML = ops.map((o) => { const x = ant[o.toLowerCase()] || {};
      return '<div class="row" style="align-items:center" data-var="' + Core.esc(o) + '"><b style="flex:1.2;min-width:70px">' + Core.esc(o) + '</b>' +
        '<input aria-label="Precio de ' + Core.esc(o) + '" inputmode="decimal" placeholder="Precio" value="' + (x.precio == null ? '' : x.precio) + '" style="flex:1">' +
        '<input aria-label="Stock de ' + Core.esc(o) + '" inputmode="numeric" placeholder="Stock" value="' + (x.stock == null ? '' : x.stock) + '" style="flex:1"></div>'; }).join('');
  }
  function leerVars() {
    return [...$('p-vars').querySelectorAll('[data-var]')].map((r) => { const [a, b] = r.querySelectorAll('input'), pr = num(a.value), st = parseInt(b.value, 10);
      return { nombre: r.dataset.var, precio: a.value.trim() === '' || isNaN(pr) ? null : pr, stock: b.value.trim() === '' || isNaN(st) ? null : Math.max(0, st) }; });
  }
  $('p-ops').addEventListener('input', () => pintarVars());
  // G128 🛒 Venta online del ítem: tipo y forma de pago (la base valida: digital = pagar ahora; servicio/digital sin stock).
  const VT = { producto: IC('caja', 'en') + ' Producto', servicio: IC('herramienta', 'en') + ' Servicio', digital: IC('llave', 'en') + ' Digital' }, VC = { ahora: IC('rayo', 'en') + ' Pagar ahora', abono: IC('billete', 'en') + ' Abono', retiro: IC('billete', 'en') + ' Pagar al retirar' };
  function pintarVenta() {
    const tp = $('p-tipo').value; if (tp === 'digital') $('p-cobro').value = 'ahora';
    $('p-cobro').disabled = tp === 'digital';
    $('rowAbono').classList.toggle('hidden', $('p-cobro').value !== 'abono'); $('rowAcceso').classList.toggle('hidden', tp !== 'digital');
    $('pVentaRes').innerHTML = VT[tp] + (tp === 'digital' && $('p-periodo').value !== 'unico' ? ' ' + ($('p-periodo').value === 'anual' ? 'anual' : 'mensual') : '') + ' · ' + VC[$('p-cobro').value] + ($('p-cobro').value === 'abono' ? ' ' + ($('p-abono').value || 50) + '%' : '');
  }
  // G160: el tipo usa CFX_TIPO del núcleo (3 botones grandes; automático por nombre/stock hasta que el dueño toque uno).
  if (!window.CFX_TIPO && document.readyState !== 'complete') await new Promise((ok) => addEventListener('load', ok, { once: true }));  // pagos.js carga después
  if (window.CFX_TIPO) CFX_TIPO.montar($('p-tipo'), { auto: () => ({ nombre: $('p-nombre').value, categoria: $('p-cat').value, stock: $('p-stock').value }) });
  const autoTipo = () => { if (!esCliente && $('p-tipo').cfxAuto) $('p-tipo').cfxAuto(); };
  ['p-nombre', 'p-cat', 'p-stock'].forEach((k) => $(k).addEventListener('input', autoTipo));
  function ponerVenta(v) {
    v = v || {};
    if (window.CFX_TIPO) CFX_TIPO.poner($('p-tipo'), v.tipo || 'producto', v.tipo ? v.manual !== false : false); else $('p-tipo').value = v.tipo || 'producto';
    if (!v.tipo) autoTipo();
    $('p-cobro').value = v.cobro || 'ahora'; $('p-periodo').value = v.periodo || 'unico'; $('p-abono').value = v.abono || ''; $('p-acceso').value = v.acceso || ''; pintarVenta();
  }
  ['p-tipo', 'p-cobro', 'p-abono', 'p-periodo'].forEach((k) => $(k).addEventListener('input', pintarVenta));
  // G156 → G160: el tipo automático ya mira nombre + categoría + stock (CFX_TIPO.adivinar), no solo "Servicio…".
  $('p-cat').addEventListener('change', autoTipo);
  $('pVentaW').classList.toggle('hidden', esCliente);
  const leerVenta = () => ({ tipo: $('p-tipo').value, manual: $('p-tipo').dataset.manual === '1', periodo: $('p-tipo').value === 'digital' ? $('p-periodo').value : 'unico', cobro: $('p-cobro').value, abono: $('p-cobro').value === 'abono' ? parseInt($('p-abono').value || '50', 10) : null, acceso: $('p-acceso').value.trim() });
  const ventaFabrica = (v) => v.tipo === 'producto' && v.cobro === 'ahora' && !v.manual;

  function limpiarForm() {
    editId = null;
    if ($('pFicha')) $('pFicha').replaceChildren();  // G209 d 📋
    fotoNueva = null; fotoQuitar = false; fotoVieja = null; verFoto(null);
    ['nombre', 'precio', 'costo', 'stock', 'cat', 'prem', 'desc', 'ops', 'codigo'].forEach((k) => { $('p-' + k).value = ''; });
    $('p-pub').checked = !esCliente; $('rowPrem').classList.toggle('hidden', esCliente); $('rowCodigo').classList.toggle('hidden', esCliente); // lo nuevo se publica por defecto
    $('p-vip').checked = false; pintarVars([]); ponerVenta(null);
    cerrarEdicion();
    renderLista();
  }
  $('bCancelarProd').onclick = limpiarForm;

  let porQue = '';
  async function sincronizar(p, borrar) {
    if (esCliente) return true; // la Caja del cliente es privada
    try {
      if (borrar || !p.publicado) { await Cuenta.rpc('catalog_delete', { p_key: p.id }); p.foto = false; }
      else await Cuenta.rpc('catalog_upsert', { p_key: p.id, p_nombre: p.nombre, p_precio: p.precio, p_premium: p.premium, p_categoria: p.categoria, p_vip: !!p.vip, p_descripcion: p.desc || '', p_opciones: p.ops || '' });
      return true;
    } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja');
      porQue = e.message; Core.toast('Catálogo: ' + e.message);
      return false;
    }
  }

  let stockAntes = '', varsAntes = '';  // G226: como estaban al abrir Editar
  $('bGuardarProd').onclick = async () => {  // G226: dos toques seguidos creaban el producto dos veces
    if ($('bGuardarProd').disabled) return;
    $('bGuardarProd').disabled = true;
    try { await guardarProducto(); } finally { $('bGuardarProd').disabled = false; }
  };
  async function guardarProducto() {
    const p = {
      nombre: $('p-nombre').value.trim(),
      precio: num($('p-precio').value),
      costo: num($('p-costo').value) || 0,
      stock: $('p-stock').value === '' ? '' : parseInt($('p-stock').value, 10),
      categoria: $('p-cat').value.trim(),
      publicado: !esCliente && $('p-pub').checked,
      premium: null,
      vip: false,
      desc: $('p-desc').value.trim(),
      ops: $('p-ops').value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20).join(', '),
      vars: leerVars()
    };
    if (!p.nombre || isNaN(p.precio)) return Core.toast('Nombre y precio son obligatorios');
    let prod, fallo = false, recien = !editId;  // fallo (G226): la tienda no se enteró → se avisa al final
    if (editId) {
      prod = productos.find((x) => x.id === editId);
      const antes = prod.publicado;
      Object.assign(prod, p);
      if (antes || p.publicado) {
        fallo = !(await sincronizar(prod));
        if (fallo) prod.publicado = antes;  // también al quitarlo del catálogo: sigue publicado
      }
      if (!antes) recien = true;
      if (fallo) {
        guardarProductos(); renderProds(); renderLista();
        return Core.toast('⚠️ Tu tienda no se actualizó: ' + porQue + '. Toca Guardar de nuevo.');
      }
    } else {
      if (productos.length >= LIMITE) return alLimite();
      prod = Object.assign({ id: Core.uid() }, p);
      productos.push(prod);
      if (p.publicado && !(await sincronizar(prod))) { prod.publicado = false; fallo = true; }
    }
    await guardarFoto(prod);
    if (!esCliente && prod.publicado) {  // G128 venta online (si falla, se avisa y el producto queda guardado)
      const v = leerVenta();
      if (!ventaFabrica(v) || prod.venta) {
        try { prod.venta = await Cuenta.rpc('catalogo_venta', { p_key: prod.id, p: v }); if (prod.venta.tipo !== 'producto') prod.stock = ''; }
        catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('🛒 Venta online: ' + err.message); }
      }
    }
    if (!esCliente && prod.publicado) {  // G196 #14: código propio (vacío = automático)
      const cod = $('p-codigo').value.trim();
      if (cod !== (prod.codigo || '')) { try { prod.codigo = await Cuenta.rpc('catalogo_codigo', { p_key: prod.id, p_codigo: cod }) || undefined; } catch (err) { window.CFX_ERRORES && CFX_ERRORES.falla(err, 'caja'); Core.toast('🏷️ Código: ' + err.message); } }
    }
    // G226: el stock y las opciones se mandan solo si los cambiaste: si no, se pisaba lo que se vendió mientras editabas.
    if (!esCliente && prod.publicado && (recien || String(prod.stock ?? '') !== stockAntes)) {
      try { await Cuenta.rpc('set_stock', { p_key: prod.id, p_stock: prod.stock === '' ? null : prod.stock }); } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); fallo = true; porQue = e.message; }
    }
    if (!esCliente && prod.publicado && (recien || prod.ops + JSON.stringify(p.vars) !== varsAntes) && (prod.ops || (prod.vars || []).length || varsAntes)) Cuenta.rpc('variantes_guardar', { p_clave: prod.id, p_lista: prod.ops ? prod.vars || [] : [] }).catch((e) => { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); return Core.toast('⚠️ ' + (e.message || e)); });
    guardarProductos();
    Core.toast(fallo ? '⚠️ Guardado en este celular, pero tu tienda no se actualizó: ' + porQue : 'Producto guardado');
    limpiarForm(); renderProds(); setTimeout(traerCodigos, 900); if (!recien) traerStock();  // después de set_stock (con stock pasa a 📦 y recibe código)
  }
  $('listaProds').onclick = async (e) => {
    const { a, id } = (e.target.closest('button, a') || e.target).dataset;
    if (a === 'grupo') {
      const g = e.target.closest('[data-g]').dataset.g;
      gruposAbiertos = gruposAbiertos.includes(g) ? gruposAbiertos.filter((x) => x !== g) : gruposAbiertos.concat(g);
      db.set('gruposAbiertos', gruposAbiertos); return renderLista();
    }
    const p = productos.find((x) => x.id === id);
    if (!p) return;
    if (a === 'edit') {
      editId = id;
      $('p-nombre').value = p.nombre; $('p-precio').value = p.precio; $('p-costo').value = p.costo || '';
      $('p-stock').value = p.stock; $('p-cat').value = p.categoria || '';
      $('p-pub').checked = !!p.publicado; $('p-prem').value = p.premium == null ? '' : p.premium;
      $('p-vip').checked = !!p.vip;
      $('p-desc').value = p.desc || ''; $('p-ops').value = p.ops || ''; $('p-codigo').value = p.codigo || ''; pintarVars(p.vars || []);
      stockAntes = $('p-stock').value === '' ? '' : String(parseInt($('p-stock').value, 10)); varsAntes = (p.ops || '') + JSON.stringify(leerVars());
      ponerVenta(p.venta);
      // G209 d 📋 Ficha técnica del producto (núcleo CFX_FICHA · módulo 'ficha'; la ve el cliente en la tienda). Sin el módulo no sale nada.
      if ($('pFicha') && window.CFX_FICHA && !esCliente) CFX_FICHA.boton($('pFicha'), { rpc: (f, x) => Cuenta.rpc(f, x), ref_tipo: 'producto', ref_id: p.id, titulo: p.nombre });
      if (p.publicado && !esCliente) Cuenta.rpc('catalogo_venta_ver', { p_key: p.id }).then((v) => { if (v && editId === id) { p.venta = v; ponerVenta(v); } }).catch(() => {});
      $('rowPrem').classList.toggle('hidden', !p.publicado);
      fotoNueva = null; fotoQuitar = false; fotoVieja = null; verFoto(null);
      if (p.publicado && !esCliente) {
        Cuenta.rpc('fotos_productos', { p_negocio: cuenta.id, p_claves: [p.id] })
          .then((l) => { p.foto = !!l[0]; if (editId === id && l[0] && !fotoNueva && !fotoQuitar) { fotoVieja = l[0].foto; verFoto(l[0].foto); } }).catch(() => {});
      }
      renderLista();
      abrirEdicion();
    }
    if (a === 'del' && await Core.confirmar('¿Eliminar ' + p.nombre + '?')) {
      if (p.publicado && !(await sincronizar(p, true))) return;  // G226: si sigue en la tienda, no se borra aquí (volvía a aparecer sin costo ni stock)
      productos = productos.filter((x) => x.id !== id);
      guardarProductos(); renderLista(); renderProds();
    }
  };

  /* ---------- Reporte ---------- */
  const hoy = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  $('r-dia').value = hoy();
  $('r-dia').onchange = renderReporte;
  let rango = 'dia';
  $('r-rango').onclick = (e) => {
    const r = e.target.dataset.r;
    if (!r) return;
    if (r !== 'dia' && !pro) return soloPro('El reporte por semana y mes');
    rango = r;
    $('r-rango').querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.r === r); b.classList.toggle('alt', b.dataset.r !== r); });
    renderReporte();
  };
  if (!pro) $('r-rango').querySelectorAll('button:not([data-r=dia])').forEach((b) => b.classList.add('lock'));
  function delDia() {
    const [y, m, d] = $('r-dia').value.split('-').map(Number);
    let ini = new Date(y, m - 1, d).getTime(), fin = new Date(y, m - 1, d + 1).getTime();  // G226: por calendario (el día del cambio de hora tiene 23 o 25 horas)
    if (rango === '7' || rango === '30') ini = new Date(y, m - 1, d + 1 - rango).getTime();
    if (rango === 'mes') { ini = new Date(y, m - 1, 1).getTime(); fin = new Date(y, m, 1).getTime(); }
    return ventas.filter((v) => v.t >= ini && v.t < fin);
  }
  const MEDIOS = { efectivo: ['billete', 'Efectivo'], tarjeta: ['tarjeta', 'Tarjeta'], transferencia: ['celular', 'Transferencia'], giftcard: ['regalo', 'Gift card'] };
  const medioIc = (m, en) => { const x = MEDIOS[m]; return x ? (en ? IC(x[0], 'en') + ' ' : IC(x[0])) + x[1] : ''; };
  // G198 #20 💵 Abrir y cerrar caja (núcleo CFX_CIERRE). Las ventas de la Caja viven en este teléfono: de aquí sale el efectivo del turno.
  function cierreCaja() {
    if (esCliente || !window.CFX_CIERRE) return;
    $('r-caja').hidden = false;
    CFX_CIERRE.montar($('r-cierre'), { rpc: (f, a) => Cuenta.rpc(f, a), efectivo: (desde, hasta) => {
      const r = { ventas: 0, otros: 0 };
      ventas.filter((v) => v.t >= desde.getTime() && v.t <= hasta.getTime()).forEach((v) => {
        const t = v.items.reduce((s, l) => s + l.precio * l.cant, 0); if ((v.medio || 'efectivo') === 'efectivo') r.ventas += t; else r.otros += t; });
      return r;
    } });
  }
  // G205 b 🧮 Link para el contador (núcleo CFX_CONTADOR · módulo 'contador'): el contador ve las ventas y gastos que la Caja sube (caja_registros).
  function contadorCaja() {
    if (esCliente || !window.CFX_CONTADOR || !$('r-contador') || (Cuenta.conModulos() && !Cuenta.puede('contador'))) return;  // G229: sin el módulo no se ofrece aquí
    $('r-contador').hidden = false;
    CFX_CONTADOR.panel($('r-contador'), { rpc: (f, a) => Cuenta.rpc(f, a), probar: window.CFX_MODULOS_TIENDA ? (k) => CFX_MODULOS_TIENDA.probar(k, { rpc: (f, a) => Cuenta.rpc(f, a) }) : null });
  }
  function renderReporte() {
    const vs = delDia();
    let ingreso = 0, costo = 0;
    const porMedio = {};
    vs.forEach((v) => {
      const t = v.items.reduce((s, l) => s + l.precio * l.cant, 0);
      porMedio[v.medio || 'efectivo'] = (porMedio[v.medio || 'efectivo'] || 0) + t;
      v.items.forEach((l) => { ingreso += l.precio * l.cant; costo += (l.costo || 0) * l.cant; });
    });
    $('k-ventas').textContent = vs.length;
    $('k-ingreso').textContent = money(ingreso);
    $('k-ganancia').textContent = money(ingreso - costo) + (ingreso ? ' (' + Math.round((ingreso - costo) / ingreso * 100) + '%)' : '');
    $('k-prom').textContent = money(vs.length ? ingreso / vs.length : 0);
    $('r-medios').innerHTML = Object.keys(MEDIOS).map((m) =>
      '<li><div class="grow">' + medioIc(m) + '</div><b>' + money(porMedio[m] || 0) + '</b></li>').join('');
    const top = {};
    vs.forEach((v) => v.items.forEach((l) => {
      const t = top[l.nombre] || (top[l.nombre] = { cant: 0, total: 0 });
      t.cant += l.cant; t.total += l.precio * l.cant;
    }));
    $('r-top').innerHTML = !pro ? '<li class="muted">Descubre qué productos te dejan más dinero con la versión Pro.</li>'
      : Object.entries(top).sort((a, b) => b[1].total - a[1].total).slice(0, 10).map(([n, t], i) =>
        '<li><div class="grow"><b>' + (i + 1) + '. ' + Core.esc(n) + '</b><div class="muted">' + t.cant + ' vendidos</div></div><b>' +
        money(t.total) + '</b></li>').join('') || '<li class="empty">Sin ventas</li>';
    $('r-lista').innerHTML = vs.length ? vs.slice().reverse().map((v) =>
      '<li data-venta data-cfx-medio="' + Core.esc(v.medio || 'efectivo') + '" data-cfx-boleta="' + (v.boleta && v.boleta.folio ? 'si' : 'no') + '" data-cfx-fecha="' + v.t +
      '" data-cfx-monto="' + v.items.reduce((s, l) => s + l.precio * l.cant, 0) + '" data-cfx-buscar="' + Core.esc(v.id + ' ' + ((v.boleta && v.boleta.folio) || '')) + '"><div class="grow"><b>' + new Date(v.t).toLocaleString('es', rango === 'dia' ? { hour: '2-digit', minute: '2-digit' } : { dateStyle: 'short', timeStyle: 'short' }) +
      ' · ' + medioIc(v.medio || 'efectivo', true) + '</b>' +
      '<div class="muted">' + v.items.map((l) => l.cant + '× ' + Core.esc(l.nombre)).join(', ') + (v.boleta && v.boleta.folio ? ' · SII N° ' + Core.esc(v.boleta.folio) : '') + '</div></div>' +
      '<b>' + money(v.items.reduce((s, l) => s + l.precio * l.cant, 0)) + '</b>' +
      '<button class="small alt" data-comp="' + v.id + '" aria-label="Comprobante">' + IC('recibo', 'solo') + '</button>' +
      (!esCliente && !(v.boleta && v.boleta.folio) ? '<button class="small alt" data-bol="' + Core.esc(v.id) + '" aria-label="Boleta SII">SII</button>' : '') +
      '<button class="small danger" data-id="' + v.id + '" aria-label="Anular venta">' + IC('cerrar', 'solo') + '</button></li>'
    ).join('') : '<li class="empty">Sin ventas en este período</li>';
    // QA 1.8 🔎 barra del detalle (modo pantalla). Sin fecha: el período ya está arriba (Día · 7 · 30 · Mes).
    if (!fxRep && window.CFX_FILTRO) fxRep = CFX_FILTRO.montar($('fxRep'), { en: $('r-lista'), items: '[data-venta]', buscar: 'Buscar venta o folio…', clave: 'dp-caja-reporte',
      grupos: [{ k: 'medio', t: 'Medio de pago', op: Object.keys(MEDIOS).map((k) => [k, MEDIOS[k][1]]), auto: true }, { k: 'boleta', t: 'Boleta SII', op: [['si', 'Con folio'], ['no', 'Sin folio']] }],
      orden: [['', 'Recientes'], ['antiguo', 'Antiguas'], ['monto', 'Mayor monto']], vacio: 'Ninguna venta coincide' });
    else if (fxRep) fxRep.refrescar();
  }
  $('r-lista').onclick = async (e) => {
    const c = e.target.closest('[data-comp]');
    if (c) return comprobante(c.dataset.comp);
    const bo = e.target.closest('[data-bol]');
    if (bo) return boletaVenta(bo.dataset.bol, bo);
    const id = (e.target.closest('button, a') || e.target).dataset.id;
    if (!id) return;
    try { const r = await pedirAnular(id); if (r != null) Core.toast(r || '↩️ Venta anulada y stock devuelto'); }
    catch (x) { window.CFX_ERRORES && CFX_ERRORES.falla(x, 'caja'); Core.toast('⚠️ No se anuló: ' + (x.message || x)); }
  };
  if (window.CFX_LIMPIAR && !esCliente) CFX_LIMPIAR.boton($('r-limpiar'), { nombre: 'Ventas', borrar: () => { ventas.forEach((v) => subirReg('venta', { id: v.id }, true)); ventas = []; db.set('ventas', ventas); },
    respaldo: () => ({ Ventas: ventas.flatMap((v) => v.items.map((l) => ({ Fecha: new Date(v.t).toLocaleString('es'), Medio: v.medio || 'efectivo', Producto: l.nombre, Cantidad: l.cant, Precio: l.precio, Total: l.precio * l.cant }))) }),
    listo: () => renderReporte() });
  $('bCSV').onclick = () => {
    const rows = [['fecha', 'medio', 'producto', 'cantidad', 'precio', 'costo', 'total']];
    delDia().forEach((v) => v.items.forEach((l) => rows.push([
      new Date(v.t).toLocaleString('es'), v.medio || 'efectivo', l.nombre, l.cant, l.precio, l.costo || 0, l.precio * l.cant
    ])));
    const csv = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
    Core.download('ventas-' + $('r-dia').value + '.csv', '﻿' + csv, 'text/csv');
  };
  $('bBackup').onclick = () => Core.backup('caja:' + cuenta.id, 'caja');
  $('restore').onchange = (e) => { if (e.target.files[0]) Core.restore('caja:' + cuenta.id, e.target.files[0], () => location.reload()); };
  $('bNube').onclick = async () => {
    if (!pro) return soloPro('El respaldo en la nube');
    const sb = Cuenta.sb, path = cuenta.id + '/caja.json';
    if (await Core.confirmar('☁️ ¿Qué quieres hacer con tus datos en la nube?', { si: '⬆️ Guardar en la nube', no: '⬇️ Recuperar', peligro: false })) {
      const blob = new Blob([JSON.stringify({ datos: db.dump() })], { type: 'application/json' });
      const { error } = await sb.storage.from('respaldos').upload(path, blob, { upsert: true, contentType: 'application/json' });
      Core.toast(error ? 'No se pudo guardar: ' + error.message : '☁️ Respaldo guardado');
    } else {
      const { data, error } = await sb.storage.from('respaldos').download(path);
      if (error) return Core.toast('No hay respaldo en la nube');
      if (!await Core.confirmar('¿Reemplazar los datos de este celular por los de la nube?')) return;
      db.load(JSON.parse(await data.text()).datos);
      location.reload();
    }
  };

  // Pro/Premium: respaldo automático en la nube una vez al día.
  async function respaldoAuto() {
    if (!pro || Date.now() - db.get('nubeAuto', 0) < 864e5) return;
    const blob = new Blob([JSON.stringify({ datos: db.dump() })], { type: 'application/json' });
    const { error } = await Cuenta.sb.storage.from('respaldos').upload(cuenta.id + '/caja.json', blob, { upsert: true, contentType: 'application/json' });
    if (!error) db.set('nubeAuto', Date.now());
  }

  // Una vez por celular: los productos creados con la versión antigua (que no publicaba
  // por defecto) se suben al catálogo para que los clientes los vean.
  async function publicarPendientes() {
    if (esCliente || db.get('catalogoV35')) return;
    const l = productos.filter((p) => !p.publicado || !p.sync35);
    let n = 0;
    for (const p of l) {
      try {
        await Cuenta.rpc('catalog_upsert', { p_key: p.id, p_nombre: p.nombre, p_precio: p.precio, p_premium: p.premium, p_categoria: p.categoria, p_vip: !!p.vip, p_descripcion: p.desc || '', p_opciones: p.ops || '' });
        if (!p.publicado) await subirStock(p);
        p.publicado = true; p.sync35 = true; n++;
      } catch (e) { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja');
        guardarProductos();
        if (!/Failed|conexión/i.test(e.message)) Core.toast('Catálogo: ' + e.message);
        return; // se reintenta la próxima vez que abras la Caja
      }
    }
    guardarProductos(); db.set('catalogoV35', true);
    if (n) { Core.toast('🛍️ ' + n + ' producto(s) publicados en tu catálogo: tus clientes ya los ven'); renderLista(); }
  }

  /* ---------- Finanzas (Pro / Premium) ---------- */
  let gastos = db.get('gastos', []);
  const inicioMes = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  const totalVenta = (v) => v.items.reduce((s, l) => s + l.precio * l.cant, 0);
  const costoVenta = (v) => v.items.reduce((s, l) => s + (l.costo || 0) * l.cant, 0);
  // G243 💰 Los mismos números de "Tu plata real" del Inicio (shared/plata.js): el servidor suma Caja, equipo y pedidos. Sin internet: misma fórmula con lo de este teléfono.
  const PLATA = !equipo && !esCliente ? window.CFX_PLATA : null;
  let plataVez = 0;
  function plataMes(aqui, pintar) {
    const yo = ++plataVez, caja = $('fPlata'), nota = $('fPlataNota');
    const poner = (d, txt) => {
      pintar(d); nota.textContent = txt || ''; nota.classList.toggle('hidden', !txt);
      $('f-ivaC').classList.remove('hidden'); caja.classList.remove('hidden');
      if (!PLATA.ocupado(caja)) PLATA.poner(caja, PLATA.extrasHtml(d, !!txt));
    };
    const ya = PLATA.guardado('mes'), local = (txt) => poner(PLATA.calcular(aqui), txt);
    if (ya) poner(ya); else local('Calculando con tus pedidos y tu equipo…');
    if (!$('v-finanzas').classList.contains('on')) return;  // solo se pregunta con Finanzas a la vista
    PLATA.escuchar(caja, async (que) => { if (que === 'costos') await sincronizarCostos(true); renderFinanzas(); });
    PLATA.traer('mes').then((d) => { if (yo === plataVez) poner(d); }, (e) => {
      if (yo !== plataVez) return;
      if (!PLATA.sinRed(e) && window.CFX_ERRORES) CFX_ERRORES.falla(e, 'caja: finanzas');
      local((PLATA.sinRed(e) ? 'Sin internet' : 'No se pudo calcular con tu cuenta') + ': son solo las ventas y gastos de este teléfono (faltan los pedidos y lo de tu equipo).');
    });
  }
  function renderFinanzas() {
    $('finLock').classList.toggle('hidden', pro);
    $('finPro').classList.toggle('hidden', !pro);
    if (!pro) return;
    const m0 = inicioMes(), delMes = ventas.filter((v) => v.t >= m0);
    const ing = delMes.reduce((s, v) => s + totalVenta(v), 0), costo = delMes.reduce((s, v) => s + costoVenta(v), 0);
    const gMes = gastos.filter((g) => new Date(g.fecha + 'T12:00').getTime() >= m0).reduce((s, g) => s + g.monto, 0);
    const meta = db.get('meta', 0);
    if (document.activeElement !== $('fMeta')) $('fMeta').value = meta || '';
    const pintar = (d) => {
      const ing = d.vendido, $$ = PLATA ? PLATA.pesos : money;
      $('f-ing').textContent = $$(ing); $('f-costo').textContent = $$(d.costo); $('f-gastos').textContent = $$(d.gastos); $('f-iva').textContent = $$(d.iva_guardar); $('f-gan').textContent = $$(d.ganancia);
      const pct = meta ? Math.max(0, Math.min(100, Math.round(ing * 100 / meta))) : 0;
      $('fBarra').style.width = pct + '%';
      $('fMetaTxt').innerHTML = meta ? pct + '% de la meta (' + money(ing) + ' de ' + money(meta) + ')' + (pct >= 100 ? ' ' + IC('chispa', 'en') + ' ¡Meta cumplida!' : '') : 'Define una meta para ver tu avance.';
    };
    if (PLATA) {
      // Igual que plata_real(): devolver un abono ('enc-') o un depósito ('arr-') resta de lo vendido, y la línea sin costo usa el del producto.
      const dev = gastos.filter((g) => /^(enc|arr)-/.test(g.id) && new Date(g.fecha + 'T12:00').getTime() >= m0).reduce((s, g) => s + g.monto, 0);
      const cu = (l) => (+l.costo > 0 ? +l.costo : +(productos.find((p) => p.id === l.id) || {}).costo || 0);
      plataMes({ vendido: ing - dev, costo: delMes.reduce((s, v) => s + v.items.reduce((a, l) => a + cu(l) * l.cant, 0), 0), gastos: gMes - dev }, pintar);
    } else pintar({ vendido: ing, costo, gastos: gMes, iva_guardar: 0, ganancia: ing - costo - gMes });
    // Semana: total, mejor producto y mejor día (últimos 28 días).
    const s7 = ventas.filter((v) => v.t >= Date.now() - 7 * 864e5);
    const porProd = {};
    s7.forEach((v) => v.items.forEach((l) => { porProd[l.nombre] = (porProd[l.nombre] || 0) + l.cant; }));
    const mejorProd = Object.entries(porProd).sort((a, b) => b[1] - a[1])[0];
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], porDia = [0, 0, 0, 0, 0, 0, 0];
    ventas.filter((v) => v.t >= Date.now() - 28 * 864e5).forEach((v) => { porDia[new Date(v.t).getDay()] += totalVenta(v); });
    const mejorDia = porDia.indexOf(Math.max(...porDia));
    $('fSemana').innerHTML = '<li><span class="grow">Vendiste en 7 días</span><b>' + money(s7.reduce((s, v) => s + totalVenta(v), 0)) + ' (' + s7.length + ' ventas)</b></li>' +
      '<li><span class="grow">Producto estrella</span><b>' + (mejorProd ? Core.esc(mejorProd[0]) + ' × ' + mejorProd[1] : '—') + '</b></li>' +
      '<li><span class="grow">Tu mejor día</span><b>' + (Math.max(...porDia) ? dias[mejorDia] : '—') + '</b></li>';
    const gl = gastos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 60);
    $('fGastos').innerHTML = gl.length ? gl.map((g) => '<li data-gasto data-cfx-fecha="' + Core.esc(g.fecha) + '" data-cfx-monto="' + (+g.monto || 0) + '" data-cfx-nombre="' + Core.esc(g.concepto) + '"><div class="grow"><b>' + Core.esc(g.concepto) + '</b><div class="muted">' +
      new Date(g.fecha + 'T12:00').toLocaleDateString('es') + '</div></div><b>' + money(g.monto) + '</b>' +
      '<button class="small danger" data-g="' + g.id + '" aria-label="Eliminar">' + IC('cerrar', 'solo') + '</button></li>').join('') : '<li class="empty">Sin gastos registrados</li>';
    // QA 1.8 🔎 barra de gastos (sale con 6 o más).
    if (!fxGas && window.CFX_FILTRO) fxGas = CFX_FILTRO.montar($('fxGas'), { en: $('fGastos'), items: '[data-gasto]', buscar: 'Buscar gasto…', clave: 'dp-caja-gastos', min: 6,
      orden: [['', 'Recientes'], ['antiguo', 'Antiguos'], ['monto', 'Mayor monto'], ['az', 'A–Z']], vacio: 'Ningún gasto coincide' });
    else if (fxGas) fxGas.refrescar();
  }
  $('bMeta').onclick = () => { const m = num($('fMeta').value); db.set('meta', isNaN(m) ? 0 : m); renderFinanzas(); Core.toast('🎯 Meta guardada'); };
  $('gFecha').value = hoy();
  $('bGasto').onclick = () => {
    const monto = num($('gMonto').value), concepto = $('gConcepto').value.trim();
    if (!concepto || isNaN(monto) || monto <= 0) return Core.toast('Escribe el concepto y el monto');
    const g = { id: Core.uid(), concepto, monto, fecha: $('gFecha').value || hoy() };
    gastos.push(g); subirReg('gasto', g).then(() => renderFinanzas());  // G243: con el gasto ya en la base, se recalcula
    db.set('gastos', gastos); $('gConcepto').value = ''; $('gMonto').value = '';
    renderFinanzas(); Core.toast('Gasto agregado');
  };
  $('fGastos').onclick = async (e) => {
    const id = (e.target.closest('button, a') || e.target).dataset.g;
    if (!id || !await Core.confirmar('¿Eliminar este gasto?')) return;
    gastos = gastos.filter((g) => g.id !== id); db.set('gastos', gastos); renderFinanzas(); subirReg('gasto', { id }, true).then(() => renderFinanzas());
  };
  $('bFinCSV').onclick = () => {
    const m0 = inicioMes();
    const filas = [['tipo', 'fecha', 'detalle', 'monto']]
      .concat(ventas.filter((v) => v.t >= m0).map((v) => ['venta', new Date(v.t).toLocaleString('es'), v.items.map((l) => l.cant + 'x ' + l.nombre).join(' / '), totalVenta(v)]))
      .concat(gastos.filter((g) => new Date(g.fecha + 'T12:00').getTime() >= m0).map((g) => ['gasto', g.fecha, g.concepto, -g.monto]));
    const csv = filas.map((f) => f.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\n');
    Core.download('finanzas-' + hoy().slice(0, 7) + '.csv', new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  };

  if (esCliente) {
    $('tituloCaja').textContent = 'Mi Caja';
    ['rowPub', 'rowPrem', 'rowVipProd'].forEach((id) => $(id).classList.add('hidden'));
  }
  // G199: junta con este teléfono lo que la cuenta anotó en otros (y la 1.ª vez sube lo que ya había aquí, sin pisar).
  async function traerRegistros() {
    if (!COLA || !navigator.onLine) return;
    if (!db.get('regSubido')) {
      try {
        for (const [tipo, l] of [['venta', ventas], ['gasto', gastos]]) for (let i = 0; i < l.length; i += 400) await Cuenta.rpc('caja_registro_guardar', { p_tipo: tipo, p_id: null, p_lista: l.slice(i, i + 400) });
        db.set('regSubido', 1);
      } catch (e) { return; }  // base vieja (sin caja_registros) o sin red: sigue como antes
    }
    let l; try { l = await Cuenta.rpc('caja_registros_desde', { p_desde: db.get('regDesde', null) }); } catch (e) { return; }
    if (!Array.isArray(l) || !l.length) return;
    let cambio = false;
    for (const r of l) {
      const tipo = r.tipo === 'gasto' ? 'gasto' : 'venta', arr = tipo === 'gasto' ? gastos : ventas, i = arr.findIndex((x) => String(x.id) === r.id);
      if (r.borrado) { if (i >= 0) { arr.splice(i, 1); cambio = true; } }
      else if (i < 0 && r.datos && r.datos.id) { arr.push(r.datos); cambio = true; }
      else if (i >= 0 && JSON.stringify(arr[i]) !== JSON.stringify(r.datos)) { arr[i] = r.datos; cambio = true; }
    }
    db.set('regDesde', l[l.length - 1].actualizado);
    if (cambio) { ventas.sort((a, b) => a.t - b.t); db.set('ventas', ventas); db.set('gastos', gastos); renderReporte(); renderFinanzas(); }
  }
  // G218 🧠 El asistente vende y anota gastos con lo MISMO de la Caja (caja_registros + caja_descontar). Cada talla/color se elige por separado: nunca adivina.
  if (window.CFX_IA && window.CFX_IA.ejecutor) {
    const cat = () => productos.flatMap((p) => { const ops = opsDe(p), st = (o) => stockDe(p, o);
      return ops.length ? ops.map((o) => ({ id: p.id + '|' + o, pid: p.id, op: o, nombre: p.nombre + ' (' + o + ')', precio: precioVoz(p, o), stock: st(o) })) : [{ id: p.id, pid: p.id, op: '', nombre: p.nombre, precio: +p.precio || 0, stock: st('') }]; });
    const cuando = (o) => (o.fecha === hoy() ? Date.now() : new Date(o.fecha + 'T' + new Date().toTimeString().slice(0, 8)).getTime());
    const G = {};
    if (vende) G.venta = async (o) => {
      if (ventas.some((v) => v.id === o.id)) return {};
      const items = o.lineas.map((l) => { const p = l.prod && productos.find((x) => x.id === l.prod.pid);
        if (l.prod && !p) throw new Error(l.nombre + ' ya no está en tus productos');
        return Object.assign({ cant: l.cant, id: p ? p.id : 'otro-' + Core.uid(), nombre: l.nombre, precio: l.precio, costo: p ? +p.costo || 0 : 0 }, p && l.prod.op ? { opcion: l.prod.op } : {}); });
      const venta = { id: o.id, t: cuando(o), medio: o.medio, items };
      bajarStock(venta); ventas.push(venta); ventas.sort((a, b) => a.t - b.t); ultimaVenta = venta.id;
      db.set('ventas', ventas); guardarProductos(); db.set('stockPend', pendStock);
      const sinRed = !navigator.onLine; await subirReg('venta', venta); await enviarStock();
      $('bComp').hidden = false; $('bBol').hidden = esCliente; renderInv(); renderProds(); renderReporte(); renderFinanzas();
      return { cola: sinRed };
    };
    if (pro && !equipo) G.gasto = async (o) => {
      if (gastos.some((g) => g.id === o.id)) return {};
      const g = { id: o.id, concepto: o.detalle || 'Gasto', monto: o.monto, fecha: o.fecha };
      const sinRed = !navigator.onLine; gastos.push(g); db.set('gastos', gastos); await subirReg('gasto', g); renderFinanzas(); return { cola: sinRed };
    };
    window.CFX_IA.ejecutor({ productos: cat, medios: { venta: [['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['transferencia', 'Transferencia']] }, guardar: G,
      no: Object.assign({ fiado: 'La Caja de esta app no lleva fiados. Si te pagaron, anótalo como venta.', abono: 'La Caja de esta app no lleva fiados ni abonos.' },
        G.gasto ? {} : { gasto: equipo ? 'Los gastos los anota el dueño de la tienda.' : 'Los gastos son de la versión Pro.' }, G.venta ? {} : { venta: 'Tu rol es bodega: las ventas las hace un vendedor.' }),
      deshacer: async (o) => {
        if (o.tipo === 'gasto') { gastos = gastos.filter((g) => g.id !== o.id); db.set('gastos', gastos); renderFinanzas(); await subirReg('gasto', { id: o.id }, true); return; }
        if (!ventas.some((v) => v.id === o.id)) return;
        const nota = await pedirAnular(o.id, true); if (nota == null) throw new Error('La venta no se anuló');
        if (nota) Core.toast('⚠️ ' + nota);
      } });
    // Viene de otra página con la frase dicha: se abre aquí, lista para confirmar.
    let fr = ''; try { fr = sessionStorage.getItem('cfx-ia-frase') || ''; sessionStorage.removeItem('cfx-ia-frase'); } catch (e) { /* sin almacenamiento */ }
    if (fr) setTimeout(() => { Promise.resolve(window.CFX_IA.abrir({ texto: fr })).catch((e) => { window.CFX_ERRORES && CFX_ERRORES.falla(e, 'caja'); Core.toast('⚠️ ' + (e.message || e)); }); }, 600);
  }
  renderProds(); renderTicket();
  traerRegistros(); sincronizarCostos(true);
  if (!equipo) { respaldoAuto(); publicarPendientes(); }
  enviarStock().then(traerStock).then(traerCodigos);
  if (!vende || (location.hash === '#productos' && (!equipo || invEquipo))) show('productos');
})();
