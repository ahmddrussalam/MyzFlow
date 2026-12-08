# MyzFlow promo video (Remotion)

A ~90-second ad for MyzFlow, edited in code with [Remotion](https://www.remotion.dev): kinetic titles, a moving camera over real screen footage, karaoke subtitles, whip transitions, music ducking.

**The video follows the voice-over.** Every scene is exactly as long as its ElevenLabs audio, so the picture never runs ahead of or behind the narration.

## Workflow

```powershell
cd promo
npm install
```

1. **Narration.** Open [NARASI.md](NARASI.md) and generate the voice with ElevenLabs **v3**. The text carries v3 `[audio tags]`, which are stripped from the subtitles.
   - Either one file per scene, saved as `public/voice/01-hook.mp3`, `02-intro.mp3`, …
   - Or everything in one go, saved as `public/voice/full.mp3`. It is split automatically at the pauses.
2. **Music (optional).** Save it as `public/music.mp3`. It plays quietly and dips further while the voice speaks.
3. **Preview** in the browser with `npm run studio`.
4. **Render** with `npm run render`. The result is `out/myzflow-promo.mp4`.

Without voice files the timeline is estimated, which is good for a preview.

**Doing the voice-over by hand (ElevenLabs + CapCut):** [TRANSKRIP.md](TRANSKRIP.md) lists every sentence with its exact `[start – end]` time in the rendered video. The times come from the same function that draws the subtitles. Use `TRANSKRIP.txt` to copy the text and `TRANSKRIP.srt` as a placement guide in CapCut.

**Changing the words:** edit `src/narration.ts`, then run `npm run prepare-timeline`. That rewrites `NARASI.md` and the timeline.

**New screen footage**, e.g. after the app's UI changes: with the app running (`npm run dev` in the repo root), run `npm run footage`. It records clean clips of every app scene into `public/footage/main.mp4`.

## Background music

Pick a track that meets all of these:

- **Instrumental only**, so no vocals clash with the narration.
- **Bright and upbeat**: modern pop, light future bass, "tech / corporate upbeat".
- **105–125 BPM.**
- A clear lift or drop about **9–10 s in**, where the logo reveals.

Use royalty-free sources that allow YouTube, Instagram, TikTok and LinkedIn:

| Source | Cost | Search for | Note |
|---|---|---|---|
| [YouTube Audio Library](https://studio.youtube.com) (YouTube Studio → Audio Library) | Free | Genre *Pop* or *Dance & Electronic*, mood *Bright* or *Happy*, no vocals | Check whether the track requires attribution |
| [Pixabay Music](https://pixabay.com/music/) | Free, no attribution | `upbeat corporate`, `tech startup`, `inspiring pop`, `upbeat lofi` | Easiest licensing |
| [Uppbeat](https://uppbeat.io) | Free tier | `upbeat`, `tech`, `positive` | The free tier asks for a credit line in the description |
| [Mixkit](https://mixkit.co/free-stock-music/) | Free | `corporate`, `pop`, `technology` | Short loops work fine; the video loops the music |

Avoid popular songs (pop hits, viral TikTok sounds). Platforms mute or claim the video, and it looks unprofessional in a portfolio.

---

© 2026 m7ynzla
