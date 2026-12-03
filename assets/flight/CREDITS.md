# Flight deck assets

## Planet and moon imagery

Each globe uses a locally bundled, equirectangular WebP. The renderer projects the map onto a sphere and applies sunlight at the selected simulation time. The release gallery shows the same renderer with a common lighting direction.

| Body | What the texture shows | Credit and original data |
| --- | --- | --- |
| Mercury | Enhanced-color global map from the MESSENGER wide-angle camera. Color differences reveal variations in the surface material. | NASA, Johns Hopkins University Applied Physics Laboratory and Carnegie Institution of Washington. [PIA17386](https://science.nasa.gov/photojournal/enhanced-color-mercury-map/) |
| Venus | Upper clouds at 365 nm from four Akatsuki UVI observations on August 3–6, 2017. | ISAS/JAXA, Akatsuki UVI team, S. Murakami and colleagues. [Level 3 data and citation](https://doi.org/10.17597/isas.darts/vco-00016) · [Orbit 56 observation list](https://data.darts.isas.jaxa.jp/pub/pds3/extras/vco_uvi_l3_v1.1/vcouvi_7008/browse/l3b/netcdf/r0056/list_365.html) |
| Earth | Blue Marble land, ocean, ice and cloud composite. | Reto Stöckli and Robert Simmon, NASA Goddard Space Flight Center. [NASA image credits](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) · [Source JPEG distributed with Three.js](https://github.com/mrdoob/three.js/blob/r160/examples/textures/land_ocean_ice_cloud_2048.jpg) |
| Mars | Viking Orbiter global mosaic. | NASA, Caltech/JPL and USGS. [JPL catalog](https://maps.jpl.nasa.gov/tmaps/mars.html) · [Viking mosaic](https://maps.jpl.nasa.gov/tmaps/pix/mar0kuu2.tif) |
| Jupiter | Cloud belts, storms and the Great Red Spot, Hubble OPAL rotation 2025a. | NASA/ESA Hubble, WFC3/UVIS and the OPAL team. [Three-filter mosaic](https://archive.stsci.edu/missions/hlsp/opal/cycle32/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2025a_f395n-f502n-f631n_v1_globalmap.tif) |
| Saturn | Atmospheric bands, Hubble OPAL rotation 2025a. | NASA/ESA Hubble, WFC3/UVIS and the OPAL team. [Three-filter mosaic](https://archive.stsci.edu/missions/hlsp/opal/cycle32/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2025a_f395n-f502n-f631n_v1_globalmap.tif) |
| Uranus | Cloud bands and the bright northern polar region, Hubble OPAL rotation 2014a. | NASA/ESA Hubble, WFC3/UVIS and the OPAL team. [Three-filter mosaic](https://archive.stsci.edu/missions/hlsp/opal/cycle22/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2014a_f467m-f547m-f658n_v1_globalmap.tif) |
| Neptune | Cloud features, Hubble OPAL rotation 2020a. | NASA/ESA Hubble, WFC3/UVIS and the OPAL team. [Three-filter mosaic](https://archive.stsci.edu/missions/hlsp/opal/cycle27/neptune/hlsp_opal_hst_wfc3-uvis_neptune-2020a_f467m-f547m-f657n_v1_globalmap.tif) |
| Moon | Lunar Reconnaissance Orbiter Camera wide-angle albedo mosaic, adapted for the 2025 CGI Moon Kit. | NASA’s Scientific Visualization Studio, Ernie Wright, and the LROC team. [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) · [2K color map](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg) · [2K distribution copy](https://github.com/MaxwellLee/physics-lab/blob/main/assets/textures/SOURCES.md#moon) |
| Phobos | Viking imagery of the cratered surface, including Stickney. | NASA, Caltech/JPL and USGS. [Viking mosaic](https://maps.jpl.nasa.gov/tmaps/pix/mar1kuu2.tif) |
| Deimos | Viking grayscale mosaic. Some regions have sparse flyby coverage. | NASA, Caltech/JPL and USGS. [Viking mosaic](https://maps.jpl.nasa.gov/tmaps/pix/mar2kuu2.tif) |
| Io | Voyager surface mosaic with Galileo color. | NASA, Caltech/JPL, USGS and David Seal. [JPL catalog](https://maps.jpl.nasa.gov/tmaps/jupiter.html) · [Color mosaic](https://maps.jpl.nasa.gov/tmaps/pix/jup1vss2.tif) |
| Europa | Voyager and Galileo SSI global grayscale mosaic, 500 m product. | NASA/JPL and USGS Astrogeology Science Center. [Source GeoTIFF](https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif) |
| Ganymede | Voyager and Galileo SSI global color mosaic, 1,435 m product. | NASA/JPL and USGS Astrogeology Science Center. [Source GeoTIFF](https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif) |
| Callisto | Voyager and Galileo SSI global grayscale mosaic, 1 km product. | NASA/JPL and USGS Astrogeology Science Center. [Source GeoTIFF](https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif) |
| Enceladus | Cassini enhanced-color mosaic of the icy crust and south polar fractures. | NASA/JPL-Caltech, Space Science Institute and Lunar and Planetary Institute. [PIA18435](https://science.nasa.gov/resource/color-map-of-enceladus-2014/) |
| Titan | Cassini ISS surface mosaic at 938 nm, assembled from 9,873 images taken through the haze. The game applies an amber display tint to the single infrared channel. | NASA/JPL-Caltech and University of Arizona. [PIA22770](https://science.nasa.gov/resource/titan-mosaic-the-surface-under-the-haze/) |

### How the observation maps were adapted

The Venus composite uses the level 3b v21 products from orbit 56 at 15:04 UTC on each of the four dates. The images were corrected for broad illumination, weighted by viewing and solar incidence angle, and blended with a nominal four-day westward cloud drift. The cream display palette represents ultraviolet brightness. Its longitudes follow the clouds. [Akatsuki UVI archive](https://darts.isas.jaxa.jp/missions/akatsuki/uvi_en.html)

The giant-planet observations come from the NASA/ESA Hubble Space Telescope’s Outer Planet Atmospheres Legacy program, led by Amy Simon (GO-13937). The Space Telescope Science Institute hosts the data and is operated by AURA under NASA contract NAS 5-26555. [OPAL archive, observing programs and papers](https://archive.stsci.edu/hlsp/opal) · [Data DOI](https://doi.org/10.17909/T9G593)

The OPAL textures use nearby measured bands to extend coverage at unseen poles. Saturn’s narrow ring-obscured strip is interpolated between adjacent latitudes. The Uranus and Neptune maps retain Hubble’s cloud patterns with reduced color contrast and a color balance sampled from the Voyager disk reconstructions by Patrick Irwin, University of Oxford and NASA. [Color reference and attribution](https://ras.ac.uk/news-and-press/research-highlights/new-images-reveal-what-neptune-and-uranus-really-look) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The three USGS Galilean-moon mosaics were downsampled and their unobserved polar edges were filled with brightness from the nearest mapped terrain. Resolution varies with the original spacecraft coverage. [USGS inventory](https://fdp.astrogeology.usgs.gov/fdp/jupiter/)

## Fonts

Barlow Semi Condensed and Space Mono are bundled from Fontsource under the SIL Open Font License. Their license and copyright notices accompany the font files. [Barlow Semi Condensed](https://fontsource.org/fonts/barlow-semi-condensed) · [Space Mono](https://fontsource.org/fonts/space-mono)
