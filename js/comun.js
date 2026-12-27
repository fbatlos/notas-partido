export const EQUIPOS = { A: 'Equipo 1', B: 'Equipo 2' };

export function el(etiqueta, clase, ...hijos) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  n.append(...hijos.filter((h) => h !== null && h !== undefined));
  return n;
}

export const decimales = (n) => Number(n).toFixed(2).replace('.', ',');
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function tono(nota) {
  if (nota >= 9) return 'n9';
  if (nota >= 8) return 'n8';
  if (nota >= 7) return 'n7';
  if (nota >= 6) return 'n6';
  if (nota >= 5) return 'n5';
  return 'n1';
}

export const etiqueta = (nota, texto) => el('span', `nota ${tono(nota)}`, texto);

// Sin medias (null) están ocultas: cada jugador sale con «?» y en el orden de la alineación.
export function clasificacion(jugadores, medias, misNotas = {}) {
  const lista = el('ol', 'tabla');
  const ocultas = !medias;
  medias ??= {};
  const orden = [...jugadores].sort((a, b) =>
    (medias[b.id]?.media ?? -1) - (medias[a.id]?.media ?? -1) || (medias[b.id]?.votos ?? 0) - (medias[a.id]?.votos ?? 0) || a.id - b.id);
  orden.forEach((j, i) => {
    const m = medias[j.id];
    const mia = misNotas[j.id];
    lista.append(el('li', '',
      ocultas ? null : el('span', 'puesto', m ? String(i + 1) : '–'),
      el('span', `dorsal eq${j.equipo}`, String(j.dorsal)),
      el('span', 'quien', el('strong', '', j.nombre),
        el('small', '', `${EQUIPOS[j.equipo]}${ocultas ? '' : ` · ${plural(m?.votos ?? 0, 'nota', 'notas')}`}${mia ? ` · tu nota: ${mia}` : ''}`)),
      m ? etiqueta(m.media, decimales(m.media)) : el('span', 'nota vacia', ocultas ? '?' : '–')));
  });
  return lista;
}

export function tarjetaMvp(jugadores, mvp) {
  const caja = el('section', 'mvp');
  caja.append(el('h2', '', mvp.length > 1 ? 'MVP compartido' : 'MVP del partido'));
  for (const g of mvp) {
    const j = jugadores.find((x) => x.id === g.id);
    caja.append(el('div', 'ganador',
      el('span', `dorsal grande eq${j.equipo}`, String(j.dorsal)),
      el('span', 'quien', el('strong', '', j.nombre), el('small', '', `${EQUIPOS[j.equipo]} · ${plural(g.votos, 'nota', 'notas')}`)),
      etiqueta(g.media ?? 10, g.media == null ? '★ ?' : `★ ${decimales(g.media)}`)));
  }
  return caja;
}
