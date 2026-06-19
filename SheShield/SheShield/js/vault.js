// =============================================
// SHESHIELD – Evidence Vault JS
// =============================================

// ---- PIN LOCK ----
const lockSection = document.getElementById('lockSection');
const vaultContent = document.getElementById('vaultContent');
const pinInput = document.getElementById('pinInput');
const unlockBtn = document.getElementById('unlockBtn');
const pinHint = document.getElementById('pinHint');

const savedPin = localStorage.getItem('sheshield_vault_pin');
if (!savedPin) {
  pinHint.textContent = "First time? Set any 4-digit PIN — you'll use the same PIN next time.";
} else {
  pinHint.textContent = "Enter your 4-digit PIN to unlock.";
}

unlockBtn?.addEventListener('click', tryUnlock);
pinInput?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') tryUnlock();
});
pinInput?.addEventListener('input', () => {
  pinInput.value = pinInput.value.replace(/\D/g, '');
});

function tryUnlock() {
  const entered = pinInput.value.trim();
  if (entered.length !== 4) {
    showPinError('Please enter a 4-digit PIN.');
    return;
  }

  const stored = localStorage.getItem('sheshield_vault_pin');

  if (!stored) {
    // First time — set PIN
    localStorage.setItem('sheshield_vault_pin', entered);
    unlockVault();
  } else if (stored === entered) {
    unlockVault();
  } else {
    showPinError('Incorrect PIN. Try again.');
  }
}

function showPinError(msg) {
  pinInput.classList.add('error');
  pinHint.textContent = msg;
  pinHint.style.color = 'var(--danger)';
  setTimeout(() => pinInput.classList.remove('error'), 300);
  pinInput.value = '';
}

function unlockVault() {
  lockSection.style.display = 'none';
  vaultContent.style.display = 'block';
  renderRecords();
}

// ---- FILE UPLOAD ----
const uploadBox = document.getElementById('uploadBox');
const fileInput = document.getElementById('fileInput');
const previewRow = document.getElementById('previewRow');

let pendingImages = []; // base64 strings waiting to be attached to a record

uploadBox?.addEventListener('click', () => fileInput.click());

uploadBox?.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadBox.classList.add('drag-over');
});
uploadBox?.addEventListener('dragleave', () => uploadBox.classList.remove('drag-over'));
uploadBox?.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadBox.classList.remove('drag-over');
  handleFiles(e.dataTransfer.files);
});

fileInput?.addEventListener('change', () => handleFiles(fileInput.files));

function handleFiles(files) {
  [...files].forEach(file => {
    if (!file.type.startsWith('image/')) return;
    if (file.size > 5 * 1024 * 1024) {
      alert(`${file.name} is too large. Max 5MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      pendingImages.push(e.target.result);
      renderPreviews();
    };
    reader.readAsDataURL(file);
  });
}

function renderPreviews() {
  previewRow.innerHTML = '';
  pendingImages.forEach((src, i) => {
    const div = document.createElement('div');
    div.className = 'preview-thumb';
    div.innerHTML = `<img src="${src}" alt="Preview"/><button class="preview-remove" data-i="${i}">✕</button>`;
    previewRow.appendChild(div);
  });
  previewRow.querySelectorAll('.preview-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      pendingImages.splice(parseInt(btn.dataset.i), 1);
      renderPreviews();
    });
  });
}

// ---- INCIDENT RECORDS (localStorage) ----
const saveRecordBtn = document.getElementById('saveRecordBtn');
const recordsList = document.getElementById('recordsList');
const noRecords = document.getElementById('noRecords');
const exportBtn = document.getElementById('exportBtn');

let records = JSON.parse(localStorage.getItem('sheshield_records') || '[]');

saveRecordBtn?.addEventListener('click', () => {
  const type = document.getElementById('incidentType').value;
  const date = document.getElementById('incidentDate').value;
  const platform = document.getElementById('incidentPlatform').value.trim();
  const desc = document.getElementById('incidentDesc').value.trim();

  if (!desc) {
    alert('Please add a description of the incident.');
    return;
  }

  records.unshift({
    id: Date.now(),
    type,
    date: date || new Date().toISOString().split('T')[0],
    platform: platform || 'Not specified',
    desc,
    images: [...pendingImages]
  });

  localStorage.setItem('sheshield_records', JSON.stringify(records));

  // Reset form
  document.getElementById('incidentPlatform').value = '';
  document.getElementById('incidentDesc').value = '';
  pendingImages = [];
  renderPreviews();
  renderRecords();
});

function renderRecords() {
  recordsList.innerHTML = '';
  if (records.length === 0) {
    noRecords.style.display = 'block';
    return;
  }
  noRecords.style.display = 'none';

  records.forEach(r => {
    const div = document.createElement('div');
    div.className = 'record-card';
    const thumb = r.images && r.images.length > 0
      ? `<img src="${r.images[0]}" class="record-thumb" alt="Evidence"/>`
      : `<div class="record-thumb-placeholder">📝</div>`;

    div.innerHTML = `
      ${thumb}
      <div class="record-body">
        <div class="record-top-row">
          <span class="record-type">${r.type}</span>
          <span class="record-date">${formatDate(r.date)}</span>
        </div>
        <div class="record-platform">📍 ${r.platform}</div>
        <p class="record-desc">${escapeHtml(r.desc)}</p>
      </div>
      <button class="record-delete" data-id="${r.id}">Delete</button>
    `;
    recordsList.appendChild(div);
  });

  recordsList.querySelectorAll('.record-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Delete this record permanently?')) return;
      records = records.filter(r => r.id !== parseInt(btn.dataset.id));
      localStorage.setItem('sheshield_records', JSON.stringify(records));
      renderRecords();
    });
  });
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---- EXPORT ----
exportBtn?.addEventListener('click', () => {
  if (records.length === 0) {
    alert('No records to export yet.');
    return;
  }
  let text = 'SHESHIELD — EVIDENCE VAULT EXPORT\n';
  text += '=====================================\n\n';
  records.forEach((r, i) => {
    text += `Record ${i + 1}\n`;
    text += `Type: ${r.type}\n`;
    text += `Date: ${formatDate(r.date)}\n`;
    text += `Platform: ${r.platform}\n`;
    text += `Description: ${r.desc}\n`;
    text += `Attached Images: ${r.images.length}\n`;
    text += '-------------------------------------\n\n';
  });

  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sheshield-evidence-${new Date().toISOString().split('T')[0]}.txt`;
  a.click();
  URL.revokeObjectURL(url);
});

console.log('📁 Evidence Vault loaded');
