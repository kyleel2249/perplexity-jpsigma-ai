# Multi-Agent Hub
Claude + Grok + ChatGPT + Gemini + Perplexity in one app (web + Android APK).

Architecture: Web/APK UI -> Cloudflare Worker (holds all API keys, fans out in parallel, optional synthesis) -> provider APIs. Static UI hosted on Firebase Hosting.

## 1. Deploy the API (Cloudflare)
cd worker && npm i
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put XAI_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put PERPLEXITY_API_KEY
npx wrangler secret put APP_TOKEN
npx wrangler deploy

## 2. Deploy the web app (Firebase)
npm i -g firebase-tools && firebase login
firebase init hosting   # public dir: web, SPA: no
firebase deploy
Set ALLOWED_ORIGIN in worker/wrangler.toml to your Firebase URL and redeploy the Worker.

## 3. Build the Android APK (Capacitor)
npm install
npx cap add android
npx cap sync
npx cap open android
Build the APK in Android Studio. Add web/icon-512.png (512x512) for the PWA/app icon.

## 4. Use
Open the app, go to Settings, and enter the Worker URL and APP_TOKEN. Select agents, ask questions, compare responses, and optionally synthesize them.

## Notes
Provider API keys and APP_TOKEN must be configured as Cloudflare Worker secrets; never commit them. Update model IDs in worker/wrangler.toml to currently supported models.
