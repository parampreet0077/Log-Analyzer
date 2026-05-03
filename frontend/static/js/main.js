/**
 * LOG ANALYZER PLATFORM — main.js
 * Pure Vanilla JS — No jQuery
 */

'use strict';

/* ──────────────────────────────────────────────────────────────
   1. TYPEWRITER EFFECT
   ────────────────────────────────────────────────────────────── */
function typewriterEffect(element, text, speed = 60) {
  element.textContent = '';
  const cursor = document.createElement('span');
  cursor.className = 'typing-cursor';
  element.appendChild(cursor);

  let i = 0;
  const timer = setInterval(() => {
    if (i < text.length) {
      element.insertBefore(document.createTextNode(text[i]), cursor);
      i++;
    } else {
      clearInterval(timer);
      // Keep cursor blinking after done
    }
  }, speed);
}

/* ──────────────────────────────────────────────────────────────
   2. SMOOTH SCROLL
   ────────────────────────────────────────────────────────────── */
function smoothScroll() {
  const navbarHeight = document.getElementById('navbar')?.offsetHeight || 70;
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', function (e) {
      const href = this.getAttribute('href');
      if (href === '#') return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();

      const top = target.getBoundingClientRect().top + window.scrollY - navbarHeight - 10;
      window.scrollTo({ top, behavior: 'smooth' });

      // Close mobile menu if open
      const mobileMenu = document.querySelector('.nav-mobile');
      if (mobileMenu) mobileMenu.classList.remove('open');
      const hamburger = document.querySelector('.hamburger');
      if (hamburger) hamburger.classList.remove('open');
    });
  });
}

/* ──────────────────────────────────────────────────────────────
   3. NAVBAR SHRINK ON SCROLL
   ────────────────────────────────────────────────────────────── */
function navbarShrink() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;

  function update() {
    if (window.scrollY > 50) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }

    // Active link highlight based on scroll position
    const sections = document.querySelectorAll('section[id]');
    let current = '';
    sections.forEach(sec => {
      const offset = sec.getBoundingClientRect().top;
      if (offset <= 120) current = sec.id;
    });
    document.querySelectorAll('.nav-links a, .nav-mobile a').forEach(a => {
      a.classList.toggle('active', a.getAttribute('href') === `#${current}`);
    });
  }

  window.addEventListener('scroll', update, { passive: true });
  update();
}

/* ──────────────────────────────────────────────────────────────
   4. HAMBURGER MENU
   ────────────────────────────────────────────────────────────── */
function hamburgerMenu() {
  const btn = document.querySelector('.hamburger');
  const menu = document.querySelector('.nav-mobile');
  if (!btn || !menu) return;
  btn.addEventListener('click', () => {
    btn.classList.toggle('open');
    menu.classList.toggle('open');
  });
}

/* ──────────────────────────────────────────────────────────────
   5. ANIMATE COUNTER
   ────────────────────────────────────────────────────────────── */
function animateCounter(element, target, duration = 1500) {
  const start = performance.now();
  const startVal = 0;

  function step(timestamp) {
    const progress = Math.min((timestamp - start) / duration, 1);
    // Ease out
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = Math.floor(startVal + (target - startVal) * eased);
    if (progress < 1) requestAnimationFrame(step);
    else element.textContent = target;
  }
  requestAnimationFrame(step);
}

/* ──────────────────────────────────────────────────────────────
   6. DRAG-DROP HANDLER
   ────────────────────────────────────────────────────────────── */
function dragDropHandler() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const fileDisplay = document.getElementById('file-name-display');
  if (!dropZone || !fileInput) return;

  function handleFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['log', 'txt'].includes(ext)) {
      showToast('Only .log and .txt files allowed.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('File too large. Max 2MB.', 'error');
      return;
    }
    // Transfer file to the real input
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    if (fileDisplay) fileDisplay.textContent = `📎 ${file.name}`;
  }

  dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    handleFile(file);
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) handleFile(fileInput.files[0]);
  });

  // Click on drop-zone opens file dialog
  dropZone.addEventListener('click', () => fileInput.click());
}

/* ──────────────────────────────────────────────────────────────
   7. CHARACTER COUNTER FOR TEXTAREA
   ────────────────────────────────────────────────────────────── */
function charCounter() {
  const ta = document.getElementById('log-textarea');
  const counter = document.getElementById('char-count');
  if (!ta || !counter) return;
  ta.addEventListener('input', () => {
    counter.textContent = ta.value.length.toLocaleString();
  });
}

/* ──────────────────────────────────────────────────────────────
   8. RENDER RESULTS
   ────────────────────────────────────────────────────────────── */
function renderResults(data) {
  // Show results section
  const resultsSection = document.getElementById('results');
  resultsSection.style.display = 'block';

  // Update stats
  animateCounter(document.getElementById('stat-total'), data.total_lines);
  animateCounter(document.getElementById('stat-critical'), data.stats.critical_count);
  animateCounter(document.getElementById('stat-suspicious'), data.stats.total_suspicious);
  animateCounter(document.getElementById('stat-normal'), data.stats.total_normal);

  // Suspicious events panel
  const suspiciousPanel = document.getElementById('suspicious-list');
  suspiciousPanel.innerHTML = '';

  if (data.suspicious_events.length === 0) {
    suspiciousPanel.innerHTML = '<p class="no-events-msg">✅ No suspicious events detected.</p>';
  } else {
    data.suspicious_events.forEach(event => {
      suspiciousPanel.appendChild(buildEventCard(event));
    });
  }

  // Normal events — show first 5, hide rest behind "Show All"
  const normalPanel = document.getElementById('normal-list');
  normalPanel.innerHTML = '';
  const showAllBtn = document.getElementById('show-all-normal');

  if (data.normal_events.length === 0) {
    normalPanel.innerHTML = '<p class="no-events-msg">No normal events found.</p>';
    if (showAllBtn) showAllBtn.style.display = 'none';
  } else {
    data.normal_events.forEach((event, idx) => {
      const card = buildEventCard(event);
      if (idx >= 5) {
        card.classList.add('hidden-normal');
        card.style.display = 'none';
      }
      normalPanel.appendChild(card);
    });
    if (showAllBtn) {
      if (data.normal_events.length <= 5) {
        showAllBtn.style.display = 'none';
      } else {
        showAllBtn.style.display = 'block';
        showAllBtn.textContent = `SHOW ALL ${data.normal_events.length} NORMAL EVENTS`;
        showAllBtn.onclick = () => {
          document.querySelectorAll('.hidden-normal').forEach(el => el.style.display = 'block');
          showAllBtn.style.display = 'none';
        };
      }
    }
  }

  // Store for download
  window._lastAnalysisData = data;

  // Scroll to results
  setTimeout(() => {
    const offset = document.getElementById('navbar')?.offsetHeight || 70;
    const top = resultsSection.getBoundingClientRect().top + window.scrollY - offset - 10;
    window.scrollTo({ top, behavior: 'smooth' });
  }, 200);
}

function buildEventCard(event) {
  const card = document.createElement('div');
  card.className = `event-card ${event.severity}`;

  const meta = document.createElement('div');
  meta.className = 'event-meta';

  // Line number badge
  const lineB = document.createElement('span');
  lineB.className = 'line-badge';
  lineB.textContent = `L${event.line_number}`;
  meta.appendChild(lineB);

  // IP badge
  if (event.ip) {
    const ipB = document.createElement('span');
    ipB.className = 'ip-badge';
    ipB.textContent = event.ip;
    meta.appendChild(ipB);
  }

  // Attack type badge
  const typeB = document.createElement('span');
  typeB.className = `attack-badge ${event.severity}`;
  typeB.textContent = event.attack_type;
  meta.appendChild(typeB);

  card.appendChild(meta);

  // Raw log (truncated)
  const logText = document.createElement('div');
  logText.className = 'event-log';
  logText.textContent = event.raw_log;
  card.appendChild(logText);

  // Show more toggle
  const showMoreBtn = document.createElement('button');
  showMoreBtn.className = 'show-more-btn';
  showMoreBtn.textContent = '▼ show more';
  showMoreBtn.addEventListener('click', () => {
    if (logText.classList.contains('expanded')) {
      logText.classList.remove('expanded');
      showMoreBtn.textContent = '▼ show more';
    } else {
      logText.classList.add('expanded');
      showMoreBtn.textContent = '▲ show less';
    }
  });
  card.appendChild(showMoreBtn);

  // Timestamp
  if (event.timestamp) {
    const ts = document.createElement('div');
    ts.className = 'event-timestamp';
    ts.textContent = `⏱ ${event.timestamp}`;
    card.appendChild(ts);
  }

  return card;
}

/* ──────────────────────────────────────────────────────────────
   9. HANDLE ANALYZE
   ────────────────────────────────────────────────────────────── */
function handleAnalyze() {
  const analyzeBtn = document.getElementById('analyze-btn');
  if (!analyzeBtn) return;

  analyzeBtn.addEventListener('click', async () => {
    const textarea = document.getElementById('log-textarea');
    const fileInput = document.getElementById('file-input');

    const hasText = textarea && textarea.value.trim().length > 0;
    const hasFile = fileInput && fileInput.files.length > 0;

    if (!hasText && !hasFile) {
      showToast('Please paste log text or upload a file first.', 'error');
      return;
    }

    // Loading state
    analyzeBtn.classList.add('loading');
    analyzeBtn.disabled = true;

    const formData = new FormData();
    if (hasFile) {
      formData.append('log_file', fileInput.files[0]);
    } else {
      formData.append('log_text', textarea.value);
    }

    try {
      const resp = await fetch('/analyze', {
        method: 'POST',
        body: formData,
      });

      const data = await resp.json();

      if (!resp.ok || data.error) {
        showToast(data.error || 'Analysis failed. Please try again.', 'error');
        return;
      }

      renderResults(data);
      showToast(`✅ Analysis complete — ${data.total_lines} lines scanned.`);

    } catch (err) {
      showToast('Network error. Make sure Flask server is running.', 'error');
      console.error(err);
    } finally {
      analyzeBtn.classList.remove('loading');
      analyzeBtn.disabled = false;
    }
  });
}

/* ──────────────────────────────────────────────────────────────
   10. DOWNLOAD REPORT
   ────────────────────────────────────────────────────────────── */
function downloadReport(data) {
  if (!data) return;

  const lines = [];
  lines.push('═══════════════════════════════════════════════════════');
  lines.push('       LOG ANALYZER PLATFORM — THREAT ANALYSIS REPORT');
  lines.push('═══════════════════════════════════════════════════════');
  lines.push(`Generated: ${new Date().toLocaleString()}`);
  lines.push('');
  lines.push('── SUMMARY ──────────────────────────────────────────');
  lines.push(`Total Lines Scanned : ${data.total_lines}`);
  lines.push(`Total Suspicious    : ${data.stats.total_suspicious}`);
  lines.push(`Total Normal        : ${data.stats.total_normal}`);
  lines.push(`Critical Threats    : ${data.stats.critical_count}`);
  lines.push(`High Severity       : ${data.stats.high_count}`);
  lines.push(`Medium Severity     : ${data.stats.medium_count}`);
  lines.push(`Top Offender IP     : ${data.stats.top_offender_ip || 'N/A'}`);
  lines.push(`Brute Force IPs     : ${data.stats.brute_force_ips.join(', ') || 'None'}`);
  lines.push('');
  lines.push('── SUSPICIOUS EVENTS ────────────────────────────────');

  if (data.suspicious_events.length === 0) {
    lines.push('  No suspicious events detected.');
  } else {
    data.suspicious_events.forEach(e => {
      lines.push(`  [L${e.line_number}] [${e.severity.toUpperCase()}] ${e.attack_type}`);
      lines.push(`  IP: ${e.ip || 'N/A'}  |  Timestamp: ${e.timestamp || 'N/A'}`);
      lines.push(`  ${e.raw_log}`);
      lines.push('');
    });
  }

  lines.push('── NORMAL EVENTS ────────────────────────────────────');
  if (data.normal_events.length === 0) {
    lines.push('  No normal events found.');
  } else {
    data.normal_events.forEach(e => {
      lines.push(`  [L${e.line_number}] ${e.raw_log}`);
    });
  }

  lines.push('');
  lines.push('═══════════════════════════════════════════════════════');
  lines.push('    LOG ANALYZER PLATFORM © 2024 | Cybersecurity Tool');
  lines.push('═══════════════════════════════════════════════════════');

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `log_report_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ──────────────────────────────────────────────────────────────
   11. CLEAR TEXTAREA
   ────────────────────────────────────────────────────────────── */
function clearTextarea() {
  const btn = document.getElementById('clear-btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const ta = document.getElementById('log-textarea');
    if (ta) {
      ta.value = '';
      const counter = document.getElementById('char-count');
      if (counter) counter.textContent = '0';
    }
    const fileInput = document.getElementById('file-input');
    if (fileInput) fileInput.value = '';
    const fileDisplay = document.getElementById('file-name-display');
    if (fileDisplay) fileDisplay.textContent = '';
  });
}

/* ──────────────────────────────────────────────────────────────
   12. TOAST NOTIFICATIONS
   ────────────────────────────────────────────────────────────── */
function showToast(message, type = 'success') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }

  toast.className = `toast${type === 'error' ? ' error' : ''}`;
  toast.innerHTML = `<span>${type === 'error' ? '❌' : '✅'}</span> ${message}`;

  // Trigger show
  requestAnimationFrame(() => {
    requestAnimationFrame(() => toast.classList.add('show'));
  });

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 4000);
}

/* ──────────────────────────────────────────────────────────────
   13. MATRIX RAIN
   ────────────────────────────────────────────────────────────── */
function matrixRain(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const charArr = chars.split('');
  const fontSize = 14;
  let cols = Math.floor(canvas.width / fontSize);
  let drops = Array.from({ length: cols }, () => Math.random() * -100);

  function draw() {
    ctx.fillStyle = 'rgba(5, 10, 14, 0.05)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#00ff88';
    ctx.font = `${fontSize}px 'Share Tech Mono', monospace`;

    cols = Math.floor(canvas.width / fontSize);
    if (drops.length < cols) {
      while (drops.length < cols) drops.push(0);
    }

    for (let i = 0; i < cols; i++) {
      const ch = charArr[Math.floor(Math.random() * charArr.length)];
      const x = i * fontSize;
      const y = drops[i] * fontSize;

      // Brighter top character
      ctx.fillStyle = '#aaffcc';
      ctx.fillText(ch, x, y);

      ctx.fillStyle = '#00ff88';

      if (y > canvas.height && Math.random() > 0.975) {
        drops[i] = 0;
      }
      drops[i]++;
    }
  }

  return setInterval(draw, 40);
}

/* ──────────────────────────────────────────────────────────────
   14. ADMIN SIDEBAR
   ────────────────────────────────────────────────────────────── */
function adminSidebar() {
  const navItems = document.querySelectorAll('[data-panel]');
  if (!navItems.length) return;

  function showPanel(panelId) {
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById(panelId);
    if (panel) panel.classList.add('active');

    navItems.forEach(item => {
      item.classList.toggle('active', item.dataset.panel === panelId);
    });
  }

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      showPanel(item.dataset.panel);
    });
  });

  // Show first panel by default
  const first = navItems[0]?.dataset.panel;
  if (first) showPanel(first);
}

/* ──────────────────────────────────────────────────────────────
   15. ADMIN — SAVE ABOUT
   ────────────────────────────────────────────────────────────── */
function adminSaveAbout() {
  const btn = document.getElementById('save-about-btn');
  const ta  = document.getElementById('admin-about-textarea');
  const preview = document.getElementById('about-preview');
  const status  = document.getElementById('save-about-status');
  if (!btn || !ta) return;

  // Live preview
  if (ta && preview) {
    ta.addEventListener('input', () => { preview.textContent = ta.value; });
  }

  btn.addEventListener('click', async () => {
    try {
      const resp = await fetch('/admin/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ about: ta.value }),
      });
      const data = await resp.json();
      if (data.success) {
        if (status) { status.classList.add('visible'); setTimeout(() => status.classList.remove('visible'), 3000); }
        showToast('About section updated!');
      }
    } catch (err) {
      showToast('Failed to save. Check connection.', 'error');
    }
  });
}

/* ──────────────────────────────────────────────────────────────
   16. ADMIN — SAVE CONTACT
   ────────────────────────────────────────────────────────────── */
function adminSaveContact() {
  const btn = document.getElementById('save-contact-btn');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const email    = document.getElementById('admin-email')?.value || '';
    const phone    = document.getElementById('admin-phone')?.value || '';
    const location = document.getElementById('admin-location')?.value || '';
    const github   = document.getElementById('admin-github')?.value || '';

    try {
      const resp = await fetch('/admin/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_email: email,
          contact_phone: phone,
          contact_location: location,
          contact_github: github,
        }),
      });
      const data = await resp.json();
      if (data.success) {
        const status = document.getElementById('save-contact-status');
        if (status) { status.classList.add('visible'); setTimeout(() => status.classList.remove('visible'), 3000); }
        showToast('Contact info updated!');
      }
    } catch (err) {
      showToast('Failed to save. Check connection.', 'error');
    }
  });
}

/* ──────────────────────────────────────────────────────────────
   17. LOAD ABOUT CONTENT (index page)
   ────────────────────────────────────────────────────────────── */
async function loadAboutContent() {
  const el = document.getElementById('about-content-text');
  const emailEl = document.getElementById('contact-email-val');
  const locEl   = document.getElementById('contact-location-val');
  const ghEl    = document.getElementById('contact-github-val');
  if (!el) return;

  try {
    const resp = await fetch('/api/content');
    const data = await resp.json();
    if (data.about) el.textContent = data.about;
    if (emailEl && data.contact_email) emailEl.textContent = data.contact_email;
    if (locEl && data.contact_location) locEl.textContent = data.contact_location;
    if (ghEl && data.contact_github) ghEl.textContent = data.contact_github;
  } catch (_) {
    // Keep server-rendered fallback
  }
}

/* ──────────────────────────────────────────────────────────────
   18. CONTACT FORM SUBMIT
   ────────────────────────────────────────────────────────────── */
function contactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    showToast('✅ Message transmitted! We\'ll respond to your signal shortly.');
    form.reset();
  });
}

/* ──────────────────────────────────────────────────────────────
   19. ANALYZE AGAIN BUTTON
   ────────────────────────────────────────────────────────────── */
function analyzeAgain() {
  const btn = document.getElementById('analyze-again-btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const target = document.getElementById('analyzer');
    if (!target) return;
    const offset = document.getElementById('navbar')?.offsetHeight || 70;
    const top = target.getBoundingClientRect().top + window.scrollY - offset - 10;
    window.scrollTo({ top, behavior: 'smooth' });
  });
}

/* ──────────────────────────────────────────────────────────────
   20. DOWNLOAD REPORT BUTTON
   ────────────────────────────────────────────────────────────── */
function downloadReportBtn() {
  const btn = document.getElementById('download-report-btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    downloadReport(window._lastAnalysisData);
  });
}

/* ──────────────────────────────────────────────────────────────
   21. HERO PARTICLES
   ────────────────────────────────────────────────────────────── */
function spawnParticles() {
  const container = document.querySelector('.hero-particles');
  if (!container) return;
  const count = 30;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${5 + Math.random() * 10}s`;
    p.style.animationDelay = `${Math.random() * 10}s`;
    p.style.width = p.style.height = `${1 + Math.random() * 2}px`;
    container.appendChild(p);
  }
}

/* ──────────────────────────────────────────────────────────────
   22. ADMIN LOGIN SHAKE (for error flash)
   ────────────────────────────────────────────────────────────── */
function adminLoginShake() {
  const hasError = document.querySelector('.login-error');
  const card = document.querySelector('.login-card');
  if (hasError && card) {
    card.classList.add('shake');
    card.addEventListener('animationend', () => card.classList.remove('shake'), { once: true });
  }
}

/* ──────────────────────────────────────────────────────────────
   INIT — DOM Ready
   ────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {

  // ── Page: index.html ──────────────────────────────────────
  const heroSubtitle = document.getElementById('hero-subtitle');
  if (heroSubtitle) {
    typewriterEffect(heroSubtitle, 'Real-time Threat Detection & Log Intelligence', 55);
  }

  spawnParticles();
  navbarShrink();
  smoothScroll();
  hamburgerMenu();
  charCounter();
  dragDropHandler();
  clearTextarea();
  handleAnalyze();
  contactForm();
  analyzeAgain();
  downloadReportBtn();
  loadAboutContent();

  // Scroll hint
  const scrollHint = document.querySelector('.scroll-hint');
  if (scrollHint) {
    scrollHint.addEventListener('click', () => {
      const guide = document.getElementById('guide');
      if (guide) guide.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // ── Page: admin login ─────────────────────────────────────
  if (document.querySelector('.admin-login-page')) {
    matrixRain('admin-matrix-canvas');
    adminLoginShake();
  }

  // ── Page: admin dashboard ─────────────────────────────────
  if (document.querySelector('.admin-dashboard')) {
    matrixRain('admin-matrix-canvas-dash');
    adminSidebar();
    adminSaveAbout();
    adminSaveContact();
  }
});
