# Rolled

Turns your camera roll into recaps: every week, every month, the first half of the year and the whole year.

It's a React Native project that runs on an iPhone through Expo Go. It's not on the App Store, so you run it from your own PC.

![The list of rolls, a month, the race for the fullest month, and the calendar to pick a week](docs/screens.jpg)

The photos in the screenshots and the preview are drawn by a script. They're not real photos.

## Features

- Rolls for every week, month, half year and year
- The last 4 weeks show up by themselves, and you can pick older ones from a calendar
- An AI on your own PC looks at your photos and remembers what it saw, so the next roll is faster
- The text comes from what's in your photos, when you took them and real counts
- It works in the background and sends a notification when a roll should be done
- You can edit any text with the pencil

## Privacy

- Photos don't get uploaded to the internet. No Rolled account, no tracking.
- The AI gets small copies over your PC's hotspot, only after you tap Develop. It doesn't save them.
- The app only reads your photo library. It never changes or deletes anything.
- The phone link only works on your hotspot, only lets one phone in, and closes by itself.

## Try it with sample photos

You need Windows and Node 22.15 or newer.

```
cd YearRecapApp
npm ci
npm run preview
```

Open http://localhost:8090 in your browser.

## Run it on your iPhone

1. Install Expo Go on your iPhone and sign in. Run `npx expo login` on your PC with the same account.
2. Install [Ollama](https://ollama.com) and run `ollama pull qwen3-vl:2b-instruct`. This is the AI. Without it the app still works, but the text is more basic.
3. Turn on the mobile hotspot in Windows and connect your iPhone to it.
4. In `YearRecapApp`, run `npm run phone` and scan the code with your Camera.
5. Open a week first. The whole year takes a lot longer.

Good to know:

- Without a graphics card, expect about 1.4 seconds per photo, so around 24 minutes for 1,000 photos. After that it only looks at new ones.
- Keep the app open while it sends your photos. After that you can leave.
- Keep your PC plugged in with the lid open, and turn off the hotspot's power saving.
- If you still see an old version, close Expo Go completely and scan again.

## Code

Expo and React Native, all JavaScript. Most of it is in `YearRecapApp/src`:

| File | What it does |
|---|---|
| `rolls.js` | Which rolls there are, and when they're ready |
| `story.js` | Turns photos into the parts of a recap |
| `notes.js`, `topics.js` | Writes the text |
| `chapters.js`, `halfChapters.js` | How every part looks |
| `Shelf.js`, `PickWeek.js` | The list of rolls and the calendar |

The phone link and the AI are in `YearRecapApp/scripts`.

Before you send a change, run `npm test` and `npm run lint`. If you changed `scripts` or a package, run `npm run test:phone` too. Don't add real photos.

## Limits

- Not a standalone app. It needs Expo Go, and your PC to load it.
- Only set up for iPhone, and the PC part only works on Windows
- Goes back to January of last year
- The AI is small, so it sometimes gets a photo wrong

## Credits

Fonts: Shrikhand and Gabarito, both under the SIL Open Font License. Started from the Expo template, license in `YearRecapApp/LICENSE-expo-template`.
