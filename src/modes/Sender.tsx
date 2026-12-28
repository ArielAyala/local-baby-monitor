import { useEffect, useRef, useState } from 'react';
import { RTC_CONFIG, waitForIceGathering } from '../lib/webrtc';
import { encodeSignal, decodeSignal, formatSignal } from '../lib/signal';
import { useAudioLevel } from '../lib/audioLevel';
import { keepScreenOn } from '../lib/wakeLock';
import { QrShow } from '../components/QrShow';
import { CopyButton } from '../components/CopyButton';
import { QrScan } from '../components/QrScan';
import { LevelMeter } from '../components/LevelMeter';
import { connLabel, connTone } from '../lib/connState';
import { createControlChannel, parseControl, sendControl } from '../lib/control';

interface SessionView {
  id: number;
  offerCode: string;
  state: string; // WebRTC connectionState (only meaningful if answered)
  answered: boolean;
}

export function Sender({ onBack }: { onBack: () => void }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcs = useRef(new Map<number, RTCPeerConnection>());
  const dcs = useRef(new Map<number, RTCDataChannel>()); // canal de control por oyente
  const nextId = useRef(1);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  // Pausa global: se apaga el micrófono para todos los oyentes. La fuente de verdad es el emisor.
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [scanFor, setScanFor] = useState<number | null>(null);
  const [pasteFor, setPasteFor] = useState<number | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState('');
  const level = useAudioLevel(stream);

  // On leaving the screen, close everything
  useEffect(() => {
    const map = pcs.current;
    const channels = dcs.current;
    return () => {
      map.forEach((pc) => pc.close());
      map.clear();
      channels.clear();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void keepScreenOn(false);
    };
  }, []);

  const patch = (id: number, p: Partial<SessionView>) =>
    setSessions((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const start = async () => {
    try {
      // No echo cancellation or noise suppression: we want to hear soft cries.
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      streamRef.current = s;
      setStream(s);
      await keepScreenOn(true);
      setError('');
    } catch (e) {
      setError('No se pudo usar el micrófono: ' + (e as Error).message);
    }
  };

  // Pausa o reanuda el micrófono para todos y avisa a cada oyente conectado.
  // track.enabled = false envía silencio; la conexión sigue viva para reanudar sin escanear.
  const setPausedAll = (value: boolean) => {
    pausedRef.current = value;
    setPaused(value);
    streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !value; });
    dcs.current.forEach((dc) => sendControl(dc, { type: 'state', paused: value }));
  };

  const stop = () => {
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    dcs.current.clear();
    pausedRef.current = false;
    setPaused(false);
    setSessions([]);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    void keepScreenOn(false);
  };

  // Creates a connection for a new listener and generates its offer (QR code)
  const addListener = async () => {
    const s = streamRef.current;
    if (!s) return;
    const id = nextId.current++;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    s.getTracks().forEach((t) => pc.addTrack(t, s));
    // Debe crearse antes de la oferta para que la oferta incluya la sección de datos
    const dc = createControlChannel(pc);
    dc.onopen = () => sendControl(dc, { type: 'state', paused: pausedRef.current });
    dc.onmessage = (e) => {
      const msg = parseControl(e.data);
      if (msg?.type === 'set-paused') setPausedAll(msg.paused);
    };
    dcs.current.set(id, dc);
    pcs.current.set(id, pc);
    pc.onconnectionstatechange = () => patch(id, { state: pc.connectionState });
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await waitForIceGathering(pc);
      setSessions((list) => [
        ...list,
        { id, offerCode: encodeSignal(pc.localDescription!), state: 'new', answered: false },
      ]);
    } catch (e) {
      setError('No se pudo crear la oferta: ' + (e as Error).message);
      pc.close();
      pcs.current.delete(id);
      dcs.current.delete(id);
    }
  };

  // Applies the answer (listener's code) to the matching connection
  const applyAnswer = async (id: number, code: string) => {
    const pc = pcs.current.get(id);
    if (!pc) return;
    try {
      const desc = decodeSignal(code);
      if (desc.type !== 'answer') throw new Error('Ese código no es una respuesta del oyente');
      await pc.setRemoteDescription(desc);
      patch(id, { answered: true, state: pc.connectionState });
      setError('');
    } catch (e) {
      setError('Respuesta inválida: ' + (e as Error).message);
    }
  };

  const removeListener = (id: number) => {
    pcs.current.get(id)?.close();
    pcs.current.delete(id);
    dcs.current.delete(id);
    setSessions((list) => list.filter((s) => s.id !== id));
  };

  if (!stream) {
    return (
      <main className="container">
        <button className="link" onClick={onBack}>← Volver</button>
        <h2>Emisor</h2>
        <p className="muted">Coloca este celular cerca del bebé, conectado a la corriente.</p>
        <button className="big" onClick={start}>🎤 Iniciar micrófono</button>
        {error && <p className="warn">{error}</p>}
      </main>
    );
  }

  return (
    <main className="container">
      <button className="link" onClick={() => { stop(); onBack(); }}>← Volver</button>
      <h2>Emisor activo 🔴</h2>
      <p className="small">Nivel del micrófono:</p>
      <LevelMeter level={level} />

      {paused && (
        <p className="status wait"><strong>⏸ Escucha en pausa: no se envía audio a los oyentes.</strong></p>
      )}
      <button className="big" onClick={() => setPausedAll(!paused)}>
        {paused ? '▶ Reanudar escucha' : '⏸ Pausar escucha'}
      </button>

      <button className="big" onClick={addListener}>➕ Añadir oyente</button>

      {sessions.map((s) => (
        <section key={s.id} className="card">
          <p>
            <strong>Oyente {s.id}</strong> — {s.answered ? connLabel(s.state) : 'esperando que escanee su respuesta'}
          </p>
          {s.answered && connTone(s.state) !== 'ok' && (
            <p className={`status ${connTone(s.state)}`}>
              {s.state === 'failed'
                ? 'La conexión falló. Revisa la WiFi y usa "Quitar oyente" y "Añadir oyente".'
                : 'Conectando con el oyente…'}
            </p>
          )}
          {!s.answered && (
            <>
              <p className="small">1) El oyente escanea este QR (o pega el código):</p>
              <QrShow text={s.offerCode} />
              <CopyButton text={formatSignal(s.offerCode)} />
              <details>
                <summary className="small">Ver código de texto</summary>
                <textarea readOnly rows={3} value={formatSignal(s.offerCode)} onFocus={(e) => e.currentTarget.select()} />
              </details>
              <p className="small">2) Luego lee la respuesta del oyente:</p>
              <div className="row">
                <button onClick={() => setScanFor(s.id)}>📷 Escanear respuesta</button>
                <button className="secondary" onClick={() => { setPasteFor(s.id); setPasteText(''); }}>
                  📋 Pegar respuesta
                </button>
              </div>
            </>
          )}
          <button className="danger" onClick={() => removeListener(s.id)}>Quitar oyente</button>
        </section>
      ))}

      {scanFor !== null && (
        <QrScan
          onResult={(text) => { const id = scanFor; setScanFor(null); void applyAnswer(id, text); }}
          onCancel={() => setScanFor(null)}
        />
      )}

      {pasteFor !== null && (
        <section className="card">
          <textarea
            rows={3}
            placeholder="Pega aquí el código de respuesta"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div className="row">
            <button onClick={() => { const id = pasteFor; setPasteFor(null); void applyAnswer(id, pasteText); }}>
              Aplicar
            </button>
            <button className="secondary" onClick={() => setPasteFor(null)}>Cancelar</button>
          </div>
        </section>
      )}

      {error && <p className="warn">{error}</p>}
    </main>
  );
}
