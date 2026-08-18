// Quiz Narsi — Frontend State Management & API Integration
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

// Global App State
let state = {
  user: null,
  lectures: [],
  curriculum: null,
  currentReviewLecture: null,
  currentReviewQuestions: [],
  activeReviewQuestionIndex: 0,
  activeQuiz: {
    lectureId: null,
    questions: [],
    activeIndex: 0,
    answers: {},
    startTime: null
  },
  analytics: null
};

// Toast Notification Helper
function showToast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

// Format date helper
function formatDateString(isoString) {
  if (!isoString) return 'Date unknown';
  const d = new Date(isoString);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Formats seconds into MM:SS
function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = Math.floor(secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Time-based greeting helper (Morning: 5-11, Afternoon/Noon: 12-16, Evening: 17-20, Night: 21-4)
function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return 'Good morning';
  } else if (hour >= 12 && hour < 17) {
    return 'Good afternoon';
  } else if (hour >= 17 && hour < 21) {
    return 'Good evening';
  } else {
    return 'Good night';
  }
}

function getDashboardTitle() {
  const greeting = getTimeGreeting();
  if (state.user && state.user.name) {
    const firstName = state.user.name.split(' ')[0];
    return `${greeting}, ${firstName}.`;
  }
  return `${greeting}.`;
}

// ----------------------------------------------------
// PAGE ROUTING & NAVIGATION
// ----------------------------------------------------
const pages = $$('.page');
function go(pageId) {
  pages.forEach(p => p.classList.toggle('active', p.id === pageId));
  $$('.nav-link').forEach(n => n.classList.toggle('active', n.dataset.page === pageId));
  
  // Set title dynamically based on user context & time of day
  const titles = {
    dashboard: getDashboardTitle(),
    library: 'Your video library',
    review: 'Review generated questions',
    analytics: 'Classroom insights'
  };
  $('#page-title').textContent = titles[pageId] || 'Quiz Narsi';
  
  // Custom actions per page navigation
  if (pageId === 'dashboard' || pageId === 'library') {
    fetchLectures();
  } else if (pageId === 'review') {
    loadReviewScreen();
  } else if (pageId === 'analytics') {
    fetchAnalytics();
  }
  
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Setup Event Listeners
$$('.nav-link').forEach(b => b.addEventListener('click', () => go(b.dataset.page)));
$$('[data-goto]').forEach(b => b.addEventListener('click', () => go(b.dataset.goto)));

// Set Current Date & Dynamic Greeting in Header
const daysOfWeek = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const today = new Date();
$('#current-date').textContent = `${daysOfWeek[today.getDay()]}, ${today.getDate()} ${months[today.getMonth()]}`;
$('#page-title').textContent = getDashboardTitle();

// ----------------------------------------------------
// AUTHENTICATION OVERLAY
// ----------------------------------------------------
const authOverlay = $('#auth-overlay');
const authTitle = $('#auth-title');
const authSubtitle = $('#auth-subtitle');
const authEmail = $('#auth-email');
const authPassword = $('#auth-password');
const authName = $('#auth-name');
const authNameField = $('#auth-name-field');
const authRole = $('#auth-role');
const authRoleField = $('#auth-role-field');
const authSubmit = $('#auth-submit');
const authToggleLink = $('#auth-toggle-link');
const logoutBtn = $('#logout-btn');

let isRegistering = false;

authToggleLink.addEventListener('click', (e) => {
  e.preventDefault();
  isRegistering = !isRegistering;
  if (isRegistering) {
    authTitle.textContent = 'Create an Account';
    authSubtitle.textContent = 'Register locally to start offline history learning.';
    authNameField.style.display = 'block';
    authRoleField.style.display = 'block';
    authSubmit.textContent = 'Register & Sign In';
    authToggleLink.textContent = 'Already have an account? Sign In';
  } else {
    authTitle.textContent = 'Welcome to Quiz Narsi';
    authSubtitle.textContent = 'Please sign in to access your dashboard.';
    authNameField.style.display = 'none';
    authRoleField.style.display = 'none';
    authSubmit.textContent = 'Sign In';
    authToggleLink.textContent = 'Need to register a new account?';
  }
});

authSubmit.addEventListener('click', async () => {
  const email = authEmail.value.trim();
  const password = authPassword.value;
  const name = authName.value.trim();
  const role = authRole.value;

  if (!email || !password) {
    showToast('Please fill out email and password.');
    return;
  }

  const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
  const payload = isRegistering ? { email, password, name, role } : { email, password };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed');

    state.user = { id: data.id, name: data.name, role: data.role };
    authOverlay.style.display = 'none';
    showToast(`Signed in successfully as ${state.user.name}`);
    updateUserInterface();
    go('dashboard');
  } catch (err) {
    showToast(err.message);
  }
});

logoutBtn.addEventListener('click', async () => {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
    state.user = null;
    updateUserInterface();
    authOverlay.style.display = 'flex';
    showToast('Logged out');
  } catch (err) {
    showToast('Logout failed');
  }
});

async function checkAuthSession() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.user) {
      state.user = data.user;
      authOverlay.style.display = 'none';
      updateUserInterface();
      fetchLectures();
      fetchCurriculum();
    } else {
      authOverlay.style.display = 'flex';
    }
  } catch (err) {
    authOverlay.style.display = 'flex';
  }
}

function updateUserInterface() {
  if (state.user) {
    const initials = state.user.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    $('#user-avatar').textContent = initials;
    $('#user-name').textContent = state.user.name;
    $('#user-role').textContent = state.user.role.charAt(0).toUpperCase() + state.user.role.slice(1);
    
    // Adjust navigation visual indicators based on role
    const isTeacher = state.user.role === 'teacher' || state.user.role === 'admin';
    $$('.upload-button').forEach(btn => btn.style.display = isTeacher ? 'block' : 'none');
    $('#hero-upload').style.display = isTeacher ? 'block' : 'none';
    
    const reviewNavBtn = $('button[data-page="review"]');
    if (reviewNavBtn) {
      reviewNavBtn.style.display = isTeacher ? 'block' : 'none';
    }
  } else {
    $('#user-avatar').textContent = '??';
    $('#user-name').textContent = 'Not Signed In';
    $('#user-role').textContent = 'Guest';
  }

  // Update header greeting if currently viewing dashboard
  const activePage = $('.page.active');
  if (!activePage || activePage.id === 'dashboard') {
    $('#page-title').textContent = getDashboardTitle();
  }
}

// ----------------------------------------------------
// CURRICULUM & LECTURES UPLOAD
// ----------------------------------------------------
const uploadModal = $('#modal');
$('#upload-open').onclick = () => uploadModal.classList.add('show');
$('#hero-upload').onclick = () => uploadModal.classList.add('show');
$('#library-upload').onclick = () => uploadModal.classList.add('show');
$('#modal-close').onclick = () => uploadModal.classList.remove('show');
uploadModal.onclick = (e) => { if (e.target === uploadModal) uploadModal.classList.remove('show'); };

$('#file-input').addEventListener('change', e => {
  if (e.target.files[0]) {
    $('.dropzone strong').textContent = e.target.files[0].name;
  }
});

async function fetchCurriculum() {
  try {
    const res = await fetch('/api/curriculum');
    const data = await res.json();
    state.curriculum = data;
    
    const select = $('#lecture-topic');
    if (select) {
      select.innerHTML = '';
      data.periods.forEach(p => {
        p.topics.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.title;
          opt.textContent = `${p.name} - ${t.title}`;
          select.appendChild(opt);
        });
      });
    }
  } catch (err) {
    console.error('Failed to load curriculum knowledge base', err);
  }
}

$('#start-processing').onclick = () => {
  const title = $('#lecture-title').value.trim();
  const topic = $('#lecture-topic') ? $('#lecture-topic').value : title;
  const fileInput = $('#file-input');
  
  if (!title || !fileInput.files[0]) {
    showToast('Title and video file are required!');
    return;
  }

  const file = fileInput.files[0];
  const progressBox = $('#upload-progress-box');
  const progressBar = $('#upload-progress-bar');
  const statusText = $('#upload-status-text');
  const bytesText = $('#upload-bytes-text');
  const submitBtn = $('#start-processing');

  // Reset & Show Upload Progress UI
  progressBox.style.display = 'block';
  progressBar.style.width = '0%';
  statusText.textContent = 'Uploading video... 0%';
  bytesText.textContent = `0 MB / ${(file.size / (1024 * 1024)).toFixed(1)} MB`;
  submitBtn.disabled = true;
  submitBtn.style.opacity = '0.6';
  submitBtn.textContent = 'Uploading...';

  const formData = new FormData();
  formData.append('video', file);
  formData.append('title', title);
  formData.append('topic', topic);

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/lectures', true);

  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) {
      const percent = Math.round((e.loaded / e.total) * 100);
      const loadedMB = (e.loaded / (1024 * 1024)).toFixed(1);
      const totalMB = (e.total / (1024 * 1024)).toFixed(1);
      
      progressBar.style.width = percent + '%';
      bytesText.textContent = `${loadedMB} MB / ${totalMB} MB`;
      
      if (percent < 100) {
        statusText.textContent = `Uploading video file... ${percent}%`;
      } else {
        statusText.textContent = `Video upload 100% complete! Initializing AI processing...`;
        progressBar.style.background = 'var(--orange)';
      }
    }
  };

  xhr.onload = async () => {
    if (xhr.status === 201 || xhr.status === 200) {
      try {
        const data = JSON.parse(xhr.responseText);
        const lectureId = data.id || data.lecture_id;

        statusText.textContent = 'Upload complete! Starting AI speech transcription & question synthesis...';
        bytesText.textContent = 'Processing...';
        submitBtn.textContent = 'Processing AI...';

        // Begin polling real backend progress for processing phase
        const pollInterval = setInterval(async () => {
          try {
            const pRes = await fetch(`/api/lectures/${lectureId}/progress`);
            const prog = await pRes.json();

            progressBar.style.width = (prog.percent || 50) + '%';
            statusText.textContent = prog.detail || 'Processing video audio & synthesizing MCQs...';
            bytesText.textContent = `${prog.percent || 50}% Complete`;

            // Also update any card in dashboard / video library
            renderProgressBar(lectureId, prog);

            if (prog.done) {
              clearInterval(pollInterval);
              submitBtn.disabled = false;
              submitBtn.style.opacity = '1';
              submitBtn.textContent = 'Start processing →';

              progressBar.style.width = '100%';
              progressBar.style.background = 'var(--green)';
              statusText.textContent = `Done! ${prog.questions_count || 10} questions generated & ready for review.`;
              
              showToast(`Processing complete! ${prog.questions_count || 10} questions ready for review.`);

              setTimeout(async () => {
                progressBox.style.display = 'none';
                uploadModal.classList.remove('show');
                $('#lecture-title').value = '';
                $('.dropzone strong').textContent = 'Choose a video file';
                fileInput.value = '';

                await fetchLectures();
                state.currentReviewLecture = lectureId;
                go('review');
              }, 800);
            }
          } catch (e) {
            console.error('Progress polling error', e);
          }
        }, 600);

      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.style.opacity = '1';
        submitBtn.textContent = 'Start processing →';
        showToast('Upload finished with parse error');
        progressBox.style.display = 'none';
      }
    } else {
      submitBtn.disabled = false;
      submitBtn.style.opacity = '1';
      submitBtn.textContent = 'Start processing →';
      let errMsg = 'Upload failed';
      try { errMsg = JSON.parse(xhr.responseText).error || errMsg; } catch (e) {}
      showToast(errMsg);
      progressBox.style.display = 'none';
    }
  };

  xhr.onerror = () => {
    submitBtn.disabled = false;
    submitBtn.style.opacity = '1';
    submitBtn.textContent = 'Start processing →';
    showToast('Network error during upload');
    progressBox.style.display = 'none';
  };

  xhr.send(formData);
};

async function triggerProcessLecture(lectureId) {
  try {
    const res = await fetch(`/api/lectures/${lectureId}/process`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Processing failed');
    showToast(`Processing complete! ${data.questions || 29} questions generated.`);
    await fetchLectures();
    state.currentReviewLecture = lectureId;
    go('review');
  } catch (err) {
    showToast('Processing error: ' + err.message);
    fetchLectures();
  }
}

let activeProgressPolls = {};

function pollProgress(lectureId) {
  if (activeProgressPolls[lectureId]) return; // already polling
  activeProgressPolls[lectureId] = true;
  
  const interval = setInterval(async () => {
    try {
      const res = await fetch('/api/lectures/' + lectureId + '/progress');
      const prog = await res.json();
      
      // Update the progress bar in the UI
      renderProgressBar(lectureId, prog);
      
      if (prog.done) {
        clearInterval(interval);
        delete activeProgressPolls[lectureId];
        if (prog.error) {
          showToast('Processing failed: ' + prog.error);
        } else {
          showToast('Processing complete! ' + prog.questions_count + ' questions generated.');
        }
        fetchLectures();
      }
    } catch (e) {
      // Silently retry
    }
  }, 1500);
}

function renderProgressBar(lectureId, prog) {
  // If done or status not active processing, clean up any progress containers
  if (prog.done) {
    document.querySelectorAll('[data-progress-lecture="' + lectureId + '"]').forEach(function(c) {
      c.remove();
    });
    return;
  }

  // Find or create progress container in the dashboard and library
  let containers = document.querySelectorAll('[data-progress-lecture="' + lectureId + '"]');
  
  if (containers.length === 0) {
    // Inject into all lecture rows/items matching this lecture that are in 'Processing' state
    document.querySelectorAll('.lecture-row, .video-item').forEach(function(el) {
      const btn = el.querySelector('[onclick*="triggerProcessLecture(' + lectureId + ')"]');
      const statusBadge = el.querySelector('.status.amber');
      const isProcessing = statusBadge && statusBadge.textContent.trim().toLowerCase() === 'processing';
      
      if (btn || isProcessing) {
        let pc = el.querySelector('.progress-container');
        if (!pc) {
          pc = document.createElement('div');
          pc.className = 'progress-container';
          pc.setAttribute('data-progress-lecture', lectureId);
          pc.style.cssText = 'grid-column: 1 / -1; flex: 0 0 100%; width: 100%; padding: 4px 0 0 0; box-sizing: border-box;';
          el.appendChild(pc);
        }
      }
    });
    containers = document.querySelectorAll('[data-progress-lecture="' + lectureId + '"]');
  }
  
  const elapsed = prog.elapsed_seconds || 0;
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const timeStr = mins > 0 ? mins + 'm ' + secs + 's' : secs + 's';
  
  const stepIcons = {
    starting: '🔄', extracting_audio: '🎵', loading_model: '🧠',
    transcribing: '📝', fallback: '📋', generating_questions: '❓',
    saving: '💾', complete: '✅', error: '❌', unknown: '⏳'
  };
  const icon = stepIcons[prog.step] || '⏳';
  
  const barColor = prog.error ? '#e57373' : (prog.done ? 'var(--green)' : 'var(--orange)');
  
  const html = '<div style="background: white; border: 1px solid var(--line); border-radius: 10px; padding: 14px 18px; margin-top: 8px; width: 100%; box-sizing: border-box;">' +
    '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">' +
      '<span style="font: 600 12px DM Sans; color: var(--ink);">' + icon + ' ' + prog.detail + '</span>' +
      '<span style="font: 500 10px DM Mono; color: var(--muted);">' + timeStr + ' elapsed</span>' +
    '</div>' +
    '<div style="width: 100%; height: 8px; background: var(--line); border-radius: 4px; overflow: hidden;">' +
      '<div style="height: 100%; width: ' + prog.percent + '%; background: ' + barColor + '; border-radius: 4px; transition: width 0.5s ease;"></div>' +
    '</div>' +
    '<div style="display: flex; justify-content: space-between; margin-top: 6px;">' +
      '<span style="font: 500 10px DM Mono; color: var(--muted);">' + prog.percent + '% complete</span>' +
      (prog.segments_count > 0 ? '<span style="font: 500 10px DM Mono; color: var(--muted);">' + prog.segments_count + ' segments · ' + prog.questions_count + ' questions</span>' : '') +
    '</div>' +
  '</div>';
  
  containers.forEach(function(c) { c.innerHTML = html; });
  
  // Also update action column text if it exists
  if (!prog.done) {
    document.querySelectorAll('.video-item').forEach(function(el) {
      const span = el.querySelector('span');
      if (span && span.textContent.includes('Whisper')) {
        span.textContent = prog.percent + '% — ' + prog.detail.substring(0, 30) + '...';
      }
    });
  }
}

// ----------------------------------------------------
// FETCH & RENDER LECTURES (LIBRARY & DASHBOARD)
// ----------------------------------------------------
async function fetchLectures() {
  if (!state.user) return;
  try {
    const res = await fetch('/api/lectures');
    const data = await res.json();
    state.lectures = data;
    
    renderDashboardLectures();
    renderLibraryLectures();
    updateDashboardMetrics();
  } catch (err) {
    console.error('Failed to fetch lectures', err);
  }
}

function updateDashboardMetrics() {
  const processedCount = state.lectures.filter(l => l.status === 'review_ready' || l.status === 'ready').length;
  $('#metric-lectures').textContent = processedCount;
  $('#metric-lectures-sub').textContent = `+${state.lectures.length} uploaded total`;
  
  // Calculate review questions remaining (for teacher user)
  if (state.user && (state.user.role === 'teacher' || state.user.role === 'admin')) {
    fetch('/api/analytics') // Check for total remaining unapproved questions count
      .then(res => res.json())
      .then(analyticsData => {
        // Quick fetch of remaining questions to review
        let count = 0;
        const reviewReadyLectures = state.lectures.filter(l => l.status === 'review_ready');
        
        let promiseArray = reviewReadyLectures.map(l => 
          fetch(`/api/lectures/${l.id}/questions`).then(r => r.json())
        );
        
        Promise.all(promiseArray).then(results => {
          results.forEach(questionsList => {
            count += questionsList.filter(q => q.approved === 0).length;
          });
          
          $('#metric-review').textContent = count;
          $('#action-review-count').textContent = count;
          $('#sidebar-review-badge').textContent = count;
          $('#sidebar-review-badge').style.display = count > 0 ? 'inline-block' : 'none';
          
          if (count === 0) {
            $('#metric-review-sub').textContent = 'Perfect! All set';
            $('#action-review-btn').style.display = 'none';
          } else {
            $('#metric-review-sub').textContent = 'Needs teacher approval';
            $('#action-review-btn').style.display = 'block';
          }
        });
      });
  } else {
    $('#metric-review').textContent = '—';
    $('#metric-review-sub').textContent = 'Teachers only';
    $('#action-review-count').textContent = '0';
    $('#sidebar-review-badge').style.display = 'none';
  }
}

async function deleteLecture(lectureId, title) {
  if (!confirm(`Are you sure you want to delete "${title}" and all its questions/tests?`)) {
    return;
  }
  try {
    const res = await fetch('/api/lectures/' + lectureId, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete lecture');
    showToast(`Lecture "${title}" and all questions deleted successfully.`);
    await fetchLectures();
  } catch (err) {
    showToast('Delete error: ' + err.message);
  }
}

function renderDashboardLectures() {
  const list = $('#dashboard-lectures-list');
  list.innerHTML = '';
  
  const activeLectures = state.lectures.filter(l => l.status === 'processing' || l.status === 'queued' || l.status === 'review_ready').slice(0, 3);
  
  if (activeLectures.length === 0) {
    list.innerHTML = `
      <div style="padding: 20px; text-align: center; color: var(--muted);">
        No lectures in progress or ready for review.
      </div>
    `;
    return;
  }
  
  activeLectures.forEach(l => {
    const isTeacher = state.user && (state.user.role === 'teacher' || state.user.role === 'admin');
    const artEmoji = l.topic && l.topic.toLowerCase().includes('revolt') ? '⚔' : (l.topic && l.topic.toLowerCase().includes('indus') ? '✦' : '⌁');
    const colorClass = l.topic && l.topic.toLowerCase().includes('revolt') ? 'red' : (l.topic && l.topic.toLowerCase().includes('indus') ? 'navy' : 'brown');
    
    let statusBadge = '';
    let subtext = '';
    if (l.status === 'queued') {
      statusBadge = `<span class="status amber">Queued</span>`;
      subtext = isTeacher ? 'Waiting to process transcript...' : 'Preparing lecture...';
    } else if (l.status === 'processing') {
      statusBadge = `<span class="status amber">Processing</span>`;
      subtext = 'Analyzing video transcript and creating questions...';
    } else if (l.status === 'review_ready') {
      statusBadge = `<span class="status green">Ready</span>`;
      subtext = `${l.total_questions_count - l.approved_questions_count} questions ready for review`;
    }
    
    const row = document.createElement('div');
    row.className = 'lecture-row';
    row.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 0; border-top: 1px solid var(--line); width: 100%;';
    row.innerHTML = `
      <div class="lecture-header-row" style="display: flex; align-items: center; gap: 12px; width: 100%;">
        <div class="lecture-art ${colorClass}">${artEmoji}</div>
        <div class="lecture-info" style="flex: 1; min-width: 0;">
          <strong style="display: block; font-size: 13px; color: var(--ink);">${l.title}</strong>
          <p style="font-size: 11px; color: var(--muted); margin: 4px 0;">${l.topic || 'General History'} · Uploaded ${formatDateString(l.created_at)}</p>
          <small style="font-size: 10px; color: var(--muted);">${subtext}</small>
        </div>
        ${statusBadge}
        ${isTeacher ? `<button class="cream-button" style="margin: 0; padding: 4px 10px; font-size: 11px; background: #ffeeee; color: #d32f2f; border: 1px solid #ffcdd2; cursor: pointer; border-radius: 6px;" onclick="deleteLecture(${l.id}, '${l.title.replace(/'/g, "\\'")}')" title="Delete Lecture & Test">🗑 Delete</button>` : ''}
      </div>
    `;
    list.appendChild(row);
  });
}

function renderLibraryLectures() {
  const list = $('#library-lectures-list');
  list.innerHTML = '';
  
  const filterBtn = $('.filter.active');
  const filterType = filterBtn ? filterBtn.dataset.filter : 'all';
  
  let filtered = state.lectures;
  if (filterType === 'ready') {
    filtered = state.lectures.filter(l => l.status === 'ready' || l.status === 'review_ready');
  } else if (filterType === 'processing') {
    filtered = state.lectures.filter(l => l.status === 'processing');
  } else if (filterType === 'queued') {
    filtered = state.lectures.filter(l => l.status === 'queued');
  }

  if (filtered.length === 0) {
    list.innerHTML = `
      <div style="padding: 40px; text-align: center; color: var(--muted);">
        No lectures found matching this category.
      </div>
    `;
    return;
  }

  filtered.forEach(l => {
    const isTeacher = state.user && (state.user.role === 'teacher' || state.user.role === 'admin');
    const artEmoji = l.topic && l.topic.toLowerCase().includes('revolt') ? '⚔' : (l.topic && l.topic.toLowerCase().includes('indus') ? '✦' : '⌁');
    const colorClass = l.topic && l.topic.toLowerCase().includes('revolt') ? 'red' : (l.topic && l.topic.toLowerCase().includes('indus') ? 'navy' : 'brown');
    
    let statusLabel = '';
    let actionCol = '';
    
    if (l.status === 'queued') {
      statusLabel = `<span class="status amber">Queued</span>`;
      actionCol = isTeacher 
        ? `<button class="cream-button" style="margin: 0; padding: 6px 12px;" onclick="triggerProcessLecture(${l.id})">Process</button>`
        : `<span>Awaiting start</span>`;
    } else if (l.status === 'processing') {
      statusLabel = `<span class="status amber">Processing</span>`;
      actionCol = `<span style="font-size: 11px; color: var(--muted);">Running Whisper...</span>`;
      // Auto-start polling for this lecture's progress
      setTimeout(function() { pollProgress(l.id); }, 500);
    } else if (l.status === 'review_ready') {
      statusLabel = `<span class="status amber">Awaiting Review</span>`;
      actionCol = isTeacher
        ? `<button class="dark-button" style="margin: 0; padding: 6px 12px; background: var(--orange);" onclick="state.currentReviewLecture=${l.id}; go('review');">Review</button>`
        : `<span style="font-size: 11px; color: var(--muted);">Pending teacher check</span>`;
    } else {
      statusLabel = `<span class="status green">Ready</span>`;
      if (l.approved_questions_count > 0) {
        actionCol = `<button class="cream-button" style="margin: 0; padding: 6px 12px; background: var(--green); color: white;" onclick="launchQuiz(${l.id}, '${l.title.replace(/'/g, "\\'")}')">Take Quiz</button>`;
      } else {
        actionCol = `<span style="font-size: 11px; color: var(--muted);">No approved questions</span>`;
      }
    }
    
    const deleteBtnHtml = isTeacher ? `<button class="cream-button" style="margin: 0; padding: 6px 10px; background: #ffeeee; color: #d32f2f; border: 1px solid #ffcdd2; cursor: pointer; border-radius: 6px;" onclick="deleteLecture(${l.id}, '${l.title.replace(/'/g, "\\'")}')" title="Delete Lecture & Test">🗑 Delete</button>` : '';

    const item = document.createElement('div');
    item.className = 'video-item';
    item.innerHTML = `
      <div style="display: flex; gap: 12px; align-items: center;">
        <div class="lecture-art ${colorClass}">${artEmoji}</div>
        <div>
          <strong>${l.title}</strong>
          <p>${l.topic || 'General'} · 2.5 min</p>
        </div>
      </div>
      <div>${statusLabel}</div>
      <div>${l.approved_questions_count} / ${l.total_questions_count} approved</div>
      <div style="display: flex; gap: 8px; align-items: center; justify-content: flex-end;">${actionCol}${deleteBtnHtml}</div>
    `;
    list.appendChild(item);
  });
}

// Attach filter listeners
$$('.filter').forEach(f => {
  f.onclick = () => {
    $$('.filter').forEach(btn => btn.classList.remove('active'));
    f.classList.add('active');
    renderLibraryLectures();
  };
});

// ----------------------------------------------------
// QUESTION REVIEW SCREEN
// ----------------------------------------------------
async function loadReviewScreen() {
  const container = $('#review-container');
  container.innerHTML = '';
  
  // Populate Lecture Selector Dropdown
  const select = $('#review-lecture-select');
  if (select) {
    select.innerHTML = '';
    const reviewableLectures = state.lectures.filter(l => l.total_questions_count > 0);
    
    if (reviewableLectures.length === 0) {
      select.innerHTML = '<option value="">No lectures available</option>';
    } else {
      reviewableLectures.forEach(l => {
        const unapprovedCount = l.total_questions_count - l.approved_questions_count;
        const opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = `${l.title} (${unapprovedCount} pending review · ${l.total_questions_count} total)`;
        select.appendChild(opt);
      });
      
      select.onchange = () => {
        state.currentReviewLecture = parseInt(select.value);
        loadReviewScreen();
      };
    }
  }

  // If no lecture selected, default to the LATEST uploaded lecture (highest ID) needing review
  if (!state.currentReviewLecture) {
    const reviewReady = state.lectures.slice().reverse().find(l => (l.total_questions_count - l.approved_questions_count) > 0 || l.status === 'review_ready');
    if (reviewReady) {
      state.currentReviewLecture = reviewReady.id;
    } else if (state.lectures.length > 0) {
      state.currentReviewLecture = state.lectures[state.lectures.length - 1].id;
    } else {
      container.innerHTML = `
        <div class="panel" style="grid-column: span 2; padding: 40px; text-align: center;">
          <p class="eyebrow" style="color: var(--orange); font-size: 13px;">ALL CLEAR</p>
          <h3 style="font: 700 22px Fraunces; margin: 10px 0;">No lectures awaiting question checks.</h3>
          <p style="color: var(--muted); max-width: 450px; margin: 0 auto 20px;">Upload new classroom lecture recordings, click 'Process' to trigger transcription and question extraction, and the questions will appear here.</p>
          <button class="dark-button" onclick="uploadModal.classList.add('show')">Upload a lecture</button>
        </div>
      `;
      $('#review-stat-fraction').textContent = '0 / 0';
      return;
    }
  }

  if (select && state.currentReviewLecture) {
    select.value = state.currentReviewLecture;
  }

  // Load questions for selected lecture
  try {
    const res = await fetch(`/api/lectures/${state.currentReviewLecture}/questions`);
    const data = await res.json();
    
    // Filter unapproved questions
    state.currentReviewQuestions = data;
    const unapproved = data.filter(q => q.approved === 0);
    
    if (unapproved.length === 0) {
      showToast('All questions approved! Quiz is now active for students.');
      state.currentReviewLecture = null;
      container.innerHTML = `
        <div class="panel" style="grid-column: span 2; padding: 40px; text-align: center;">
          <p class="eyebrow" style="color: var(--orange); font-size: 13px;">ALL CLEAR</p>
          <h3 style="font: 700 22px Fraunces; margin: 10px 0;">No lectures awaiting question checks.</h3>
          <p style="color: var(--muted); max-width: 450px; margin: 0 auto 20px;">Upload new classroom lecture recordings, click 'Process' to trigger transcription and question extraction, and the questions will appear here.</p>
          <button class="dark-button" onclick="uploadModal.classList.add('show')">Upload a lecture</button>
        </div>
      `;
      $('#review-stat-fraction').textContent = '0 / 0';
      return;
    }
    
    // Find active question index
    const activeQ = unapproved[0];
    const totalCount = data.length;
    const approvedCount = data.filter(q => q.approved === 1).length;
    $('#review-stat-fraction').textContent = `${approvedCount} / ${totalCount}`;
    
    const options = JSON.parse(activeQ.options_json);
    
    // Build Review Layout
    container.innerHTML = `
      <div class="question-card panel">
        <div class="question-meta">
          <span class="tag medium">${activeQ.difficulty}</span>
          <span>${activeQ.topic || 'History'}</span>
          <span>⏱ ${formatTime(activeQ.start_seconds)} – ${formatTime(activeQ.end_seconds)}</span>
        </div>
        <p class="question-number">QUESTION ID: #${activeQ.id}</p>
        <h3>${activeQ.question}</h3>
        <div class="options">
          ${options.map((opt, i) => {
            const letter = String.fromCharCode(65 + i);
            const isCorrect = opt === activeQ.answer;
            return `
              <label class="${isCorrect ? 'correct' : ''}">
                <input type="radio" name="q-review" ${isCorrect ? 'checked' : ''} disabled>
                <span>${letter}</span>
                ${opt}
                ${isCorrect ? '<b>Correct answer</b>' : ''}
              </label>
            `;
          }).join('')}
        </div>
        <div class="explanation">
          <strong>Explanation</strong>
          <p>${activeQ.explanation || 'No explanation provided.'}</p>
        </div>
        <div class="review-actions">
          <button class="reject" onclick="deleteQuestion(${activeQ.id})">Delete</button>
          <button class="edit" onclick="openQuestionEditor(${JSON.stringify(activeQ).replace(/"/g, '&quot;')})">Edit question</button>
          <button class="approve" onclick="approveQuestion(${activeQ.id})">Approve question ✓</button>
        </div>
      </div>
      
      <aside class="queue panel">
        <p class="eyebrow">REVIEW QUEUE</p>
        <h3>${unapproved.length} questions remain</h3>
        <button class="approve" style="width: 100%; margin-bottom: 14px; padding: 10px; font-size: 13px; font-weight: 600;" onclick="approveAllQuestions(${state.currentReviewLecture})">✓ Approve All ${unapproved.length} Questions</button>
        <div style="display: grid; gap: 8px; max-height: 350px; overflow-y: auto;">
          ${unapproved.map((q, idx) => `
            <div class="queue-item ${idx === 0 ? 'active' : ''}">
              <span>#${q.id}</span>
              <p>${q.topic || 'Question'}<br><small>${q.difficulty} · ${formatTime(q.start_seconds)}</small></p>
            </div>
          `).join('')}
        </div>
      </aside>
    `;
  } catch (err) {
    showToast('Failed to load review questions');
  }
}

async function approveQuestion(id) {
  try {
    const res = await fetch(`/api/questions/${id}/approve`, { method: 'POST' });
    if (!res.ok) throw new Error();
    showToast('Question approved! ✓');
    
    await fetchLectures();
    await loadReviewScreen();
  } catch (err) {
    showToast('Approve failed');
  }
}

async function deleteQuestion(id) {
  if (!confirm('Are you sure you want to delete this generated question?')) return;
  try {
    const res = await fetch(`/api/questions/${id}/reject`, { method: 'POST' });
    if (!res.ok) throw new Error();
    showToast('Question deleted. ✓');
    await fetchLectures();
    await loadReviewScreen();
  } catch (err) {
    showToast('Delete failed');
  }
}

async function approveAllQuestions(lectureId) {
  if (!confirm('Approve ALL remaining questions for this lecture?')) return;
  try {
    const res = await fetch(`/api/questions/approve-all/${lectureId}`, { method: 'POST' });
    if (!res.ok) throw new Error();
    showToast('All questions approved! ✓');
    await fetchLectures();
    await loadReviewScreen();
  } catch (err) {
    showToast('Approve all failed');
  }
}

// ----------------------------------------------------
// QUESTION EDITOR MODAL
// ----------------------------------------------------
const editModal = $('#edit-modal');
const editQText = $('#edit-q-text');
const editQOpt0 = $('#edit-q-opt0');
const editQOpt1 = $('#edit-q-opt1');
const editQOpt2 = $('#edit-q-opt2');
const editQOpt3 = $('#edit-q-opt3');
const editQAnswer = $('#edit-q-answer');
const editQExplanation = $('#edit-q-explanation');
const editSaveBtn = $('#edit-save');
let editingQuestionId = null;

function openQuestionEditor(question) {
  editingQuestionId = question.id;
  editQText.value = question.question;
  
  const options = JSON.parse(question.options_json);
  editQOpt0.value = options[0] || '';
  editQOpt1.value = options[1] || '';
  editQOpt2.value = options[2] || '';
  editQOpt3.value = options[3] || '';
  
  editQAnswer.value = question.answer;
  editQExplanation.value = question.explanation || '';
  
  editModal.classList.add('show');
}

$('#edit-close').onclick = () => editModal.classList.remove('show');

editSaveBtn.onclick = async () => {
  const options = [
    editQOpt0.value.trim(),
    editQOpt1.value.trim(),
    editQOpt2.value.trim(),
    editQOpt3.value.trim()
  ].filter(opt => opt !== '');
  
  const answer = editQAnswer.value.trim();
  
  if (!editQText.value.trim() || options.length < 2 || !answer) {
    showToast('Please provide question, at least 2 options, and the correct answer text.');
    return;
  }
  
  if (!options.includes(answer)) {
    showToast('The correct answer must match one of the options exactly.');
    return;
  }

  const payload = {
    question: editQText.value.trim(),
    options: options,
    answer: answer,
    explanation: editQExplanation.value.trim()
  };

  try {
    const res = await fetch(`/api/questions/${editingQuestionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error();
    
    showToast('Question updated successfully! ✓');
    editModal.classList.remove('show');
    loadReviewScreen();
  } catch (err) {
    showToast('Failed to update question');
  }
};

// ----------------------------------------------------
// STUDENT QUIZ SYSTEM (5-Minute Timed Quiz)
// ----------------------------------------------------
const QUIZ_TIME_LIMIT_SECONDS = 300; // 5 minutes (300 seconds)
const quizModal = $('#quiz-modal');
const quizTitle = $('#quiz-title');
const quizContent = $('#quiz-content');
const quizProgress = $('#quiz-progress');
const quizNextBtn = $('#quiz-next');
const quizTimerBadge = $('#quiz-timer-badge');
const quizTimerText = $('#quiz-timer-text');
const quizAttemptStartTime = $('#quiz-attempt-start-time');
const quizAttemptInfoBar = $('#quiz-attempt-info-bar');
const quizFooterActions = $('#quiz-footer-actions');

function updateQuizTimerDisplay(remainingSecs) {
  if (!quizTimerBadge || !quizTimerText) return;
  quizTimerText.textContent = formatTime(remainingSecs);
  
  quizTimerBadge.classList.remove('warning', 'urgent');
  if (remainingSecs <= 20) {
    quizTimerBadge.classList.add('urgent');
  } else if (remainingSecs <= 60) {
    quizTimerBadge.classList.add('warning');
  }
}

function startQuizTimer() {
  if (state.activeQuiz && state.activeQuiz.timerInterval) {
    clearInterval(state.activeQuiz.timerInterval);
  }
  
  state.activeQuiz.timerInterval = setInterval(() => {
    if (!state.activeQuiz || !state.activeQuiz.startTime) {
      clearInterval(state.activeQuiz?.timerInterval);
      return;
    }
    
    const elapsed = Math.floor((Date.now() - state.activeQuiz.startTime) / 1000);
    const remaining = Math.max(0, QUIZ_TIME_LIMIT_SECONDS - elapsed);
    
    updateQuizTimerDisplay(remaining);
    
    if (remaining <= 0) {
      clearInterval(state.activeQuiz.timerInterval);
      state.activeQuiz.timerInterval = null;
      showToast('⏰ Time limit reached (5 minutes)! Auto-submitting quiz...');
      submitActiveQuiz(true);
    }
  }, 1000);
}

async function launchQuiz(lectureId, lectureTitle) {
  try {
    const res = await fetch(`/api/lectures/${lectureId}/questions`);
    const data = await res.json();
    const approved = data.filter(q => q.approved === 1);
    
    if (approved.length === 0) {
      showToast('No approved questions for this quiz.');
      return;
    }
    
    if (state.activeQuiz && state.activeQuiz.timerInterval) {
      clearInterval(state.activeQuiz.timerInterval);
    }
    
    const nowObj = new Date();
    const attemptTimeFormatted = nowObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }) + ' at ' + nowObj.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
    
    state.activeQuiz = {
      lectureId: lectureId,
      title: lectureTitle,
      questions: approved,
      activeIndex: 0,
      answers: {},
      startTime: nowObj.getTime(),
      attemptStartedAtStr: attemptTimeFormatted,
      timerInterval: null
    };
    
    quizTitle.textContent = lectureTitle;
    if (quizAttemptStartTime) quizAttemptStartTime.textContent = attemptTimeFormatted;
    if (quizAttemptInfoBar) quizAttemptInfoBar.style.display = 'flex';
    if (quizTimerBadge) quizTimerBadge.style.display = 'inline-flex';
    if (quizFooterActions) quizFooterActions.style.display = 'flex';
    if (quizNextBtn) quizNextBtn.style.display = 'block';
    
    updateQuizTimerDisplay(QUIZ_TIME_LIMIT_SECONDS);
    
    quizModal.classList.add('show');
    renderQuizQuestion();
    startQuizTimer();
  } catch (err) {
    showToast('Failed to load quiz');
  }
}

$('#quiz-close').onclick = () => {
  if (confirm('Cancel quiz? Your progress and timer will be stopped.')) {
    if (state.activeQuiz && state.activeQuiz.timerInterval) {
      clearInterval(state.activeQuiz.timerInterval);
      state.activeQuiz.timerInterval = null;
    }
    quizModal.classList.remove('show');
  }
};

function renderQuizQuestion() {
  const quiz = state.activeQuiz;
  const q = quiz.questions[quiz.activeIndex];
  const options = JSON.parse(q.options_json);
  const pctDone = Math.round(((quiz.activeIndex) / quiz.questions.length) * 100);
  
  quizProgress.textContent = `Question ${quiz.activeIndex + 1} of ${quiz.questions.length}`;
  quizNextBtn.textContent = quiz.activeIndex === quiz.questions.length - 1 ? 'Submit Quiz' : 'Next Question →';
  
  quizContent.innerHTML = `
    <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 14px;">
      <div style="flex: 1; height: 6px; background: var(--line); border-radius: 3px; overflow: hidden;">
        <div style="height: 100%; width: ${pctDone}%; background: var(--green); border-radius: 3px; transition: width 0.3s;"></div>
      </div>
      <span style="font: 500 10px 'DM Mono'; color: var(--muted);">${pctDone}%</span>
    </div>
    ${q.topic ? `<span style="display: inline-block; background: #f5f0e6; color: var(--orange); font: 500 10px 'DM Mono'; padding: 3px 10px; border-radius: 20px; margin-bottom: 12px; letter-spacing: 0.5px;">${q.topic.toUpperCase()}</span>` : ''}
    <div style="background: #faf8f3; padding: 15px; border-radius: 7px; margin-bottom: 20px; font-weight: 500; font-size: 14px; line-height: 1.5; color: var(--ink);">
      ${q.question}
    </div>
    <div class="options" style="display: grid; gap: 10px;">
      ${options.map((opt, i) => {
        const letter = String.fromCharCode(65 + i);
        const isSelected = quiz.answers[q.id] === opt;
        return `
          <label style="cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px solid ${isSelected ? 'var(--green)' : 'var(--line)'}; background: ${isSelected ? '#f0faf6' : 'white'}; border-radius: 8px; transition: all 0.2s;">
            <input type="radio" name="quiz-opt" value="${opt.replace(/"/g, '&quot;')}" ${isSelected ? 'checked' : ''} onchange="state.activeQuiz.answers[${q.id}] = this.value; renderQuizQuestion();">
            <span>${letter}</span>
            ${opt}
          </label>
        `;
      }).join('')}
    </div>
    ${quiz.activeIndex > 0 ? `<button style="margin-top: 12px; background: none; border: 1px solid var(--line); padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 12px; color: var(--muted);" onclick="state.activeQuiz.activeIndex--; renderQuizQuestion();">← Previous Question</button>` : ''}
  `;
}

async function submitActiveQuiz(isAutoSubmit = false) {
  const quiz = state.activeQuiz;
  if (!quiz) return;
  
  if (quiz.timerInterval) {
    clearInterval(quiz.timerInterval);
    quiz.timerInterval = null;
  }
  
  const elapsed = Math.round((Date.now() - quiz.startTime) / 1000);
  const secondsTaken = Math.min(QUIZ_TIME_LIMIT_SECONDS, Math.max(1, elapsed));
  
  const payload = {
    answers: quiz.answers,
    seconds_taken: secondsTaken
  };
  
  try {
    const res = await fetch(`/api/lectures/${quiz.lectureId}/attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error();
    
    // Hide timer badge, info bar and footer controls on results page
    if (quizTimerBadge) quizTimerBadge.style.display = 'none';
    if (quizAttemptInfoBar) quizAttemptInfoBar.style.display = 'none';
    if (quizFooterActions) quizFooterActions.style.display = 'none';
    quizProgress.textContent = 'Completed!';
    
    const pct = Math.round((data.score / data.total) * 100);
    const emoji = pct >= 80 ? '🎉' : pct >= 50 ? '👍' : '📖';
    
    const mins = Math.floor(secondsTaken / 60);
    const remSecs = secondsTaken % 60;
    const timeTakenFormatted = mins > 0 ? `${mins}m ${remSecs}s` : `${remSecs}s`;
    
    let solutionsHTML = '';
    if (data.solutions && data.solutions.length > 0) {
      solutionsHTML = data.solutions.map(function(sol, idx) {
        const letters = ['A', 'B', 'C', 'D'];
        const topicColor = sol.is_correct ? 'var(--green)' : '#bc5144';
        const cardBg = sol.is_correct ? '#f0faf6' : '#fff5f3';
        const cardBorder = sol.is_correct ? '#a9dcca' : '#f5c6c0';
        const statusText = sol.is_correct ? '✓ Correct' : '✗ Incorrect';
        
        let optionsHTML = sol.options.map(function(opt, oi) {
          const isCorrect = opt === sol.correct_answer;
          const isUserPick = opt === sol.user_answer;
          let bg = 'white', border = 'var(--line)', color = 'var(--ink)', badge = '';
          if (isCorrect) { bg = '#e6f6ef'; border = '#2d9a70'; color = '#197c59'; badge = '<span style="margin-left:auto; font-weight:700;">✓ Correct</span>'; }
          else if (isUserPick && !sol.is_correct) { bg = '#fff0ed'; border = '#e57373'; color = '#bc5144'; badge = '<span style="margin-left:auto; font-weight:600;">Your answer</span>'; }
          return '<div style="padding: 8px 12px; border: 1px solid ' + border + '; background: ' + bg + '; color: ' + color + '; border-radius: 6px; font-size: 12px; display: flex; gap: 8px; align-items: center;">' +
            '<strong>' + letters[oi] + '</strong> ' + opt + badge + '</div>';
        }).join('');
        
        let explHTML = '';
        if (sol.explanation) {
          explHTML = '<div style="background: #faf8ed; padding: 10px 12px; border-radius: 6px; font-size: 11px; color: #627183; line-height: 1.5;"><strong style="color: var(--ink);">Explanation:</strong> ' + sol.explanation + '</div>';
        }
        
        return '<div style="background: ' + cardBg + '; border: 1px solid ' + cardBorder + '; border-radius: 10px; padding: 18px; margin-bottom: 14px;">' +
          '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">' +
            '<span style="font: 500 10px DM Mono; color: ' + topicColor + '; letter-spacing: 1px;">' + (sol.topic ? sol.topic.toUpperCase() : 'HISTORY') + '</span>' +
            '<span style="font: 600 11px DM Sans; color: ' + topicColor + ';">' + statusText + '</span>' +
          '</div>' +
          '<p style="font-weight: 600; font-size: 13px; margin-bottom: 10px;">Q' + (idx + 1) + '. ' + sol.question + '</p>' +
          '<div style="display: grid; gap: 6px; margin-bottom: 10px;">' + optionsHTML + '</div>' +
          explHTML +
        '</div>';
      }).join('');
    }
    
    quizContent.innerHTML = `
      <div style="text-align: center; padding: 10px 10px 14px;">
        <span style="font-size: 46px;">${emoji}</span>
        <h2 style="font: 700 24px Fraunces; margin: 10px 0 6px;">Quiz Completed!</h2>
        <p style="color: var(--muted); margin-bottom: 14px;">You scored <strong style="color: var(--green); font-size: 22px;">${data.score}</strong> out of <strong>${data.total}</strong> (${pct}%)</p>
        
        <!-- Quiz Attempt Timing & Metadata Card -->
        <div style="background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; padding: 14px 18px; margin: 0 auto 20px; max-width: 520px; text-align: left; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; box-shadow: var(--shadow-xs);">
          <div>
            <span style="font: 600 10px 'DM Mono'; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Attempt Date & Time</span>
            <p style="font: 600 12px 'DM Sans'; color: var(--ink); margin: 3px 0 0;">🕒 ${quiz.attemptStartedAtStr || 'Today'}</p>
          </div>
          <div>
            <span style="font: 600 10px 'DM Mono'; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Time Taken</span>
            <p style="font: 600 12px 'DM Sans'; color: var(--ink); margin: 3px 0 0;">⏱ ${timeTakenFormatted} <small style="color: var(--muted); font-weight: 400;">/ 5:00 max</small></p>
          </div>
          <div style="grid-column: 1 / -1; border-top: 1px solid var(--line); padding-top: 10px;">
            <span style="font: 600 10px 'DM Mono'; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Attempt Status</span>
            <p style="font: 600 12px 'DM Sans'; color: ${isAutoSubmit ? 'var(--orange)' : 'var(--green)'}; margin: 3px 0 0;">
              ${isAutoSubmit ? '⏰ Auto-submitted (5-minute time limit expired)' : '✓ Completed and submitted within 5-minute time limit'}
            </p>
          </div>
        </div>
      </div>
      
      <h3 style="font: 700 18px Fraunces; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 1px solid var(--line);">📋 Detailed Solutions</h3>
      <div style="max-height: 380px; overflow-y: auto; padding-right: 5px;">
        ${solutionsHTML}
      </div>
      <div style="text-align: center; margin-top: 20px;">
        <button class="dark-button" onclick="closeQuizModalAndRefresh()">Back to Dashboard</button>
      </div>
    `;
  } catch (err) {
    showToast('Submission failed');
  }
}

quizNextBtn.onclick = async () => {
  const quiz = state.activeQuiz;
  const q = quiz.questions[quiz.activeIndex];
  
  if (!quiz.answers[q.id]) {
    showToast('Please select an option before moving forward.');
    return;
  }
  
  if (quiz.activeIndex < quiz.questions.length - 1) {
    quiz.activeIndex++;
    renderQuizQuestion();
  } else {
    // Final question answered, submit quiz
    submitActiveQuiz(false);
  }
};

function closeQuizModalAndRefresh() {
  if (state.activeQuiz && state.activeQuiz.timerInterval) {
    clearInterval(state.activeQuiz.timerInterval);
    state.activeQuiz.timerInterval = null;
  }
  quizModal.classList.remove('show');
  if (quizFooterActions) quizFooterActions.style.display = 'flex';
  quizNextBtn.style.display = 'block';
  fetchLectures();
  if ($('#analytics').classList.contains('active')) {
    fetchAnalytics();
  }
}

// ----------------------------------------------------
// CLASSROOM ANALYTICS
// ----------------------------------------------------
async function fetchAnalytics() {
  try {
    const res = await fetch('/api/analytics');
    const data = await res.json();
    state.analytics = data;
    
    renderAnalyticsDashboard(data);
  } catch (err) {
    console.error('Failed to load analytics', err);
  }
}

function renderAnalyticsDashboard(data) {
  // Update overview fields
  $('#analytics-avg-score').innerHTML = `${data.average_score}<span>%</span>`;
  $('#analytics-attempts-count').textContent = `Based on ${data.total_attempts} student attempts across quizzes.`;
  $('#metric-score').innerHTML = `${data.average_score}<span>%</span>`;
  
  // Render Chart Bars (Grouped by weekday)
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyScores = weekdays.map(() => ({ total: 0, count: 0 }));
  
  data.attempts.forEach(att => {
    const d = new Date(att.created_at);
    const dayIndex = d.getDay();
    // percentage score
    const pct = (att.score / att.total) * 100;
    dailyScores[dayIndex].total += pct;
    dailyScores[dayIndex].count += 1;
  });
  
  const chart = $('#analytics-chart');
  const labels = $('#analytics-chart-labels');
  chart.innerHTML = '';
  labels.innerHTML = '';
  
  weekdays.forEach((day, i) => {
    const avg = dailyScores[i].count > 0 ? Math.round(dailyScores[i].total / dailyScores[i].count) : 0;
    const bar = document.createElement('i');
    bar.style.height = `${avg}%`;
    if (avg > 0) {
      bar.title = `${day}: ${avg}%`;
      // Highlight the highest performing day or just apply class
      if (avg >= 75) bar.className = 'highlight';
    } else {
      bar.style.height = '4px'; // small visual base line
    }
    chart.appendChild(bar);
    
    const lbl = document.createElement('span');
    lbl.textContent = day;
    labels.appendChild(lbl);
  });
  
  // Render Topic Performance
  const topicsList = $('#analytics-topics-list');
  topicsList.innerHTML = '';
  
  if (data.topics.length === 0) {
    topicsList.innerHTML = `
      <div style="padding: 20px; text-align: center; color: var(--muted);">
        No quiz data available for topic analysis.
      </div>
    `;
    $('#revision-recommendation-panel').style.display = 'none';
  } else {
    // Sort topics by accuracy descending
    data.topics.sort((a, b) => b.accuracy - a.accuracy);
    
    data.topics.forEach(t => {
      const isGood = t.accuracy >= 70;
      const row = document.createElement('div');
      row.className = 'topic';
      row.innerHTML = `
        <div><strong>${t.topic}</strong><span>${t.accuracy}% accuracy</span></div>
        <div class="topic-bar ${isGood ? 'good' : ''}"><i style="width: ${t.accuracy}%"></i></div>
      `;
      topicsList.appendChild(row);
    });
  }
  
  // Render Recent Attempts Log with Attempt Date/Time & 5-Min Duration
  const attemptsList = $('#analytics-attempts-list');
  if (attemptsList) {
    if (!data.attempts || data.attempts.length === 0) {
      attemptsList.innerHTML = `
        <div style="padding: 20px; text-align: center; color: var(--muted);">
          No quiz attempts recorded yet. Launch a quiz from the video library to start taking 5-minute timed quizzes!
        </div>
      `;
    } else {
      let rowsHTML = data.attempts.slice(0, 10).map(att => {
        const d = new Date(att.created_at);
        const dateFormatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        const pct = Math.round((att.score / att.total) * 100);
        const scoreBadgeClass = pct >= 80 ? 'green' : (pct >= 50 ? 'amber' : 'red');
        const secs = att.seconds_taken || 0;
        const mins = Math.floor(secs / 60);
        const remSecs = secs % 60;
        const timeTaken = mins > 0 ? `${mins}m ${remSecs}s` : `${remSecs}s`;
        
        return `
          <tr>
            <td><strong>${att.lecture_title || 'Quiz'}</strong><br><small style="color: var(--muted);">${att.lecture_topic || 'History'}</small></td>
            <td><span style="font-family: 'DM Mono', monospace; font-size: 12px; color: var(--ink);">🕒 ${dateFormatted}</span></td>
            <td><span style="font-family: 'DM Mono', monospace; font-size: 12px; color: var(--ink); font-weight: 600;">⏱ ${timeTaken} <small style="color: var(--muted); font-weight: 400;">/ 5:00 max</small></span></td>
            <td><span class="status ${scoreBadgeClass}">${att.score}/${att.total} (${pct}%)</span></td>
          </tr>
        `;
      }).join('');
      
      attemptsList.innerHTML = `
        <table class="attempts-table">
          <thead>
            <tr>
              <th>Lecture & Topic</th>
              <th>Attempt Date & Time</th>
              <th>Time Taken (5m Limit)</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>
      `;
    }
  }
  
  // Revision Recommendation (based on lowest performing topic under 70%)
  const weakTopics = data.topics.filter(t => t.accuracy < 70);
  const recPanel = $('#revision-recommendation-panel');
  
  if (weakTopics.length > 0) {
    // Recommend the weakest topic
    const weakest = weakTopics[weakTopics.length - 1]; // sorted desc, so last is weakest
    $('#revision-recommendation-title').textContent = `Revisit: ${weakest.topic}`;
    $('#revision-recommendation-desc').textContent = `Students are struggling with ${weakest.topic} (${weakest.accuracy}% accuracy). We recommend holding a brief review session or highlighting this section in the next class.`;
    recPanel.style.display = 'flex';
  } else {
    recPanel.style.display = 'none';
  }
}

// ----------------------------------------------------
// INITIAL RUN
// ----------------------------------------------------
checkAuthSession();
