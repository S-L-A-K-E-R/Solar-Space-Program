# Flight model

- SI units, Unix seconds as approximate J2000 time argument. Planet positions: [JPL Table 1](https://ssd.jpl.nasa.gov/planets/approx_pos.html), 1800–2050. Earth/Moon split uses a rough circular lunar orbit; Sun fixed and planets follow prescribed paths. Eight additional moons use simplified circular elements. Spacecraft feels all modelled bodies.
- RK4 with adaptive coast steps, conservative burn/entry/unbound steps, splitting at burn and fuel boundaries. Bound orbits clear of the surface use dynamic timescale limits. Propellant flow is T/(Isp*g0).
- Simplified solar generation, eclipse and communications. Earth, Mars, Venus and Titan use exponential atmospheres without lift; heating and thermal failure are approximate gameplay models.
- Surface collision detected at step end and refined by interpolation. Landing requires gear, solid surface and impact speed <=12 m/s. Terrain is visual, not collidable. Independent propellant stages (up to four modular stages) discard booster mass and remaining fuel. Parachutes use a simplified deployment envelope.
- Assisted insertion is a nonphysical shortcut. Long predictions report truncation; no guarantee of long-horizon precision. Preview and committed execution use different sample boundaries and may differ slightly. A shared fleet clock is enforced on successful commit.
- Tests include a 24-hour low Earth orbit, convergence comparisons, lunar flyby from a seeded post-injection state and numerical lunar touchdown/relaunch. These are regression scenarios, not validation against DE/SPICE ephemerides or real spacecraft telemetry.

## Live flight

The mission clock plays short, fully integrated fleet intervals. A worker prepares up to two intervals ahead. The map samples their positions and velocities between physics steps. Pausing, entering the planner, or saving midway through a step integrates the final fraction to the displayed time. A burn keeps its remaining duration and propellant, and each stage separation happens once.

Time warp sets the requested playback rate. The worker keeps the same gravity, burn, atmospheric and contact rules at every speed. In a dense atmosphere or with a large fleet, playback can slow to the rate the worker can sustain. The clock shows that rate beside “Live”. All airborne vessels participate, including those with hidden paths. Surface activity, contract progress and construction use the same fleet clock. A landing or loss pauses live time at contact.

The command menu holds flight time. An open background tab can continue while the browser schedules it. Freezing or closing the page saves the current mission and discards the calculated lookahead. Reopening the flight map resets live warp to 1×. A saved pause or planning session stays frozen until the player resumes.

Future: precision ephemerides, higher-fidelity atmosphere and thermal models, root-finding for events and independent orbital reference comparisons.
