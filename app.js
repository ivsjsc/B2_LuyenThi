/**
 * B2 Luyện Thi - Lead Developer Architecture
 * Production-Ready, Single Source of Truth, Resilient State, Mobile-First PWA
 */

const STORAGE_KEY_V2 = 'b2_luyenthi_state_v2';
const STORAGE_KEY_V1 = 'b2_luyenthi_progress_v1';
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

// Default persistent state
const DEFAULT_STATE = {
  version: 2,
  answers: {},     // id -> { selected: number, correct: boolean, at: number }
  bookmarks: [],   // [id, ...]
  lastQuestionId: 1,
  activeFilter: 'all',
  exam: null       // { questions: [id...], answers: { [id]: number }, submitted: boolean, score: number, startedAt: number }
};

// Safe LocalStorage Manager with Migration & Recovery
let P = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.answers) {
        return { ...DEFAULT_STATE, ...parsed };
      }
    }

    // Migrate from v1 if v2 does not exist
    const v1Raw = localStorage.getItem(STORAGE_KEY_V1);
    if (v1Raw) {
      const v1 = JSON.parse(v1Raw);
      const migrated = {
        ...DEFAULT_STATE,
        answers: v1.answers || {},
        bookmarks: v1.bookmarks || []
      };
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
      return migrated;
    }
  } catch (err) {
    console.warn('LocalStorage parse error, initializing safe fallback:', err);
  }
  return { ...DEFAULT_STATE };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(P));
  } catch (err) {
    console.error('Failed to save state to localStorage:', err);
  }
}

// App runtime state
const S = {
  questions: [],
  qMap: new Map(),
  view: 'home',       // 'home' | 'practice' | 'exam' | 'review'
  mode: 'all',        // 'all' | 'Lý thuyết' | 'Biển báo & vạch kẻ đường' | 'Sa hình & tình huống' | 'wrong' | 'bookmarked'
  filterTab: 'all',   // 'all' | 'unanswered' | 'correct' | 'wrong' | 'bookmarked'
  order: [],
  idx: 0,
  selected: null,
  answered: false,
  examIdx: 0,
  examReviewMode: false,
  showExamGridDrawer: false,
  searchTerm: '',
  loading: true,
  loadError: null,
  modal: null
};

// HTML Escaper for Security (XSS protection)
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Data lookup by ID
function getQuestionById(id) {
  return S.qMap.get(id) || null;
}

function currentQuestion() {
  if (!S.order || S.order.length === 0) return null;
  const id = S.order[S.idx];
  return getQuestionById(id);
}

// Stats calculation
function getStats() {
  const ansEntries = Object.values(P.answers || {});
  const correct = ansEntries.filter(a => a.correct).length;
  const wrong = ansEntries.filter(a => !a.correct).length;
  return {
    seen: ansEntries.length,
    correct,
    wrong,
    bookmarks: (P.bookmarks || []).length,
    total: S.questions.length || 600
  };
}

// Navigation & Routing
function setView(v) {
  S.view = v;
  S.modal = null;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Practice Session Starter
function startPractice(mode = 'all', specificQuestionId = null) {
  S.mode = mode;
  S.filterTab = 'all';
  S.searchTerm = '';
  S.view = 'practice';

  let list = [];
  if (mode === 'all') {
    list = S.questions.map(q => q.id);
  } else if (mode === 'wrong') {
    list = Object.entries(P.answers)
      .filter(([_, a]) => !a.correct)
      .map(([id]) => Number(id));
  } else if (mode === 'bookmarked') {
    list = [...P.bookmarks];
  } else {
    // Specific category group
    list = S.questions.filter(q => q.group === mode).map(q => q.id);
  }

  S.order = list;
  if (specificQuestionId && list.includes(specificQuestionId)) {
    S.idx = list.indexOf(specificQuestionId);
  } else {
    S.idx = 0;
  }

  // Restore existing answer state for current question if previously answered
  syncCurrentAnswerState();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function syncCurrentAnswerState() {
  const q = currentQuestion();
  if (q && P.answers[q.id] !== undefined) {
    S.selected = P.answers[q.id].selected;
    S.answered = true;
  } else {
    S.selected = null;
    S.answered = false;
  }
}

function answerQuestion(index) {
  const q = currentQuestion();
  if (!q) return;

  S.selected = index;
  S.answered = true;
  const isCorrect = (index === q.correctIndex);

  P.answers[q.id] = {
    selected: index,
    correct: isCorrect,
    at: Date.now()
  };
  P.lastQuestionId = q.id;
  saveState();
  render();
}

function nextQuestion(delta = 1) {
  if (!S.order.length) return;
  const newIdx = S.idx + delta;
  if (newIdx >= 0 && newIdx < S.order.length) {
    S.idx = newIdx;
    syncCurrentAnswerState();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function jumpToQuestion(num) {
  const id = parseInt(num, 10);
  if (isNaN(id) || id < 1 || id > S.questions.length) {
    alert(`Vui lòng nhập số câu hợp lệ từ 1 đến ${S.questions.length}`);
    return;
  }

  // If currently practicing a subset that doesn't contain this ID, switch to 'all'
  if (!S.order.includes(id)) {
    S.mode = 'all';
    S.order = S.questions.map(q => q.id);
  }
  S.idx = S.order.indexOf(id);
  syncCurrentAnswerState();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function toggleBookmark(id) {
  const idx = P.bookmarks.indexOf(id);
  if (idx >= 0) {
    P.bookmarks.splice(idx, 1);
  } else {
    P.bookmarks.push(id);
  }
  saveState();
  render();
}

// ----------------------------------------------------
// EXAM MODE: cấu trúc đề thi theo từng hạng GPLX
// (Bảng "Cấu trúc đề thi và điều kiện đạt lý thuyết")
// Mỗi hạng quy định: tổng số câu, số câu đúng để ĐẠT và thời gian làm bài.
// ----------------------------------------------------
const EXAM_CLASSES = [
  { key: 'A1', label: 'Hạng A1', desc: 'Xe máy dưới 125cm³', total: 25, pass: 21, minutes: 19 },
  { key: 'A', label: 'Hạng A', desc: 'Xe máy trên 125cm³', total: 25, pass: 23, minutes: 19 },
  { key: 'B1', label: 'Hạng B1', desc: 'Xe mô tô 3 bánh, xe hạng A1', total: 25, pass: 23, minutes: 19 },
  { key: 'B', label: 'Hạng B', desc: 'Ô tô số sàn & số tự động', total: 30, pass: 27, minutes: 20 },
  { key: 'C1', label: 'Hạng C1', desc: 'Ô tô tải dưới 7,5 tấn', total: 35, pass: 32, minutes: 22 },
  { key: 'C', label: 'Hạng C', desc: 'Ô tô tải trên 7,5 tấn', total: 40, pass: 36, minutes: 24 },
  { key: 'D', label: 'Hạng D, E, CE…', desc: 'Các hạng nâng cao', total: 45, pass: 41, minutes: 26 }
];
// Hạng mặc định khi mở bộ chọn (trùng cấu hình cũ 35/32 để không gây bất ngờ).
const DEFAULT_EXAM_CLASS = 'C1';
const EXAM_CLASS_MAP = EXAM_CLASSES.reduce((m, c) => (m[c.key] = c, m), {});

function getExamClassConfig(key) {
  return EXAM_CLASS_MAP[key] || EXAM_CLASS_MAP[DEFAULT_EXAM_CLASS];
}

function startNewExam(classKey) {
  const cfg = getExamClassConfig(classKey);
  // Fisher-Yates shuffle
  const allIds = S.questions.map(q => q.id);
  const shuffled = [...allIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const examIds = shuffled.slice(0, cfg.total);

  const startedAt = Date.now();
  P.exam = {
    classKey: cfg.key,
    questions: examIds,
    answers: {},
    submitted: false,
    score: null,
    startedAt,
    deadlineAt: startedAt + cfg.minutes * 60000
  };
  saveState();

  S.view = 'exam';
  S.examIdx = 0;
  S.examReviewMode = false;
  S.showExamGridDrawer = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Quay lại màn hình chọn hạng thi (kết thúc/xem lại đề hiện tại).
function openExamPicker() {
  P.exam = null;
  saveState();
  stopExamTimer();
  S.view = 'exam';
  S.examIdx = 0;
  S.examReviewMode = false;
  S.showExamGridDrawer = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ----------------------------------------------------
// EXAM COUNTDOWN: đếm ngược "Thời gian làm bài" theo hạng,
// tự động nộp bài khi hết giờ. Mốc nộp (deadlineAt) được lưu
// để tải lại trang vẫn tính đúng thời gian còn lại.
// ----------------------------------------------------
let _examTimerInterval = null;

function ensureExamDeadline() {
  if (P.exam && !P.exam.submitted && !P.exam.deadlineAt && P.exam.startedAt) {
    const cfg = getExamClassConfig(P.exam.classKey);
    P.exam.deadlineAt = P.exam.startedAt + cfg.minutes * 60000;
    saveState();
  }
}

function examRemainingMs() {
  if (!P.exam || P.exam.submitted || !P.exam.deadlineAt) return null;
  return Math.max(0, P.exam.deadlineAt - Date.now());
}

function formatCountdown(ms) {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function startExamTimer() {
  stopExamTimer();
  _examTimerInterval = setInterval(tickExamTimer, 1000);
}

function stopExamTimer() {
  if (_examTimerInterval) {
    clearInterval(_examTimerInterval);
    _examTimerInterval = null;
  }
}

function tickExamTimer() {
  if (S.view !== 'exam' || !P.exam || P.exam.submitted) {
    stopExamTimer();
    return;
  }
  const rem = examRemainingMs();
  if (rem === null) {
    stopExamTimer();
    return;
  }
  const el = document.getElementById('exam-timer');
  if (el) {
    el.textContent = formatCountdown(rem);
    if (rem <= 60000) el.classList.add('danger');
    else el.classList.remove('danger');
  }
  if (rem <= 0) {
    stopExamTimer();
    submitExam(true);
  }
}

function answerExamQuestion(optIndex) {
  if (!P.exam || P.exam.submitted) return;
  const currentId = P.exam.questions[S.examIdx];
  P.exam.answers[currentId] = optIndex;
  saveState();
  render();
}

function nextExamQuestion(delta = 1) {
  if (!P.exam) return;
  const target = S.examIdx + delta;
  if (target >= 0 && target < P.exam.questions.length) {
    S.examIdx = target;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function openConfirmModal({ title, message, confirmText = 'Xác nhận', confirmClass = 'btn-primary', onConfirm }) {
  const container = document.getElementById('modal-container');
  if (!container) return;

  window._pendingConfirmAction = onConfirm;

  container.innerHTML = `
    <div class="modal-overlay" onclick="closeConfirmModal(event)">
      <div class="modal-content" onclick="event.stopPropagation()">
        <h3 style="margin-top: 0;">${escapeHtml(title)}</h3>
        <p style="color: var(--text-muted); font-size: 14px; line-height: 1.5;">${escapeHtml(message)}</p>
        <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
          <button class="btn btn-ghost" onclick="closeConfirmModal()">Hủy</button>
          <button class="btn ${confirmClass}" onclick="executeConfirmAction()">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    </div>
  `;
}

function closeConfirmModal(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay')) return;
  window._pendingConfirmAction = null;
  const container = document.getElementById('modal-container');
  if (container) container.innerHTML = '';
}

function executeConfirmAction() {
  const action = window._pendingConfirmAction;
  closeConfirmModal();
  if (typeof action === 'function') {
    action();
  }
}

/**
 * Điểm liệt: nếu thí sinh sai (hoặc bỏ trống) BẤT KỲ câu nào có isCritical = true
 * thì bài thi bị kết luận KHÔNG ĐẠT, bất kể tổng điểm.
 * Hàm thuần (pure) để có thể kiểm thử độc lập với giao diện.
 */
function evaluateExamResult(exam, getQ) {
  const ids = (exam && Array.isArray(exam.questions)) ? exam.questions : [];
  const answers = (exam && exam.answers) || {};
  let score = 0;
  const criticalWrong = [];

  for (const id of ids) {
    const q = getQ(id);
    if (!q) continue;
    const chosen = answers[id];
    const isCorrect = (chosen !== undefined && chosen === q.correctIndex);
    if (isCorrect) {
      score++;
    } else if (q.isCritical === true) {
      criticalWrong.push(q.number || id);
    }
  }

  const cfg = getExamClassConfig(exam && exam.classKey);
  const meetsScore = score >= cfg.pass;
  return {
    score,
    total: ids.length,
    pass: cfg.pass,
    classKey: cfg.key,
    classLabel: cfg.label,
    criticalWrong,
    hasCriticalWrong: criticalWrong.length > 0,
    isPass: meetsScore && criticalWrong.length === 0
  };
}

function submitExam(auto = false) {
  if (!P.exam || P.exam.submitted) return;
  const total = P.exam.questions.length;
  const answeredCount = Object.keys(P.exam.answers).length;
  const unansweredCount = total - answeredCount;

  const doSubmit = () => {
    stopExamTimer();
    let correctCount = 0;
    P.exam.questions.forEach(id => {
      const q = getQuestionById(id);
      const chosen = P.exam.answers[id];
      if (q && chosen !== undefined && chosen === q.correctIndex) {
        correctCount++;
      }
    });

    P.exam.submitted = true;
    P.exam.score = correctCount;
    // Lưu vết các câu điểm liệt làm sai để màn hình kết quả hiển thị nhất quán
    // (kể cả với dữ liệu cũ chưa có cờ isCritical -> mảng rỗng).
    P.exam.criticalWrong = evaluateExamResult(P.exam, getQuestionById).criticalWrong;
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (!auto && unansweredCount > 0) {
    openConfirmModal({
      title: 'Xác nhận nộp bài thi',
      message: `Bạn còn ${unansweredCount} câu chưa trả lời. Bạn có chắc chắn muốn nộp bài thi ngay bây giờ không?`,
      confirmText: 'Nộp bài ngay',
      confirmClass: 'btn-danger',
      onConfirm: doSubmit
    });
  } else {
    doSubmit();
  }
}

// ----------------------------------------------------
// UI RENDERING MODULES
// ----------------------------------------------------

// Icon set dùng chung cho header & navigation (stroke kế thừa currentColor,
// kích thước khóa cứng 20x20 => không biến dạng, không rớt chữ).
const ICONS = {
  db: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/><path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/></svg>',
  home: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.6V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.6"/><path d="M9.5 21v-6h5v6"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10.6 5.1 8.6 4.4 6 4.4c-1 0-1.9.1-2.7.3-.5.1-.8.5-.8 1v12.5c0 .6.5 1 1.1.9.8-.2 1.8-.3 2.9-.3 2.2 0 4.2.6 5.5 1.8Z"/><path d="M12 6.5C13.4 5.1 15.4 4.4 18 4.4c1 0 1.9.1 2.7.3.5.1.8.5.8 1v12.5c0 .6-.5 1-1.1.9-.8-.2-1.8-.3-2.9-.3-2.2 0-4.2.6-5.5 1.8Z"/></svg>',
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2"/></svg>',
  list: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>'
};

function renderTopBar() {
  return `
    <header class="topbar">
      <div class="topinner">
        <div class="brand" onclick="setView('home')" role="button" tabindex="0" aria-label="Về trang chủ">
          <div class="brand-icon">
            <img class="brand-logo" src="assets/icons/app-icon-192.png" alt="Logo B2 Luyện Thi">
          </div>
          <div class="brand-text">
            <span class="brand-name">B2 Luyện Thi</span>
            <span class="brand-sub">600 câu sát hạch</span>
          </div>
        </div>
        <div class="top-actions">
          <span class="icon-pill" title="Bộ 600 câu đã chuẩn hóa" aria-label="Bộ 600 câu chuẩn hóa">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-3.2-6.6"/><path d="M21.5 5 18 8.4l-2.2-2.2"/></svg>
            <span>600</span>
          </span>
          <button class="icon-btn" onclick="openDataModal()" title="Quản lý &amp; đồng bộ dữ liệu" aria-label="Quản lý và đồng bộ dữ liệu tiến độ">
            ${ICONS.db}
          </button>
        </div>
      </div>
    </header>
  `;
}

function renderNavBar() {
  const items = [
    { key: 'home', label: 'Tổng quan', icon: ICONS.home, active: S.view === 'home', action: "setView('home')", aria: 'Tổng quan' },
    { key: 'practice', label: 'Luyện tập', icon: ICONS.book, active: S.view === 'practice' && S.mode === 'all', action: "startPractice('all')", aria: 'Luyện tập 600 câu' },
    { key: 'exam', label: 'Đề thi', icon: ICONS.clock, active: S.view === 'exam', action: 'openExamTab()', aria: 'Đề thi thử theo hạng GPLX' },
    { key: 'review', label: '600 câu', icon: ICONS.list, active: S.view === 'review', action: "setView('review')", aria: 'Danh mục 600 câu' }
  ];

  const btns = items.map(it => `
      <button class="bnav-item${it.active ? ' active' : ''}" onclick="${it.action}" aria-label="${it.aria}" aria-current="${it.active ? 'page' : 'false'}">
        <span class="bnav-ic">${it.icon}</span>
        <span class="bnav-label">${it.label}</span>
      </button>`).join('');

  return `
    <nav class="bnav" aria-label="Điều hướng chính">
      <div class="bnav-inner">${btns}
      </div>
    </nav>
  `;
}

function openExamTab() {
  S.view = 'exam';
  render();
}

// 1. HOME VIEW
function renderHomeView() {
  const stats = getStats();
  const pct = Math.round((stats.seen / stats.total) * 100);
  const continueId = P.lastQuestionId || 1;
  const hasHistory = stats.seen > 0;

  return `
    <div class="hero">
      <div class="hero-header">
        <div class="hero-title-group">
          <h1>Luyện thi GPLX B2</h1>
          <p>Hệ thống ôn luyện 600 câu hỏi sát hạch lý thuyết lái xe, lưu tiến độ tự động trên máy và hỗ trợ học offline.</p>
        </div>
      </div>

      <div class="progress-wrap">
        <div class="progress-meta">
          <span>Tiến độ hoàn thành</span>
          <span>${stats.seen} / ${stats.total} câu (${pct}%)</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>

      <button class="hero-cta-btn" onclick="startPractice('all', ${continueId})" aria-label="${hasHistory ? `Tiếp tục học câu ${continueId}` : 'Bắt đầu luyện tập câu 1'}">
        <span>${hasHistory ? `Tiếp tục học câu ${continueId}` : 'Bắt đầu học ngay'}</span>
        <span aria-hidden="true">→</span>
      </button>

      <div class="stats-grid">
        <div class="stat-box" onclick="startPractice('all')" title="Bấm để luyện toàn bộ">
          <b>${stats.seen}</b>
          <span>Đã học</span>
        </div>
        <div class="stat-box" onclick="setFilterTab('correct'); setView('review');" title="Bấm để xem câu đã làm đúng">
          <b>${stats.correct}</b>
          <span>Đúng</span>
        </div>
        <div class="stat-box" onclick="startPractice('wrong')" title="Bấm để ôn tập các câu sai">
          <b>${stats.wrong}</b>
          <span>Cần ôn lại</span>
        </div>
        <div class="stat-box" onclick="startPractice('bookmarked')" title="Bấm để xem các câu đã đánh dấu">
          <b>${stats.bookmarks}</b>
          <span>Đã lưu</span>
        </div>
      </div>
    </div>

    <div class="section-title">
      <span>Nội dung ôn luyện & Thi thử</span>
    </div>

    <div class="cards-grid">
      <div class="card action-card" onclick="startPractice('all')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>📖 Luyện toàn bộ 600 câu</h3>
            <span class="card-tag">Toàn bộ</span>
          </div>
          <p>Học tuần tự từ câu 1 đến câu 600 có giải thích và ảnh minh họa trực quan.</p>
        </div>
      </div>

      <div class="card action-card" onclick="openExamTab()" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>⏱️ Đề thi thử theo hạng GPLX</h3>
            <span class="card-tag accent">Sát hạch</span>
          </div>
          <p>Chọn hạng A1 → D/E, hệ thống sinh đề ngẫu nhiên đúng số câu, đúng ngưỡng điểm đạt và thời gian làm bài theo quy định.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Lý thuyết')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>🚗 Nhóm Lý thuyết</h3>
            <span class="card-tag">304 câu</span>
          </div>
          <p>Quy tắc giao thông, văn hóa lái xe, nghiệp vụ vận tải và kỹ thuật điều khiển ô tô.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Biển báo & vạch kẻ đường')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>🛑 Biển báo & Vạch kẻ</h3>
            <span class="card-tag">182 câu</span>
          </div>
          <p>Biển báo cấm, biển nguy hiểm, biển hiệu lệnh, biển chỉ dẫn và vạch kẻ đường.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Sa hình & tình huống')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>🚦 Sa hình & Tình huống</h3>
            <span class="card-tag">114 câu</span>
          </div>
          <p>Thứ tự ưu tiên xe, giải thế sa hình ngã tư và kỹ năng phán đoán tình huống an toàn.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('wrong')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>⚠️ Ôn tập câu làm sai</h3>
            <span class="card-tag ${stats.wrong > 0 ? 'danger' : ''}">${stats.wrong} câu</span>
          </div>
          <p>Củng cố ngay các câu bạn từng chọn chưa chính xác để không bị mất điểm.</p>
        </div>
      </div>
    </div>

    <div class="notice-box">
      <strong>Lưu ý:</strong> Dữ liệu câu hỏi được lưu giữ nguyên bản và tiến độ học được bảo lưu tự động trên thiết bị. Bạn có thể sử dụng mượt mà cả khi không có kết nối Internet.
    </div>
  `;
}

// 2. PRACTICE VIEW
function renderPracticeView() {
  const q = currentQuestion();
  if (!q) {
    return `
      <div class="card" style="text-align: center; padding: 40px 20px;">
        <h3>Không có câu hỏi trong danh sách này</h3>
        <p style="color: var(--text-muted); margin-bottom: 20px;">Bạn chưa có câu hỏi nào thuộc bộ lọc này.</p>
        <button class="btn btn-primary" onclick="startPractice('all')">Về danh sách 600 câu</button>
      </div>
    `;
  }

  const isBookmarked = P.bookmarks.includes(q.id);
  const options = q.options || [];

  const optionButtonsHtml = options.map((opt, i) => {
    let btnCls = 'w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
    let badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 transition-colors';
    let iconChar = '';
    let badgeHtml = '';

    if (S.selected === i) {
      btnCls += ' border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20 text-slate-900';
      badgeCls += ' bg-emerald-600 text-white shadow-xs';
    } else {
      btnCls += ' border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/30 text-slate-800';
      badgeCls += ' bg-slate-100 text-slate-700';
    }

    if (S.answered) {
      if (i === q.correctIndex) {
        btnCls = 'w-full text-left p-4 rounded-xl border border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20 text-emerald-950 font-medium transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
        badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 bg-emerald-600 text-white';
        iconChar = '✓';
        badgeHtml = `<span class="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 ml-auto flex-shrink-0">${S.selected === i ? 'Bạn chọn đúng' : 'Đáp án đúng'}</span>`;
      } else if (S.selected === i) {
        btnCls = 'w-full text-left p-4 rounded-xl border border-rose-400 bg-rose-50 ring-2 ring-rose-400/20 text-rose-950 font-medium transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
        badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 bg-rose-600 text-white';
        iconChar = '✗';
        badgeHtml = '<span class="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 ml-auto flex-shrink-0">Bạn đã chọn</span>';
      }
    }

    return `
      <button class="${btnCls}" onclick="answerQuestion(${i})" aria-label="Phương án ${LETTERS[i]}: ${escapeHtml(opt)}">
        <span class="${badgeCls}">${LETTERS[i] || i + 1}</span>
        <span class="flex-1 text-[15px] leading-relaxed">${escapeHtml(opt)}</span>
        ${badgeHtml}
        ${iconChar ? `<span class="font-bold text-base ml-1.5">${iconChar}</span>` : ''}
      </button>
    `;
  }).join('');

  let feedbackHtml = '';
  if (S.answered) {
    const isOk = (S.selected === q.correctIndex);
    const isCritWrong = !isOk && q.isCritical === true;
    feedbackHtml = `
      <div class="feedback-box ${isOk ? 'ok' : 'bad'}">
        <div class="feedback-title">
          <span>${isOk ? '✓ Bạn đã chọn chính xác!' : (isCritWrong ? '✗ Sai câu điểm liệt!' : '✗ Chưa chính xác!')}</span>
          <span>Đáp án đúng là phương án ${LETTERS[q.correctIndex]}.</span>
        </div>
        ${isCritWrong ? '<div class="crit-warn">⚠️ Đây là câu điểm liệt — trong bài thi sát hạch, sai câu này sẽ bị kết luận KHÔNG ĐẠT bất kể tổng điểm.</div>' : ''}
        ${q.explanation ? `<div class="feedback-explanation"><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>
    `;
  }

  // Visual Sign / Situation image with resilient fallback
  let visualHtml = '';
  if (q.visual) {
    visualHtml = `
      <div class="my-4 w-full bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-center relative overflow-hidden group">
        <img class="max-h-64 max-w-full mx-auto rounded-xl object-contain cursor-zoom-in transition-transform duration-200 group-hover:scale-[1.01]" 
             src="${q.visual}" 
             alt="Hình minh họa câu ${q.number}" 
             loading="eager"
             onerror="if(!this.dataset.triedFallback){ this.dataset.triedFallback='1'; this.src='assets/icons/app-icon-192.png'; } else { this.parentElement.style.display='none'; }" 
             onclick="openLightbox('${q.visual}')">
        <div class="mt-2 text-xs font-medium text-slate-500 flex items-center justify-center gap-1.5">
          <span>🔍 Nhấn vào ảnh để phóng to toàn màn hình</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="q-card">
      <div class="q-header">
        <div class="q-title-group">
          <span class="q-num">Câu ${q.number}</span>
          ${q.isCritical === true ? '<span class="crit-tag" title="Câu hỏi điểm liệt">Điểm liệt</span>' : ''}
          <span class="q-meta">${escapeHtml(q.group)}</span>
          <span class="q-meta source-badge">Trang: ${q.source ? q.source.page : 1}</span>
        </div>
        <div class="q-actions">
          <button class="bookmark-btn ${isBookmarked ? 'active' : ''}" onclick="toggleBookmark(${q.id})" aria-label="${isBookmarked ? 'Bỏ lưu' : 'Lưu câu hỏi'}">
            ${isBookmarked ? '★ Đã lưu' : '☆ Lưu'}
          </button>
        </div>
      </div>

      <div class="q-text">${escapeHtml(q.question)}</div>

      ${visualHtml}

      <div class="options-list">
        ${optionButtonsHtml}
      </div>

      ${feedbackHtml}

      <div class="flex items-center justify-between gap-4 mt-6 pt-4 border-t border-slate-100">
        <button class="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors disabled:opacity-40" onclick="nextQuestion(-1)" ${S.idx === 0 ? 'disabled' : ''} aria-label="Câu trước">
          ← Trước
        </button>
        
        <div class="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <span>Câu</span>
          <input type="number" class="w-14 h-9 px-1 text-center font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500" value="${q.number}" min="1" max="${S.questions.length}" onchange="jumpToQuestion(this.value)" aria-label="Nhập số câu">
          <span>/ ${S.order.length}</span>
        </div>

        <button class="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all disabled:opacity-40" onclick="nextQuestion(1)" ${S.idx === S.order.length - 1 ? 'disabled' : ''} aria-label="Câu tiếp">
          Tiếp →
        </button>
      </div>
    </div>
  `;
}

// 3. EXAM VIEW (cấu trúc theo hạng GPLX)
function renderExamView() {
  if (!P.exam) {
    const classCards = EXAM_CLASSES.map(c => `
      <button class="class-pick-card" onclick="startNewExam('${c.key}')" aria-label="Làm đề thi thử ${escapeHtml(c.label)}">
        <div class="class-pick-head">
          <span class="class-pick-label">${escapeHtml(c.label)}</span>
          <span class="class-pick-total">${c.total} câu</span>
        </div>
        <div class="class-pick-desc">${escapeHtml(c.desc)}</div>
        <div class="class-pick-meta">
          <span>🎯 Đạt: ${c.pass}/${c.total}</span>
          <span>⏱️ ${c.minutes} phút</span>
        </div>
      </button>
    `).join('');

    return `
      <div class="card result-card">
        <div class="result-badge">⏱️</div>
        <h2>Đề Thi Thử Lý Thuyết Sát Hạch</h2>
        <p style="color: var(--text-muted); max-width: 560px; margin: 0 auto 20px; font-size: 14px; line-height: 1.5;">
          Chọn hạng giấy phép bạn đang ôn để tạo đề ngẫu nhiên đúng cấu trúc quy định (số câu, thời gian và ngưỡng đạt). Đề và câu trả lời được lưu an toàn trên máy.
        </p>
        <div class="class-pick-grid">
          ${classCards}
        </div>
        <div class="exam-banner" style="text-align: left; margin: 20px auto 0; max-width: 560px;">
          ℹ️ <strong>Lưu ý:</strong> Mỗi đề gồm các câu ngẫu nhiên không trùng lặp lấy từ bộ 600 câu. Ngoài ngưỡng điểm đạt, vẫn áp dụng quy tắc <strong>điểm liệt</strong>: sai bất kỳ câu điểm liệt nào sẽ kết luận KHÔNG ĐẠT.
        </div>
      </div>
    `;
  }

  // If submitted, render Result / Review Screen
  if (P.exam.submitted) {
    const total = P.exam.questions.length;
    const score = P.exam.score;
    // Quy tắc điểm liệt: tính lại trực tiếp từ dữ liệu để không phụ thuộc bản ghi cũ.
    const result = evaluateExamResult(P.exam, getQuestionById);
    const criticalWrong = result.criticalWrong;
    const hasCriticalWrong = result.hasCriticalWrong;
    const passScore = result.pass;
    const classLabel = result.classLabel;
    const meetsScore = score >= passScore;
    const isPass = result.isPass;

    if (!S.examReviewMode) {
      return `
        <div class="card result-card">
          <div class="result-badge">${isPass ? '🎉' : '⚠️'}</div>
          <div class="result-score">${score} / ${total}</div>
          <div class="result-verdict ${isPass ? 'pass' : 'fail'}">
            ${isPass
              ? `ĐẠT KẾT QUẢ THAM KHẢO (≥ ${passScore}/${total})`
              : (meetsScore && hasCriticalWrong)
                ? `KHÔNG ĐẠT (Sai câu điểm liệt)`
                : `CHƯA ĐẠT KẾT QUẢ THAM KHẢO (< ${passScore}/${total})`}
          </div>

          ${(meetsScore && hasCriticalWrong) ? `
          <div class="critical-alert">
            <strong>⚠️ Sai câu điểm liệt:</strong> Bạn làm sai ${criticalWrong.length} câu thuộc 60 câu điểm liệt
            (Câu ${criticalWrong.slice(0, 8).join(', ')}${criticalWrong.length > 8 ? '…' : ''}).
            Theo quy tắc sát hạch, chỉ cần sai 1 câu điểm liệt thì bài thi bị kết luận <strong>KHÔNG ĐẠT</strong> dù đủ điểm.
          </div>` : ''}
          
          <div class="stats-grid" style="max-width: 500px; margin: 20px auto;">
            <div class="stat-box" style="background:#ffffff; border:1px solid var(--line); color:var(--text);">
              <b style="color:var(--ok); font-size: 24px;">${score}</b>
              <span style="color: var(--text-muted);">Số câu đúng</span>
            </div>
            <div class="stat-box" style="background:#ffffff; border:1px solid var(--line); color:var(--text);">
              <b style="color:var(--bad); font-size: 24px;">${total - score}</b>
              <span style="color: var(--text-muted);">Câu sai / chưa làm</span>
            </div>
            <div class="stat-box" style="background:#ffffff; border:1px solid var(--line); color:var(--text);">
              <b style="color:${hasCriticalWrong ? 'var(--bad)' : 'var(--accent)'}; font-size: 24px;">${criticalWrong.length}</b>
              <span style="color: var(--text-muted);">Câu điểm liệt sai</span>
            </div>
          </div>

          <div class="exam-banner" style="text-align: left; margin: 20px auto; max-width: 500px;">
            ℹ️ Đánh giá theo cấu trúc ${escapeHtml(classLabel)}: đạt từ ${passScore}/${total} câu và không sai câu điểm liệt nào. Hãy xem lại chi tiết bài làm để củng cố các câu chưa chính xác.
          </div>

          <div style="display: flex; justify-content: center; gap: 12px; margin-top: 24px; flex-wrap: wrap;">
            <button class="btn btn-secondary" onclick="toggleExamReview(true)">Xem lại bài làm</button>
            <button class="btn btn-primary" onclick="openExamPicker()">Chọn hạng &amp; làm đề mới</button>
          </div>
        </div>
      `;
    }
  }

  // Active Exam or Review Mode
  const currentExamId = P.exam.questions[S.examIdx];
  const q = getQuestionById(currentExamId);
  if (!q) return '<div class="card">Không tìm thấy câu hỏi bài thi.</div>';

  const chosenAnswer = P.exam.answers[q.id];
  const answeredCount = Object.keys(P.exam.answers).length;
  const totalExamCount = P.exam.questions.length;
  const options = q.options || [];

  // Đồng hồ đếm ngược theo hạng (chỉ khi đang làm, chưa nộp)
  ensureExamDeadline();
  const examCfg = getExamClassConfig(P.exam.classKey);
  const remMs = examRemainingMs();
  const timerHtml = (!P.exam.submitted && remMs !== null) ? `
    <span class="exam-timer-wrap" title="Thời gian làm bài còn lại (${examCfg.minutes} phút)">
      <span class="exam-timer-ic" aria-hidden="true">⏱</span>
      <span class="exam-timer${remMs <= 60000 ? ' danger' : ''}" id="exam-timer">${formatCountdown(remMs)}</span>
    </span>` : '';

  // Palette Grid 1..35 (Chips inside Drawer Modal)
  const paletteChipsHtml = P.exam.questions.map((id, i) => {
    const isChosen = (P.exam.answers[id] !== undefined);
    const isCurr = (i === S.examIdx);
    const isCrit = (getQuestionById(id) || {}).isCritical === true;
    let cls = 'palette-chip';
    if (isChosen) cls += ' answered';
    if (isCurr) cls += ' current';
    if (isCrit) cls += ' critical';
    if (P.exam.submitted) {
      const questionItem = getQuestionById(id);
      const isCorrect = (P.exam.answers[id] === questionItem.correctIndex);
      cls += isCorrect ? ' done' : ' bad';
    }
    return `
      <div class="${cls}" onclick="selectExamQuestion(${i})" role="button" tabindex="0"${isCrit ? ' title="Câu điểm liệt"' : ''}>
        ${i + 1}
        ${isCrit ? '<span class="chip-crit-dot" aria-hidden="true"></span>' : ''}
      </div>
    `;
  }).join('');

  // Drawer modal / popup for full 1-35 grid
  const drawerModalHtml = S.showExamGridDrawer ? `
    <div class="modal-overlay" onclick="toggleExamGridDrawer(false)">
      <div class="modal-content exam-popup-modal" onclick="event.stopPropagation()">
        <div class="exam-popup-header">
          <div>
            <h3 style="margin:0; font-size:16px; font-weight:800;">Danh sách ${totalExamCount} câu hỏi</h3>
            <span style="font-size:12px; color:var(--text-muted);">Đã trả lời: ${answeredCount} / ${totalExamCount} câu</span>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="toggleExamGridDrawer(false)" aria-label="Đóng">✕</button>
        </div>
        <div class="exam-palette-grid">
          ${paletteChipsHtml}
        </div>
        <div style="margin-top:14px; text-align:right;">
          <button class="btn btn-secondary btn-sm" onclick="toggleExamGridDrawer(false)">Đóng lại</button>
        </div>
      </div>
    </div>
  ` : '';

  // Option buttons
  const optionButtonsHtml = options.map((opt, i) => {
    let btnCls = 'w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
    let badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 transition-colors';
    let iconChar = '';
    let badgeHtml = '';
    const selectedThis = (chosenAnswer === i);

    if (selectedThis) {
      btnCls += ' border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20 text-slate-900';
      badgeCls += ' bg-emerald-600 text-white shadow-xs';
    } else {
      btnCls += ' border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/30 text-slate-800';
      badgeCls += ' bg-slate-100 text-slate-700';
    }

    if (P.exam.submitted) {
      if (i === q.correctIndex) {
        btnCls = 'w-full text-left p-4 rounded-xl border border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20 text-emerald-950 font-medium transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
        badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 bg-emerald-600 text-white';
        iconChar = '✓';
        badgeHtml = `<span class="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 ml-auto flex-shrink-0">${selectedThis ? 'Bạn chọn đúng' : 'Đáp án đúng'}</span>`;
      } else if (selectedThis) {
        btnCls = 'w-full text-left p-4 rounded-xl border border-rose-400 bg-rose-50 ring-2 ring-rose-400/20 text-rose-950 font-medium transition-all duration-200 flex items-center gap-3.5 cursor-pointer select-none';
        badgeCls = 'w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm flex-shrink-0 bg-rose-600 text-white';
        iconChar = '✗';
        badgeHtml = '<span class="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 ml-auto flex-shrink-0">Bạn đã chọn</span>';
      }
    }

    return `
      <button class="${btnCls}" onclick="${P.exam.submitted ? '' : `answerExamQuestion(${i})`}" aria-label="Phương án ${LETTERS[i]}: ${escapeHtml(opt)}">
        <span class="${badgeCls}">${LETTERS[i] || i + 1}</span>
        <span class="flex-1 text-[15px] leading-relaxed">${escapeHtml(opt)}</span>
        ${badgeHtml}
        ${iconChar ? `<span class="font-bold text-base ml-1.5">${iconChar}</span>` : ''}
      </button>
    `;
  }).join('');

  // Visual Image with resilient fallback
  let visualHtml = '';
  if (q.visual) {
    visualHtml = `
      <div class="my-4 w-full bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-center relative overflow-hidden group">
        <img class="max-h-64 max-w-full mx-auto rounded-xl object-contain cursor-zoom-in transition-transform duration-200 group-hover:scale-[1.01]" 
             src="${q.visual}" 
             alt="Hình minh họa câu ${q.number}" 
             loading="eager"
             onerror="if(!this.dataset.triedFallback){ this.dataset.triedFallback='1'; this.src='assets/icons/app-icon-192.png'; } else { this.parentElement.style.display='none'; }" 
             onclick="openLightbox('${q.visual}')">
        <div class="mt-2 text-xs font-medium text-slate-500 flex items-center justify-center gap-1.5">
          <span>🔍 Nhấn vào ảnh để phóng to toàn màn hình</span>
        </div>
      </div>
    `;
  }

  // Explanation if in review mode
  let explanationHtml = '';
  if (P.exam.submitted && q.explanation) {
    explanationHtml = `
      <div class="feedback-box ok" style="margin-top: 16px;">
        <strong>Giải thích đáp án:</strong> ${escapeHtml(q.explanation)}
      </div>
    `;
  }

  return `
    <div class="exam-subhead">
      <div class="subhead-nav">
        <button class="nav-arrow" onclick="nextExamQuestion(-1)" ${S.examIdx === 0 ? 'disabled' : ''} aria-label="Câu trước" title="Câu trước">←</button>
        <button class="subhead-jump${q.isCritical === true ? ' has-crit' : ''}" onclick="toggleExamGridDrawer(true)" title="Nhấn để mở danh sách câu hỏi" aria-label="Mở danh sách câu hỏi trong đề">
          <span class="qpos"><span class="qword">Câu </span>${S.examIdx + 1}/${totalExamCount}</span>
          <span class="qnum">#${q.number}</span>
          ${q.isCritical === true ? '<span class="mini-crit" title="Câu điểm liệt">Liệt</span>' : ''}
          <span class="caret">▾</span>
        </button>
        <button class="nav-arrow" onclick="nextExamQuestion(1)" ${S.examIdx === totalExamCount - 1 ? 'disabled' : ''} aria-label="Câu tiếp" title="Câu tiếp">→</button>
      </div>

      <div class="subhead-progress">
        <span class="ptext">Đã làm ${answeredCount}/${totalExamCount}</span>
        <div class="pbar"><div class="pfill" style="width: ${(answeredCount/totalExamCount)*100}%"></div></div>
      </div>

      <div class="subhead-actions">
        ${P.exam.submitted ? `
          <button class="btn-score" onclick="toggleExamReview(false)">← Điểm số</button>
        ` : `
          <span class="exam-class-chip" title="Hạng đang thi">${escapeHtml(examCfg.label)}</span>
          ${timerHtml}
          <button class="submit-btn" onclick="submitExam()" aria-label="Nộp bài thi">
            ${ICONS.check}
            <span class="submit-label">Nộp bài</span>
          </button>
        `}
      </div>
    </div>

    <div class="q-card">
      <div class="q-text">${escapeHtml(q.question)}</div>
      ${visualHtml}
      <div class="options-list">
        ${optionButtonsHtml}
      </div>
      ${explanationHtml}

      <div class="flex items-center justify-between gap-4 mt-6 pt-4 border-t border-slate-100">
        <button class="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors disabled:opacity-40" onclick="nextExamQuestion(-1)" ${S.examIdx === 0 ? 'disabled' : ''} aria-label="Câu trước">
          ← Trước
        </button>
        <button class="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all disabled:opacity-40" onclick="nextExamQuestion(1)" ${S.examIdx === totalExamCount - 1 ? 'disabled' : ''} aria-label="Câu tiếp">
          Tiếp →
        </button>
      </div>
    </div>

    ${drawerModalHtml}
  `;
}

function toggleExamGridDrawer(show) {
  if (show === undefined) {
    S.showExamGridDrawer = !S.showExamGridDrawer;
  } else {
    S.showExamGridDrawer = Boolean(show);
  }
  render();
}

function showExamWarningPopover() {
  openConfirmModal({
    title: 'Thông tin chế độ đề thi thử theo hạng',
    message: 'Đề thi thử được tạo ngẫu nhiên từ toàn bộ bộ dữ liệu 600 câu hỏi chuẩn sát hạch, với số câu và ngưỡng điểm đạt theo đúng hạng giấy phép bạn chọn. Toàn bộ câu hỏi, lựa chọn và kết quả được lưu tự động trên thiết bị của bạn.',
    confirmText: 'Đã hiểu',
    confirmClass: 'btn-primary',
    onConfirm: () => {}
  });
}

function selectExamQuestion(idx) {
  S.examIdx = idx;
  S.showExamGridDrawer = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function toggleExamReview(enable) {
  S.examReviewMode = enable;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// 4. 600 REVIEW / CHIPS VIEW
function renderReviewView() {
  const tabs = [
    { key: 'all', label: 'Tất cả (600)' },
    { key: 'unanswered', label: 'Chưa làm' },
    { key: 'correct', label: 'Đúng' },
    { key: 'wrong', label: 'Sai' },
    { key: 'bookmarked', label: 'Đã lưu' }
  ];

  const filterTabsHtml = tabs.map(t => `
    <button class="tab-pill ${S.filterTab === t.key ? 'active' : ''}" onclick="setFilterTab('${t.key}')">
      ${t.label}
    </button>
  `).join('');

  // Filter IDs
  let filteredIds = S.questions.map(q => q.id);

  if (S.filterTab === 'unanswered') {
    filteredIds = filteredIds.filter(id => P.answers[id] === undefined);
  } else if (S.filterTab === 'correct') {
    filteredIds = filteredIds.filter(id => P.answers[id]?.correct === true);
  } else if (S.filterTab === 'wrong') {
    filteredIds = filteredIds.filter(id => P.answers[id] && !P.answers[id].correct);
  } else if (S.filterTab === 'bookmarked') {
    filteredIds = filteredIds.filter(id => P.bookmarks.includes(id));
  }

  // Filter by search term
  if (S.searchTerm && S.searchTerm.trim()) {
    const term = S.searchTerm.toLowerCase().trim();
    filteredIds = filteredIds.filter(id => {
      const q = getQuestionById(id);
      if (!q) return false;
      return String(q.number).includes(term) || q.question.toLowerCase().includes(term);
    });
  }

  const chipsHtml = filteredIds.map(id => {
    const ans = P.answers[id];
    const isCrit = (getQuestionById(id) || {}).isCritical === true;
    let cls = 'qchip';
    if (ans) {
      cls += ans.correct ? ' done' : ' bad';
    }
    if (P.bookmarks.includes(id)) {
      cls += ' book';
    }
    if (isCrit) {
      cls += ' critical';
    }
    return `
      <button class="${cls}" onclick="startPractice('all', ${id})" aria-label="Câu ${id}${isCrit ? ' (điểm liệt)' : ''}">
        ${id}
        ${isCrit ? '<span class="chip-crit-dot" aria-hidden="true"></span>' : ''}
      </button>
    `;
  }).join('');

  return `
    <div class="card" style="margin-bottom: 16px;">
      <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px;">
        <h2 style="margin: 0; font-size: 18px; font-weight: 800;">Danh mục 600 câu hỏi</h2>
        <span style="font-size: 12.5px; font-weight: 600; color: var(--text-muted);">${filteredIds.length} / 600 câu</span>
      </div>
      <div class="filter-tabs">
        ${filterTabsHtml}
      </div>
      <input type="text" class="search-input" placeholder="Tìm theo số câu hoặc nội dung câu hỏi..." value="${escapeHtml(S.searchTerm)}" oninput="onSearchChange(this.value)" aria-label="Tìm kiếm câu hỏi">
      <div style="display: flex; gap: 12px; font-size: 11.5px; color: var(--text-muted); flex-wrap: wrap; margin-top: -6px;">
        <span><span style="color:var(--ok); font-weight:bold;">●</span> Đã làm đúng</span>
        <span><span style="color:var(--bad); font-weight:bold;">●</span> Cần ôn lại (sai)</span>
        <span><span style="color:var(--accent); font-weight:bold;">●</span> Đã đánh dấu</span>
        <span><span class="legend-crit-dot" aria-hidden="true"></span> Câu điểm liệt (60 câu)</span>
      </div>
    </div>

    <div class="chips-grid">
      ${chipsHtml || '<div class="card" style="grid-column: 1/-1; text-align: center; padding: 30px;">Không có câu hỏi nào khớp với bộ lọc.</div>'}
    </div>
  `;
}

function setFilterTab(tab) {
  S.filterTab = tab;
  render();
}

function onSearchChange(val) {
  S.searchTerm = val;
  render();
}

// ----------------------------------------------------
// LIGHTBOX & MODALS
// ----------------------------------------------------
// Fullscreen image viewer: pinch / wheel / double-tap / +- buttons to zoom, drag to pan,
// tap background, ✕, Esc or Back button to close.
const LB = { scale: 1, x: 0, y: 0, min: 1, max: 6, img: null, stage: null, pushed: false, keyHandler: null };

function lbApply(animate) {
  if (!LB.img) return;
  // Clamp pan so image doesn't drift off-screen
  if (LB.scale <= 1) { LB.x = 0; LB.y = 0; }
  else if (LB.stage) {
    const r = LB.stage.getBoundingClientRect();
    const w = LB.img.offsetWidth * LB.scale, h = LB.img.offsetHeight * LB.scale;
    const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
    LB.x = Math.min(mx, Math.max(-mx, LB.x));
    LB.y = Math.min(my, Math.max(-my, LB.y));
  }
  LB.img.style.transition = animate ? 'transform 0.2s ease' : 'none';
  LB.img.style.transform = `translate(${LB.x}px, ${LB.y}px) scale(${LB.scale})`;
  const lbl = document.getElementById('lb-zoom-label');
  if (lbl) lbl.textContent = Math.round(LB.scale * 100) + '%';
}

function lbZoomTo(newScale, cx, cy, animate) {
  newScale = Math.min(LB.max, Math.max(LB.min, newScale));
  if (cx !== undefined && LB.stage) {
    // Keep point (cx, cy) fixed while zooming
    const r = LB.stage.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    const k = newScale / LB.scale;
    LB.x = px - (px - LB.x) * k;
    LB.y = py - (py - LB.y) * k;
  }
  LB.scale = newScale;
  lbApply(animate);
}

function lightboxZoom(dir) {
  if (dir === 0) { LB.scale = 1; lbApply(true); return; }
  lbZoomTo(LB.scale * (dir > 0 ? 1.5 : 1 / 1.5), undefined, undefined, true);
}

function lbBindGestures(stage) {
  const pts = new Map();
  let startDist = 0, startScale = 1, startMid = null, lastPan = null, moved = false, lastTap = 0;

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.lb-toolbar, .lightbox-close')) return;
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      startDist = Math.hypot(a.x - b.x, a.y - b.y);
      startScale = LB.scale;
      startMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    } else {
      lastPan = { x: e.clientX, y: e.clientY };
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (startDist > 0) lbZoomTo(startScale * (d / startDist), startMid.x, startMid.y, false);
      moved = true;
    } else if (pts.size === 1 && lastPan) {
      const dx = e.clientX - lastPan.x, dy = e.clientY - lastPan.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (LB.scale > 1) { LB.x += dx; LB.y += dy; lbApply(false); }
      lastPan = { x: e.clientX, y: e.clientY };
    }
  });

  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1) { lastPan = { ...[...pts.values()][0] }; startDist = 0; return; }
    if (pts.size > 0 || moved || e.type === 'pointercancel') return;
    // Tap handling
    const now = Date.now();
    if (now - lastTap < 300) {
      lastTap = 0;
      if (LB.scale > 1) { LB.scale = 1; lbApply(true); } else lbZoomTo(2.5, e.clientX, e.clientY, true);
      return;
    }
    lastTap = now;
    setTimeout(() => {
      // Single tap (not part of a double-tap) at 100% closes viewer
      if (lastTap === now && LB.scale <= 1) closeLightbox();
    }, 300);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    lbZoomTo(LB.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY, false);
  }, { passive: false });
}

function openLightbox(imgSrc) {
  const container = document.getElementById('modal-container');
  if (!container) return;

  container.innerHTML = `
    <div class="lb-overlay" role="dialog" aria-modal="true" aria-label="Xem ảnh toàn màn hình">
      <div class="lb-stage" id="lb-stage">
        <img class="lb-img" id="lb-img" src="${escapeHtml(imgSrc)}" alt="Phóng to hình ảnh" draggable="false">
      </div>
      <button class="lightbox-close" id="lb-close" onclick="closeLightbox()" aria-label="Đóng">✕</button>
      <div class="lb-toolbar">
        <button class="lb-btn" id="lb-zoom-out" onclick="lightboxZoom(-1)" aria-label="Thu nhỏ">−</button>
        <button class="lb-btn lb-label" id="lb-zoom-label" onclick="lightboxZoom(0)" aria-label="Về 100%">100%</button>
        <button class="lb-btn" id="lb-zoom-in" onclick="lightboxZoom(1)" aria-label="Phóng to">+</button>
      </div>
      <div class="lb-hint">Chụm 2 ngón / chạm đúp để zoom • Chạm 1 lần hoặc ✕ để thoát</div>
    </div>
  `;

  LB.scale = 1; LB.x = 0; LB.y = 0;
  LB.img = document.getElementById('lb-img');
  LB.stage = document.getElementById('lb-stage');
  document.body.style.overflow = 'hidden';
  lbBindGestures(LB.stage);
  lbApply(false);

  LB.keyHandler = (e) => {
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === '+' || e.key === '=') lightboxZoom(1);
    else if (e.key === '-') lightboxZoom(-1);
  };
  document.addEventListener('keydown', LB.keyHandler);

  // Android/browser Back button closes viewer
  try { history.pushState({ lightbox: true }, ''); LB.pushed = true; } catch (_) { LB.pushed = false; }
  window.addEventListener('popstate', lbOnPop);
}

function lbOnPop() {
  LB.pushed = false;
  closeLightbox();
}

function closeLightbox() {
  const container = document.getElementById('modal-container');
  if (!LB.img) return;
  if (container) container.innerHTML = '';
  LB.img = null; LB.stage = null;
  document.body.style.overflow = '';
  if (LB.keyHandler) document.removeEventListener('keydown', LB.keyHandler);
  window.removeEventListener('popstate', lbOnPop);
  if (LB.pushed) { LB.pushed = false; history.back(); }
}

// Data Management Modal (Export, Import, Reset)
function openDataModal() {
  const container = document.getElementById('modal-container');
  if (!container) return;

  container.innerHTML = `
    <div class="modal-overlay" onclick="closeDataModal(event)">
      <div class="modal-content" onclick="event.stopPropagation()">
        <h3 style="margin-top: 0;">Quản lý dữ liệu & Tiến độ</h3>
        <p style="color: var(--text-muted); font-size: 13.5px;">
          Toàn bộ lịch sử trả lời và đánh dấu câu hỏi được lưu trực tiếp trên trình duyệt của bạn. Bạn có thể sao lưu ra file để chuyển sang thiết bị khác.
        </p>

        <div style="display: grid; gap: 10px; margin: 18px 0;">
          <button class="btn btn-secondary" style="width: 100%;" onclick="exportProgress()">
            💾 Xuất tiến độ (Tải file JSON)
          </button>
          
          <label class="btn btn-secondary" style="width: 100%; cursor: pointer;">
            📂 Nhập / Khôi phục từ file JSON
            <input type="file" accept=".json" style="display: none;" onchange="importProgress(event)">
          </label>

          <button class="btn btn-ghost" style="width: 100%; color: var(--bad);" onclick="resetWrongAnswers()">
            🔄 Đặt lại riêng danh sách câu sai
          </button>

          <button class="btn btn-danger" style="width: 100%;" onclick="resetAllProgress()">
            ⚠️ Xóa toàn bộ tiến độ làm bài
          </button>
        </div>

        <div style="text-align: right; margin-top: 14px;">
          <button class="btn btn-ghost" onclick="closeDataModal()">Đóng</button>
        </div>
      </div>
    </div>
  `;
}

function closeDataModal(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay')) {
    return;
  }
  const container = document.getElementById('modal-container');
  if (container) container.innerHTML = '';
}

function exportProgress() {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(P, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `b2_tiendo_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

function importProgress(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && typeof parsed === 'object' && parsed.answers) {
        P = { ...DEFAULT_STATE, ...parsed, version: 2 };
        saveState();
        alert('Khôi phục tiến độ thành công!');
        closeDataModal();
        render();
      } else {
        alert('File dữ liệu không đúng định dạng tiến độ B2.');
      }
    } catch (err) {
      alert('Không thể đọc file JSON này: ' + err.message);
    }
  };
  reader.readAsText(file);
}

function resetWrongAnswers() {
  openConfirmModal({
    title: 'Đặt lại danh sách câu sai',
    message: 'Bạn có muốn xóa toàn bộ lịch sử các câu đã trả lời sai không?',
    confirmText: 'Xóa câu sai',
    confirmClass: 'btn-danger',
    onConfirm: () => {
      const updatedAnswers = {};
      for (const [id, a] of Object.entries(P.answers)) {
        if (a.correct) {
          updatedAnswers[id] = a;
        }
      }
      P.answers = updatedAnswers;
      saveState();
      closeDataModal();
      render();
    }
  });
}

function resetAllProgress() {
  openConfirmModal({
    title: 'CẢNH BÁO: Xóa toàn bộ tiến độ',
    message: 'Toàn bộ tiến độ học, câu đúng/sai và đánh dấu sẽ bị xóa trắng hoàn toàn. Bạn có chắc chắn muốn thực hiện không?',
    confirmText: 'Xóa tất cả',
    confirmClass: 'btn-danger',
    onConfirm: () => {
      P = { ...DEFAULT_STATE };
      saveState();
      closeDataModal();
      render();
    }
  });
}

// ----------------------------------------------------
// MAIN RENDER CONTROLLER
// ----------------------------------------------------
function render() {
  const app = document.getElementById('app');
  if (!app) return;

  if (S.loading) {
    app.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 80vh; text-align: center; padding: 20px;">
        <div class="brand-icon" style="width: 56px; height: 56px; font-size: 24px; margin-bottom: 16px; animation: pulse 1.5s infinite;"><img class="brand-logo" src="assets/icons/app-icon-192.png" alt="" style="width:100%;height:100%"></div>
        <h3 style="margin: 0 0 8px;">Đang tải bộ dữ liệu 600 câu hỏi...</h3>
        <p style="color: var(--text-muted); font-size: 14px;">Hệ thống đang chuẩn bị câu hỏi và hình ảnh.</p>
      </div>
    `;
    return;
  }

  if (S.loadError) {
    app.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 80vh; text-align: center; padding: 20px;">
        <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
        <h3 style="margin: 0 0 8px;">Không thể tải bộ dữ liệu</h3>
        <p style="color: var(--text-muted); max-width: 480px; margin-bottom: 20px;">${escapeHtml(S.loadError)}</p>
        <button class="btn btn-primary" onclick="initApp()">Thử lại</button>
      </div>
    `;
    return;
  }

  let mainContent = '';
  switch (S.view) {
    case 'home':
      mainContent = renderHomeView();
      break;
    case 'practice':
      mainContent = renderPracticeView();
      break;
    case 'exam':
      mainContent = renderExamView();
      break;
    case 'review':
      mainContent = renderReviewView();
      break;
    default:
      mainContent = renderHomeView();
  }

  app.innerHTML = `
    <div class="shell">
      ${renderTopBar()}
      <main class="main" id="main-content">
        ${mainContent}
      </main>
      ${renderNavBar()}
    </div>
  `;

  // Quản lý vòng đời đồng hồ đếm ngược theo chế độ hiển thị
  if (S.view === 'exam' && P.exam && !P.exam.submitted && examRemainingMs() !== null) {
    startExamTimer();
  } else {
    stopExamTimer();
  }

  // Auto-scroll horizontal pill track to current question in exam mode
  if (S.view === 'exam' && P.exam) {
    const activePill = document.getElementById(`exam-pill-${S.examIdx}`);
    const track = document.getElementById('exam-pill-track');
    if (activePill && track) {
      const pillLeft = activePill.offsetLeft;
      const pillWidth = activePill.offsetWidth;
      const trackWidth = track.offsetWidth;
      track.scrollTo({
        left: pillLeft - (trackWidth / 2) + (pillWidth / 2),
        behavior: 'smooth'
      });
    }
  }
}

// Keyboard shortcuts for desktop & tablet
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (S.view === 'practice') {
    if (e.key === 'ArrowLeft') {
      nextQuestion(-1);
    } else if (e.key === 'ArrowRight') {
      nextQuestion(1);
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      const q = currentQuestion();
      if (q && q.options && q.options[idx]) {
        answerQuestion(idx);
      }
    } else if (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'm') {
      const q = currentQuestion();
      if (q) toggleBookmark(q.id);
    }
  } else if (S.view === 'exam' && P.exam && !P.exam.submitted) {
    if (e.key === 'ArrowLeft') {
      nextExamQuestion(-1);
    } else if (e.key === 'ArrowRight') {
      nextExamQuestion(1);
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      answerExamQuestion(idx);
    }
  }
});

// App Initialization
function initApp() {
  S.loading = true;
  S.loadError = null;
  render();

  fetch('data/questions.json')
    .then(res => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      return res.json();
    })
    .then(data => {
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('Dữ liệu questions.json rỗng hoặc sai cấu trúc.');
      }
      S.questions = data;
      S.qMap = new Map(data.map(q => [q.id, q]));
      S.loading = false;
      render();
    })
    .catch(err => {
      console.error('Init error:', err);
      S.loading = false;
      S.loadError = 'Hãy chắc chắn rằng ứng dụng đang chạy qua web server HTTP/HTTPS (không mở trực tiếp file://) và file data/questions.json tồn tại.';
      render();
    });
}

// Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(reg => {
        // Automatically check for updates on each load
        reg.update();
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('Có phiên bản mới của ứng dụng.');
            }
          });
        });
      })
      .catch(err => console.log('ServiceWorker registration skipped:', err));
  });
}

// Global exposure for event handlers
window.setView = setView;
window.startPractice = startPractice;
window.startNewExam = startNewExam;
window.openExamPicker = openExamPicker;
window.openExamTab = openExamTab;
window.answerQuestion = answerQuestion;
window.nextQuestion = nextQuestion;
window.jumpToQuestion = jumpToQuestion;
window.toggleBookmark = toggleBookmark;
window.answerExamQuestion = answerExamQuestion;
window.nextExamQuestion = nextExamQuestion;
window.submitExam = submitExam;
window.evaluateExamResult = evaluateExamResult;
window.selectExamQuestion = selectExamQuestion;
window.toggleExamGridDrawer = toggleExamGridDrawer;
window.showExamWarningPopover = showExamWarningPopover;
window.toggleExamReview = toggleExamReview;
window.setFilterTab = setFilterTab;
window.onSearchChange = onSearchChange;
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.lightboxZoom = lightboxZoom;
window.openDataModal = openDataModal;
window.closeDataModal = closeDataModal;
window.openConfirmModal = openConfirmModal;
window.closeConfirmModal = closeConfirmModal;
window.executeConfirmAction = executeConfirmAction;
window.exportProgress = exportProgress;
window.importProgress = importProgress;
window.resetWrongAnswers = resetWrongAnswers;
window.resetAllProgress = resetAllProgress;
window.initApp = initApp;

// Run App
initApp();
