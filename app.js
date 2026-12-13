let state = { model: '', serial: '', history: [], currentStep: null, resolvedPart: null };
const app = document.getElementById('app');
const SESSIONS_KEY = 'cm_diagnostic_sessions';
const OWNERS_KEY = 'cm_owner_history';

function render() {
  const hash = window.location.hash || '#home';
  if (hash === '#diagnostic') renderDiagnostic();
  else if (hash === '#summary') renderSummary();
  else if (hash === '#warranty') renderWarrantyForm();
  else if (hash === '#sessions') renderSessions();
  else if (hash === '#owners') renderOwners();
  else renderHome();
}

function saveSession() {
  const sessions = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
  const session = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    model: state.model,
    serial: state.serial || '',
    history: state.history,
    resolvedPart: state.resolvedPart || null
  };
  sessions.unshift(session);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
}

function saveOwner() {
  if (!state.serial) return;
  const owners = JSON.parse(localStorage.getItem(OWNERS_KEY) || '[]');
  const entry = {
    serial: state.serial,
    model: state.model,
    lastName: '',
    date: new Date().toLocaleString()
  };
  if (!owners.some(o => o.serial === state.serial)) {
    owners.unshift(entry);
    localStorage.setItem(OWNERS_KEY, JSON.stringify(owners.slice(0, 100)));
  }
}

function renderHome() {
  app.innerHTML = `
    <header style="display:flex; align-items:center; justify-content:space-between; padding:12px 16px;">
      <div style="position:relative;">
        <button onclick="toggleMenu()" style="background:none; border:none; color:white; font-size:24px; cursor:pointer;">☰</button>
        <div id="menu" style="display:none; position:absolute; top:40px; left:0; background:white; border-radius:10px; box-shadow:0 4px 12px rgba(0,0,0,0.15); min-width:220px; z-index:100;">
          <a href="#warranty" onclick="closeMenu()" style="display:block; padding:12px 16px; color:#1e3a5f; text-decoration:none; border-bottom:1px solid #eee;">Warranty info</a>
          <a href="#sessions" onclick="closeMenu()" style="display:block; padding:12px 16px; color:#1e3a5f; text-decoration:none; border-bottom:1px solid #eee;">My Sessions</a>
          <a href="#owners" onclick="closeMenu()" style="display:block; padding:12px 16px; color:#1e3a5f; text-decoration:none;">Serial / Homeowner History</a>
        </div>
      </div>
      <div>Climate Masters Diagnostic</div>
      <div style="width:24px;"></div>
    </header>
    <div class="screen">
      <h1>Equipment Information</h1>
      <p class="subtitle">Enter the model number to begin. Serial is optional but improves accuracy.</p>

      <label class="field-label">Model Number</label>
      <input id="model" placeholder="e.g. GSXC160481" value="${state.model}" />

      <label class="field-label">Serial Number <span class="optional">(optional)</span></label>
      <input id="serial" placeholder="e.g. 2302058583" value="${state.serial}" />

      <button class="btn btn-primary" onclick="startDiagnostic()">Start Guided Diagnostic</button>
    </div>`;
}

function toggleMenu() {
  const menu = document.getElementById('menu');
  if (menu) menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}
function closeMenu() {
  const menu = document.getElementById('menu');
  if (menu) menu.style.display = 'none';
}

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model) {
    alert('Please enter a model number.');
    return;
  }
  state.history = [];
  state.currentStep = null;
  state.resolvedPart = null;
  saveOwner();
  window.location.hash = '#diagnostic';
}

async function getNextStep(history, model, serial) {
  const API_URL = 'https://cm-diagnostic-ai.blake-b48.workers.dev/';
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        serial,
        history: history.map(h => ({ question: h.question, answer: h.answer }))
      })
    });
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    if (!data.question || !Array.isArray(data.options)) throw new Error('Bad response');
    return data;
  } catch (err) {
    console.warn(err);
    return {
      question: `Equipment: ${model}${serial ? ' / ' + serial : ''}\nWhat is the main symptom?`,
      options: ['No cooling', 'No heat', 'Error code', 'Other']
    };
  }
}

async function renderDiagnostic() {
  app.innerHTML = '<header>Guided Troubleshooting</header><div class="screen"><div class="loading"><div class="spinner"></div>Analyzing...</div></div>';

  if (!state.currentStep) {
    state.currentStep = await getNextStep(state.history, state.model, state.serial);
  }

  const step = state.currentStep;

  // Detect end of call
  if (step.question.toLowerCase().includes('service call complete') ||
      step.question.toLowerCase().includes('operating normally') ||
      step.options.some(o => o.toLowerCase().includes('close ticket'))) {
    saveSession();
    window.location.hash = '#summary';
    return;
  }

  const backButton = state.history.length > 0
    ? `<button class="btn btn-secondary" onclick="goBack()">← Back</button>`
    : '';

  const equipTag = state.serial ? `${state.model} • ${state.serial}` : state.model;

  app.innerHTML = `
    <header>Guided Troubleshooting</header>
    <div class="screen">
      <div class="equipment-tag">${equipTag}</div>
      <h1 style="white-space:pre-line;">${step.question}</h1>
      ${step.options.map(o => `<button class="option-btn" onclick="selectOption('${o.replace(/'/g, "\\'")}')">${o}</button>`).join('')}
      <div id="other-box" style="display:none; margin-top:16px;">
        <label class="field-label">Explain</label>
        <input id="other-input" placeholder="Type here and explain" />
        <button class="btn btn-primary" style="margin-top:12px;" onclick="submitOther()">Submit</button>
      </div>
      <div style="display:flex; gap:10px; margin-top:24px; flex-wrap:wrap;">
        ${backButton}
        <button class="btn btn-secondary" onclick="refreshCurrent()">Refresh</button>
        <button class="btn btn-secondary" onclick="endSession()">End Session</button>
        <button class="btn btn-secondary" onclick="location.hash='#home'">Start Over</button>
        <button class="btn btn-secondary" onclick="showMapping()">Mapping</button>
        <button class="btn btn-secondary" onclick="showWarranty()">Warranty</button>
      </div>
    </div>`;
}

function selectOption(opt) {
  if (!state.currentStep) return;

  if (opt.toLowerCase().includes('other')) {
    const box = document.getElementById('other-box');
    if (box) {
      box.style.display = 'block';
      const input = document.getElementById('other-input');
      if (input) input.focus();
    }
    return;
  }

  if (opt.toLowerCase().includes('yes') && state.currentStep.question.toLowerCase().includes('part')) {
    const match = state.currentStep.question.match(/([A-Z0-9]{4,}-[A-Z0-9]+|[A-Z]{2,}\d{3,})/i);
    if (match) state.resolvedPart = match[0];
  }

  state.history.push({
    question: state.currentStep.question,
    options: [...state.currentStep.options],
    answer: opt
  });
  state.currentStep = null;
  renderDiagnostic();
}

function submitOther() {
  const input = document.getElementById('other-input');
  const text = input ? input.value.trim() : '';
  if (!text) {
    alert('Please type an explanation.');
    return;
  }
  state.history.push({
    question: state.currentStep.question,
    options: [...state.currentStep.options],
    answer: `Other: ${text}`
  });
  state.currentStep = null;
  renderDiagnostic();
}

function goBack() {
  if (state.history.length === 0) return;
  const previous = state.history.pop();
  state.currentStep = {
    question: previous.question,
    options: previous.options
  };
  renderDiagnostic();
}

function refreshCurrent() {
  renderDiagnostic();
}

function endSession() {
  saveSession();
  window.location.hash = '#summary';
}

function renderSummary() {
  const equipTag = state.serial ? `${state.model} • ${state.serial}` : state.model;
  const steps = state.history.map((h, i) => `
    <div class="history-item">
      <strong>Step ${i + 1}</strong><br>
      <span class="q">${h.question}</span><br>
      <span class="a">→ ${h.answer}</span>
    </div>
  `).join('');

  const partLine = state.resolvedPart
    ? `<p style="margin-top:16px;"><strong>Part that fixed the issue:</strong> ${state.resolvedPart}</p>`
    : '';

  app.innerHTML = `
    <header>Session Complete</header>
    <div class="screen">
      <div class="equipment-tag">${equipTag}</div>
      <h1>Diagnostic Summary</h1>
      <div class="history" style="margin-top:16px;">
        ${steps || '<p>No steps recorded.</p>'}
      </div>
      ${partLine}
      <div style="display:flex; gap:10px; margin-top:28px; flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="location.hash='#home'">New Diagnostic</button>
        <button class="btn btn-secondary" onclick="location.hash='#sessions'">My Sessions</button>
      </div>
    </div>`;
}

function renderSessions() {
  const sessions = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
  const list = sessions.length
    ? sessions.map(s => `
        <div style="border:1px solid #e5e7eb; border-radius:10px; padding:14px; margin-bottom:12px; background:white;">
          <strong>${s.model}${s.serial ? ' • ' + s.serial : ''}</strong><br>
          <span style="color:#6b7280; font-size:13px;">${s.date}</span><br>
          ${s.resolvedPart ? `<span style="color:#1e40af;">Part: ${s.resolvedPart}</span><br>` : ''}
          <span style="font-size:13px; color:#4b5563;">${s.history.length} step${s.history.length === 1 ? '' : 's'}</span>
        </div>
      `).join('')
    : '<p style="color:#6b7280;">No sessions saved yet.</p>';

  app.innerHTML = `
    <header>My Sessions</header>
    <div class="screen">
      <h1>Saved Sessions</h1>
      <p class="subtitle">Previous diagnostics saved on this device.</p>
      ${list}
      <button class="btn btn-secondary" style="margin-top:20px; width:100%;" onclick="location.hash='#home'">Back to Home</button>
    </div>`;
}

function renderOwners() {
  const owners = JSON.parse(localStorage.getItem(OWNERS_KEY) || '[]');
  const list = owners.length
    ? owners.map(o => `
        <div style="border:1px solid #e5e7eb; border-radius:10px; padding:14px; margin-bottom:12px; background:white;">
          <strong>${o.serial}</strong><br>
          <span style="color:#6b7280; font-size:13px;">${o.model} • ${o.date}</span>
        </div>
      `).join('')
    : '<p style="color:#6b7280;">No serial numbers recorded yet.</p>';

  app.innerHTML = `
    <header>Serial / Homeowner History</header>
    <div class="screen">
      <h1>Recorded Serials</h1>
      <p class="subtitle">Serial numbers entered on this device.</p>
      ${list}
      <button class="btn btn-secondary" style="margin-top:20px; width:100%;" onclick="location.hash='#home'">Back to Home</button>
    </div>`;
}

function showMapping() {
  const lines = [
    `Model: ${state.model}`,
    state.serial ? `Serial: ${state.serial}` : 'Serial: (not entered)',
    ...state.history.map((h, i) => `${i + 1}. ${h.question} → ${h.answer}`)
  ];
  if (state.currentStep) lines.push(`\nCurrent: ${state.currentStep.question}`);
  if (state.resolvedPart) lines.push(`\nPart used: ${state.resolvedPart}`);
  alert('Diagnostic Path:\n\n' + lines.join('\n'));
}

function showWarranty() {
  window.location.hash = '#warranty';
}

function renderWarrantyForm() {
  app.innerHTML = `
    <header>Warranty Lookup</header>
    <div class="screen">
      <h1>Check Warranty</h1>
      <p class="subtitle">Enter the details below.</p>

      <label class="field-label">Serial Number</label>
      <input id="w-serial" placeholder="Serial number" value="${state.serial || ''}" />

      <label class="field-label">Homeowner Last Name</label>
      <input id="w-lastname" placeholder="Last name" />

      <label class="field-label">Manufacturer</label>
      <select id="w-manufacturer" style="width:100%; padding:14px 16px; font-size:16px; border:1px solid #d1d5db; border-radius:10px; margin-bottom:8px; background:white;">
        <option value="">Select manufacturer</option>
        <option value="Goodman">Goodman</option>
        <option value="Daikin">Daikin</option>
        <option value="Amana">Amana</option>
        <option value="Carrier">Carrier</option>
        <option value="Trane">Trane</option>
        <option value="Lennox">Lennox</option>
        <option value="Rheem">Rheem</option>
        <option value="York">York</option>
        <option value="Other">Other</option>
      </select>

      <div style="display:flex; gap:10px; margin-top:24px;">
        <button class="btn btn-primary" style="flex:1;" onclick="lookupWarranty()">Look Up Warranty</button>
        <button class="btn btn-secondary" style="flex:1;" onclick="history.back()">Cancel</button>
      </div>
    </div>`;
}

function lookupWarranty() {
  const serial = document.getElementById('w-serial').value.trim().toUpperCase();
  const lastName = document.getElementById('w-lastname').value.trim();
  const manufacturer = document.getElementById('w-manufacturer').value;

  if (!serial) {
    alert('Please enter a serial number.');
    return;
  }

  alert(
    `Warranty Lookup Submitted\n\n` +
    `Serial: ${serial}\n` +
    `Homeowner: ${lastName || '(not provided)'}\n` +
    `Manufacturer: ${manufacturer || '(not selected)'}\n\n` +
    `(Live results will appear here once a warranty service is connected.)`
  );
}

window.addEventListener('hashchange', render);
render();
