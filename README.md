# Wheel of Fortune (DOS) in the browser

Play the original 1989 CGA DOS version of *Wheel of Fortune* in a web browser, on a computer or a phone. The game runs unmodified inside [js-dos](https://js-dos.com/) (DOSBox compiled to WebAssembly). This is not a remake or a source port.

**Play it here:** <https://texelec.github.io/wof-dos-web/>

> **You need your own copy of the game.** This repository and the website do not include the game files. You provide them once, and they stay on your device. They are never uploaded.

## Game files you need

Put these seven files, and nothing else, in a folder of their own named `wof`:

| File | Purpose |
| --- | --- |
| `WOF.EXE` | The game program |
| `ANSWERS.DAT` | Puzzles |
| `CHAMPS.DAT` | Returning champions list |
| `CLIST.DAT` | Champion names and winnings |
| `GIRL.DAT` | Hostess graphics |
| `VALUES.DAT` | Wheel values |
| `WHEELS.DAT` | Wheel graphics |

## Install on iPhone or iPad

1. **Copy the `wof` folder to the phone** in the **Files** app, for example to *On My iPhone*. AirDrop from a Mac, iCloud Drive, or emailing a `.zip` of the folder to yourself all work. If you use a `.zip`, tap it in Files to extract it.
2. **Open the site in Safari:** <https://texelec.github.io/wof-dos-web/>. Chrome for iPhone also works on iOS 16.4 or later, using its own **Share** button.
3. **Add it to the Home Screen:** tap **Share** (the square with an up arrow), then **Add to Home Screen**, then **Add**.
4. **Open Wheel from the Home Screen.** Home Screen apps keep their own storage, separate from Safari, so do the next step inside the installed app.
5. **Load the game files:** tap **Choose game folder**, go to the `wof` folder (don't open it), select it, and tap **Open**. The game starts once all seven files show a ✓. Folder picking needs iOS 18.4 or later. On older iOS, tap **Choose files or .zip** instead and pick a `.zip` of the `wof` folder (in Files, long-press the folder and tap **Compress**), or pick the files one at a time.
6. Pick a puzzle set with the **Puzzles** button (see [Puzzle sets](#puzzle-sets)), then tap **Play**.

The app remembers the files. Later launches go straight to the **Puzzles** and **Play** buttons, and the app works without an internet connection.

## Install on Android

1. **Copy the `wof` folder to the phone,** for example into the **Download** folder. Copy it over a USB cable from a computer, or download it from Google Drive. If you copy a `.zip`, you can keep it as is or extract it with the **Files by Google** app.
2. **Open the site in Chrome:** <https://texelec.github.io/wof-dos-web/>
3. **Install it:** tap the **Install app** button next to **Play**, then **Install**. If there's no button, tap the **⋮** menu (top right, next to the address bar), then **Add to Home screen** (or **Install app**), then **Install**, not **Create shortcut**. A shortcut opens in a Chrome tab with the address bar; the installed app doesn't. If you don't see **⋮**, you are in another app's built-in browser; open the link in Chrome itself.
4. **Open Wheel from the home screen or app drawer.**
5. **Load the game files:** tap **Choose game folder**, open the `wof` folder, and tap **Use this folder**, then **Allow**. The game starts once all seven files show a ✓. Folder picking needs Chrome 132 or later. If your phone only lets you pick single files, tap **Choose files or .zip** instead and pick a `.zip` of the folder, or pick the files one at a time; each pick adds to the ✓ list.
6. Pick a puzzle set with the **Puzzles** button, then tap **Play**.

The app remembers the files and works without an internet connection.

## Playing on a phone

Phones don't have function keys, so the page shows a keypad with the game's keys:

| Button | Use |
| --- | --- |
| **F1**, **F3**, **F5** | Answer the game's on-screen prompts (spin, buy a vowel, solve, menu choices) |
| **▲**, **▼** | Move through lists, such as picking your name from the returning champions |
| **A**–**Z** | Type names, guess letters and solve puzzles |
| **Enter** | Confirm or continue |
| **⌫** | Backspace while typing |
| **Pause** | Pauses or resumes the game |
| **Mute** | Mutes or unmutes the sound; the app remembers the setting |

Turn the phone sideways for a larger picture: the game fills the left side and the keypad moves to the right. **Forget saved game files** at the bottom of the page (portrait only) removes the stored files from the device.

## Playing on a computer

Open the site in a current version of Chrome, Edge, Firefox or Safari. Click **Choose game folder** and pick the `wof` folder (a `.zip` or the individual files also work). Pick a puzzle set and click **Play**, then click the game screen so it receives keyboard input. Use the real **F1**, **F3**, **F5**, **Enter**, letter and arrow keys.

A typical new game: press any key at the title screen. Answer **How many players?** with F1, F3 or F5. Answer **returning champ?** with F1 (yes) or F3 (no); for yes, pick your name with the up/down arrows and press Enter. Type a name if asked, then press any key to start the round.

## Puzzle sets

Before each game, the **Puzzles** button chooses the puzzles to play. Tap it to switch sets; the button disappears once the game starts.

- **Original 1989:** the puzzles in your own `ANSWERS.DAT`.
- **Updated:** 356 newer puzzles in the same nine categories, from `data/updated-puzzles.json`.

The updated puzzles were written for this project in the show's style; none are copied from past episodes. [WheelofFortuneAnswer.com](https://wheeloffortuneanswer.com/) keeps a fan archive of puzzles from the TV show, grouped by category, and served as the guide to how the show's categories have changed. The game's nine categories are built into the game files and can't be added to. So themes from the show's newer categories are folded into the closest existing ones: *Landmark* and *On the Map* answers go under **Place**, *Around the House* and *Food & Drink* under **Thing**/**Things**, and *Movie Title* and *Classic TV* under **Title**.

The game keeps track of which puzzles it has used, so you don't see repeats until a category runs out. The app saves that record for each set on the device. If you change a set's puzzles, its record starts over.

The original game picks its first puzzle before it seeds its random number generator, so on its own it always starts at the same place and works through the puzzles in the same order. The app gives the game a new random seed at each launch, in its in-memory copy of `WOF.EXE`; your file isn't changed.

To change the updated puzzles or add a new set, edit or add a JSON file in `data/`:

```json
{
  "format": "wof-puzzle-pack",
  "version": 1,
  "name": "Updated",
  "puzzles": [
    { "category": "Phrase", "answer": "Ready set go" },
    { "category": "Place", "answer": "Golden Gate Bridge" }
  ]
}
```

- **Categories:** Place, Person, Thing, Fictional Character, Phrase, Things, Title, People, Same Name.
- **Answers:** letters, spaces, apostrophes, periods and hyphens only. The board has four rows: 11 letters on the top row and 12 on each of the others. Words are placed one per row when possible and joined when needed. To set the rows yourself, add `"rows": ["", "FIRST ROW", "SECOND ROW", ""]`.
- **Size:** up to 1,054 puzzles per set.

A new file also needs an entry in `PUZZLE_SETS` in `src/puzzle-sets.js`. Run `npm test` to check that every puzzle fits the board.

## Troubleshooting

- **The page keeps asking for files:** the list on the page shows which files are still missing (•). Pick the folder again, or pick the missing files; picks add up. The names must match the table above. **Start over** clears the list.
- **No sound:** tap or click the game screen once; browsers start audio only after a tap or click. On iPhone, also check that the silent switch is off.
- **The screen turns off during play:** the app keeps the screen on while a game is running (not while paused). This needs iOS 16.4 or later, or a current Chrome on Android. Low Power Mode or battery saver can still turn the screen off.
- **The game restarted after a stray tap or swipe:** a game in progress can't be saved, so a reload starts over (your used-puzzle record is kept). The page turns off pull-to-refresh during play, and desktop and Android browsers ask before leaving; iPhone Safari doesn't ask. To get rid of the browser's address bar and its reload button, play from the Home Screen app.
- **The app still shows an old version after an update:** close and reopen it. The new version is used from the next launch.
- **Opening the downloaded `index.html` file directly doesn't work:** browsers block the emulator on `file://` pages. Use the website, or run your own copy as described below.

## Run or host your own copy

Requires [Node.js](https://nodejs.org/) 20.19 or newer.

```sh
git clone https://github.com/texelec/wof-dos-web.git
cd wof-dos-web
npm ci
npm test
npm run build
npm run preview
```

Open <http://127.0.0.1:5173/>. If the seven game files are in the project folder, the local preview server loads them automatically; the game never writes to them. Otherwise, use the file picker.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload |
| `npm run build` | Builds the static site into `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run serve:lan` | Serves `dist/` to other devices on your Wi-Fi, for quick tests. Offline mode and installing need HTTPS. |
| `npm test` | Runs the tests |

To host it yourself, upload `dist/` to any static HTTPS host. The host must serve `.wasm` files as `application/wasm`; GitHub Pages, Netlify and Cloudflare Pages all do. This repository deploys to GitHub Pages on every push to `main`, using `.github/workflows/pages.yml`.

## How it works

- `index.html` and `src/dos-player.js`: the player page. It loads the game files, stores them in the browser's IndexedDB, and starts js-dos with a fixed DOSBox configuration (CGA, 3000 cycles, PC speaker).
- `src/touch-keys.js`: the on-screen keys for phones.
- `src/answers-dat.js` and `src/puzzle-sets.js`: read and write the game's `ANSWERS.DAT` format, build the file for the chosen puzzle set, and save which puzzles the game has used. The browser copy of the game's files is discarded when the page closes, so the app saves this record itself.
- `src/dos-audio-worklet.js`: replaces the js-dos audio output. With default settings, DOSBox delivered 12–30% more samples than its declared rate, which made the stock audio buffer grow and skip. The replacement resamples at the measured input rate and keeps about 100 ms buffered. It also runs the audio context at 44.1 kHz. The DOSBox mixer uses `blocksize=512` and `prebuffer=0`.
- `src/dos-sleep-patch.js`: patches `wdosbox.js` so the emulator worker wakes itself from each sleep with a timer. Stock js-dos sends a message to the page and back for every sleep, about 12,000 per second, and Safari leaked memory on that traffic until the tab crashed after some minutes of play. Emulation speed is unchanged.
- `vite.config.js`: copies the patched js-dos files into the build, and generates the offline service worker (`sw.js`) and the local-preview file route.

## Other parts of this repository

- `remake.html`: an early, separate remake prototype with a puzzle editor. It uses its own sample puzzle pack (`data/puzzles.json`) and does not change the original game. Edits are kept in browser storage and can be exported or imported as JSON.
- `decompile/`: notes and scripts for studying `WOF.EXE` with Ghidra. See [decompile/README.md](decompile/README.md).

## License and credits

*Wheel of Fortune* is a trademark of Califon Productions, Inc. The DOS game is © 1989 GameTek/IJE, Inc. This project is unaffiliated with them and does not distribute the game.

The player is built on [js-dos](https://github.com/caiiiycuk/js-dos) and [DOSBox](https://www.dosbox.com/).