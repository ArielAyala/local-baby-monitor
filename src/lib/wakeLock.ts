// Mantiene la pantalla encendida mientras la app está activa.
// Se vuelve a pedir al regresar a la pestaña (el navegador lo libera al cambiar de app).
let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function acquire() {
  if (!wanted || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Sin soporte o denegado: la app sigue funcionando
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
