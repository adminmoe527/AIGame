# Threshold

A first-person life simulation of the AI singularity, played in the browser. You design one person — location, occupation, circumstances, attributes, skills — and live from 2027 onward in half-year turns. You walk a 3D district generated for your city, go to the person each situation involves and talk to them; decisions are resolved tabletop-style (d20 + attribute + skill vs. a difficulty). You then walk to a place (workplace, learning centre, café, clinic, exchange, civic hall, transit, home) to spend the rest of the period. Underneath, a world model evolves: AI capability, automation, economy, concentration of wealth, governance, stability, geopolitical tension, openness, and alignment.

Each world is seeded with hidden dispositions (pace of progress, how hard alignment turns out to be, political drift, a possible scaling wall), so runs diverge. There are 14 endings and you can die before reaching any of them.

**This is a scenario model, not a forecast.** City ratings and world dynamics are modelling assumptions.

## The thread

A four-part storyline runs through the eras about mediated reality and awareness: a city nudged into the same sentences, a perception layer (the Veil) that edits what you see, a machine asking what it is like to be aware, and a final question about whether the world is rendered. It is framed through contemplative practice rather than any one religion. It adds a fourteenth ending.

## Play

Open `index.html` in a desktop browser (no build step, no server). Or open the single-file bundle `dist/threshold.html`.

- `W` `A` `S` `D` move, click and move the mouse to look (arrow keys also turn), `Shift` runs, `E` interacts, `F` opens every half-year option without walking.
- Number keys `1`–`9` pick choices, `Enter` continues. Passers-by and service robots can be spoken to.
- Conversations are multi-turn: ask the person questions before you decide (some answers open follow-ups), and once per situation attempt to read them; success adds Insight +2 to the roll that follows. Passers-by answer questions too.
- **Text mode** (top right) switches to the original no-3D interface; it is also the automatic fallback without WebGL.
- **Sound** (top right) toggles the generated ambient audio.
- Drag the globe to rotate it. In the character creator, click a city on the globe to select it.
- Progress autosaves to the browser's local storage.
- The seed fixes the world and every die roll: same seed + same choices = same history.

## What is real on screen

- Coastlines: Natural Earth 1:50m. Night lights: derived from GeoNames populated places (log-scaled population), not satellite imagery.
- Day/night terminator: solar declination for the in-game date and a running UTC clock (1 s = 12 simulated minutes).
- 3D district: sun altitude and azimuth computed for your city's latitude and longitude from the same clock (1 s = 3 simulated minutes in play), driving light colour, shadows and sky. The district layout itself is procedural, not a map of the real city.
- Satellites: circular orbits at true 550 km scale with real shell inclinations (43°, 53°, 70°, 97.6°); they dim inside Earth's shadow. Counts are illustrative.
- Mains hum in the soundscape is 50 Hz or 60 Hz according to the country's grid.
- What you see in the street follows the world model: human-driven cars give way to driverless ones, service robots and drones multiply with automation, cameras appear where civil liberties are low, fires and smoke where stability fails, lights go out in a blackout.
- Later-era elements (orbital platforms, a geostationary-belt swarm, machine-built towers, frequent launches) are speculative extrapolations tied to the capability index.

## Layout

| Path | Purpose |
|---|---|
| `js/data.js` | Cities, backgrounds, attributes, skills, jobs, traits |
| `js/engine.js` | Seeded RNG, world model, checks, turn loop, save/load |
| `js/events.js` | Event library (about 60 events) |
| `js/endings.js` | World-outcome classification and epilogue writer |
| `js/globe.js` | WebGL Earth |
| `js/world3d.js` | First-person 3D district (three.js r128, vendored in `vendor/`) |
| `js/scenes.js` | Where each situation happens, who it is with, their opening line; street chatter |
| `js/talk.js` | What you can ask each person, with follow-ups; street conversations |
| `js/play3d.js` | Walk / talk / choose controller for 3D mode |
| `js/audio.js` | Generated ambient sound and cues (Web Audio) |
| `js/ui.js`, `css/style.css` | Interface |
| `js/earthdata.js` | Generated land/lights texture (`tools/build-earth.js`) |
| `tools/build.js` | Bundles everything into `dist/threshold.html` |
| `test/sim.js` | Headless Monte Carlo: plays N random games, checks for crashes/bad text, prints outcome distributions |

```bash
node test/sim.js 3000
```

```bash
node tools/build.js
```

## Data credits

Natural Earth (public domain) via `world-atlas`; GeoNames (CC BY 4.0) via `all-the-cities`; three.js (MIT).
