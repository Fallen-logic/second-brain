import { marked } from 'marked';

const API = 'http://localhost:3001/api';
let ideas = [];
let chatHistory = [];

// ─── API Client ─────────────────────────────────────────
async function fetchIdeas() {
  const res = await fetch(`${API}/ideas`);
  ideas = await res.json();
  return ideas;
}

async function fetchIdea(name) {
  const res = await fetch(`${API}/ideas/${encodeURIComponent(name)}`);
  return res.json();
}

async function saveIdea(name, content) {
  const res = await fetch(`${API}/ideas/${encodeURIComponent(name)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });
  return res.json();
}

async function callAI(endpoint, body) {
  const res = await fetch(`${API}/ai/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

// ─── Toast ──────────────────────────────────────────────
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// ─── Badge Helper ───────────────────────────────────────
function getBadgeClass(cat) {
  if (cat.includes('Company')) return 'badge-company';
  if (cat.includes('Goal')) return 'badge-goal';
  if (cat.includes('Story')) return 'badge-story';
  if (cat.includes('Hub')) return 'badge-hub';
  return 'badge-idea';
}

// ─── Dashboard Page ─────────────────────────────────────
function renderDashboard() {
  const nonHub = ideas.filter(i => !i.category.includes('Hub'));
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="page">
      <div class="hero">
        <h1 class="hero-title">Your Second Brain</h1>
        <p class="hero-subtitle">Powered by Obsidian × Gemini AI</p>
        <div class="stats-row">
          <div class="stat"><div class="stat-value">${nonHub.length}</div><div class="stat-label">Ideas</div></div>
          <div class="stat"><div class="stat-value">${ideas.reduce((a,i) => a + i.links.length, 0)}</div><div class="stat-label">Links</div></div>
          <div class="stat"><div class="stat-value">6</div><div class="stat-label">AI Powers</div></div>
        </div>
      </div>
      <div class="search-container">
        <span class="search-icon">🔍</span>
        <input type="text" class="search-input" id="search-input" placeholder="Search your ideas with AI..." />
      </div>
      <div class="ideas-grid" id="ideas-grid">
        ${nonHub.map(idea => `
          <div class="idea-card" data-category="${idea.category}" data-name="${idea.name}" id="card-${idea.name.replace(/[^a-zA-Z0-9]/g,'')}">
            <div class="card-header">
              <h3 class="card-title">${idea.name}</h3>
              <span class="card-badge ${getBadgeClass(idea.category)}">${idea.category}</span>
            </div>
            <p class="card-content">${idea.content || 'No content yet — let AI help you flesh this out.'}</p>
            ${idea.links.length ? `<div class="card-links">${idea.links.map(l => `<span class="card-link-tag">⟶ ${l}</span>`).join('')}</div>` : ''}
            <div class="card-actions">
              <button class="card-action-btn" data-action="structure" data-idea="${idea.name}">🧠 Structure</button>
              <button class="card-action-btn" data-action="brainstorm" data-idea="${idea.name}">💡 Brainstorm</button>
              <button class="card-action-btn" data-action="score" data-idea="${idea.name}">📊 Score</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>`;

  // Card click → detail
  document.querySelectorAll('.idea-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-action-btn')) return;
      location.hash = `/idea/${card.dataset.name}`;
    });
  });

  // Quick AI actions on cards
  document.querySelectorAll('.card-action-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idea = ideas.find(i => i.name === btn.dataset.idea);
      if (!idea) return;
      btn.innerHTML = '<span class="spinner"></span>';
      try {
        const res = await callAI(btn.dataset.action, { name: idea.name, content: idea.content, category: idea.category });
        location.hash = `/idea/${idea.name}`;
        setTimeout(() => showAIResponse(res.result), 300);
      } catch { toast('AI request failed', 'error'); }
    });
  });

  // Search
  document.getElementById('search-input').addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    const q = e.target.value.trim();
    if (!q) return;
    e.target.disabled = true;
    try {
      const res = await callAI('search', { query: q });
      location.hash = '/ai';
      setTimeout(() => {
        addChatMessage(q, 'user');
        addChatMessage(res.result, 'ai');
      }, 300);
    } catch { toast('Search failed', 'error'); }
    e.target.disabled = false;
  });
}

// ─── Idea Detail Page ───────────────────────────────────
let pendingResponse = null;
function showAIResponse(text) { pendingResponse = text; }

function renderDetail(name) {
  const idea = ideas.find(i => i.name === name);
  if (!idea) { location.hash = '/'; return; }
  const contentHtml = idea.content ? marked.parse(idea.content) : '';
  const app = document.getElementById('app');

  app.innerHTML = `
    <div class="detail-page">
      <div class="detail-main">
        <button class="detail-back" id="detail-back">← Back to Dashboard</button>
        <div class="detail-header">
          <h1 class="detail-title">${idea.name}</h1>
          <span class="card-badge ${getBadgeClass(idea.category)}">${idea.category}</span>
        </div>
        <div class="detail-content-area" id="detail-content">
          ${contentHtml ? contentHtml : `
            <div class="empty-state">
              <div class="empty-icon">✨</div>
              <p class="empty-text">This idea is a blank canvas.<br>Use the AI tools on the right to bring it to life.</p>
            </div>`}
        </div>
        ${idea.links.length ? `
          <div style="margin-top:24px">
            <h3 style="font-size:14px;color:var(--text-muted);margin-bottom:12px">LINKED IDEAS</h3>
            <div class="card-links">${idea.links.map(l => `<a href="#/idea/${l}" class="card-link-tag" style="text-decoration:none;cursor:pointer">⟶ ${l}</a>`).join('')}</div>
          </div>` : ''}
      </div>
      <div class="ai-sidebar">
        <div class="ai-panel">
          <div class="ai-panel-title">✦ AI Actions</div>
          <div class="ai-actions">
            <button class="ai-action-btn" data-action="structure"><span class="ai-action-icon">🧠</span> Structure & Expand</button>
            <button class="ai-action-btn" data-action="brainstorm"><span class="ai-action-icon">💡</span> Brainstorm Ideas</button>
            <button class="ai-action-btn" data-action="score"><span class="ai-action-icon">📊</span> Feasibility Score</button>
            <button class="ai-action-btn" data-action="link"><span class="ai-action-icon">🔗</span> Find Connections</button>
          </div>
          <div class="ai-response" id="ai-response"></div>
        </div>
      </div>
    </div>`;

  document.getElementById('detail-back').addEventListener('click', () => location.hash = '/');

  // AI action buttons
  document.querySelectorAll('.ai-action-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.classList.add('loading');
      btn.innerHTML = `<span class="spinner"></span> Thinking...`;
      const respEl = document.getElementById('ai-response');
      try {
        const res = await callAI(btn.dataset.action, { name: idea.name, content: idea.content, category: idea.category });
        respEl.innerHTML = marked.parse(res.result) + `
          <div class="ai-response-actions">
            <button class="ai-save-btn" id="save-to-vault">📝 Save to Obsidian</button>
          </div>`;
        respEl.classList.add('visible');
        document.getElementById('save-to-vault').addEventListener('click', async () => {
          const newContent = (idea.content || '') + '\n\n---\n*AI Generated:*\n\n' + res.result;
          await saveIdea(idea.name, newContent);
          toast(`Saved to ${idea.name}.md`, 'success');
          await fetchIdeas();
          renderDetail(idea.name);
        });
      } catch { toast('AI request failed', 'error'); }
      btn.classList.remove('loading');
      const labels = { structure: '🧠 Structure & Expand', brainstorm: '💡 Brainstorm Ideas', score: '📊 Feasibility Score', link: '🔗 Find Connections' };
      btn.innerHTML = `<span class="ai-action-icon">${labels[btn.dataset.action].split(' ')[0]}</span> ${labels[btn.dataset.action].substring(2)}`;
    });
  });

  // Show pending AI response if any
  if (pendingResponse) {
    const respEl = document.getElementById('ai-response');
    respEl.innerHTML = marked.parse(pendingResponse);
    respEl.classList.add('visible');
    pendingResponse = null;
  }
}

// ─── Graph View (Obsidian-style) ────────────────────────
function renderGraph() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="graph-container" style="padding:0;max-width:none;">
      <div class="graph-canvas-wrap" style="height:calc(100vh - var(--nav-height));border-radius:0;border:none;">
        <canvas id="graph-canvas"></canvas>
      </div>
    </div>`;

  const canvas = document.getElementById('graph-canvas');
  const ctx = canvas.getContext('2d');
  const wrap = canvas.parentElement;
  const dpr = window.devicePixelRatio || 1;

  function resize() {
    canvas.width = wrap.clientWidth * dpr;
    canvas.height = wrap.clientHeight * dpr;
    canvas.style.width = wrap.clientWidth + 'px';
    canvas.style.height = wrap.clientHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const W = () => wrap.clientWidth;
  const H = () => wrap.clientHeight;

  // ── Color map ──
  const catColors = {
    '🏢 Company': '#22d3ee',
    '🎵 Personal Goal': '#fbbf24',
    '📖 Story': '#a78bfa',
    '📋 Hub': '#34d399',
  };

  // ── Build nodes including Ideas hub ──
  const allIdeas = [...ideas];
  const nodes = allIdeas.map((idea, idx) => {
    const angle = (idx / allIdeas.length) * Math.PI * 2;
    const spread = 100;
    const isHub = idea.category.includes('Hub');
    return {
      ...idea,
      x: Math.cos(angle) * spread + (Math.random() - 0.5) * 40,
      y: Math.sin(angle) * spread + (Math.random() - 0.5) * 40,
      vx: 0, vy: 0,
      radius: isHub ? 8 : 6,
      mass: isHub ? 3 : 1,
      pinned: false,
    };
  });

  // ── Build edges from [[links]] ──
  const edges = [];
  nodes.forEach(n => {
    n.links.forEach(l => {
      const t = nodes.find(nn => nn.name === l);
      if (t && !edges.find(e => (e.source === n && e.target === t) || (e.source === t && e.target === n))) {
        edges.push({ source: n, target: t });
      }
    });
  });

  // ── Camera state (zoom & pan) ──
  let camera = { x: 0, y: 0, zoom: 1 };

  function screenToWorld(sx, sy) {
    return {
      x: (sx - W() / 2) / camera.zoom + camera.x,
      y: (sy - H() / 2) / camera.zoom + camera.y,
    };
  }

  function worldToScreen(wx, wy) {
    return {
      x: (wx - camera.x) * camera.zoom + W() / 2,
      y: (wy - camera.y) * camera.zoom + H() / 2,
    };
  }

  // ── Interaction state ──
  let hovered = null;
  let dragged = null;
  let isPanning = false;
  let panStart = { x: 0, y: 0 };
  let mouseScreen = { x: 0, y: 0 };

  // ── Mouse: zoom ──
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    camera.zoom = Math.max(0.2, Math.min(5, camera.zoom * zoomFactor));
  }, { passive: false });

  // ── Mouse: down ──
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = screenToWorld(sx, sy);

    const hit = nodes.find(n => Math.hypot(n.x - world.x, n.y - world.y) < (n.radius + 10) / camera.zoom);
    if (hit) {
      dragged = hit;
      dragged.pinned = true;
    } else {
      isPanning = true;
      panStart = { x: e.clientX, y: e.clientY };
    }
  });

  // ── Mouse: move ──
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseScreen.x = e.clientX - rect.left;
    mouseScreen.y = e.clientY - rect.top;
    const world = screenToWorld(mouseScreen.x, mouseScreen.y);

    if (dragged) {
      dragged.x = world.x;
      dragged.y = world.y;
      dragged.vx = 0;
      dragged.vy = 0;
    } else if (isPanning) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      camera.x -= dx / camera.zoom;
      camera.y -= dy / camera.zoom;
      panStart = { x: e.clientX, y: e.clientY };
    } else {
      hovered = nodes.find(n => {
        const s = worldToScreen(n.x, n.y);
        return Math.hypot(s.x - mouseScreen.x, s.y - mouseScreen.y) < (n.radius + 10) * camera.zoom;
      }) || null;
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
    }
  });

  // ── Mouse: up ──
  canvas.addEventListener('mouseup', () => {
    if (dragged) dragged.pinned = false;
    dragged = null;
    isPanning = false;
  });

  canvas.addEventListener('mouseleave', () => {
    if (dragged) dragged.pinned = false;
    dragged = null;
    isPanning = false;
    hovered = null;
  });

  // ── Click: navigate ──
  canvas.addEventListener('click', (e) => {
    if (isPanning) return;
    const rect = canvas.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const hit = nodes.find(n => Math.hypot(n.x - world.x, n.y - world.y) < (n.radius + 10) / camera.zoom);
    if (hit && !hit.category.includes('Hub')) location.hash = `/idea/${hit.name}`;
  });

  // ── Physics constants ──
  const REPULSION = 1500;
  const ATTRACTION = 0.008;
  const IDEAL_DIST = 120;
  const DAMPING = 0.82;
  const CENTER_PULL = 0.002;

  function simulate() {
    // Repulsion between all node pairs
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.sqrt(dx * dx + dy * dy) || 1;
        let force = REPULSION / (dist * dist);
        let fx = (dx / dist) * force;
        let fy = (dy / dist) * force;
        if (!a.pinned) { a.vx -= fx; a.vy -= fy; }
        if (!b.pinned) { b.vx += fx; b.vy += fy; }
      }
    }

    // Attraction along edges
    edges.forEach(e => {
      let dx = e.target.x - e.source.x;
      let dy = e.target.y - e.source.y;
      let dist = Math.sqrt(dx * dx + dy * dy) || 1;
      let force = (dist - IDEAL_DIST) * ATTRACTION;
      let fx = (dx / dist) * force;
      let fy = (dy / dist) * force;
      if (!e.source.pinned) { e.source.vx += fx; e.source.vy += fy; }
      if (!e.target.pinned) { e.target.vx -= fx; e.target.vy -= fy; }
    });

    // Gentle pull toward center
    nodes.forEach(n => {
      if (n.pinned) return;
      n.vx -= n.x * CENTER_PULL;
      n.vy -= n.y * CENTER_PULL;
    });

    // Apply velocity
    nodes.forEach(n => {
      if (n.pinned) return;
      n.vx *= DAMPING;
      n.vy *= DAMPING;
      n.x += n.vx;
      n.y += n.vy;
    });
  }

  // ── Connected-set for highlighting ──
  function getConnected(node) {
    const set = new Set([node]);
    edges.forEach(e => {
      if (e.source === node) set.add(e.target);
      if (e.target === node) set.add(e.source);
    });
    return set;
  }

  // ── Draw loop ──
  let time = 0;
  function draw() {
    time += 0.01;
    simulate();

    ctx.save();
    ctx.clearRect(0, 0, W(), H());

    // Translate & scale for camera
    ctx.translate(W() / 2, H() / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const connectedSet = hovered ? getConnected(hovered) : null;
    const dimmed = !!hovered;

    // ── Draw edges ──
    edges.forEach(e => {
      const isHighlighted = connectedSet && connectedSet.has(e.source) && connectedSet.has(e.target);
      const alpha = dimmed ? (isHighlighted ? 0.6 : 0.04) : 0.15;

      ctx.beginPath();
      ctx.moveTo(e.source.x, e.source.y);
      ctx.lineTo(e.target.x, e.target.y);
      ctx.strokeStyle = isHighlighted
        ? `rgba(180, 180, 220, ${alpha})`
        : `rgba(100, 100, 140, ${alpha})`;
      ctx.lineWidth = isHighlighted ? 1.5 : 0.8;
      ctx.stroke();
    });

    // ── Draw nodes ──
    nodes.forEach(n => {
      const color = catColors[n.category] || '#f472b6';
      const isH = n === hovered;
      const isConn = connectedSet && connectedSet.has(n);
      const nodeAlpha = dimmed ? (isConn ? 1 : 0.15) : 1;
      const r = n.radius * (isH ? 1.6 : 1);

      // Outer glow for hovered
      if (isH) {
        const glow = ctx.createRadialGradient(n.x, n.y, r, n.x, n.y, r * 4);
        glow.addColorStop(0, color + '25');
        glow.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(n.x, n.y, r * 4, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();
      }

      // Filled circle
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.globalAlpha = nodeAlpha;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Label
      const labelAlpha = dimmed ? (isConn ? 0.95 : 0.1) : 0.85;
      const fontSize = isH ? 13 : 11;
      ctx.font = `${isH ? '600' : '400'} ${fontSize}px Inter, sans-serif`;
      ctx.fillStyle = `rgba(220, 220, 235, ${labelAlpha})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(n.name, n.x, n.y + r + 6);

      // Category tag on hover
      if (isH) {
        ctx.font = '400 9px Inter, sans-serif';
        ctx.fillStyle = `rgba(160, 160, 190, 0.7)`;
        ctx.fillText(n.category, n.x, n.y + r + 22);
      }
    });

    ctx.restore();

    // ── HUD overlay (top-left) ──
    ctx.fillStyle = 'rgba(140,140,170,0.4)';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${nodes.length} nodes · ${edges.length} links · ${Math.round(camera.zoom * 100)}%`, 16, H() - 16);

    requestAnimationFrame(draw);
  }

  // Center camera on centroid
  const cx = nodes.reduce((a, n) => a + n.x, 0) / nodes.length;
  const cy = nodes.reduce((a, n) => a + n.y, 0) / nodes.length;
  camera.x = cx;
  camera.y = cy;
  camera.zoom = 1.2;

  draw();
}

// ─── AI Command Center ──────────────────────────────────
function addChatMessage(text, role) {
  const container = document.getElementById('chat-messages');
  if (!container) return;
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.innerHTML = role === 'ai' ? marked.parse(text) : text;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  chatHistory.push({ role, text });
}

function renderAICenter() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="ai-center">
      <div class="ai-center-header">
        <h1 class="ai-center-title">✦ AI Command Center</h1>
        <p class="ai-center-sub">Chat with Gemini about your ideas</p>
      </div>
      <div class="ai-quick-actions">
        <button class="ai-quick-btn" data-prompt="Structure all my ideas">🧠 Structure All</button>
        <button class="ai-quick-btn" data-prompt="Find connections between all my ideas">🔗 Find All Links</button>
        <button class="ai-quick-btn" data-prompt="Score all my ideas on feasibility">📊 Score All</button>
        <button class="ai-quick-btn" data-prompt="What should I work on next?">🎯 Prioritize</button>
      </div>
      <div class="chat-messages" id="chat-messages"></div>
      <div class="chat-input-area">
        <input type="text" class="chat-input" id="chat-input" placeholder="Ask anything about your ideas..." />
        <button class="chat-send-btn" id="chat-send">Send ✦</button>
      </div>
    </div>`;

  // Re-render history
  chatHistory.forEach(h => addChatMessage(h.text, h.role));

  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');

  async function send(msg) {
    if (!msg) return;
    addChatMessage(msg, 'user');
    input.value = '';
    sendBtn.disabled = true;
    try {
      const res = await callAI('chat', { message: msg, history: chatHistory });
      addChatMessage(res.result, 'ai');
    } catch { addChatMessage('Sorry, something went wrong.', 'ai'); }
    sendBtn.disabled = false;
    input.focus();
  }

  sendBtn.addEventListener('click', () => send(input.value.trim()));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(input.value.trim()); });

  document.querySelectorAll('.ai-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => send(btn.dataset.prompt));
  });
}

// ─── Ambient Background ─────────────────────────────────
function initAmbient() {
  const canvas = document.getElementById('ambient-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  window.addEventListener('resize', () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; });

  const particles = Array.from({ length: 50 }, () => ({
    x: Math.random() * canvas.width, y: Math.random() * canvas.height,
    r: Math.random() * 1.5 + 0.5, speed: Math.random() * 0.3 + 0.1,
    angle: Math.random() * Math.PI * 2
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += Math.cos(p.angle) * p.speed;
      p.y += Math.sin(p.angle) * p.speed;
      if (p.x < 0) p.x = canvas.width; if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height; if (p.y > canvas.height) p.y = 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.3)'; ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  draw();
}

// ─── Router ─────────────────────────────────────────────
async function route() {
  const hash = location.hash.slice(1) || '/';

  // Update active nav
  document.querySelectorAll('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.route === hash.split('/').slice(0, 2).join('/')));

  if (hash === '/' || hash === '') renderDashboard();
  else if (hash.startsWith('/idea/')) renderDetail(decodeURIComponent(hash.replace('/idea/', '')));
  else if (hash === '/graph') renderGraph();
  else if (hash === '/ai') renderAICenter();
  else renderDashboard();
}

// ─── Init ───────────────────────────────────────────────
async function init() {
  const statusDot = document.querySelector('.status-dot');
  const statusText = document.querySelector('.status-text');
  try {
    await fetchIdeas();
    statusDot.classList.add('connected');
    statusText.textContent = `${ideas.length} notes synced`;
  } catch {
    statusDot.classList.add('error');
    statusText.textContent = 'Vault offline';
    toast('Cannot connect to server. Run: node server/index.js', 'error');
  }

  initAmbient();
  window.addEventListener('hashchange', route);
  route();
}

init();
