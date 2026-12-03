# Credits and scientific sources

Solar-Space-Program (also known in earlier releases as Solar Explorers) is an independent community-oriented space simulation game maintained by [S-L-A-K-E-R](https://github.com/S-L-A-K-E-R), with contributions recorded in the [repository history](https://github.com/S-L-A-K-E-R/Solar-Space-Program/graphs/contributors).

## Planetary imagery and scientific visualization

The flight map uses imagery and observation products from space agencies, research institutions and mission teams. Their work makes the game's visual representation of the Solar System possible.

- **NASA / JPL-Caltech** — planetary and lunar observations, Blue Marble, MESSENGER, Viking, Voyager, Galileo, Cassini and Lunar Reconnaissance Orbiter products.
- **ESA / NASA Hubble Space Telescope, STScI and the OPAL team** — global cloud maps of Jupiter, Saturn, Uranus and Neptune. [OPAL archive](https://archive.stsci.edu/hlsp/opal) · [Data DOI](https://doi.org/10.17909/T9G593).
- **ISAS/JAXA and the Akatsuki UVI team** — Venus ultraviolet observations. [Dataset and citation](https://doi.org/10.17597/isas.darts/vco-00016).
- **USGS Astrogeology Science Center** — planetary and satellite mosaics, including Galilean moon products.
- **Other researchers and institutions** — individual scientists, instrument teams, universities and image processing teams are credited alongside their respective assets.

The [complete flight asset credits](assets/flight/CREDITS.md) list each of the 17 planet and moon textures, original source links, mission teams, specific credits and how the imagery was processed for the game. The globe textures are adapted for rendering; some unobserved areas are interpolated, and some colors are representational rather than natural.

## Orbital calculations and physical data

| Source | Use in the project |
| --- | --- |
| [NASA/JPL Solar System Dynamics — Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html) | Keplerian elements and rates (Table 1, 1800–2050), used for approximate planetary positions. |
| [NASA/JPL — Planetary Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html) | Reference for rounded planetary physical constants. |
| [NASA/JPL — Planetary Satellite Physical Parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) | Reference for satellite physical constants. |

The game implements its own numerical integration, simplified moon orbits, atmospheric and spacecraft models, and gameplay approximations. It does not reproduce an official agency simulator, and its trajectories are not validated for real mission planning. See [physics model and limitations](docs/PHYSICS.md).

## Third-party software and fonts

| Component | Source and licence |
| --- | --- |
| Three.js (0.170.0, optional CDN-loaded 3D renderer) | [MIT licence at r170](https://github.com/mrdoob/three.js/blob/r170/LICENSE) |
| Supabase JS (2.49.4, optional CDN-loaded cloud saves) | [MIT licence](https://github.com/supabase/supabase-js/blob/master/LICENSE) |
| Barlow Semi Condensed | [Fontsource](https://fontsource.org/fonts/barlow-semi-condensed) · [Bundled SIL OFL notice](assets/flight/barlow-semi-condensed-OFL.txt) |
| Space Mono | [Fontsource](https://fontsource.org/fonts/space-mono) · [Bundled SIL OFL notice](assets/flight/space-mono-OFL.txt) |

External components are subject to their own licences and notices; they are not relicensed by this project.

## Usage rights and independence

The project's [noncommercial software licence](LICENSE) applies to original project material, not third-party scientific data, imagery or software subject to independent rights. Publicly accessible scientific material is not necessarily public domain or available for every kind of reuse. Check the original product's credit, licence and any applicable permission requirements before redistributing assets.

Relevant source policies: [NASA media usage](https://www.nasa.gov/nasa-brand-center/images-and-media/), [ESA imagery terms](https://photolibrary.esa.int/terms-and-conditions/), [ESA/Hubble copyright](https://esahubble.org/public/copyright/), [MAST data use](https://stdatu.stsci.edu/publishing/data-use), [JAXA media usage](https://jda.jaxa.jp/service.php?lang=e), and [USGS copyright and credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits). Asset-specific terms and credit lines take precedence. This inventory documents sources and is not a certification of all downstream permissions.

Solar-Space-Program is not affiliated with, sponsored by or endorsed by NASA, ESA, JAXA, USGS, STScI or any other named institution. Agency names identify the sources, not project sponsorship.

## Credit the project

When redistributing covered project code or a modified version, retain the licence and the required attribution notice:

Required Notice: Copyright (c) 2026 S-L-A-K-E-R and respective contributors — Solar-Space-Program (https://github.com/S-L-A-K-E-R/Solar-Space-Program)

For a credit in a README or other user-facing documentation, the following format is encouraged:

> Based on [Solar-Space-Program](https://github.com/S-L-A-K-E-R/Solar-Space-Program), by S-L-A-K-E-R and respective contributors.

Preserve applicable third-party credits separately. Corrections and missing attributions are welcome via the repository's issue tracker.
