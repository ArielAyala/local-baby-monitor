// No STUN/TURN servers: the connection uses only local candidates (same WiFi).
// max-bundle: audio and the control channel share one transport, so the connection
// code carries a single set of ICE credentials and candidates.
export const RTC_CONFIG: RTCConfiguration = { iceServers: [], bundlePolicy: 'max-bundle' };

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
