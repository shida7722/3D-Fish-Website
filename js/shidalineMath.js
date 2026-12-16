export const DASHBOARD_RANGES = {
  '7D': {
    key: '7D',
    trendLabel: '+11.8% vs prior week',
    kpis: [
      { label: 'Booked Spend', value: '$52.8K', delta: '+9.4%', positive: true, seed: 11, trend: 8 },
      { label: 'Clear Rate', value: '33.4%', delta: '+2.4pt', positive: true, seed: 17, trend: 6 },
      { label: 'Median CPM', value: '$8.95', delta: '-3.1%', positive: true, seed: 23, trend: -5 },
      { label: 'Active Deals', value: '28', delta: '+3 live', positive: true, seed: 29, trend: 9 },
    ],
    spendSeed: 5,
    spendBase: 76,
    spendTrend: 42,
    winSeed: 12,
    winBase: 68,
    winTrend: 22,
  },
  '30D': {
    key: '30D',
    trendLabel: '+21.6% vs prior 30 days',
    kpis: [
      { label: 'Booked Spend', value: '$218.4K', delta: '+14.2%', positive: true, seed: 3, trend: 10 },
      { label: 'Clear Rate', value: '31.8%', delta: '+3.6pt', positive: true, seed: 7, trend: 9 },
      { label: 'Median CPM', value: '$9.14', delta: '-4.8%', positive: true, seed: 11, trend: -6 },
      { label: 'Active Deals', value: '28', delta: '+6 live', positive: true, seed: 5, trend: 14 },
    ],
    spendSeed: 2,
    spendBase: 90,
    spendTrend: 64,
    winSeed: 9,
    winBase: 70,
    winTrend: 34,
  },
  '90D': {
    key: '90D',
    trendLabel: '+34.2% vs prior quarter',
    kpis: [
      { label: 'Booked Spend', value: '$642.9K', delta: '+26.5%', positive: true, seed: 14, trend: 14 },
      { label: 'Clear Rate', value: '32.9%', delta: '+4.8pt', positive: true, seed: 19, trend: 12 },
      { label: 'Median CPM', value: '$8.78', delta: '-6.2%', positive: true, seed: 31, trend: -8 },
      { label: 'Active Deals', value: '34', delta: '+12 live', positive: true, seed: 8, trend: 16 },
    ],
    spendSeed: 8,
    spendBase: 82,
    spendTrend: 84,
    winSeed: 15,
    winBase: 64,
    winTrend: 42,
  },
};

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(a, b, v) {
  if (b === a) return v >= b ? 1 : 0;
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutExpo(t) {
  const x = clamp(t, 0, 1);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function formatStatValue(spec, progress) {
  const eased = easeOutExpo(progress);
  const current = spec.target * eased;
  const decimals = spec.decimals ?? 0;
  const formatted =
    decimals > 0
      ? current.toFixed(decimals)
      : Math.round(current).toString();
  return `${spec.prefix ?? ''}${formatted}${spec.suffix ?? ''}`;
}

export function seededSeries(n, seed, base, amp, trend) {
  let s = seed;
  const out = [];
  const denom = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const r = s / 233280;
    const v =
      base +
      (trend * i) / denom +
      Math.sin(i * 0.9 + seed) * amp * 0.5 +
      (r - 0.5) * amp;
    out.push(v);
  }
  return out;
}

export function buildSmoothCubicPath(pts) {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const q = pts[i - 1];
    const p = pts[i];
    const mx = ((q.x + p.x) / 2).toFixed(1);
    d += ` C ${mx} ${q.y.toFixed(1)} ${mx} ${p.y.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return d;
}

export function computeSceneFade(y, h, endTop) {
  const toAbyss = smoothstep(0.15 * h, 1.05 * h, y);
  const toNight = smoothstep(endTop - 1.1 * h, endTop - 0.1 * h, y);
  return {
    toAbyss,
    toNight,
    dayOpacity: 1 - toAbyss,
    dayScale: 1 + 0.08 * toAbyss,
    dayTranslateY: -0.06 * y,
    abyssOpacity: toAbyss * (1 - toNight),
    nightOpacity: toNight,
    navScrolled: y > 0.5 * h,
    videoShouldPlay: toAbyss < 0.999,
  };
}

export function computeScrollMetrics(scrollY, viewportHeight, docHeight, sectionTops) {
  const maxScroll = Math.max(1, docHeight - viewportHeight);
  const progress = clamp(scrollY / maxScroll, 0, 1);
  const probe = scrollY + viewportHeight * 0.38;
  let activeIndex = 0;
  for (let i = 0; i < sectionTops.length; i++) {
    if (probe >= sectionTops[i]) {
      activeIndex = i;
    }
  }
  return { progress, activeIndex };
}

export function interpolateKoiPose(poses, y) {
  if (y <= poses[0].pos) {
    const { x, y: py, s, yaw, pitch, roll } = poses[0];
    return { x, y: py, s, yaw, pitch, roll };
  }
  const last = poses[poses.length - 1];
  if (y >= last.pos) {
    const { x, y: py, s, yaw, pitch, roll } = last;
    return { x, y: py, s, yaw, pitch, roll };
  }
  for (let i = 0; i < poses.length - 1; i++) {
    const a = poses[i];
    const b = poses[i + 1];
    if (y >= a.pos && y <= b.pos) {
      const span = b.pos - a.pos || 1;
      const t = easeInOutCubic((y - a.pos) / span);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        s: a.s + (b.s - a.s) * t,
        yaw: a.yaw + (b.yaw - a.yaw) * t,
        pitch: a.pitch + (b.pitch - a.pitch) * t,
        roll: a.roll + (b.roll - a.roll) * t,
      };
    }
  }
  const { x, y: py, s, yaw, pitch, roll } = last;
  return { x, y: py, s, yaw, pitch, roll };
}

export function computeVideoCoverScale(canvasAspect, videoAspect = 1276 / 720, zoom = 0.975) {
  if (canvasAspect > videoAspect) {
    return [zoom, (videoAspect / canvasAspect) * zoom];
  }
  return [(canvasAspect / videoAspect) * zoom, zoom];
}
