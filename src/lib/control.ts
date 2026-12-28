// Canal de control sobre la misma conexión WebRTC. El oyente pide pausar o reanudar
// y el emisor confirma el estado a todos los oyentes. Sin servidor y sin escaneos extra.

export type ControlMessage =
  | { type: 'set-paused'; paused: boolean } // oyente → emisor: pedir cambio
  | { type: 'state'; paused: boolean }; // emisor → oyentes: estado confirmado

// Negociado con el mismo id en ambos lados: no depende de ondatachannel.
const CHANNEL_LABEL = 'control';
const CHANNEL_ID = 0;

export function createControlChannel(pc: RTCPeerConnection): RTCDataChannel {
  return pc.createDataChannel(CHANNEL_LABEL, { negotiated: true, id: CHANNEL_ID });
}

export function sendControl(dc: RTCDataChannel | null | undefined, msg: ControlMessage): void {
  if (dc?.readyState === 'open') dc.send(JSON.stringify(msg));
}

// Devuelve null si el mensaje no es de control válido (se ignora).
export function parseControl(data: unknown): ControlMessage | null {
  if (typeof data !== 'string') return null;
  try {
    const m = JSON.parse(data);
    if ((m?.type === 'set-paused' || m?.type === 'state') && typeof m.paused === 'boolean') {
      return m as ControlMessage;
    }
    return null;
  } catch {
    return null;
  }
}
