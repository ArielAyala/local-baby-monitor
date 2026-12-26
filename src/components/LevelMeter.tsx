export function LevelMeter({ level }: { level: number }) {
  return (
    <div className="meter" aria-label="Nivel de audio">
      <div className="bar" style={{ width: `${Math.round(level * 100)}%` }} />
    </div>
  );
}
