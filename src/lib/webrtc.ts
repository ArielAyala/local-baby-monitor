// No STUN/TURN servers: the connection uses only local candidates (same WiFi).
export const RTC_CONFIG: RTCConfiguration = { iceServers: [] };

// Waits for the browser to finish gathering ICE candidates, so the
// offer/answer contains all addresses and can be copied into a QR code.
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
