# HIZEN.FINDER

Roblox public-server finder that sorts available public servers by player count.

## Deploy online with Vercel

This project uses Vercel serverless functions in the `api/` directory. GitHub Pages alone is not sufficient because it cannot run these API routes.

1. Sign in to Vercel and choose **Add New → Project**.
2. Import `xenoreaperth-ai/HIzen-RB` from GitHub.
3. Set the project root to `./` and Framework Preset to **Other**.
4. Leave Build Command and Install Command empty. Do not set a static-only output directory.
5. Deploy the project.
6. Open the assigned Vercel domain and check `/api/health`. It should return JSON with `"ok": true`.
7. Test a Roblox Place ID in the finder. Server search uses `/api/servers`; game details use `/api/game-info`.

When this repository is connected to Vercel, pushing or merging changes to `main` can trigger automatic deployments according to the Vercel project's Git settings.

## Run locally on Windows

Double-click `start.bat`, or run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\server.ps1 -OpenBrowser
```

The local server opens at `http://127.0.0.1:8787/`.

## Notes

- The app only lists public Roblox servers returned by Roblox's public API.
- Roblox may rate-limit requests or close a server before a player joins.
- The join link cannot guarantee that a server remains available after search.
