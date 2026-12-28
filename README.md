# Baby Monitor Local

A baby monitor over WiFi, with no server and no native apps. It is a static PWA:
one Android phone is the **sender** (listens to the baby) and other phones (iPhone, Android)
are **listeners**. Audio travels directly between phones on the same WiFi network (WebRTC).

## Development

```bash
npm install
npm run dev      # local HTTPS (basicSsl) to test on the network
npm run build    # generates dist/
```

## Versions

The version is read from `package.json` and shown at the bottom of the home screen.

```bash
npm version patch   # or minor / major: updates package.json, commits and creates the vX.Y.Z tag
git push --follow-tags
```

`npm version` requires a clean git tree. Pushing to `main` triggers the deploy.

## Deployment (GitHub Pages)

1. Push the repository to GitHub.
2. Run `npm run build` and publish `dist/` (for example with the `peaceiris/actions-gh-pages` action,
   or with the "GitHub Actions" option in Pages).
3. Open `https://<user>.github.io/<repo>/` on the phone. It must be HTTPS.
4. Add it to the home screen. After the first load it works even without internet.

## Usage

The UI labels are in Spanish, as shown in the app.

1. **Sender** (an older Android phone, next to the baby, charging): tap "Iniciar micrófono", then "Añadir oyente".
   A QR code is shown.
2. **Listener** (your phone): tap "Empezar" (grants microphone access, only for the connection) →
   "Escanear código del emisor" → shows the answer QR code.
3. **Sender**: tap "Escanear respuesta" and scan the listener's QR code. Done: the audio plays on the listener.
4. Each additional listener (your spouse) repeats steps 2 and 3 with their phone.

If the camera does not work, use "Copiar/Pegar código" (copy/paste the code).

### Pausing the listening from a listener

When the baby wakes up, tap **⏸ Pausar emisor** on any connected listener. The sender stops
sending audio to all listeners, but the connection stays alive: tap **▶ Reanudar emisor** when the baby
falls asleep again, without scanning a QR code. The sender also shows the status and has its own pause button.

Note: while paused, the microphone is still active (the system microphone indicator stays on); only silence is sent.

## Limitations

- Both phones must be on **the same WiFi network**, and the network must not have "client isolation"
  (some guest networks do).
- **iPhone as a listener**: audio stops if you lock the screen or switch apps. Keep the screen on.
- **Sender**: keep the screen on and the phone charging. Android may pause the microphone when the app is in the background.
- Without STUN/TURN servers there is no connection outside the local network (this is intentional for this use case).
- Connections are lost if the sender changes WiFi networks; use "Quitar oyente" and "Añadir oyente" to reconnect.

## Stack

Vite, React, TypeScript, `vite-plugin-pwa`, `qrcode` (QR generation), `jsqr` (QR reading), a compact Base32 connection code (no extra dependencies).
