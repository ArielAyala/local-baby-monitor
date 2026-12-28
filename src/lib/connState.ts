import { getStrings } from './i18n';

// Translates the RTCPeerConnection state into clear text for the user.
export type ConnTone = 'idle' | 'wait' | 'ok' | 'bad';

// 'idle' is the value used before any connection exists (not a translated string).
export function connLabel(state: string): string {
  const c = getStrings().conn;
  return (c as Record<string, string>)[state] ?? state;
}

export function connTone(state: string): ConnTone {
  if (state === 'connected') return 'ok';
  if (state === 'failed') return 'bad';
  if (state === 'connecting' || state === 'new' || state === 'disconnected') return 'wait';
  return 'idle';
}
