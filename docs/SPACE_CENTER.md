# Space center campus

The default campus is now procedural low-poly Three.js with a responsive perspective
camera, directional solar lighting and real shadow maps. It reuses
the pinned Three.js version of spacecraft engineering. Facility buttons are
projected onto the scene and retain the existing agency navigation and keyboard
activation. The original SVG remains available if the library or WebGL fails.

The five facilities, runway and hangar-to-launch corridor retain their layout.
The fenced four-tank yard and solar utility compound are separate. Parking,
coastal vegetation, satellite dishes, towers, a launch gantry and runway
lights add detail. Off-world campuses retain their terrain palettes and rocks.

Eight moving vehicles and twenty-two suited personnel follow waypoint loops. Their
motion is decorative, not crew or traffic AI, and does not advance game time.

Committed game time still controls solar hour, elevation and the phase clock.
Local east, north and up solar components orient the sun and its shadows.
Twilight warmth, nighttime ambient lighting, emissive windows and runway
markers, and local point lights respond to solar elevation. Other planets use
their modeled rotation. The camera is fixed and the scene does not model
weather, seasons or civil time zones.

Pixel ratio and animation cadence are capped. Vegetation is instanced;
animation stops when the campus is hidden or the tab is inactive, and
reduced-motion mode freezes decorative activity without freezing solar updates.

## Verification

Run npm test for solar geometry, SVG fallback and waypoint interpolation.
Playwright covers keyboard navigation, simulation time, save persistence,
responsive layout and blocked-CDN fallback. Visual WebGL review remains
recommended.

## Road and landscaping polish

The 3D campus uses joined, non-overlapping road surfaces above the concrete
aprons, clear intersection markings, a central utility access road and a
separate marked hangar taxiway. The contract-office runway-facing stub is
removed. Traffic follows the revised roads, lamps sit on verges, and vegetation
is excluded from the central corridor, coastal bend and launch approach.


### Campus life and Deep Signal

The default ground view is the unselected campus overview. Returning from flight or resuming a ground session clears the facility panel; a saved flight still resumes in flight. The 3D campus uses a lower, responsive perspective camera and keeps the existing solar lighting. Pedestrian models follow short marked footpaths independently of agency time; reduced-motion mode remains supported. The research building includes a glass observatory dome. Earth has a Deep Space Antenna construction site, with a dedicated communications interface and a completed 3D dish after research. Unlock costs 60,000 CR and 30 RP after Communications research (free in creative). The station doubles the existing modeled Earth ground-link range, including the Earth leg of relay chains; it does not change spacecraft-to-spacecraft range, occlusion, or electrical power. The unlock is stored in the existing research list. SVG fallback provides the communications facility and status, but not animated 3D pedestrians or a true 3D dome.

### Coastal expansion

The 3D campus uses a wider west-to-east layout: a tall mission-control tower and low contract office to the west, the Deep Signal station north-west, assembly and launch in their original positions, and an enlarged observatory on a separate research island to the east. Two paved bridges join the island to the mainland road loops, with railings and piers. Earth uses a single ocean surface below sloped shoreline meshes, with instanced trees restricted to dry land and two distant procedural mountain ridges. Moon and Mars keep dry terrain without Earth coastline or vegetation. The SVG fallback retains its compact accessible schematic. Camera framing and projected facility labels fit the larger campus; the map remains decorative and does not change any career, launch or physics state.
