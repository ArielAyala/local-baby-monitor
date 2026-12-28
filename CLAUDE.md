# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
npm run dev       # Vite dev server over HTTPS (basicSsl) so mic/camera work on the LAN
npm run build     # tsc --noEmit && vite build -> dist/ (also generates the PWA service worker)
npm run preview   # serve dist/ locally
```

- There is no test framework and no lint script. `npm run build` (which runs the TypeScript check) is the only automated verification.
- `npx tsc --noEmit` type-checks the whole project (`src/` and `vite.config.ts`); there is no single-test command because there are no tests.
- Code comments are mostly in Spanish. User-facing text is NOT written inline: every UI string lives in `src/lib/i18n.ts`, in both the `es` and `en` objects (`en` must have the same keys; the `Strings` type makes the build fail otherwise). Components read it with `useI18n()`, and non-React code (e.g. `signal.ts`) uses `getStrings()`.

## Architecture

The app is a static React PWA (no backend) that streams a baby's microphone audio peer-to-peer over WebRTC on the same WiFi network.

**Roles.** `src/App.tsx` is a mode switch: `null` (home) → `Sender` or `Listener`. Each mode is a full-screen component in `src/modes/` with an `onBack` callback; leaving a mode must close all peer connections and release media (each mode has a cleanup effect that does this).

**Signaling is manual, with no server.** There is no signaling channel. Connection setup is a copy/paste (or QR scan) handshake:
1. Sender creates an `RTCPeerConnection` per listener, adds its mic tracks, and produces an SDP **offer**.
2. Listener receives the offer, creates an **answer**, and displays it.
3. Sender applies the answer.

`src/lib/signal.ts` encodes/decodes the SDP into a compact code (~130 chars, Base32 Crockford, grouped with `formatSignal` for display). It transmits only ICE ufrag/pwd, DTLS fingerprint, SSRC and IPv4 host candidates; `decodeSignal` rebuilds a fixed SDP template: an Opus audio section (mid 0) plus a data channel section (mid 1), bundled on one transport (`max-bundle`, set in `RTC_CONFIG`). Keep the template and the binary layout in sync with each other; bump `VERSION` when the layout changes.

**Control channel.** `src/lib/control.ts` defines a negotiated `RTCDataChannel` (label `control`, id 0) on the same connection. The listener sends `set-paused`, and the sender is the source of truth: it toggles `track.enabled` on its mic track and broadcasts `state` to every listener (also on channel open, so late listeners join in the current state). `src/lib/webrtc.ts` provides `RTC_CONFIG` with **no ICE/STUN/TURN servers** (local candidates only) and `waitForIceGathering`, which blocks until gathering completes (there is no trickle ICE) so all candidates are in the code. Do not add STUN/TURN servers casually; the README treats local-only operation as intentional.

**Sender (`src/modes/Sender.tsx`)** holds one microphone `MediaStream` and a `Map<id, RTCPeerConnection>` of listeners (`pcs` ref), mirrored in React state as `SessionView[]` for rendering. Each listener has its own connection and goes through offer → answer states. Mic constraints deliberately disable echo cancellation and noise suppression.

**Listener (`src/modes/Listener.tsx`)** has a single `RTCPeerConnection` (`pcRef`). It gates the UI behind a "Start" / "Empezar" step that acquires and immediately releases a mic track. This is intentional: it makes the browser expose real IPs in ICE candidates instead of mDNS `.local` names, which often fail to resolve between phones. The listener never sends audio; incoming `ontrack` streams are attached to a `<audio>` element.

**Shared helpers:**
- `src/lib/i18n.ts`: Spanish/English strings and language choice. The choice is saved in `localStorage` (`lang`); without a saved choice it follows the browser language. The switch lives on the home screen only.
- `src/lib/audioLevel.ts` (`useAudioLevel`): AudioContext analyser that drives the `LevelMeter` for the sender.
- `src/lib/wakeLock.ts`: module-level Screen Wake Lock manager. It keeps a `wanted` flag and re-acquires on `visibilitychange`, because the browser releases the lock when the app is backgrounded. Import side effects (the `visibilitychange` listener) run at module load.
- `src/components/QrShow.tsx` (generate QR) and `QrScan.tsx` (camera + `jsqr`; iOS Safari lacks `BarcodeDetector`, so jsQR is used).

**PWA / deployment.** `vite.config.ts` uses `base: './'` so the build works under a GitHub Pages subdirectory, and `vite-plugin-pwa` (`registerType: 'autoUpdate'`) generates the service worker and manifest. The app requires HTTPS for `getUserMedia`/camera; dev uses `@vitejs/plugin-basic-ssl` for that reason.

## Constraints to keep in mind

- Browser APIs used here (WebRTC, `getUserMedia`, Wake Lock) behave differently on Android vs iOS Safari. The README's "Limitaciones" section documents known platform issues (iOS listener audio stops when the screen locks; Android background pauses the mic). Check it before changing lifecycle behavior.
- Connections do not survive a WiFi change on the sender; the UI workaround is "Remove listener" / "Quitar oyente" then "Add listener" / "Añadir oyente".
