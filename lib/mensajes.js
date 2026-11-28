export const ETIQUETA_ASISTENCIA = {
  pendiente: 'Sin registrar', presente: 'Presente', tarde: 'Llego tarde', ausente: 'Ausente', excusa: 'Excusa',
};
export const ETIQUETA_CLASE = { borrador: 'Borrador', abierta: 'Abierta', cerrada: 'Cerrada' };
export const ETIQUETA_HORARIO = { abierto: 'Abierto', cerrado: 'Cerrado', cancelado: 'Cancelado' };

export function conMensaje(ruta, tipo, texto) {
  const sep = ruta.includes('?') ? '&' : '?';
  return `${ruta}${sep}${tipo}=${encodeURIComponent(texto)}`;
}
