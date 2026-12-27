import { useEffect, useState } from 'react';

// Devuelve el nivel de audio (0..1) de un MediaStream, para ver que el audio está llegando.
// Si se pasa un AudioContext ya creado (p. ej. dentro de un toque, para que iOS lo deje
// correr), se reutiliza y no se cierra aquí.
export function useAudioLevel(stream: MediaStream | null, sharedCtx: AudioContext | null = null): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!stream) {
      setLevel(0);
      return;
    }
    const ownsCtx = !sharedCtx;
    const ctx = sharedCtx ?? new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    let raf = 0;

    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) {
        const x = (v - 128) / 128;
        sum += x * x;
      }
      setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      if (ownsCtx) void ctx.close();
    };
  }, [stream, sharedCtx]);

  return level;
}
