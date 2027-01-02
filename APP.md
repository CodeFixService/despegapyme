# APP.md · 🚀 Despega Pyme

- 📴 G199 (piloto sin internet): Caja → cada venta/gasto/anulación va por CFX_COLA a `caja_registros` (caja_registro_guardar / caja_registros_desde; una fila por registro, varios celulares se juntan al abrir; 1.ª vez sube lo del teléfono sin pisar) · caja_descontar por la cola (ya no stockPend) · caja.json diario sigue · Diseños: publicar_ficha + ficha_datos_guardar por la cola. Prueba: SaaS/pruebas/g199d.js.

Leer esto antes que el código (G42j). Repo `despegapyme` (carpeta Aplicaciones) · id `orbita` · Supabase gilsamacgappycibcqhq.
Tienda online + caja + pedidos para pymes chilenas. Free / Pro / 🧩 módulos (G39: Free compra módulos, Pro -20%).

## Quién usa qué
- **Negocio**: `/` (Inicio + Más) y las apps de `apps/`.
- **Cliente** (invitado por el negocio): `/`, Pedidos, Mensajes, Tienda.
- **Público** (sin cuenta): vitrina `/t/?s=<slug>`, ficha `&p=<producto>`, carrito `#carrito`.
- **Admin**: el panel vive en CM → Apps → 🧭 Despega (`apps/admin/` solo redirige).

## Pantallas
| URL | Qué es |
|---|---|
| `/` | Entrar · Inicio · Más (`nav.cfx-barra` "Más") |
| `/#tienda` | Más → 🏪 Mi tienda (datos, ✉️ Correo de tu tienda) |
| `/#links` `#equipo` `#despacho` `#boleta` `#redes` `#modulos` `#plan` `#ajustes` | Secciones del Más |
| `/apps/caja/` (`#productos`) | Caja / venta en local + productos (app.js) |
| `/apps/pedidos/` (`?v=stats`, `?v=cupones`) | Pedidos, estadísticas, cupones |
| `/apps/fichas/` (`#clientes`) | Diseños / fichas y clientes (app.js) |
| `/apps/mensajes/` `contactos/` `catalogo/` `suscribirse/` `legal/` | Chat, contactos, tienda del cliente, ofertas, términos |
| `/t/` · `/n/` · `/r/` | Vitrina pública · Crear tienda gratis · Seguimiento de pedido |

## Archivos clave
- G213: `Cuenta.settings()` = ajustes guardados en el teléfono (CFX_COLA.fresco); `Cuenta.settings(true)` = recién pedidos. Prueba: SaaS/pruebas/g213p5.js.
- `shared/core.js` (APP_VERSION ~l.326; G212: sin DB_VERSION, index.html revisarBase compara con version.json → bd), `shared/cuenta.js` (sesión, plan, push, CFX_COMPROBANTE_DATOS al final), `shared/config.js` (⚠️ correo: solo Edit).
- Del núcleo (NO editar aquí, viene de SaaS/nucleo): auto, ayuda, barra, carga, comprobante, datos, despacho, fotos, humano, iconos, impresora, instalar, modulos, pagos, premium, qr, respaldo, seguro, tema.css, tienda, tour, ui, verificar, vitrina, voz.
- `worker.js`: vitrina con SEO y vista previa al compartir (Cloudflare).
- `supabase/instalar.sql` (~9.500 l, db_version() ~l.5363; boleta SII boleta_* solo aquí) · `supabase/functions/enviar` (correo y push).
- Pruebas en SaaS/pruebas: `node celular.js Aplicaciones`, g42_apl.js, g42f_apl.js, central.js.

## Tablas propias (además de las cfx_* del núcleo)
profiles, catalog_items, variantes, pedidos, cupones, links_pago, mp_cuentas, boleta_cuentas, boletas_caja, calificaciones, sellos, avisos_stock, publicaciones, publicacion_vistas, subscribers, user_invites, requests, conexiones, webhooks, webhook_envios, negocio_correo, notifications, notification_reads, push_subscriptions, planes, textos, app_settings, app_secrets, actividad_dia.

## Versiones
⚠️ subir con `python3 SaaS/nucleo/versiones.py --subir Aplicaciones` (core.js y version.json juntos; desfasados = bucle de Actualizar). core.js APP_VERSION + `version.json` (notas = SOLO categorías) + `db_version()` en instalar.sql (~l.5453). Ahora: ver `version.json` (al cierre de G217: 7.87 · bd 6.29 · enviar 3.10).
- G145 a 🌐 Mi dominio: la tienda lo conecta SOLA (Guardar/🔄 Revisar → función enviar acción 'dominio' → `enviar/dominio_tienda.ts` crea/borra el Custom Hostname www.<dominio> en la zona de CodeFix con el token 'cf_token' que el CM copia aquí; datos SIEMPRE de la base: `dominio_cf_datos(uid, antes)` solo servidor). Prueba: SaaS/pruebas/g145a.js.

## 🗄️ G186 (7.45 · núcleo 3.87)
- Caja → Vender: productos en el cajón del núcleo (CFX_CAJON, modo sumar; categorías plegables + buscador; "Otro" arriba de la lista). Sin CFX_CAJON vuelve la grilla vieja. 🧮 CFX_CALC.boton en #recibido y #oPrecio. Prueba: SaaS/pruebas/g186.js.

## 🐞 G159 (7.04 · núcleo 3.54)
🔁 Compras recurrentes (G162): hoja del NÚCLEO (recurrente.js / sql/recurrente.sql, tabla cfx_recurrentes). Despega pone ganchos: cfx_recurrente_armar_app (armar_pedido + tipo), _cliente_app, _crear_app (guardar_pedido el día que toca), _puede_app (pro_o_modulo), cfx_mp_neg_token_app (mp_cuentas → ⚡ cobro automático). Tabla vieja `suscripciones` = respaldo (copiada con el mismo id por suscripciones_a_nucleo). Pruebas g162.js / g96a.js.
🧩 G163: cfx_modulo_listo_app(k) (gancho del núcleo cfx_modulo_nota): 🌐 dominio sin cname+cf_token y 🛒 mercadolibre sin ml_client_id → 🔜 deshabilitados con nota (no se venden ni prueban). Prueba g163.js.

## 🐞 G156 (7.01 · bd 6.02)
- 🎨 Diseños: publicar_ficha + `ficha_datos_guardar(key, datos)` (publicaciones.datos jsonb) · al abrir, `mis_fichas()` repone en la Galería lo que el celular no tiene (recuperarFichas) · Caja vacía → baja sola `respaldos/<id>/caja.json` (1 vez por sesión).
- Avisos SOLO en la 🔔 (#cInbox oculta; #avisos abre CFX_AYUDA.ventanaAvisos) · sin número en Más · cliente: miPerfilCli primero + "Tu tienda: X" y Mi Caja en el menú (grupo Tu tienda).
- Pedido: categoría /servic/i → sin retiro/despacho (esServ) · Caja: esa categoría pasa a 🛠️ Servicio · datos de transferencia con CodeFixVitrina.transfCopiable · nav.tabs.sub ≤4 sin scroll (core.css). Prueba: SaaS/pruebas/g156.js.

## ✓ Tienda verificada (G154, 6.99 · bd 6.00)
- tienda_publica / tienda_info traen `verificado` = existe cfx_verificaciones aprobada de la tienda (CM → Control → 🪪). Núcleo vitrina.js pinta ✓ azul junto al nombre + "Identidad verificada" (t/ y apps/catalogo/). cfx_marcar_verificado sigue vacío (no hace falta columna).

## 🛒 Cobro de pedidos (G128)
- G160: tipo AUTOMÁTICO en el servidor si `tipo_manual` es false (núcleo `cfx_tipo_adivinar`); Caja = 3 botones (CFX_TIPO.montar). 🔑 Digital pagado → `pedidos.accesos` = [{nombre, clave}] (núcleo `cfx_claves`); el acceso se ve al canjear (CFX_TIPO.acceso). Pedidos → 🔑 Claves (lista + 🔄 Reponer).
- Ítem: `catalog_items.tipo` (producto/servicio/digital) · `cobro` (ahora/abono/retiro) · `abono_pct` · `acceso` (solo al pagar). Caja → producto → 🛒 Venta online (`catalogo_venta`).
- Pedido: `cobro`, `a_pagar` (lo que se paga ahora; null = total), `abonado_at`, `accesos`. Sin medio (ni 🏦 datos_pago, ni MP/Flow, ni link) = 💰 paga al retirar. Trigger `pedido_g128`.
- G146 (6.91): 🛒 la barra "Ver pedido" (#barra) ya no se muestra: catálogo y t/ llaman carroFlotante(n, total) → núcleo ui.js CFX_CARRITO (redondo sobre el menú; ✕ → 🛒 chico en la cabecera; abrir = click de #bVerCarro / #bVer).
- G139 (6.84 · bd 5.93): el botón del carrito = CFX_COBRO.boton ("⚡ Pagar $X"; nota #cobroNota) · con UN medio en línea va directo a mp_pagar · tienda_info/tienda_publica.cobra_mp · aviso a la tienda SOLO al pagar (guardar_pedido / pedido_pagado_auto / revisar_comprobante → equipo) · Pedidos: 📲 Avisar estado (CFX_COBRO.waEstado, data-wa-estado). Prueba: SaaS/pruebas/g139.js.
- 💬 Chat del pedido: núcleo `cfx_hilo_*` (ref `pedido:<id>`, solo con cuenta) · ganchos `cfx_hilo_app` / `cfx_hilo_aviso_app`.

## ✉️ Correo (G42f, 6.19 · bd 5.50 · enviar 3.5)
- CodeFix → negocios/todos: Gmail de Josué (app_secrets gmail_*), se pone en CM → Control → ✉️ Correo.
- Tienda → SUS clientes (pedido_correo, avisos con email): Gmail del negocio en Más → 🏪 Mi tienda → ✉️ Correo (tabla negocio_correo, sin políticas; rpc mi_correo / mi_correo_guardar / mi_correo_quitar). Sin él no se manda correo (nunca cae al de CodeFix).
- La función "enviar" pregunta notif_correo(id) por cada notificación con email (solo el servidor puede).

- G95 (6.51 · bd 5.71): parte FREE (regalo_nuevo_negocio con d = 0; el trigger queda) · 🎁 Probar Pro en la hoja de pago (núcleo) · cfx_pro_prueba_app marca trial_used · trial_used de antes → cfx_pruebas_usadas. Prueba: SaaS/pruebas/g95.js.

- G96 (6.52 · bd 5.72): 🧩 módulos de tienda en `shared/extras.js` (hojas del Más, `abrir` de CFX_MENU; hash #giftcards #carritos #recurrentes #proveedores): 🎁 giftcards (tablas giftcards/giftcard_usos; Caja medio 'giftcard' → giftcard_canjear; carrito: el campo cupón acepta GC… → guardar_pedido descuenta gift_monto y giftcard_devolver lo devuelve al cancelar/rechazar/expirar) · 🛒 carrito: núcleo cfx_carritos_mios + gancho cfx_carrito_contacto_app · 🔁 suscripciones (tabla suscripciones, cron 'suscripciones' 12:05 UTC → suscripciones_correr usa guardar_pedido; el cliente pausa en Pedidos) · 📦 proveedores (tabla proveedores, catalog_items.stock_min/proveedor_id, aviso stock_minimo_aviso, pedido_proveedor → WhatsApp). 🚚 courier ya existía (pedido_seguimiento). Prueba: SaaS/pruebas/g96a.js.
- G32 e (6.65): 📲 Caja → "Tarjeta (celular)" (#mTap, data-m="tap") → núcleo CFX_TAP (shared/tap.js) → aprobado = venta medio 'tarjeta' + tap: proveedor. Prueba: SaaS/pruebas/g32e.js.
- G96 b (6.53 · bd 5.73): 🏬 sucursales (módulo 'sucursales', hoja #sucursales en extras.js; tablas bodegas/stock_bodega; stock de siempre = TOTAL, principal = total − sucursales; caja_descontar acepta 'bodega'; Caja → 🏬 Vendes desde) · 📣 Promo destacada (núcleo CFX_ANUNCIOS.promos, hoja #promos; gancho cfx_promo_negocios_app). Prueba: SaaS/pruebas/g96b.js.
- G99 a (6.55 · bd 5.75 · enviar 3.7): ⚡ aviso instantáneo de Mercado Pago (núcleo): mp_pagar manda notification_url (d:<pedido>) · cfx_mp_aviso_app(d:) → mp_confirmar · cfx_mp_aviso_url_app · enviar atiende ?cfx_mp=. Prueba: SaaS/pruebas/g99.js.

- G101 (6.56 · bd 5.76): 🛒 Mercado Libre (módulo 'mercadolibre', hoja #mercadolibre en extras.js; tablas ml_cuentas/ml_estados/ml_vinculos/ml_ventas; ml_conectar → ML → /?code&state (index.html, arriba del script) → ml_volver; cron ml-sync 5 min: órdenes pagadas descuentan stock 1 vez, stock distinto → PUT a ML). Credenciales: CM → Control → 🛒. Prueba: SaaS/pruebas/g101.js.
- G102 a (6.57 · bd 5.77): 🚚 Courier Chilexpress (módulo 'courier', hoja #courier en extras.js + 🏷️ en apps/pedidos (carga extras.js); tablas courier_cuentas/chx_comunas/courier_envios; llaves y TCC de CADA tienda; courier_etiqueta → OT + imagen + pedido_seguimiento). Prueba: SaaS/pruebas/g102.js.
- G103 (6.58 · bd 5.78 · enviar 3.8): 🧾 FACTURA 33 (G38): pedidos.factura (datos del receptor) + boleta_tipo · factura_datos/pedido_factura_guardar(ref, p) (comprador con token o tienda con permiso Pedidos; hasta emitir) · factura_disponible(negocio) · boleta_dte saca TipoDTE 33 (MntBruto 1, Receptor, Emisor RznSoc/GiroEmis/Acteco) · boleta_cuentas.acteco (Ajustes → Boleta SII) · Core.facturaHtml/facturaLeer/facturaHoja/rutOk (shared/core.js) en t/, apps/catalogo y apps/pedidos (🧾 Dar factura / Datos de factura). 💳 Flow = núcleo. Prueba: SaaS/pruebas/g103b.js.
- G102 b (6.62 · bd 5.81): 💲 tarifa Chilexpress en el carrito: Ajustes → Despacho → Resto de Chile = 'courier' (núcleo despacho.js/carrito.sql; precio = respaldo, 0 = por pagar) → costo_despacho (reemplazado tras el bloque courier) llama courier_tarifa (caché chx_tarifas 12 h, tope 120/h en courier_cuentas.cot_*; servicio más barato; peso/tamaño de la tienda) · despacho_cotizar(negocio, comuna, monto) para el carrito (anon) · guardar_despacho exige Courier conectado para elegirlo y borra la caché · pedido_por_pagar usa costo_despacho. Prueba: SaaS/pruebas/g102b.js.

## 🧠 Del núcleo (aplicado aquí)
- ✅ G37 (núcleo 2.76): shared/comprobante.js e impresora.js vienen del núcleo (no editar aquí: SaaS/nucleo). Logo y firma (boleta_estado) los da window.CFX_COMPROBANTE_DATOS al final de shared/cuenta.js. La 🧾 boleta SII (boleta_*) sigue en el SQL de Despega.
- ✅ G42e (núcleo 2.78, 6.24): utilidades Bootstrap 5.3.8 con los colores de la tienda (--bs-* → --cfx-*), claro/oscuro y Colores a tu gusto. El diseño galáctico es solo del CM.
- ✅ G48 (núcleo 2.77): ✋ secciones del Más se mueven completas desde su título (también en el celular); 🎨 Mi perfil → Color y modo → Colores a tu gusto (fondo, texto, íconos y +).
- ✅ G42 (núcleo 2.75): ⬆️ 🪟 📌 ✋ activos (Más → secciones y opciones se ordenan manteniendo presionado); 🔐 aviso de enlace tapado; links de boleta/pago con CFX_URL.
- ✅ Núcleo 2.79 (6.25): 💬 avisos propios: usar SIEMPRE `await Core.confirmar(texto)` / `await Core.pedir(texto, valor)` (nunca confirm/prompt de Chrome); pistas Desliza enteras; ▶️ SVG.
- G89: la Caja del dueño trae de catalog_items lo publicado que el teléfono no tiene (caché borrada/otro teléfono) → aparece para editar o borrar. CM → Apps → 🧹: opción 'productos' (sin nombre o de cuenta que ya no es empresa). Prueba: SaaS/pruebas/g87e.js.

- G107 (6.63 · bd 5.82): 💳 WEBPAY CON EL FLOW DE LA TIENDA (núcleo cfx_flow_neg_*): Ajustes → 💳 Links de pago → #flowBody (CFX_PAGOS.flowNegocio) · link_activo (pedido) → mp = hay pago automático + medios {mp, flow} · mp_pagar(ref, volver, p_medio): sin MP o p_medio flow → cfx_flow_neg_cobro ref 'pedido:<id>' · gancho cfx_mp_neg_pagado_app → pedido_pagado_auto (preparando + stock + avisos) · mp_revisar también pregunta a Flow · r/ #bMp/#bFlow · catálogo data-medio. Prueba: SaaS/pruebas/g107.js.

- 🧩 G112 b · Packs 🌱 Básico · ⭐ Normal (clave `crecer`, destacado) · 💎 Completo, iguales en las 6; precios y módulos: SaaS/LANZAMIENTO.md (Módulos, paso 3). Solo cambian si siguen de fábrica.
- 🎬 G112 d · Estudio de contenido = 🧩 módulo 'estudio' (núcleo estudio.sql/estudio.js; ayuda.js lo carga al abrir: CFX_ESTUDIO.montar(zona, { rpc, probar, nombre })). Datos en cfx_estudio (solo el dueño por funciones). Entra en ⭐ Normal (si sigue de fábrica) y 💎 Completo. Dónde: Más → 🎬 Estudio (/#estudio, shared/extras.js estudio).
- G113 (núcleo 3.21): ☰ Más en páginas que se deslizan de lado (pestañas + ⇅ ordenar/renombrar por persona), ≥ 900 px opciones en grilla pareja, 🗂️ CFX_CAJA y CFX_DIALOGO { lista } disponibles para elegir entre muchas opciones / mostrar listas.
- 🏦 G238 (7.107, sin bd): #tPago y #bTransf viven en #cLinks (Más → Pagos), ya no en Mi tienda; guardar la transferencia usa set_mi_tienda con lo último de tienda_info (horario, abierto y sellos intactos) y "Guardar mi tienda" conserva datos_pago · link nuevo queda en uso si no hay otro y se completa con https://. Prueba: SaaS/pruebas/g238.js.
- 🗂️ G117 (6.74 · bd 5.87): Mi tienda → horario por días y datos de pago por campos (núcleo CodeFixVitrina.horario / .transferencia sobre #tHorario y #tPago; se sigue guardando el TEXTO en profiles.horario (hasta 300) y datos_pago). r/ = 📋 Copiar todo (data-cfx-copiar).
- 📊 G118 (6.75): Caja → Productos → 📊 Planilla única (núcleo CFX_RESPALDO.planilla): ⬇️ Excel con ejemplos del rubro (Core.plantilla), ⬆️ subir/🤖 Claude → vista previa → crea o actualiza por nombre (catalog_upsert/set_stock/catalog_delete).
- 🖼️ G122 (6.76 · bd 5.88): foto de producto → Storage (bucket vitrina, núcleo CFX_NUBE.subir en caja y carga masiva; set_foto_producto acepta base64 o URL de SU carpeta). Fotos viejas pasan solas al entrar el dueño (cfx_fotos_viejas/cfx_foto_pasar). worker.js deNube: vista previa al compartir trae la foto de la nube.
- G140 (núcleo 3.36): Mi perfil → 🎨 Personalizar (ex Color y modo): temas listos, barra de abajo (tipo/tamaño/nombres), ↩️ de fábrica; se guarda en public.cfx_personal (nucleo/sql/personal.sql). Prueba: SaaS/pruebas/g140.js.
- 📱 G141 (núcleo 3.37): 🔗 Mis redes (CodeFixVitrina.redes + nucleo/sql/redes.sql, gancho cfx_redes_llave_app en instalar/schema) y 🎬 Estudio por link + 📸 pantallazo + 📊 gráficos + 💡 ideas sin base (nucleo/est-links.js). Pruebas: SaaS/pruebas/g141.js, g141b.js.
- 🛡️ G144 (núcleo 3.40): sin fila "Panel de administración" ni limpieza/respaldo dentro de la app (todo en CM → Apps) · .cfx-num/.cfx-redondo (círculo perfecto) · 🎤/⬜ = íconos de línea · 💬 WhatsApp del registro → Mis redes (cfx_redes_con_wa; gancho cfx_whatsapp_app donde aplica; uno solo, el botón antiguo se oculta con redes.unWa) · .assetsignore: notas, SQL y pruebas NO se publican.
- 🙂 G148 (6.93, núcleo 3.43): perfiles sin ícono → foto o la letra del nombre (el ícono guardado se conserva, no se muestra).

## 📱 G164 b (7.41 · bd 6.07, núcleo 3.83)
- ✏️ Nombre propio de cada equipo (⚙️ Mi cuenta → Avanzado → 📱 Mis equipos → ✏️). 📱 Equipos extra a la venta: tarjeta **Más equipos conectados** arriba de 🧩 Módulos y en Mis equipos (+1/+3/+5, precio por equipo desde el CM, $500 por defecto). Todo en el núcleo (equipos.js, equipos.sql); la app no tiene código propio.

## 📱 G164 (7.12 · bd 6.06, núcleo 3.62)
- Máx. equipos por cuenta (tope del CM → Control → 📱 Equipos, por defecto 3): núcleo equipos.js en el <head> + sql/equipos.sql (bloque núcleo de instalar.sql). Sin código propio de la app. Mi perfil → Avanzado → 📱 Mis equipos. Prueba SaaS/pruebas/g164.js.
- G189 (7.48 · núcleo 3.92): 🔎 buscador universal (CFX_BUSCAR) en Inicio (#busUni, index.html pintar): productos (catalog_of → apps/caja/#productos), clientes del dueño (my_clients → apps/fichas/#clientes), pantallas y opciones del Más. Prueba: SaaS/pruebas/g189.js despega.

## 🛒 G194 (7.53, núcleo 3.99)
- Despega es la BASE de la venta universal del núcleo (CFX_VENTA en ui.js, la usan BiciTaller, Barbería y Billetera). Su Caja → Vender no cambió de estructura; ahora tocar el precio "c/u" o la cantidad de una línea abre la 🧮 (apps/caja/app.js $('ticket').onclick, data-pu / data-cn). Prueba g194.js.

## 🧩 G195 (núcleo 4.00) módulos = derechos de uso
Fichas en cfx_modulos_registro (bloque G195 al final de instalar.sql: cfx_modulos_fichas(lista, premium) + cfx_modulos_app lee el registro). Módulo nuevo → agregarlo a esa lista (llega APAGADO al precio general). Acceso SOLO con cfx_modulo_de. Precios/ofertas/cupones/regalos: CM → Control → 🧩 Módulos. ⭐ Premium de fábrica: estadisticas, cupones, equipo (21 fichas).

## 🧠 G209 (7.72 · bd 6.23, núcleo 4.10)
- 🧠 Asistente IA (núcleo ia.js, módulo 'ia' APAGADO): busca en tus datos, responde preguntas (¿cuánto vendí?, ¿quién me debe?), ☀️ Tu día con consejos del Análisis nocturno y conversa con contexto. Pruebas: SaaS/pruebas/g209a…e.js.

## 🧠 G208 (7.70 · bd 6.22, núcleo 4.09)
- Módulo 🧠 Asistente IA (núcleo shared/ia.js; ficha 'ia' APAGADA). Con el módulo prendido sale solo en el Más (Inteligencia) y en el buscador. Prueba: SaaS/pruebas/g208.js.

## 🗂️ G207 (7.69 · bd 6.21, núcleo 4.08)
- Más del dueño agrupado por categoría (index.html: CFX_MENU.montar { categorias: dueno, nombres: { negocio: 'Tu tienda' } }). Cliente sin cambio. Tienda de módulos por categoría (núcleo). Prueba: SaaS/pruebas/g207.js.

## ⛓️ G209 dominio + módulos universales (7.73 · bd 6.24, núcleo 4.11)
- Módulos núcleo (APAGADOS): 📦 encargos (caja_registros) · 🛡️ garantías · 📋 ficha en el producto · 📏 tallas · 📅 arriendos (caja_registros; devolución de depósito = gasto) · 💬 ofertas (Más → Vender más → 💬 Ofertas de clientes; tienda t/ #cOfertasCli con sus productos, link #oferta=). Local = la tienda; ganchos cfx_encargos_yo/llave/nombre_app (los usa _cfx_loc_*). Detalle: SaaS/CADENA.md. Prueba: SaaS/pruebas/g209p1…p6.

## ⛓️ G211 🛠️ arreglos de la revisión de las 6 apps (7.76 · bd 6.26, núcleo 4.14)
- Vitrina t/ y catalogo usan CFX_VARIANTES (volvió el catálogo) · gancho cfx_negocio_rubro_app (1.ª palabra del rubro) · cfx_aviso_cliente_app (push a la cuenta cliente de la tienda por teléfono; t/ respeta #encargo/#garantia/#oferta/#arriendo). Pruebas g211p1…p6. Detalle: docs/CADENA-G211.md (en el CM).

## ⛓️ G210 🚀 lanzamiento de módulos uno a uno (7.74 · bd 6.25, núcleo 4.12)
- gancho cfx_modulos_plan_app() (FREE chat, calificaciones, contador · PREMIOS estadísticas, cupones, equipo · resto en espera en orden) + cfx_modulo_usado_app (campañas, proveedores, ML, courier, sucursales, webhooks, medición…) · pro_o_modulo y sellos miran cfx_modulo_ve · pop-up 🚀 al lanzar (núcleo lanzamientos.sql + ayuda.js). Lo lanza Josué en CM → 🧩 Módulos → 🚀 Lanzamientos. Detalle: SaaS/docs/CADENA-G210.md.

## ⛓️ G212 lo que quedó de la revisión (7.81 · bd 6.27, núcleo 4.16)
- 🐞 aviso "Falta actualizar la base" al admin: comparaba con '5.2' fijo → ahora con version.json → bd (solo avisa si la base es más vieja) · DB_VERSION fuera de core.js.
- IA avanzada (7.78 reintenta descargas · 7.79 descarga por trozos): ese código vive en el NÚCLEO `nucleo/ia.js` (si se edita `shared/ia.js` aquí, el próximo sincronizar lo borra).
- Recurrentes = CFX_RECURRENTE del núcleo (➕ Nueva → select[name=producto]; Entrega en [data-env], oculta para servicios) · 🛒 Mercado Libre sale 🔜 (G163) sin la app del admin: no se deja probar · 🌐 dominio gratis para todos desde G206 (su ficha APAGADA).
- 🎨 Íconos (7.83 · núcleo 4.18 · bd y función sin cambio): emoji de la interfaz sin dibujo → se agrega en centromando/nucleo/iconos.js (catálogo P + asignar) y se sincroniza; nunca a mano en la app. Avatares y selectores de emojis quedan a color (contenido).
- 🛟 G214 (7.82 · bd 6.28 · núcleo 4.17 · enviar 3.10): capturador universal de errores = shared/errores.js (núcleo, PRIMERO en el <head>). Llega APAGADO. Se prende por app en CM → Control → 🩺 Salud. Error que un catch esconde → CFX_ERRORES.falla(e, 'dónde'). Función nueva que solo lee → node SaaS/pruebas/lecturas.js. Detalle: SaaS/docs/CADENA-G214.md.

## 🔒 G215 (7.84 · núcleo 4.19) Apagados
- Más del dueño: la opción de un módulo sin encender lleva `...mod('clave')` (apagado + 🔒) → pestaña **Apagados** (núcleo CFX_CATEGORIAS.agrupar); al encenderse vuelve sola a su categoría. Opción nueva de un módulo → usar `mod()`.
- 📲 Vender en redes: sin el módulo 'redes' el kit de WhatsApp y el catálogo quedan con candado (antes los veía cualquiera). Prueba: SaaS/pruebas/g215.js.
- 🪶 G213 (7.85 · bd 6.28 · núcleo 4.20 · bd y función sin cambio): los archivos del núcleo en `shared/` van REDUCIDOS: se editan solo en centromando/nucleo/ y se sincronizan. Todos los `<script src>` con defer + fetchpriority="high" (los pone sincronizar.py); lo que necesita todo cargado → CFX_LISTO(f). Detalle: SaaS/docs/CADENA-G213.md.
- G218 🧠 (7.88 · bd 6.30 · núcleo 4.23) apps/caja/app.js: CFX_IA.ejecutor (cada talla o color es un producto aparte; deshacer devuelve el stock real con stock_sumar) · shared/cuenta.js: desde otra página lleva la frase a la Caja · cfx_ia_datos_app = Caja del equipo + pedidos pagados. Prueba: SaaS/pruebas/g218c.js.
- G220 🧠 (7.90 · bd 6.32 · núcleo 4.25) apps/caja/app.js `anularVenta` + caja_devolver(p_venta) y tabla caja_bajas: anular (a mano o con el asistente) devuelve lo que de verdad bajó, una vez; si falla, la venta no se borra. Prueba: SaaS/pruebas/g220a.js y g220c.js.
- G217 🧹 (7.87 · bd 6.29 · núcleo 4.22 · función sin cambio) CFX_ERRORES.falla en los catch que muestran un mensaje. Prueba: SaaS/pruebas/g217p3.js.
- G216 🙈 (7.86 · bd 6.29 · núcleo 4.21 · función sin cambio) Módulos ocultos de fábrica: 📋 ficha y 📅 arriendos (no calzan aquí; no se borran). supabase/instalar.sql → cfx_modulos_ocultos_fabrica. Quien los tiene o usó los sigue viendo; se muestran en CM → 🧩 Módulos → 👁️. Prueba: SaaS/pruebas/g216p2.js.
- G225 2/6 🧹 (sale con G225): al eliminar la cuenta o el negocio, el núcleo limpia sus cfx_* (`cfx_cuenta_borrar`). Se conservan pagos y boletas. Prueba: SaaS/pruebas/g225p2.js.
- G225 3/6 (sale con G225): el equipo tiene ☰ Más en la barra (sin Mi tienda, PRO ni módulos apagados) · cliente sin Asistente · "Mi Caja" abre siempre · rubro propio se conserva · arreglos a 320 px. Prueba: SaaS/pruebas/g225p3.js.
- G225 🎯 Ajuste fino (7.94 · bd 6.35 · núcleo 4.30 · función sin cambio): Caja avisa sus errores · borrar cupón con ventana de la app · si quien compró borra su cuenta, el pedido se queda en la tienda · pedir sin cuenta no se duplica si se corta la respuesta (`cfx_op_invitado`) · tareas con tope de 20 s · push con la clave anon.
- G226 2/6: los pedidos de una tienda se guardan de a uno (`guardar_pedido` toma turno por tienda y bloquea la gift card) y `actualizar_pedido`, `revisar_comprobante`, `cancelar_pedido` y `subir_comprobante` bloquean el pedido antes de mirarlo: no se vende dos veces la última unidad ni se mueve el stock dos veces · meses en hora de Chile · instalar.sql ya no falla si hay cuentas `equipo`. Prueba: SaaS/pruebas/g226p2.js.
- G226 3/6: `/r/` y `/t/` sin señal reintentan solos y el carrito se conserva · `Cuenta.refresh` abre con la cuenta guardada si no hay internet (`sesion()` en shared/cuenta.js) · Caja: stock solo se envía si cambió, y avisa si la tienda no se actualizó o no borró · respuestas atrasadas de otro chat o bandeja se ignoran. Prueba: SaaS/pruebas/g226p3.js.
- G226 🔎 Revisión completa (7.95 · bd 6.36 · núcleo 4.31 · función sin cambio): lo de cada parte está en las líneas "G226 N/6" de este archivo; detalle en centromando/docs/CADENA-G226.md.
- G227 🚀 Velocidad (7.96 · bd 6.36 · núcleo 4.32 · función sin cambio): Lo de Ajustes se pide al abrir Ajustes o una de sus hojas. `nucleo/adelanto.js` (`window.CFX_PIDE` en el `<head>`: lo que el Inicio pide siempre; si cambia un pedido, cambiarlo ahí) · `nucleo/tarde.js` (pagos, vitrina, respaldo y modulos llegan después: `CFX_TARDE.traer('…')`) · sw.js sin íconos de 512 ni letras que no se usan. Detalle en centromando/docs/CADENA-G227.md.
- G228 🎨 Todo cuadradito (7.97 · bd 6.36 · núcleo 4.33 · base y función sin cambio): solo aspecto, al final de `shared/core.css` ("G228 📐") y de `nucleo/tema.css`. Letra de color → `--cfx-marca-tx`, `--cfx-mal-tx`, `--cfx-ok-tx` (nunca de fondo) · fila de botones y campos = misma altura · botón que se toca ≥ 40 px · montos nunca partidos. Antes de publicar algo visual: `pruebas/alineado.js`. Detalle en centromando/docs/CADENA-G228.md.
- G229 🗂️ Módulos simples (7.98 · bd 6.37 · núcleo 4.34): Ajustes = Ventas · Clientes · Mi negocio · Ajustes; una opción con `apagado: true` no se pinta (ni su tarjeta) · 🛒 Adquirir módulos es su propia hoja (`#modulos`), ya no va dentro de Mi plan · link a un módulo que no tiene → abre su ficha · Pro se compra como combo (`combos` en CFX_PLAN.pintar). Prueba g229.js (CM).
- G230 🚀 Lanzamientos fáciles (7.100 · bd 6.38 · núcleo 4.36 · función sin cambio): lo que el negocio obtuvo dice 🆕 7 días en ☰ Más y en 🛒 Adquirir módulos; pop-up de lanzamiento 7 días, hasta 2 al día; precio de lanzamiento conservado mientras pague a tiempo. `mod()` (index.html) pasa `mods`: "Vender en redes" reúne redes, webhooks y medicion. Detalle: centromando/docs/CADENA-G230.md.

- 🚪 G231 Portada universal: la primera página para quien no ha entrado viene del núcleo (`nucleo/portada.py` textos por negocio · `portada.css` · `portada-entrada.js`), entre las marcas `CFX portada` del index.html: no editar ahí. `#entrar` (Billetera `#ingresar`) = ingreso directo. Prueba: SaaS/pruebas/portada.js.
- 💰 G233 Planes sin módulos (7.103 · bd 6.39 · núcleo 4.39): ningún módulo viene con el plan; los gratis son la lista `free` de `cfx_modulos_plan_app`, el resto parte apagado y se compra. Rige al aplicar 🧹 en el CM. Ganchos: `cfx_premium_hasta_app` (hasta cuándo conserva lo suyo) · `cfx_crece_app` (consejo 📈 según uso).
- 🛸 G234 Socio solo crea (7.104 · bd 6.40 · núcleo 4.40 · función sin cambio): El socio (CM → Control → 🤝 Socios) ya no administra (`cfx_es_socio()` responde siempre que no). Crea negocios desde el CM (máx. 30 al día; `profiles.created_by` guarda quién) y ve los suyos con `cfx_socio_mios`.
- 🔔 G235 Avisos, temporadas y campañas (7.106 · bd 6.42 · núcleo 4.42 · función sin cambio; detalle en centromando docs/CADENA-G235.md): turno único de avisos y precio de temporada vienen del núcleo. Ganchos propios: `cfx_avisar_promo` (promo al teléfono) · `cfx_temporadas_app` (fechas que le sirven) · `cfx_promo_clientes_app` y `cfx_promo_ventas_app` (🎉 Campañas de temporada, módulo `fechas`, llega en espera): compra = pedido pagado o entregado.
- 🧾💰 G243 Nota de crédito y Tu plata real (7.110 · bd 6.43 · núcleo y función sin cambio; detalle en centromando docs/CADENA-G243.md):
  - 🧾 Tabla `notas_credito` (una por documento). Caja: todo lo que anula pasa por `pedirAnular` (apps/caja/app.js); pedidos: disparador `pedido_nota_credito`. `nota_credito_emitir` anota el intento antes de enviar: no quitar ese paso, evita emitir dos veces. Lista: `cargarNotas()` en index.html (#boleta; el equipo la ve como "Notas de crédito"). Solo anulación completa.
  - 💰 `plata_real(desde, hasta)` (solo el dueño) + `shared/plata.js`: tarjeta `#hoyPlata` y Caja → Finanzas. La fórmula está en los dos: cambiar una = cambiar la otra. Costos en `caja_costos` (privada), nunca en `catalog_items`; la Caja los sube sola (`sincronizarCostos`). Ajustes de IVA en `plata_ajustes`.
