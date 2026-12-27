import { configurada, rpc } from './api.js';
import { EQUIPOS, el, decimales, plural, etiqueta, tono, clasificacion, tarjetaMvp } from './comun.js?v=2';

const $ = (id) => document.getElementById(id);
const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navegador sin almacenamiento */ } };

let votante = leer('votante');
if (!votante) { votante = crypto.randomUUID(); guardar('votante', votante); }

let notas = {};
try { notas = JSON.parse(leer('borrador')) ?? {}; } catch { /* borrador dañado */ }
let datos = null;
let editando = false;
let enviando = false;
let actual = null;

const votando = () => datos.abierta && (!datos.ha_votado || editando);

function aviso(texto) {
  $('aviso').textContent = texto;
  $('aviso').hidden = !texto;
}

function posicion(j) {
  // Vertical: equipo A arriba y atacando hacia abajo. Horizontal: A a la izquierda.
  const x = 50 + (Number(j.x) - 50) * 0.94, y = Number(j.y) / 2; // margen para que la nota no se corte
  return j.equipo === 'A' ? [100 - x, y, y, x] : [x, 100 - y, 100 - y, 100 - x];
}

function pintarCampo() {
  const v = votando();
  const foco = document.activeElement?.dataset?.id;
  $('jugadores').replaceChildren(...datos.jugadores.map((j) => {
    const nota = v ? notas[j.id] : datos.medias?.[j.id]?.media;
    const b = el(v ? 'button' : 'div', 'jugador',
      el('span', `dorsal eq${j.equipo}`, String(j.dorsal)),
      nota ? etiqueta(nota, v ? String(nota) : decimales(nota)) : el('span', 'nota vacia', v ? '+' : datos.medias ? '–' : '?'),
      j.capitan ? el('span', 'capitan', 'C') : null,
      el('span', 'nombre', j.nombre));
    const [vx, vy, hx, hy] = posicion(j);
    b.style.cssText = `--vx:${vx}%;--vy:${vy}%;--hx:${hx}%;--hy:${hy}%`;
    if (v) {
      b.type = 'button';
      b.dataset.id = j.id;
      b.setAttribute('aria-label', `${j.nombre}, ${EQUIPOS[j.equipo]}, ${nota ? `nota ${nota}` : 'sin nota'}`);
      b.onclick = () => abrir(j);
    }
    return b;
  }));
  if (foco) document.querySelector(`[data-id="${foco}"]`)?.focus();
}

function pintar() {
  const v = votando();
  $('carga').hidden = true;
  $('contenido').hidden = false;
  $('estado').textContent = datos.abierta ? 'Votación abierta' : 'Votación cerrada';
  $('estado').classList.toggle('cerrada', !datos.abierta);
  $('participacion').textContent = plural(datos.votantes, 'persona ha votado', 'personas han votado');
  $('ayuda').textContent = v
    ? 'Toca a un jugador y ponle nota del 1 al 10.' + (datos.medias_visibles ? ' Verás las medias al enviar tus votos.' : '')
    : datos.medias ? 'Notas medias de todos los votos.'
    : datos.ha_votado ? '¡Voto guardado! Las medias se mostrarán más adelante.'
    : 'Las medias se mostrarán más adelante.';
  $('mvp').replaceChildren(...(datos.mvp?.length ? [tarjetaMvp(datos.jugadores, datos.mvp)] : []));
  pintarCampo();

  const total = Object.keys(notas).length;
  $('barra').hidden = !v;
  $('contador').textContent = `${total} de ${datos.jugadores.length} puntuados`;
  $('enviar').disabled = !total || enviando;
  $('enviar').textContent = enviando ? 'Enviando…' : 'Enviar votos';

  $('resultados').hidden = v;
  $('resultados').querySelector('h2').textContent = datos.medias || !datos.ha_votado ? 'Medias' : 'Tus notas';
  if (!v) $('lista').replaceChildren(clasificacion(datos.jugadores, datos.medias, datos.mis_notas));
  $('cambiar').hidden = !datos.abierta;
}

function abrir(j) {
  actual = j;
  $('ficha-dorsal').textContent = j.dorsal;
  $('ficha-dorsal').className = `dorsal grande eq${j.equipo}`;
  $('ficha-nombre').textContent = j.nombre;
  $('ficha-equipo').textContent = EQUIPOS[j.equipo];
  $('teclas').replaceChildren(...Array.from({ length: 10 }, (_, i) => {
    const n = i + 1;
    const b = el('button', `tecla ${tono(n)}`, String(n));
    b.type = 'button';
    b.setAttribute('aria-pressed', String(notas[j.id] === n));
    b.onclick = () => puntuar(n);
    return b;
  }));
  $('quitar').hidden = !notas[j.id];
  if (!$('ficha').open) $('ficha').showModal();
}

function puntuar(n) {
  const nuevo = !notas[actual.id];
  if (n) notas[actual.id] = n; else delete notas[actual.id];
  guardar('borrador', JSON.stringify(notas));
  pintar();
  // Al poner una nota nueva se pasa al siguiente jugador sin nota.
  const js = datos.jugadores;
  const i = js.indexOf(actual);
  const siguiente = n && nuevo && [...js.slice(i + 1), ...js.slice(0, i)].find((j) => !notas[j.id]);
  if (siguiente) abrir(siguiente); else $('ficha').close();
}

$('quitar').onclick = () => puntuar(null);
$('cerrar').onclick = () => $('ficha').close();
$('ficha').onclick = (e) => { if (e.target === $('ficha')) $('ficha').close(); };

$('enviar').onclick = async () => {
  enviando = true;
  aviso('');
  pintar();
  try {
    datos = await rpc('votar', { p_votante: votante, p_notas: notas });
    editando = false;
    scrollTo({ top: 0 });
  } catch (e) {
    aviso(e.message);
  }
  enviando = false;
  pintar();
};

$('cambiar').onclick = () => {
  notas = { ...datos.mis_notas };
  editando = true;
  pintar();
  scrollTo({ top: 0 });
};

async function actualizar() {
  if (enviando || $('ficha').open) return;
  try {
    const nuevo = await rpc('estado', { p_votante: votante });
    if (enviando || $('ficha').open) return;
    if (!datos) {
      const ids = new Set(nuevo.jugadores.map((j) => String(j.id)));
      notas = Object.fromEntries(Object.entries(notas).filter(([k, n]) => ids.has(k) && Number.isInteger(n) && n >= 1 && n <= 10));
    }
    datos = nuevo;
    aviso('');
    pintar();
  } catch (e) {
    $('carga').hidden = true;
    aviso(e.message);
  }
}

if (configurada) {
  actualizar();
  setInterval(() => { if (!document.hidden) actualizar(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizar(); });
} else {
  $('carga').hidden = true;
  aviso('La votación todavía no está conectada.');
}
