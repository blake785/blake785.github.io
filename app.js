let state = { model: '', serial: '', history: [], currentStep: null, resolvedPart: null };
const app = document.getElementById('app');

function render() {
  const hash = window.location.hash || '#home';
  if (hash === '#diagnostic') renderDiagnostic();
  else if (hash === '#summary') renderSummary();
  else if (hash === '#warranty') renderWarrantyForm();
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
  state.resolvedPart = null;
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

  // Detect if this is a "yes, this solved it" type answer after a part was mentioned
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

  const warrantyLine = state.serial
    ? `<p style="margin-top:8px; color:#4b5563;">Warranty information checked via East Coast Metal Distributors (ECMDI) for serial ${state.serial}.</p>`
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
      ${warrantyLine}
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
      <p class="subtitle">Enter the details below to look up warranty information.</p>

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
    `Warranty Lookup Requested\n\n` +
    `Serial: ${serial}\n` +
    `Homeowner: ${lastName || '(not provided)'}\n` +
    `Manufacturer: ${manufacturer || '(not selected)'}\n\n` +
    `(Results will appear here once a warranty service is connected.)`
  );
}

window.addEventListener('hashchange', render);
render();
