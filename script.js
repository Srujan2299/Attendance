// ============ DOM REFERENCES ============
const totalInput = document.getElementById('totalClasses');
const attendedInput = document.getElementById('attendedClasses');
const calculateBtn = document.getElementById('calculateBtn');
const resultsSection = document.getElementById('results-section');
const ringProgress = document.getElementById('ring-progress');
const ringPercent = document.getElementById('ring-percent');
const statAttended = document.getElementById('stat-attended');
const statMissed = document.getElementById('stat-missed');
const statTotal = document.getElementById('stat-total');
const statusBadge = document.getElementById('status-badge');
const targetInput = document.getElementById('targetPercent');
const predictBtn = document.getElementById('predictBtn');
const predictionResult = document.getElementById('prediction-result');
const futureSlider = document.getElementById('futureClasses');
const sliderValue = document.getElementById('slider-value');
const scenarioGrid = document.getElementById('scenario-grid');

// Inject SVG gradient for the ring (needs to be inside the SVG)
const ringSvg = document.querySelector('.ring-svg');
const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
defs.innerHTML = `
  <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#a78bfa"/>
    <stop offset="100%" stop-color="#38bdf8"/>
  </linearGradient>
`;
ringSvg.prepend(defs);
ringProgress.setAttribute('stroke', 'url(#ringGrad)');

// ============ STATE ============
let state = { total: 0, attended: 0, percent: 0 };

// ============ CALCULATE ============
calculateBtn.addEventListener('click', calculate);

// Allow Enter key to trigger calculation
[totalInput, attendedInput].forEach(input => {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') calculate();
  });
});

function calculate() {
  clearErrors();

  const total = parseInt(totalInput.value);
  const attended = parseInt(attendedInput.value);
  let hasError = false;

  if (isNaN(total) || total <= 0) {
    showError(totalInput, 'Enter a valid number greater than 0');
    hasError = true;
  }

  if (isNaN(attended) || attended < 0) {
    showError(attendedInput, 'Enter a valid number');
    hasError = true;
  }

  if (!hasError && attended > total) {
    showError(attendedInput, 'Attended can\'t exceed total classes');
    hasError = true;
  }

  if (hasError) {
    const card = document.getElementById('input-card');
    card.classList.add('shake');
    setTimeout(() => card.classList.remove('shake'), 500);
    return;
  }

  state.total = total;
  state.attended = attended;
  state.percent = (attended / total) * 100;

  showResults();
  runPrediction();
  updateSimulator();
}

// ============ SHOW RESULTS ============
function showResults() {
  resultsSection.classList.add('visible');

  // Animate ring
  const circumference = 2 * Math.PI * 70; // r=70
  const offset = circumference - (state.percent / 100) * circumference;
  ringProgress.style.strokeDashoffset = offset;

  // Animate percent number
  animateNumber(ringPercent, state.percent, '%', 1);

  // Stats
  statAttended.textContent = state.attended;
  statMissed.textContent = state.total - state.attended;
  statTotal.textContent = state.total;

  // Status badge
  updateStatusBadge();

  // Smooth scroll to results
  setTimeout(() => {
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 200);
}

function updateStatusBadge() {
  statusBadge.className = 'status-badge';
  if (state.percent >= 75) {
    statusBadge.textContent = '✅ You\'re on track!';
    statusBadge.classList.add('safe');
  } else if (state.percent >= 60) {
    statusBadge.textContent = '⚠️ Needs improvement';
    statusBadge.classList.add('warning');
  } else {
    statusBadge.textContent = '🚨 Critical — attend more!';
    statusBadge.classList.add('danger');
  }
}

// ============ BUNK PREDICTOR ============
predictBtn.addEventListener('click', () => {
  if (state.total === 0) return;
  runPrediction();
  updateSimulator();
});

targetInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && state.total > 0) {
    runPrediction();
    updateSimulator();
  }
});

function runPrediction() {
  const target = parseFloat(targetInput.value);
  if (isNaN(target) || target <= 0 || target > 100) {
    predictionResult.innerHTML = `
      <div class="prediction-box need-attend" style="text-align:center;">
        <p class="prediction-text">Enter a valid target between 1 and 100</p>
      </div>`;
    return;
  }

  const { total, attended, percent } = state;

  if (percent >= target) {
    // How many classes can you bunk?
    // attended / (total + x) >= target/100
    // attended * 100 >= target * (total + x)
    // x <= (attended * 100 / target) - total
    const canBunk = Math.floor((attended * 100 / target) - total);
    const safeBunks = Math.max(0, canBunk);

    predictionResult.innerHTML = `
      <div class="prediction-box can-bunk" style="text-align:center;">
        <div class="prediction-icon">🎉</div>
        <div class="prediction-number green">${safeBunks}</div>
        <p class="prediction-text">
          class${safeBunks !== 1 ? 'es' : ''} you can <strong>safely skip</strong> and still stay at or above <strong>${target}%</strong>
        </p>
      </div>`;
  } else {
    // How many consecutive classes to attend?
    // (attended + x) / (total + x) >= target/100
    // 100*(attended + x) >= target*(total + x)
    // 100*attended + 100*x >= target*total + target*x
    // x*(100 - target) >= target*total - 100*attended
    // x >= (target*total - 100*attended) / (100 - target)
    const needAttend = Math.ceil((target * total - 100 * attended) / (100 - target));
    const needed = Math.max(0, needAttend);

    predictionResult.innerHTML = `
      <div class="prediction-box need-attend" style="text-align:center;">
        <div class="prediction-icon">📚</div>
        <div class="prediction-number red">${needed}</div>
        <p class="prediction-text">
          consecutive class${needed !== 1 ? 'es' : ''} you <strong>must attend</strong> to reach <strong>${target}%</strong>
        </p>
      </div>`;
  }
}

// ============ SCENARIO SIMULATOR ============
futureSlider.addEventListener('input', () => {
  sliderValue.textContent = futureSlider.value;
  if (state.total > 0) updateSimulator();
});

function updateSimulator() {
  if (state.total === 0) return;

  const future = parseInt(futureSlider.value);
  const { total, attended } = state;

  // Scenario 1: Attend all future classes
  const attendAllPercent = ((attended + future) / (total + future)) * 100;

  // Scenario 2: Skip all future classes
  const skipAllPercent = (attended / (total + future)) * 100;

  // Scenario 3: Attend half
  const halfAttend = Math.round(future / 2);
  const halfPercent = ((attended + halfAttend) / (total + future)) * 100;

  // Scenario 4: Minimum classes to attend for 75%
  // (attended + x) / (total + future) >= 0.75
  const minFor75 = Math.max(0, Math.ceil(0.75 * (total + future) - attended));
  const minCapped = Math.min(minFor75, future);

  scenarioGrid.innerHTML = `
    <div class="scenario-item">
      <div class="scenario-label">Attend All ${future}</div>
      <div class="scenario-value green">${attendAllPercent.toFixed(1)}%</div>
      <div class="scenario-sub">${attended + future} / ${total + future}</div>
    </div>
    <div class="scenario-item">
      <div class="scenario-label">Skip All ${future}</div>
      <div class="scenario-value red">${skipAllPercent.toFixed(1)}%</div>
      <div class="scenario-sub">${attended} / ${total + future}</div>
    </div>
    <div class="scenario-item">
      <div class="scenario-label">Attend Half</div>
      <div class="scenario-value blue">${halfPercent.toFixed(1)}%</div>
      <div class="scenario-sub">${attended + halfAttend} / ${total + future}</div>
    </div>
    <div class="scenario-item">
      <div class="scenario-label">Min for 75%</div>
      <div class="scenario-value amber">${minCapped > future ? 'N/A' : minCapped}</div>
      <div class="scenario-sub">${minCapped > future ? 'Not possible' : `out of ${future} classes`}</div>
    </div>
  `;
}

// ============ UTILITIES ============
function animateNumber(el, target, suffix = '', decimals = 0) {
  const duration = 800;
  const start = performance.now();
  const from = 0;

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const ease = 1 - Math.pow(1 - progress, 3);
    const current = from + (target - from) * ease;
    el.textContent = current.toFixed(decimals) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

function showError(input, msg) {
  const wrapper = input.closest('.input-wrapper');
  wrapper.classList.add('error');

  // Create or update error message
  let errEl = wrapper.nextElementSibling;
  if (!errEl || !errEl.classList.contains('error-msg')) {
    errEl = document.createElement('p');
    errEl.className = 'error-msg';
    wrapper.after(errEl);
  }
  errEl.textContent = msg;
  errEl.style.display = 'block';
}

function clearErrors() {
  document.querySelectorAll('.input-wrapper.error').forEach(w => w.classList.remove('error'));
  document.querySelectorAll('.error-msg').forEach(e => e.style.display = 'none');
}
