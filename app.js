let state = { model: '', serial: '', history: [], currentStep: null };
const app = document.getElementById('app');

function render() {
  const hash = window.location.hash || '#home';
  if (hash === '#diagnostic') renderDiagnostic();
  else if (hash === '#summary') renderSummary();
  else renderHome();
}

function renderHome() {
  app.innerHTML = `
    <header>Climate Masters Diagnostic</header>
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

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model) {
    alert('Please enter a model number.');
    return;
  }
  state.history = [];
  state.currentStep = null;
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
  state.history.push({
    question: state.currentStep.question,
    options: [...state.currentStep.options],
    answer: opt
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

  app.innerHTML = `
    <header>Session Complete</header>
    <div class="screen">
      <div class="equipment-tag">${equipTag}</div>
      <h1>Diagnostic Summary</h1>
      <div class="history" style="margin-top:16px;">
        ${steps || '<p>No steps recorded.</p>'}
      </div>
      <div style="display:flex; gap:10px; margin-top:28px; flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="location.hash='#home'">New Diagnostic</button>
        <button class="btn btn-secondary" onclick="showMapping()">View Full Path</button>
      </div>
    </div>`;
}

function showMapping() {
  const lines = [
    `Model: ${state.model}`,
    state.serial ? `Serial: ${state.serial}` : 'Serial: (not entered)',
    ...state.history.map((h, i) => `${i + 1}. ${h.question} → ${h.answer}`)
  ];
  if (state.currentStep) lines.push(`\nCurrent: ${state.currentStep.question}`);
  alert('Diagnostic Path:\n\n' + lines.join('\n'));
}

function showWarranty() {
  if (!state.serial) {
    alert('Enter a serial number to check warranty information.');
    return;
  }
  alert(`Warranty lookup\nModel: ${state.model}\nSerial: ${state.serial}\n\n(Details will appear here once a lookup service is connected.)`);
}

window.addEventListener('hashchange', render);
render();
