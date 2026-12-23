# Little Fixes

[Open the workshop](https://giantsoup.github.io/little-fixes/)

Eighteen repairs and twenty-three short lessons, from a robot with one loose wire to a stage curtain that opens and closes. The first seven lessons cover loops, breadboard strips, continuity, voltage, LEDs, resistance and schematics. **Back** returns to any earlier step with its answer and board as you left them. After the first seven, each new repair asks for one lesson first:

| Chapter                | Repairs                                       | New ideas                                |
| ---------------------- | --------------------------------------------- | ---------------------------------------- |
| First repairs          | Robot, radio                                  | Loops, resistors, schematics             |
| 1 · Measure everything | Owl, lantern, music box                       | Branches, measuring current, dividers    |
| 2 · Expect the worst   | Torch, badges, moth, clock                    | Diodes, tolerance, sensors, transistors  |
| 3 · Time and logic     | Alarm clock, lighthouse, cookie jar, doorbell | Capacitors, the 555 timer, gates, memory |
| 4 · On your own        | Jukebox, night watch                          | Fault-finding, designing from a spec     |
| 5 · Things that move   | Dancer, train, stage curtain                  | Coils, speed in pulses, reversing        |

From the owl on, a ticket carries a test sheet. Readings write themselves in as you take them, and the ticket can be stamped once every line passes. A stamp unlocks a sandbox copy. The jukebox hides two faults that change each time you play it.

## Rain on the Glass playtest

[Try the Detailed robot repair](https://giantsoup.github.io/little-fixes/rain.html) in landscape. This link starts at the robot bench, uses a separate playtest save and remembers its own graphics preference. Return to the same link to continue. **Restart job** resets the current repair. The installed app opens the regular workshop.

Tap a **purple word with a dashed underline** in a lesson to see a definition and an example. **Dictionary** in the top bar lets you search names, abbreviations and symbols across all 23 lessons. Choose **My lessons** to review the current lesson and those you’ve completed, or select a single lesson. The dictionary is included in the offline download.

The normal workshop starts with **Simple**. Choose **Settings → Graphics → Detailed** to try the rainy workshop on your current save. A bar shows how much of the artwork has arrived. Wait for it, or play in Simple and the game switches over when it’s ready. Changing graphics retains the current circuit, probe positions and undo history. Reduce Motion skips camera travel and rain movement. Mute silences the room and tools.

Detailed mode plays a light drizzle across the workshop, bench and lessons. In Settings, choose **Music → Off**, **Soft** (default) or **Full** independently of the rain and tool sounds. The Detailed offline pack includes a 48-bar loop of [Ease into Night by HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/ease-into-night-lofi-relax-chill/), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The game crossfades the ending into the opening and uses a 24 kHz, 48 kbps stereo MP3.

For offline play, first download the game. Then choose **Save Detailed offline** and wait for **Detailed graphics ready offline**. The offline files are shared by both links in the same browser. Removing the artwork keeps the core download and saved progress. If the art is unavailable, the game falls back to Simple.

## Checking for updates

Open **Settings → Check for updates** while online. **Build** identifies the running game. **Up to date** means the online release matches it. Little Fixes checks on launch, on reconnect, and when returning after a minute away. If you’ve started playing, tap **Reload now** when you're ready. Your saved workshop stays in place.

If you downloaded the game, updates automatically include any installed Detailed pack. The current download stays playable until the replacement has been verified. If an older version has no build number, open [the current playtest](https://giantsoup.github.io/little-fixes/latest.html?rain) or [the current workshop](https://giantsoup.github.io/little-fixes/latest.html) online. For an older Home Screen install, use **Download for offline play** inside the app once and reopen it.

## Returning players

Use **Lessons** to explore the new course while keeping your workshop. **Settings → Quick practice** opens the original short tutorial. **Settings → Start fresh** resets this browser after confirmation and keeps one previous workshop locally. Export before resetting again if you need to keep more than one backup.

The dedicated `start.html` playtest link automatically starts fresh once per browser, backing up existing progress. Reopening it resumes the workshop. Use **Settings → Restore previous workshop** to recover the backup. The normal workshop URL keeps existing saves.

## Controls

Use landscape orientation on a tablet. A laptop mouse works too.

- Choose a jumper or resistor and tap two contacts. For a jumper you can also drag between contacts. The four labeled terminals above the board are connection points.
- Tap a plug to move that end or return the part to its bin. Drag the middle of a jumper to route it. Power must be off to edit.
- Drag a probe to a contact. Drag its grip to move it again, or tap the probe and then a contact. Under **Return probes**, tap **Black**, **Red** or **Both** to put leads back at the meter. Outside lessons the other probe arms automatically. Use continuity with power off and DC volts with power on. The voltage reading is red minus black.
- For current, lift one end of a lead and bridge the gap with the probes on mA. Putting the meter straight across the supply blows its virtual fuse.
- The whole board stays in view. Drag a part or probe over a hole to see its label and neighboring holes in the magnifier. Open the book in the toolbar for help.

## Take it offline

In iPad Safari use Share → Add to Home Screen and turn on Open as Web App. Start the installed app while connected. Choose Settings → Download for offline play, wait for **Ready offline**, then check the files. Before traveling, quit, switch off all networking and relaunch from the icon. Try a repair, close and reopen to check your save.

Storage belongs to the browser or installed app. Transfer progress with Settings → Export save and Import save. Keep an exported backup in Files. Clearing local data or running out of device storage can affect offline availability.

## Development

Use Node 24 or newer. Install with `npm ci`. Run `npm run dev` for the workbench. Use `npm run build` and `npm run preview` to exercise the offline inventory in a production build. Open the printed URL including the `/little-fixes/` project path.

For the full local suite install browsers with `npx playwright install chromium webkit` and run `npm run check`. The browser tests start a local production preview. Set `LF_URL` to a deployed project URL with its trailing slash to run the same tests on a release. Two multi-touch tests use Chromium's native touch injection. Test on a physical iPad as well.

Run the core gameplay flows in Detailed with `LF_DETAILED=1 npx playwright test tests/workshop.spec.ts tests/lessons.spec.ts tests/projects.spec.ts -g "all seven lessons|practice, repair|two-finger|finger drag|learn it"` after a production build. The dedicated graphics tests also check save isolation, switching, fallback and offline artwork.

GitHub Actions runs the circuit tests and TypeScript build before publishing the static output to Pages. Game content and circuit logic run locally. The optional offline download verifies a versioned file inventory before activating an update.

## Model scope

The board follows the [45 × 35 × 8.5 mm mini-board format](https://www.makerfabs.com/mini-bread-board-4-5x3-5cm.html) with [2.54 mm pitch and a 7.62 mm center span](https://www.nznelectronics.co.nz/apps/nzn/doc/solderless-breadboard-170-point/46276424138848#page=1). Each column contains two separate groups of five. Projects 11 to 15, 17 and 18 add a + rail along the top and a 0 V rail along the bottom, each joined from end to end. It keeps 17 columns so the holes stay large enough for a finger. A real board of this kind has more. The meter uses a [167 × 84 × 46 mm reference envelope](https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-117). The board, meter and gadgets have separate viewing scales to keep the holes and controls usable with fingers.

The simulator (`src/circuit.ts`) solves the whole circuit at every step. It uses ideal wires, and simple models for everything else:

- LEDs drop 2 V (blue 3 V), diodes 0.7 V, and neither changes with temperature.
- A transistor multiplies its base current by 50 and keeps 0.2 V when fully on.
- Capacitors have exactly their marked value and work either way round. The 555 runs from its textbook thresholds.
- A motor is a 100 Ω resistor and a 0.1 H coil. Its speed follows the average current, and it doesn’t generate a voltage of its own as it turns. Cutting its current with no diode beside it destroys the transistor. The curtain’s motor has diodes built in.
- Gates read under 1.5 V as no and over 3.5 V as yes. Anything between, or an input connected to nothing, is undecided and drifts.

`src/jobs.ts` holds each project's board, parts and hidden devices. `src/bench.ts` holds its test sheet and the checks behind the stamp. `src/advanced.ts` holds Lessons 8 to 23.

## Detailed artwork

The Detailed workshop is a modelled room. `art/` holds the Blender scripts that build it; the results are in `public/detailed` (downloaded only when Detailed is on). The room, the tools and the first two gadgets come together. Each later gadget is fetched the first time it’s needed, with the same loading bar. The room is path traced from the bench and the chair, then projected back onto its own geometry, so the camera can travel between them. The robot, radio, meter and parts are lit live. Once the camera settles the scene is a still picture. Only the rain (`pane.ts`) or the current in the first lesson (`sparks.ts`) keeps moving, so an idle iPad does almost no work.

To rebuild it, create a Python 3.13 environment in `art/.venv` with `bpy`, `pillow` and `numpy`, then run these from `art/`:

1. `python fetch.py` downloads the source scans.
2. `python room.py plates` renders the room. `python room.py preview shop` is a quick check.
3. `python props.py bake` and `python props.py ink` make the props and ticket drawings. `cast.py` does the same for the sixteen later gadgets.
4. `python pack.py` compresses everything into `public/detailed`. It runs `mesh.mjs` to simplify the models. Set `ERROR` lower to keep more of their shape.
5. With a preview server running, `node art/title.mjs` from the project root photographs the title screen and packs it.

After adding a character the game hasn't used before, run `art/.venv/bin/python art/fonts.py` with `fonttools` and `brotli` installed. The interface fonts are trimmed to the characters in the source. Simple graphics uses its own small renderer in `src/scene.ts`; Three.js belongs to the Detailed pack. `tests/weight.spec.ts` holds the size and idle-drawing budgets.

`src/detailed/stage.json` holds the camera and shelf positions shared by Blender and the game. Render the plates again after changing it.

Third-party notices are in the notices folder.
