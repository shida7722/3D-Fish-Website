import test from 'node:test';
import assert from 'node:assert/strict';
import {
  smoothstep,
  easeInOutCubic,
  easeOutExpo,
  formatStatValue,
  seededSeries,
  buildSmoothCubicPath,
  computeSceneFade,
  computeScrollMetrics,
  interpolateKoiPose,
  computeVideoCoverScale,
  DASHBOARD_RANGES,
} from './shidalineMath.js';

test('smoothstep clamps and eases smoothly', () => {
  assert.equal(smoothstep(10, 20, 5), 0);
  assert.equal(smoothstep(10, 20, 25), 1);
  assert.equal(smoothstep(10, 20, 15), 0.5);
});

test('easeInOutCubic handles boundaries and midpoint', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.ok(Math.abs(easeInOutCubic(0.25) - 0.0625) < 1e-9);
});

test('easeOutExpo and formatStatValue render animated stat numbers accurately', () => {
  assert.equal(easeOutExpo(0), 0);
  assert.equal(easeOutExpo(1), 1);
  assert.equal(formatStatValue({ target: 3.1, decimals: 1, suffix: 'B' }, 0), '0.0B');
  assert.equal(formatStatValue({ target: 3.1, decimals: 1, suffix: 'B' }, 1), '3.1B');
  assert.equal(formatStatValue({ target: 140, suffix: '+' }, 1), '140+');
  assert.equal(formatStatValue({ target: 34, suffix: 's' }, 1), '34s');
});

test('seededSeries is deterministic and matches expected length', () => {
  const a = seededSeries(14, 3, 20, 7, 10);
  const b = seededSeries(14, 3, 20, 7, 10);
  assert.equal(a.length, 14);
  assert.deepEqual(a, b);
});

test('buildSmoothCubicPath generates smooth cubic segments', () => {
  const path = buildSmoothCubicPath([
    { x: 0, y: 10 },
    { x: 20, y: 30 },
  ]);
  assert.equal(path, 'M 0.0 10.0 C 10.0 10.0 10.0 30.0 20.0 30.0');
});

test('computeSceneFade crossfades day -> abyss -> night accurately', () => {
  const hero = computeSceneFade(0, 900, 4000);
  assert.equal(hero.dayOpacity, 1);
  assert.equal(hero.abyssOpacity, 0);
  assert.equal(hero.nightOpacity, 0);
  assert.equal(hero.videoShouldPlay, true);
  assert.equal(hero.navScrolled, false);

  const mid = computeSceneFade(1800, 900, 4000);
  assert.equal(mid.dayOpacity, 0);
  assert.equal(mid.abyssOpacity, 1);
  assert.equal(mid.nightOpacity, 0);
  assert.equal(mid.videoShouldPlay, false);
  assert.equal(mid.navScrolled, true);

  const end = computeSceneFade(4000, 900, 4000);
  assert.equal(end.abyssOpacity, 0);
  assert.equal(end.nightOpacity, 1);
});

test('computeScrollMetrics tracks normalized progress and active section index', () => {
  const tops = [0, 900, 2100, 3200, 4100];
  const m0 = computeScrollMetrics(0, 900, 5000, tops);
  assert.equal(m0.progress, 0);
  assert.equal(m0.activeIndex, 0);

  const m2 = computeScrollMetrics(2000, 900, 5000, tops);
  assert.ok(m2.progress > 0.45 && m2.progress < 0.52);
  assert.equal(m2.activeIndex, 2);

  const mEnd = computeScrollMetrics(4100, 900, 5000, tops);
  assert.equal(mEnd.progress, 1);
  assert.equal(mEnd.activeIndex, 4);
});

test('interpolateKoiPose clamps and interpolates between poses', () => {
  const poses = [
    { pos: 0, x: 0, y: 0, s: 0.72, yaw: 0, pitch: -0.92, roll: 0 },
    { pos: 1000, x: 1, y: -1, s: 0.42, yaw: 1, pitch: 0.2, roll: 0.2 },
  ];
  assert.equal(interpolateKoiPose(poses, -50).s, 0.72);
  assert.equal(interpolateKoiPose(poses, 1500).s, 0.42);
  const half = interpolateKoiPose(poses, 500);
  assert.ok(Math.abs(half.x - 0.5) < 1e-9);
  assert.ok(Math.abs(half.s - 0.57) < 1e-9);
});

test('computeVideoCoverScale handles wider and narrower viewports', () => {
  const wide = computeVideoCoverScale(16 / 9, 1276 / 720, 0.975);
  assert.ok(wide[0] <= 0.975);
  const tall = computeVideoCoverScale(390 / 844, 1276 / 720, 0.975);
  assert.equal(tall[1], 0.975);
  assert.ok(tall[0] < 0.975);
});

test('DASHBOARD_RANGES provides distinct metrics for 7D, 30D, and 90D', () => {
  assert.equal(DASHBOARD_RANGES['7D'].kpis.length, 4);
  assert.notEqual(DASHBOARD_RANGES['7D'].kpis[0].value, DASHBOARD_RANGES['30D'].kpis[0].value);
  assert.notEqual(DASHBOARD_RANGES['30D'].kpis[0].value, DASHBOARD_RANGES['90D'].kpis[0].value);
});
