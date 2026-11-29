# Tumble Foundry

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/afman42/best-physics-sandbox-game-20261129-pi/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/afman42/best-physics-sandbox-game-20261129-pi/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)


A little chaos, by design. Build timber bridges, steel towers and rubber-ball experiments on a cream drafting table, then let gravity and a well-placed impulse take over.

An original, self-contained desktop Canvas 2D sandbox. Its rigid-body solver, artwork, interface and oscillator sounds were written for this entry. There are no game engines, downloaded assets, runtime dependencies or network requests.

## Play

Open `game/index.html` in desktop Chrome, including with your connection offline. Or run `node serve.ts --port 8080` and visit `http://127.0.0.1:8080`. The optional server binds to localhost. Node.js 22.18 or newer is needed for the preview server and output builder; playing the game needs only Chrome.

Choose one of three editable experiments or a clean slate. Pause to assemble parts, choose their material and size, and use fixed placement for foundations. Resume to test the construction. The impulse tool can launch balls or collapse a structure. Save and load keep one bench on the device, with an in-memory fallback when browser storage is restricted. Undo keeps the last 30 edits. A bench supports 160 parts.

| Control | Action |
| --- | --- |
| 1 / 2 / 3 / 4 / 5 | Grab / block / ball / plank / ramp |
| 6 / X | Impulse / erase |
| Mouse | Place a part; use Grab to drag or throw |
| Q / E | Rotate selection or next placement by 15° |
| Shift or Place fixed | Create a permanent foundation |
| Space / period | Pause or resume / advance one physics tick |
| Delete or Backspace | Remove selection |
| Ctrl+Z or Cmd+Z | Undo |
| R / H / Escape | Reset / field guide / return to Grab |

The toolbar provides mouse alternatives. Keyboard shortcuts operate from the canvas; buttons retain their native Space behavior. The simulation pauses while a dialog is open or the window loses focus. Sound starts muted; enable it in the header.

## Physics

Circles and oriented rectangles use collision manifolds, angular impulses, coupled two-contact solving, warm starting, Coulomb friction and penetration correction. The simulation runs at 120 fixed ticks per second with 22 solver iterations. Dragging applies a spring at the grabbed local point. Density, friction and bounce vary across timber, steel and rubber.

This is a playful, bounded sandbox: velocity limits keep ordinary bodies from crossing thin planks. Arbitrary overlapping spawns and extreme constructions can still settle or tumble unpredictably. Ramps are angled rigid planks. There are no joints or triangle bodies.

## Output

Run from this repository:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The Node standard-library entrypoint copies `game/` and `screenshots/`, then writes `out/dossier.json` through the unchanged `vendor/makefun-game.ts`. It uses the kit caps: 160 KiB dossier text, four images of at most 256 KiB each, 993 game files and directories together, 48 MiB game bytes and 1,000-byte paths. The total dossier is limited to 1.5 MiB. Generated `out/` is ignored by git.

`shots.json` maps the four real Chrome screenshots to deterministic views. `?seed=1&shot=start`, `play`, `end` or `build` freezes a state produced by the same constructors and solver as normal play. Interacting resumes the ordinary workshop. No screenshot contains a substituted image or composited game state.

## Verification

```sh
node tests/physics.mjs
node tests/package.mjs
```

The numerical fixtures cover contact detection, resting contacts, an eight-second six-block tower, angular response, thin-plank tunnelling, fixed bodies, impulses and deterministic replay. Package checks verify the vendor hash, local references, four image caps, identical repeated builds and a build launched from a different working directory.

The optional real-Chrome suite needs `playwright-core` installed where Node can resolve it and its matching Chromium browser. Neither is shipped with the game:

```sh
npm install --no-save --package-lock=false playwright-core
npx playwright-core install chromium
node tests/browser.mjs
```

To recapture the four screenshots, add `SCREENSHOTS_DIR=screenshots`. The suite tests offline file loading, construction and editing, live dragging, audio nodes, saving, undo, presets, gravity, the part cap, deterministic shot states, layouts from 900×700 to 1280×900, console errors and external requests. It also reports a physics tick benchmark. Screenshots were generated at 1280×900, device scale 1. Automated geometry and scene-state checks passed; visual inspection by the coding model was unavailable because the image tool omitted image content.

See `HANDOFF.md` for the recorded build-session path and coordinator responsibilities. This repository has been prepared locally; publication, transcript bundling, make.fun checks and submission are left to the coordinator.

MIT license. The included make.fun dossier helper remains byte-identical to the kit.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zm1eyqf3&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
