import { useI18n } from '../lib/i18n';

export function LevelMeter({ level }: { level: number }) {
  const { t } = useI18n();
  return (
    <div className="meter" aria-label={t.qr.levelAria}>
      <div className="bar" style={{ width: `${Math.round(level * 100)}%` }} />
    </div>
  );
}
