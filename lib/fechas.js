// Colombia no usa horario de verano: el desfase es fijo -05:00
export const ZONA = 'America/Bogota';
export const OFFSET = '-05:00';

export function aISO(fecha, hora) {
  return new Date(`${fecha}T${hora}:00${OFFSET}`).toISOString();
}

const f = (opts) => new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, ...opts });
export const fmtFecha = (d) => (d ? f({ weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(d)) : '');
export const fmtHora = (d) => (d ? f({ hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(d)) : '');
export const fmtFechaHora = (d) => (d ? `${fmtFecha(d)} ${fmtHora(d)}` : '');

// Fecha local (Bogota) en formato YYYY-MM-DD
export function fechaLocal(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
}

export function rangoPeriodo(desde, hasta) {
  const hoy = fechaLocal();
  const d = desde || `${hoy.slice(0, 8)}01`;
  const h = hasta || hoy;
  const inicio = aISO(d, '00:00');
  const finDate = new Date(`${h}T00:00:00${OFFSET}`);
  finDate.setUTCDate(finDate.getUTCDate() + 1);
  return { desde: d, hasta: h, inicio, fin: finDate.toISOString() };
}
