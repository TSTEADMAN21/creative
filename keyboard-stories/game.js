// ---- Constants ----
const DRILL_REPS       = 5;  // how many times each sequence per drill
const DRILL_MIN_WORDS  = 4;  // earliest a drill can trigger (words typed correctly)
const DRILL_MAX_WORDS  = 8;  // latest a drill can trigger

// ---- Game State ----
let storyKey      = null;
let wordParts     = [];   // only the {t:'word'} parts, in order
let wordPartIndex = [];   // maps wordParts[i] → index in story parts array
let currentWord   = 0;   // index into wordParts
let wordsDone     = 0;   // total correct words this session
let nextDrillAt   = 0;   // wordsDone value that triggers next drill

// ---- Drill State ----
let drillPhase    = 'left';  // 'left' | 'right'
let drillReps     = 0;
let drillSeqPos   = 0;       // position within the current sequence (asdf / jkl;)

const LEFT_SEQ  = 'asdf';
const RIGHT_SEQ = 'jkl;';

// ---- Entry Point ----
function selectStory(key) {
  storyKey  = key;
  const story = STORIES[key];
  wordParts = story.parts.filter(p => p.t === 'word');
  currentWord = 0;
  wordsDone   = 0;
  nextDrillAt = randomDrillAt();

  document.getElementById('story-title').textContent = story.title;
  document.getElementById('typing-area').classList.remove('hidden');
  document.getElementById('story-complete').classList.add('hidden');

  showScreen('screen-game');
  renderStory();
  updateProgress();
  focusInput();
}

function goBack() {
  showScreen('screen-select');
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ---- Rendering ----
function renderStory() {
  const parts = STORIES[storyKey].parts;
  let wordIdx = 0;
  let html = '';

  for (const part of parts) {
    if (part.t === 'text') {
      html += escHtml(part.c);
    } else {
      const state = wordIdx < currentWord   ? 'done'
                  : wordIdx === currentWord ? 'active'
                  :                           'future';
      html += renderBlank(part, state);
      wordIdx++;
    }
  }

  document.getElementById('story-text').innerHTML = html;

  // Scroll the active blank into view
  const active = document.querySelector('.blank-active');
  if (active) active.scrollIntoView({ block: 'center', behavior: 'smooth' });

  // Update hint + clear input
  if (currentWord < wordParts.length) {
    document.getElementById('word-hint').textContent = '💡 ' + wordParts[currentWord].hint;
    const inp = document.getElementById('word-input');
    inp.value = '';
    inp.className = '';
    document.getElementById('feedback').textContent = '';
  }
}

function renderBlank(part, state) {
  const len  = part.c.length;
  const dashes = '_ '.repeat(len).trim();

  if (state === 'done') {
    return `<span class="blank-done">${escHtml(part.c)}</span>`;
  } else if (state === 'active') {
    return `<span class="blank-active" id="current-blank">${dashes}</span>`;
  } else {
    return `<span class="blank-future">${dashes}</span>`;
  }
}

function updateProgress() {
  const total = wordParts.length;
  const pct   = total > 0 ? Math.round((currentWord / total) * 100) : 0;
  document.getElementById('progress-bar').style.width = pct + '%';
  document.getElementById('progress-label').textContent = pct + '%';
}

// ---- Input Handling ----
document.getElementById('word-input').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    checkWord();
  }
});

function checkWord() {
  if (currentWord >= wordParts.length) return;

  const input    = document.getElementById('word-input');
  const typed    = input.value.trim().toLowerCase();
  const expected = wordParts[currentWord].c.toLowerCase();

  if (typed === expected) {
    input.classList.add('correct');
    setFeedback('✓ Awesome!', 'green');
    wordsDone++;
    currentWord++;

    setTimeout(() => {
      if (currentWord >= wordParts.length) {
        finishStory();
      } else {
        renderStory();
        updateProgress();
        focusInput();

        if (wordsDone >= nextDrillAt) {
          setTimeout(startDrill, 300);
        }
      }
    }, 600);

  } else {
    input.classList.add('wrong');
    setFeedback('✗ Try again!', 'red');
    setTimeout(() => {
      input.classList.remove('wrong');
      input.value = '';
      document.getElementById('feedback').textContent = '';
      focusInput();
    }, 800);
  }
}

function setFeedback(msg, color) {
  const el = document.getElementById('feedback');
  el.textContent = msg;
  el.style.color = color === 'green' ? '#16a34a' : '#dc2626';
}

function focusInput() {
  document.getElementById('word-input').focus();
}

function finishStory() {
  document.getElementById('typing-area').classList.add('hidden');

  // Render all words as done
  const lastWord = currentWord;
  const story = STORIES[storyKey];
  let wordIdx = 0;
  let html = '';
  for (const part of story.parts) {
    if (part.t === 'text') {
      html += escHtml(part.c);
    } else {
      html += `<span class="blank-done">${escHtml(part.c)}</span>`;
      wordIdx++;
    }
  }
  document.getElementById('story-text').innerHTML = html;
  updateProgress();

  document.getElementById('story-complete').classList.remove('hidden');
  launchConfetti();
}

// ---- Home Row Drill ----
function randomDrillAt() {
  return wordsDone + DRILL_MIN_WORDS + Math.floor(Math.random() * (DRILL_MAX_WORDS - DRILL_MIN_WORDS + 1));
}

function startDrill() {
  nextDrillAt  = randomDrillAt();
  drillPhase   = 'left';
  drillReps    = 0;
  drillSeqPos  = 0;

  document.getElementById('drill-overlay').classList.remove('hidden');
  updateDrillUI();
}

function updateDrillUI() {
  const seq      = drillPhase === 'left' ? LEFT_SEQ : RIGHT_SEQ;
  const handName = drillPhase === 'left' ? '👈 LEFT hand' : 'RIGHT hand 👉';
  const color    = drillPhase === 'left' ? '#7b3fcf' : '#0ea5e9';

  // Phase text
  const phaseEl = document.getElementById('drill-phase-text');
  phaseEl.innerHTML =
    `Type <strong style="color:${color}">${seq}</strong> with your <strong>${handName}</strong>`;

  // Progress dots
  const dotsEl = document.getElementById('drill-dots');
  dotsEl.innerHTML = Array.from({ length: DRILL_REPS }, (_, i) =>
    `<div class="drill-dot ${i < drillReps ? 'filled' : ''}"></div>`
  ).join('');

  // Sequence display — highlight next key
  const seqEl = document.getElementById('drill-seq-display');
  seqEl.innerHTML = seq.split('').map((ch, i) =>
    i === drillSeqPos
      ? `<span class="seq-key next">${ch.toUpperCase()}</span>`
      : `<span class="seq-key">${ch.toUpperCase()}</span>`
  ).join('');

  // Keyboard visual
  const leftKeys  = ['key-a', 'key-s', 'key-d', 'key-f'];
  const rightKeys = ['key-j', 'key-k', 'key-l', 'key-semi'];
  const activeIds = drillPhase === 'left' ? leftKeys : rightKeys;
  [...leftKeys, ...rightKeys].forEach(id => {
    document.getElementById(id)?.classList.remove('lit');
  });
  activeIds.forEach(id => {
    document.getElementById(id)?.classList.add('lit');
  });
}

function flashKey(ch) {
  const map = { a: 'key-a', s: 'key-s', d: 'key-d', f: 'key-f',
                j: 'key-j', k: 'key-k', l: 'key-l', ';': 'key-semi' };
  const el = document.getElementById(map[ch]);
  if (!el) return;
  el.classList.add('pressed');
  setTimeout(() => el.classList.remove('pressed'), 120);
}

document.addEventListener('keydown', function (e) {
  if (document.getElementById('drill-overlay').classList.contains('hidden')) return;
  e.preventDefault();

  const key = e.key.toLowerCase();
  const seq = drillPhase === 'left' ? LEFT_SEQ : RIGHT_SEQ;

  if (key === seq[drillSeqPos]) {
    flashKey(key);
    drillSeqPos++;

    if (drillSeqPos >= seq.length) {
      drillSeqPos = 0;
      drillReps++;

      if (drillReps >= DRILL_REPS) {
        if (drillPhase === 'left') {
          // Switch to right hand
          drillPhase  = 'right';
          drillReps   = 0;
          drillSeqPos = 0;
          updateDrillUI();
        } else {
          completeDrill();
        }
      } else {
        updateDrillUI();
      }
    } else {
      updateDrillUI();
    }
  } else {
    // Wrong key — flash red and reset position
    drillSeqPos = 0;
    updateDrillUI();
    document.querySelector('.drill-box').classList.add('shake');
    setTimeout(() => document.querySelector('.drill-box').classList.remove('shake'), 400);
  }
});

function completeDrill() {
  document.getElementById('drill-overlay').classList.add('hidden');
  // Remove all key highlights
  ['key-a','key-s','key-d','key-f','key-j','key-k','key-l','key-semi'].forEach(id => {
    document.getElementById(id)?.classList.remove('lit', 'pressed');
  });

  setFeedback('🌟 Great hand position! Keep going!', 'green');
  setTimeout(() => {
    document.getElementById('feedback').textContent = '';
  }, 2500);

  focusInput();
}

// ---- Confetti ----
function launchConfetti() {
  const container = document.getElementById('celebration');
  container.classList.remove('hidden');
  container.innerHTML = '';

  const colors = ['#ff6b6b','#ffd93d','#6bcb77','#4d96ff','#c77dff','#ff9a3c'];
  for (let i = 0; i < 80; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.cssText = `
      left: ${Math.random() * 100}vw;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      animation-duration: ${(Math.random() * 2 + 2).toFixed(2)}s;
      animation-delay: ${(Math.random() * 1.5).toFixed(2)}s;
      transform: rotate(${Math.floor(Math.random() * 360)}deg);
    `;
    container.appendChild(el);
  }

  setTimeout(() => container.classList.add('hidden'), 6000);
}

// ---- Utils ----
function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
