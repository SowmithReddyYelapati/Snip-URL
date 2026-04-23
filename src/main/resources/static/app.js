/* =============================================
   SnipURL – Frontend Logic
   ============================================= */

const API_BASE = '';  // same origin (Spring Boot serves both)

// ── State ──────────────────────────────────────
let currentShortCode = null;
let history = JSON.parse(localStorage.getItem('snipurl_history') || '[]');

// ── DOM refs ───────────────────────────────────
const originalUrlInput  = document.getElementById('original-url');
const shortenBtn        = document.getElementById('shorten-btn');
const errorMsg          = document.getElementById('error-msg');
const resultCard        = document.getElementById('result-card');
const resultShortUrl    = document.getElementById('result-short-url');
const resultOriginalUrl = document.getElementById('result-original-url');
const resultExpiry      = document.getElementById('result-expiry');
const analyticsSection  = document.getElementById('analytics-section');
const historyList       = document.getElementById('history-list');

// ── Init ───────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  renderHistory();
  originalUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') shortenUrl();
  });
});

// ── Shorten URL ────────────────────────────────
async function shortenUrl() {
  const url      = originalUrlInput.value.trim();
  const expDays  = document.getElementById('expiry-select').value;
  const alias    = document.getElementById('custom-alias').value.trim();

  hideError();
  if (!url) { showError('Please enter a URL to shorten.'); return; }
  if (!isValidUrl(url)) { showError('Please enter a valid URL (include https://).'); return; }

  setLoading(true);

  const body = { originalUrl: url };
  if (expDays) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + parseInt(expDays));
    body.expiresAt = expiresAt.toISOString().slice(0, 19);
  }
  if (alias) {
    body.customAlias = alias;
  }

  try {
    const res = await fetch(`${API_BASE}/api/v1/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Server error (${res.status})`);
    }

    const data = await res.json();
    displayResult(data, url);
    addToHistory(data, url);

  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ── Display result ─────────────────────────────
function displayResult(data, originalUrl) {
  const shortUrl = data.shortUrl;
  currentShortCode = shortUrl.split('/').pop();

  resultShortUrl.href = shortUrl;
  resultShortUrl.textContent = shortUrl;
  
  resultOriginalUrl.textContent = originalUrl;
  resultExpiry.textContent = data.expiresAt
    ? formatDate(data.expiresAt)
    : 'Never';

  generateQRCode(shortUrl);

  resultCard.classList.remove('hidden');
  analyticsSection.classList.add('hidden');

  setTimeout(() => resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
}

function generateQRCode(url) {
  new QRious({
    element: document.getElementById('qr-code'),
    value: url,
    size: 200,
    background: 'white',
    foreground: '#080b14'
  });
}

// ── Copy to clipboard ──────────────────────────
async function copyToClipboard() {
  const url = resultShortUrl.textContent;

  try {
    await navigator.clipboard.writeText(url);
    const copyIcon = document.getElementById('copy-icon');
    copyIcon.textContent = '✅';
    setTimeout(() => { copyIcon.textContent = '📋'; }, 2000);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

// ── Analytics ──────────────────────────────────
async function fetchAnalytics() {
  if (!currentShortCode) return;

  const btn = document.getElementById('analytics-trigger-btn');
  btn.textContent = '⏳ Loading...';
  btn.disabled = true;

  try {
    const res = await fetch(`${API_BASE}/api/v1/analytics/${currentShortCode}`);
    if (!res.ok) throw new Error('Analytics fetch failed');

    const data = await res.json();

    document.getElementById('stat-clicks').textContent  = data.totalClicks ?? '0';
    document.getElementById('stat-created').textContent = data.createdAt ? formatDate(data.createdAt) : '—';
    document.getElementById('stat-original').textContent = data.originalUrl ?? '—';

    analyticsSection.classList.remove('hidden');
    analyticsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (err) {
    alert('Could not load analytics: ' + err.message);
  } finally {
    btn.textContent = '📊 View Analytics';
    btn.disabled = false;
  }
}

// ── History ────────────────────────────────────
function addToHistory(data, originalUrl) {
  const item = {
    shortUrl: data.shortUrl,
    originalUrl,
    createdAt: new Date().toISOString(),
    shortCode: data.shortUrl.split('/').pop(),
  };
  history = history.filter(h => h.shortUrl !== item.shortUrl);
  history.unshift(item);
  if (history.length > 20) history = history.slice(0, 20);
  localStorage.setItem('snipurl_history', JSON.stringify(history));
  renderHistory();
}

// ── Deletion ───────────────────────────────────
async function deleteLink(shortCode, idx) {
  if (!confirm('Are you sure you want to delete this link? This will also wipe its analytics.')) return;

  try {
    const res = await fetch(`${API_BASE}/api/v1/link/${shortCode}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');

    // Remove from history
    history = history.filter(h => h.shortCode !== shortCode);
    localStorage.setItem('snipurl_history', JSON.stringify(history));
    renderHistory();

    // If current result is the one deleted, hide it
    if (currentShortCode === shortCode) {
      resultCard.classList.add('hidden');
      analyticsSection.classList.add('hidden');
      currentShortCode = null;
    }

  } catch (err) {
    alert('Error deleting link: ' + err.message);
  }
}

// ── History ────────────────────────────────────
function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<p class="history-empty">Your shortened links will appear here.</p>';
    return;
  }
  historyList.innerHTML = history.map((item, idx) => `
    <div class="history-item">
      <div class="history-info">
        <a class="history-short" href="${escapeHtml(item.shortUrl)}" target="_blank" rel="noopener">
          ${escapeHtml(item.shortUrl)}
        </a>
        <span class="history-original" title="${escapeHtml(item.originalUrl)}">
          ${escapeHtml(item.originalUrl)}
        </span>
      </div>
      <div class="history-actions">
        <button class="history-copy-btn" onclick="copyHistoryItem(${idx})" title="Copy">📋</button>
        <button class="history-copy-btn" onclick="deleteLink('${item.shortCode}', ${idx})" title="Delete" style="color: #ef4444">🗑️</button>
      </div>
    </div>
  `).join('');
}

async function copyHistoryItem(idx) {
  const item = history[idx];
  try {
    await navigator.clipboard.writeText(item.shortUrl);
    const btns = document.querySelectorAll('.history-copy-btn');
    if (btns[idx]) {
      btns[idx].textContent = '✅';
      setTimeout(() => { btns[idx].textContent = '📋'; }, 2000);
    }
  } catch { /* ignore */ }
}

// ── Helpers ────────────────────────────────────
function isValidUrl(string) {
  try { return ['http:', 'https:'].includes(new URL(string).protocol); }
  catch { return false; }
}

function formatDate(dateStr) {
  try {
    // Handle both ISO and LocalDateTime array format
    const d = Array.isArray(dateStr)
      ? new Date(dateStr[0], dateStr[1]-1, dateStr[2])
      : new Date(dateStr);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch { return dateStr; }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove('hidden');
}

function hideError() {
  errorMsg.classList.add('hidden');
  errorMsg.textContent = '';
}

function setLoading(loading) {
  shortenBtn.disabled = loading;
  shortenBtn.innerHTML = loading
    ? '<span class="spinner"></span>'
    : '<span class="btn-text">Shorten It</span><span class="btn-icon">→</span>';
}
