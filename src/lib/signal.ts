import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

// Codifica una descripción SDP (offer/answer) en texto corto y apto para QR.
export function encodeSignal(desc: RTCSessionDescription): string {
  return compressToEncodedURIComponent(JSON.stringify({ type: desc.type, sdp: desc.sdp }));
}

export function decodeSignal(code: string): RTCSessionDescriptionInit {
  const json = decompressFromEncodedURIComponent(code.trim());
  if (!json) throw new Error('Código inválido');
  const desc = JSON.parse(json) as RTCSessionDescriptionInit;
  if (!desc.type || !desc.sdp) throw new Error('Código inválido');
  return desc;
}
