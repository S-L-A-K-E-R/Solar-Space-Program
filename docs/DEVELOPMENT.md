# Developer guide

[← Back to the game showcase](../README.md) · [Documentation index](README.md)

## Local development

Requires Node.js 20+ for tests, and a modern browser. Serve the repository root over HTTP (ES modules and workers cannot reliably load from file://).

```sh
python -m http.server 8000
# visit http://localhost:8000
npm test
```

The optional 3D vessel preview loads pinned Three.js 0.170.0 from jsDelivr; the 2D trajectory map and physics do not require that dependency. WebGL 2 is required for the detail view only. No build step is required.

## Project architecture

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
- This is a vertical slice, not a finished game or an exact astronomical simulator. See [physics assumptions](PHYSICS.md).
- The map projects 3D coordinates into a 360° perspective view with near/side frustum clipping. Body paths and other active vessels' predicted positions are evaluated at preview time (other vessels have a smaller integration budget). The optional 3D ship is stylized and not an attitude-accurate rendering.
- Executing integrates the fleet again up to the chosen cursor; different sample boundaries may cause small numerical differences from preview. Unpowered/destroyed craft behavior, atmosphere, and resource models are deliberately simplified.
- The modular builder supports explicit parent/socket part graphs, mirrored placement and up to four stages. Classic count-based designs retain their original behavior. No arbitrary freeform part transform, structural stress or rigid-body flight simulation.
- Local save archive supports named slots, checkpoints and JSON export/import. Optional Google/GitHub OAuth and private Supabase cloud backups are implemented but disabled until a project is configured. Never place OAuth secrets or personal access tokens in frontend code.
- No gameplay telemetry is collected. Optional cloud authentication is used only if configured; transfers are explicit. Optional 3D CDN receives a normal asset request.

## Hosting
To host the static game, enable **Settings → Pages → Deploy from a branch → main / root**. Alternatively use a local HTTP server. The regression workflow does not deploy or change visibility.

## Licence and contributions


Solar-Space-Program is **source-available for noncommercial use**, under the [PolyForm Noncommercial 1.0.0 licence with an additional noncommercial distribution condition](../LICENSE). Play, inspect, modify, fork and share noncommercial builds and mods, while retaining the required project credit and the complete licence when redistributing covered material. Selling copies or commercial distribution requires separate prior written permission from the relevant rights holders. This is not an OSI-approved open-source licence.

Third-party data, imagery, fonts and libraries retain their own terms. See [Credits and scientific sources](../CREDITS.md) and [detailed flight asset credits](../assets/flight/CREDITS.md). This independent game is not affiliated with or endorsed by the credited space agencies.

## Data and rendering

Planet positions: [NASA/JPL approximate positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html). See physics documentation for limitations. Rendering: [Three.js](https://threejs.org/). The flight deck uses NASA, ESA/Hubble, JAXA and USGS imagery and locally bundled fonts. [Flight asset credits](../assets/flight/CREDITS.md).

Read the [scientific sources](../CREDITS.md), [physics assumptions](PHYSICS.md), [development roadmap](ROADMAP.md), and [published releases](https://github.com/S-L-A-K-E-R/Solar-Space-Program/releases) for further context.

## Contributing

When proposing a change, describe how to reproduce the issue or feature, include screenshots for visual changes where useful, and run the relevant regression tests. Keep original third-party credits and licence notices with redistributed material. Do not commit credentials or personal save data.
