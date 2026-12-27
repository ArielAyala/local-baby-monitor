// Keeps the screen on while the app is active.
// Re-requested when returning to the tab (the browser releases it when switching apps).
let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function acquire() {
  if (!wanted || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Unsupported or denied: the app keeps working
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void acquire();
});

export async function keepScreenOn(on: boolean) {
  wanted = on;
  if (on) {
    await acquire();
  } else {
    await sentinel?.release();
    sentinel = null;
  }
}
