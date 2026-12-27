import { useEffect, useRef, useState } from 'react';
import { RTC_CONFIG, waitForIceGathering } from '../lib/webrtc';
import { encodeSignal, decodeSignal, formatSignal } from '../lib/signal';
import { keepScreenOn } from '../lib/wakeLock';
import { QrShow } from '../components/QrShow';
import { QrScan } from '../components/QrScan';

export function Listener({ onBack }: { onBack: () => void }) {
  const [ready, setReady] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [answerCode, setAnswerCode] = useState('');
  const [connState, setConnState] = useState('sin conexión');
  const [error, setError] = useState('');
  const audioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    return () => {
      pcRef.current?.close();
      void keepScreenOn(false);
    };
  }, []);

  // Pide micrófono y lo suelta de inmediato. Esto hace que el navegador exponga
  // IPs reales en los candidatos ICE en vez de nombres .local (mDNS), que a veces
  // no se resuelven entre celulares. El oyente no envía audio.
  // Es opcional: si no hay micrófono o se niega el permiso, se sigue igual.
  const prepare = async () => {
    let warning = '';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch (e) {
      warning = 'Sin micrófono o permiso denegado; la conexión puede fallar en algunas redes. (' + (e as Error).message + ')';
    }
    await keepScreenOn(true);
    setReady(true);
    setError(warning);
  };

  // Recibe la oferta del emisor y genera la respuesta
  const handleOffer = async (code: string) => {
    try {
      const offer = decodeSignal(code);
      if (offer.type !== 'offer') throw new Error('Ese código no es una oferta del emisor');
      pcRef.current?.close();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      pc.ontrack = (e) => {
        const audio = audioRef.current!;
        audio.srcObject = e.streams[0];
        void audio.play().catch(() => setError('Toca "▶ Escuchar" para activar el audio.'));
      };
      pc.onconnectionstatechange = () => setConnState(pc.connectionState);
      await pc.setRemoteDescription(offer);
      await pc.setLocalDescription(await pc.createAnswer());
      await waitForIceGathering(pc);
      setAnswerCode(encodeSignal(pc.localDescription!));
      setConnState(pc.connectionState);
      setError('');
    } catch (e) {
      setError('Oferta inválida: ' + (e as Error).message);
    }
  };

  const reset = () => {
    pcRef.current?.close();
    pcRef.current = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    setAnswerCode('');
    setConnState('sin conexión');
  };

  const play = () => {
    void audioRef.current?.play().catch(() => setError('No se pudo reproducir el audio.'));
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

  return (
    <main className="container">
      <button className="link" onClick={() => { reset(); onBack(); }}>← Volver</button>
      <h2>Oyente</h2>
      <p>Estado: <strong>{connState}</strong></p>

      {/* Siempre montado: el ref debe existir al llegar el audio */}
      <audio ref={audioRef} controls playsInline autoPlay />
      <button className="big" onClick={play}>▶ Escuchar</button>

      {!answerCode && (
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

      {answerCode && (
        <section className="card">
          <p className="small">Muestra este QR al emisor (o envía el código de texto):</p>
          <QrShow text={answerCode} />
          <details>
            <summary className="small">Ver código de texto</summary>
            <textarea readOnly rows={3} value={formatSignal(answerCode)} onFocus={(e) => e.currentTarget.select()} />
          </details>
          <button className="secondary" onClick={reset}>Nueva conexión</button>
        </section>
      )}

      {error && <p className="warn">{error}</p>}
    </main>
  );
}
