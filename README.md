# Somali Translate

A Somali ↔ English audio translator built with React, Vite, Express, and ElevenLabs Dubbing. Record or upload an audio clip and receive translated audio. The app has no text-to-text translation interface or transcript captions.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
```

Add your ElevenLabs API key to `ELEVENLABS_API_KEY` in the server-only `.env` file, then start the app:

```powershell
npm run dev:all
```

Vite serves the UI at `http://localhost:5173`; the Express API runs on port `3001`. Production: run `npm run build`, then `npm start`.

## Deploy with Netlify and Render

Netlify hosts the Vite frontend; the Express API must run as a separate Node web service. The included `render.yaml` defines that API service.

1. Deploy the repository's Blueprint on Render. Set `ELEVENLABS_API_KEY` in the Render service environment, using a key with the `dubbing_write` permission. Set `FRONTEND_ORIGINS` to the exact Netlify site origin, such as `https://your-site.netlify.app`. Add any custom domain origins as comma-separated values.
2. In Netlify, set the build environment variable `VITE_API_BASE_URL` to the Render service origin, such as `https://somali-translate-api.onrender.com`, then redeploy the site.

Keep `ELEVENLABS_API_KEY` on the API service only. `VITE_API_BASE_URL` is a public URL and is bundled into the frontend at build time.

## Audio translation

The browser records up to 60 seconds or accepts an audio upload up to 25 MB. The server first transcribes the clip with ElevenLabs Scribe v2, keeping the transcript internal. Somali uses Scribe's ISO 639-3 code `som`; English uses `en`. It then creates an explicit Dubbing v1 project, using `so`/`en` as source and target language tags, waits for the translated audio, and returns it. The original speaker's voice is preserved. The API key stays on the server. Free-plan dubs include a watermark. Transcription and dubbing usage may be charged separately; creating a Dubbing Project prepays the first language dub.

The integration uses ElevenLabs' [Speech-to-Text endpoint](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) and the current [Dubbing Projects endpoint](https://elevenlabs.io/docs/api-reference/dubbing/create-project) with `model_id=dubbing_v1`. See the [Dubbing language list](https://elevenlabs.io/docs/overview/capabilities/dubbing) for supported codes.
