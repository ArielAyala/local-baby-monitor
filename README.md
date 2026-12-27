# Baby Monitor Local

Monitor de bebé por WiFi, sin servidor y sin apps nativas. Es una PWA estática:
un celular Android es el **emisor** (escucha al bebé) y otros celulares (iPhone, Android)
son **oyentes**. El audio viaja directo entre celulares dentro de la red WiFi (WebRTC).

## Desarrollo

```bash
npm install
npm run dev      # HTTPS local (basicSsl) para probar en la red
npm run build    # genera dist/
```

## Versiones

La versión se lee de `package.json` y se muestra al pie de la pantalla principal.

```bash
npm version patch   # o minor / major: actualiza package.json, hace commit y crea el tag vX.Y.Z
git push --follow-tags
```

`npm version` requiere el árbol de git limpio. El push a `main` dispara el deploy.

## Despliegue (GitHub Pages)

1. Sube el repositorio a GitHub.
2. `npm run build` y publica `dist/` (por ejemplo con la action `peaceiris/actions-gh-pages`,
   o con la opción "GitHub Actions" de Pages).
3. Abre la URL `https://<usuario>.github.io/<repo>/` en el celular. Debe ser HTTPS.
4. Añádela a la pantalla de inicio. Tras la primera carga funciona aunque no haya internet.

## Uso

1. **Emisor** (Android viejo, junto al bebé, cargando): "Iniciar micrófono" → "Añadir oyente".
   Muestra un QR.
2. **Oyente** (tu celular): "Empezar" (acepta el micrófono, solo para la conexión) →
   "Escanear código del emisor" → muestra el QR de respuesta.
3. **Emisor**: "Escanear respuesta" con el QR del oyente. Listo: el audio suena en el oyente.
4. Cada oyente adicional (tu esposa) repite el paso 2 y 3 con su celular.

Si la cámara no funciona, usa "Copiar/Pegar código".

## Limitaciones

- Ambos celulares deben estar en **la misma red WiFi** y la red no debe tener "aislamiento de clientes"
  (algunas redes de invitados lo tienen).
- **iPhone como oyente**: el audio se corta si bloqueas la pantalla o cambias de app. Mantén la pantalla encendida.
- **Emisor**: deja la pantalla encendida y el celular cargando. Android con la app en segundo plano puede pausar el micrófono.
- Sin servidor STUN/TURN no hay conexión fuera de la red local (es intencional para este caso de uso).
- Las conexiones se pierden si el emisor cambia de WiFi; usa "Quitar oyente" y "Añadir oyente" para reconectar.

## Stack

Vite, React, TypeScript, `vite-plugin-pwa`, `qrcode` (generar QR), `jsqr` (leer QR), código compacto de conexión en Base32 (sin dependencias extra).
