import {
  buildSmoothCubicPath,
  computeSceneFade,
  computeScrollMetrics,
  computeVideoCoverScale,
  DASHBOARD_RANGES,
  formatStatValue,
  seededSeries,
} from './shidalineMath.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function elSvg(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function smoothPath(pts) {
  return buildSmoothCubicPath(pts);
}

export function initShidaLinePage() {
  const root = document.documentElement;
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Scaling unit --u
  function updateUnit() {
    const w = root.clientWidth || window.innerWidth;
    const base = window.innerWidth <= 820 ? 390 : 1440;
    root.style.setProperty('--u', `${w / base}px`);
  }
  updateUnit();
  window.addEventListener('resize', updateUnit, { passive: true });

  // 2. Shared pointer state
  const ptr = (window.__slPtr = {
    u: 0.5,
    v: 0.5,
    tx: 0,
    ty: 0,
    inside: false,
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptr.u = e.clientX / w;
      ptr.v = 1 - e.clientY / h;
      ptr.tx = ptr.u * 2 - 1;
      ptr.ty = ptr.v * 2 - 1;
      ptr.inside = true;
    },
    { passive: true },
  );

  root.addEventListener('pointerleave', () => {
    ptr.inside = false;
    ptr.tx = 0;
    ptr.ty = 0;
  });

  // 3. Hero entrance animation timeline
  if (reducedMotion) {
    root.classList.remove('anim');
  } else {
    const ease = 'cubic-bezier(.2,.75,.2,1)';
    const navEl = document.getElementById('mainNav');
    const heroKicker = document.getElementById('heroKicker');
    const lineSpans = document.querySelectorAll('.hero-h1 .line-span');
    const subEl = document.querySelector('.hero-sub');
    const ctaEl = document.querySelector('.hero-cta');
    const scrollBtn = document.getElementById('scrollBtn');
    const sideRail = document.getElementById('sideScrollRail');

    const items = [
      { el: navEl, from: { opacity: 0, transform: 'translateY(-14px)' }, delay: 0, duration: 850 },
      { el: heroKicker, from: { opacity: 0, transform: 'translateY(10px)' }, delay: 140, duration: 800 },
      { el: lineSpans[0] ?? null, from: { opacity: 0, transform: 'translateY(108%)' }, delay: 230, duration: 1050 },
      { el: lineSpans[1] ?? null, from: { opacity: 0, transform: 'translateY(108%)' }, delay: 360, duration: 1050 },
      { el: subEl, from: { opacity: 0, transform: 'translateY(12px)' }, delay: 590, duration: 850 },
      { el: ctaEl, from: { opacity: 0, transform: 'translateY(14px)' }, delay: 710, duration: 850 },
      { el: scrollBtn, from: { opacity: 0, transform: 'translateY(36px) scale(.96)' }, delay: 840, duration: 1050 },
      { el: sideRail, from: { opacity: 0, transform: 'translate(16px, -50%)' }, delay: 780, duration: 900 },
    ];

    for (const item of items) {
      if (item.el && typeof item.el.animate === 'function') {
        item.el.animate([item.from, { opacity: 1, transform: 'none' }], {
          duration: item.duration,
          delay: item.delay,
          easing: ease,
          fill: 'backwards',
        });
      }
    }

    requestAnimationFrame(() => {
      root.classList.remove('anim');
    });
    window.setTimeout(() => {
      root.classList.remove('anim');
    }, 2800);
  }

  // 4. Header navigation, mobile drawer & smooth scroll triggers
  const scrollBtn = document.getElementById('scrollBtn');
  const studioEl = document.getElementById('studio');
  if (scrollBtn && studioEl) {
    scrollBtn.addEventListener('click', () => {
      studioEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  const sideDots = Array.from(document.querySelectorAll('.side-rail-btn'));
  sideDots.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const target = targetId ? document.getElementById(targetId) : null;
      if (target) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    });
  });

  const navToggle = document.getElementById('navToggle');
  const mobileDrawer = document.getElementById('mobileNavDrawer');

  function setDrawerOpen(open) {
    if (!navToggle || !mobileDrawer) return;
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    mobileDrawer.hidden = !open;
  }

  if (navToggle && mobileDrawer) {
    navToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      setDrawerOpen(!isOpen);
    });

    document.addEventListener('click', (e) => {
      if (!mobileDrawer.hidden && !mobileDrawer.contains(e.target) && !navToggle.contains(e.target)) {
        setDrawerOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileDrawer.hidden) {
        setDrawerOpen(false);
        navToggle.focus();
      }
    });
  }

  const headerAnchorLinks = Array.from(document.querySelectorAll('.nav-item, .mobile-drawer-link, .logo[href="#top"]'));
  headerAnchorLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href && href.startsWith('#')) {
        const target = document.getElementById(href.slice(1));
        if (target) {
          e.preventDefault();
          setDrawerOpen(false);
          target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      }
    });
  });

  // 5. Scroll crossfade, active header links, + top/side custom scrollbars
  const dayEl = document.getElementById('sceneDay');
  const abyssEl = document.getElementById('sceneAbyss');
  const nightEl = document.getElementById('sceneNight');
  const navEl = document.getElementById('mainNav');
  const endEl = document.getElementById('end');
  const pondVid = document.getElementById('pondVid');
  const topScrollFill = document.getElementById('topScrollFill');
  const topScrollSpark = document.getElementById('topScrollSpark');
  const sideRailFill = document.getElementById('sideRailFill');
  const sideRailKnob = document.getElementById('sideRailKnob');
  const sideScrollPct = document.getElementById('sideScrollPct');
  const navLinks = Array.from(document.querySelectorAll('.nav-menu .nav-item, .mobile-drawer-link'));

  const sectionIds = ['hero', 'studio', 'packs', 'uses', 'end'];
  let pondShouldPlay = true;

  function updateScrollScene() {
    const h = window.innerHeight || 900;
    const y = window.scrollY || window.pageYOffset || 0;
    const endTop = endEl ? endEl.offsetTop : h * 3;
    const fade = computeSceneFade(y, h, endTop);

    if (dayEl) {
      dayEl.style.opacity = String(fade.dayOpacity);
      dayEl.style.transform = `scale(${fade.dayScale}) translateY(${fade.dayTranslateY}px)`;
    }
    if (abyssEl) {
      abyssEl.style.opacity = String(fade.abyssOpacity);
    }
    if (nightEl) {
      nightEl.style.opacity = String(fade.nightOpacity);
    }
    if (navEl) {
      navEl.classList.toggle('scrolled', fade.navScrolled);
    }

    // Update top scrollbar + right side waypoint rail + active nav highlight
    const docHeight = document.documentElement.scrollHeight || h;
    const tops = sectionIds.map((id) => document.getElementById(id)?.offsetTop ?? 0);
    const metrics = computeScrollMetrics(y, h, docHeight, tops);

    if (topScrollFill) {
      topScrollFill.style.transform = `scaleX(${metrics.progress})`;
    }
    if (topScrollSpark) {
      topScrollSpark.style.left = `${metrics.progress * 100}%`;
      topScrollSpark.style.opacity = metrics.progress > 0.01 && metrics.progress < 0.995 ? '1' : '0';
    }
    if (sideRailFill) {
      sideRailFill.style.transform = `scaleY(${metrics.progress})`;
    }
    if (sideRailKnob) {
      sideRailKnob.style.top = `${metrics.progress * 100}%`;
    }
    if (sideScrollPct) {
      sideScrollPct.textContent = `${Math.round(metrics.progress * 100)}%`;
    }
    sideDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === metrics.activeIndex);
    });

    const activeHref = `#${sectionIds[metrics.activeIndex] || ''}`;
    navLinks.forEach((link) => {
      const match = metrics.activeIndex > 0 && link.getAttribute('href') === activeHref;
      link.classList.toggle('active', match);
    });

    pondShouldPlay = fade.videoShouldPlay;
    if (!reducedMotion && pondVid) {
      if (pondShouldPlay) {
        if (pondVid.paused) {
          pondVid.play().catch(() => {});
        }
      } else if (!pondVid.paused) {
        pondVid.pause();
      }
    }
  }

  updateScrollScene();
  window.addEventListener('scroll', updateScrollScene, { passive: true });
  window.addEventListener('resize', updateScrollScene, { passive: true });

  // 6. Interactive Dashboard (Sparklines, Area chart, KPI & Timeframe tabs)
  const sparkColors = ['#ee957c', '#a89bff', '#ffd3b4', '#e8799a'];
  const dashTrendChip = document.getElementById('dashTrendChip');
  const dashMainEl = document.getElementById('dash');
  const kpiCards = Array.from(document.querySelectorAll('.kpi'));

  function renderDashboardRange(rangeKey, replayAnimation) {
    const data = DASHBOARD_RANGES[rangeKey];
    if (!data) return;

    if (dashTrendChip) {
      dashTrendChip.textContent = data.trendLabel;
    }

    data.kpis.forEach((kpi, idx) => {
      const card = kpiCards[idx];
      if (!card) return;
      const lblEl = card.querySelector('.kpi-lbl');
      const valEl = card.querySelector('.kpi-val');
      const chipEl = card.querySelector('.kpi-delta');
      if (lblEl) lblEl.textContent = kpi.label;
      if (valEl) valEl.textContent = kpi.value;
      if (chipEl) {
        chipEl.textContent = kpi.delta;
        chipEl.className = `kpi-delta ${kpi.positive ? 'up' : 'neutral'}`;
      }

      const svg = document.getElementById(`spark${idx}`);
      if (!svg) return;
      svg.innerHTML = '';
      const vals = seededSeries(14, kpi.seed, 18, 6.5, kpi.trend);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = max - min || 1;
      const pts = vals.map((v, i) => ({
        x: (i * 200) / 13,
        y: 28 - ((v - min) / span) * 24,
      }));
      const lineD = smoothPath(pts);
      const color = sparkColors[idx];
      const gradId = `spg_${rangeKey}_${idx}`;
      const defs = elSvg('defs', {});
      const grad = elSvg('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.appendChild(elSvg('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': '0.36' }));
      grad.appendChild(elSvg('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0' }));
      defs.appendChild(grad);
      svg.appendChild(defs);

      svg.appendChild(
        elSvg('path', {
          d: `${lineD} L 200 30 L 0 30 Z`,
          fill: `url(#${gradId})`,
          class: 'draw-fill',
        }),
      );
      svg.appendChild(
        elSvg('path', {
          d: lineD,
          fill: 'none',
          stroke: color,
          'stroke-width': '1.6',
          'vector-effect': 'non-scaling-stroke',
          pathLength: '1',
          class: 'draw-line',
        }),
      );
    });

    const areaSvg = document.getElementById('areaChart');
    if (areaSvg) {
      areaSvg.innerHTML = '';
      const defs = elSvg('defs', {});
      const g1 = elSvg('linearGradient', { id: `agSpend_${rangeKey}`, x1: '0', y1: '0', x2: '0', y2: '1' });
      g1.appendChild(elSvg('stop', { offset: '0%', 'stop-color': '#ee957c', 'stop-opacity': '0.42' }));
      g1.appendChild(elSvg('stop', { offset: '100%', 'stop-color': '#ee957c', 'stop-opacity': '0' }));
      const g2 = elSvg('linearGradient', { id: `agWin_${rangeKey}`, x1: '0', y1: '0', x2: '0', y2: '1' });
      g2.appendChild(elSvg('stop', { offset: '0%', 'stop-color': '#a89bff', 'stop-opacity': '0.26' }));
      g2.appendChild(elSvg('stop', { offset: '100%', 'stop-color': '#a89bff', 'stop-opacity': '0' }));
      defs.appendChild(g1);
      defs.appendChild(g2);
      areaSvg.appendChild(defs);

      for (let i = 0; i < 5; i++) {
        const gy = 12 + i * 41.5;
        areaSvg.appendChild(
          elSvg('line', {
            x1: '0',
            y1: gy,
            x2: '600',
            y2: gy,
            stroke: 'rgba(155, 228, 244, .09)',
            'stroke-width': '1',
            'vector-effect': 'non-scaling-stroke',
          }),
        );
      }

      const spendVals = seededSeries(30, data.spendSeed, data.spendBase, 24, data.spendTrend);
      const winVals = seededSeries(30, data.winSeed, data.winBase, 20, data.winTrend);
      const maxAll = Math.max(...spendVals, ...winVals) + 12;

      const spendPts = spendVals.map((v, i) => ({
        x: (i * 600) / 29,
        y: 190 - 12 - (v / maxAll) * 160,
      }));
      const winPts = winVals.map((v, i) => ({
        x: (i * 600) / 29,
        y: 190 - 12 - (v / maxAll) * 160,
      }));

      const spendD = smoothPath(spendPts);
      const winD = smoothPath(winPts);

      areaSvg.appendChild(
        elSvg('path', {
          d: `${spendD} L 600 178 L 0 178 Z`,
          fill: `url(#agSpend_${rangeKey})`,
          class: 'draw-fill',
        }),
      );
      areaSvg.appendChild(
        elSvg('path', {
          d: `${winD} L 600 178 L 0 178 Z`,
          fill: `url(#agWin_${rangeKey})`,
          class: 'draw-fill',
        }),
      );
      areaSvg.appendChild(
        elSvg('path', {
          d: spendD,
          fill: 'none',
          stroke: '#ee957c',
          'stroke-width': '2',
          'vector-effect': 'non-scaling-stroke',
          pathLength: '1',
          class: 'draw-line',
        }),
      );
      areaSvg.appendChild(
        elSvg('path', {
          d: winD,
          fill: 'none',
          stroke: '#a89bff',
          'stroke-width': '1.6',
          'vector-effect': 'non-scaling-stroke',
          pathLength: '1',
          class: 'draw-line d2',
        }),
      );

      const markPt = spendPts[22];
      areaSvg.appendChild(
        elSvg('line', {
          x1: markPt.x.toFixed(1),
          y1: '12',
          x2: markPt.x.toFixed(1),
          y2: '178',
          stroke: 'rgba(240, 206, 224, .28)',
          'stroke-dasharray': '3 3',
          'stroke-width': '1',
          'vector-effect': 'non-scaling-stroke',
          class: 'draw-mark',
        }),
      );
      areaSvg.appendChild(
        elSvg('circle', {
          cx: markPt.x.toFixed(1),
          cy: markPt.y.toFixed(1),
          r: '4.5',
          fill: '#140f2e',
          stroke: '#ffb8a0',
          'stroke-width': '2',
          class: 'draw-mark',
        }),
      );
    }

    if (replayAnimation && dashMainEl) {
      dashMainEl.classList.remove('in');
      void dashMainEl.offsetWidth;
      dashMainEl.classList.add('in');
    }
  }

  renderDashboardRange('30D', false);

  function activateDashBars() {
    const fills = document.querySelectorAll('#dash .mix-fill');
    fills.forEach((fill) => {
      const w = fill.getAttribute('data-w');
      if (w) fill.style.width = w;
    });
  }

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const range = btn.dataset.range || '30D';
      document.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
      renderDashboardRange(range, true);
    });
  });

  const dashTitleEl = document.getElementById('dashMainTitle');
  const dashCrumbEl = document.getElementById('dashCrumb');
  document.querySelectorAll('.side-item').forEach((item) => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.side-item').forEach((b) => b.classList.remove('on'));
      item.classList.add('on');
      const viewName = item.dataset.view || item.querySelector('span')?.textContent || 'Deal overview';
      if (dashTitleEl) {
        dashTitleEl.textContent = `${viewName} performance`;
      }
      if (dashCrumbEl) {
        dashCrumbEl.innerHTML = `${viewName} &nbsp;/&nbsp; <b>Pacific Prime Streaming</b>`;
      }
    });
  });

  // 7. Animated Stats Count-Up + Scroll Reveals
  const statsContainer = document.getElementById('statsGrid');
  const statNodes = Array.from(document.querySelectorAll('.stat-n[data-target]'));
  let statsAnimated = false;

  function setFinalStats() {
    statNodes.forEach((node) => {
      const spec = {
        target: Number(node.dataset.target || 0),
        decimals: Number(node.dataset.decimals || 0),
        prefix: node.dataset.prefix || '',
        suffix: node.dataset.suffix || '',
      };
      node.textContent = formatStatValue(spec, 1);
    });
    statsAnimated = true;
  }

  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;
    if (reducedMotion) {
      setFinalStats();
      return;
    }
    const specs = statNodes.map((node) => ({
      node,
      spec: {
        target: Number(node.dataset.target || 0),
        decimals: Number(node.dataset.decimals || 0),
        prefix: node.dataset.prefix || '',
        suffix: node.dataset.suffix || '',
      },
    }));

    const start = performance.now();
    const duration = 1350;

    function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      for (const { node, spec } of specs) {
        node.textContent = formatStatValue(spec, progress);
      }
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setFinalStats();
      }
    }
    requestAnimationFrame(step);
  }

  const reveals = document.querySelectorAll('.reveal');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('in'));
    activateDashBars();
    setFinalStats();
  } else {
    const revObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            if (entry.target.id === 'dash') {
              activateDashBars();
            }
            if (entry.target.id === 'statsGrid') {
              animateStats();
            }
            revObs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 },
    );
    reveals.forEach((el) => revObs.observe(el));

    if (statsContainer) {
      const rect = statsContainer.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        statsContainer.classList.add('in');
        animateStats();
      }
    }
  }

  // 8. Bid request typing (ShidaLine OpenRTB payload)
  const bidText =
    '"id": "9a4c2d8f11e04b7c92a4d501f8a2b319",\n' +
    '"at": 2,\n' +
    '"tmax": 110,\n' +
    '"imp": [{\n' +
    '  "id": "1",\n' +
    '  "pmp": {\n' +
    '    "private_auction": 1,\n' +
    '    "deals": [{\n' +
    '      "id": "sl.lagoon.0814",\n' +
    '      "bidfloor": 5.4,\n' +
    '      "at": 1,\n' +
    '      "ext": { "tier": "curated_prime" }';

  const bidPre = document.getElementById('bidCode');
  const codeBlock = document.getElementById('codeBlock');
  if (bidPre) {
    if (reducedMotion) {
      bidPre.textContent = bidText;
    } else {
      const textNode = document.createTextNode('');
      bidPre.insertBefore(textNode, bidPre.firstChild);
      let idx = 0;
      let started = false;

      function typeStep() {
        if (idx < bidText.length) {
          const ch = bidText.charAt(idx);
          idx += 1;
          textNode.nodeValue = bidText.slice(0, idx);
          const delay = ch === '\n' ? 110 : 20;
          window.setTimeout(typeStep, delay);
        } else {
          window.setTimeout(() => {
            idx = 0;
            textNode.nodeValue = '';
            typeStep();
          }, 3200);
        }
      }

      if (codeBlock && 'IntersectionObserver' in window) {
        const codeObs = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting && !started) {
                started = true;
                typeStep();
                codeObs.unobserve(codeBlock);
              }
            }
          },
          { threshold: 0.25 },
        );
        codeObs.observe(codeBlock);
      } else {
        typeStep();
      }
    }
  }

  // 9. Interactive Workspace / Deal Modal (no dead clicks, no arrival popups)
  const modal = document.getElementById('actionModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalSubmitBtn = document.getElementById('modalSubmitBtn');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalForm = document.getElementById('modalForm');
  const modalEmail = document.getElementById('modalEmail');
  const modalSeat = document.getElementById('modalSeat');
  const modalStatus = document.getElementById('modalStatus');

  function openActionModal(mode) {
    if (!modal) return;
    setDrawerOpen(false);
    if (modalStatus) {
      modalStatus.textContent = '';
      modalStatus.classList.remove('ok', 'err');
    }
    if (modalForm) modalForm.reset();

    if (mode === 'demo') {
      if (modalTitle) modalTitle.textContent = 'Schedule a ShidaLine walkthrough';
      if (modalDesc) modalDesc.textContent = 'Book a 20-minute live session with a supply architect to configure your first deal ID.';
      if (modalSubmitBtn) modalSubmitBtn.textContent = 'Request walkthrough';
    } else if (mode === 'deal') {
      if (modalTitle) modalTitle.textContent = 'Create curated Deal ID';
      if (modalDesc) modalDesc.textContent = 'Draft an OpenRTB 2.6 marketplace package synced with live floor forecasting.';
      if (modalSubmitBtn) modalSubmitBtn.textContent = 'Generate Deal ID';
    } else if (mode === 'signin') {
      if (modalTitle) modalTitle.textContent = 'Sign in to ShidaLine';
      if (modalDesc) modalDesc.textContent = 'Enter your work email for a single-use studio access link.';
      if (modalSubmitBtn) modalSubmitBtn.textContent = 'Send sign-in link';
    } else {
      if (modalTitle) modalTitle.textContent = 'Launch your ShidaLine workspace';
      if (modalDesc) modalDesc.textContent = 'Start free with instant access to curated CTV, display, and contextual supply.';
      if (modalSubmitBtn) modalSubmitBtn.textContent = 'Create free workspace';
    }
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    } else {
      modal.setAttribute('open', 'true');
    }
  }

  document.querySelectorAll('[data-modal]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const mode = trigger.dataset.modal || 'start';
      openActionModal(mode);
    });
  });

  if (modalCloseBtn && modal) {
    modalCloseBtn.addEventListener('click', () => {
      if (typeof modal.close === 'function') modal.close();
      else modal.removeAttribute('open');
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        if (typeof modal.close === 'function') modal.close();
        else modal.removeAttribute('open');
      }
    });
  }

  if (modalForm && modalEmail && modalStatus) {
    modalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = modalEmail.value.trim();
      const seat = modalSeat ? modalSeat.value.trim() : '';
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        modalStatus.textContent = 'Please enter a valid work email address.';
        modalStatus.classList.remove('ok');
        modalStatus.classList.add('err');
        modalEmail.focus();
        return;
      }
      modalStatus.textContent = seat
        ? `Workspace ready for ${seat} — access instructions dispatched to ${email}.`
        : `Confirmed — workspace provisioning sent to ${email}.`;
      modalStatus.classList.remove('err');
      modalStatus.classList.add('ok');
    });
  }

  // 10. Hero hover lens (WebGL 1) reading local /assets/media/pond-loop.mp4
  const pondCanvas = document.getElementById('pondfx');
  if (reducedMotion) {
    if (pondVid) {
      pondVid.removeAttribute('src');
      pondVid.load();
    }
  } else if (pondCanvas && pondVid) {
    const gl = pondCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    });
    let isSoftwareGl = false;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    }

    function compileShader(context, type, src) {
      const s = context.createShader(type);
      if (!s) return null;
      context.shaderSource(s, src);
      context.compileShader(s);
      if (!context.getShaderParameter(s, context.COMPILE_STATUS)) {
        return null;
      }
      return s;
    }

    let program = null;
    if (gl) {
      const vsSrc =
        'attribute vec2 position;\n' +
        'varying vec2 vUv;\n' +
        'void main() {\n' +
        '  vUv = position * 0.5 + 0.5;\n' +
        '  gl_Position = vec4(position, 0.0, 1.0);\n' +
        '}';

      const fsSrc =
        'precision mediump float;\n' +
        'uniform sampler2D tex;\n' +
        'uniform vec2 mouse;\n' +
        'uniform float time;\n' +
        'uniform float presence;\n' +
        'uniform vec2 scale;\n' +
        'uniform vec2 tilt;\n' +
        'varying vec2 vUv;\n' +
        'vec3 sampleVid(vec2 uv) {\n' +
        '  return texture2D(tex, (uv - 0.5) * scale + 0.5 + tilt).rgb;\n' +
        '}\n' +
        'void main() {\n' +
        '  float dist = distance(vUv, mouse);\n' +
        '  float ripple = sin(dist * 22.0 - time * 5.2) * 0.0065;\n' +
        '  float strength = smoothstep(0.22, 0.0, dist) * presence;\n' +
        '  vec2 offset = normalize(vUv - mouse + 1e-5) * ripple * strength;\n' +
        '  float r = sampleVid(vUv + offset + vec2(0.005, 0.0) * strength).r;\n' +
        '  float g = sampleVid(vUv + offset).g;\n' +
        '  float b = sampleVid(vUv + offset - vec2(0.005, 0.0) * strength).b;\n' +
        '  gl_FragColor = vec4(r, g, b, 1.0);\n' +
        '}';

      const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
      if (vs && fs) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            program = null;
          }
        }
      }
    }

    if (!gl || !program) {
      pondVid.classList.add('show');
      pondVid.play().catch(() => {});
    } else {
      const ctxGl = gl;
      ctxGl.useProgram(program);

      const quadBuf = ctxGl.createBuffer();
      ctxGl.bindBuffer(ctxGl.ARRAY_BUFFER, quadBuf);
      ctxGl.bufferData(
        ctxGl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        ctxGl.STATIC_DRAW,
      );

      const posLoc = ctxGl.getAttribLocation(program, 'position');
      ctxGl.enableVertexAttribArray(posLoc);
      ctxGl.vertexAttribPointer(posLoc, 2, ctxGl.FLOAT, false, 0, 0);

      const tex = ctxGl.createTexture();
      ctxGl.bindTexture(ctxGl.TEXTURE_2D, tex);
      ctxGl.texParameteri(ctxGl.TEXTURE_2D, ctxGl.TEXTURE_WRAP_S, ctxGl.CLAMP_TO_EDGE);
      ctxGl.texParameteri(ctxGl.TEXTURE_2D, ctxGl.TEXTURE_WRAP_T, ctxGl.CLAMP_TO_EDGE);
      ctxGl.texParameteri(ctxGl.TEXTURE_2D, ctxGl.TEXTURE_MIN_FILTER, ctxGl.LINEAR);
      ctxGl.texParameteri(ctxGl.TEXTURE_2D, ctxGl.TEXTURE_MAG_FILTER, ctxGl.LINEAR);

      const uTex = ctxGl.getUniformLocation(program, 'tex');
      const uMouse = ctxGl.getUniformLocation(program, 'mouse');
      const uTime = ctxGl.getUniformLocation(program, 'time');
      const uPresence = ctxGl.getUniformLocation(program, 'presence');
      const uScale = ctxGl.getUniformLocation(program, 'scale');
      const uTilt = ctxGl.getUniformLocation(program, 'tilt');
      ctxGl.uniform1i(uTex, 0);

      const activeCanvas = pondCanvas;
      const activeVid = pondVid;

      function resizePond() {
        const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round((window.innerWidth || 1) * dpr));
        const h = Math.max(1, Math.round((window.innerHeight || 1) * dpr));
        if (activeCanvas.width !== w || activeCanvas.height !== h) {
          activeCanvas.width = w;
          activeCanvas.height = h;
        }
        ctxGl.viewport(0, 0, w, h);
      }
      resizePond();
      window.addEventListener('resize', resizePond, { passive: true });

      let videoReady = false;
      activeVid.addEventListener('playing', () => {
        videoReady = true;
        activeCanvas.classList.add('show');
      });
      activeVid.play().catch(() => {});

      const startMs = performance.now();
      let lastMs = startMs;
      let presence = 0;
      let mouseX = 0.5;
      let mouseY = 0.5;
      let tiltX = 0;
      let tiltY = 0;
      const videoAspect = 1276 / 720;

      function schedulePond() {
        if (isSoftwareGl) {
          window.setTimeout(() => {
            requestAnimationFrame(drawPond);
          }, 90);
        } else {
          requestAnimationFrame(drawPond);
        }
      }

      function drawPond(now) {
        const dt = Math.min((now - lastMs) / 1000, 0.05);
        lastMs = now;

        if (ptr.inside) {
          mouseX = ptr.u;
          mouseY = ptr.v;
        }
        const kPres = 1 - Math.exp(-6 * dt);
        presence += ((ptr.inside ? 1 : 0) - presence) * kPres;

        const kTilt = 1 - Math.exp(-dt / 0.1);
        tiltX += (ptr.tx - tiltX) * kTilt;
        tiltY += (ptr.ty - tiltY) * kTilt;

        if (videoReady && !activeVid.paused && activeVid.readyState >= 2) {
          const canvasAspect = activeCanvas.width / activeCanvas.height;
          const [sx, sy] = computeVideoCoverScale(canvasAspect, videoAspect, 0.975);

          ctxGl.bindTexture(ctxGl.TEXTURE_2D, tex);
          ctxGl.pixelStorei(ctxGl.UNPACK_FLIP_Y_WEBGL, true);
          ctxGl.texImage2D(ctxGl.TEXTURE_2D, 0, ctxGl.RGB, ctxGl.RGB, ctxGl.UNSIGNED_BYTE, activeVid);

          ctxGl.uniform2f(uMouse, mouseX, mouseY);
          ctxGl.uniform1f(uTime, (now - startMs) / 1000);
          ctxGl.uniform1f(uPresence, presence);
          ctxGl.uniform2f(uScale, sx, sy);
          ctxGl.uniform2f(uTilt, tiltX * 0.009 * sx, tiltY * 0.009 * sy);

          ctxGl.drawArrays(ctxGl.TRIANGLES, 0, 6);
        }

        schedulePond();
      }

      requestAnimationFrame(drawPond);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initShidaLinePage, { once: true });
} else {
  initShidaLinePage();
}
