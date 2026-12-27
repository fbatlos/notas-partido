import { configurada, entrar, rpc } from './api.js';
import { plural, clasificacion, tarjetaMvp } from './comun.js?v=2';

const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('sesion');

function aviso(texto) {
  $('aviso').textContent = texto;
  $('aviso').hidden = !texto;
}

function salir() {
  token = null;
  sessionStorage.removeItem('sesion');
  $('panel').hidden = true;
  $('acceso').hidden = false;
}

function pintar(d) {
  $('acceso').hidden = true;
  $('panel').hidden = false;
  $('abierta').checked = d.abierta;
  $('ver-mvp').checked = d.mvp_visible;
  $('ver-medias').checked = d.medias_visibles;
  $('medias-nota').textContent = d.medias_visibles ? 'Las ve quien ya ha votado.' : 'Ocultas: la gente ve «?». Tú las ves aquí abajo.';
  $('ver-mvp').disabled = !d.mvp.length && !d.mvp_visible;
  $('participacion').textContent = plural(d.votantes, 'persona ha votado', 'personas han votado');
  $('mvp-nota').textContent = !d.mvp.length ? 'Podrás activarlo cuando haya votos.'
    : d.mvp_visible ? 'Lo está viendo todo el mundo.' : 'Oculto: ahora solo lo ves tú.';
  $('mvp').replaceChildren(...(d.mvp.length ? [tarjetaMvp(d.jugadores, d.mvp)] : []));
  $('lista').replaceChildren(clasificacion(d.jugadores, d.medias));
}

async function pedir(nombre, args) {
  const usado = token;
  try {
    const d = await rpc(nombre, args, usado);
    if (token !== usado) return;
    aviso('');
    pintar(d);
  } catch (e) {
    if (token !== usado) return;
    if (e.estado === 401 || e.estado === 403) {
      salir();
      aviso(e.estado === 401 ? 'La sesión ha caducado. Entra otra vez.' : e.message);
    } else aviso(e.message);
  }
}

$('acceso').onsubmit = async (ev) => {
  ev.preventDefault();
  $('entrar').disabled = true;
  try {
    token = await entrar($('correo').value.trim(), $('clave').value);
    sessionStorage.setItem('sesion', token);
    $('clave').value = '';
    await pedir('admin_estado');
  } catch (e) {
    aviso(e.message);
  }
  $('entrar').disabled = false;
};

for (const [id, campo] of [['abierta', 'p_abierta'], ['ver-mvp', 'p_mvp'], ['ver-medias', 'p_medias']]) {
  $(id).onchange = async (ev) => {
    const quiero = ev.target.checked;
    ev.target.checked = !quiero; // solo cambia cuando el servidor lo confirma
    ev.target.disabled = true;
    await pedir('admin_config', { [campo]: quiero });
    ev.target.disabled = false;
  };
}
$('salir').onclick = () => { salir(); aviso(''); };

if (!configurada) {
  $('acceso').hidden = true;
  aviso('Falta conectar Supabase en js/config.js.');
} else {
  if (token) pedir('admin_estado');
  setInterval(() => { if (token && !document.hidden) pedir('admin_estado'); }, 20000);
}
