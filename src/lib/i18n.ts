import { useSyncExternalStore } from 'react';

// Textos de la interfaz. `en` debe tener exactamente las mismas claves que `es`
// (el tipo `Strings` hace que `npm run build` falle si falta alguna).
const es = {
  common: {
    back: '← Volver',
    cancel: 'Cancelar',
    apply: 'Aplicar',
    switchLang: 'English',
    githubLabel: 'Ver el código en GitHub',
  },
  home: {
    subtitle: 'Funciona en la misma red WiFi. Sin servidor y sin instalar nada.',
    sender: '📱 Este celular escucha al bebé (emisor)',
    listener: '🎧 Este celular recibe el audio (oyente)',
    note: 'Requiere HTTPS (la URL de GitHub Pages sirve). Deja el emisor cargando y con pantalla encendida.',
  },
  sender: {
    title: 'Emisor',
    intro: 'Coloca este celular cerca del bebé, conectado a la corriente.',
    startMic: '🎤 Iniciar micrófono',
    micError: 'No se pudo usar el micrófono: ',
    active: 'Emisor activo 🔴',
    micLevel: 'Nivel del micrófono:',
    paused: '⏸ Escucha en pausa: no se envía audio a los oyentes. Reanúdala desde aquí o desde el oyente.',
    resume: '▶ Reanudar escucha',
    pause: '⏸ Pausar escucha',
    addListener: '➕ Añadir oyente',
    listenerN: (id: number) => `Oyente ${id}`,
    waitingScan: 'esperando que escanee su respuesta',
    connecting: 'Conectando con el oyente…',
    failed: 'La conexión falló. Revisa la WiFi y usa "Quitar oyente" y "Añadir oyente".',
    step1: '1) El oyente escanea este QR (o pega el código):',
    step2: '2) Luego lee la respuesta del oyente:',
    scanAnswer: '📷 Escanear respuesta',
    pasteAnswer: '📋 Pegar respuesta',
    removeListener: 'Quitar oyente',
    pastePlaceholder: 'Pega aquí el código de respuesta',
    offerError: 'No se pudo crear la oferta: ',
    answerError: 'Respuesta inválida: ',
    notAnswer: 'Ese código no es una respuesta del oyente',
  },
  listener: {
    title: 'Oyente',
    permission: 'Concede el permiso de micrófono (solo para la conexión; no se graba nada).',
    start: '▶ Empezar',
    generating: 'Generando tu código de respuesta…',
    paused: 'En pausa: el emisor no está enviando audio. Cuando estés lejos del emisor, toca ▶ Reanudar emisor.',
    connected: 'Conectado: recibiendo audio del emisor',
    failed: 'La conexión falló. Revisa que ambos celulares estén en la misma WiFi y empieza una "Nueva conexión".',
    step2: 'Paso 2: escanea el código del emisor (o pégalo).',
    step3: 'Paso 3: muestra tu QR al emisor y espera a que lo escanee.',
    connStatus: 'Estado de la conexión: ',
    resumeSender: '▶ Reanudar emisor',
    pauseSender: '⏸ Pausar emisor',
    pauseHere: '⏸ Pausar en este celular',
    listenHere: '▶ Escuchar en este celular',
    needsTap: 'El navegador bloqueó el audio automático. Toca ▶ Escuchar para oírlo.',
    receivedLevel: 'Nivel del audio recibido:',
    senderPaused: '⏸ El emisor está en pausa.',
    soundYes: '🔊 Llega sonido del emisor.',
    soundNo: '🔇 Sin sonido por ahora. Si el bebé está en silencio es normal; si siempre es así, revisa el emisor.',
    connectTo: 'Conéctate al emisor:',
    scan: '📷 Escanear código del emisor',
    paste: '📋 Pegar código',
    pastePlaceholder: 'Pega aquí el código del emisor',
    showQr: 'Muestra este QR al emisor (o envía el código de texto):',
    newConnection: 'Nueva conexión',
    noAudioYet: 'Todavía no llega audio del emisor. Termina la conexión primero.',
    playError: 'No se pudo reproducir el audio: ',
    playingNotConnected: 'Sonando, pero la conexión aún no está establecida.',
    invalidOffer: 'Oferta inválida: ',
    notOffer: 'Ese código no es una oferta del emisor',
    micDenied: 'Permiso de micrófono denegado; la conexión puede fallar en algunas redes. (',
  },
  qr: {
    alt: 'Código QR',
    generating: 'Generando QR…',
    tooLarge: 'El código es demasiado grande para QR. Usa copiar/pegar.',
    copy: '📋 Copiar código',
    copied: '✅ Copiado',
    copyFailed: 'No se pudo copiar',
    levelAria: 'Nivel de audio',
    textCode: 'Ver código de texto',
    cameraError: 'No se pudo abrir la cámara: ',
    cancelScan: 'Cancelar escaneo',
  },
  conn: {
    idle: 'Sin conexión',
    new: 'Preparando…',
    connecting: 'Conectando…',
    connected: 'Conectado',
    disconnected: 'Interrumpida, reintentando…',
    failed: 'Falló la conexión',
    closed: 'Cerrada',
  },
  signal: {
    missing: 'Falta un dato de la descripción WebRTC',
    noSsrc: 'No se encontró SSRC en la oferta',
    noIp: 'No hay direcciones IPv4 locales',
    tooMany: 'Demasiados candidatos',
    badFingerprint: 'Huella sha-256 inválida',
    invalid: 'Código inválido',
  },
};

export type Strings = typeof es;

const en: Strings = {
  common: {
    back: '← Back',
    cancel: 'Cancel',
    apply: 'Apply',
    switchLang: 'Español',
    githubLabel: 'View the code on GitHub',
  },
  home: {
    subtitle: 'Works on the same WiFi network. No server and nothing to install.',
    sender: '📱 This phone listens to the baby (sender)',
    listener: '🎧 This phone receives the audio (listener)',
    note: 'Requires HTTPS (the GitHub Pages URL works). Keep the sender plugged in with the screen on.',
  },
  sender: {
    title: 'Sender',
    intro: 'Place this phone near the baby, plugged into power.',
    startMic: '🎤 Start microphone',
    micError: 'Could not use the microphone: ',
    active: 'Sender active 🔴',
    micLevel: 'Microphone level:',
    paused: '⏸ Listening paused: no audio is sent to listeners. Resume it here or from the listener.',
    resume: '▶ Resume listening',
    pause: '⏸ Pause listening',
    addListener: '➕ Add listener',
    listenerN: (id: number) => `Listener ${id}`,
    waitingScan: 'waiting for their answer to be scanned',
    connecting: 'Connecting to the listener…',
    failed: 'Connection failed. Check the WiFi and use "Remove listener" and "Add listener".',
    step1: '1) The listener scans this QR (or pastes the code):',
    step2: '2) Then read the listener\'s answer:',
    scanAnswer: '📷 Scan answer',
    pasteAnswer: '📋 Paste answer',
    removeListener: 'Remove listener',
    pastePlaceholder: 'Paste the answer code here',
    offerError: 'Could not create the offer: ',
    answerError: 'Invalid answer: ',
    notAnswer: 'That code is not a listener answer',
  },
  listener: {
    title: 'Listener',
    permission: 'Grant microphone permission (only for the connection; nothing is recorded).',
    start: '▶ Start',
    generating: 'Generating your answer code…',
    paused: 'Paused: the sender is not sending audio. Once you are away from the sender, tap ▶ Resume sender.',
    connected: 'Connected: receiving audio from the sender',
    failed: 'Connection failed. Make sure both phones are on the same WiFi and start a "New connection".',
    step2: 'Step 2: scan the sender\'s code (or paste it).',
    step3: 'Step 3: show your QR to the sender and wait for it to be scanned.',
    connStatus: 'Connection status: ',
    resumeSender: '▶ Resume sender',
    pauseSender: '⏸ Pause sender',
    pauseHere: '⏸ Pause on this phone',
    listenHere: '▶ Listen on this phone',
    needsTap: 'The browser blocked automatic audio. Tap ▶ Listen to hear it.',
    receivedLevel: 'Received audio level:',
    senderPaused: '⏸ The sender is paused.',
    soundYes: '🔊 Sound is coming from the sender.',
    soundNo: '🔇 No sound for now. If the baby is quiet this is normal; if it always is, check the sender.',
    connectTo: 'Connect to the sender:',
    scan: '📷 Scan sender code',
    paste: '📋 Paste code',
    pastePlaceholder: 'Paste the sender code here',
    showQr: 'Show this QR to the sender (or send the text code):',
    newConnection: 'New connection',
    noAudioYet: 'No audio from the sender yet. Finish the connection first.',
    playError: 'Could not play the audio: ',
    playingNotConnected: 'Playing, but the connection is not established yet.',
    invalidOffer: 'Invalid offer: ',
    notOffer: 'That code is not a sender offer',
    micDenied: 'Microphone permission denied; the connection may fail on some networks. (',
  },
  qr: {
    alt: 'QR code',
    generating: 'Generating QR…',
    tooLarge: 'The code is too large for a QR. Use copy/paste.',
    copy: '📋 Copy code',
    copied: '✅ Copied',
    copyFailed: 'Could not copy',
    levelAria: 'Audio level',
    textCode: 'View text code',
    cameraError: 'Could not open the camera: ',
    cancelScan: 'Cancel scan',
  },
  conn: {
    idle: 'Not connected',
    new: 'Preparing…',
    connecting: 'Connecting…',
    connected: 'Connected',
    disconnected: 'Interrupted, retrying…',
    failed: 'Connection failed',
    closed: 'Closed',
  },
  signal: {
    missing: 'A required field is missing from the WebRTC description',
    noSsrc: 'No SSRC found in the offer',
    noIp: 'No local IPv4 addresses',
    tooMany: 'Too many candidates',
    badFingerprint: 'Invalid sha-256 fingerprint',
    invalid: 'Invalid code',
  },
};

export type Lang = 'es' | 'en';

const STRINGS: Record<Lang, Strings> = { es, en };
const STORAGE_KEY = 'lang';

// Saved choice first; otherwise the browser language (Spanish if it starts with "es", English otherwise).
function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Storage not available (e.g. private mode): fall through to the browser language
  }
  const nav = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
  return nav.startsWith('es') ? 'es' : 'en';
}

let current: Lang = detectLang();
document.documentElement.lang = current;
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

// Non-React code (e.g. error messages in signal.ts) reads the current strings directly.
export function getStrings(): Strings {
  return STRINGS[current];
}

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Without storage the choice lasts only for this session
  }
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Components use this hook so they re-render when the language changes.
export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getLang, getLang);
  return { lang, t: STRINGS[lang], setLang };
}
