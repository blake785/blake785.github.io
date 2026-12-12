let state = { model: '', serial: '', history: [], currentStep: null };
const app = document.getElementById('app');

function render() {
  if (window.location.hash === '#diagnostic') renderDiagnostic();
  else renderHome();
}

function renderHome() {
  app.innerHTML = `
    <header>Climate Masters Diagnostic</header>
    <div class="screen">
      <h1>Enter Equipment</h1>
      <input id="model" placeholder="Model Number" />
      <input id="serial" placeholder="Serial Number" />
      <button class="btn btn-primary" onclick="startDiagnostic()">Start Guided Diagnostic</button>
    </div>`;
}

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model || !state.serial) { alert('Enter model and serial'); return; }
  state.history = [];
  window.location.hash = '#diagnostic';
}

async function getNextStep(history, model, serial) {
  const API_URL = 'https://cm-diagnostic-ai.blake-b48.workers.dev/';
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, serial, history })
    });
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return {
      question: `Equipment: ${model} / ${serial}\nWhat is the main symptom?`,
      options: ['No cooling', 'No heat', 'Error code', 'Other']
    };
  }
}

async function renderDiagnostic() {
  app.innerHTML = '<header>Guided Troubleshooting</header><div class="screen"><div class="loading"><div class="spinner"></div>Loading...</div></div>';
  const step = await getNextStep(state.history, state.model, state.serial);
  state.currentStep = step;
  app.innerHTML = `
    <header>Guided Troubleshooting</header>
    <div class="screen">
      <div class="equipment-tag">${state.model} • ${state.serial}</div>
      <h1 style="white-space:pre-line;">${step.question}</h1>
      ${step.options.map(o => `<button class="option-btn" onclick="selectOption('${o}')">${o}</button>`).join('')}
      <button class="btn btn-secondary" style="margin-top:20px;" onclick="location.hash='#home'">Start Over</button>
    </div>`;
}

function selectOption(opt) {
  state.history.push({ answer: opt });
  renderDiagnostic();
}

window.addEventListener('hashchange', render);
render();
