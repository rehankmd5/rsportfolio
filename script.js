/* =========================================================
   Rehan Siddiqui — Space Portfolio Interactive Engine
   ========================================================= */

(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  /* -------------------------------------------------------
     1. Deep-Space Canvas: Stars, Constellations, Repulsion,
        Soft Glow Trail, Shooting Stars, & Parallax (Mouse/Touch)
     ------------------------------------------------------- */
  const canvas = document.getElementById('space-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const parallaxNodes = Array.from(document.querySelectorAll('[data-parallax]'));

  const pointer = {
    x: -9999,
    y: -9999,
    nx: 0,
    ny: 0,
    targetNx: 0,
    targetNy: 0,
    active: false,
    lastTrailTime: 0
  };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let particles = [];
  let glowTrail = [];
  let shootingStars = [];
  let animFrameId = null;
  let lastShotTime = 0;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function initSpaceEntities() {
    const isMobile = width < 768;
    const starCount = isMobile ? 75 : 145;
    const particleCount = isMobile ? 34 : 68;

    stars = Array.from({ length: starCount }, () => {
      const isRedTint = Math.random() < 0.08;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: randomBetween(0.6, 1.9),
        depth: randomBetween(0.25, 1.0),
        baseAlpha: randomBetween(0.32, 0.9),
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: randomBetween(0.012, 0.032),
        color: isRedTint ? '248, 113, 113' : '219, 234, 254'
      };
    });

    particles = Array.from({ length: particleCount }, () => {
      const isRed = Math.random() < 0.1;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: randomBetween(-0.28, 0.28),
        vy: randomBetween(-0.28, 0.28),
        radius: randomBetween(1.4, 2.5),
        color: isRed ? '239, 68, 68' : '96, 165, 250'
      };
    });
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initSpaceEntities();
    if (prefersReducedMotion()) {
      drawStaticSpaceFrame();
    }
  }

  function updatePointerCoords(clientX, clientY) {
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.targetNx = (clientX / Math.max(width, 1) - 0.5) * 2;
    pointer.targetNy = (clientY / Math.max(height, 1) - 0.5) * 2;
    pointer.active = true;

    const now = performance.now();
    if (!prefersReducedMotion() && now - pointer.lastTrailTime > 16) {
      pointer.lastTrailTime = now;
      glowTrail.push({
        x: clientX,
        y: clientY,
        radius: randomBetween(12, 22),
        alpha: 0.42,
        isRed: Math.random() < 0.16
      });
      if (glowTrail.length > 26) {
        glowTrail.shift();
      }
    }
  }

  function clearPointerActive() {
    pointer.active = false;
    pointer.targetNx = 0;
    pointer.targetNy = 0;
  }

  function spawnShootingStar() {
    const startX = randomBetween(width * 0.1, width * 0.9);
    const startY = randomBetween(0, height * 0.38);
    const speed = randomBetween(10, 15);
    const angle = randomBetween(Math.PI * 0.16, Math.PI * 0.28);
    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: randomBetween(75, 130),
      alpha: 1,
      isRedAccent: Math.random() < 0.18
    });
  }

  function applyDomParallax() {
    if (prefersReducedMotion()) return;
    parallaxNodes.forEach((node) => {
      const strength = Number(node.dataset.parallax || 10);
      const tx = pointer.nx * strength;
      const ty = pointer.ny * strength;
      node.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
    });
  }

  function drawStaticSpaceFrame() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    stars.forEach((s) => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.color}, ${s.baseAlpha.toFixed(2)})`;
      ctx.fill();
    });

    const linkDist = width < 768 ? 95 : 125;
    for (let i = 0; i < particles.length; i += 1) {
      const p1 = particles[i];
      for (let j = i + 1; j < particles.length; j += 1) {
        const p2 = particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.hypot(dx, dy);
        if (dist < linkDist) {
          const lineAlpha = (1 - dist / linkDist) * 0.22;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(56, 189, 248, ${lineAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p1.color}, 0.72)`;
      ctx.fill();
    }
  }

  function renderSpaceLoop(timestamp) {
    if (!ctx || prefersReducedMotion() || document.hidden) {
      animFrameId = null;
      return;
    }

    ctx.clearRect(0, 0, width, height);

    // Smooth pointer parallax easing
    pointer.nx += (pointer.targetNx - pointer.nx) * 0.06;
    pointer.ny += (pointer.targetNy - pointer.ny) * 0.06;
    applyDomParallax();

    // 1. Twinkling stars with subtle parallax
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      s.phase += s.twinkleSpeed;
      const alpha = Math.max(0.15, Math.min(1, s.baseAlpha + Math.sin(s.phase) * 0.35));
      const sx = s.x - pointer.nx * s.depth * 14;
      const sy = s.y - pointer.ny * s.depth * 14;

      ctx.beginPath();
      ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // 2. Soft glow trail behind cursor / touch
    for (let i = glowTrail.length - 1; i >= 0; i -= 1) {
      const g = glowTrail[i];
      g.alpha *= 0.91;
      g.radius *= 0.985;
      if (g.alpha < 0.02) {
        glowTrail.splice(i, 1);
        continue;
      }
      const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.radius);
      if (g.isRed) {
        grad.addColorStop(0, `rgba(239, 68, 68, ${(g.alpha * 0.65).toFixed(3)})`);
      } else {
        grad.addColorStop(0, `rgba(56, 189, 248, ${g.alpha.toFixed(3)})`);
      }
      grad.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Interactive constellation particles (connect + move away from cursor/touch)
    const repelRadius = width < 768 ? 110 : 145;
    const linkDist = width < 768 ? 96 : 128;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];

      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < repelRadius) {
          const force = ((repelRadius - dist) / repelRadius) * 0.85;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }

      // Gentle damping back to base drift speed
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (Math.hypot(p.vx, p.vy) < 0.14) {
        p.vx += randomBetween(-0.04, 0.04);
        p.vy += randomBetween(-0.04, 0.04);
      }

      p.x += p.vx;
      p.y += p.vy;

      // Wrap seamlessly around viewport edges
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      if (p.y > height + 10) p.y = -10;
    }

    // Connect close particles with constellation lines
    for (let i = 0; i < particles.length; i += 1) {
      const p1 = particles[i];
      for (let j = i + 1; j < particles.length; j += 1) {
        const p2 = particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.hypot(dx, dy);
        if (dist < linkDist) {
          const alpha = (1 - dist / linkDist) * 0.28;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p1.color}, 0.82)`;
      ctx.fill();
    }

    // 4. Shooting stars
    if (timestamp - lastShotTime > randomBetween(3200, 6200) && shootingStars.length < 2) {
      lastShotTime = timestamp;
      spawnShootingStar();
    }

    for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
      const st = shootingStars[i];
      st.x += st.vx;
      st.y += st.vy;
      st.alpha -= 0.018;

      if (st.alpha <= 0 || st.x > width + 120 || st.y > height + 120) {
        shootingStars.splice(i, 1);
        continue;
      }

      const norm = Math.hypot(st.vx, st.vy) || 1;
      const tailX = st.x - (st.vx / norm) * st.length;
      const tailY = st.y - (st.vy / norm) * st.length;
      const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${st.alpha.toFixed(3)})`);
      grad.addColorStop(
        0.35,
        st.isRedAccent
          ? `rgba(248, 113, 113, ${(st.alpha * 0.65).toFixed(3)})`
          : `rgba(56, 189, 248, ${(st.alpha * 0.7).toFixed(3)})`
      );
      grad.addColorStop(1, 'rgba(2, 4, 10, 0)');

      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(tailX, tailY);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    animFrameId = requestAnimationFrame(renderSpaceLoop);
  }

  function startSpaceEngine() {
    if (!canvas || !ctx) return;
    if (prefersReducedMotion()) {
      parallaxNodes.forEach((node) => {
        node.style.transform = 'none';
      });
      drawStaticSpaceFrame();
      return;
    }
    if (!animFrameId && !document.hidden) {
      animFrameId = requestAnimationFrame(renderSpaceLoop);
    }
  }

  function stopSpaceEngine() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });

  window.addEventListener(
    'pointermove',
    (e) => {
      updatePointerCoords(e.clientX, e.clientY);
    },
    { passive: true }
  );

  window.addEventListener('pointerleave', clearPointerActive, { passive: true });

  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length > 0) {
        updatePointerCoords(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches.length > 0) {
        updatePointerCoords(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener('touchend', clearPointerActive, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopSpaceEngine();
    } else {
      startSpaceEngine();
    }
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      stopSpaceEngine();
      startSpaceEngine();
    });
  }

  resizeCanvas();
  startSpaceEngine();

  /* -------------------------------------------------------
     2. Smooth Scroll Reveal Observer
     ------------------------------------------------------- */
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !prefersReducedMotion()) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  /* -------------------------------------------------------
     3. Mobile Navigation Drawer
     ------------------------------------------------------- */
  const navToggle = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');

  function setMenuOpen(open) {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute('aria-expanded', String(open));
    navLinks.classList.toggle('is-open', open);
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen);
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
  }

  /* -------------------------------------------------------
     4. Skills as Orbiting Planets Inspector
     ------------------------------------------------------- */
  const SKILL_DATA = {
    python: {
      sector: 'ORBIT 01 // CORE LANGUAGE',
      title: 'Python',
      desc: 'Writing foundational scripts, practicing logic building, and learning data manipulation workflows for Data Science coursework and projects.',
      chips: ['Scripting', 'Problem Solving', 'Analytics Foundations']
    },
    cpp: {
      sector: 'ORBIT 02 // PROGRAMMING LOGIC',
      title: 'C++',
      desc: 'Strengthening core programming fundamentals, control flow, functions, and structured thinking through coursework and practice.',
      chips: ['OOP Basics', 'Syntax & Logic', 'Core Foundations']
    },
    sql: {
      sector: 'ORBIT 03 // DATABASE QUERYING',
      title: 'SQL',
      desc: 'Writing relational database queries to filter, sort, group, and retrieve structured records cleanly for analysis.',
      chips: ['SELECT & Filtering', 'Joins & Grouping', 'Structured Data']
    },
    powerbi: {
      sector: 'ORBIT 04 // DATA VISUALIZATION',
      title: 'Power BI',
      desc: 'Transforming tabular datasets into clear visual charts and interactive dashboard views to highlight key trends.',
      chips: ['Visual Dashboards', 'Charts & Cards', 'Reporting']
    },
    cleaning: {
      sector: 'ORBIT 05 // DATA PREPARATION',
      title: 'Data Cleaning (basic)',
      desc: 'Handling basic dataset preparation steps—spotting missing values, fixing formatting inconsistencies, and organizing columns before analysis.',
      chips: ['Missing Values', 'Formatting', 'Dataset Prep']
    }
  };

  const skillTriggers = Array.from(document.querySelectorAll('[data-skill]'));
  const skillSectorEl = document.getElementById('skill-sector');
  const skillTitleEl = document.getElementById('skill-title');
  const skillDescEl = document.getElementById('skill-desc');
  const skillFocusEl = document.getElementById('skill-focus');

  function selectSkill(key) {
    const info = SKILL_DATA[key];
    if (!info) return;

    skillTriggers.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.skill === key);
    });

    if (skillSectorEl) skillSectorEl.textContent = info.sector;
    if (skillTitleEl) skillTitleEl.textContent = info.title;
    if (skillDescEl) skillDescEl.textContent = info.desc;
    if (skillFocusEl) {
      skillFocusEl.innerHTML = info.chips
        .map((chip) => `<span class="chip">${chip}</span>`)
        .join('');
    }
  }

  skillTriggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectSkill(btn.dataset.skill);
    });
  });

  /* -------------------------------------------------------
     5. Workflow Animation: Collect > Clean > Query > Visualize > Insights
     ------------------------------------------------------- */
  const WORKFLOW_STEPS = [
    {
      tag: 'STAGE 01 // COLLECT',
      summary: 'Gather raw records from CSV files, databases, or hardware sensors into a structured starting dataset.'
    },
    {
      tag: 'STAGE 02 // CLEAN',
      summary: 'Check for missing values, remove duplicates, and standardize data formats so records are reliable.'
    },
    {
      tag: 'STAGE 03 // QUERY',
      summary: 'Use SQL and filtering logic to slice, aggregate, and extract the exact subset needed for questions.'
    },
    {
      tag: 'STAGE 04 // VISUALIZE',
      summary: 'Build clear charts and dashboards in Power BI or Python plots so patterns become easy to spot.'
    },
    {
      tag: 'STAGE 05 // INSIGHTS',
      summary: 'Summarize findings into practical observations that explain what happened and support better decisions.'
    }
  ];

  const workflowButtons = Array.from(document.querySelectorAll('.workflow-step'));
  const workflowTagEl = document.getElementById('workflow-tag');
  const workflowSummaryEl = document.getElementById('workflow-summary');
  let activeWorkflowIndex = 0;
  let workflowTimer = null;

  function setWorkflowStep(index) {
    const item = WORKFLOW_STEPS[index];
    if (!item) return;
    activeWorkflowIndex = index;

    workflowButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === index);
    });

    if (workflowTagEl) workflowTagEl.textContent = item.tag;
    if (workflowSummaryEl) workflowSummaryEl.textContent = item.summary;
  }

  function startWorkflowAutoCycle() {
    if (prefersReducedMotion() || workflowTimer) return;
    workflowTimer = window.setInterval(() => {
      const next = (activeWorkflowIndex + 1) % WORKFLOW_STEPS.length;
      setWorkflowStep(next);
    }, 2400);
  }

  function stopWorkflowAutoCycle() {
    if (workflowTimer) {
      clearInterval(workflowTimer);
      workflowTimer = null;
    }
  }

  workflowButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.step);
      setWorkflowStep(idx);
      stopWorkflowAutoCycle();
      startWorkflowAutoCycle();
    });
  });

  startWorkflowAutoCycle();

  /* -------------------------------------------------------
     6. Certificates Floating Gallery Lightbox
     ------------------------------------------------------- */
  const certCards = Array.from(document.querySelectorAll('.cert-card'));
  const lightbox = document.getElementById('cert-lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxIssuer = document.getElementById('lightbox-issuer');
  const lightboxCloseBtn = document.getElementById('lightbox-close');
  const lightboxPrevBtn = document.getElementById('lightbox-prev');
  const lightboxNextBtn = document.getElementById('lightbox-next');

  let currentCertIndex = 0;
  let lastFocusedTrigger = null;

  function updateLightboxContent(index) {
    const card = certCards[index];
    if (!card || !lightboxImg) return;
    currentCertIndex = index;
    lightboxImg.src = card.dataset.certSrc || '';
    lightboxImg.alt = card.dataset.certTitle || 'Certificate preview';
    if (lightboxTitle) lightboxTitle.textContent = card.dataset.certTitle || '';
    if (lightboxIssuer) lightboxIssuer.textContent = card.dataset.certIssuer || '';
  }

  function openLightbox(index, triggerEl) {
    if (!lightbox) return;
    lastFocusedTrigger = triggerEl || document.activeElement;
    updateLightboxContent(index);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lightboxCloseBtn) lightboxCloseBtn.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      lastFocusedTrigger.focus();
    }
  }

  certCards.forEach((card, index) => {
    card.addEventListener('click', () => openLightbox(index, card));
  });

  if (lightboxCloseBtn) {
    lightboxCloseBtn.addEventListener('click', closeLightbox);
  }

  document.querySelectorAll('[data-close-lightbox]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });

  if (lightboxPrevBtn) {
    lightboxPrevBtn.addEventListener('click', () => {
      const prevIdx = (currentCertIndex - 1 + certCards.length) % certCards.length;
      updateLightboxContent(prevIdx);
    });
  }

  if (lightboxNextBtn) {
    lightboxNextBtn.addEventListener('click', () => {
      const nextIdx = (currentCertIndex + 1) % certCards.length;
      updateLightboxContent(nextIdx);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
      setMenuOpen(false);
    } else if (lightbox && !lightbox.hidden) {
      if (e.key === 'ArrowLeft') {
        const prevIdx = (currentCertIndex - 1 + certCards.length) % certCards.length;
        updateLightboxContent(prevIdx);
      } else if (e.key === 'ArrowRight') {
        const nextIdx = (currentCertIndex + 1) % certCards.length;
        updateLightboxContent(nextIdx);
      }
    }
  });

  /* -------------------------------------------------------
     7. Copy Email Button Feedback
     ------------------------------------------------------- */
  const copyEmailBtn = document.getElementById('copy-email-btn');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.dataset.email || 'rehankmd5@gmail.com';
      let copied = false;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(email);
          copied = true;
        } catch (_clipboardErr) {
          copied = false;
        }
      }

      if (!copied) {
        try {
          const tempInput = document.createElement('input');
          tempInput.value = email;
          tempInput.setAttribute('readonly', '');
          tempInput.style.position = 'fixed';
          tempInput.style.opacity = '0';
          document.body.appendChild(tempInput);
          tempInput.select();
          copied = document.execCommand('copy');
          document.body.removeChild(tempInput);
        } catch (_execErr) {
          copied = false;
        }
      }

      const originalText = copyEmailBtn.textContent;
      copyEmailBtn.textContent = copied ? 'Copied!' : email;
      window.setTimeout(() => {
        copyEmailBtn.textContent = originalText;
      }, 1800);
    });
  }
})();
