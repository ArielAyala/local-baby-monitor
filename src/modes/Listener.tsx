import { useEffect, useRef, useState } from 'react';
import { RTC_CONFIG, waitForIceGathering } from '../lib/webrtc';
import { encodeSignal, decodeSignal, formatSignal } from '../lib/signal';
import { keepScreenOn } from '../lib/wakeLock';
import { useAudioLevel } from '../lib/audioLevel';
import { connLabel } from '../lib/connState';
import { QrShow } from '../components/QrShow';
import { CopyButton } from '../components/CopyButton';
import { QrScan } from '../components/QrScan';
import { LevelMeter } from '../components/LevelMeter';

export function Listener({ onBack }: { onBack: () => void }) {
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [answerCode, setAnswerCode] = useState('');
  const [connState, setConnState] = useState('sin conexión');
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [micWarning, setMicWarning] = useState('');
  const [error, setError] = useState('');
  const audioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  // AudioContext para el medidor. Se crea dentro de un toque (Empezar / Escuchar)
  // porque iOS lo deja suspendido si se crea fuera de un gesto del usuario.
  const ctxRef = useRef<AudioContext | null>(null);
  const [meterCtx, setMeterCtx] = useState<AudioContext | null>(null);
  const level = useAudioLevel(remote, meterCtx);

  const unlockAudio = () => {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
      setMeterCtx(ctxRef.current);
    }
    void ctxRef.current.resume();
  };

  useEffect(() => {
    return () => {
      pcRef.current?.close();
      void ctxRef.current?.close();
      void keepScreenOn(false);
    };
  }, []);

  // Pide micrófono y lo suelta de inmediato. Esto hace que el navegador exponga
  // IPs reales en los candidatos ICE en vez de nombres .local (mDNS), que a veces
  // no se resuelven entre celulares. El oyente no envía audio.
  // Es opcional: si no hay micrófono o se niega el permiso, se sigue igual.
  const prepare = async () => {
    unlockAudio();
    let warning = '';
    // Si el equipo no tiene micrófono (p. ej. una PC de escritorio), no se pide nada:
    // el oyente no reproduce ni graba por ese medio, solo se usa para el paso ICE.
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    if (devices.some((d) => d.kind === 'audioinput')) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch (e) {
        warning = 'Permiso de micrófono denegado; la conexión puede fallar en algunas redes. (' + (e as Error).message + ')';
      }
    }
    await keepScreenOn(true);
    setMicWarning(warning);
    setReady(true);
  };

  // Recibe la oferta del emisor y genera la respuesta
  const handleOffer = async (code: string) => {
    setWorking(true);
    setError('');
    try {
      const offer = decodeSignal(code);
      if (offer.type !== 'offer') throw new Error('Ese código no es una oferta del emisor');
      pcRef.current?.close();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      pc.ontrack = (e) => {
        const stream = e.streams[0];
        const audio = audioRef.current;
        if (!audio || !stream) return;
        audio.srcObject = stream;
        setRemote(stream);
        // Puede fallar por la política de autoplay: en ese caso se pide un toque.
        audio.play().then(() => setNeedsTap(false), () => setNeedsTap(true));
      };
      pc.onconnectionstatechange = () => setConnState(pc.connectionState);
      await pc.setRemoteDescription(offer);
      await pc.setLocalDescription(await pc.createAnswer());
      await waitForIceGathering(pc);
      setAnswerCode(encodeSignal(pc.localDescription!));
      setConnState(pc.connectionState);
    } catch (e) {
      setError('Oferta inválida: ' + (e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    pcRef.current?.close();
    pcRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
    setRemote(null);
    setNeedsTap(false);
    setAnswerCode('');
    setConnState('sin conexión');
    setError('');
  };

  const togglePlay = () => {
    unlockAudio();
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (!remote) {
      setError('Todavía no llega audio del emisor. Termina la conexión primero.');
      return;
    }
    audio.play().then(
      () => { setNeedsTap(false); setError(''); },
      (e) => setError('No se pudo reproducir el audio: ' + (e as Error).message),
    );
  };

  if (!ready) {
    return (
      <main className="container">
        <button className="link" onClick={onBack}>← Volver</button>
        <h2>Oyente</h2>
        <p className="muted">Concede el permiso de micrófono (solo para la conexión; no se graba nada).</p>
        <button className="big" onClick={prepare}>▶ Empezar</button>
        {error && <p className="warn">{error}</p>}
      </main>
    );
  }

  // Mensaje principal según el paso en que está la conexión
  let status: { text: string; tone: 'idle' | 'wait' | 'ok' | 'bad' };
  if (working) {
    status = { text: 'Generando tu código de respuesta…', tone: 'wait' };
  } else if (connState === 'connected') {
    status = { text: 'Conectado: recibiendo audio del emisor', tone: 'ok' };
  } else if (connState === 'failed') {
    status = {
      text: 'La conexión falló. Revisa que ambos celulares estén en la misma WiFi y empieza una "Nueva conexión".',
      tone: 'bad',
    };
  } else if (answerCode) {
    status = { text: 'Paso 3: muestra tu QR al emisor y espera a que lo escanee.', tone: 'wait' };
  } else {
    status = { text: 'Paso 2: escanea el código del emisor (o pégalo).', tone: 'idle' };
  }
  const hasSession = answerCode !== '' || connState !== 'sin conexión';

  return (
    <main className="container">
      <button className="link" onClick={() => { reset(); onBack(); }}>← Volver</button>
      <h2>Oyente</h2>

      <section className={`status ${working ? 'wait' : status.tone}`}>
        <strong>{status.text}</strong>
        <span className="small">Estado de la conexión: {connLabel(connState)}</span>
      </section>

      {/* Siempre montado: el ref debe existir al llegar el audio */}
      <audio
        ref={audioRef}
        controls
        playsInline
        onPlaying={() => { setPlaying(true); setNeedsTap(false); }}
        onPause={() => setPlaying(false)}
      />
      <button className="big" onClick={togglePlay}>
        {playing ? '⏸ Pausar' : '▶ Escuchar'}
      </button>
      {needsTap && (
        <p className="warn">El navegador bloqueó el audio automático. Toca ▶ Escuchar para oírlo.</p>
      )}

      {remote && (
        <section className="card">
          <p className="small">Nivel del audio recibido:</p>
          <LevelMeter level={level} />
          <p className="small">
            {level > 0.02
              ? '🔊 Llega sonido del emisor.'
              : '🔇 Sin sonido por ahora. Si el bebé está en silencio es normal; si siempre es así, revisa el emisor.'}
          </p>
        </section>
      )}

      {!answerCode && !working && (
        <>
          <p className="small">Conéctate al emisor:</p>
          <div className="row">
            <button onClick={() => setScanning(true)}>📷 Escanear código del emisor</button>
            <button className="secondary" onClick={() => setPasting(true)}>📋 Pegar código</button>
          </div>
        </>
      )}

      {scanning && (
        <QrScan
          onResult={(text) => { setScanning(false); void handleOffer(text); }}
          onCancel={() => setScanning(false)}
        />
      )}

      {pasting && !answerCode && (
        <section className="card">
          <textarea
            rows={3}
            placeholder="Pega aquí el código del emisor"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div className="row">
            <button onClick={() => { setPasting(false); void handleOffer(pasteText); }}>Aplicar</button>
            <button className="secondary" onClick={() => setPasting(false)}>Cancelar</button>
          </div>
        </section>
      )}

      {answerCode && connState !== 'connected' && (
        <section className="card">
          <p className="small">Muestra este QR al emisor (o envía el código de texto):</p>
          <QrShow text={answerCode} />
          <CopyButton text={formatSignal(answerCode)} />
          <details>
            <summary className="small">Ver código de texto</summary>
            <textarea readOnly rows={3} value={formatSignal(answerCode)} onFocus={(e) => e.currentTarget.select()} />
          </details>
        </section>
      )}

      {hasSession && (
        <button className="secondary" onClick={reset}>Nueva conexión</button>
      )}

      {micWarning && <p className="warn">{micWarning}</p>}
      {error && <p className="warn">{error}</p>}
      {playing && connState !== 'connected' && (
        <p className="small">Sonando, pero la conexión aún no está establecida.</p>
      )}
    </main>
  );
}
