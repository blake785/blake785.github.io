let state = { 
  model: '', serial: '', homeowner: '', manufacturer: '', 
  history: [], currentStep: null, warrantyInfo: '', showOther: false,
  sessionSummary: '', sessionTranscript: ''
};
const app = document.getElementById('app');

const manufacturers = [
  'Goodman', 'Amana', 'Daikin', 'Rheem', 'Ruud', 'Carrier', 
  'Bryant', 'Payne', 'Trane', 'American Standard', 'Lennox', 
  'York', 'Gree', 'Mitsubishi', 'Fujitsu', 'Other'
];

function render() {
  const hash = window.location.hash;
  if (hash === '#diagnostic') renderDiagnostic();
  else if (hash === '#complete') renderComplete();
  else renderHome();
}

function renderHome() {
  app.innerHTML = `
    <header>Climate Masters Diagnostic</header>
    <div class="screen">
      <h1>Equipment Information</h1>
      <p class="subtitle">Enter the model number to begin. Serial is optional but improves accuracy and enables warranty lookup.</p>
      <label class="field-label">Model Number</label>
      <input id="model" placeholder="e.g. GSXC160481" autocomplete="off" />
      <label class="field-label">Serial Number <span class="optional">(optional)</span></label>
      <input id="serial" placeholder="e.g. 2302058583" autocomplete="off" />
      <div id="extraFields" style="display:none;">
        <label class="field-label">Homeowner's Last Name</label>
        <input id="homeowner" placeholder="Last name" autocomplete="off" />
        <label class="field-label">Manufacturer</label>
        <select id="manufacturer">
          <option value="">Select manufacturer...</option>
          ${manufacturers.map(m => `<option value="${m}">${m}</option>`).join('')}
        </select>
      </div>
      <button class="btn btn-primary" onclick="startDiagnostic()">Start Guided Diagnostic</button>
    </div>`;

  document.getElementById('serial').addEventListener('input', (e) => {
    document.getElementById('extraFields').style.display = e.target.value.trim() ? 'block' : 'none';
  });
}

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model) { alert('Please enter a model number.'); return; }

  if (state.serial) {
    state.homeowner = document.getElementById('homeowner')?.value.trim() || '';
    state.manufacturer = document.getElementById('manufacturer')?.value || '';
  } else {
    state.homeowner = '';
    state.manufacturer = '';
  }

  state.history = [];
  state.currentStep = null;
  state.warrantyInfo = '';
  state.showOther = false;
  state.sessionSummary = '';
  state.sessionTranscript = '';
  window.location.hash = '#diagnostic';
}

async function getNextStep(history, model, serial) {
  const API_URL = 'https://cm-diagnostic-ai.blake-b48.workers.dev/';
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, serial, homeowner: state.homeowner, manufacturer: state.manufacturer, history })
    });
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return {
      question: `Equipment: ${model}${serial ? ' / ' + serial : ''}\nWhat is the main symptom?`,
      options: ['No cooling', 'No heat', 'Error code', 'Other']
    };
  }
}

async function renderDiagnostic() {
  app.innerHTML = '<header>Guided Troubleshooting</header><div class="screen"><div class="loading"><div class="spinner"></div>Analyzing...</div></div>';
  let step = state.currentStep;
  if (!step) {
    step = await getNextStep(state.history, state.model, state.serial);
    state.currentStep = step;
  }

  const options = step.options.includes('Other') ? step.options : [...step.options, 'Other'];
  const backButton = state.history.length > 0 ? `<button class="btn btn-secondary" onclick="goBack()">← Back</button>` : '';
  const equipTag = state.serial ? `${state.model} • ${state.serial}` : state.model;

  const otherBox = state.showOther ? `
    <div style="margin-top:12px;">
      <textarea id="otherDetails" placeholder="Explain the details..." style="width:100%; min-height:80px; padding:12px; border-radius:8px; border:1px solid #ccc;"></textarea>
      <button class="btn btn-primary" style="margin-top:8px;" onclick="submitOther()">Submit Details</button>
    </div>` : '';

  app.innerHTML = `
    <header>Guided Troubleshooting</header>
    <div class="layout">
      <div class="diagnostic-panel">
        <div class="equipment-tag">${equipTag}</div>
        <h1 style="white-space:pre-line;">${step.question}</h1>
        ${options.map(o => `<button class="option-btn" onclick="selectOption('${o.replace(/'/g, "\\'")}')">${o}</button>`).join('')}
        ${otherBox}
        <div style="display:flex; gap:10px; margin-top:20px; flex-wrap:wrap;">
          ${backButton}
          <button class="btn btn-secondary" onclick="location.hash='#home'">Start Over</button>
          <button class="btn btn-secondary" onclick="showMapping()">Mapping</button>
          <button class="btn btn-secondary" onclick="showWarranty()">Warranty</button>
          <button class="btn btn-primary" onclick="endSession()">End Session</button>
        </div>
      </div>
      <div class="chat-panel">
        <div class="chat-header">Warranty Info</div>
        <div class="chat-messages" id="chatMessages">${state.warrantyInfo || '<div class="chat-placeholder">Warranty details will appear here.</div>'}</div>
        <div class="chat-input">
          <input id="warrantyNote" placeholder="Add a note..." />
          <button onclick="addWarrantyNote()">Add</button>
        </div>
      </div>
    </div>`;
}

function selectOption(opt) {
  if (opt === 'Other') {
    state.showOther = true;
    renderDiagnostic();
    return;
  }
  state.showOther = false;
  state.history.push({ question: state.currentStep.question, options: [...state.currentStep.options], answer: opt });
  state.currentStep = null;
  renderDiagnostic();
}

function submitOther() {
  const details = document.getElementById('otherDetails').value.trim();
  if (!details) { alert('Please enter details.'); return; }
  state.showOther = false;
  state.history.push({
    question: state.currentStep.question,
    options: [...state.currentStep.options],
    answer: `Other: ${details}`
  });
  state.currentStep = null;
  renderDiagnostic();
}

function goBack() {
  if (state.history.length > 0) {
    const previous = state.history.pop();
    state.currentStep = { question: previous.question, options: previous.options };
    state.showOther = false;
    renderDiagnostic();
  }
}

function showMapping() {
  const path = [
    `Model: ${state.model}`,
    state.serial ? `Serial: ${state.serial}` : 'Serial: (not entered)',
    state.homeowner ? `Homeowner: ${state.homeowner}` : '',
    state.manufacturer ? `Manufacturer: ${state.manufacturer}` : '',
    ...state.history.map((h, i) => `${i + 1}. ${h.question} → ${h.answer}`)
  ].filter(Boolean);
  const current = state.currentStep ? `\n\nCurrent: ${state.currentStep.question}` : '';
  alert('Diagnostic Path:\n\n' + path.join('\n') + current);
}

async function showWarranty() {
  if (!state.serial) {
    alert('Enter a serial number to check warranty.');
    return;
  }

  state.warrantyInfo = '<div class="chat-msg">Checking ECMDI warranty...</div>' + (state.warrantyInfo || '');
  renderDiagnostic();

  try {
    const res = await fetch('https://cm-diagnostic-ai.blake-b48.workers.dev/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'warranty',
        model: state.model,
        serial: state.serial,
        homeowner: state.homeowner,
        manufacturer: state.manufacturer
      })
    });
    const data = await res.json();
    const result = data.warranty || 'No warranty information returned.';
    state.warrantyInfo = `<div class="chat-msg"><strong>ECMDI Warranty</strong><br>${result.replace(/\n/g, '<br>')}</div>` + state.warrantyInfo.replace('Checking ECMDI warranty...', '');
  } catch (err) {
    state.warrantyInfo = `<div class="chat-msg">Error checking warranty. Try again.</div>` + state.warrantyInfo;
  }
  renderDiagnostic();
}

function addWarrantyNote() {
  const note = document.getElementById('warrantyNote').value.trim();
  if (!note) return;
  state.warrantyInfo = `<div class="chat-msg">${note}</div>` + (state.warrantyInfo || '');
  renderDiagnostic();
}

async function endSession() {
  app.innerHTML = '<header>Session Complete</header><div class="screen"><div class="loading"><div class="spinner"></div>Generating summary...</div></div>';

  const transcript = [
    `Model: ${state.model}`,
    state.serial ? `Serial: ${state.serial}` : 'Serial: (not entered)',
    state.homeowner ? `Homeowner: ${state.homeowner}` : '',
    state.manufacturer ? `Manufacturer: ${state.manufacturer}` : '',
    '',
    '--- Session Steps ---',
    ...state.history.map((h, i) => `${i + 1}. Q: ${h.question}\n   A: ${h.answer}`)
  ].filter(Boolean).join('\n');

  state.sessionTranscript = transcript;

  try {
    const res = await fetch('https://cm-diagnostic-ai.blake-b48.workers.dev/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'end',
        model: state.model,
        serial: state.serial,
        homeowner: state.homeowner,
        manufacturer: state.manufacturer,
        history: state.history
      })
    });
    const data = await res.json();
    state.sessionSummary = data.summary || 'Unable to generate detailed summary.';
  } catch {
    state.sessionSummary = 'Summary generation failed. Review the transcript below.';
  }

  window.location.hash = '#complete';
}

function renderComplete() {
  app.innerHTML = `
    <header>Session Complete</header>
    <div class="screen">
      <h1>Diagnostic Summary</h1>
      <div class="summary-box">
        <h2>Analysis</h2>
        <pre style="white-space:pre-wrap; font-family:inherit; line-height:1.5;">${state.sessionSummary}</pre>
      </div>
      <div class="summary-box" style="margin-top:24px;">
        <h2>Full Session Transcript</h2>
        <pre style="white-space:pre-wrap; font-family:inherit; line-height:1.5; font-size:14px;">${state.sessionTranscript}</pre>
      </div>
      <button class="btn btn-primary" style="margin-top:24px;" onclick="location.hash='#home'">Start New Session</button>
    </div>`;
}

window.addEventListener('hashchange', render);
render();
