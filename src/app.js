import { generateCtgRecord, summarizeCtg } from './ctg.js';

const state = {
  record: generateCtgRecord({ seed: 42 }),
  visibleCount: 0,
  playing: false,
  timer: null,
};
state.visibleCount = state.record.length;

const elements = {
  playToggle: document.querySelector('#play-toggle'),
  replay: document.querySelector('#replay'),
  newSimulation: document.querySelector('#new-simulation'),
  exportCsv: document.querySelector('#export-csv'),
  metricBaseline: document.querySelector('#metric-baseline'),
  metricRange: document.querySelector('#metric-range'),
  metricToc: document.querySelector('#metric-toc'),
  metricEvents: document.querySelector('#metric-events'),
  latestFhr: document.querySelector('#latest-fhr'),
  latestToc: document.querySelector('#latest-toc'),
  chartFhr: document.querySelector('#chart-fhr'),
  chartToc: document.querySelector('#chart-toc'),
  eventsList: document.querySelector('#events-list'),
};

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

function formatTime(seconds) {
  const rounded = Math.round(seconds);
  const minutes = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function drawChart(svg, samples, config) {
  const width = 900;
  const height = config.height;
  const margin = { top: 18, right: 24, bottom: 42, left: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const durationSeconds = config.durationSeconds;
  const x = (value) => margin.left + value / durationSeconds * plotWidth;
  const y = (value) => margin.top + (1 - (value - config.min) / (config.max - config.min)) * plotHeight;
  const parts = [];

  for (const tick of config.yTicks) {
    const position = y(tick);
    parts.push(`<line x1="${margin.left}" y1="${position}" x2="${width - margin.right}" y2="${position}" class="grid-line"/>`);
    parts.push(`<text x="${margin.left - 10}" y="${position + 4}" text-anchor="end" class="axis-label">${tick}</text>`);
  }

  for (let index = 0; index <= 5; index += 1) {
    const timeSeconds = Math.round(durationSeconds * index / 5);
    const position = x(timeSeconds);
    parts.push(`<line x1="${position}" y1="${margin.top}" x2="${position}" y2="${height - margin.bottom}" class="grid-line"/>`);
    parts.push(`<text x="${position}" y="${height - 12}" text-anchor="middle" class="axis-label">${formatTime(timeSeconds)}</text>`);
  }

  const path = samples.map((sample, index) => {
    const command = index === 0 ? 'M' : 'L';
    return `${command} ${x(sample.timeSeconds).toFixed(2)} ${y(sample[config.key]).toFixed(2)}`;
  }).join(' ');

  parts.push(`<path d="${path}" fill="none" stroke="${config.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);

  const lastSample = samples.at(-1);
  parts.push(`<circle cx="${x(lastSample.timeSeconds)}" cy="${y(lastSample[config.key])}" r="4" fill="${config.color}"/>`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML = parts.join('');
}

function renderEvents(events) {
  elements.eventsList.replaceChildren();

  if (!events.length) {
    const item = document.createElement('li');
    item.className = 'empty';
    item.textContent = 'Aucun événement technique détecté sur la fenêtre visible.';
    elements.eventsList.append(item);
    return;
  }

  for (const event of [...events].reverse().slice(0, 8)) {
    const item = document.createElement('li');
    const time = document.createElement('time');
    const type = document.createElement('span');
    const duration = document.createElement('span');

    time.dateTime = `PT${event.startSeconds}S`;
    time.textContent = formatTime(event.startSeconds);
    type.className = `event-type ${event.type}`;
    type.textContent = event.type === 'acceleration' ? 'Accélération' : 'Décélération';
    duration.className = 'event-duration';
    duration.textContent = `${event.durationSeconds} s · pic ${numberFormat.format(event.peakFhr)} bpm`;
    item.append(time, type, duration);
    elements.eventsList.append(item);
  }
}

function updateControls() {
  const finished = state.visibleCount >= state.record.length;
  elements.playToggle.textContent = state.playing ? 'Pause' : finished ? 'Lire la simulation' : 'Reprendre';
  elements.playToggle.setAttribute('aria-pressed', String(state.playing));
}

function render() {
  const visibleSamples = state.record.slice(0, state.visibleCount);
  const summary = summarizeCtg(visibleSamples);
  const lastSample = visibleSamples.at(-1);
  const durationSeconds = state.record.at(-1).timeSeconds;

  elements.metricBaseline.textContent = numberFormat.format(summary.baselineFhr);
  elements.metricRange.textContent = `${numberFormat.format(summary.minFhr)} – ${numberFormat.format(summary.maxFhr)}`;
  elements.metricToc.textContent = numberFormat.format(summary.maxToc);
  elements.metricEvents.textContent = `${summary.accelerations} / ${summary.decelerations}`;
  elements.latestFhr.textContent = `${numberFormat.format(lastSample.fhr)} bpm`;
  elements.latestToc.textContent = `${numberFormat.format(lastSample.toc)} u`;

  drawChart(elements.chartFhr, visibleSamples, {
    key: 'fhr',
    min: 60,
    max: 200,
    yTicks: [60, 90, 120, 150, 180, 200],
    height: 280,
    color: '#175cd3',
    durationSeconds,
  });
  drawChart(elements.chartToc, visibleSamples, {
    key: 'toc',
    min: 0,
    max: 100,
    yTicks: [0, 25, 50, 75, 100],
    height: 200,
    color: '#dc6803',
    durationSeconds,
  });
  renderEvents(summary.events);
  updateControls();
}

function stopTimer() {
  if (state.timer !== null) clearInterval(state.timer);
  state.timer = null;
  state.playing = false;
}

function startPlayback() {
  if (state.playing) return;
  if (state.visibleCount >= state.record.length) state.visibleCount = 1;
  state.playing = true;
  state.timer = setInterval(() => {
    state.visibleCount = Math.min(state.visibleCount + 2, state.record.length);
    if (state.visibleCount >= state.record.length) stopTimer();
    render();
  }, 250);
  render();
}

function pausePlayback() {
  stopTimer();
  render();
}

elements.playToggle.addEventListener('click', () => {
  if (state.playing) pausePlayback();
  else startPlayback();
});

elements.replay.addEventListener('click', () => {
  stopTimer();
  state.visibleCount = 1;
  startPlayback();
});

elements.newSimulation.addEventListener('click', () => {
  stopTimer();
  state.record = generateCtgRecord({ seed: Math.floor(Math.random() * 1_000_000_000) });
  state.visibleCount = state.record.length;
  render();
});

elements.exportCsv.addEventListener('click', () => {
  const rows = state.record.slice(0, state.visibleCount).map((sample) => [
    sample.timeSeconds,
    sample.fhr,
    sample.toc,
  ].join(','));
  const csv = `\uFEFFtemps_secondes,fcf_bpm,activite_uterine\n${rows.join('\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ctg-simule.csv';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

render();
