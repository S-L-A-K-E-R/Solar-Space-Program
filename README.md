# Solar Explorers

**Alpha 0.9.6 — Vessel tracking and camera refinement.**

[Play the game](https://s-l-a-k-e-r.github.io/Solar-Space-Program/) · [v0.9.6 release notes](docs/V0.9.6.md) · [Licence](LICENSE) · [Credits and scientific sources](CREDITS.md) · [Imagery credits](assets/flight/CREDITS.md)

## What's new in v0.9.6

### Flight camera and vessel tracking

- Recenter the orbital map on the active spacecraft without losing the current zoom or viewing angle.
- Press the vessel-focus control again to zoom in and follow the moving spacecraft during timeline playback and simulation. Rotate the camera freely while tracking.
- Press again to restore the previous planning view; selecting another reference body or vessel cancels tracking.
- Improved close-up framing near planetary surfaces and reduced the focus transition cooldown from 450 ms to 250 ms.

### Planetary rendering

- Keep planetary textures and lighting synchronized with camera movement and simulation time, reducing visible lag during rotation and zoom.
- Improve close-range image sharpness and adapt rendering quality to the available frame budget.
- Add regression coverage for camera tracking, close-up framing and globe rendering.

[View all changes since v0.9.5](https://github.com/S-L-A-K-E-R/Solar-Space-Program/compare/v0.9.5...main) · [All published releases](https://github.com/S-L-A-K-E-R/Solar-Space-Program/releases)

## Previous release notes

See [v0.9.5 release notes](docs/V0.9.5.md).

See [v0.9.2 validation notes](docs/V0.9.2.md).

See [v0.9.1 stability notes, test instructions and remaining release gates](docs/V0.9.1.md).

See [v0.9 release notes and infrastructure guide](docs/V0.9.md).

See [v0.8 release notes and mission control guide](docs/V0.8.md).

See [v0.7 release notes and model assumptions](docs/V0.7.md).

See [v0.6 release notes](docs/V0.6.md).

See [v0.5 release notes and building guide](docs/V0.5.md).

See [v0.4 release notes and cloud setup](docs/V0.4.md).

See [v0.3 release notes](docs/V0.3.md) for contracts, science, relay routing and surface operations.

See [version 0.2 release notes](docs/V0.2.md) for detailed features, controls and limits.

Solar Explorers is a browser game centered on planning, simulating and executing spacecraft manoeuvres, inspired by the flight planner in CODEX Galaxy. No server is needed for local play.

## Gameplay previews

### Planets and moons

![Eight planets and nine moons rendered with the flight map’s textures and lighting](docs/media/planetary-globes.webp)

Choose a body from **Orbital map** in flight. Its surface turns with preview time, and the position of the Sun sets the boundary between day and night.

### Orbital flight deck

![Flight deck showing a planned burn over Earth, the prograde navball, vessel resources and preview timeline](docs/media/flight-deck.webp)

The navball follows the vessel’s body-relative velocity. The left instrument rail opens the flight plan, vessel systems, mission targets and map settings. Use the timeline to preview a burn and **Execute to cursor** to commit it.

### Solar Explorers overview

![Solar Explorers gameplay overview](docs/media/overview_0.6.webp)

### Interactive manoeuvre planning

![Interactive manoeuvre node manipulation](docs/media/node_manipulation.webp)

## Run
Requires Node.js 20+ for tests, and a modern browser. Serve the repository root over HTTP (ES modules and workers cannot reliably load from file://).

```sh
python -m http.server 8000
# visit http://localhost:8000
npm test
```

The optional 3D vessel preview loads pinned Three.js 0.170.0 from jsDelivr; the 2D trajectory map and physics do not require that dependency. WebGL 2 is required for the detail view only. No build step is required.

## Play
1. Choose contracts at Earth Space Center or select **Menu → New creative** for unlimited construction.
2. Build a reusable blueprint in the hangar or select the starter Pioneer Mk I.
3. Prepare a flight. The default surface start contains an editable example three-burn ascent for the starter rocket. Other craft and launch sites require replanning. Assisted insertion is optional and bypasses ascent at 250 km.
4. In the flight director, add a node by clicking the orange trajectory or by using Add manoeuvre. Set start time (relative to current committed time), duration, throttle, frame and angles. Local pitch 0° is radial-out, 90° tangential; yaw tilts out of the plane. Prograde/retrograde ignore the angles.
5. Prediction updates automatically after edits (or choose Recalculate in the Plan drawer). Cyan is unpowered coast; orange is the planned path. Scrub or preview at a chosen time warp to see predicted fuel, power, gravity and positions. **Execute to cursor** integrates the fleet forward, updates contracts and saves. Preview alone changes no game state. Edit the remaining nodes and repeat. On impact, landing gear and low impact speed are required.
6. Return to mission control to switch vessels; use the research office to unlock lab modules, stronger antenna configurations and a lunar base. Export a JSON backup in Menu.

## Architecture
```
index.html / style.css   semantic UI and responsive layout
src/
  physics.mjs           SI units, planetary positions, RK4, events, resource model
  game.mjs              blueprints, fleet and legacy schema
  engineering.mjs       part catalog, socket graph and stage physics
  engineering-ui.mjs    assembly workspace and draft history
  engineering-view.mjs  interactive WebGL socket editor
  part-view.mjs         shared procedural part geometry
  archive.mjs           local expedition slots and checkpoints
  cloud.mjs             optional OAuth and versioned cloud backups
  career.mjs            mission lifecycle, discoveries and research
  network.mjs           communication relay graph
  worker.mjs            background trajectory computation
  operations.mjs        fleet schedule, alerts and atomic advancement
  operations-ui.mjs     command center and forecast controls
  infrastructure.mjs    depots, construction, production and logistics
  infrastructure-ui.mjs planetary infrastructure workspace
  map.mjs               floating-origin perspective Canvas map, trajectory picking
  ship-view.mjs         optional Three.js vessel visualization
  app.mjs               scene navigation, controls, game orchestration
tests/                  Node regression tests
docs/                   model assumptions and development roadmap
  media/                gameplay previews and documentation media
```

### Implementation notes
- This is a vertical slice, not a finished game or an exact astronomical simulator. See [physics assumptions](docs/PHYSICS.md).
- The map projects 3D coordinates into a 360° perspective view with near/side frustum clipping. Body paths and other active vessels' predicted positions are evaluated at preview time (other vessels have a smaller integration budget). The optional 3D ship is stylized and not an attitude-accurate rendering.
- Executing integrates the fleet again up to the chosen cursor; different sample boundaries may cause small numerical differences from preview. Unpowered/destroyed craft behavior, atmosphere, and resource models are deliberately simplified.
- The modular builder supports explicit parent/socket part graphs, mirrored placement and up to four stages. Classic count-based designs retain their original behavior. No arbitrary freeform part transform, structural stress or rigid-body flight simulation.
- Local save archive supports named slots, checkpoints and JSON export/import. Optional Google/GitHub OAuth and private Supabase cloud backups are implemented but disabled until a project is configured. Never place OAuth secrets or personal access tokens in frontend code.
- No gameplay telemetry is collected. Optional cloud authentication is used only if configured; transfers are explicit. Optional 3D CDN receives a normal asset request.

## Hosting
To host the static game, enable **Settings → Pages → Deploy from a branch → main / root**. Alternatively use a local HTTP server. The regression workflow does not deploy or change visibility.

## Licence and contributions

Solar-Space-Program is **source-available for noncommercial use**, under the [PolyForm Noncommercial 1.0.0 licence with an additional noncommercial distribution condition](LICENSE). Play, inspect, modify, fork and share noncommercial builds and mods, while retaining the required project credit and the complete licence when redistributing covered material. Selling copies or commercial distribution requires separate prior written permission from the relevant rights holders. This is not an OSI-approved open-source licence.

Third-party data, imagery, fonts and libraries retain their own terms. See [Credits and scientific sources](CREDITS.md) and [detailed flight asset credits](assets/flight/CREDITS.md). This independent game is not affiliated with or endorsed by the credited space agencies.

## Data
Planet positions: [NASA/JPL approximate positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html). See physics documentation for limitations. Rendering: [Three.js](https://threejs.org/). The flight deck uses NASA, ESA/Hubble, JAXA and USGS imagery and locally bundled fonts. [Flight asset credits](assets/flight/CREDITS.md).

### Celestial map
Color-coded orbital guides, independent planet forecasts, a camera-responsive starfield and Solar system overview. See [map documentation](docs/CELESTIAL_MAP.md).

### Interactive manoeuvre gizmo
Drag a selected burn’s white diamond along its incoming trajectory to change the start time. The six colored handles adjust the burn vector, with Shift for fine control. A dashed flight path follows the drag and the full forecast runs on release. Auto shows one orbit after the final burn or uses your selected escape horizon. See [manoeuvre controls](docs/MANOEUVRES.md).

### Planetary exploration
Eight additional moons, a planetary atlas, geographic launch and landing targets, regional science surveys and procedural surface environments. See [v0.6](docs/V0.6.md) for physics assumptions and controls.
