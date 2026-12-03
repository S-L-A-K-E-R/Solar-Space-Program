# Player handbook

[← Back to the game showcase](../README.md) · [All gameplay guides](README.md) · [Play now](https://s-l-a-k-e-r.github.io/Solar-Space-Program/)

Solar Space Program (formerly Solar Explorers) is an orbital flight and agency management sandbox inspired in part by the flight planner in CODEX Galaxy.

## Getting started

Choose Career to earn credits and unlock technology, or Creative to experiment without construction costs. The game runs in a modern browser; local play does not require an account.

## Your first mission
1. Choose contracts at Earth Space Center or select **Menu → New creative** for unlimited construction.
2. Build a reusable blueprint in the hangar or select the starter Pioneer Mk I.
3. Prepare a flight. The default surface start contains an editable example three-burn ascent for the starter rocket. Other craft and launch sites require replanning. Assisted insertion is optional and bypasses ascent at 250 km.
4. Choose **Plan flight** on the lower-center clock to hold the fleet at its current time. Click the orange trajectory or **Add manoeuvre** to place a node. Set its start time, duration, throttle, frame and angles. In the local frame, 0° pitch points outward, 90° points along the tangent, and yaw tilts the burn out of the orbital plane.
5. Scrub the forecast to inspect the burn and its fuel cost. Choose **Back to flight** to watch the scheduled burn unfold on the mission clock, or **Execute to cursor** to advance the fleet straight to the selected time.
6. Return to mission control to switch vessels; use the research office to unlock lab modules, stronger antenna configurations and a lunar base. Export a JSON backup in Menu.

## Reading the flight deck

![Flight deck showing a planned burn over Earth, the prograde navball, vessel resources and preview timeline](media/flight-deck.webp)

The navball follows the vessel's body-relative velocity. The left instrument rail opens the flight plan, vessel systems, mission targets and map settings.

**Live flight** advances the whole fleet, including craft whose paths are hidden. The lower-center clock offers pause and **1×, 10×, 100×, 1,000× and 10,000×** warp. Scheduled burns and stage separations run automatically. A landing or loss pauses the clock for the whole fleet.

**Plan flight** holds the mission clock while you edit nodes or play the forecast. Cyan shows unpowered coast and orange shows the planned trajectory. **Execute to cursor** advances and saves the fleet at the selected time. **Back to flight** resumes from the latest committed position with your previous pause and warp settings. Opening the Plan drawer or adding a node from the map also enters planning. Flights saved before live flight was introduced reopen in the planner.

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
