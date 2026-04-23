/* =============================================
   SnipURL – Premium Frontend Logic
   ============================================= */

const API_BASE = '';  // same origin

// ── State ──────────────────────────────────────
let currentShortCode = null;
let history = JSON.parse(localStorage.getItem('snipurl_history') || '[]');

// ── DOM Refs ───────────────────────────────────
const originalUrlInput = document.getElementById('original-url');
const shortenBtn       = document.getElementById('shorten-btn');
const errorMsg         = document.getElementById('error-msg');
const resultContainer  = document.getElementById('result-container');
const analyticsSection = document.getElementById('analytics-section');
const historyList      = document.getElementById('history-list');

// ── Init ───────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  renderHistory();
  originalUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') shortenUrl();
  });
});

// ── Core Logic ─────────────────────────────────
async function shortenUrl() {
  const url      = originalUrlInput.value.trim();
  const expDays  = document.getElementById('expiry-select').value;
  const alias    = document.getElementById('custom-alias').value.trim();

  hideError();
  if (!url) { showError('Please enter a URL to shorten.'); return; }
  if (!isValidUrl(url)) { showError('Include https:// in your URL.'); return; }

  setLoading(true);

  const body = { originalUrl: url };
  if (expDays !== 'never') {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + parseInt(expDays));
    body.expiresAt = expiresAt.toISOString().slice(0, 19);
  }
  if (alias) body.customAlias = alias;

  try {
    const res = await fetch(`${API_BASE}/api/v1/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Server error');
    }

    const data = await res.json();
    displayResult(data, url);
    addToHistory(data, url);
    showToast('Success! Link generated.');

  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
}

function displayResult(data, originalUrl) {
  const shortUrl = data.shortUrl;
  currentShortCode = shortUrl.split('/').pop();

  resultContainer.innerHTML = `
    <div class="result-card">
      <div class="result-header">
        <span class="result-badge">✨ Your Link is Ready</span>
      </div>
      <div class="result-body">
        <div class="result-main-info">
          <div class="result-url-block">
            <span class="result-label">Short URL</span>
            <div class="result-url-row">
              <a href="${shortUrl}" target="_blank" id="result-link" class="result-short-url">${shortUrl}</a>
              <button class="copy-btn" onclick="copyToClipboard('${shortUrl}')" title="Copy">📋</button>
            </div>
            <span class="result-label" style="margin-top: 12px;">Original URL</span>
            <p class="result-original-url">${originalUrl}</p>
          </div>
          <div class="result-qr-block">
            <canvas id="qr-code"></canvas>
          </div>
        </div>
        
        <div class="result-meta">
          <div class="meta-item">
            <span class="meta-label">Expires</span>
            <span class="meta-value">${data.expiresAt ? formatDate(data.expiresAt) : 'Never'}</span>
          </div>
          <button class="analytics-btn" onclick="fetchAnalytics()">📊 View Analytics</button>
        </div>
      </div>
    </div>
  `;

  generateQRCode(shortUrl);
  resultContainer.classList.remove('hidden');
  analyticsSection.classList.add('hidden');
  resultContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function generateQRCode(url) {
  // Use simple canvas-based QR generation or an external library
  // For this project we'll assume the script is loaded in HTML
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const canvas = document.getElementById('qr-code');
    const ctx = canvas.getContext('2d');
    const size = 100;
    canvas.width = size;
    canvas.height = size;
    
    const modules = qr.getModuleCount();
    const pkg = size / modules;
    
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        ctx.fillStyle = qr.isDark(r, c) ? "#080b14" : "#ffffff";
        ctx.fillRect(c * pkg, r * pkg, pkg, pkg);
      }
    }
  } catch (e) { console.error('QR Error', e); }
}

// ── Analytics ──────────────────────────────────
async function fetchAnalytics() {
  if (!currentShortCode) return;
  
  try {
    const res = await fetch(`${API_BASE}/api/v1/analytics/${currentShortCode}`);
    const data = await res.json();

    document.getElementById('stat-total-clicks').textContent = data.totalClicks || '0';
    document.getElementById('stat-created-at').textContent = formatDate(data.createdAt);
    document.getElementById('stat-original-url').textContent = data.originalUrl;

    analyticsSection.classList.remove('hidden');
    analyticsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast('Analytics updated');
  } catch (err) {
    showToast('Failed to load analytics');
  }
}

// ── UI Helpers ─────────────────────────────────
function showToast(message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<div class="toast-icon">✓</div><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('hiding');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('Copied to clipboard!');
  });
}

function addToHistory(data, originalUrl) {
  const item = {
    shortUrl: data.shortUrl,
    originalUrl,
    shortCode: data.shortUrl.split('/').pop()
  };
  history = [item, ...history.filter(h => h.shortCode !== item.shortCode)].slice(0, 10);
  localStorage.setItem('snipurl_history', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No links yet. Start shortening!</div>';
    return;
  }
  historyList.innerHTML = history.map(item => `
    <div class="history-item">
      <div class="history-info">
        <a href="${item.shortUrl}" class="history-short" target="_blank">${item.shortUrl}</a>
        <span class="history-original">${item.originalUrl}</span>
      </div>
      <div class="history-actions">
        <button class="history-copy-btn" onclick="copyToClipboard('${item.shortUrl}')">📋</button>
        <button class="history-copy-btn" onclick="deleteLink('${item.shortCode}')" style="color:#ef4444">🗑️</button>
      </div>
    </div>
  `).join('');
}

async function deleteLink(code) {
  if (!confirm('Delete this link and its analytics?')) return;
  try {
    await fetch(`${API_BASE}/api/v1/link/${code}`, { method: 'DELETE' });
    history = history.filter(h => h.shortCode !== code);
    localStorage.setItem('snipurl_history', JSON.stringify(history));
    renderHistory();
    showToast('Link deleted');
    if (currentShortCode === code) {
      resultContainer.classList.add('hidden');
      analyticsSection.classList.add('hidden');
    }
  } catch (e) { showToast('Delete failed'); }
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function isValidUrl(s) {
  try { return ['http:', 'https:'].includes(new URL(s).protocol); }
  catch { return false; }
}

function showError(m) {
  errorMsg.textContent = m;
  errorMsg.classList.remove('hidden');
}

function hideError() {
  errorMsg.classList.add('hidden');
}

function setLoading(l) {
  shortenBtn.disabled = l;
  shortenBtn.querySelector('span').textContent = l ? '...' : 'Shorten';
}
