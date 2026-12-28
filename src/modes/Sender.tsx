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
import { useI18n } from '../lib/i18n';

interface SessionView {
  id: number;
  offerCode: string;
  state: string; // WebRTC connectionState (only meaningful if answered)
  answered: boolean;
}

export function Sender({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcs = useRef(new Map<number, RTCPeerConnection>());
  const dcs = useRef(new Map<number, RTCDataChannel>()); // canal de control por oyente
  const nextId = useRef(1);
  const [sessions, setSessions] = useState<SessionView[]>([]);
  // Pausa global: se apaga el micrófono para todos los oyentes. La fuente de verdad es el emisor.
  // Empieza pausada: al emparejar el oyente suele estar junto al emisor y sonaría el acople.
  const [paused, setPaused] = useState(true);
  const pausedRef = useRef(true);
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
      // Silencio desde el inicio: se reanuda desde el oyente o desde este celular.
      s.getAudioTracks().forEach((t) => { t.enabled = !pausedRef.current; });
      streamRef.current = s;
      setStream(s);
      await keepScreenOn(true);
      setError('');
    } catch (e) {
      setError(t.sender.micError + (e as Error).message);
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
    pausedRef.current = true;
    setPaused(true);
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
      setError(t.sender.offerError + (e as Error).message);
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
      if (desc.type !== 'answer') throw new Error(t.sender.notAnswer);
      await pc.setRemoteDescription(desc);
      patch(id, { answered: true, state: pc.connectionState });
      setError('');
    } catch (e) {
      setError(t.sender.answerError + (e as Error).message);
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
        <button className="link" onClick={onBack}>{t.common.back}</button>
        <h2>{t.sender.title}</h2>
        <p className="muted">{t.sender.intro}</p>
        <button className="big" onClick={start}>{t.sender.startMic}</button>
        {error && <p className="warn">{error}</p>}
      </main>
    );
  }

  return (
    <main className="container">
      <button className="link" onClick={() => { stop(); onBack(); }}>{t.common.back}</button>
      <h2>{t.sender.active}</h2>
      <p className="small">{t.sender.micLevel}</p>
      <LevelMeter level={level} />

      {paused && (
        <p className="status wait"><strong>{t.sender.paused}</strong></p>
      )}
      <button className="big" onClick={() => setPausedAll(!paused)}>
        {paused ? t.sender.resume : t.sender.pause}
      </button>

      <button className="big" onClick={addListener}>{t.sender.addListener}</button>

      {sessions.map((s) => (
        <section key={s.id} className="card">
          <p>
            <strong>{t.sender.listenerN(s.id)}</strong> — {s.answered ? connLabel(s.state) : t.sender.waitingScan}
          </p>
          {s.answered && connTone(s.state) !== 'ok' && (
            <p className={`status ${connTone(s.state)}`}>
              {s.state === 'failed' ? t.sender.failed : t.sender.connecting}
            </p>
          )}
          {!s.answered && (
            <>
              <p className="small">{t.sender.step1}</p>
              <QrShow text={s.offerCode} />
              <CopyButton text={formatSignal(s.offerCode)} />
              <details>
                <summary className="small">{t.qr.textCode}</summary>
                <textarea readOnly rows={3} value={formatSignal(s.offerCode)} onFocus={(e) => e.currentTarget.select()} />
              </details>
              <p className="small">{t.sender.step2}</p>
              <div className="row">
                <button onClick={() => setScanFor(s.id)}>{t.sender.scanAnswer}</button>
                <button className="secondary" onClick={() => { setPasteFor(s.id); setPasteText(''); }}>
                  {t.sender.pasteAnswer}
                </button>
              </div>
            </>
          )}
          <button className="danger" onClick={() => removeListener(s.id)}>{t.sender.removeListener}</button>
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
            placeholder={t.sender.pastePlaceholder}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div className="row">
            <button onClick={() => { const id = pasteFor; setPasteFor(null); void applyAnswer(id, pasteText); }}>
              {t.common.apply}
            </button>
            <button className="secondary" onClick={() => setPasteFor(null)}>{t.common.cancel}</button>
          </div>
        </section>
      )}

      {error && <p className="warn">{error}</p>}
    </main>
  );
}
