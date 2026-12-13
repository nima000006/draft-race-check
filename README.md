# Draft Race Check
A deterministic test lab for autosave races: the browser can show the latest edit while an older write has already replaced it on the server.

## Run locally
Requires Node 22.12+ (tested with Node 24).
```sh
npm ci
npm run build
npm start
```
Open http://127.0.0.1:4186. The server binds to loopback only.

1. Select **UI ignores stale responses** and **B first, then A**.
2. Choose **Queue both saves**, then **Release next write** twice. Browser stays at **B** while server ends at **A**.
3. Choose **Reload from server**. Browser now shows **A**.
4. Reset, select **Server rejects stale versions**, and repeat. The late **A** is rejected and **B** survives the reload.
5. The **A first, then B** control produces **B** with either strategy.

The two writes are separate HTTP requests. Their completion order is gated by the lab, not by arbitrary network sleeps. This teaching fixture sends predetermined strings; it is not an editor, storage service, production endpoint, or cross-device sync implementation. Sessions are memory-only; a server restart clears them. Real applications should enforce an atomic revision check at the persistence layer.

## Verify
```sh
npm test
npx playwright install chromium
npm run test:e2e
```
For a preinstalled compatible Chromium, set `CHROMIUM_PATH` before the browser tests. Tests validate both write schedules and modes across reload, isolation, bad input, keyboard controls, and 320px reflow.

## Offline preview
Open `draft-race-check-preview.html` in Chromium. It makes no network requests and substitutes a labelled browser simulation for the Node API. Regenerate with `npm run build && node scripts/build-preview.mjs`.
