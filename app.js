// Climate Masters Diagnostic PWA
// Ready to wire to Field Diagnostic Bot / xAI API

let state = {
  model: '',
  serial: '',
  photo: null,
  history: [],
  currentStep: null
};

const app = document.getElementById('app');

function render() {
  const path = window.location.hash || '#home';
  if (path === '#home' || path === '') renderHome();
  else if (path === '#diagnostic') renderDiagnostic();
}

function renderHome() {
  app.innerHTML = `
    <header>Climate Masters Diagnostic</header>
    <div class="screen">
      <h1>Enter Equipment</h1>
      <p class="subtitle">Start every call with the model and serial number.</p>
      
      <input id="model" placeholder="Model Number (e.g. GSXC160481)" value="${state.model}" />
      <input id="serial" placeholder="Serial Number" value="${state.serial}" />
      
      <button class="btn btn-secondary" onclick="takePhoto()">📷 Take Photo of Data Plate</button>
      ${state.photo ? `<img class="photo-preview" src="${state.photo}" />` : ''}
      
      <button class="btn btn-primary" onclick="startDiagnostic()">Start Guided Diagnostic</button>
    </div>
  `;
}

function takePhoto() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.capture = 'environment';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        state.photo = reader.result;
        render();
      };
      reader.readAsDataURL(file);
    }
  };
  input.click();
}

function startDiagnostic() {
  state.model = document.getElementById('model').value.trim().toUpperCase();
  state.serial = document.getElementById('serial').value.trim().toUpperCase();
  if (!state.model || !state.serial) {
    alert('Please enter both model and serial.');
    return;
  }
  state.history = [];
  window.location.hash = '#diagnostic';
}

// ============================================================
// AI Integration Point
// ============================================================
// Replace the body of getNextStep() with a real call to:
// 1. Your Field Diagnostic Bot (via a small backend proxy), or
// 2. The xAI API (https://api.x.ai) using the system prompt below.
//
// System prompt to use with the AI:
// "You are the Climate Masters Field Diagnostic Bot. Every session starts with model and serial. Identify the exact equipment, then walk the technician step-by-step through the manufacturer service manual flowchart. Present one clear question at a time and offer selectable options. Prioritize Goodman/Daikin inverters and D-checker. Never invent steps. Keep replies short and field-safe."
// ============================================================

async function getNextStep(history, model, serial) {
  const API_URL = 'https://cm-diagnostic-ai.blake-b48.workers.dev/';

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, serial, history })
    });

    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    return data;
  } catch (err) {
    console.warn('Using mock AI:', err);
    await new Promise(r => setTimeout(r, 600));

    if (history.length === 0) {
      return {
        question: `Equipment identified: ${model} / ${serial}\n\nWhat is the main symptom?`,
        options: ['No cooling', 'No heat', 'Error code / LED flash', 'Short cycling', 'Other']
      };
    }

    const last = history[history.length - 1].answer;
    if (last.includes('No cooling')) {
      return {
        question: 'Does the outdoor unit fan run when the thermostat calls for cooling?',
        options: ['Yes', 'No', 'Not sure']
      };
    }
    if (last.includes('Error code')) {
      return {
        question: 'Check the 7-segment LED on the control board. What does it show?',
        options: ['IdL (Idle)', 'Error code (I will enter it next)', 'Blank / no display']
      };
    }
    return {
      question: 'Based on the manufacturer service manual for this model, the next recommended check is pressure and temperature readings. Continue?',
      options: ['Yes, continue', 'I need more guidance', 'Problem resolved']
    };
  }
}
  await new Promise(r => setTimeout(r, 700));

  if (history.length === 0) {
    return {
      question: `Equipment identified: ${model} / ${serial}\n\nWhat is the main symptom?`,
      options: ['No cooling', 'No heat', 'Error code / LED flash', 'Short cycling', 'Other']
    };
  }

  const last = history[history.length - 1].answer;
  if (last.includes('No cooling')) {
    return {
      question: 'Does the outdoor unit fan run when the thermostat calls for cooling?',
      options: ['Yes', 'No', 'Not sure']
    };
  }
  if (last.includes('Error code')) {
    return {
      question: 'Check the 7-segment LED on the control board. What does it show?',
      options: ['IdL (Idle)', 'Error code (I will enter it next)', 'Blank / no display']
    };
  }
  return {
    question: 'Based on the manufacturer service manual for this model, the next recommended check is pressure and temperature readings. Continue?',
    options: ['Yes, continue', 'I need more guidance', 'Problem resolved']
  };
}

async function renderDiagnostic() {
  app.innerHTML = `<header>Guided Troubleshooting</header><div class="screen"><div class="loading"><div class="spinner"></div>AI analyzing manuals...</div></div>`;

  const step = await getNextStep(state.history, state.model, state.serial);
  state.currentStep = step;

  app.innerHTML = `
    <header>Guided Troubleshooting</header>
    <div class="screen">
      <div class="equipment-tag">${state.model} • ${state.serial}</div>
      <h1 style="font-size:20px; margin-bottom:20px; white-space:pre-line;">${step.question}</h1>
      ${step.options.map(opt => `
        <button class="option-btn" onclick="selectOption('${opt.replace(/'/g, "\\'")}')">${opt}</button>
      `).join('')}
      ${state.history.length ? `
        <div class="history">
          <strong>Steps so far:</strong><br>
          ${state.history.map(h => `• ${h.answer}`).join('<br>')}
        </div>
      ` : ''}
      <button class="btn btn-secondary" style="margin-top:24px;" onclick="window.location.hash='#home'">Start Over</button>
    </div>
  `;
}

function selectOption(option) {
  state.history.push({ question: state.currentStep.question, answer: option });
  renderDiagnostic();
}

// Navigation
window.addEventListener('hashchange', render);
render();

// PWA install prompt (optional)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
