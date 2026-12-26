import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrShow({ text }: { text: string }) {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    QRCode.toDataURL(text, { errorCorrectionLevel: 'L', margin: 1, width: 320 })
      .then(setSrc)
      .catch(() => setError('El código es demasiado grande para QR. Usa copiar/pegar.'));
  }, [text]);

  if (error) return <p className="warn">{error}</p>;
  return src ? <img src={src} alt="Código QR" className="qr" /> : <p className="muted">Generando QR…</p>;
}
