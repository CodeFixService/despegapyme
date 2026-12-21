/* Copia reducida: se edita en centromando/nucleo/despacho.js */
(function(global){"use strict";const IC=(e,n,c)=>window.CodeFixIconos?window.CodeFixIconos.ic(n,c):e,COMUNAS_RM=["Cerrillos","Cerro Navia","Conchalí","El Bosque","Estación Central","Huechuraba","Ind\
ependencia","La Cisterna","La Florida","La Granja","La Pintana","La Reina","Las Condes","Lo Barnechea","Lo Espejo","Lo Prado","Macul","Maipú","Ñuñoa","Pedro Aguirre Cerda","Peñalolén","Providenci\
a","Pudahuel","Quilicura","Quinta Normal","Recoleta","Renca","San Joaquín","San Miguel","San Ramón","Santiago","Vitacura","Puente Alto","Pirque","San José de Maipo","Colina","Lampa","Tiltil","San B\
ernardo","Buin","Calera de Tango","Paine","Melipilla","Talagante","Peñaflor","Padre Hurtado","Isla de Maipo","El Monte","Curacaví","María Pinto","Alhué","San Pedro"],REGIONES=["Arica y Parinacota",
"Tarapacá","Antofagasta","Atacama","Coquimbo","Valparaíso","Metropolitana","O'Higgins","Maule","Ñuble","Biobío","La Araucanía","Los Ríos","Los Lagos","Aysén","Magallanes"],OTRA="__otra",esc=s=>window.
CFX_ESC(s),pesos=n=>"$"+Math.round(Number(n)||0).toLocaleString("es-CL");let C={},monto=()=>0,cotizar=null,Q={},qT=0;const $=id=>document.getElementById(id),zonas=()=>C.zonas||[],resto=()=>{const m=C.
resto&&C.resto.modo;return m==="fijo"||m==="por_pagar"||m==="courier"?m:""},qKey=t=>String(t||"").trim().toLowerCase(),otra=()=>{const s=$("dComuna");return!!s&&s.value===OTRA},destino=()=>otra()?(($(
"dOtra")||{}).value||"").trim():($("dComuna")||{}).value;function costo(){const sel=$("dComuna");if(!sel||!sel.value)return null;const gratis=C.gratis_desde>0&&monto()>=C.gratis_desde;if(otra()){if(resto()===
"por_pagar")return"por_pagar";if(gratis)return 0;if(resto()==="courier"){const q=Q[qKey(destino())];return q?q.error?null:q.por_pagar?"por_pagar":Number(q.costo)||0:null}return Number(C.resto.precio)||
0}const z=zonas().find(x=>x.comuna===sel.value);return z?gratis?0:Number(z.precio)||0:null}function pintarCosto(){const p=$("dCosto");if(!p)return;const c=costo(),a=destino()||"tu comuna",fila=$("dOtr\
aFila");fila&&fila.classList.toggle("hidden",!otra());const q=otra()&&resto()==="courier"?Q[qKey(destino())]:null;if(c==null&&otra()&&resto()==="courier"&&destino().length>=3){p.innerHTML=q?IC("⚠️ ",
"alerta","ambar")+esc(q.error):IC("⏳ ","arena")+"Cotizando el envío a "+esc(destino())+"…";return}p.innerHTML=c==null?otra()?"Escribe tu comuna para ver el costo del despacho.":"Elige tu comuna p\
ara ver el costo del despacho.":c==="por_pagar"?IC("📦 ","caja")+"Envío <b>por pagar</b>: lo pagas al recibir (courier). La tienda te manda el código de seguimiento.":c===0?IC("🚚 ","camion")+"D\
espacho <b>gratis</b> a "+esc(a)+".":IC("🚚 ","camion")+"Despacho"+(q&&q.servicio?" "+esc(q.servicio):"")+" a "+esc(a)+": <b>"+pesos(c)+"</b> (se suma al total del pedido).",C.gratis_desde>0&&c&&c!==
"por_pagar"&&(p.innerHTML+="<br>Gratis desde "+pesos(C.gratis_desde)+".")}function pedirTarifa(cambio){clearTimeout(qT);const d=destino(),k=qKey(d);!cotizar||resto()!=="courier"||!otra()||d.length<3||
Q[k]||(qT=setTimeout(()=>{Promise.resolve().then(()=>cotizar(d)).then(r=>{Q[k]=r&&(r.error||r.costo!=null)?r:{error:"No pudimos cotizar: se confirma al pedir"}}).catch(e=>{Q[k]={error:e&&e.message||"N\
o pudimos cotizar"}}).then(()=>{qKey(destino())===k&&cambio()})},600))}function montar(o){C=o&&o.cfg||{},monto=o&&o.monto||monto,cotizar=o&&o.cotizar||null;const fila=$("rowDir"),dir=$("dir"),ent=$("e\
ntrega");if(!fila||!dir)return;if(C.retiro===!1&&ent){const r=ent.querySelector('[data-e="retiro"]'),d=ent.querySelector('[data-e="despacho"]');r&&r.classList.add("hidden"),d&&setTimeout(()=>d.click(),
0)}if(!zonas().length&&!resto()||$("dComuna"))return;const aviso=fila.querySelector(".aviso, p.muted");aviso&&aviso.remove(),dir.insertAdjacentHTML("beforebegin",'<label for="dComuna">Comuna</label><s\
elect id="dComuna"><option value="">Elige tu comuna…</option>'+zonas().map(z=>"<option>"+esc(z.comuna)+"</option>").join("")+(resto()?'<option value="'+OTRA+'">Otra comuna o región…</option>':"")+
"</select>"+(resto()?'<div id="dOtraFila" class="hidden"><label for="dRegion">Región</label><select id="dRegion"><option value="">Elige tu región…</option>'+REGIONES.map(r=>"<option>"+esc(r)+"</op\
tion>").join("")+'</select><label for="dOtra">Tu comuna</label><input id="dOtra" maxlength="40" placeholder="Ej: Temuco" autocomplete="address-level2"></div>':"")+'<p class="muted" id="dCosto" style="\
font-size:13px;margin:6px 0"></p>'),dir.placeholder="Calle, número y depto";const cambio=()=>{pintarCosto(),o.alCambiar&&o.alCambiar()};$("dComuna").onchange=()=>{cambio(),pedirTarifa(cambio),otra()&&
$("dRegion")&&$("dRegion").focus()},$("dOtra")&&($("dOtra").oninput=()=>{cambio(),pedirTarifa(cambio)}),pintarCosto()}function direccion(t){if(t=String(t||"").trim(),!zonas().length&&!resto())return t;
const sel=$("dComuna");if(!sel||!sel.value)throw new Error("Elige tu comuna");if(!t)throw new Error("Escribe la dirección de despacho");if(otra()){const r=($("dRegion")||{}).value,c=destino().replace(
/,/g," ").trim();if(!r)throw new Error("Elige tu región");if(c.length<2)throw new Error("Escribe tu comuna");return t.replace(/,\s*$/,"")+" · Región "+r+", "+c}return t.replace(/,\s*$/,"")+", "+sel.
value}function editor(el,rpc,opc){opc=opc||{};let d={retiro:!0,gratis_desde:0,zonas:[],resto:{modo:"no",precio:0}};const fila=(z,i)=>'<div class="row" style="gap:6px;margin:6px 0"><input data-c="'+i+'\
" list="dComunas" placeholder="Comuna" value="'+esc(z.comuna)+'" style="flex:2"><input data-p="'+i+'" type="number" inputmode="numeric" min="0" placeholder="$" value="'+(z.precio==null?"":z.precio)+'"\
 style="flex:1"><button type="button" class="alt small" data-q="'+i+'" aria-label="Quitar" style="flex:none">'+IC("✕","cerrar","solo")+"</button></div>";function pintar(){el.innerHTML="<h2>"+IC("🚚 ",
"camion")+'Despacho y retiro</h2><p class="muted" style="margin-top:0">Tus clientes eligen su comuna y ven el costo antes de pedir. El pedido se paga completo (productos + despacho).</p><label class="\
row" style="gap:8px;align-items:center;justify-content:flex-start"><input type="checkbox" id="dRet" style="width:auto;flex:none"'+(d.retiro!==!1?" checked":"")+'> Tengo retiro en tienda</label><label \
for="dGratis">Despacho gratis desde (0 = nunca)</label><input id="dGratis" type="number" inputmode="numeric" min="0" value="'+(d.gratis_desde||0)+'"><label>Comunas a las que despachas y su precio</lab\
el><datalist id="dComunas">'+COMUNAS_RM.map(c=>'<option value="'+c+'">').join("")+'</datalist><div id="dZonas">'+(d.zonas.length?d.zonas.map(fila).join(""):'<p class="muted">Sin comunas: el despacho s\
e coordina por WhatsApp.</p>')+'</div><div class="btns"><button type="button" class="alt" id="dMas">+ Agregar comuna</button></div><label for="dResto">'+IC("📦 ","caja")+'Resto de Chile (regiones y \
otras comunas)</label><select id="dResto">'+[["no","No despacho"],["fijo","Precio fijo"],["por_pagar","Por pagar (courier: lo paga quien recibe)"]].concat(opc.courier||(d.resto||{}).modo==="courier"?[
["courier","Tarifa Chilexpress"]]:[]).map(([v,n])=>'<option value="'+v+'"'+((d.resto||{}).modo===v?" selected":"")+">"+n+"</option>").join("")+'</select><div id="dRestoP"'+(["fijo","courier"].includes(
(d.resto||{}).modo)?"":' class="hidden"')+'><label for="dRestoPrecio" id="dRestoL">'+((d.resto||{}).modo==="courier"?"Si Chilexpress no responde, cobrar (0 = por pagar)":"Precio al resto de Chile")+'<\
/label><input id="dRestoPrecio" type="number" inputmode="numeric" min="0" placeholder="$" value="'+((d.resto||{}).precio||"")+'"></div><p class="cfx-nota-btn hidden" id="dCourierNota">'+IC("💲 ","pe\
sos")+"El cliente ve la tarifa de Chilexpress al escribir su comuna (con tu peso y tamaño de siempre). Necesita "+IC("🚚","camion","en")+' Courier Chilexpress conectado (Más → Tu tienda).</p><p cla\
ss="cfx-nota-btn">Starken, Chilexpress, Blue Express o Correos: al enviar, pega el código de seguimiento en el pedido.</p><div class="btns"><button type="button" id="dGuardar">Guardar</button></div>';
const modoResto=()=>{const v=el.querySelector("#dResto").value;el.querySelector("#dRestoP").classList.toggle("hidden",v!=="fijo"&&v!=="courier"),el.querySelector("#dCourierNota").classList.toggle("hid\
den",v!=="courier"),el.querySelector("#dRestoL").textContent=v==="courier"?"Si Chilexpress no responde, cobrar (0 = por pagar)":"Precio al resto de Chile"};el.querySelector("#dResto").onchange=modoResto,
modoResto(),el.querySelector("#dMas").onclick=()=>{leer(),d.zonas.push({comuna:"",precio:""}),pintar();const l=el.querySelectorAll("[data-c]");l[l.length-1].focus()},el.querySelector("#dZonas").onclick=
e=>{const q=e.target.closest("[data-q]");q&&(leer(),d.zonas.splice(+q.dataset.q,1),pintar())},el.querySelector("#dGuardar").onclick=async e=>{leer(),e.target.disabled=!0;try{d=await rpc("guardar_despa\
cho",{p:d}),pintar(),(global.Core&&global.Core.toast?global.Core.toast:alert)("✅ Despacho guardado"),global.CFX_AYUDA&&global.CFX_AYUDA.revisar()}catch(x){window.CFX_ERRORES&&CFX_ERRORES.falla(x,"de\
spacho"),(global.Core&&global.Core.toast?global.Core.toast:alert)(x.message),e.target.disabled=!1}}}function leer(){d.retiro=el.querySelector("#dRet").checked,d.gratis_desde=Number(el.querySelector("#\
dGratis").value)||0,d.zonas=d.zonas.map((z,i)=>({comuna:(el.querySelector('[data-c="'+i+'"]')||{}).value||"",precio:Number((el.querySelector('[data-p="'+i+'"]')||{}).value)||0})),d.resto={modo:el.querySelector(
"#dResto").value,precio:Number(el.querySelector("#dRestoPrecio").value)||0}}el.innerHTML='<p class="muted">Cargando despacho…</p>',rpc("mi_despacho").then(r=>{d=Object.assign({retiro:!0,gratis_desde:0,
zonas:[],resto:{modo:"no",precio:0}},r||{}),pintar()}).catch(x=>{el.innerHTML='<p class="muted">'+esc(x.message)+"</p>"})}global.Despacho={montar,direccion,costo,editor,COMUNAS_RM,REGIONES}})(window);
