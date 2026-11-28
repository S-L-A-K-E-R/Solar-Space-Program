# Space center campus

The surface center now uses a responsive, dependency-free SVG campus. Five distinct
facilities have architectural shapes, paved aprons, roads, a marked runway, a launch
tower and a landscaped Earth coast. Native facility buttons retain the existing
navigation and keyboard activation. Hover or focus outlines a building and boosts
its window illumination; the current facility has a persistent outline. The
Space center navigation button opens an unobstructed campus overview.

## Simulation lighting

The shared, committed `game.time` drives the scene. The base reference location
is the first available launch site for its current body (Earth: Kourou; Moon:
Sea of Tranquility; Mars: Jezero). The launch-site selector remains independent.
The local surface normal and vector toward the Sun use the same ephemeris and
rotation as the existing physics engine. Local solar time comes from the solar
hour angle; elevation controls ground and building brightness, sunset warmth,
shadow direction and nighttime lamps. The phase readout follows dawn, morning,
noon, afternoon, evening, getting late and complete night. Other planets use
their modeled rotation and terrain palette; the model does not add axial tilt,
weather, seasonal sky scattering or civil time zones.

The clock updates on committed time changes and after loading a save or changing
bases. Prediction previews do not advance the center; the Advance time button
opens the existing fleet/surface time control. No real-time animation advances
the simulation in the background. Reduced-motion preferences disable transitions.

## Verification

`npm test` covers solar geometry, phases, lamps and clock wrapping.
The Playwright suite includes facility keyboard navigation, time advancement,
reload persistence and responsive campus checks.

## Campus layout polish

The assembly hangar is now on the lower industrial apron, adjacent to the rollout route to the launch complex and the runway taxiway. The four propellant tanks have a dedicated fenced service compound off the rollout road; the former tank location is a utilities yard with solar panels. Added planted groves, parking bays, service vehicles, lamp posts, coastal detail and terrain shading. Off-world campuses show mineral scatter instead of Earth vegetation, but retain their technical infrastructure. These decorative facilities do not change simulation mechanics.
