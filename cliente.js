// Página del cliente: carta → datos → cobro CoDi → confirmación automática.
// En GitHub Pages no hay reenvío de /api, así que se llama directo a la función de Supabase.
const API = location.hostname.endsWith('.github.io') ? 'https://cwxojombufrosakozpbp.supabase.co/functions/v1/metates/api' : '/api';
const $ = s => document.querySelector(s);
const pesos = n => '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
let carta, catActual, carrito = JSON.parse(sessionStorage.getItem('carrito') || '[]');
let entrega = 'recoger', metodo = 'qr', pedidoActual = null, sondeo = null;
const esCelular = matchMedia('(pointer:coarse)').matches;

function guardar() { sessionStorage.setItem('carrito', JSON.stringify(carrito)); pintarBarra(); }
function paso(n) {
  for (const i of [1, 2, 3, 4]) $('#paso' + i).classList.toggle('oculto', i !== n);
  document.querySelectorAll('.pasos span').forEach(s => s.classList.toggle('activo', Number(s.dataset.p) === n));
  $('#barra').classList.toggle('oculto', n !== 1 || carrito.length === 0);
  scrollTo({ top: 0, behavior: 'smooth' });
}
function precioUnitario(p, el) {
  let base = p.precio;
  for (const c of p.combinaciones || []) if (Object.entries(c.cuando).every(([k, v]) => el[k] === v)) { base = c.precio; break; }
  for (const op of p.opciones || []) for (const v of op.valores) if ([].concat(el[op.clave] ?? []).includes(v.v) && v.extra) base += v.extra;
  return base;
}
function totalCarrito() { return carrito.reduce((s, r) => s + precioUnitario(carta.productos.find(p => p.id === r.id), r.elecciones) * r.cantidad, 0); }
function pintarBarra() {
  const n = carrito.reduce((s, r) => s + r.cantidad, 0);
  $('#barraTxt').textContent = `${n} ${n === 1 ? 'artículo' : 'artículos'} · ${pesos(totalCarrito())}`;
  $('#barra').classList.toggle('oculto', n === 0 || $('#paso1').classList.contains('oculto'));
}

function tarjetaProducto(p) {
  const el = {}; for (const op of p.opciones) el[op.clave] = Array.isArray(op.pred) ? [...op.pred] : op.pred;
  let cantidad = 1;
  const t = document.createElement('div'); t.className = 'tarjeta';
  const desde = p.combinaciones.length ? 'desde ' : '';
  t.innerHTML = `<div class="prod"><div><h3></h3><p></p></div><div class="precio">${desde}${pesos(Math.min(p.precio, ...p.combinaciones.map(c => c.precio)))}</div></div>`;
  t.querySelector('h3').textContent = p.nombre; t.querySelector('p').textContent = p.desc;
  const abrir = document.createElement('button'); abrir.textContent = 'Agregar'; abrir.style.marginTop = '10px';
  const panel = document.createElement('div'); panel.className = 'opciones oculto';
  for (const op of p.opciones) {
    const h = document.createElement('h4'); h.textContent = op.nombre + (op.tipo === 'varias' ? ' (puede elegir varias)' : '');
    const chips = document.createElement('div'); chips.className = 'chips';
    for (const v of op.valores) {
      const b = document.createElement('button'); b.textContent = v.nombre + (v.extra ? ` +${pesos(v.extra)}` : '');
      const marcar = () => b.classList.toggle('sel', op.tipo === 'una' ? el[op.clave] === v.v : el[op.clave].includes(v.v));
      b.onclick = () => {
        if (op.tipo === 'una') el[op.clave] = v.v; else el[op.clave] = el[op.clave].includes(v.v) ? el[op.clave].filter(x => x !== v.v) : [...el[op.clave], v.v];
        chips.querySelectorAll('button').forEach(x => x._m()); act();
      };
      b._m = marcar; marcar(); chips.append(b);
    }
    panel.append(h, chips);
  }
  const fila = document.createElement('div'); fila.className = 'fila';
  fila.innerHTML = `<div class="cant"><button aria-label="Menos">−</button><b>1</b><button aria-label="Más">+</button></div><button class="prim"></button>`;
  const [menos, mas] = fila.querySelectorAll('.cant button'); const num = fila.querySelector('b'); const agregar = fila.querySelector('.prim');
  const act = () => { num.textContent = cantidad; agregar.textContent = `Agregar · ${pesos(precioUnitario(p, el) * cantidad)}`; };
  menos.onclick = () => { cantidad = Math.max(1, cantidad - 1); act(); }; mas.onclick = () => { cantidad = Math.min(50, cantidad + 1); act(); };
  agregar.onclick = () => {
    carrito.push({ id: p.id, cantidad, elecciones: structuredClone(el) }); guardar();
    panel.classList.add('oculto'); abrir.classList.remove('oculto'); cantidad = 1; act();
    agregar.blur(); $('#barra').classList.remove('oculto');
  };
  act(); panel.append(fila);
  abrir.onclick = () => { panel.classList.remove('oculto'); abrir.classList.add('oculto'); };
  t.append(abrir, panel); return t;
}
function pintarCarta() {
  $('#cats').innerHTML = '';
  for (const c of carta.categorias) {
    const b = document.createElement('button'); b.textContent = c; b.classList.toggle('sel', c === catActual);
    b.onclick = () => { catActual = c; pintarCarta(); }; $('#cats').append(b);
  }
  $('#lista').innerHTML = '';
  carta.productos.filter(p => p.cat === catActual).forEach(p => $('#lista').append(tarjetaProducto(p)));
}
function describir(r) {
  const p = carta.productos.find(x => x.id === r.id); const partes = [];
  for (const op of p.opciones) {
    const vals = [].concat(r.elecciones[op.clave] ?? []); if (!vals.length) continue;
    partes.push(op.valores.filter(v => vals.includes(v.v)).map(v => v.nombre).join(', '));
  }
  return { p, texto: partes.join(' · ') };
}
function pintarResumen() {
  const cont = $('#resumen'); cont.innerHTML = '';
  carrito.forEach((r, i) => {
    const { p, texto } = describir(r);
    const d = document.createElement('div'); d.className = 'renglon';
    d.innerHTML = `<div><b></b><small></small></div><div style="text-align:right"><span class="precio"></span><br><button style="padding:2px 8px;font-size:.78rem">Quitar</button></div>`;
    d.querySelector('b').textContent = `${r.cantidad} × ${p.nombre}`; d.querySelector('small').textContent = texto;
    d.querySelector('.precio').textContent = pesos(precioUnitario(p, r.elecciones) * r.cantidad);
    d.querySelector('button').onclick = () => { carrito.splice(i, 1); guardar(); carrito.length ? pintarResumen() : (paso(1)); };
    cont.append(d);
  });
  const t = document.createElement('div'); t.className = 'total'; t.innerHTML = `<span>Total</span><span>${pesos(totalCarrito())}</span>`; cont.append(t);
  if (carta.montoDemo) { const a = document.createElement('p'); a.className = 'aviso'; a.textContent = `Demo del hackatón: el cobro real por CoDi será de ${pesos(carta.montoDemo)}, no del total.`; cont.append(a); }
}
function grupo(sel, fn) { document.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => { document.querySelectorAll(sel + ' button').forEach(x => x.classList.toggle('sel', x === b)); fn(b.dataset.v); }); }
function ayudaMetodo() {
  $('#ayudaMetodo').textContent = metodo === 'qr'
    ? (esCelular ? 'Si está pidiendo desde este mismo celular, le conviene más recibir el cobro en su app bancaria, porque no puede escanear su propia pantalla.' : 'Le mostraremos un código QR para escanearlo con la app de su banco.')
    : 'Le llegará una notificación de CoDi a la app bancaria ligada a su número celular. Solo tiene que aceptarla.';
}

// Confirmación visual de la dirección: mapa incrustado sin llave de API. Solo se crea al tocar el botón.
// No bloquea el pago: es una ayuda para que el cliente detecte errores de captura.
const MSG_DOMICILIO = 'Para la entrega a domicilio, escriba la calle y número y la colonia.';
const sinAcentos = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function consultaMapa(calle, colonia) {
  const escrito = sinAcentos(calle + ' ' + colonia), partes = [calle, colonia];
  if (!/\btepic\b/.test(escrito)) partes.push('Tepic');
  if (!/\bnayarit\b/.test(escrito)) partes.push('Nayarit');
  return partes.join(', ');
}
function limpiarMapa() { const z = $('#mapaZona'); z.replaceChildren(); z.classList.add('oculto'); }
function confirmarMapa() {
  const err = $('#error2'); err.classList.add('oculto');
  const calle = $('#domCalle').value.trim().replace(/\s+/g, ' '), colonia = $('#domColonia').value.trim().replace(/\s+/g, ' ');
  if (!calle || !colonia) { limpiarMapa(); err.textContent = MSG_DOMICILIO; err.classList.remove('oculto'); err.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  const q = encodeURIComponent(consultaMapa(calle, colonia));
  const marco = document.createElement('iframe');
  marco.title = 'Mapa de la ubicación de entrega'; marco.referrerPolicy = 'no-referrer'; marco.width = '100%'; marco.height = '260';
  marco.src = 'https://maps.google.com/maps?q=' + q + '&output=embed';
  const enlace = document.createElement('a');
  enlace.href = 'https://www.google.com/maps/search/?api=1&query=' + q; enlace.target = '_blank'; enlace.rel = 'noopener'; enlace.textContent = 'Abrir en Google Maps';
  const pie = document.createElement('p'); pie.className = 'mapa-pie'; pie.append('¿Es aquí tu ubicación? ', enlace);
  const zona = $('#mapaZona'); zona.replaceChildren(marco, pie); zona.classList.remove('oculto');
}

async function pagar() {
  const err = $('#error2'); err.classList.add('oculto');
  let domicilio = null;
  if (entrega === 'domicilio') {
    domicilio = { calleNumero: $('#domCalle').value.trim(), colonia: $('#domColonia').value.trim(), referencia: $('#domReferencia').value.trim() };
    if (!domicilio.calleNumero || !domicilio.colonia) { err.textContent = MSG_DOMICILIO; err.classList.remove('oculto'); return; }
  }
  const cuerpo = { nombre: $('#nombre').value, telefono: $('#telefono').value, entrega, domicilio, notas: $('#notas').value, metodo, carrito };
  $('#pagar').disabled = true; $('#pagar').textContent = 'Generando cobro…';
  try {
    const r = await fetch(API + '/pedidos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error || 'No se pudo generar el cobro');
    pedidoActual = d; sessionStorage.setItem('pedido', d.id); mostrarCobro(d); vigilar();
  } catch (e) { err.textContent = e.message; err.classList.remove('oculto'); }
  finally { $('#pagar').disabled = false; $('#pagar').textContent = 'Pagar con CoDi'; }
}
function mostrarCobro(d) {
  paso(3);
  $('#monto3').textContent = pesos(d.montoCobrado); $('#folio3').textContent = 'LM-' + d.folio; $('#folio3b').textContent = d.folio;
  $('#vence3').textContent = new Date(d.venceEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const esQr = d.cobro?.tipo === 'qr';
  $('#zonaQr').classList.toggle('oculto', !esQr); $('#zonaPush').classList.toggle('oculto', esQr);
  if (esQr) {
    const q = $('#qr'); q.innerHTML = '';
    if (d.cobro.qrImage) { const img = new Image(); img.alt = 'Código QR CoDi'; img.src = 'data:image/png;base64,' + d.cobro.qrImage; q.append(img); }
    else { const t = document.createElement('div'); t.className = 'qrtexto'; t.textContent = d.simulado ? 'QR simulado (modo de pruebas, no se cobra nada)' : d.cobro.qrString; q.append(t); }
  } else { $('#tel3').textContent = $('#telefono').value; }
  $('#zonaSim').classList.toggle('oculto', !d.simulado);
}
function vigilar() {
  clearInterval(sondeo);
  sondeo = setInterval(async () => {
    if (!pedidoActual) return;
    const r = await fetch(API + '/pedido?id=' + encodeURIComponent(pedidoActual.id)); if (!r.ok) return;
    const d = await r.json(); pedidoActual = d;
    if (d.estado === 'pagado') { clearInterval(sondeo); confirmado(d); }
    else if (d.estado === 'vencido') { clearInterval(sondeo); $('#estado3').className = 'estado mal'; $('#estado3').innerHTML = '<span>El cobro venció sin pago. Puede volver a intentarlo.</span>'; }
    else if (d.estado === 'pago_incompleto') { $('#estado3').className = 'estado mal'; $('#estado3').innerHTML = '<span>Llegó un pago menor al total. Avísele a la taquería.</span>'; }
  }, 2000);
}
function confirmado(d) {
  paso(4); carrito = []; guardar(); sessionStorage.removeItem('pedido');
  $('#folio4').textContent = 'LM-' + d.folio;
  const c = $('#detalle4'); c.innerHTML = '';
  for (const r of d.renglones) { const x = document.createElement('div'); x.className = 'renglon'; x.innerHTML = '<div><b></b><small></small></div><span></span>'; x.querySelector('b').textContent = `${r.cantidad} × ${r.nombre}`; x.querySelector('small').textContent = r.descripcion.join(' · '); x.querySelector('span').textContent = pesos(r.importe); c.append(x); }
  const t = document.createElement('div'); t.className = 'total'; t.innerHTML = `<span>Pagado</span><span>${pesos(d.montoCobrado)}</span>`; c.append(t);
}

async function iniciar() {
  carta = await (await fetch(API + '/carta')).json(); catActual = carta.categorias[0];
  if (carta.modo === 'simulado') { $('#avisoModo').textContent = 'Modo de pruebas: no se hace ningún cobro real.'; $('#avisoModo').classList.remove('oculto'); }
  pintarCarta(); pintarBarra();
  if (esCelular) { metodo = 'notificacion'; document.querySelectorAll('#metodo button').forEach(b => b.classList.toggle('sel', b.dataset.v === metodo)); }
  ayudaMetodo();
  grupo('#entrega', v => { entrega = v; $('#domicilio').classList.toggle('oculto', v !== 'domicilio'); if (v !== 'domicilio') limpiarMapa(); });
  $('#confirmarMapa').onclick = confirmarMapa; ['#domCalle', '#domColonia'].forEach(s => $(s).addEventListener('input', limpiarMapa)); grupo('#metodo', v => { metodo = v; ayudaMetodo(); });
  $('#verPedido').onclick = () => { pintarResumen(); paso(2); };
  $('#volver1').onclick = () => paso(1);
  $('#pagar').onclick = pagar;
  $('#otro').onclick = () => { pedidoActual = null; paso(1); };
  $('#simular').onclick = async () => { await fetch(API + '/simular-pago', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: pedidoActual.id }) }); };
  const pendiente = sessionStorage.getItem('pedido');
  if (pendiente) { const r = await fetch(API + '/pedido?id=' + pendiente); if (r.ok) { pedidoActual = await r.json(); if (pedidoActual.estado === 'pagado') confirmado(pedidoActual); else if (pedidoActual.estado === 'esperando_pago') { mostrarCobro(pedidoActual); vigilar(); } } }
}
iniciar();
