import {P} from './physics.mjs';
import {createNavball, flightPath} from './flight-ball.mjs';

const compass = ['N','NE','E','SE','S','SW','W','NW'];
const number = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
function distance(metres) {
  if (!Number.isFinite(metres)) return 'Escape';
  if (Math.abs(metres) < 1000) return number.format(Math.round(metres)) + ' m';
  if (Math.abs(metres) >= 1e9) return number.format(metres / 1e9) + ' Gm';
  if (Math.abs(metres) >= 1e7) return number.format(metres / 1e6) + ' Mm';
  return number.format(metres / 1000) + ' km';
}
export function elapsedTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole % 3600 / 60);
  if (hours >= 24) return Math.floor(hours / 24) + 'd ' + hours % 24 + 'h';
  return (hours ? hours + ':' : '') + String(minutes).padStart(2,'0') + ':' + String(whole % 60).padStart(2,'0');
}
function trackText(heading) {
  if (heading === null) return '—';
  return String(Math.round(heading) % 360).padStart(3, '0') + '° ' + compass[Math.round(heading / 45) % 8];
}

export function mountFlightHud(redraw,onPlan) {
  const flight = document.getElementById('flight');
  const elements = Object.fromEntries([...flight.querySelectorAll('[id]')].map(el => [el.id, el]));
  const keys = [...flight.querySelectorAll('[data-drawer]')];
  const drawNavball = createNavball(elements.navball);
  const stats = document.getElementById('topStats');
  const generalActions = document.querySelector('header .top-actions');
  let active = null;
  function text(id, value) {
    const el = elements[id];
    if (el.textContent !== value) el.textContent = value;
  }
  function showPanel(name, {focus = false} = {}) {
    if (name === 'plan') onPlan();
    const previous = active;
    active = name;
    for (const key of keys) {
      const open = key.dataset.drawer === active;
      key.setAttribute('aria-expanded', String(open));
      elements[key.getAttribute('aria-controls')].hidden = !open;
    }
    if (active && active !== previous) {
      if (focus) elements[active + 'Panel'].querySelector('[data-dismiss]').focus({preventScroll:true});
      redraw();
    }
    if (!active && focus) keys.find(key => key.dataset.drawer === previous)?.focus({preventScroll:true});
  }
  for (const key of keys) {
    key.addEventListener('click', () => showPanel(active === key.dataset.drawer ? null : key.dataset.drawer,{focus:true}));
  }
  flight.querySelectorAll('[data-dismiss]').forEach(key => key.addEventListener('click', () => showPanel(null, {focus:true})));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active && !flight.classList.contains('hidden') && !document.querySelector('dialog[open]')) {
      showPanel(null, {focus:true});
    }
  });

  function scene(inFlight) {
    showPanel(null);
    document.body.classList.toggle('in-flight', inFlight);
    if (inFlight) elements.hudExpedition.append(stats);
    else generalActions.before(stats);
  }
  function setCamera(visible, surface = false) {
    elements.cameraFeed.hidden = !visible;
    elements.focusShip.setAttribute('aria-pressed', String(visible));
    text('cameraTitle', surface ? 'Surface camera' : 'Vessel camera');
  }
  function setPlaying(playing) {
    const button = elements.play;
    if (button.getAttribute('aria-pressed') === String(playing)) return;
    button.setAttribute('aria-pressed', String(playing));
    button.querySelector('span').textContent = playing ? 'Pause' : 'Preview';
    button.querySelector('use').setAttribute('href','./assets/flight/icons.svg#' + (playing ? 'pause' : 'play'));
  }
  function setTransport(planning, paused, rate) {
    elements.liveTransport.hidden = planning;
    elements.planTransport.hidden = !planning;
    elements.clockMode.closest('section').dataset.mode = planning ? 'planning' : paused ? 'paused' : 'live';
    text('switchFlightMode', planning ? 'Back to flight' : 'Plan flight');
    elements.switchFlightMode.title = planning ? 'Return to the mission clock' : 'Freeze mission time and open the planning timeline';
    const action = paused ? 'Resume live flight' : 'Pause live flight';
    elements.livePlay.setAttribute('aria-label', action);
    elements.livePlay.title = action;
    elements.livePlay.querySelector('use').setAttribute('href','./assets/flight/icons.svg#' + (paused ? 'play' : 'pause'));
    for (const button of elements.liveTransport.querySelectorAll('[data-rate]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.rate) === rate));
    }
  }
  function report(full, brief = full, caution = false) {
    text('predictionStatus', full);
    text('notice', brief);
    elements.notice.dataset.tone = caution ? 'caution' : 'normal';
  }
  let lastScale;
  function setScale(metresPerPixel) {
    if (metresPerPixel === lastScale) return;
    lastScale = metresPerPixel;
    const span = metresPerPixel * 68;
    const power = 10 ** Math.floor(Math.log10(span));
    const steps = span / power;
    const metres = (steps >= 5 ? 5 : steps >= 2 ? 2 : 1) * power;
    text('mapScale', distance(metres));
    text('cameraScale', distance(metresPerPixel) + ' / px');
    const width = Math.round(metres / metresPerPixel) + 'px';
    if (elements.scaleRuler.style.width !== width) elements.scaleRuler.style.width = width;
  }
  function markBurns(nodes, start, duration) {
    const fragment = document.createDocumentFragment();
    for (const node of nodes) {
      const at = (node.start - start) / duration;
      if (at < 0 || at >= 1) continue;
      const mark = document.createElement('i');
      mark.style.left = (at * 100) + '%';
      mark.style.width = (Math.min(1 - at, node.duration / duration) * 100) + '%';
      fragment.append(mark);
    }
    elements.burnTicks.replaceChildren(fragment);
  }
  function gauge(id, amount, capacity) {
    const percent = capacity > 0 ? Math.round(P.clamp(amount / capacity, 0, 1) * 100) : 0;
    if (elements[id].value !== percent) elements[id].value = percent;
  }
  function planSummary(nodes,time) {
    const count = nodes.length;
    text('nodeCount', count + (count === 1 ? ' node' : ' nodes'));
    const next = nodes.find(n => n.start + n.duration > time);
    const action = next?.kind && next.kind !== 'burn' ? {stage:'staging',gear:'gear',chute:'chute'}[next.kind] : 'burn';
    text('nextNodeLabel', next && next.start <= time ? 'Active ' + action : 'Next ' + (next ? action : 'event'));
    text('nextNodeTime', next ? (next.start <= time ? 'Now' : 'T−' + elapsedTime(next.start - time)) : 'None scheduled');
  }
  function update({state, vessel, design, orbit, body, route, burning, cursor, limitedRate, atmosphere}) {
    const path = flightPath(state, body);
    drawNavball(path);
    const track = trackText(path.heading);
    text('trackValue', track);
    const description = 'Prograde track ' + track + ', flight-path angle ' + (path.pitch === null ? 'unavailable' : Math.round(path.pitch) + '°');
    if (elements.velocitySphere.getAttribute('aria-label') !== description) elements.velocitySphere.setAttribute('aria-label', description);
    const alt = distance(orbit.altitude).split(' ');
    text('flightAltitude', alt[0]); text('altUnit', alt[1]);
    const fast = orbit.speed >= 10000;
    text('orbitSpeed', number.format(fast ? orbit.speed / 1000 : Math.round(orbit.speed)));
    text('speedUnit', fast ? 'km/s' : 'm/s');
    text('apoValue', distance(orbit.apoapsis)); text('periValue', distance(orbit.periapsis));
    const fuel = P.totalFuel(state, design);
    text('fuelValue', number.format(Math.round(fuel)) + ' kg');
    text('chargeValue', number.format(state.energy) + ' kWh');
    gauge('fuelMeter', fuel, design.fuel); gauge('chargeMeter', state.energy, design.energy);
    text('stageTag', 'STG ' + ((state.stage || 0) + 1) + '/' + (design.stages?.length || 1));
    text('linkValue', route ? (route.length > 1 ? 'Relay link' : 'Earth link') : 'No signal');
    elements.linkValue.classList.toggle('offline', !route);
    text('engineValue', burning ? 'Engine firing' : 'Engine idle');
    elements.engineValue.classList.toggle('firing', burning);
    text('flightPhase', state.status !== 'flight' ? state.status : atmosphere ? 'Atmospheric flight' : orbit.altitude < 110000 ? 'Near surface' : 'Orbital flight');
    const mode = elements.clockMode.closest('section').dataset.mode;
    const liveLabel = limitedRate ? 'Live · ' + number.format(limitedRate) + '×' : 'Live flight';
    text('clockMode', mode === 'live' ? liveLabel : mode === 'paused' ? 'Paused' : cursor ? 'Preview time' : 'Current time');
    elements.clockMode.closest('section').classList.toggle('previewing', !!cursor);
    const iso = new Date(state.t * 1000).toISOString();
    const utc = iso.slice(0,19) + 'Z';
    if (elements.date.dateTime !== utc) elements.date.dateTime = utc;
    text('date', iso.slice(0,10) + ' · ' + iso.slice(11,19) + ' UTC');
    planSummary(mode === 'planning' ? vessel.nodes : vessel.nodes.filter(n => n.start + n.duration > state.t),state.t);
  }
  return {scene, showPanel, setCamera, setPlaying, setTransport, report, setScale, markBurns, planSummary, update, panel: () => active};
}
