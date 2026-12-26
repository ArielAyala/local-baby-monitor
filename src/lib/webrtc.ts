// Sin servidores STUN/TURN: la conexión usa solo candidatos locales (misma WiFi).
export const RTC_CONFIG: RTCConfiguration = { iceServers: [] };

// Espera a que el navegador termine de recopilar candidatos ICE, para que la
// oferta/respuesta contenga todas las direcciones y pueda copiarse en un QR.
export function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 4000): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', check);
  });
}
