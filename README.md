# Threshold

A first-person life simulation of the AI singularity, played in the browser. You design one person — location, occupation, circumstances, attributes, skills — and live from 2027 onward in half-year turns. Each turn presents a situation and a decision resolved tabletop-style (d20 + attribute + skill vs. a difficulty), then a choice of how to spend the rest of the period. Underneath, a world model evolves: AI capability, automation, economy, concentration of wealth, governance, stability, geopolitical tension, openness, and alignment.

Each world is seeded with hidden dispositions (pace of progress, how hard alignment turns out to be, political drift, a possible scaling wall), so runs diverge. There are 13 world endings and you can die before reaching any of them.

**This is a scenario model, not a forecast.** City ratings and world dynamics are modelling assumptions.

## Play

Open `index.html` in a desktop browser (no build step, no server). Or open the single-file bundle `dist/threshold.html`.

- Number keys `1`–`9` pick choices.
- Drag the globe to rotate it. In the character creator, click a city on the globe to select it.
- Progress autosaves to the browser's local storage.
- The seed fixes the world and every die roll: same seed + same choices = same history.

## What is real on screen

- Coastlines: Natural Earth 1:50m. Night lights: derived from GeoNames populated places (log-scaled population), not satellite imagery.
- Day/night terminator: solar declination for the in-game date and a running UTC clock (1 s = 12 simulated minutes).
- Local view: sun altitude and hour angle computed for your city's latitude and longitude from the same clock.
- Satellites: circular orbits at true 550 km scale with real shell inclinations (43°, 53°, 70°, 97.6°); they dim inside Earth's shadow. Counts are illustrative.
- Smoke, steam, rain and snow are particles under buoyancy/gravity, drag and wind.
- Later-era elements (orbital platforms, an equatorial orbital swarm, robot-built towers, frequent launches) are speculative extrapolations tied to the capability index.

## Layout

| Path | Purpose |
|---|---|
| `js/data.js` | Cities, backgrounds, attributes, skills, jobs, traits |
| `js/engine.js` | Seeded RNG, world model, checks, turn loop, save/load |
| `js/events.js` | Event library (about 60 events) |
| `js/endings.js` | World-outcome classification and epilogue writer |
| `js/globe.js`, `js/sky.js` | WebGL Earth and local-view renderers |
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

Natural Earth (public domain) via `world-atlas`; GeoNames (CC BY 4.0) via `all-the-cities`.
