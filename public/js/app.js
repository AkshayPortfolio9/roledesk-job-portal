(() => {
  const state = {
    view: 'queue',
    data: null,
    loading: false,
    error: '',
    filters: { q: '', portal: '', minScore: 0, state: '' },
    activeJobId: null,
    undoItem: null,
    undoTimer: null
  };

  const els = {
    tabs: Array.from(document.querySelectorAll('.tab')),
    views: {
      queue: document.getElementById('view-queue'),
      portals: document.getElementById('view-portals'),
      tracker: document.getElementById('view-tracker'),
      settings: document.getElementById('view-settings')
    },
    lastScan: document.getElementById('last-scan-reading'),
    btnScan: document.getElementById('btn-scan'),
    btnRunAutoApply: document.getElementById('btn-run-auto-apply'),
    candidateLine: document.getElementById('candidate-line'),
    statVacancies: document.getElementById('stat-vacancies'),
    statQueued: document.getElementById('stat-queued'),
    statReady: document.getElementById('stat-ready'),
    statApplied: document.getElementById('stat-applied'),
    filterQ: document.getElementById('filter-q'),
    filterPortal: document.getElementById('filter-portal'),
    filterScore: document.getElementById('filter-score'),
    filterState: document.getElementById('filter-state'),
    queueLoading: document.getElementById('queue-loading'),
    queueError: document.getElementById('queue-error'),
    queueErrorText: document.getElementById('queue-error-text'),
    queueEmpty: document.getElementById('queue-empty'),
    queueEmptyText: document.getElementById('queue-empty-text'),
    queueTableWrap: document.getElementById('queue-table-wrap'),
    queueTbody: document.getElementById('queue-tbody'),
    feedsTbody: document.getElementById('feeds-tbody'),
    externalPortalsTbody: document.getElementById('external-portals-tbody'),
    trackerEmpty: document.getElementById('tracker-empty'),
    trackerTableWrap: document.getElementById('tracker-table-wrap'),
    trackerTbody: document.getElementById('tracker-tbody'),
    importForm: document.getElementById('import-job-form'),
    importStatus: document.getElementById('import-status'),
    profileForm: document.getElementById('profile-form'),
    profileStatus: document.getElementById('profile-status'),
    rulesForm: document.getElementById('rules-form'),
    rulesStatus: document.getElementById('rules-status'),
    undoBar: document.getElementById('undo-bar'),
    undoMessage: document.getElementById('undo-message'),
    btnUndo: document.getElementById('btn-undo'),
    dialog: document.getElementById('packet-dialog'),
    dlgTitle: document.getElementById('dlg-title'),
    dlgMeta: document.getElementById('dlg-meta'),
    dlgLetter: document.getElementById('dlg-letter'),
    dlgQa: document.getElementById('dlg-qa'),
    dlgTrail: document.getElementById('dlg-trail'),
    dlgOpenPortal: document.getElementById('dlg-open-portal'),
    btnCloseDialog: document.getElementById('btn-close-dialog'),
    btnCopyLetter: document.getElementById('btn-copy-letter'),
    btnMarkApplied: document.getElementById('btn-mark-applied'),
    btnMarkSkipped: document.getElementById('btn-mark-skipped')
  };

  function readUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v && els.views[v]) state.view = v;
    state.filters.q = params.get('q') || '';
    state.filters.portal = params.get('portal') || '';
    state.filters.minScore = Number(params.get('minScore') || 0);
    state.filters.state = params.get('state') || '';

    els.filterQ.value = state.filters.q;
    els.filterScore.value = String(state.filters.minScore);
    els.filterState.value = state.filters.state;
  }

  function syncUrl() {
    const params = new URLSearchParams();
    params.set('view', state.view);
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.portal) params.set('portal', state.filters.portal);
    if (state.filters.minScore) params.set('minScore', String(state.filters.minScore));
    if (state.filters.state) params.set('state', state.filters.state);
    window.history.replaceState(null, '', `?${params.toString()}`);
  }

  function formatTime(iso) {
    if (!iso) return 'Never';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Never';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString([], { day: '2-digit', month: 'short' });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setView(viewName) {
    if (!els.views[viewName]) return;
    state.view = viewName;
    for (const [key, section] of Object.entries(els.views)) {
      section.hidden = key !== viewName;
    }
    els.tabs.forEach((btn) => {
      if (btn.dataset.view === viewName) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
    syncUrl();
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || `Request failed (${res.status})`);
    }
    return json;
  }

  async function loadState(autoScanIfEmpty = false) {
    state.loading = true;
    state.error = '';
    renderQueue();
    try {
      const data = await api('/api/state');
      state.data = data;
      state.loading = false;
      populateForms();
      renderAll();

      if (autoScanIfEmpty && data.jobs.length === 0 && !data.isScanning) {
        await triggerScan();
      }
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Could not reach the local RoleDesk server.';
      renderQueue();
    }
  }

  async function triggerScan() {
    els.btnScan.disabled = true;
    els.btnScan.setAttribute('aria-busy', 'true');
    els.btnScan.textContent = 'Scanning…';
    state.loading = true;
    state.error = '';
    renderQueue();
    try {
      await api('/api/scan', { method: 'POST' });
      const data = await api('/api/state');
      state.data = data;
      state.loading = false;
      renderAll();
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Live portal scan failed.';
      renderQueue();
    } finally {
      els.btnScan.disabled = false;
      els.btnScan.removeAttribute('aria-busy');
      els.btnScan.textContent = 'Scan portals';
    }
  }

  async function triggerAutoApplyBatch() {
    els.btnRunAutoApply.disabled = true;
    els.btnRunAutoApply.setAttribute('aria-busy', 'true');
    els.btnRunAutoApply.textContent = 'Preparing…';
    try {
      await api('/api/auto-apply/run', { method: 'POST' });
      await loadState(false);
    } finally {
      els.btnRunAutoApply.disabled = false;
      els.btnRunAutoApply.removeAttribute('aria-busy');
      els.btnRunAutoApply.textContent = 'Prepare queued packets';
    }
  }

  function renderAll() {
    if (!state.data) return;
    const { profile, jobs, applications, scanLog } = state.data;

    els.candidateLine.textContent = `${profile.fullName}, ${profile.primaryRole} in ${profile.location}. Live openings scored against ${profile.resumeFile}.`;
    els.lastScan.textContent = scanLog.length ? `Scanned ${formatTime(scanLog[0].at)}` : 'Not scanned yet';

    const queuedCount = applications.filter((a) => a.status === 'queued').length;
    const readyCount = applications.filter((a) => a.status === 'ready').length;
    const appliedCount = applications.filter((a) => ['applied', 'interview', 'offer'].includes(a.status)).length;

    els.statVacancies.textContent = String(jobs.length);
    els.statQueued.textContent = String(queuedCount);
    els.statReady.textContent = String(readyCount);
    els.statApplied.textContent = String(appliedCount);

    // Populate portal filter options
    const portals = Array.from(new Set(jobs.map((j) => j.portal))).sort();
    const currentPortal = state.filters.portal;
    els.filterPortal.innerHTML = '<option value="">All portals</option>' +
      portals.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
    els.filterPortal.value = portals.includes(currentPortal) ? currentPortal : '';

    renderQueue();
    renderPortals();
    renderTracker();
  }

  function renderQueue() {
    els.queueLoading.hidden = !state.loading;
    els.queueError.hidden = state.loading || !state.error;
    if (state.error) {
      els.queueErrorText.textContent = state.error;
      els.queueEmpty.hidden = true;
      els.queueTableWrap.hidden = true;
      return;
    }
    if (state.loading || !state.data) {
      els.queueEmpty.hidden = true;
      els.queueTableWrap.hidden = true;
      return;
    }

    const appByJobId = new Map(state.data.applications.map((a) => [a.jobId, a]));
    const q = state.filters.q.toLowerCase();

    const filtered = state.data.jobs.filter((job) => {
      const app = appByJobId.get(job.id);
      if (q && !`${job.title} ${job.company} ${job.location} ${(job.matchedSkills || []).join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      if (state.filters.portal && job.portal !== state.filters.portal) return false;
      if (job.matchScore < state.filters.minScore) return false;
      if (state.filters.state === 'untracked' && app) return false;
      if (state.filters.state && state.filters.state !== 'untracked' && (!app || app.status !== state.filters.state)) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      els.queueEmpty.hidden = false;
      els.queueTableWrap.hidden = true;
      els.queueEmptyText.textContent = state.data.jobs.length
        ? 'No vacancies match the current filters. Clear a filter or lower the minimum match score.'
        : 'Run a live scan to pull Data Analyst openings from connected feeds and score them against your resume.';
      return;
    }

    els.queueEmpty.hidden = true;
    els.queueTableWrap.hidden = false;

    els.queueTbody.innerHTML = filtered.slice(0, 80).map((job) => {
      const app = appByJobId.get(job.id);
      const scoreClass = job.matchScore >= 70 ? 'score-cell--high' : job.matchScore >= 45 ? 'score-cell--mid' : 'score-cell--low';
      const skillsHtml = (job.matchedSkills && job.matchedSkills.length)
        ? job.matchedSkills.slice(0, 3).map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')
        : '<span class="chip">Role match</span>';

      let statusHtml = '<span class="chip">Open</span>';
      if (app) {
        const chipClass = app.status === 'queued'
          ? 'chip--queued'
          : app.status === 'ready'
            ? 'chip--ready'
            : ['applied', 'interview', 'offer'].includes(app.status)
              ? 'chip--applied'
              : 'chip--bad';
        const label = app.status === 'ready' ? 'Packet ready' : app.status.charAt(0).toUpperCase() + app.status.slice(1);
        statusHtml = `<span class="chip ${chipClass}">${escapeHtml(label)}</span>`;
      }

      return `
        <tr>
          <td class="measured score-cell ${scoreClass}">${job.matchScore}%</td>
          <td>
            <span class="role-title">${escapeHtml(job.title)}</span>
            <span class="company-name">${escapeHtml(job.company)}</span>
          </td>
          <td>${escapeHtml(job.portal)}</td>
          <td>${escapeHtml(job.location)}</td>
          <td><div class="skills-list">${skillsHtml}</div></td>
          <td>${statusHtml}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn--quiet btn--sm" data-open-packet="${escapeHtml(job.id)}">Prepare and apply</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderPortals() {
    if (!state.data) return;
    els.feedsTbody.innerHTML = state.data.feeds.map((feed) => {
      const stateClass = feed.status === 'ok' ? 'chip--ok' : feed.status === 'error' ? 'chip--bad' : '';
      const statusLabel = feed.status === 'needs_key' ? 'Needs API key' : feed.status.charAt(0).toUpperCase() + feed.status.slice(1);
      return `
        <tr>
          <td><span class="role-title">${escapeHtml(feed.name)}</span></td>
          <td>${escapeHtml(feed.type)}</td>
          <td class="measured">${escapeHtml(formatTime(feed.lastScan))}</td>
          <td class="measured">${feed.lastCount}</td>
          <td><span class="chip ${stateClass}" title="${escapeHtml(feed.error)}">${escapeHtml(statusLabel)}</span></td>
          <td>
            <label class="check-row">
              <input type="checkbox" data-toggle-feed="${escapeHtml(feed.id)}" ${feed.enabled ? 'checked' : ''} aria-label="Toggle ${escapeHtml(feed.name)}">
            </label>
          </td>
        </tr>
      `;
    }).join('');

    els.externalPortalsTbody.innerHTML = state.data.externalPortals.map((p) => `
      <tr>
        <td><span class="role-title">${escapeHtml(p.name)}</span></td>
        <td>${escapeHtml(p.region)}</td>
        <td>${escapeHtml(p.applyType)}</td>
        <td>${escapeHtml(p.note)}</td>
        <td><a class="portal-link" href="${escapeHtml(p.searchUrl)}" target="_blank" rel="noopener">Open vacancies</a></td>
      </tr>
    `).join('');
  }

  function renderTracker() {
    if (!state.data) return;
    const apps = state.data.applications;
    if (!apps.length) {
      els.trackerEmpty.hidden = false;
      els.trackerTableWrap.hidden = true;
      return;
    }
    els.trackerEmpty.hidden = true;
    els.trackerTableWrap.hidden = false;

    const stages = ['queued', 'ready', 'applied', 'interview', 'offer', 'rejected', 'skipped'];
    els.trackerTbody.innerHTML = apps.map((app) => {
      const lastEvent = (app.history && app.history[0] && app.history[0].event) || app.dispatchMode || 'Tracked';
      const options = stages.map((st) => `<option value="${st}" ${app.status === st ? 'selected' : ''}>${st.charAt(0).toUpperCase() + st.slice(1)}</option>`).join('');
      return `
        <tr>
          <td class="measured score-cell">${app.matchScore}%</td>
          <td>
            <span class="role-title">${escapeHtml(app.title)}</span>
            <span class="company-name">${escapeHtml(app.company)}</span>
          </td>
          <td>${escapeHtml(app.portal)}</td>
          <td>
            <select class="stage-select" data-stage-select="${escapeHtml(app.jobId)}" aria-label="Application stage for ${escapeHtml(app.title)}">
              ${options}
            </select>
          </td>
          <td>${escapeHtml(lastEvent)}</td>
          <td class="measured">${escapeHtml(formatTime(app.updatedAt))}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn--quiet btn--sm" data-open-packet="${escapeHtml(app.jobId)}">Packet</button>
              <button type="button" class="btn btn--quiet btn--sm" data-delete-app="${escapeHtml(app.id)}">Remove</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function populateForms() {
    if (!state.data) return;
    const { profile, rules } = state.data;
    els.profileForm.elements.fullName.value = profile.fullName || '';
    els.profileForm.elements.primaryRole.value = profile.primaryRole || '';
    els.profileForm.elements.location.value = profile.location || '';
    els.profileForm.elements.email.value = profile.email || '';
    els.profileForm.elements.phone.value = profile.phone || '';
    els.profileForm.elements.portfolio.value = profile.portfolio || '';
    els.profileForm.elements.targetRoles.value = (profile.targetRoles || []).join(', ');
    els.profileForm.elements.targetLocations.value = (profile.targetLocations || []).join(', ');
    els.profileForm.elements.skills.value = (profile.skills || []).join(', ');

    els.rulesForm.elements.autoQueueEnabled.checked = Boolean(rules.autoQueueEnabled);
    els.rulesForm.elements.minMatchScore.value = String(rules.minMatchScore ?? 45);
    els.rulesForm.elements.autoScanMinutes.value = String(rules.autoScanMinutes ?? 30);
    els.rulesForm.elements.excludedKeywords.value = (rules.excludedKeywords || []).join(', ');
    els.rulesForm.elements.applyWebhookUrl.value = rules.applyWebhookUrl || '';
    els.rulesForm.elements.adzunaAppId.value = rules.adzunaAppId || '';
    els.rulesForm.elements.adzunaAppKey.value = rules.adzunaAppKey || '';
  }

  async function openPacketDialog(jobId) {
    if (!state.data) return;
    state.activeJobId = jobId;
    let app = state.data.applications.find((a) => a.jobId === jobId);
    if (!app) {
      const resp = await api('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId, status: 'ready' })
      });
      app = resp.application;
      await loadState(false);
    }

    els.dlgTitle.textContent = `${app.title} at ${app.company}`;
    els.dlgMeta.textContent = `${app.portal} (${app.location}), ${app.matchScore}% match`;
    els.dlgLetter.value = app.coverLetter || '';
    els.dlgOpenPortal.href = app.url || '#';
    els.dlgOpenPortal.hidden = !app.url;

    const qa = app.quickAnswers || {};
    els.dlgQa.innerHTML = Object.entries(qa)
      .map(([q, a]) => `<dt>${escapeHtml(q)}</dt><dd>${escapeHtml(a)}</dd>`)
      .join('');

    els.dlgTrail.innerHTML = (app.history || [])
      .map((h) => `<li><span class="measured trail__time">${escapeHtml(formatTime(h.at))}</span><span>${escapeHtml(h.event)}</span></li>`)
      .join('');

    els.dialog.showModal();
  }

  function showUndo(deletedApp) {
    state.undoItem = deletedApp;
    els.undoMessage.textContent = `Removed ${deletedApp.title} at ${deletedApp.company} from ledger.`;
    els.undoBar.hidden = false;
    if (state.undoTimer) clearTimeout(state.undoTimer);
    state.undoTimer = setTimeout(() => {
      els.undoBar.hidden = true;
      state.undoItem = null;
    }, 8000);
  }

  // Event listeners
  els.tabs.forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });

  els.btnScan.addEventListener('click', triggerScan);
  document.getElementById('btn-retry-queue').addEventListener('click', triggerScan);
  document.getElementById('btn-empty-scan').addEventListener('click', triggerScan);
  document.getElementById('btn-go-queue').addEventListener('click', () => setView('queue'));
  els.btnRunAutoApply.addEventListener('click', triggerAutoApplyBatch);

  els.filterQ.addEventListener('input', () => {
    state.filters.q = els.filterQ.value.trim();
    syncUrl();
    renderQueue();
  });
  els.filterPortal.addEventListener('change', () => {
    state.filters.portal = els.filterPortal.value;
    syncUrl();
    renderQueue();
  });
  els.filterScore.addEventListener('change', () => {
    state.filters.minScore = Number(els.filterScore.value || 0);
    syncUrl();
    renderQueue();
  });
  els.filterState.addEventListener('change', () => {
    state.filters.state = els.filterState.value;
    syncUrl();
    renderQueue();
  });

  document.addEventListener('click', async (e) => {
    const packetBtn = e.target.closest('[data-open-packet]');
    if (packetBtn) {
      await openPacketDialog(packetBtn.dataset.openPacket);
      return;
    }

    const delBtn = e.target.closest('[data-delete-app]');
    if (delBtn) {
      const id = delBtn.dataset.deleteApp;
      const res = await api(`/api/applications/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.deleted) showUndo(res.deleted);
      await loadState(false);
    }
  });

  document.addEventListener('change', async (e) => {
    const feedToggle = e.target.closest('[data-toggle-feed]');
    if (feedToggle) {
      await api('/api/feeds/toggle', {
        method: 'POST',
        body: JSON.stringify({ id: feedToggle.dataset.toggleFeed, enabled: feedToggle.checked })
      });
      await loadState(false);
      return;
    }

    const stageSelect = e.target.closest('[data-stage-select]');
    if (stageSelect) {
      await api('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId: stageSelect.dataset.stageSelect, status: stageSelect.value })
      });
      await loadState(false);
    }
  });

  els.btnUndo.addEventListener('click', async () => {
    if (!state.undoItem) return;
    const item = state.undoItem;
    els.undoBar.hidden = true;
    state.undoItem = null;
    await api('/api/applications', {
      method: 'POST',
      body: JSON.stringify({
        jobId: item.jobId,
        status: item.status,
        coverLetter: item.coverLetter,
        notes: item.notes
      })
    });
    await loadState(false);
  });

  els.btnCloseDialog.addEventListener('click', () => els.dialog.close());
  els.dialog.addEventListener('click', (e) => {
    if (e.target === els.dialog) els.dialog.close();
  });

  els.btnCopyLetter.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.dlgLetter.value);
      els.btnCopyLetter.textContent = 'Copied';
      setTimeout(() => { els.btnCopyLetter.textContent = 'Copy letter'; }, 1800);
    } catch {
      els.dlgLetter.select();
    }
  });

  els.btnMarkApplied.addEventListener('click', async () => {
    if (!state.activeJobId) return;
    await api('/api/applications', {
      method: 'POST',
      body: JSON.stringify({
        jobId: state.activeJobId,
        status: 'applied',
        coverLetter: els.dlgLetter.value
      })
    });
    els.dialog.close();
    await loadState(false);
  });

  els.btnMarkSkipped.addEventListener('click', async () => {
    if (!state.activeJobId) return;
    await api('/api/applications', {
      method: 'POST',
      body: JSON.stringify({
        jobId: state.activeJobId,
        status: 'skipped',
        coverLetter: els.dlgLetter.value
      })
    });
    els.dialog.close();
    await loadState(false);
  });

  // Import form
  els.importForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titleInput = els.importForm.elements.title;
    const companyInput = els.importForm.elements.company;
    const titleHelp = document.getElementById('imp-title-help');
    const companyHelp = document.getElementById('imp-company-help');

    titleInput.removeAttribute('aria-invalid');
    companyInput.removeAttribute('aria-invalid');
    titleHelp.textContent = '';
    titleHelp.className = 'field__help';
    companyHelp.textContent = '';
    companyHelp.className = 'field__help';

    if (!titleInput.value.trim()) {
      titleInput.setAttribute('aria-invalid', 'true');
      titleHelp.textContent = 'Enter a role title such as Data Analyst.';
      titleHelp.className = 'field__help field__help--error';
      titleInput.focus();
      return;
    }
    if (!companyInput.value.trim()) {
      companyInput.setAttribute('aria-invalid', 'true');
      companyHelp.textContent = 'Enter the company name.';
      companyHelp.className = 'field__help field__help--error';
      companyInput.focus();
      return;
    }

    const btn = document.getElementById('btn-import-submit');
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    els.importStatus.textContent = '';
    try {
      const payload = {
        title: titleInput.value.trim(),
        company: companyInput.value.trim(),
        portal: els.importForm.elements.portal.value,
        location: els.importForm.elements.location.value.trim(),
        url: els.importForm.elements.url.value.trim(),
        description: els.importForm.elements.description.value.trim()
      };
      const res = await api('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
      els.importForm.reset();
      els.importStatus.className = 'form-status';
      els.importStatus.textContent = `Added ${res.job.title} (${res.job.matchScore}% match) to queue with a tailored packet.`;
      await loadState(false);
    } catch (err) {
      els.importStatus.className = 'form-status form-status--error';
      els.importStatus.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  });

  // Profile form
  els.profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-save-profile');
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    try {
      const fd = els.profileForm.elements;
      await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fd.fullName.value,
          primaryRole: fd.primaryRole.value,
          location: fd.location.value,
          email: fd.email.value,
          phone: fd.phone.value,
          portfolio: fd.portfolio.value,
          targetRoles: fd.targetRoles.value.split(',').map((s) => s.trim()).filter(Boolean),
          targetLocations: fd.targetLocations.value.split(',').map((s) => s.trim()).filter(Boolean),
          skills: fd.skills.value.split(',').map((s) => s.trim()).filter(Boolean)
        })
      });
      els.profileStatus.className = 'form-status';
      els.profileStatus.textContent = 'Profile saved and live openings re-scored.';
      await loadState(false);
    } catch (err) {
      els.profileStatus.className = 'form-status form-status--error';
      els.profileStatus.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  });

  // Rules form
  els.rulesForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-save-rules');
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    try {
      const fd = els.rulesForm.elements;
      await api('/api/rules', {
        method: 'PUT',
        body: JSON.stringify({
          autoQueueEnabled: fd.autoQueueEnabled.checked,
          minMatchScore: Number(fd.minMatchScore.value || 45),
          autoScanMinutes: Number(fd.autoScanMinutes.value || 30),
          excludedKeywords: fd.excludedKeywords.value.split(',').map((s) => s.trim()).filter(Boolean),
          applyWebhookUrl: fd.applyWebhookUrl.value.trim(),
          adzunaAppId: fd.adzunaAppId.value.trim(),
          adzunaAppKey: fd.adzunaAppKey.value.trim()
        })
      });
      els.rulesStatus.className = 'form-status';
      els.rulesStatus.textContent = 'Auto-apply rules saved.';
      await loadState(false);
    } catch (err) {
      els.rulesStatus.className = 'form-status form-status--error';
      els.rulesStatus.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  });

  readUrlParams();
  setView(state.view);
  loadState(true);
})();
