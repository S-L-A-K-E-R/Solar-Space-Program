# Player handbook

[← Back to the game showcase](../README.md) · [All gameplay guides](README.md) · [Play now](https://s-l-a-k-e-r.github.io/Solar-Space-Program/)

Solar Space Program (formerly Solar Explorers) is an orbital flight and agency management sandbox inspired in part by the flight planner in CODEX Galaxy.

## Getting started

Choose Career to earn credits and unlock technology, or Creative to experiment without construction costs. The game runs in a modern browser; local play does not require an account.

## Your first mission
1. Choose contracts at Earth Space Center or select **Menu → New creative** for unlimited construction.
2. Build a reusable blueprint in the hangar or select the starter Pioneer Mk I.
3. Prepare a flight. The default surface start contains an editable example three-burn ascent for the starter rocket. Other craft and launch sites require replanning. Assisted insertion is optional and bypasses ascent at 250 km.
4. In the flight director, add a node by clicking the orange trajectory or by using Add manoeuvre. Set start time (relative to current committed time), duration, throttle, frame and angles. Local pitch 0° is radial-out, 90° tangential; yaw tilts out of the plane. Prograde/retrograde ignore the angles.
5. Prediction updates automatically after edits (or choose Recalculate in the Plan drawer). Cyan is unpowered coast; orange is the planned path. Scrub or preview at a chosen time warp to see predicted fuel, power, gravity and positions. **Execute to cursor** integrates the fleet forward, updates contracts and saves. Preview alone changes no game state. Edit the remaining nodes and repeat. On impact, landing gear and low impact speed are required.
6. Return to mission control to switch vessels; use the research office to unlock lab modules, stronger antenna configurations and a lunar base. Export a JSON backup in Menu.

## Reading the flight deck

![Flight deck showing a planned burn over Earth, the prograde navball, vessel resources and preview timeline](media/flight-deck.webp)

The navball follows the vessel's body-relative velocity. The left instrument rail opens the flight plan, vessel systems, mission targets and map settings.

Preview is a planning tool: scrubbing or playing the timeline does not commit the forecast. Execute to cursor advances the committed agency clock and fleet. Inspect your resources, predicted encounters and remaining burns before executing.

### Celestial map

Color-coded orbital guides, independent planet forecasts, a camera-responsive starfield and Solar System overview. The Orbital map list helps you select a reference world. The vessel-focus button centers the craft on first press, tracks it in close-up on second press, and restores the planning view on third press. See the [celestial map guide](CELESTIAL_MAP.md).

### Manoeuvre planning

Drag a selected burn's white diamond along its incoming trajectory to change the start time. Six colored handles adjust the burn vector; hold Shift for fine control. A dashed flight path follows the drag and the full forecast runs on release. Auto shows one orbit after the final burn or uses your selected escape horizon.

[Watch the animated manoeuvre demo](media/node_manipulation.webp) · [Full manoeuvre guide](MANOEUVRES.md)

## Exploration

![Eight planets and nine moons with photographic textures](media/planetary-globes.webp)

Select a body in Orbital map. Its surface turns with preview time, and the Sun determines its day-night boundary. The planetary atlas provides geographic launch and landing targets, regional science surveys and procedural surface environments. Some colors and missing imagery are adapted for rendering; see [asset credits](../assets/flight/CREDITS.md).

## Career and fleet management

Use contracts to finance your agency, research to unlock new capabilities, and Mission control to coordinate vessels. Surface operations, communication networks, resource depots and production have their own guides in the [game manual](README.md).

## Saving your game

Use Menu to manage named expeditions, checkpoints and JSON exports. Local browser storage is not a permanent backup; export copies periodically. Optional cloud backups require owner configuration and explicit transfers. See [save management](V0.4.md#local-archive-available-now) for the original archive controls and [developer guide](DEVELOPMENT.md) for implementation caveats.

## Gameplay demonstrations

The following animated previews are large files and may show earlier interfaces.

- [Manoeuvre node manipulation (~10 MB)](media/node_manipulation.webp)
- [Early gameplay overview (~23 MB)](media/overview_0.6.webp)

[Back to the game showcase](../README.md)
