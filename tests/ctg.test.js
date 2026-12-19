import test from 'node:test';
import assert from 'node:assert/strict';
import { detectEvents, generateCtgRecord, summarizeCtg } from '../src/ctg.js';

test('la génération est déterministe pour une même graine', () => {
  const options = { seed: 123, durationMinutes: 1, sampleIntervalSeconds: 5 };
  const first = generateCtgRecord(options);
  const second = generateCtgRecord(options);

  assert.deepEqual(first, second);
  assert.equal(first.length, 13);
});

test('les échantillons respectent les plages techniques', () => {
  const samples = generateCtgRecord({ seed: 7 });

  samples.forEach((sample, index) => {
    assert.equal(sample.timeSeconds, index * 5);
    assert.ok(sample.fhr >= 60 && sample.fhr <= 200);
    assert.ok(sample.toc >= 0 && sample.toc <= 100);
  });
});

test('la synthèse calcule les indicateurs principaux', () => {
  const samples = [
    { timeSeconds: 0, fhr: 140, toc: 0 },
    { timeSeconds: 5, fhr: 141, toc: 10 },
    { timeSeconds: 10, fhr: 139, toc: 20 },
  ];
  const summary = summarizeCtg(samples);

  assert.equal(summary.baselineFhr, 140);
  assert.equal(summary.meanFhr, 140);
  assert.equal(summary.minFhr, 139);
  assert.equal(summary.maxFhr, 141);
  assert.equal(summary.maxToc, 20);
  assert.equal(summary.events.length, 0);
});

test('une accélération suffisamment longue est détectée', () => {
  const samples = Array.from({ length: 15 }, (_, index) => ({
    timeSeconds: index * 5,
    fhr: index >= 2 && index <= 8 ? 160 : 140,
    toc: 0,
  }));
  const events = detectEvents(samples, 140);
  const acceleration = events.find((event) => event.type === 'acceleration');

  assert.ok(acceleration);
  assert.ok(acceleration.durationSeconds >= 15);
  assert.equal(acceleration.peakFhr, 160);
});

test('une variation trop courte n’est pas détectée comme événement', () => {
  const samples = [
    { timeSeconds: 0, fhr: 140, toc: 0 },
    { timeSeconds: 5, fhr: 160, toc: 0 },
    { timeSeconds: 10, fhr: 140, toc: 0 },
    { timeSeconds: 15, fhr: 140, toc: 0 },
  ];

  assert.deepEqual(detectEvents(samples, 140), []);
});

test('une décélération suffisamment longue est détectée', () => {
  const samples = Array.from({ length: 15 }, (_, index) => ({
    timeSeconds: index * 5,
    fhr: index >= 2 && index <= 8 ? 120 : 140,
    toc: 0,
  }));
  const events = detectEvents(samples, 140);
  const deceleration = events.find((event) => event.type === 'deceleration');

  assert.ok(deceleration);
  assert.ok(deceleration.durationSeconds >= 15);
  assert.equal(deceleration.peakFhr, 120);
});
