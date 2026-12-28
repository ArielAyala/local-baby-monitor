import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useI18n } from '../lib/i18n';

export function QrShow({ text }: { text: string }) {
  const { t } = useI18n();
  const [src, setSrc] = useState('');
  const [tooLarge, setTooLarge] = useState(false);

  useEffect(() => {
    setTooLarge(false);
    QRCode.toDataURL(text, { errorCorrectionLevel: 'L', margin: 1, width: 320 })
      .then(setSrc)
      .catch(() => setTooLarge(true));
  }, [text]);

  if (tooLarge) return <p className="warn">{t.qr.tooLarge}</p>;
  return src ? <img src={src} alt={t.qr.alt} className="qr" /> : <p className="muted">{t.qr.generating}</p>;
}
