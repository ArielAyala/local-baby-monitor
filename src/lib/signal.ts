// Short connection code (offer/answer) for QR or for copying by hand.
//
// The full SDP is not transmitted: only what is essential (ICE ufrag/pwd, DTLS fingerprint,
// SSRC and local IPv4 candidates). The other end rebuilds the SDP from a template with an
// Opus audio section (mid 0) and a data channel section (mid 1, control channel) bundled
// on the same transport. Format: bytes → Base32 Crockford (without the ambiguous 0/O and 1/I/L).
//
// Binary layout:
//   [tag] version<<4 | isAnswer
//   [pt]  Opus payload type
//   [len][ufrag]  [len][pwd]
//   [32] sha-256 fingerprint
//   [4]  SSRC (0 in answers)
//   [n]  number of candidates, each: [4] IPv4 + [2] port

const VERSION = 2; // v2 añade la sección de canal de datos (control de pausa)
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const HOST_PRIORITY = 2130706431;

function first(sdp: string, re: RegExp, what: string): string {
  const m = sdp.match(re);
  if (!m) throw new Error(`No se encontró ${what} en la descripción`);
  return m[1];
}

export function encodeSignal(desc: RTCSessionDescription): string {
  const sdp = desc.sdp ?? '';
  const isAnswer = desc.type === 'answer';

  const ufrag = first(sdp, /^a=ice-ufrag:(\S+)/m, 'ufrag ICE');
  const pwd = first(sdp, /^a=ice-pwd:(\S+)/m, 'pwd ICE');
  const fpHex = first(sdp, /^a=fingerprint:sha-256 ([0-9A-Fa-f:]+)/m, 'huella sha-256');
  const pt = Number(first(sdp, /^a=rtpmap:(\d+) opus\/48000/im, 'códec Opus'));
  const ssrcMatch = sdp.match(/^a=ssrc:(\d+)/m);
  if (!ssrcMatch && !isAnswer) throw new Error('No se encontró SSRC en la oferta');
  const ssrc = ssrcMatch && !isAnswer ? Number(ssrcMatch[1]) : 0;

  const candidates = new Map<string, [number, number, number, number, number]>();
  for (const m of sdp.matchAll(/^a=candidate:\S+ \d+ udp \d+ (\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}) (\d+) typ host/gim)) {
    const parts = m.slice(1, 6).map(Number) as [number, number, number, number, number];
    candidates.set(parts.join(' '), parts);
  }
  if (candidates.size === 0) throw new Error('No hay direcciones IPv4 locales');
  if (candidates.size > 255) throw new Error('Demasiados candidatos');

  const bytes: number[] = [];
  bytes.push((VERSION << 4) | (isAnswer ? 1 : 0));
  bytes.push(pt);
  for (const s of [ufrag, pwd]) {
    bytes.push(s.length, ...new TextEncoder().encode(s));
  }
  const fp = fpHex.split(':').map((h) => parseInt(h, 16));
  if (fp.length !== 32) throw new Error('Huella sha-256 inválida');
  bytes.push(...fp);
  bytes.push((ssrc >>> 24) & 0xff, (ssrc >>> 16) & 0xff, (ssrc >>> 8) & 0xff, ssrc & 0xff);
  bytes.push(candidates.size);
  for (const [a, b, c, d, port] of candidates.values()) {
    bytes.push(a, b, c, d, (port >>> 8) & 0xff, port & 0xff);
  }
  return toBase32(bytes);
}

export function decodeSignal(code: string): RTCSessionDescriptionInit {
  try {
    const b = fromBase32(normalizeSignal(code));
    let p = 0;
    const take = (n: number): number[] => {
      if (p + n > b.length) throw new Error('corto');
      const out = Array.from(b.slice(p, p + n));
      p += n;
      return out;
    };
    const tag = take(1)[0];
    if (tag >> 4 !== VERSION) throw new Error('versión');
    const isAnswer = (tag & 1) === 1;
    const pt = take(1)[0];
    const ufrag = new TextDecoder().decode(Uint8Array.from(take(take(1)[0])));
    const pwd = new TextDecoder().decode(Uint8Array.from(take(take(1)[0])));
    const fp = take(32).map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
    const ssrc = take(4).reduce((acc, x) => acc * 256 + x, 0);
    const count = take(1)[0];
    const cands: string[] = [];
    for (let i = 0; i < count; i++) {
      const [a, bb, c, d, hi, lo] = take(6);
      cands.push(`a=candidate:${i + 1} 1 udp ${HOST_PRIORITY} ${a}.${bb}.${c}.${d} ${hi * 256 + lo} typ host`);
    }
    if (p !== b.length || cands.length === 0 || !ufrag || !pwd) throw new Error('formato');

    // ICE y DTLS son los mismos para ambas secciones (BUNDLE: un solo transporte)
    const transport = [
      `a=ice-ufrag:${ufrag}`,
      `a=ice-pwd:${pwd}`,
      `a=fingerprint:sha-256 ${fp}`,
      `a=setup:${isAnswer ? 'active' : 'actpass'}`,
      ...cands,
    ];
    const audio = [
      `m=audio 9 UDP/TLS/RTP/SAVPF ${pt}`,
      'c=IN IP4 0.0.0.0',
      'a=rtcp:9 IN IP4 0.0.0.0',
      ...transport,
      'a=mid:0',
      isAnswer ? 'a=recvonly' : 'a=sendrecv',
      'a=rtcp-mux',
      `a=rtpmap:${pt} opus/48000/2`,
      `a=fmtp:${pt} minptime=10;useinbandfec=1`,
    ];
    if (!isAnswer) {
      audio.push(
        `a=ssrc:${ssrc} cname:baby`,
        `a=ssrc:${ssrc} msid:baby-stream baby-audio`,
        'a=msid:baby-stream baby-audio',
      );
    }
    const data = [
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      ...transport,
      'a=mid:1',
      'a=sctp-port:5000',
      'a=max-message-size:262144',
    ];
    const lines = [
      'v=0',
      'o=- 0 0 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE 0 1',
      ...audio,
      ...data,
    ];
    return { type: isAnswer ? 'answer' : 'offer', sdp: lines.join('\r\n') + '\r\n' };
  } catch {
    throw new Error('Código inválido');
  }
}

// Human-readable text for display and copying: groups of 4 separated by dashes.
export function formatSignal(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? '';
}

// Accepts lowercase, spaces, dashes and the usual Crockford look-alike substitutions.
function normalizeSignal(code: string): string {
  return code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

function toBase32(bytes: number[]): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function fromBase32(s: string): Uint8Array {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error('carácter');
    value = ((value << 5) | idx) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}
