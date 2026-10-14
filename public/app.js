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
  showSourceImage: false,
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
  S.showSourceImage = false;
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
  S.showSourceImage = false;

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
    S.showSourceImage = false;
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
  S.showSourceImage = false;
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
// EXAM MODE: 35 questions random with persistent snapshot
// ----------------------------------------------------
function startNewExam() {
  // Fisher-Yates shuffle
  const allIds = S.questions.map(q => q.id);
  const shuffled = [...allIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const examIds = shuffled.slice(0, 35);

  P.exam = {
    questions: examIds,
    answers: {},
    submitted: false,
    score: null,
    startedAt: Date.now()
  };
  saveState();

  S.view = 'exam';
  S.examIdx = 0;
  S.examReviewMode = false;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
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

function submitExam() {
  if (!P.exam) return;
  const total = P.exam.questions.length;
  const answeredCount = Object.keys(P.exam.answers).length;
  const unansweredCount = total - answeredCount;

  const doSubmit = () => {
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
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (unansweredCount > 0) {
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

function renderTopBar() {
  return `
    <header class="topbar">
      <div class="topinner">
        <div class="brand" onclick="setView('home')" role="button" tabindex="0" aria-label="Về trang chủ">
          <img class="brand-icon brand-logo" src="assets/icons/app-icon-192.png" alt="Logo B2 Luyện Thi">
          <span>B2 Luyện Thi</span>
        </div>
        <div class="top-actions">
          <span class="badge">600 câu chuẩn</span>
          <button class="btn btn-ghost btn-sm" onclick="openDataModal()" title="Quản lý tiến độ">Dữ liệu</button>
        </div>
      </div>
    </header>
  `;
}

function renderNavBar() {
  return `
    <nav class="nav-bar" aria-label="Điều hướng chính">
      <div class="nav-inner">
        <button class="nav-item ${S.view === 'home' ? 'active' : ''}" onclick="setView('home')" aria-label="Trang chủ">
          <span class="nav-item-icon">🏠</span>
          <span class="nav-item-label">Tổng quan</span>
        </button>
        <button class="nav-item ${S.view === 'practice' && S.mode === 'all' ? 'active' : ''}" onclick="startPractice('all')" aria-label="Luyện tập">
          <span class="nav-item-icon">📖</span>
          <span class="nav-item-label">Luyện tập</span>
        </button>
        <button class="nav-item ${S.view === 'exam' ? 'active' : ''}" onclick="openExamTab()" aria-label="Đề luyện 35 câu">
          <span class="nav-item-icon">📝</span>
          <span class="nav-item-label">Đề luyện 35</span>
        </button>
        <button class="nav-item ${S.view === 'review' ? 'active' : ''}" onclick="setView('review')" aria-label="Danh sách 600 câu">
          <span class="nav-item-icon">📑</span>
          <span class="nav-item-label">600 câu</span>
        </button>
      </div>
    </nav>
  `;
}

function openExamTab() {
  if (P.exam && !P.exam.submitted) {
    S.view = 'exam';
    render();
  } else {
    S.view = 'exam';
    render();
  }
}

// 1. HOME VIEW
function renderHomeView() {
  const stats = getStats();
  const pct = Math.round((stats.seen / stats.total) * 100);

  return `
    <div class="hero">
      <h1>Luyện thi GPLX B2</h1>
      <p>Hệ thống ôn thi lý thuyết 600 câu chuẩn hóa từ tài liệu gốc, hỗ trợ tự động lưu tiến độ và thi thử offline.</p>
      
      <div class="progress-wrap">
        <div class="progress-meta">
          <span>Tiến độ học tập</span>
          <span>${stats.seen} / ${stats.total} câu (${pct}%)</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-box">
          <b>${stats.seen}</b>
          <span>Đã học</span>
        </div>
        <div class="stat-box">
          <b>${stats.correct}</b>
          <span>Đúng</span>
        </div>
        <div class="stat-box">
          <b>${stats.wrong}</b>
          <span>Sai</span>
        </div>
        <div class="stat-box">
          <b>${stats.bookmarks}</b>
          <span>Đã lưu</span>
        </div>
      </div>
    </div>

    <div class="cards-grid">
      <div class="card action-card" onclick="startPractice('all')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Luyện toàn bộ 600 câu</h3>
            <span class="card-tag">Đầy đủ</span>
          </div>
          <p>Học lần lượt toàn bộ 600 câu hỏi với đáp án và hình ảnh trực quan.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startNewExam()" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Đề luyện 35 câu</h3>
            <span class="card-tag accent">Thi thử</span>
          </div>
          <p>Làm đề ngẫu nhiên 35 câu không trùng lặp, tính điểm và xem lại chi tiết bài làm.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Lý thuyết')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Nhóm Lý thuyết</h3>
            <span class="card-tag">Câu 1–304</span>
          </div>
          <p>Quy tắc giao thông, văn hóa lái xe, nghiệp vụ vận tải và kỹ thuật điều khiển.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Biển báo & vạch kẻ đường')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Biển báo & Vạch kẻ đường</h3>
            <span class="card-tag">Câu 305–486</span>
          </div>
          <p>Hệ thống biển báo cấm, biển nguy hiểm, hiệu lệnh, chỉ dẫn và vạch kẻ đường.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('Sa hình & tình huống')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Sa hình & Tình huống</h3>
            <span class="card-tag">Câu 487–600</span>
          </div>
          <p>Quy tắc nhường đường, giải thế sa hình và xử lý tình huống giao thông thực tế.</p>
        </div>
      </div>

      <div class="card action-card" onclick="startPractice('wrong')" role="button" tabindex="0">
        <div>
          <div class="action-card-header">
            <h3>Ôn tập câu làm sai</h3>
            <span class="card-tag accent">${stats.wrong} câu</span>
          </div>
          <p>Tập trung củng cố kiến thức các câu bạn từng chọn chưa chính xác.</p>
        </div>
      </div>
    </div>

    <div class="notice-box">
      <strong>Thông tin bộ dữ liệu:</strong> Bộ 600 câu hỏi và đáp án được rà soát đối soát 1:1 từ tài liệu nguồn PDF kèm ảnh minh chứng. Ứng dụng hoạt động hoàn toàn trên thiết bị của bạn và không yêu cầu đăng nhập.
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
    let cls = 'option-btn';
    let iconChar = '';
    let badgeHtml = '';
    if (S.selected === i) cls += ' selected';
    if (S.answered) {
      if (i === q.correctIndex) {
        cls += ' correct';
        iconChar = '✓';
        if (S.selected === i) {
          badgeHtml = '<span class="option-tag tag-correct">Bạn chọn đúng</span>';
        } else {
          badgeHtml = '<span class="option-tag tag-correct">Đáp án đúng</span>';
        }
      } else if (S.selected === i) {
        cls += ' wrong';
        iconChar = '✗';
        badgeHtml = '<span class="option-tag tag-wrong">Bạn đã chọn</span>';
      }
    }

    return `
      <button class="${cls}" onclick="answerQuestion(${i})" aria-label="Phương án ${LETTERS[i]}: ${escapeHtml(opt)}">
        <span class="option-letter">${LETTERS[i] || i + 1}</span>
        <span class="option-text">${escapeHtml(opt)}</span>
        ${badgeHtml}
        <span class="option-icon">${iconChar}</span>
      </button>
    `;
  }).join('');

  let feedbackHtml = '';
  if (S.answered) {
    const isOk = (S.selected === q.correctIndex);
    feedbackHtml = `
      <div class="feedback-box ${isOk ? 'ok' : 'bad'}">
        <div class="feedback-title">
          <span>${isOk ? '✓ Chính xác!' : '✗ Chưa chính xác!'}</span>
          <span>Đáp án đúng là phương án ${LETTERS[q.correctIndex]}.</span>
        </div>
        ${q.explanation ? `<div class="feedback-explanation"><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>
    `;
  }

  // Visual Sign / Situation image
  let visualHtml = '';
  if (q.visual) {
    visualHtml = `
      <div class="visual-container">
        <img class="visual-img" src="${q.visual}" alt="Hình minh họa câu ${q.number}" onclick="openLightbox('${q.visual}')">
        <div class="visual-hint">🔍 Nhấn vào ảnh để phóng to</div>
      </div>
    `;
  }

  return `
    <div class="q-card">
      <div class="q-header">
        <div class="q-title-group">
          <span class="q-num">Câu ${q.number}</span>
          <span class="q-meta">${escapeHtml(q.group)}</span>
          <span class="q-meta">Trang nguồn: ${q.source ? q.source.page : 1}</span>
        </div>
        <div class="q-actions">
          <button class="btn btn-ghost btn-sm" onclick="toggleBookmark(${q.id})" aria-label="${isBookmarked ? 'Bỏ lưu' : 'Lưu câu hỏi'}">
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

      <div class="source-toggle-wrap">
        <button class="source-toggle-btn" onclick="toggleSourceImage()">
          ${S.showSourceImage ? '▲ Thu gọn ảnh gốc từ PDF' : '▼ Xem ảnh gốc từ tài liệu PDF (đối chiếu)'}
        </button>
        ${S.showSourceImage ? `
          <div class="source-drawer">
            <img src="${q.sourceQuestionImage}" alt="Ảnh gốc câu ${q.number} từ tài liệu" onclick="openLightbox('${q.sourceQuestionImage}')">
            <div class="visual-hint" style="margin-top:6px;">Ảnh gốc trích xuất trực tiếp từ tài liệu PDF nguồn để kiểm chứng.</div>
          </div>
        ` : ''}
      </div>

      <div class="sticky-action-bar">
        <button class="btn btn-nav-prev" onclick="nextQuestion(-1)" ${S.idx === 0 ? 'disabled' : ''} aria-label="Câu trước">
          ← Trước
        </button>
        
        <div class="jump-wrap">
          <span>Câu</span>
          <input type="number" class="jump-input" value="${q.number}" min="1" max="${S.questions.length}" onchange="jumpToQuestion(this.value)">
          <span>/ ${S.order.length}</span>
        </div>

        <button class="btn btn-nav-next" onclick="nextQuestion(1)" ${S.idx === S.order.length - 1 ? 'disabled' : ''} aria-label="Câu tiếp">
          Tiếp →
        </button>
      </div>
    </div>
  `;
}

function toggleSourceImage() {
  S.showSourceImage = !S.showSourceImage;
  render();
}

// 3. EXAM VIEW (35 Questions)
function renderExamView() {
  if (!P.exam) {
    return `
      <div class="card result-card">
        <div class="result-badge">📝</div>
        <h2>Chế độ Đề Luyện 35 Câu</h2>
        <p style="color: var(--text-muted); max-width: 500px; margin: 0 auto 20px;">
          Tạo ngẫu nhiên một đề gồm 35 câu hỏi không trùng lặp từ bộ 600 câu. Dữ liệu đề thi được lưu tự động trên máy, không bị mất khi tải lại trang.
        </p>
        <div class="exam-banner" style="text-align: left; margin: 0 auto 24px; max-width: 550px;">
          ⚠️ <strong>Lưu ý:</strong> Đề luyện được bốc ngẫu nhiên từ bộ dữ liệu hiện có để phục vụ ôn tập, không phải xác nhận cấu trúc kỳ thi chính thức hiện hành.
        </div>
        <button class="btn btn-primary" onclick="startNewExam()">Bắt đầu làm đề 35 câu</button>
      </div>
    `;
  }

  // If submitted, render Result / Review Screen
  if (P.exam.submitted) {
    const total = P.exam.questions.length;
    const score = P.exam.score;
    const isPass = (score >= 32); // Reference B2 standard (32/35)

    if (!S.examReviewMode) {
      return `
        <div class="card result-card">
          <div class="result-badge">${isPass ? '🎉' : '⏱️'}</div>
          <div class="result-score">${score} / ${total}</div>
          <div class="result-verdict ${isPass ? 'pass' : 'fail'}">
            ${isPass ? 'ĐẠT KẾT QUẢ THAM KHẢO (>= 32/35)' : 'CHƯA ĐẠT KẾT QUẢ THAM KHẢO (< 32/35)'}
          </div>
          
          <div class="stats-grid" style="max-width: 500px; margin: 20px auto;">
            <div class="stat-box" style="background:#f4f7f7; color:var(--text);">
              <b style="color:var(--ok);">${score}</b>
              <span>Số câu đúng</span>
            </div>
            <div class="stat-box" style="background:#f4f7f7; color:var(--text);">
              <b style="color:var(--bad);">${total - score}</b>
              <span>Số câu sai / bỏ</span>
            </div>
          </div>

          <div class="exam-banner" style="text-align: left; margin: 20px auto; max-width: 550px;">
            ℹ️ Kết quả trên đối chiếu theo ngưỡng tham khảo 32/35 câu. Kết quả này nhằm mục đích ôn luyện kiến thức.
          </div>

          <div style="display: flex; justify-content: center; gap: 12px; margin-top: 24px; flex-wrap: wrap;">
            <button class="btn btn-secondary" onclick="toggleExamReview(true)">Xem lại chi tiết bài làm</button>
            <button class="btn btn-primary" onclick="startNewExam()">Làm đề mới khác</button>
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
  const isAnswered = (chosenAnswer !== undefined);
  const options = q.options || [];

  // Palette Grid 1..35 (Chips inside Drawer Modal)
  const paletteChipsHtml = P.exam.questions.map((id, i) => {
    const isChosen = (P.exam.answers[id] !== undefined);
    const isCurr = (i === S.examIdx);
    let cls = 'palette-chip';
    if (isChosen) cls += ' answered';
    if (isCurr) cls += ' current';
    if (P.exam.submitted) {
      const questionItem = getQuestionById(id);
      const isCorrect = (P.exam.answers[id] === questionItem.correctIndex);
      cls += isCorrect ? ' done' : ' bad';
    }
    return `
      <div class="${cls}" onclick="selectExamQuestion(${i})" role="button" tabindex="0">
        ${i + 1}
      </div>
    `;
  }).join('');

  // Drawer modal / popup for full 1-35 grid
  const drawerModalHtml = S.showExamGridDrawer ? `
    <div class="modal-overlay" onclick="toggleExamGridDrawer(false)">
      <div class="modal-content exam-popup-modal" onclick="event.stopPropagation()">
        <div class="exam-popup-header">
          <div>
            <h3 style="margin:0; font-size:16px; font-weight:700;">Danh sách 35 câu hỏi</h3>
            <span style="font-size:12px; color:var(--text-muted);">Chạm vào số câu để chuyển ngay</span>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="toggleExamGridDrawer(false)" aria-label="Đóng" style="font-size:16px; padding:4px 10px;">✕</button>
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
    let cls = 'option-btn';
    let iconChar = '';
    let badgeHtml = '';
    const selectedThis = (chosenAnswer === i);

    if (selectedThis) cls += ' selected';

    if (P.exam.submitted) {
      if (i === q.correctIndex) {
        cls += ' correct';
        iconChar = '✓';
        if (selectedThis) {
          badgeHtml = '<span class="option-tag tag-correct">Bạn chọn đúng</span>';
        } else {
          badgeHtml = '<span class="option-tag tag-correct">Đáp án đúng</span>';
        }
      } else if (selectedThis) {
        cls += ' wrong';
        iconChar = '✗';
        badgeHtml = '<span class="option-tag tag-wrong">Bạn đã chọn</span>';
      }
    }

    return `
      <button class="${cls}" onclick="${P.exam.submitted ? '' : `answerExamQuestion(${i})`}">
        <span class="option-letter">${LETTERS[i] || i + 1}</span>
        <span class="option-text">${escapeHtml(opt)}</span>
        ${badgeHtml}
        <span class="option-icon">${iconChar}</span>
      </button>
    `;
  }).join('');

  // Visual Image
  let visualHtml = '';
  if (q.visual) {
    visualHtml = `
      <div class="visual-container">
        <img class="visual-img" src="${q.visual}" alt="Hình minh họa câu ${q.number}" onclick="openLightbox('${q.visual}')">
        <div class="visual-hint">🔍 Chạm vào ảnh để phóng to toàn màn hình</div>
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
    <!-- 1 thanh ngang duy nhất: [ ← ] [ Câu 1 / 35 (#523) ▾ ] [ → ] và [ Nộp bài thi ] -->
    <div class="exam-header-bar">
      <div class="exam-header-nav">
        <button class="btn btn-nav-icon" onclick="nextExamQuestion(-1)" ${S.examIdx === 0 ? 'disabled' : ''} aria-label="Câu trước" title="Câu trước">
          ←
        </button>
        <button class="exam-jump-trigger" onclick="toggleExamGridDrawer(true)" title="Nhấn để mở danh sách chọn câu hỏi" aria-label="Chọn câu hỏi trong đề">
          <span class="exam-jump-label">Câu ${S.examIdx + 1} / ${P.exam.questions.length}</span>
          <span class="exam-jump-sub">(#${q.number})</span>
          <span class="exam-jump-arrow">▾</span>
        </button>
        <button class="btn btn-nav-icon" onclick="nextExamQuestion(1)" ${S.examIdx === P.exam.questions.length - 1 ? 'disabled' : ''} aria-label="Câu tiếp" title="Câu tiếp">
          →
        </button>
      </div>

      <div class="exam-header-actions">
        ${P.exam.submitted ? `
          <button class="btn btn-ghost btn-sm exam-submit-btn" onclick="toggleExamReview(false)">← Điểm số</button>
        ` : `
          <button class="btn btn-danger btn-sm exam-submit-btn" onclick="submitExam()">Nộp bài thi</button>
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

      <div class="sticky-action-bar">
        <button class="btn btn-nav-prev" onclick="nextExamQuestion(-1)" ${S.examIdx === 0 ? 'disabled' : ''} aria-label="Câu trước">
          ← Trước
        </button>
        <button class="btn btn-nav-next" onclick="nextExamQuestion(1)" ${S.examIdx === P.exam.questions.length - 1 ? 'disabled' : ''} aria-label="Câu tiếp">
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
    title: 'Thông tin chế độ đề luyện 35 câu',
    message: 'Đề luyện 35 câu được tạo ngẫu nhiên từ toàn bộ bộ dữ liệu 600 câu hỏi chuẩn sát hạch GPLX B2. Toàn bộ câu hỏi, lựa chọn và kết quả được lưu tự động trên thiết bị của bạn.',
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
    let cls = 'qchip';
    if (ans) {
      cls += ans.correct ? ' done' : ' bad';
    }
    if (P.bookmarks.includes(id)) {
      cls += ' book';
    }
    return `
      <button class="${cls}" onclick="startPractice('all', ${id})" aria-label="Câu ${id}">
        ${id}
      </button>
    `;
  }).join('');

  return `
    <div class="card" style="margin-bottom: 16px;">
      <h2 style="margin: 0 0 10px; font-size: 20px;">Danh mục 600 câu hỏi</h2>
      <div class="filter-tabs">
        ${filterTabsHtml}
      </div>
      <input type="text" class="search-input" placeholder="Tìm theo số câu hoặc nội dung câu hỏi..." value="${escapeHtml(S.searchTerm)}" oninput="onSearchChange(this.value)">
    </div>

    <div class="chips-grid">
      ${chipsHtml || '<div class="card" style="grid-column: 1/-1; text-align: center;">Không có câu hỏi nào khớp với bộ lọc.</div>'}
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
window.openExamTab = openExamTab;
window.answerQuestion = answerQuestion;
window.nextQuestion = nextQuestion;
window.jumpToQuestion = jumpToQuestion;
window.toggleBookmark = toggleBookmark;
window.toggleSourceImage = toggleSourceImage;
window.answerExamQuestion = answerExamQuestion;
window.nextExamQuestion = nextExamQuestion;
window.submitExam = submitExam;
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
