// Traduce el estado de RTCPeerConnection a un texto claro para el usuario.
export type ConnTone = 'idle' | 'wait' | 'ok' | 'bad';

const LABELS: Record<string, string> = {
  'sin conexión': 'Sin conexión',
  new: 'Preparando…',
  connecting: 'Conectando…',
  connected: 'Conectado',
  disconnected: 'Interrumpida, reintentando…',
  failed: 'Falló la conexión',
  closed: 'Cerrada',
};

export function connLabel(state: string): string {
  return LABELS[state] ?? state;
}

export function connTone(state: string): ConnTone {
  if (state === 'connected') return 'ok';
  if (state === 'failed') return 'bad';
  if (state === 'connecting' || state === 'new' || state === 'disconnected') return 'wait';
  return 'idle';
}
