// Pantalla de caja: muestra los pedidos y cambia a "Pagado" cuando pey confirma el CoDi.
// En GitHub Pages no hay reenvío de /api, así que se llama directo a la función de Supabase.
const API = location.hostname.endsWith('.github.io') ? 'https://cwxojombufrosakozpbp.supabase.co/functions/v1/metates/api' : '/api';
const $ = s => document.querySelector(s);
const pesos = n => '$' + Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 });
const hora = t => new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
const nombres = { esperando_pago: 'Esperando pago', pagado: 'Pagado', vencido: 'Venció sin pago', pago_incompleto: 'Pago incompleto' };
let pin = sessionStorage.getItem('pinCaja') || '', vistos = new Map(), primera = true;

function avisoSonoro() { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.value = .15; o.start(); o.stop(a.currentTime + .25); } catch {} }

async function cargar() {
  const r = await fetch(API + '/caja', { headers: { 'x-pin-caja': pin } });
  if (r.status === 401) { sessionStorage.removeItem('pinCaja'); $('#panel').classList.add('oculto'); $('#entrar').classList.remove('oculto'); $('#errPin').textContent = 'Clave incorrecta'; $('#errPin').classList.remove('oculto'); return false; }
  const d = await r.json();
  $('#entrar').classList.add('oculto'); $('#panel').classList.remove('oculto');
  $('#avisoModo').textContent = 'Modo de pruebas: los pagos son simulados.'; $('#avisoModo').classList.toggle('oculto', d.modo !== 'simulado');
  const pagados = d.pedidos.filter(p => p.estado === 'pagado');
  $('#resumen').textContent = `${pagados.length} pagados · ${pesos(pagados.reduce((s, p) => s + p.montoCobrado, 0))} cobrados por CoDi · ${d.pedidos.filter(p => p.estado === 'esperando_pago').length} esperando pago`;
  $('#hora').textContent = 'Actualizado ' + new Date().toLocaleTimeString('es-MX');
  const cont = $('#pedidos'); cont.innerHTML = '';
  if (!d.pedidos.length) cont.innerHTML = '<p style="color:var(--gris)">Todavía no hay pedidos.</p>';
  let sonar = false;
  for (const p of d.pedidos) {
    const antes = vistos.get(p.id); const recienPagado = !primera && p.estado === 'pagado' && antes !== 'pagado';
    if (recienPagado) sonar = true; vistos.set(p.id, p.estado);
    const t = document.createElement('div'); t.className = 'tarjeta' + (recienPagado ? ' nuevo' : '');
    t.innerHTML = `<div class="fila" style="margin:0"><b class="f"></b><span class="insignia ${p.estado}">${nombres[p.estado] || p.estado}</span></div>
      <p style="margin:6px 0;font-size:.9rem" class="cli"></p><div class="items"></div><div class="total"><span>Total</span><span>${pesos(p.total)}</span></div>
      <p style="font-size:.8rem;color:var(--gris);margin:6px 0 0" class="pago"></p><p class="aviso alerta oculto" style="margin-top:8px"></p>`;
    t.querySelector('.f').textContent = `LM-${p.folio} · ${hora(p.creadoEn)}`;
    t.querySelector('.cli').textContent = `${p.nombre} · ${p.telefono} · ${p.entrega === 'domicilio' ? 'A domicilio' : 'Pasa a recoger'}${p.notas ? ' · Nota: ' + p.notas : ''}${p.domicilio ? ` · Domicilio: ${p.domicilio.calleNumero}, ${p.domicilio.colonia}${p.domicilio.referencia ? ' (' + p.domicilio.referencia + ')' : ''}` : ''}`;
    for (const r of p.renglones) { const x = document.createElement('div'); x.className = 'renglon'; x.innerHTML = '<div><b></b><small></small></div><span></span>'; x.querySelector('b').textContent = `${r.cantidad} × ${r.nombre}`; x.querySelector('small').textContent = r.descripcion.join(' · '); x.querySelector('span').textContent = pesos(r.importe); t.querySelector('.items').append(x); }
    const ult = p.pagos?.at(-1);
    t.querySelector('.pago').textContent = p.estado === 'pagado' ? `Pagado por CoDi ${pesos(p.montoCobrado)} a las ${hora(p.pagadoEn)}${ult?.transactionId ? ' · movimiento ' + ult.transactionId : ''}` : `Cobro CoDi por ${pesos(p.montoCobrado)} (${p.cobro?.tipo === 'qr' ? 'QR' : 'notificación al celular'})`;
    if (p.alerta) { const a = t.querySelector('.alerta'); a.textContent = p.alerta; a.classList.remove('oculto'); }
    cont.append(t);
  }
  if (sonar) avisoSonoro(); primera = false; return true;
}
$('#btnEntrar').onclick = async () => { pin = $('#pin').value.trim(); if (await cargar()) { sessionStorage.setItem('pinCaja', pin); setInterval(cargar, 3000); } };
$('#pin').onkeydown = e => { if (e.key === 'Enter') $('#btnEntrar').click(); };
if (pin) cargar().then(ok => ok && setInterval(cargar, 3000));
