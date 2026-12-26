import { useState } from 'react';
import { Sender } from './modes/Sender';
import { Listener } from './modes/Listener';

type Mode = 'sender' | 'listener' | null;

export default function App() {
  const [mode, setMode] = useState<Mode>(null);

  if (mode === 'sender') return <Sender onBack={() => setMode(null)} />;
  if (mode === 'listener') return <Listener onBack={() => setMode(null)} />;

  return (
    <main className="container">
      <h1>Baby Monitor Local</h1>
      <p className="muted">Funciona en la misma red WiFi. Sin servidor y sin instalar nada.</p>
      <button className="big" onClick={() => setMode('sender')}>
        📱 Este celular escucha al bebé (emisor)
      </button>
      <button className="big secondary" onClick={() => setMode('listener')}>
        🎧 Este celular recibe el audio (oyente)
      </button>
      <p className="muted small">
        Requiere HTTPS (la URL de GitHub Pages sirve). Deja el emisor cargando y con pantalla encendida.
      </p>
    </main>
  );
}
