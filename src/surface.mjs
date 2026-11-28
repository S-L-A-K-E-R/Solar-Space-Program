// Named reference locations; gameplay facilities are fictional unless otherwise noted.
function surface(){
 const sites=[
 ['earth-kourou','Earth','Kourou',5.24,-52.77,'Equatorial coast',true],['earth-cape','Earth','Cape Canaveral',28.56,-80.57,'Coastal plain',true],['earth-equator','Earth','Equatorial test range',0,0,'Test range',true],
 ['moon-tranquility','Moon','Sea of Tranquility',.674,23.473,'Mare basalt',true],['moon-shackleton','Moon','Shackleton region',-89.0,0,'Polar highlands',false],['moon-oceanus','Moon','Oceanus Procellarum',18,-57,'Volcanic plain',true],
 ['mars-jezero','Mars','Jezero crater',18.38,77.58,'Ancient lake basin',true],['mars-elysium','Mars','Elysium Planitia',4.5,135.9,'Volcanic plain',true],['mars-olympus','Mars','Olympus Mons region',18.65,-133.8,'Volcanic highlands',false],
 ['mercury-caloris','Mercury','Caloris basin',30,162,'Impact basin',false],['venus-plain','Venus','Equatorial survey region',0,0,'Volcanic plains',false],
 ['phobos-stickney','Phobos','Stickney region',0,-49,'Cratered regolith',false],['deimos-equator','Deimos','Equatorial survey region',0,0,'Dusty regolith',false],
 ['io-equator','Io','Equatorial survey region',0,0,'Volcanic deposits',false],['europa-equator','Europa','Equatorial ice region',0,0,'Fractured ice',false],
 ['ganymede-equator','Ganymede','Equatorial survey region',0,0,'Mixed ice and rock',false],['callisto-equator','Callisto','Equatorial survey region',0,0,'Ancient craters',false],
 ['enceladus-south','Enceladus','South polar region',-80,0,'Ice fractures',false],['titan-equator','Titan','Equatorial survey region',0,0,'Hydrocarbon dunes',false]
 ].map(([id,body,name,lat,lon,biome,launch])=>({id,body,name,lat,lon,biome,launch}));
 const byId=Object.fromEntries(sites.map(s=>[s.id,s])),forBody=body=>sites.filter(s=>s.body===body),launchSites=body=>forBody(body).filter(s=>s.launch);
 const palettes={Earth:{sky:'#75a9c8',ground:'#536c52',accent:'#89936e',kind:'Temperate coast'},Moon:{sky:'#0b121b',ground:'#77787b',accent:'#aaa5a1',kind:'Airless regolith'},Mars:{sky:'#b78460',ground:'#a85c39',accent:'#d59a70',kind:'Rust-colored desert'},Mercury:{sky:'#10131b',ground:'#79706a',accent:'#9d9287',kind:'Cratered rock'},Venus:{sky:'#c5a15c',ground:'#8c6949',accent:'#b69568',kind:'Volcanic plains'},Phobos:{sky:'#0b121b',ground:'#6f6159',accent:'#a09285',kind:'Dark regolith'},Deimos:{sky:'#0b121b',ground:'#80746a',accent:'#a89a8e',kind:'Dusty rock'},Io:{sky:'#0b121b',ground:'#b6a05c',accent:'#e4c86d',kind:'Sulfur-rich volcanic terrain'},Europa:{sky:'#101823',ground:'#b0c0c7',accent:'#e4dfc7',kind:'Ice shell'},Ganymede:{sky:'#101823',ground:'#898882',accent:'#b9b6ae',kind:'Ice and rock'},Callisto:{sky:'#101823',ground:'#625d59',accent:'#a59c8d',kind:'Cratered crust'},Enceladus:{sky:'#101823',ground:'#b6cbd2',accent:'#e1f1f2',kind:'Bright ice'},Titan:{sky:'#b0864b',ground:'#8c653f',accent:'#c6a064',kind:'Dune fields'}};
 const environment=body=>palettes[body]||{sky:'#0b1521',ground:'#536477',accent:'#8394a2',kind:'No modeled surface'};
 function nearest(P,body,coords){return forBody(body).map(site=>({site,distance:P.surfaceDistance(body,coords,site)})).sort((a,b)=>a.distance-b.distance)[0]||null}
 function location(P,s){if(!s.body||!P.solid(s.body))return null;const coords=P.coordinates(s.body,s.p,s.t),near=nearest(P,s.body,coords);return {body:s.body,...coords,near}}
 function surveyKey(body,lat,lon){return 'survey-'+body+'-'+Math.min(11,Math.floor((lat+90)/15))+'-'+Math.min(23,Math.floor((lon+180)/15))}
 function survey(P,G,g,f){if(!f||f.recovered||f.state.status!=='landed'||!P.solid(f.state.body)||!f.design.lab||f.state.energy<5)throw Error('A landed laboratory with at least 5 kWh is required.');const loc=location(P,f.state),key=surveyKey(loc.body,loc.lat,loc.lon);if(g.discoveries.some(d=>d.key===key))throw Error('This region has already been surveyed.');if(g.discoveries.length>=100)throw Error('Discovery log is full.');const reward=loc.body==='Earth'?3:loc.body==='Moon'?8:loc.body==='Mars'?12:18;f.state.energy-=5;G.discovery(g,key,loc.body+' regional survey ('+loc.lat.toFixed(1)+'°, '+loc.lon.toFixed(1)+'°)',reward);return {loc,reward}}
 return {sites,byId,forBody,launchSites,environment,nearest,location,surveyKey,survey}
}
export const S=surface();
