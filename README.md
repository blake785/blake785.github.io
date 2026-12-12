# Climate Masters Diagnostic — Progressive Web App

Field-ready diagnostic tool for Climate Masters technicians.

## Features
- Model & Serial entry
- Photo of data plate
- Step-by-step interactive flowchart (select next option)
- AI-powered guidance (currently mocked — ready to connect to Field Diagnostic Bot / xAI API)
- Installable on iPhone and Android (Add to Home Screen)
- Works offline after first load

## How to use right now
1. Open `index.html` in any browser, or host the folder on any static host (Netlify, Vercel, GitHub Pages, or even a simple local server).
2. On a phone: open the URL → Share / menu → **Add to Home Screen**.
3. It launches full-screen like a native app.

## Next step (production)
Replace the `getNextStep()` function in `app.js` with a real call to:
- The existing **Field Diagnostic Bot**, or
- The xAI API with the same system prompt we already gave the bot.

No Apple Developer or Google Play account needed for this version.
