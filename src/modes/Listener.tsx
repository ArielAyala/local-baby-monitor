import { useEffect, useRef, useState } from 'react';
import { RTC_CONFIG, waitForIceGathering } from '../lib/webrtc';
import { encodeSignal, decodeSignal, formatSignal } from '../lib/signal';
import { keepScreenOn } from '../lib/wakeLock';
import { useAudioLevel } from '../lib/audioLevel';
import { connLabel } from '../lib/connState';
import { createControlChannel, parseControl, sendControl } from '../lib/control';
import { QrShow } from '../components/QrShow';
import { CopyButton } from '../components/CopyButton';
import { QrScan } from '../components/QrScan';
import { LevelMeter } from '../components/LevelMeter';
import { useI18n } from '../lib/i18n';

export function Listener({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [answerCode, setAnswerCode] = useState('');
  const [connState, setConnState] = useState('idle'); // 'idle' = sin conexión (no es un estado de RTCPeerConnection)
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [micWarning, setMicWarning] = useState('');
  const [error, setError] = useState('');
  // Control remoto: el emisor confirma el estado de pausa por el canal de datos
  const [channelOpen, setChannelOpen] = useState(false);
  const [emitterPaused, setEmitterPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);

  // AudioContext for the meter. It is created inside a tap (Start / Listen)
  // because iOS leaves it suspended if it is created outside a user gesture.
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

  // Requests the microphone and releases it immediately. This makes the browser expose
  // real IPs in the ICE candidates instead of .local names (mDNS), which sometimes
  // fail to resolve between phones. The listener does not send audio.
  // It is optional: if there is no microphone or permission is denied, it continues anyway.
  const prepare = async () => {
    unlockAudio();
    let warning = '';
    // If the device has no microphone (e.g. a desktop PC), nothing is requested:
    // the listener does not play or record through it, it is only used for the ICE step.
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    if (devices.some((d) => d.kind === 'audioinput')) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((track) => track.stop());
      } catch (e) {
        warning = t.listener.micDenied + (e as Error).message + ')';
      }
    }
    await keepScreenOn(true);
    setMicWarning(warning);
    setReady(true);
  };

  // Receives the sender's offer and generates the answer
  const handleOffer = async (code: string) => {
    setWorking(true);
    setError('');
    try {
      const offer = decodeSignal(code);
      if (offer.type !== 'offer') throw new Error(t.listener.notOffer);
      pcRef.current?.close();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      // Antes de la respuesta: la sección de datos ya viene en la oferta
      const dc = createControlChannel(pc);
      dcRef.current = dc;
      dc.onopen = () => setChannelOpen(true);
      dc.onclose = () => setChannelOpen(false);
      dc.onmessage = (e) => {
        const msg = parseControl(e.data);
        if (msg?.type === 'state') setEmitterPaused(msg.paused);
      };
      pc.ontrack = (e) => {
        const stream = e.streams[0];
        const audio = audioRef.current;
        if (!audio || !stream) return;
        audio.srcObject = stream;
        setRemote(stream);
        // May fail due to the autoplay policy: in that case a tap is requested.
        audio.play().then(() => setNeedsTap(false), () => setNeedsTap(true));
      };
      pc.onconnectionstatechange = () => setConnState(pc.connectionState);
      await pc.setRemoteDescription(offer);
      await pc.setLocalDescription(await pc.createAnswer());
      await waitForIceGathering(pc);
      setAnswerCode(encodeSignal(pc.localDescription!));
      setConnState(pc.connectionState);
    } catch (e) {
      setError(t.listener.invalidOffer + (e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  // Pide al emisor pausar o reanudar. La UI cambia cuando el emisor lo confirma.
  const requestPause = () => {
    sendControl(dcRef.current, { type: 'set-paused', paused: !emitterPaused });
  };

  const reset = () => {
    pcRef.current?.close();
    pcRef.current = null;
    dcRef.current = null;
    setChannelOpen(false);
    setEmitterPaused(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
    setRemote(null);
    setNeedsTap(false);
    setAnswerCode('');
    setConnState('idle');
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
      setError(t.listener.noAudioYet);
      return;
    }
    audio.play().then(
      () => { setNeedsTap(false); setError(''); },
      (e) => setError(t.listener.playError + (e as Error).message),
    );
  };

  if (!ready) {
    return (
      <main className="container">
        <button className="link" onClick={onBack}>{t.common.back}</button>
        <h2>{t.listener.title}</h2>
        <p className="muted">{t.listener.permission}</p>
        <button className="big" onClick={prepare}>{t.listener.start}</button>
        {error && <p className="warn">{error}</p>}
      </main>
    );
  }

  // Main message depending on the connection step
  let status: { text: string; tone: 'idle' | 'wait' | 'ok' | 'bad' };
  if (working) {
    status = { text: t.listener.generating, tone: 'wait' };
  } else if (connState === 'connected' && emitterPaused) {
    status = { text: t.listener.paused, tone: 'wait' };
  } else if (connState === 'connected') {
    status = { text: t.listener.connected, tone: 'ok' };
  } else if (connState === 'failed') {
    status = { text: t.listener.failed, tone: 'bad' };
  } else if (answerCode) {
    status = { text: t.listener.step3, tone: 'wait' };
  } else {
    status = { text: t.listener.step2, tone: 'idle' };
  }
  const hasSession = answerCode !== '' || connState !== 'idle';

  return (
    <main className="container">
      <button className="link" onClick={() => { reset(); onBack(); }}>{t.common.back}</button>
      <h2>{t.listener.title}</h2>

      <section className={`status ${working ? 'wait' : status.tone}`}>
        <strong>{status.text}</strong>
        <span className="small">{t.listener.connStatus}{connLabel(connState)}</span>
      </section>

      {/* Always mounted: the ref must exist when audio arrives */}
      <audio
        ref={audioRef}
        controls
        playsInline
        onPlaying={() => { setPlaying(true); setNeedsTap(false); }}
        onPause={() => setPlaying(false)}
      />
      {channelOpen && (
        <button className="big" onClick={requestPause}>
          {emitterPaused ? t.listener.resumeSender : t.listener.pauseSender}
        </button>
      )}
      <button className="secondary" onClick={togglePlay}>
        {playing ? t.listener.pauseHere : t.listener.listenHere}
      </button>
      {needsTap && (
        <p className="warn">{t.listener.needsTap}</p>
      )}

      {remote && (
        <section className="card">
          <p className="small">{t.listener.receivedLevel}</p>
          <LevelMeter level={level} />
          <p className="small">
            {emitterPaused
              ? t.listener.senderPaused
              : level > 0.02
                ? t.listener.soundYes
                : t.listener.soundNo}
          </p>
        </section>
      )}

      {!answerCode && !working && (
        <>
          <p className="small">{t.listener.connectTo}</p>
          <div className="row">
            <button onClick={() => setScanning(true)}>{t.listener.scan}</button>
            <button className="secondary" onClick={() => setPasting(true)}>{t.listener.paste}</button>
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
            placeholder={t.listener.pastePlaceholder}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div className="row">
            <button onClick={() => { setPasting(false); void handleOffer(pasteText); }}>{t.common.apply}</button>
            <button className="secondary" onClick={() => setPasting(false)}>{t.common.cancel}</button>
          </div>
        </section>
      )}

      {answerCode && connState !== 'connected' && (
        <section className="card">
          <p className="small">{t.listener.showQr}</p>
          <QrShow text={answerCode} />
          <CopyButton text={formatSignal(answerCode)} />
          <details>
            <summary className="small">{t.qr.textCode}</summary>
            <textarea readOnly rows={3} value={formatSignal(answerCode)} onFocus={(e) => e.currentTarget.select()} />
          </details>
        </section>
      )}

      {hasSession && (
        <button className="secondary" onClick={reset}>{t.listener.newConnection}</button>
      )}

      {micWarning && <p className="warn">{micWarning}</p>}
      {error && <p className="warn">{error}</p>}
      {playing && connState !== 'connected' && (
        <p className="small">{t.listener.playingNotConnected}</p>
      )}
    </main>
  );
}
