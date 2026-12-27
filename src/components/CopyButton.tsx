import { useEffect, useState } from 'react';

// Copia `text` al portapapeles y muestra confirmación breve en el botón.
export function CopyButton({ text, label = '📋 Copiar código' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!copied && !failed) return;
    const t = setTimeout(() => { setCopied(false); setFailed(false); }, 2000);
    return () => clearTimeout(t);
  }, [copied, failed]);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Respaldo para navegadores sin Clipboard API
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
      {copied ? '✅ Copiado' : failed ? 'No se pudo copiar' : label}
    </button>
  );
}
