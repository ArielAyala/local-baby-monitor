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

interface SessionView {
  id: number;
  offerCode: string;
  state: string; // connectionState de WebRTC (solo tiene sentido si answered)
  answered: boolean;
}

export function Sender({ onBack }: { onBack: () => void }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcs = useRef(new Map<number, RTCPeerConnection>());
  const nextId = useRef(1);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [scanFor, setScanFor] = useState<number | null>(null);
  const [pasteFor, setPasteFor] = useState<number | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState('');
  const level = useAudioLevel(stream);

  // Al salir de la pantalla, cerrar todo
  useEffect(() => {
    const map = pcs.current;
    return () => {
      map.forEach((pc) => pc.close());
      map.clear();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void keepScreenOn(false);
    };
  }, []);

  const patch = (id: number, p: Partial<SessionView>) =>
    setSessions((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const start = async () => {
    try {
      // Sin cancelación de eco ni supresión de ruido: queremos oír llantos suaves.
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

  const stop = () => {
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    setSessions([]);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    void keepScreenOn(false);
  };

  // Crea una conexión para un oyente nuevo y genera su oferta (código QR)
  const addListener = async () => {
    const s = streamRef.current;
    if (!s) return;
    const id = nextId.current++;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    s.getTracks().forEach((t) => pc.addTrack(t, s));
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
    }
  };

  // Aplica la respuesta (código del oyente) a la conexión correspondiente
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
