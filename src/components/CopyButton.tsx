import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';

// Copies `text` to the clipboard and briefly shows a confirmation on the button.
export function CopyButton({ text, label }: { text: string; label?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!copied && !failed) return;
    const timer = setTimeout(() => { setCopied(false); setFailed(false); }, 2000);
    return () => clearTimeout(timer);
  }, [copied, failed]);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for browsers without the Clipboard API
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('copy');
      }
      setCopied(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <button className="secondary" onClick={copy}>
      {copied ? t.qr.copied : failed ? t.qr.copyFailed : (label ?? t.qr.copy)}
    </button>
  );
}
