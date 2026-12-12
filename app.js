let state = { model: '', serial: '', homeowner: '', manufacturer: '', history: [], currentStep: null };
const app = document.getElementById('app');

function render() {
  if (window.location.hash === '#diagnostic') renderDiagnostic();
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

      <button class="btn btn-primary" onclick="startDiagnostic()">Start Guided Diagnostic</button>
    </div>`;
}

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model) { alert('Please enter a model number.'); return; }

  if (state.serial) {
    state.homeowner = prompt("Homeowner's Last Name (for ECMDI warranty):") || '';
    state.manufacturer = prompt("Manufacturer (e.g. Goodman, Daikin, Amana):") || '';
  } else {
    state.homeowner = '';
    state.manufacturer = '';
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
        homeowner: state.homeowner, 
        manufacturer: state.manufacturer,
        history 
      })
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
        <button class="btn btn-secondary" onclick="location.hash='#home'">Start Over</button>
        <button class="btn btn-secondary" onclick="showMapping()">Mapping</button>
        <button class="btn btn-secondary" onclick="showWarranty()">Warranty</button>
      </div>
    </div>`;
}

function selectOption(opt) {
  state.history.push({
    question: state.currentStep.question,
    options: [...state.currentStep.options],
    answer: opt
  });
  state.currentStep = null;
  renderDiagnostic();
}

function goBack() {
  if (state.history.length > 0) {
    const previous = state.history.pop();
    state.currentStep = { question: previous.question, options: previous.options };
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

function showWarranty() {
  if (!state.serial) {
    alert('Enter a serial number to check warranty.');
    return;
  }
  const info = [
    `Model: ${state.model}`,
    `Serial: ${state.serial}`,
    state.homeowner ? `Homeowner: ${state.homeowner}` : 'Homeowner: (not entered)',
    state.manufacturer ? `Manufacturer: ${state.manufacturer}` : 'Manufacturer: (not entered)',
    '',
    'The Field Diagnostic Bot can run an ECMDI warranty lookup with this information.',
    'Tap an option in the diagnostic flow or ask the bot directly.'
  ].join('\n');
  alert(info);
}

window.addEventListener('hashchange', render);
render();
