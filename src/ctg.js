const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;
const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function pulse(timeSeconds, center, width) {
  const distance = (timeSeconds - center) / width;
  return Math.exp(-0.5 * distance * distance);
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = state + 0x6D2B79F5 | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function generateCtgRecord({
  durationMinutes = 20,
  sampleIntervalSeconds = 5,
  seed = 42,
  baselineFhr = 140,
} = {}) {
  if (durationMinutes <= 0 || sampleIntervalSeconds <= 0) {
    throw new Error('La durée et l’intervalle d’échantillonnage doivent être positifs.');
  }

  const random = mulberry32(seed);
  const sampleCount = Math.floor(durationMinutes * 60 / sampleIntervalSeconds) + 1;
  const samples = [];

  for (let index = 0; index < sampleCount; index += 1) {
    const timeSeconds = index * sampleIntervalSeconds;
    const baselineWave = 3 * Math.sin(timeSeconds / 90) + 2 * Math.sin(timeSeconds / 37);
    const acceleration = 20 * pulse(timeSeconds, 300, 35) + 14 * pulse(timeSeconds, 720, 45);
    const deceleration = 22 * pulse(timeSeconds, 900, 30);
    const noise = (random() - 0.5) * 4;
    const fhr = clamp(baselineFhr + baselineWave + acceleration - deceleration + noise, 60, 200);
    const contractionCycle = timeSeconds % 240;
    const contraction = contractionCycle < 60
      ? 80 * Math.sin(Math.PI * contractionCycle / 60) ** 2
      : 0;
    const toc = clamp(contraction + random() * 2, 0, 100);

    samples.push({
      timeSeconds,
      fhr: round1(fhr),
      toc: round1(toc),
    });
  }

  return samples;
}

export function detectEvents(samples, baselineFhr = median(samples.map((sample) => sample.fhr))) {
  if (!samples.length) return [];

  const events = [];
  let current = null;

  const finalize = () => {
    if (!current) return;
    const durationSeconds = current.lastActiveSeconds - current.startSeconds;
    if (durationSeconds >= 15) {
      events.push({
        type: current.type,
        startSeconds: current.startSeconds,
        endSeconds: current.lastActiveSeconds,
        durationSeconds,
        peakFhr: current.peakFhr,
      });
    }
    current = null;
  };

  for (const sample of samples) {
    const delta = sample.fhr - baselineFhr;

    if (!current) {
      if (delta >= 15) {
        current = {
          type: 'acceleration',
          startSeconds: sample.timeSeconds,
          lastActiveSeconds: sample.timeSeconds,
          peakFhr: sample.fhr,
        };
      } else if (delta <= -15) {
        current = {
          type: 'deceleration',
          startSeconds: sample.timeSeconds,
          lastActiveSeconds: sample.timeSeconds,
          peakFhr: sample.fhr,
        };
      }
      continue;
    }

    const active = current.type === 'acceleration' ? delta >= 10 : delta <= -10;
    if (!active) {
      finalize();
      continue;
    }

    current.lastActiveSeconds = sample.timeSeconds;
    current.peakFhr = current.type === 'acceleration'
      ? Math.max(current.peakFhr, sample.fhr)
      : Math.min(current.peakFhr, sample.fhr);
  }

  finalize();
  return events;
}

export function summarizeCtg(samples) {
  if (!samples.length) throw new Error('Au moins un échantillon est requis.');

  const fhrValues = samples.map((sample) => sample.fhr);
  const tocValues = samples.map((sample) => sample.toc);
  const baselineFhr = median(fhrValues);
  const events = detectEvents(samples, baselineFhr);

  return {
    baselineFhr: round1(baselineFhr),
    meanFhr: round1(average(fhrValues)),
    minFhr: round1(Math.min(...fhrValues)),
    maxFhr: round1(Math.max(...fhrValues)),
    maxToc: round1(Math.max(...tocValues)),
    accelerations: events.filter((event) => event.type === 'acceleration').length,
    decelerations: events.filter((event) => event.type === 'deceleration').length,
    events,
  };
}
