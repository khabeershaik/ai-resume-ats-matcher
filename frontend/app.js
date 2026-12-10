(() => {
  const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 50; // r=50 -> 314.159

  const JD_PRESETS = {
    backend: `Senior Backend Python Engineer (FastAPI & Cloud AI)

About the Role:
We are looking for a Senior Backend Engineer to design and scale high-throughput APIs and AI-powered microservices. You will own backend architecture, LLM integrations, automated testing, and production reliability.

Responsibilities:
- Design, build, and maintain RESTful APIs using Python, FastAPI, and Pydantic.
- Integrate generative AI models (Google Gemini / LLMs) using structured JSON outputs and prompt engineering.
- Build reliable document ingestion pipelines (PDF parsing, validation, and data normalization).
- Write comprehensive unit and integration tests using pytest and httpx.
- Containerize services with Docker and deploy to cloud environments (GCP or AWS) with CI/CD pipelines.

Required Qualifications:
- 4+ years of production Python experience (FastAPI, Django, or Flask).
- Strong understanding of REST API design, HTTP status codes, and asynchronous Python (asyncio).
- Experience with Pydantic data validation, PostgreSQL, Redis, and Docker.
- Familiarity with LLM APIs, structured outputs, and automated testing (pytest).`,

    'sde-intern': `Software Development Engineer (SDE) Intern — Summer 2027

About the Role:
Join our core product engineering team to build reliable backend services, internal developer tools, and customer-facing web features.

Responsibilities:
- Collaborate with senior engineers to design, implement, and test RESTful APIs and UI components.
- Write clean, well-documented code in Python, TypeScript/JavaScript, or Go.
- Debug production issues, improve test coverage (unit & integration tests), and participate in code reviews.
- Contribute to CI/CD automation, logging, and API documentation.

Required Qualifications:
- Currently pursuing a B.S. or M.S. in Computer Science or a related technical field.
- Solid foundation in Data Structures, Algorithms, and Object-Oriented Programming.
- Hands-on project experience with Python or JavaScript/TypeScript, Git, and SQL databases.
- Strong problem-solving ability and clear written communication skills.`,

    fullstack: `Full-Stack Software Engineer (Python / React & TypeScript)

About the Role:
We are seeking a Full-Stack Developer to ship end-to-end product features across our FastAPI backend and modern React/TypeScript SaaS dashboard.

Responsibilities:
- Build responsive, accessible frontend workflows using React, TypeScript, and Tailwind CSS.
- Develop scalable backend endpoints and background jobs in Python (FastAPI) backed by PostgreSQL.
- Design clean API contracts, authentication flows, and error-handling patterns.
- Monitor performance, optimize database queries, and write automated end-to-end and API tests.

Required Qualifications:
- 2+ years of full-stack experience with modern JavaScript/TypeScript (React or Next.js) and Python.
- Experience with Tailwind CSS, REST APIs, PostgreSQL, and Git workflows.
- Familiarity with Docker, cloud deployments (AWS/GCP/Vercel), and automated testing.`,
  };

  const LOADING_STEPS = [
    { badge: 'Step 1 / 3', text: 'Extracting PDF text...' },
    { badge: 'Step 2 / 3', text: 'Evaluating ATS keyword alignment...' },
    { badge: 'Step 3 / 3', text: 'Generating bullet rewrites...' },
  ];

  // DOM Elements (preserving all existing IDs)
  const themeToggle = document.getElementById('theme-toggle');
  const howItWorksBtn = document.getElementById('how-it-works-btn');
  const howItWorksModal = document.getElementById('how-it-works-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const modalGotItBtn = document.getElementById('modal-got-it-btn');

  const form = document.getElementById('analyze-form');
  const dropZone = document.getElementById('drop-zone');
  const resumeInput = document.getElementById('resume-input');
  const dropZoneEmpty = document.getElementById('drop-zone-empty');
  const dropZoneSelected = document.getElementById('drop-zone-selected');
  const selectedFileName = document.getElementById('selected-file-name');
  const selectedFileSize = document.getElementById('selected-file-size');
  const replaceFileBtn = document.getElementById('replace-file-btn');
  const removeFileBtn = document.getElementById('remove-file-btn');

  const jdInput = document.getElementById('jd-input');
  const jdCharCount = document.getElementById('jd-char-count');
  const clearJdBtn = document.getElementById('clear-jd-btn');
  const presetButtons = document.querySelectorAll('.jd-preset-btn');

  const analyzeBtn = document.getElementById('analyze-btn');
  const analyzeSpinner = document.getElementById('analyze-spinner');
  const analyzeBtnText = document.getElementById('analyze-btn-text');

  const errorBanner = document.getElementById('error-banner');
  const errorMessage = document.getElementById('error-message');
  const dismissErrorBtn = document.getElementById('dismiss-error');

  const resultsEmpty = document.getElementById('results-empty');
  const resultsLoading = document.getElementById('results-loading');
  const loadingStepText = document.getElementById('loading-step-text');
  const loadingStepBadge = document.getElementById('loading-step-badge');
  const resultsContent = document.getElementById('results-content');

  const scoreRing = document.getElementById('score-ring');
  const scoreValue = document.getElementById('score-value');
  const scoreTierBadge = document.getElementById('score-tier-badge');
  const summaryText = document.getElementById('summary-text');

  const matchedCount = document.getElementById('matched-count');
  const missingCount = document.getElementById('missing-count');
  const matchedSkillsList = document.getElementById('matched-skills-list');
  const missingSkillsList = document.getElementById('missing-skills-list');
  const copyMatchedBtn = document.getElementById('copy-matched-btn');
  const copyMissingBtn = document.getElementById('copy-missing-btn');
  const bulletRewritesList = document.getElementById('bullet-rewrites-list');
  const atsTipsList = document.getElementById('ats-tips-list');
  const downloadReportBtn = document.getElementById('download-report-btn');

  const tabButtons = document.querySelectorAll('.result-tab-btn');
  const tabSkillsBadge = document.getElementById('tab-skills-badge');
  const tabRewritesBadge = document.getElementById('tab-rewrites-badge');
  const tabTipsBadge = document.getElementById('tab-tips-badge');
  const sectionSkills = document.getElementById('section-skills');
  const sectionRewrites = document.getElementById('section-rewrites');
  const sectionTips = document.getElementById('section-tips');

  const toastEl = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');

  // Developer Branding & About Hydration from Centralized Config
  function applyDeveloperBranding() {
    const dev = window.DEVELOPER_CONFIG;
    if (!dev) return;

    const aboutDescEl = document.getElementById('about-product-description');
    const aboutAttrEl = document.getElementById('about-developer-attribution');
    const footerAttrEl = document.getElementById('footer-attribution');
    const githubLinkEl = document.getElementById('footer-github-link');
    const linkedinLinkEl = document.getElementById('footer-linkedin-link');
    const emailLinkEl = document.getElementById('footer-email-link');

    if (aboutDescEl) aboutDescEl.textContent = dev.aboutProductDescription;
    if (aboutAttrEl) aboutAttrEl.textContent = dev.aboutDeveloperAttribution;
    if (footerAttrEl) footerAttrEl.textContent = dev.attribution;

    if (githubLinkEl) {
      githubLinkEl.href = dev.githubUrl;
      githubLinkEl.setAttribute('aria-label', `${dev.name} on GitHub`);
      githubLinkEl.title = `GitHub — ${dev.name}`;
    }

    if (linkedinLinkEl) {
      linkedinLinkEl.href = dev.linkedinUrl;
      linkedinLinkEl.setAttribute('aria-label', `${dev.name} on LinkedIn`);
      linkedinLinkEl.title = `LinkedIn — ${dev.name}`;
    }

    if (emailLinkEl) {
      emailLinkEl.href = `mailto:${dev.email}`;
      emailLinkEl.setAttribute('aria-label', `Email ${dev.name}`);
      emailLinkEl.title = `Email ${dev.email}`;
    }
  }

  applyDeveloperBranding();

  let selectedFile = null;
  let lastAnalysis = null;
  let scoreAnimationFrame = null;
  let loadingInterval = null;
  let toastTimeout = null;

  // Toast Notification
  function showToast(message) {
    if (!toastEl || !toastMessage) return;
    toastMessage.textContent = message;
    toastEl.classList.remove('opacity-0', 'translate-y-3');
    toastEl.classList.add('opacity-100', 'translate-y-0');

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove('opacity-100', 'translate-y-0');
      toastEl.classList.add('opacity-0', 'translate-y-3');
    }, 2100);
  }

  async function copyText(text, successMessage) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
      return true;
    } catch {
      showError('Clipboard permission denied. Please copy the text manually.');
      return false;
    }
  }

  // Theme Toggle
  themeToggle.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('ats-theme', isDark ? 'dark' : 'light');
  });

  // How It Works Modal
  function openModal() {
    howItWorksModal.classList.remove('hidden');
  }

  function closeModal() {
    howItWorksModal.classList.add('hidden');
  }

  howItWorksBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  modalGotItBtn.addEventListener('click', closeModal);
  howItWorksModal.addEventListener('click', (event) => {
    if (event.target === howItWorksModal) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !howItWorksModal.classList.contains('hidden')) {
      closeModal();
    }
  });

  // Error Banner Helpers
  function showError(message) {
    errorMessage.textContent = message;
    errorBanner.classList.remove('hidden');
  }

  function hideError() {
    errorBanner.classList.add('hidden');
    errorMessage.textContent = '';
  }

  dismissErrorBtn.addEventListener('click', hideError);

  // File Selection & Drag-and-Drop
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function setSelectedFile(file) {
    hideError();
    if (!file) {
      selectedFile = null;
      resumeInput.value = '';
      dropZoneEmpty.classList.remove('hidden');
      dropZoneSelected.classList.add('hidden');
      dropZoneSelected.classList.remove('flex');
      return;
    }

    const isPdfExtension = file.name.toLowerCase().endsWith('.pdf');
    const isPdfType =
      !file.type ||
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf' ||
      file.type === 'application/octet-stream';

    if (!isPdfExtension || !isPdfType) {
      showError('Invalid file type. Please select a valid PDF (.pdf) resume.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      showError('File too large. Maximum allowed PDF size is 5 MB.');
      return;
    }

    selectedFile = file;
    selectedFileName.textContent = file.name;
    selectedFileSize.textContent = formatBytes(file.size);
    dropZoneEmpty.classList.add('hidden');
    dropZoneSelected.classList.remove('hidden');
    dropZoneSelected.classList.add('flex');
  }

  dropZone.addEventListener('click', (event) => {
    if (event.target.closest('#remove-file-btn') || event.target.closest('#replace-file-btn')) return;
    resumeInput.click();
  });

  dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      resumeInput.click();
    }
  });

  replaceFileBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    resumeInput.click();
  });

  resumeInput.addEventListener('change', () => {
    const file = resumeInput.files && resumeInput.files[0];
    if (file) {
      setSelectedFile(file);
    }
  });

  removeFileBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    setSelectedFile(null);
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropZone.addEventListener(evt, (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropZone.classList.add('border-indigo-500', 'bg-indigo-50/50', 'dark:bg-indigo-950/30');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropZone.addEventListener(evt, (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropZone.classList.remove('border-indigo-500', 'bg-indigo-50/50', 'dark:bg-indigo-950/30');
    });
  });

  dropZone.addEventListener('drop', (event) => {
    const files = event.dataTransfer && event.dataTransfer.files;
    if (files && files.length > 0) {
      setSelectedFile(files[0]);
    }
  });

  // Job Description Presets & Counter
  function updateCharCount() {
    jdCharCount.textContent = `${jdInput.value.length.toLocaleString()} chars`;
  }

  function clearActivePresetStyles() {
    presetButtons.forEach((btn) => {
      btn.classList.remove(
        'border-indigo-500',
        'bg-indigo-50',
        'dark:bg-indigo-950/70',
        'text-indigo-700',
        'dark:text-indigo-300'
      );
    });
  }

  jdInput.addEventListener('input', () => {
    updateCharCount();
    clearActivePresetStyles();
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-jd-preset');
      const presetText = JD_PRESETS[key];
      if (!presetText) return;

      jdInput.value = presetText;
      updateCharCount();
      hideError();
      clearActivePresetStyles();
      btn.classList.add(
        'border-indigo-500',
        'bg-indigo-50',
        'dark:bg-indigo-950/70',
        'text-indigo-700',
        'dark:text-indigo-300'
      );
    });
  });

  clearJdBtn.addEventListener('click', () => {
    jdInput.value = '';
    updateCharCount();
    clearActivePresetStyles();
  });

  // Step-by-Step Loading State
  function startLoadingProgress() {
    let stepIndex = 0;
    loadingStepBadge.textContent = LOADING_STEPS[0].badge;
    loadingStepText.textContent = LOADING_STEPS[0].text;

    if (loadingInterval) clearInterval(loadingInterval);
    loadingInterval = setInterval(() => {
      if (stepIndex < LOADING_STEPS.length - 1) {
        stepIndex += 1;
        loadingStepBadge.textContent = LOADING_STEPS[stepIndex].badge;
        loadingStepText.textContent = LOADING_STEPS[stepIndex].text;
      }
    }, 1600);
  }

  function stopLoadingProgress() {
    if (loadingInterval) {
      clearInterval(loadingInterval);
      loadingInterval = null;
    }
  }

  function setLoadingState(isLoading) {
    analyzeBtn.disabled = isLoading;
    analyzeSpinner.classList.toggle('hidden', !isLoading);
    analyzeBtnText.textContent = isLoading ? 'Analyzing Resume...' : 'Analyze ATS Match';

    if (isLoading) {
      resultsEmpty.classList.add('hidden');
      resultsContent.classList.add('hidden');
      resultsLoading.classList.remove('hidden');
      startLoadingProgress();
    } else {
      stopLoadingProgress();
      resultsLoading.classList.add('hidden');
    }
  }

  // Tab Switching
  function setActiveTab(tabName) {
    tabButtons.forEach((btn) => {
      const isSelected = btn.getAttribute('data-tab') === tabName;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) {
        btn.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
        btn.classList.remove('text-slate-600', 'dark:text-slate-300', 'hover:bg-slate-100', 'dark:hover:bg-slate-800');
      } else {
        btn.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
        btn.classList.add('text-slate-600', 'dark:text-slate-300', 'hover:bg-slate-100', 'dark:hover:bg-slate-800');
      }
    });

    sectionSkills.classList.toggle('hidden', tabName !== 'all' && tabName !== 'skills');
    sectionRewrites.classList.toggle('hidden', tabName !== 'all' && tabName !== 'rewrites');
    sectionTips.classList.toggle('hidden', tabName !== 'all' && tabName !== 'tips');
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveTab(btn.getAttribute('data-tab') || 'all');
    });
  });

  // Animated Score Ring + Count-Up
  function renderScoreBadge(targetScore) {
    const clampedScore = Math.max(0, Math.min(100, Number(targetScore) || 0));

    scoreRing.classList.remove('stroke-emerald-500', 'stroke-amber-500', 'stroke-rose-500', 'stroke-indigo-600');
    scoreTierBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold mb-2.5';

    if (clampedScore >= 75) {
      scoreRing.classList.add('stroke-emerald-500');
      scoreTierBadge.classList.add('bg-emerald-50', 'dark:bg-emerald-950/60', 'text-emerald-700', 'dark:text-emerald-300');
      scoreTierBadge.textContent = 'Strong Match';
    } else if (clampedScore >= 50) {
      scoreRing.classList.add('stroke-amber-500');
      scoreTierBadge.classList.add('bg-amber-50', 'dark:bg-amber-950/60', 'text-amber-700', 'dark:text-amber-300');
      scoreTierBadge.textContent = 'Moderate Match';
    } else {
      scoreRing.classList.add('stroke-rose-500');
      scoreTierBadge.classList.add('bg-rose-50', 'dark:bg-rose-950/60', 'text-rose-700', 'dark:text-rose-300');
      scoreTierBadge.textContent = 'Needs Tailoring';
    }

    scoreRing.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    scoreRing.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;

    const targetOffset = RING_CIRCUMFERENCE * (1 - clampedScore / 100);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scoreRing.style.strokeDashoffset = `${targetOffset}`;
      });
    });

    if (scoreAnimationFrame) {
      cancelAnimationFrame(scoreAnimationFrame);
    }

    const durationMs = 850;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      scoreValue.textContent = `${Math.round(clampedScore * eased)}`;
      if (progress < 1) {
        scoreAnimationFrame = requestAnimationFrame(step);
      }
    }

    scoreAnimationFrame = requestAnimationFrame(step);
  }

  // Skill Chips Rendering with Quick-Copy
  function renderSkillChips(container, skills, variant) {
    container.innerHTML = '';
    if (!skills || skills.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-xs text-slate-400 dark:text-slate-500 italic';
      empty.textContent = variant === 'matched' ? 'No directly matched skills detected.' : 'No critical missing keywords identified.';
      container.appendChild(empty);
      return;
    }

    const chipClasses =
      variant === 'matched'
        ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer'
        : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition cursor-pointer';

    skills.forEach((skill) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.title = `Click to copy "${skill}"`;
      chip.className = chipClasses;
      chip.textContent = skill;
      chip.addEventListener('click', () => {
        copyText(skill, `Copied "${skill}"`);
      });
      container.appendChild(chip);
    });
  }

  copyMatchedBtn.addEventListener('click', () => {
    const skills = (lastAnalysis && lastAnalysis.matched_skills) || [];
    if (!skills.length) return;
    copyText(skills.join(', '), `Copied ${skills.length} matched skills`);
  });

  copyMissingBtn.addEventListener('click', () => {
    const skills = (lastAnalysis && lastAnalysis.missing_skills) || [];
    if (!skills.length) return;
    copyText(skills.join(', '), `Copied ${skills.length} missing keywords`);
  });

  // Bullet Rewrites: Before vs. After Comparison Cards + Copy + Toast
  function renderBulletRewrites(rewrites) {
    bulletRewritesList.innerHTML = '';

    if (!rewrites || rewrites.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-sm text-slate-500 dark:text-slate-400 italic';
      empty.textContent = 'No bullet rewrites were returned for this resume.';
      bulletRewritesList.appendChild(empty);
      return;
    }

    rewrites.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3.5';

      const header = document.createElement('div');
      header.className = 'flex items-center justify-between gap-2';

      const badge = document.createElement('span');
      badge.className = 'font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60';
      badge.textContent = `Rewrite #${index + 1}`;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition';
      copyBtn.textContent = 'Copy Improved';

      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(item.improved, `Copied rewrite #${index + 1} to clipboard`);
        if (ok) {
          copyBtn.textContent = 'Copied!';
          copyBtn.classList.add('text-emerald-600', 'dark:text-emerald-400', 'border-emerald-300', 'dark:border-emerald-700');
          setTimeout(() => {
            copyBtn.textContent = 'Copy Improved';
            copyBtn.classList.remove('text-emerald-600', 'dark:text-emerald-400', 'border-emerald-300', 'dark:border-emerald-700');
          }, 1800);
        }
      });

      header.appendChild(badge);
      header.appendChild(copyBtn);

      // Before vs After grid
      const comparisonGrid = document.createElement('div');
      comparisonGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';

      const beforeBox = document.createElement('div');
      beforeBox.className = 'rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3';
      const beforeLabel = document.createElement('p');
      beforeLabel.className = 'font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5';
      beforeLabel.textContent = 'Before';
      const beforeText = document.createElement('p');
      beforeText.className = 'text-xs text-slate-500 dark:text-slate-400 leading-relaxed';
      beforeText.textContent = item.original;
      beforeBox.appendChild(beforeLabel);
      beforeBox.appendChild(beforeText);

      const afterBox = document.createElement('div');
      afterBox.className = 'rounded-lg border border-emerald-200/90 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-3';
      const afterLabel = document.createElement('p');
      afterLabel.className = 'font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1.5';
      afterLabel.textContent = 'After (ATS Optimized)';
      const afterText = document.createElement('p');
      afterText.className = 'text-xs font-medium text-slate-900 dark:text-slate-100 leading-relaxed';
      afterText.textContent = item.improved;
      afterBox.appendChild(afterLabel);
      afterBox.appendChild(afterText);

      comparisonGrid.appendChild(beforeBox);
      comparisonGrid.appendChild(afterBox);

      // Reason Badge + Explanation
      const reasonRow = document.createElement('div');
      reasonRow.className = 'flex items-start gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300';
      const reasonTag = document.createElement('span');
      reasonTag.className = 'font-mono text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5';
      reasonTag.textContent = 'Reason';
      const reasonText = document.createElement('span');
      reasonText.className = 'leading-relaxed';
      reasonText.textContent = item.reason;
      reasonRow.appendChild(reasonTag);
      reasonRow.appendChild(reasonText);

      card.appendChild(header);
      card.appendChild(comparisonGrid);
      card.appendChild(reasonRow);
      bulletRewritesList.appendChild(card);
    });
  }

  // ATS Tips Checklist
  function renderAtsTips(tips) {
    atsTipsList.innerHTML = '';
    if (!tips || tips.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'text-sm text-slate-500 dark:text-slate-400 italic';
      empty.textContent = 'No additional ATS tips generated.';
      atsTipsList.appendChild(empty);
      return;
    }

    tips.forEach((tip, index) => {
      const li = document.createElement('li');
      li.className = 'flex items-start gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3 text-sm text-slate-700 dark:text-slate-300';

      const num = document.createElement('span');
      num.className = 'font-mono h-5 w-5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-200/70 dark:border-indigo-800/60 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5';
      num.textContent = `${index + 1}`;

      const text = document.createElement('span');
      text.className = 'text-xs sm:text-sm leading-relaxed';
      text.textContent = tip;

      li.appendChild(num);
      li.appendChild(text);
      atsTipsList.appendChild(li);
    });
  }

  // Render full analysis response
  function renderAnalysisResults(data) {
    lastAnalysis = data;
    resultsEmpty.classList.add('hidden');
    resultsContent.classList.remove('hidden');

    renderScoreBadge(data.overall_score);
    summaryText.textContent = data.summary || '';

    const matched = data.matched_skills || [];
    const missing = data.missing_skills || [];
    const rewrites = data.bullet_rewrites || [];
    const tips = data.ats_tips || [];

    matchedCount.textContent = `${matched.length}`;
    missingCount.textContent = `${missing.length}`;
    tabSkillsBadge.textContent = `${matched.length}/${missing.length}`;
    tabRewritesBadge.textContent = `${rewrites.length}`;
    tabTipsBadge.textContent = `${tips.length}`;

    renderSkillChips(matchedSkillsList, matched, 'matched');
    renderSkillChips(missingSkillsList, missing, 'missing');
    renderBulletRewrites(rewrites);
    renderAtsTips(tips);
    setActiveTab('all');
  }

  // Download Markdown Report
  function buildMarkdownReport(data) {
    const lines = [
      '# AI Resume & Job Description ATS Match Report',
      '',
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Resume File:** ${selectedFile ? selectedFile.name : 'Uploaded PDF'}`,
      `- **Overall ATS Score:** ${data.overall_score} / 100`,
      '',
      '## Executive Summary',
      '',
      data.summary || '_No summary provided._',
      '',
      '## Matched Skills',
      '',
      ...(data.matched_skills && data.matched_skills.length
        ? data.matched_skills.map((s) => `- ${s}`)
        : ['_None detected_']),
      '',
      '## Missing Keywords',
      '',
      ...(data.missing_skills && data.missing_skills.length
        ? data.missing_skills.map((s) => `- ${s}`)
        : ['_None detected_']),
      '',
      '## Recommended Bullet Rewrites',
      '',
    ];

    if (data.bullet_rewrites && data.bullet_rewrites.length) {
      data.bullet_rewrites.forEach((b, idx) => {
        lines.push(`### Rewrite ${idx + 1}`);
        lines.push(`- **Original:** ${b.original}`);
        lines.push(`- **Improved:** ${b.improved}`);
        lines.push(`- **Reason:** ${b.reason}`);
        lines.push('');
      });
    } else {
      lines.push('_No bullet rewrites generated._', '');
    }

    lines.push('## ATS Optimization Tips', '');
    if (data.ats_tips && data.ats_tips.length) {
      data.ats_tips.forEach((tip, idx) => {
        lines.push(`${idx + 1}. ${tip}`);
      });
    } else {
      lines.push('_No tips generated._');
    }

    lines.push('');
    return lines.join('\n');
  }

  downloadReportBtn.addEventListener('click', () => {
    if (!lastAnalysis) return;
    const markdown = buildMarkdownReport(lastAnalysis);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ats-analysis-report.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded ats-analysis-report.md');
  });

  // Form Submission
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError();

    if (!selectedFile) {
      showError('Please upload a PDF resume before running the analysis.');
      return;
    }

    const jdText = jdInput.value.trim();
    if (!jdText) {
      showError('Please paste a target job description (or pick one of the presets).');
      return;
    }

    const formData = new FormData();
    formData.append('resume_file', selectedFile);
    formData.append('job_description', jdText);

    setLoadingState(true);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message = payload.detail || `Request failed with status ${response.status}.`;
        throw new Error(message);
      }

      renderAnalysisResults(payload);
    } catch (error) {
      showError(error.message || 'An unexpected error occurred while analyzing the resume.');
      if (!lastAnalysis) {
        resultsEmpty.classList.remove('hidden');
      } else {
        resultsContent.classList.remove('hidden');
      }
    } finally {
      setLoadingState(false);
    }
  });
})();
