# Development roadmap

The user design is the product target; this document separates current features from upcoming work.

## 0.1: first playable slice
- [x] Earth surface facility navigation and lower toolbar; career and creative saves.
- [x] Blueprint parts, costs, radial count increments, procedural 3D preview.
- [x] Finite burns, chained manoeuvres, time scrubbing and time warp, gravity vectors, fuel and battery, approximate eclipse and direct Earth link.
- [x] Multi-vessel common-clock execution and future path previews, randomized sponsor contracts, basic research and base unlock.
- [x] Surface launch with example manoeuvres, approximate atmospheric drag, gear/chute commands and impact warnings.
- [x] Local save/import/export and regression tests.
- [ ] Browser end-to-end tests, accessibility audit, profiling.

## 0.2: flight fidelity and construction (in progress)
Implemented: live prediction and cache, rotatable orthographic map, color-coded burn segments, sampled closest approaches, two-stage separation and independent fuel, symmetry guides, larger surface camera, impact interpolation and parachute envelope. See [release notes](V0.2.md).

Remaining engineering targets:
3D flight map with pan/orbit, multi-scale rendering and GPU batching; worker caching and transferable typed arrays; higher-fidelity fleet prediction and encounter markers; exact event roots; better time-warp safety; adaptive error control; SPICE/JPL DE ephemeris and additional moons, validated flybys; relay graph with ground station visibility, energy-aware command constraints; 3D terrain, real launch site coordinates, realistic atmosphere and heat, ground physics. Add true part sockets, axial/radial mirror guides, staging, jettison, independent tanks, thrust curves, parachute safety envelopes and surface action sequences.

## 0.3: career depth (implemented vertical slice)
Implemented: named sponsors, eleven templates, cargo mass, return missions, satellite commissioning, relay routing, surface samples and lab time, journal, reputation, prerequisite tree, Moon/Mars base unlocks and recovery. See [release notes](V0.3.md).

Remaining career targets:
Narrative factions and characters, mission chains, science sample inventories and return, tourism itinerary, satellite placement and relay commissioning, perishable delivery payloads, research tree with buildings and base expansion, budget balancing and mission failures. Track each vessel's active objective and permit assignment anywhere; add crew, cargo, labs and persistent surface operations. Add proper base 3D environment, terrain and buildings.

## 0.4: persistence (local complete, cloud integration awaiting configuration)
Implemented: independent local slots, migration, checkpoints, backups, optimistic stale-tab detection, optional Supabase Google/GitHub PKCE auth, owner-only RLS migration, explicit revision-guarded cloud transfers and deletion. See [release notes and setup](V0.4.md). Remaining: provision backend, verify real OAuth and RLS isolation, self-service account deletion, true multi-tab locking, automatic sync and offline reload. No secrets in static site.

## 0.5: spacecraft engineering 2.0 (implemented vertical slice)
Modular part graph, axial and ring sockets, radial and planar symmetry, engine families, compact/standard tanks, up to four independent stages, interactive 3D assembly, selection fallback, undo/redo, real-time engineering stats and shared flight geometry. See [building guide](V0.5.md). Remaining: arbitrary branch move/rotation, lateral tanks and crossfeed, mesh collision, structural and attitude simulation, more aerodynamic fidelity, browser end-to-end tests.

## 0.6: planetary exploration (implemented vertical slice)
Eight additional moons, geographic site launch/landing guidance, atlas, regional surveys, three new contracts, procedural terrain and body-specific environments. See [release notes](V0.6.md). Remaining: precision moon ephemerides, actual terrain, terrain collision, surface traversal, physical outposts and richer atmosphere.

## 0.7: advanced space physics (implemented vertical slice)
Bounded ephemeris caching, local-error-controlled coast RK4, four atmosphere profiles, thermal dose and failure, entry telemetry, dense trajectory interpolation and hyperbolic encounter diagnostics. See [release notes](V0.7.md). Remaining: precision ephemerides, adaptive burn/entry integration, exact event roots, full thermal/structural simulation, transfer optimization and profiling.

## 0.8: mission operations (implemented vertical slice)
Full-width fleet command center, current connectivity and alerts, shared manoeuvre/deadline timeline, fixed-interval and next-event forecasts, all-fleet loss confirmation, safety-margin reforecast and transactional clock advancement. See [release notes](V0.8.md). Remaining: autonomous recovery, future resource alarms, detailed command uplink, continuous scheduled time warp, performance profiling and browser tests.

## 0.9: frontiers & infrastructure (implemented vertical slice)
Persistent site depots, three-level facilities, scheduled construction, power-limited production, cargo mass, local refuelling, landed-vessel outpost founding, atlas integration and non-mutating infrastructure forecasts. Batch relay routing, fewer redundant discovery calculations and preview redraw throttling. See [release notes](V0.9.md). Remaining: physical colony layout, surface transport, docking, industrial chains, detailed economics and profiling.

## 0.9.1: pre-1.0 stabilization
Targeted fixes to local recovery, save validation, limits, duplicate active contracts, camera input, manoeuvre editing, first-flight guide, renderer cleanup and responsive layout. See [stabilization notes](V0.9.1.md). Automated coverage expanded; browser and profiling results must be verified before release.

## 0.9.2: flight reliability and release testing
Stable-coast performance, bounded secondary previews, launch cost estimates, trainer blueprint, cross-tab stale-save protection, multi-browser smoke tests and numerical/mission regression scenarios. See [validation notes](V0.9.2.md).

## 0.9.5 — Photographic planets and moons

The flight map renders all eight planets and nine moons with spacecraft or telescope imagery, simulation-time rotation and Sun-directed lighting. [Release notes and gallery](V0.9.5.md)

## 1.0: polish and stabilization (in progress)
User feedback, end-to-end gameplay review, deeper balancing, accessibility and performance measurements. No claim of finished production readiness until tested.

## Quality gates
Unit + browser tests for save/load, launch, burns, fleet synchronization, resource exhaustion, contract reward idempotence, landing and crash detection. Compare trajectories to reference ephemerides; profile worst-case prediction and rendering on representative hardware. Keep physics independent of UI; avoid fake completion flags.

## 0.9.6 — Vessel tracking and camera refinement

Implemented: active-vessel recentering, close-up tracking during simulation, planning-view restoration, shorter focus cooldown, synchronized planetary surfaces and adaptive close-up detail. See [release notes](V0.9.6.md).
