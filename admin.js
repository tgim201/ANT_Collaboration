/**
 * admin.js — 관리자 화면(admin.html) 전용 로직
 * 1단계: 인터뷰 관리 · 2단계: 익명화 도우미 · 3단계: 검토/사전/코드북/이력
 * 4단계: 백업과 복원 · 5단계: 공개용 public.json 내보내기
 */
(function () {
  'use strict';

  const S = window.ANTShared;

  // ============================================================================
  // 1. 상태 및 데이터 마이그레이션 (기존 ant_qual_workspace_v3 기록 완벽 보존)
  // ============================================================================
  let workspace = {
    version: 4,
    ttlText: S.DEFAULT_TTL_CONTENT,
    customActors: [],
    dictionary: JSON.parse(JSON.stringify(S.DEFAULT_DICTIONARY)),
    codebook: JSON.parse(JSON.stringify(S.DEFAULT_CODEBOOK)),
    interviews: [],
    history: [],
    activeInterviewId: null,
    lastBackupAt: null,
    changesSinceBackup: 0
  };

  let baseActors = [];
  let activeAdminTab = 'list';
  let activeToolsTab = 'dict';
  let activeResultTab = 'map';
  let showTrashView = false;
  let reviewFilter = 'all';
  let focusedSentenceIdx = 0;
  let showAllActorsOnMap = false;
  let selectedMapActorId = null;
  let adminMapZoom = null;
  let pendingImportPayload = null;
  let autosaveTimer = null;

  function getNextPseudonymId(interviewsList) {
    let maxNum = 0;
    (interviewsList || []).forEach((it) => {
      const m = String(it.pseudonymId || '').match(/^T(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return 'T' + String(maxNum + 1).padStart(2, '0');
  }

  function migrateInterview(raw, existingList) {
    const it = raw && typeof raw === 'object' ? { ...raw } : {};
    if (!it.id) it.id = S.generateId('intv');
    if (!it.pseudonymId) {
      it.pseudonymId = getNextPseudonymId(existingList || workspace.interviews);
    }
    if (!it.speaker) it.speaker = it.pseudonymId;
    if (!it.schoolLevel) it.schoolLevel = '중학교';
    if (!it.career) it.career = '미입력';
    if (!it.employment) it.employment = '미입력';
    if (!it.region) it.region = '미입력';
    if (typeof it.interviewDate !== 'string') it.interviewDate = '';
    if (typeof it.consentResearch !== 'boolean') it.consentResearch = false;
    if (typeof it.consentQuote !== 'boolean') it.consentQuote = false;
    if (typeof it.memo !== 'string') it.memo = '';
    if (typeof it.anonymizedChecked !== 'boolean') it.anonymizedChecked = false;
    if (!S.INTERVIEW_STATUSES.includes(it.status)) it.status = '입력됨';
    if (typeof it.deletedAt === 'undefined') it.deletedAt = null;
    if (typeof it.transcript !== 'string') it.transcript = '';
    if (!Array.isArray(it.sentences)) it.sentences = [];
    if (!Array.isArray(it.codes)) it.codes = [];
    it.codes = it.codes.map((c) => ({
      id: c.id || S.generateId('code'),
      sentenceId: c.sentenceId || '',
      quote: String(c.quote || ''),
      actorId: c.actorId || 'TeacherLibrarian',
      direction: S.DIRECTIONS.includes(c.direction) ? c.direction : '판단 보류',
      systemLayer: S.SYSTEM_LAYERS[c.systemLayer] ? c.systemLayer : 'Microsystem',
      memo: String(c.memo || ''),
      status: ['suggested', 'approved', 'excluded', 'deferred'].includes(c.status) ? c.status : 'suggested',
      needsReview: Boolean(c.needsReview),
      reviewReason: String(c.reviewReason || ''),
      matchedTerm: String(c.matchedTerm || ''),
      publishQuote: Boolean(c.publishQuote),
      isNewFromDict: Boolean(c.isNewFromDict)
    }));
    if (!it.actorJudgments || typeof it.actorJudgments !== 'object') it.actorJudgments = {};
    if (!it.translationLinks || typeof it.translationLinks !== 'object') {
      it.translationLinks = {
        problematization: { codeIds: [], memo: '' },
        interessement: { codeIds: [], memo: '' },
        enrolment: { codeIds: [], memo: '' },
        mobilization: { codeIds: [], memo: '' }
      };
    }
    if (!it.updatedAt) it.updatedAt = new Date().toISOString();
    return it;
  }

  function loadWorkspaceFromStorage() {
    try {
      const raw = localStorage.getItem(S.STORAGE_KEY_WORKSPACE);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const rawTtl = typeof parsed.ttlText === 'string' && parsed.ttlText.trim() ? parsed.ttlText : '';
      workspace.ttlText = !rawTtl || S.isLegacyDefaultTTL(rawTtl) ? S.DEFAULT_TTL_CONTENT : rawTtl;
      workspace.customActors = Array.isArray(parsed.customActors) ? parsed.customActors : [];
      workspace.dictionary =
        Array.isArray(parsed.dictionary) && parsed.dictionary.length > 0
          ? parsed.dictionary
          : JSON.parse(JSON.stringify(S.DEFAULT_DICTIONARY));
      workspace.codebook =
        Array.isArray(parsed.codebook) && parsed.codebook.length > 0
          ? parsed.codebook
          : JSON.parse(JSON.stringify(S.DEFAULT_CODEBOOK));

      const migratedList = [];
      if (Array.isArray(parsed.interviews)) {
        parsed.interviews.forEach((rawIt) => {
          migratedList.push(migrateInterview(rawIt, migratedList));
        });
      }
      workspace.interviews = migratedList;
      workspace.history = Array.isArray(parsed.history) ? parsed.history : [];
      workspace.activeInterviewId = parsed.activeInterviewId || null;
      workspace.lastBackupAt = parsed.lastBackupAt || null;
      workspace.changesSinceBackup = typeof parsed.changesSinceBackup === 'number' ? parsed.changesSinceBackup : 0;
    } catch (e) {
      showSaveError('브라우저에 저장된 데이터를 읽는 중 오류가 발생했습니다. JSON 백업에서 복원해 주세요.');
    }
  }

  function showSaveError(msg) {
    const el = document.getElementById('save-error-banner');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function clearSaveError() {
    const el = document.getElementById('save-error-banner');
    if (!el) return;
    el.classList.add('hidden');
    el.textContent = '';
  }

  function persistWorkspace(countChange = true) {
    if (countChange) {
      workspace.changesSinceBackup = (workspace.changesSinceBackup || 0) + 1;
    }
    try {
      // 저장 용량 보호를 위해 히스토리는 최근 25건으로 제한
      if (workspace.history.length > 25) {
        workspace.history = workspace.history.slice(0, 25);
      }
      localStorage.setItem(S.STORAGE_KEY_WORKSPACE, JSON.stringify(workspace));
      clearSaveError();
      const stEl = document.getElementById('autosave-status');
      if (stEl) {
        stEl.textContent = `자동 저장됨 (${new Date().toLocaleTimeString('ko-KR')})`;
      }
      updateBackupAlertBanner();
      if (countChange) {
        scheduleAdminCloudAutoUpload();
      }
      return true;
    } catch (err) {
      showSaveError('저장에 실패했습니다(브라우저 저장 용량 초과 또는 차단). 지금 즉시 [6. 백업 · 공개 내보내기]에서 JSON 파일로 백업해 주세요.');
      const stEl = document.getElementById('autosave-status');
      if (stEl) stEl.textContent = '저장 실패';
      return false;
    }
  }

  function getAllActors() {
    return [...baseActors, ...workspace.customActors];
  }

  function getActorById(actorId) {
    const all = getAllActors();
    const resolvedId = S.resolveActorId(actorId, all);
    return all.find((a) => a.id === resolvedId) || all.find((a) => a.id === actorId) || null;
  }

  function getDisplayCodeView(c) {
    const all = getAllActors();
    return {
      ...c,
      actorId: S.resolveActorId(c.actorId, all),
      systemLayer: S.resolveDisplaySystemLayer(c.actorId, c.systemLayer, all)
    };
  }

  function getActiveInterview() {
    if (!workspace.activeInterviewId) return null;
    const found = workspace.interviews.find((i) => i.id === workspace.activeInterviewId && !i.deletedAt);
    return found || null;
  }

  function getApprovedCodes(intv) {
    return (intv && Array.isArray(intv.codes) ? intv.codes : []).filter((c) => c.status === 'approved');
  }

  // ============================================================================
  // 2. 변경 이력 및 되돌리기 (Undo)
  // ============================================================================
  function createUndoSnapshot() {
    return JSON.stringify({
      interviews: workspace.interviews,
      dictionary: workspace.dictionary,
      codebook: workspace.codebook,
      customActors: workspace.customActors,
      activeInterviewId: workspace.activeInterviewId
    });
  }

  function recordHistory(target, action, prevValue, nextValue, snapshotBefore) {
    workspace.history.unshift({
      id: S.generateId('hist'),
      timestamp: new Date().toLocaleString('ko-KR'),
      target: String(target || ''),
      action: String(action || ''),
      prevValue: String(prevValue == null ? '' : prevValue).slice(0, 120),
      nextValue: String(nextValue == null ? '' : nextValue).slice(0, 120),
      snapshot: snapshotBefore
    });
    if (workspace.history.length > 25) {
      workspace.history = workspace.history.slice(0, 25);
    }
    updateUndoHeaderButton();
  }

  function updateUndoHeaderButton() {
    const btn = document.getElementById('btn-undo-header');
    if (!btn) return;
    btn.textContent = `되돌리기 (${workspace.history.length})`;
    btn.disabled = workspace.history.length === 0;
  }

  function undoLastChange() {
    if (workspace.history.length === 0) {
      S.showToast('되돌릴 변경 이력이 없습니다.');
      return;
    }
    const latest = workspace.history.shift();
    if (latest && latest.snapshot) {
      try {
        const restored = JSON.parse(latest.snapshot);
        workspace.interviews = restored.interviews || [];
        workspace.dictionary = restored.dictionary || workspace.dictionary;
        workspace.codebook = restored.codebook || workspace.codebook;
        workspace.customActors = restored.customActors || workspace.customActors;
        workspace.activeInterviewId = restored.activeInterviewId || null;
        persistWorkspace(true);
        refreshAllUI();
        S.showToast(`되돌리기 완료: ${latest.target} (${latest.action})`);
      } catch (e) {
        S.showToast('이전 상태를 복원하는 중 오류가 발생했습니다.');
      }
    }
  }

  // ============================================================================
  // 3. 백업 알림 배너 (7일 경과 또는 변경 10건 이상)
  // ============================================================================
  function updateBackupAlertBanner() {
    const headerSpan = document.getElementById('header-last-backup');
    const banner = document.getElementById('backup-alert-banner');
    const bannerText = document.getElementById('backup-alert-text');

    const lastStr = workspace.lastBackupAt
      ? `마지막 백업: ${new Date(workspace.lastBackupAt).toLocaleString('ko-KR')}`
      : '마지막 백업: 기록 없음';
    if (headerSpan) headerSpan.textContent = lastStr;

    if (!banner || !bannerText) return;
    const activeCount = workspace.interviews.filter((i) => !i.deletedAt).length;
    if (activeCount === 0) {
      banner.classList.add('hidden');
      return;
    }

    let needBackupReason = '';
    if (!workspace.lastBackupAt && workspace.changesSinceBackup >= 5) {
      needBackupReason = `아직 JSON 백업을 하지 않았으며 변경이 ${workspace.changesSinceBackup}건 쌓였습니다.`;
    } else if (workspace.lastBackupAt) {
      const diffDays = (Date.now() - new Date(workspace.lastBackupAt).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays >= 7) {
        needBackupReason = `마지막 백업으로부터 ${Math.floor(diffDays)}일이 지났습니다. 파일로 백업해 주세요.`;
      } else if (workspace.changesSinceBackup >= 10) {
        needBackupReason = `마지막 백업 이후 변경이 ${workspace.changesSinceBackup}건 쌓였습니다. 파일로 백업해 주세요.`;
      }
    }

    if (needBackupReason) {
      bannerText.textContent = needBackupReason;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  // ============================================================================
  // 4. 탭 전환 및 상단 현재 인터뷰 바
  // ============================================================================
  function switchAdminTab(tabName) {
    activeAdminTab = tabName;
    ['list', 'edit', 'review', 'tools', 'results', 'export'].forEach((t) => {
      const panel = document.getElementById(`admin-panel-${t}`);
      const btn = document.getElementById(`admin-tab-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tabName);
      if (btn) btn.classList.toggle('active', t === tabName);
    });

    renderActiveInterviewBar();

    if (tabName === 'list') renderInterviewList();
    if (tabName === 'edit') renderEditAndAnonymizePanel();
    if (tabName === 'review') renderReviewPanel();
    if (tabName === 'tools') renderToolsPanel();
    if (tabName === 'results') renderResultsPanel();
    if (tabName === 'export') renderExportAndBackupPanel();
  }

  function renderActiveInterviewBar() {
    const bar = document.getElementById('active-interview-bar');
    const info = document.getElementById('active-interview-info');
    const statusSel = document.getElementById('quick-status-select');
    const intv = getActiveInterview();

    if (!bar || !info) return;
    if (!intv || activeAdminTab === 'list') {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    const prog = getInterviewProgress(intv);
    info.innerHTML = `
      <strong>현재 작업 인터뷰: ${S.escapeHtml(intv.pseudonymId)}</strong>
      (${S.escapeHtml(intv.schoolLevel)} · ${S.escapeHtml(intv.employment)}) ·
      익명화 확인: <strong>${intv.anonymizedChecked ? '완료' : '미확인'}</strong> ·
      검토 진행률: <strong>${prog.percent}%</strong> (${prog.reviewed}/${prog.total})
    `;
    if (statusSel) statusSel.value = intv.status;
  }

  function getInterviewProgress(intv) {
    const codes = intv && Array.isArray(intv.codes) ? intv.codes : [];
    const total = codes.length;
    const reviewed = codes.filter((c) => c.status === 'approved' || c.status === 'excluded').length;
    const needsReview = codes.filter((c) => c.status === 'suggested' && c.needsReview).length;
    const percent = total === 0 ? 0 : Math.round((reviewed / total) * 100);
    return { total, reviewed, needsReview, percent };
  }

  function changeActiveInterviewStatus(nextStatus) {
    const intv = getActiveInterview();
    if (!intv) return;
    if (nextStatus !== '입력됨' && !intv.anonymizedChecked) {
      S.showToast('익명화 확인에 체크해야 다음 상태로 넘어갈 수 있습니다.');
      renderActiveInterviewBar();
      return;
    }
    const snap = createUndoSnapshot();
    const prev = intv.status;
    intv.status = nextStatus;
    intv.updatedAt = new Date().toISOString();
    recordHistory(intv.pseudonymId, '상태 변경', prev, nextStatus, snap);
    persistWorkspace(true);
    refreshAllUI();
    if (nextStatus === '확정') {
      autoUploadActiveAndPublic(false);
    } else {
      S.showToast(`${intv.pseudonymId} 상태를 '${nextStatus}'(으)로 변경했습니다.`);
    }
  }

  // ============================================================================
  // 5. 1단계: 인터뷰 목록 관리 (추가 · 수정 · 복제 · 삭제 · 휴지통 · 다중 txt)
  // ============================================================================
  function createNewInterview() {
    const snap = createUndoSnapshot();
    const newId = getNextPseudonymId(workspace.interviews);
    const created = migrateInterview(
      {
        id: S.generateId('intv'),
        pseudonymId: newId,
        speaker: newId,
        schoolLevel: '중학교',
        interviewDate: new Date().toISOString().slice(0, 10),
        status: '입력됨'
      },
      workspace.interviews
    );
    workspace.interviews.unshift(created);
    workspace.activeInterviewId = created.id;
    recordHistory(created.pseudonymId, '인터뷰 추가', '-', created.pseudonymId, snap);
    persistWorkspace(true);
    switchAdminTab('edit');
    S.showToast(`새 인터뷰 ${created.pseudonymId}를 추가했습니다.`);
  }

  function openInterview(interviewId, targetTab = 'edit') {
    const found = workspace.interviews.find((i) => i.id === interviewId && !i.deletedAt);
    if (!found) return;
    workspace.activeInterviewId = found.id;
    focusedSentenceIdx = 0;
    persistWorkspace(false);
    switchAdminTab(targetTab);
  }

  function duplicateInterview(interviewId) {
    const src = workspace.interviews.find((i) => i.id === interviewId && !i.deletedAt);
    if (!src) return;
    const snap = createUndoSnapshot();
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = S.generateId('intv');
    copy.pseudonymId = getNextPseudonymId(workspace.interviews);
    copy.speaker = copy.pseudonymId;
    copy.status = '입력됨';
    copy.anonymizedChecked = false;
    copy.deletedAt = null;
    copy.updatedAt = new Date().toISOString();
    copy.memo = src.memo ? `${src.memo} (복제본)` : `${src.pseudonymId} 복제본`;
    workspace.interviews.unshift(copy);
    recordHistory(copy.pseudonymId, '인터뷰 복제', src.pseudonymId, copy.pseudonymId, snap);
    persistWorkspace(true);
    renderInterviewList();
    S.showToast(`${src.pseudonymId}를 복제해 ${copy.pseudonymId}를 만들었습니다.`);
  }

  function moveToTrash(interviewId) {
    const target = workspace.interviews.find((i) => i.id === interviewId && !i.deletedAt);
    if (!target) return;
    const snap = createUndoSnapshot();
    target.deletedAt = new Date().toISOString();
    if (workspace.activeInterviewId === interviewId) {
      const nextActive = workspace.interviews.find((i) => !i.deletedAt);
      workspace.activeInterviewId = nextActive ? nextActive.id : null;
    }
    recordHistory(target.pseudonymId, '휴지통 이동', '보관 중', '휴지통', snap);
    persistWorkspace(true);
    renderInterviewList();
    S.showToast(`${target.pseudonymId}를 휴지통으로 옮겼습니다. 휴지통에서 복구할 수 있습니다.`);
  }

  function restoreFromTrash(interviewId) {
    const target = workspace.interviews.find((i) => i.id === interviewId && i.deletedAt);
    if (!target) return;
    const snap = createUndoSnapshot();
    target.deletedAt = null;
    target.updatedAt = new Date().toISOString();
    recordHistory(target.pseudonymId, '휴지통 복구', '휴지통', '보관 중', snap);
    persistWorkspace(true);
    renderInterviewList();
    S.showToast(`${target.pseudonymId}를 복구했습니다.`);
  }

  function permanentlyDeleteInterview(interviewId) {
    const target = workspace.interviews.find((i) => i.id === interviewId);
    if (!target) return;
    const snap = createUndoSnapshot();
    workspace.interviews = workspace.interviews.filter((i) => i.id !== interviewId);
    recordHistory(target.pseudonymId, '영구 삭제', target.pseudonymId, '삭제됨', snap);
    persistWorkspace(true);
    renderInterviewList();
    S.showToast(`${target.pseudonymId}를 영구 삭제했습니다.`);
  }

  function setTrashView(isTrash) {
    showTrashView = Boolean(isTrash);
    document.getElementById('trash-tab-active').classList.toggle('active', !showTrashView);
    document.getElementById('trash-tab-deleted').classList.toggle('active', showTrashView);
    renderInterviewList();
  }

  function handleMultiTxtUpload(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const snap = createUndoSnapshot();
    let loaded = 0;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = String(e.target.result || '');
        const newId = getNextPseudonymId(workspace.interviews);
        const created = migrateInterview(
          {
            id: S.generateId('intv'),
            pseudonymId: newId,
            speaker: newId,
            memo: `불러온 파일: ${file.name}`,
            interviewDate: new Date().toISOString().slice(0, 10),
            transcript: text,
            status: '입력됨'
          },
          workspace.interviews
        );
        workspace.interviews.unshift(created);
        loaded += 1;
        if (loaded === files.length) {
          workspace.activeInterviewId = created.id;
          recordHistory('일괄 불러오기', `txt ${files.length}건 추가`, '-', `${files.length}건`, snap);
          persistWorkspace(true);
          renderInterviewList();
          S.showToast(`txt 파일 ${files.length}건을 불러왔습니다. 각 인터뷰에서 익명화를 확인해 주세요.`);
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    event.target.value = '';
  }

  function renderInterviewList() {
    const activeAll = workspace.interviews.filter((i) => !i.deletedAt);
    const trashAll = workspace.interviews.filter((i) => Boolean(i.deletedAt));

    const cntActive = document.getElementById('count-active-interviews');
    const cntTrash = document.getElementById('count-trash-interviews');
    if (cntActive) cntActive.textContent = String(activeAll.length);
    if (cntTrash) cntTrash.textContent = String(trashAll.length);

    const wrap = document.getElementById('interview-list-wrap');
    if (!wrap) return;

    const query = (document.getElementById('list-search')?.value || '').trim().toLowerCase();
    const fStatus = document.getElementById('list-filter-status')?.value || 'ALL';
    const fSchool = document.getElementById('list-filter-school')?.value || 'ALL';
    const fConsent = document.getElementById('list-filter-consent')?.value || 'ALL';
    const sortMode = document.getElementById('list-sort')?.value || 'updatedDesc';

    let items = (showTrashView ? trashAll : activeAll).filter((it) => {
      if (fStatus !== 'ALL' && it.status !== fStatus) return false;
      if (fSchool !== 'ALL' && it.schoolLevel !== fSchool) return false;
      if (fConsent === 'RESEARCH_YES' && !it.consentResearch) return false;
      if (fConsent === 'RESEARCH_NO' && it.consentResearch) return false;
      if (fConsent === 'QUOTE_YES' && !it.consentQuote) return false;
      if (query) {
        const hay = `${it.pseudonymId} ${it.memo} ${it.transcript} ${it.schoolLevel}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const statusOrder = { 입력됨: 1, '익명화 완료': 2, '검토 중': 3, 확정: 4 };
    items.sort((a, b) => {
      if (sortMode === 'idAsc') return String(a.pseudonymId).localeCompare(String(b.pseudonymId), 'ko');
      if (sortMode === 'dateDesc') return String(b.interviewDate || '').localeCompare(String(a.interviewDate || ''));
      if (sortMode === 'statusAsc') return (statusOrder[a.status] || 9) - (statusOrder[b.status] || 9);
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });

    if (items.length === 0) {
      wrap.innerHTML = `<div class="empty-suggestion" style="margin: 12px;">${
        showTrashView ? '휴지통이 비어 있습니다.' : '표시할 인터뷰가 없습니다. [새 인터뷰 추가] 또는 [txt 파일 여러 개 불러오기]로 시작하세요.'
      }</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>가명 ID</th>
            <th>상태</th>
            <th>학교급 / 속성</th>
            <th>면담일</th>
            <th>동의 · 익명화</th>
            <th>검토 진행률</th>
            <th>메모</th>
            <th>작업</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((it) => {
              const prog = getInterviewProgress(it);
              const approvedN = getApprovedCodes(it).length;
              const statusBadge =
                it.status === '확정'
                  ? 'badge-approved'
                  : it.status === '검토 중'
                  ? 'badge-help'
                  : it.status === '익명화 완료'
                  ? 'badge-new'
                  : 'badge-hold';

              const actionsHtml = showTrashView
                ? `
                  <button type="button" class="btn btn-sm btn-approve" onclick="restoreFromTrash('${S.escapeHtml(it.id)}')">복구</button>
                  <button type="button" class="btn btn-sm btn-danger" onclick="permanentlyDeleteInterview('${S.escapeHtml(it.id)}')">영구 삭제</button>
                `
                : `
                  <button type="button" class="btn btn-sm" onclick="openInterview('${S.escapeHtml(it.id)}', 'edit')">수정</button>
                  <button type="button" class="btn btn-sm" onclick="openInterview('${S.escapeHtml(it.id)}', 'review')">검토</button>
                  <button type="button" class="btn btn-sm" onclick="duplicateInterview('${S.escapeHtml(it.id)}')">복제</button>
                  <button type="button" class="btn btn-sm btn-danger" onclick="moveToTrash('${S.escapeHtml(it.id)}')">삭제</button>
                `;

              return `
                <tr>
                  <td><strong>${S.escapeHtml(it.pseudonymId)}</strong></td>
                  <td><span class="badge ${statusBadge}">${S.escapeHtml(it.status)}</span></td>
                  <td>
                    ${S.escapeHtml(it.schoolLevel)}<br />
                    <span style="font-size: 0.82rem; color: var(--text-muted);">${S.escapeHtml(it.employment)} · ${S.escapeHtml(it.career)} · ${S.escapeHtml(it.region)}</span>
                  </td>
                  <td>${S.escapeHtml(it.interviewDate || '-')}</td>
                  <td style="font-size: 0.84rem;">
                    참여동의: <strong>${it.consentResearch ? '예' : '아니오'}</strong><br />
                    인용공개: <strong>${it.consentQuote ? '예' : '아니오'}</strong><br />
                    익명확인: <strong>${it.anonymizedChecked ? '완료' : '미확인'}</strong>
                  </td>
                  <td>
                    <div style="font-size: 0.84rem; margin-bottom: 4px;">
                      ${prog.percent}% (승인 ${approvedN} / 전체 ${prog.total}${prog.needsReview > 0 ? `, 확인필요 ${prog.needsReview}` : ''})
                    </div>
                    <div class="progress-track"><div class="progress-fill" style="width: ${prog.percent}%;"></div></div>
                  </td>
                  <td style="max-width: 190px; word-break: break-word;">${S.escapeHtml(it.memo || '-')}</td>
                  <td style="white-space: nowrap;">${actionsHtml}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  // ============================================================================
  // 6. 2단계: 작성 · 익명화 도우미 (자동 치환 금지 · 선택 가리기 · 체크 게이트)
  // ============================================================================
  function ensureActiveInterviewOrCreate() {
    let intv = getActiveInterview();
    if (!intv) {
      const first = workspace.interviews.find((i) => !i.deletedAt);
      if (first) {
        workspace.activeInterviewId = first.id;
        intv = first;
      } else {
        createNewInterview();
        intv = getActiveInterview();
      }
    }
    return intv;
  }

  function renderEditAndAnonymizePanel() {
    const intv = ensureActiveInterviewOrCreate();
    if (!intv) return;

    document.getElementById('edit-pseudonym').value = intv.pseudonymId || '';
    document.getElementById('edit-school').value = intv.schoolLevel || '중학교';
    document.getElementById('edit-career').value = intv.career || '미입력';
    document.getElementById('edit-employment').value = intv.employment || '미입력';
    document.getElementById('edit-region').value = intv.region || '미입력';
    document.getElementById('edit-date').value = intv.interviewDate || '';
    document.getElementById('edit-consent-research').checked = Boolean(intv.consentResearch);
    document.getElementById('edit-consent-quote').checked = Boolean(intv.consentQuote);
    document.getElementById('edit-memo').value = intv.memo || '';
    document.getElementById('edit-transcript').value = intv.transcript || '';
    document.getElementById('edit-anonymized-checked').checked = Boolean(intv.anonymizedChecked);

    renderActiveInterviewBar();
    renderPiiHelper(intv.transcript);
  }

  function scheduleAutosave() {
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      persistWorkspace(true);
    }, 300);
  }

  function onEditFieldChange(field, value) {
    const intv = getActiveInterview();
    if (!intv) return;
    intv[field] = value;
    if (field === 'pseudonymId') intv.speaker = value;
    intv.updatedAt = new Date().toISOString();
    renderActiveInterviewBar();
    scheduleAutosave();
  }

  function onEditTranscriptInput(value) {
    const intv = getActiveInterview();
    if (!intv) return;
    intv.transcript = value;
    intv.updatedAt = new Date().toISOString();
    renderPiiHelper(value);
    scheduleAutosave();
  }

  function onAnonymizedCheckChange(checked) {
    const intv = getActiveInterview();
    if (!intv) return;
    const snap = createUndoSnapshot();
    const prev = intv.anonymizedChecked;
    intv.anonymizedChecked = Boolean(checked);
    if (!checked && intv.status !== '입력됨') {
      intv.status = '입력됨';
    }
    intv.updatedAt = new Date().toISOString();
    recordHistory(intv.pseudonymId, '익명화 확인 체크', prev ? '완료' : '미확인', checked ? '완료' : '미확인', snap);
    persistWorkspace(true);
    renderActiveInterviewBar();
  }

  function getDefaultMaskPlaceholder(type, index) {
    if (type === 'phone') return '[연락처]';
    if (type === 'email') return '[이메일]';
    if (type === 'school') return `[학교명${index}]`;
    if (type === 'region') return `[지역명${index}]`;
    return `[이름${index}]`;
  }

  function renderPiiHelper(text) {
    const previewBox = document.getElementById('pii-preview-box');
    const listBox = document.getElementById('pii-candidates-list');
    if (!previewBox || !listBox) return;

    const str = String(text || '');
    if (!str.trim()) {
      previewBox.innerHTML = `<span style="color: var(--text-muted);">원문을 입력하면 식별 정보로 보이는 부분이 강조 표시됩니다.</span>`;
      listBox.innerHTML = `<div class="empty-suggestion">탐지된 후보가 없습니다.</div>`;
      return;
    }

    const spans = S.detectPiiCandidates(str);
    previewBox.innerHTML = S.buildHighlightedPiiHtml(str, spans);

    if (spans.length === 0) {
      listBox.innerHTML = `<div class="empty-suggestion">자동 탐지된 항목이 없습니다. 자동 탐지가 놓친 고유명사가 없는지 원문을 직접 확인해 주세요.</div>`;
      return;
    }

    // 중복 표현 묶어서 관리자가 개별 확인 후 바꾸기 가능하게 표시
    const uniqueMap = new Map();
    spans.forEach((sp) => {
      const key = `${sp.type}::${sp.value}`;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, { type: sp.type, label: sp.label, value: sp.value, count: 1 });
      } else {
        uniqueMap.get(key).count += 1;
      }
    });

    const typeCounters = {};
    const rows = Array.from(uniqueMap.values()).map((item, idx) => {
      typeCounters[item.type] = (typeCounters[item.type] || 0) + 1;
      const suggestedMask = getDefaultMaskPlaceholder(item.type, typeCounters[item.type]);
      const inputId = `pii-mask-input-${idx}`;
      return `
        <div class="pii-item-row">
          <span class="badge badge-review">${S.escapeHtml(item.label)}</span>
          <strong>${S.escapeHtml(item.value)}</strong>
          <span style="font-size: 0.84rem; color: var(--text-muted);">(${item.count}회)</span>
          <span style="font-size: 0.84rem;">→</span>
          <input id="${inputId}" type="text" class="text-input" style="max-width: 170px; padding: 5px 8px; font-size: 0.88rem;" value="${S.escapeHtml(suggestedMask)}" />
          <button type="button" class="btn btn-sm" onclick="applySinglePiiReplace('${S.escapeHtml(item.value).replace(/'/g, "\\'")}', '${inputId}')">확인 후 바꾸기</button>
        </div>
      `;
    });

    listBox.innerHTML = rows.join('');
  }

  function applySinglePiiReplace(targetText, maskInputId) {
    const intv = getActiveInterview();
    const maskInput = document.getElementById(maskInputId);
    if (!intv || !maskInput) return;
    const replacement = maskInput.value;
    const orig = intv.transcript || '';
    if (!orig.includes(targetText)) return;

    const snap = createUndoSnapshot();
    intv.transcript = orig.split(targetText).join(replacement);
    intv.updatedAt = new Date().toISOString();
    document.getElementById('edit-transcript').value = intv.transcript;
    recordHistory(intv.pseudonymId, '익명화 치환', targetText, replacement, snap);
    persistWorkspace(true);
    renderPiiHelper(intv.transcript);
    S.showToast(`'${targetText}'을(를) '${replacement}'(으)로 바꾸었습니다.`);
  }

  function maskSelectedTranscriptRange() {
    const intv = getActiveInterview();
    const ta = document.getElementById('edit-transcript');
    const rep = document.getElementById('mask-selection-replacement').value || '[가림]';
    if (!intv || !ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (start === end) {
      S.showToast('원문 입력칸에서 가릴 글자를 마우스로 드래그해 선택한 뒤 눌러주세요.');
      return;
    }
    const selectedText = ta.value.slice(start, end);
    const snap = createUndoSnapshot();
    const nextText = ta.value.slice(0, start) + rep + ta.value.slice(end);
    intv.transcript = nextText;
    intv.updatedAt = new Date().toISOString();
    ta.value = nextText;
    recordHistory(intv.pseudonymId, '선택 영역 직접 가리기', selectedText, rep, snap);
    persistWorkspace(true);
    renderPiiHelper(nextText);
    S.showToast('선택한 부분을 가렸습니다.');
  }

  function replaceAllInTranscript() {
    const intv = getActiveInterview();
    const findVal = document.getElementById('anon-find-text').value;
    const repVal = document.getElementById('anon-replace-text').value;
    if (!intv || !findVal) {
      S.showToast('찾을 실명이나 학교명을 입력해 주세요.');
      return;
    }
    const parts = (intv.transcript || '').split(findVal);
    if (parts.length <= 1) {
      S.showToast('본문에서 해당 표현을 찾지 못했습니다.');
      return;
    }
    const snap = createUndoSnapshot();
    intv.transcript = parts.join(repVal);
    intv.updatedAt = new Date().toISOString();
    document.getElementById('edit-transcript').value = intv.transcript;
    document.getElementById('anon-find-text').value = '';
    recordHistory(intv.pseudonymId, '일괄 익명화 치환', findVal, repVal, snap);
    persistWorkspace(true);
    renderPiiHelper(intv.transcript);
    S.showToast(`${parts.length - 1}곳을 바꾸었습니다.`);
  }

  function markAnonymizedComplete() {
    const intv = getActiveInterview();
    if (!intv) return;
    if (!intv.anonymizedChecked) {
      S.showToast('먼저 아래 [필수 확인] 익명화 확인 체크박스에 체크해 주세요.');
      return;
    }
    changeActiveInterviewStatus('익명화 완료');
  }

  function proceedToSentenceReview() {
    const intv = getActiveInterview();
    if (!intv) return;
    if (!intv.transcript.trim()) {
      S.showToast('인터뷰 원문을 먼저 입력해 주세요.');
      return;
    }
    if (!intv.anonymizedChecked) {
      S.showToast('익명화 확인에 체크해야 검토 단계로 넘어갈 수 있습니다.');
      return;
    }

    const snap = createUndoSnapshot();
    syncSentencesAndInitialSuggestions(intv);
    if (intv.status === '입력됨' || intv.status === '익명화 완료') {
      intv.status = '검토 중';
    }
    intv.updatedAt = new Date().toISOString();
    recordHistory(intv.pseudonymId, '문장 검토 시작', '-', `문장 ${intv.sentences.length}개`, snap);
    persistWorkspace(true);
    switchAdminTab('review');
  }

  // ============================================================================
  // 7. 3단계: 문장 검토 (제안/승인/수정/제외/보류 · 단축키 · 사전 새 제안)
  // ============================================================================
  function suggestCodesForSentence(sentenceObj, isFromDictUpdate = false) {
    return S.suggestCodesForSentence(sentenceObj, getAllActors(), workspace.dictionary, {
      isFromDictUpdate: Boolean(isFromDictUpdate),
      idPrefix: 'code'
    });
  }

  function syncSentencesAndInitialSuggestions(intv) {
    const prevCombined = (intv.sentences || []).map((s) => s.text).join('\n');
    const nextSentences = S.splitSentences(intv.transcript);
    const nextCombined = nextSentences.map((s) => s.text).join('\n');

    if (intv.sentences.length === 0 || prevCombined !== nextCombined) {
      intv.sentences = nextSentences;
      const allProps = [];
      nextSentences.forEach((sObj) => {
        allProps.push(...suggestCodesForSentence(sObj, false));
      });
      intv.codes = allProps;
    }
  }

  // 사전 변경 시: 기존 승인/제외/보류 코드는 절대 변경하지 않고, 새 제안만 별도 표시
  function rescanInterviewForNewSuggestions(intv) {
    if (!intv || !intv.sentences || intv.sentences.length === 0) return 0;
    let addedCount = 0;
    intv.sentences.forEach((sObj) => {
      const freshProposals = suggestCodesForSentence(sObj, true);
      freshProposals.forEach((prop) => {
        const exists = intv.codes.some((c) => c.sentenceId === sObj.id && c.actorId === prop.actorId);
        if (!exists) {
          intv.codes.push(prop);
          addedCount += 1;
        }
      });
    });
    return addedCount;
  }

  function rescanWithCurrentDictionary() {
    const intv = getActiveInterview();
    if (!intv) return;
    const snap = createUndoSnapshot();
    const added = rescanInterviewForNewSuggestions(intv);
    if (added > 0) {
      recordHistory(intv.pseudonymId, '사전 변경 새 제안 추가', '-', `${added}건 추가`, snap);
      persistWorkspace(true);
      reviewFilter = 'newDict';
      renderReviewPanel();
      S.showToast(`기존 승인 코드는 유지하고, 새 제안 ${added}건을 추가했습니다.`);
    } else {
      S.showToast('새로 추가할 제안이 없습니다. 기존 승인 코드는 그대로 유지됩니다.');
    }
  }

  function rescanAllInterviewsWithDictionary() {
    const snap = createUndoSnapshot();
    let totalAdded = 0;
    workspace.interviews
      .filter((i) => !i.deletedAt && i.sentences.length > 0)
      .forEach((intv) => {
        totalAdded += rescanInterviewForNewSuggestions(intv);
      });
    if (totalAdded > 0) {
      recordHistory('전체 인터뷰', '사전 변경 새 제안 일괄 추가', '-', `${totalAdded}건 추가`, snap);
      persistWorkspace(true);
      S.showToast(`기존 승인 코드는 그대로 두고 전체 인터뷰에 새 제안 ${totalAdded}건을 추가했습니다.`);
    } else {
      S.showToast('새로 추가할 제안이 없습니다.');
    }
  }

  function setReviewFilter(mode) {
    reviewFilter = mode;
    ['all', 'needsReview', 'pending', 'newDict', 'approved', 'deferred', 'excluded'].forEach((m) => {
      const btn = document.getElementById(`rev-filter-${m}`);
      if (btn) btn.classList.toggle('active', m === mode);
    });
    renderReviewPanel();
  }

  function renderReviewPanel() {
    const intv = ensureActiveInterviewOrCreate();
    if (!intv) return;
    if (intv.sentences.length === 0 && intv.transcript.trim()) {
      syncSentencesAndInitialSuggestions(intv);
    }

    renderActiveInterviewBar();

    const progBox = document.getElementById('review-progress-box');
    const listEl = document.getElementById('review-sentences-list');
    if (!progBox || !listEl) return;

    const prog = getInterviewProgress(intv);
    const approvedCnt = intv.codes.filter((c) => c.status === 'approved').length;
    const excludedCnt = intv.codes.filter((c) => c.status === 'excluded').length;
    const deferredCnt = intv.codes.filter((c) => c.status === 'deferred').length;
    const newDictCnt = intv.codes.filter((c) => c.status === 'suggested' && c.isNewFromDict).length;

    progBox.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-bottom: 6px;">
        <strong>${S.escapeHtml(intv.pseudonymId)} 검토 진행률: ${prog.percent}% (${prog.reviewed}/${prog.total}건 완료)</strong>
        <span>승인 ${approvedCnt} · 제외 ${excludedCnt} · 보류 ${deferredCnt} · 확인필요 ${prog.needsReview} · 새제안 ${newDictCnt}</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width: ${prog.percent}%;"></div></div>
    `;

    if (intv.sentences.length === 0) {
      listEl.innerHTML = `<div class="empty-suggestion">분리된 문장이 없습니다. [2. 작성 · 익명화]에서 원문을 입력해 주세요.</div>`;
      return;
    }

    const actors = getAllActors();
    const actorOpts = (selId) =>
      actors
        .map(
          (a) =>
            `<option value="${S.escapeHtml(a.id)}" ${a.id === selId ? 'selected' : ''}>${S.escapeHtml(a.label)}</option>`
        )
        .join('');
    const layerOpts = (selLayer) =>
      Object.values(S.SYSTEM_LAYERS)
        .map(
          (l) =>
            `<option value="${S.escapeHtml(l.key)}" ${l.key === selLayer ? 'selected' : ''}>${S.escapeHtml(l.label)}</option>`
        )
        .join('');
    const dirOpts = (selDir) =>
      S.DIRECTIONS.map(
        (d) => `<option value="${S.escapeHtml(d)}" ${d === selDir ? 'selected' : ''}>${S.escapeHtml(d)}</option>`
      ).join('');

    const cards = [];
    intv.sentences.forEach((sObj, idx) => {
      const sCodes = intv.codes.filter((c) => c.sentenceId === sObj.id);
      const filteredCodes = sCodes.filter((c) => {
        if (reviewFilter === 'needsReview') return c.needsReview && c.status !== 'approved' && c.status !== 'excluded';
        if (reviewFilter === 'pending') return c.status === 'suggested';
        if (reviewFilter === 'newDict') return c.isNewFromDict && c.status === 'suggested';
        if (reviewFilter === 'approved') return c.status === 'approved';
        if (reviewFilter === 'deferred') return c.status === 'deferred';
        if (reviewFilter === 'excluded') return c.status === 'excluded';
        return true;
      });

      if (reviewFilter !== 'all' && filteredCodes.length === 0) return;

      let codesHtml = '';
      if (filteredCodes.length === 0) {
        codesHtml = `<div class="empty-suggestion">제안할 코드 없음</div>`;
      } else {
        codesHtml = filteredCodes
          .map((c) => {
            const stBadge =
              c.status === 'approved'
                ? '<span class="badge badge-approved">승인됨</span>'
                : c.status === 'excluded'
                ? '<span class="badge badge-hold">제외됨</span>'
                : c.status === 'deferred'
                ? '<span class="badge badge-review">보류됨</span>'
                : c.needsReview
                ? '<span class="badge badge-review">확인 필요</span>'
                : '<span class="badge badge-hold">제안</span>';

            const newBadge = c.isNewFromDict ? '<span class="badge badge-new">사전 새 제안</span>' : '';
            const statusCls = `status-${c.status} ${c.needsReview && c.status === 'suggested' ? 'needs-review' : ''}`;

            return `
              <div class="code-item ${statusCls}">
                <div class="code-item-top">
                  <div class="btn-group">
                    ${stBadge}
                    ${newBadge}
                    <span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span>
                    ${
                      c.matchedTerm
                        ? `<span style="font-size: 0.82rem; color: var(--text-muted);">감지: ${S.escapeHtml(c.matchedTerm)}</span>`
                        : '<span style="font-size: 0.82rem; color: var(--text-muted);">직접 추가</span>'
                    }
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-approve ${c.status === 'approved' ? 'is-active' : ''}" onclick="setCodeStatus('${S.escapeHtml(c.id)}', 'approved')">승인</button>
                    <button type="button" class="btn btn-sm btn-defer ${c.status === 'deferred' ? 'is-active' : ''}" onclick="setCodeStatus('${S.escapeHtml(c.id)}', 'deferred')">보류</button>
                    <button type="button" class="btn btn-sm btn-exclude ${c.status === 'excluded' ? 'is-active' : ''}" onclick="setCodeStatus('${S.escapeHtml(c.id)}', 'excluded')">제외</button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="deleteCodeItem('${S.escapeHtml(c.id)}')">삭제</button>
                  </div>
                </div>
                ${
                  c.needsReview && c.status === 'suggested'
                    ? `<div style="font-size: 0.86rem; color: var(--review-color); margin-bottom: 8px;">${S.escapeHtml(c.reviewReason)} — 문맥을 확인해 방향을 지정하세요.</div>`
                    : ''
                }
                <div class="code-item-fields">
                  <div class="form-field">
                    <label class="form-label">행위자</label>
                    <select class="select-input" style="padding: 6px 8px; font-size: 0.9rem;" onchange="updateCodeProperty('${S.escapeHtml(c.id)}', 'actorId', this.value)">${actorOpts(S.resolveActorId(c.actorId, actors))}</select>
                  </div>
                  <div class="form-field">
                    <label class="form-label">방향</label>
                    <select class="select-input" style="padding: 6px 8px; font-size: 0.9rem;" onchange="updateCodeProperty('${S.escapeHtml(c.id)}', 'direction', this.value)">${dirOpts(c.direction)}</select>
                  </div>
                  <div class="form-field">
                    <label class="form-label">생태체계 층위</label>
                    <select class="select-input" style="padding: 6px 8px; font-size: 0.9rem;" onchange="updateCodeProperty('${S.escapeHtml(c.id)}', 'systemLayer', this.value)">${layerOpts(S.resolveDisplaySystemLayer(c.actorId, c.systemLayer, actors))}</select>
                  </div>
                </div>
                <div class="form-grid" style="margin-bottom: 0; align-items: end;">
                  <div class="form-field">
                    <label class="form-label">메모</label>
                    <input type="text" class="text-input" style="padding: 6px 8px; font-size: 0.88rem;" value="${S.escapeHtml(c.memo)}" placeholder="근거 메모" onchange="updateCodeProperty('${S.escapeHtml(c.id)}', 'memo', this.value)" />
                  </div>
                  <div class="form-field">
                    <label class="checkbox-label" style="font-size: 0.88rem;">
                      <input type="checkbox" ${c.publishQuote ? 'checked' : ''} onchange="updateCodeProperty('${S.escapeHtml(c.id)}', 'publishQuote', this.checked)" />
                      <span>공개용(public.json) 인용문으로 선택</span>
                    </label>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');
      }

      const isFocused = idx === focusedSentenceIdx;
      cards.push(`
        <article class="sentence-card ${isFocused ? 'is-focused' : ''}" data-sent-idx="${idx}" onclick="setFocusedSentence(${idx})">
          <div class="sentence-header">
            <p class="sentence-text">${S.escapeHtml(sObj.text)}</p>
            <span style="font-size: 0.84rem; font-weight: 700; color: var(--text-muted); white-space: nowrap;">문장 ${idx + 1}</span>
          </div>
          ${codesHtml}
          <button type="button" class="btn btn-sm" onclick="addManualCode('${S.escapeHtml(sObj.id)}')">+ 이 문장에 코드 추가</button>
        </article>
      `);
    });

    listEl.innerHTML =
      cards.length > 0 ? cards.join('') : `<div class="empty-suggestion">해당 필터 조건에 맞는 문장이 없습니다.</div>`;
  }

  function setFocusedSentence(idx) {
    focusedSentenceIdx = idx;
    document.querySelectorAll('#review-sentences-list .sentence-card').forEach((el) => {
      el.classList.toggle('is-focused', Number(el.getAttribute('data-sent-idx')) === idx);
    });
  }

  function setCodeStatus(codeId, nextStatus) {
    const intv = getActiveInterview();
    if (!intv) return;
    const code = intv.codes.find((c) => c.id === codeId);
    if (!code) return;
    const snap = createUndoSnapshot();
    const prev = code.status;
    code.status = nextStatus;
    code.isNewFromDict = false;
    intv.updatedAt = new Date().toISOString();
    recordHistory(`${intv.pseudonymId} 코드`, '상태 변경', prev, nextStatus, snap);
    persistWorkspace(true);
    renderReviewPanel();
  }

  function updateCodeProperty(codeId, prop, value) {
    const intv = getActiveInterview();
    if (!intv) return;
    const code = intv.codes.find((c) => c.id === codeId);
    if (!code) return;
    const snap = createUndoSnapshot();
    const prev = code[prop];
    code[prop] = value;
    if (prop === 'actorId') {
      const actor = getActorById(value);
      if (actor) code.systemLayer = actor.defaultLayer;
    }
    intv.updatedAt = new Date().toISOString();
    recordHistory(`${intv.pseudonymId} 코드`, `${prop} 수정`, prev, value, snap);
    persistWorkspace(true);
    renderReviewPanel();
  }

  function deleteCodeItem(codeId) {
    const intv = getActiveInterview();
    if (!intv) return;
    const code = intv.codes.find((c) => c.id === codeId);
    if (!code) return;
    const snap = createUndoSnapshot();
    intv.codes = intv.codes.filter((c) => c.id !== codeId);
    Object.values(intv.translationLinks).forEach((st) => {
      st.codeIds = st.codeIds.filter((id) => id !== codeId);
    });
    intv.updatedAt = new Date().toISOString();
    recordHistory(`${intv.pseudonymId} 코드`, '코드 삭제', code.quote.slice(0, 40), '삭제됨', snap);
    persistWorkspace(true);
    renderReviewPanel();
  }

  function addManualCode(sentenceId) {
    const intv = getActiveInterview();
    if (!intv) return;
    const sObj = intv.sentences.find((s) => s.id === sentenceId);
    if (!sObj) return;
    const snap = createUndoSnapshot();
    const defActor = getActorById('SubjectTeacher') || getAllActors()[0];
    intv.codes.push({
      id: S.generateId('code'),
      sentenceId: sObj.id,
      quote: sObj.text,
      actorId: defActor ? defActor.id : 'TeacherLibrarian',
      direction: '돕는다',
      systemLayer: defActor ? defActor.defaultLayer : 'Microsystem',
      memo: '',
      status: 'suggested',
      needsReview: false,
      reviewReason: '',
      matchedTerm: '',
      publishQuote: false,
      isNewFromDict: false
    });
    intv.updatedAt = new Date().toISOString();
    recordHistory(`${intv.pseudonymId} 코드`, '직접 코드 추가', '-', sObj.text.slice(0, 40), snap);
    persistWorkspace(true);
    renderReviewPanel();
  }

  function markInterviewConfirmed() {
    changeActiveInterviewStatus('확정');
  }

  // 키보드 단축키
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
      e.preventDefault();
      undoLastChange();
      return;
    }

    if (activeAdminTab !== 'review' || isTyping) return;
    const intv = getActiveInterview();
    if (!intv || intv.sentences.length === 0) return;

    const key = e.key.toLowerCase();
    if (key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusedSentenceIdx = Math.min(intv.sentences.length - 1, focusedSentenceIdx + 1);
      setFocusedSentence(focusedSentenceIdx);
      const card = document.querySelector(`[data-sent-idx="${focusedSentenceIdx}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusedSentenceIdx = Math.max(0, focusedSentenceIdx - 1);
      setFocusedSentence(focusedSentenceIdx);
      const card = document.querySelector(`[data-sent-idx="${focusedSentenceIdx}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (key === 'n') {
      e.preventDefault();
      const sObj = intv.sentences[focusedSentenceIdx];
      if (sObj) addManualCode(sObj.id);
    } else if (key === 'a' || key === 'x' || key === 'h') {
      e.preventDefault();
      const sObj = intv.sentences[focusedSentenceIdx];
      if (!sObj) return;
      const targetCode = intv.codes.find((c) => c.sentenceId === sObj.id && c.status === 'suggested') ||
        intv.codes.find((c) => c.sentenceId === sObj.id);
      if (!targetCode) return;
      const nextSt = key === 'a' ? 'approved' : key === 'x' ? 'excluded' : 'deferred';
      setCodeStatus(targetCode.id, nextSt);
    }
  });

  // ============================================================================
  // 8. 4번 탭: 사전(동의어 묶기 포함) · 코드북 · 변경 이력 · 행위자/TTL
  // ============================================================================
  function switchToolsTab(tabName) {
    activeToolsTab = tabName;
    ['dict', 'codebook', 'history', 'actors'].forEach((t) => {
      document.getElementById(`tools-panel-${t}`).classList.toggle('hidden', t !== tabName);
      document.getElementById(`tools-tab-${t}`).classList.toggle('active', t === tabName);
    });
    renderToolsPanel();
  }

  function renderToolsPanel() {
    const actorOptions = getAllActors()
      .map((a) => `<option value="${S.escapeHtml(a.id)}">${S.escapeHtml(a.label)}</option>`)
      .join('');
    const dSel = document.getElementById('dict-add-actor');
    const cSel = document.getElementById('cb-actor');
    if (dSel) dSel.innerHTML = actorOptions;
    if (cSel) cSel.innerHTML = `<option value="">연결 안 함</option>${actorOptions}`;

    // 사전 목록
    const dList = document.getElementById('dictionary-list');
    if (dList) {
      dList.innerHTML = workspace.dictionary
        .map((entry) => {
          const actor = getActorById(entry.actorId);
          return `
            <div class="code-item" style="background: #ffffff;">
              <div class="code-item-top">
                <label class="checkbox-label" style="font-size: 0.92rem;">
                  <input type="checkbox" class="dict-merge-chk" value="${S.escapeHtml(entry.id)}" />
                  <strong>${S.escapeHtml(actor ? actor.label : entry.actorId)}</strong>
                  <span class="badge ${S.getDirectionBadgeClass(entry.defaultDirection)}">${S.escapeHtml(entry.defaultDirection)}</span>
                </label>
                <button type="button" class="btn btn-sm btn-danger" onclick="deleteDictionaryEntry('${S.escapeHtml(entry.id)}')">삭제</button>
              </div>
              <div class="form-field">
                <label class="form-label">동의어 목록 (쉼표로 구분)</label>
                <input type="text" class="text-input" style="padding: 6px 10px; font-size: 0.9rem;" value="${S.escapeHtml(
                  (entry.terms || []).join(', ')
                )}" onchange="updateDictionaryTerms('${S.escapeHtml(entry.id)}', this.value)" />
              </div>
            </div>
          `;
        })
        .join('');
    }

    // 코드북 목록
    const cbList = document.getElementById('codebook-list');
    if (cbList) {
      if (workspace.codebook.length === 0) {
        cbList.innerHTML = `<div class="empty-suggestion">등록된 코드북 항목이 없습니다.</div>`;
      } else {
        cbList.innerHTML = workspace.codebook
          .map(
            (cb) => `
            <div class="code-item" style="background: #ffffff;">
              <div class="code-item-top">
                <strong>${S.escapeHtml(cb.name)}</strong>
                <button type="button" class="btn btn-sm btn-danger" onclick="deleteCodebookEntry('${S.escapeHtml(cb.id)}')">삭제</button>
              </div>
              <div style="font-size: 0.9rem; display: grid; gap: 4px;">
                <div><strong>정의:</strong> ${S.escapeHtml(cb.definition || '-')}</div>
                <div><strong>포함 기준:</strong> ${S.escapeHtml(cb.inclusion || '-')}</div>
                <div><strong>제외 기준:</strong> ${S.escapeHtml(cb.exclusion || '-')}</div>
                <div><strong>예시 문장:</strong> ${S.escapeHtml(cb.example || '-')}</div>
              </div>
            </div>
          `
          )
          .join('');
      }
    }

    // 변경 이력 목록
    const histWrap = document.getElementById('history-list-wrap');
    if (histWrap) {
      if (workspace.history.length === 0) {
        histWrap.innerHTML = `<div class="empty-suggestion" style="margin: 12px;">아직 기록된 변경 이력이 없습니다.</div>`;
      } else {
        histWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>언제</th>
                <th>대상</th>
                <th>변경 내용</th>
                <th>이전 값</th>
                <th>바뀐 값</th>
              </tr>
            </thead>
            <tbody>
              ${workspace.history
                .map(
                  (h) => `
                  <tr>
                    <td style="white-space: nowrap;">${S.escapeHtml(h.timestamp)}</td>
                    <td><strong>${S.escapeHtml(h.target)}</strong></td>
                    <td>${S.escapeHtml(h.action)}</td>
                    <td>${S.escapeHtml(h.prevValue)}</td>
                    <td>${S.escapeHtml(h.nextValue)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        `;
      }
    }

    // 추가 행위자 및 TTL
    const cList = document.getElementById('custom-actors-list');
    if (cList) {
      cList.innerHTML =
        workspace.customActors.length === 0
          ? `<div class="empty-suggestion">직접 추가한 행위자가 없습니다.</div>`
          : workspace.customActors
              .map(
                (a) => `
              <div class="pii-item-row" style="justify-content: space-between;">
                <div><strong>${S.escapeHtml(a.label)}</strong> (${a.actantType === 'HumanActor' ? '사람·조직' : '공간·제도·기술'})</div>
                <button type="button" class="btn btn-sm btn-danger" onclick="deleteCustomActor('${S.escapeHtml(a.id)}')">삭제</button>
              </div>
            `
              )
              .join('');
    }
    const ttlEl = document.getElementById('ttl-editor-textarea');
    if (ttlEl) ttlEl.value = workspace.ttlText;
  }

  function addDictionaryEntry() {
    const actorId = document.getElementById('dict-add-actor').value;
    const defaultDirection = document.getElementById('dict-add-dir').value;
    const terms = document
      .getElementById('dict-add-terms')
      .value.split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (!actorId || terms.length === 0) {
      S.showToast('행위자와 키워드를 입력해 주세요.');
      return;
    }
    const snap = createUndoSnapshot();
    workspace.dictionary.unshift({ id: S.generateId('dict'), actorId, defaultDirection, terms });
    document.getElementById('dict-add-terms').value = '';
    recordHistory('키워드 사전', '항목 추가', '-', terms.join(', '), snap);
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast('키워드 사전 항목을 추가했습니다.');
  }

  function updateDictionaryTerms(entryId, raw) {
    const entry = workspace.dictionary.find((d) => d.id === entryId);
    if (!entry) return;
    const snap = createUndoSnapshot();
    const prev = (entry.terms || []).join(', ');
    entry.terms = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    recordHistory('키워드 사전', '동의어 수정', prev, entry.terms.join(', '), snap);
    persistWorkspace(true);
    S.showToast('사전을 수정했습니다. 기존 승인 코드는 바뀌지 않습니다.');
  }

  function deleteDictionaryEntry(entryId) {
    const entry = workspace.dictionary.find((d) => d.id === entryId);
    if (!entry) return;
    const snap = createUndoSnapshot();
    workspace.dictionary = workspace.dictionary.filter((d) => d.id !== entryId);
    recordHistory('키워드 사전', '항목 삭제', (entry.terms || []).join(', '), '삭제됨', snap);
    persistWorkspace(true);
    renderToolsPanel();
  }

  function mergeSelectedDictionaryEntries() {
    const checkedIds = Array.from(document.querySelectorAll('.dict-merge-chk:checked')).map((el) => el.value);
    if (checkedIds.length < 2) {
      S.showToast('동의어로 묶을 사전 항목을 2개 이상 체크해 주세요.');
      return;
    }
    const snap = createUndoSnapshot();
    const targets = workspace.dictionary.filter((d) => checkedIds.includes(d.id));
    const primary = targets[0];
    const mergedTerms = Array.from(new Set(targets.flatMap((t) => t.terms || [])));
    primary.terms = mergedTerms;
    const dropIds = new Set(checkedIds.slice(1));
    workspace.dictionary = workspace.dictionary.filter((d) => !dropIds.has(d.id));
    recordHistory('키워드 사전', `동의어 묶기(${checkedIds.length}건)`, `${checkedIds.length}개 항목`, mergedTerms.join(', '), snap);
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast('선택한 항목들을 하나의 동의어 묶음으로 합쳤습니다.');
  }

  function resetDictionaryToDefault() {
    const snap = createUndoSnapshot();
    workspace.dictionary = JSON.parse(JSON.stringify(S.DEFAULT_DICTIONARY));
    recordHistory('키워드 사전', '기본 사전 복원', '-', '기본 사전', snap);
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast('기본 사전으로 복원했습니다.');
  }

  function addCodebookEntry() {
    const name = document.getElementById('cb-name').value.trim();
    const actorId = document.getElementById('cb-actor').value;
    const definition = document.getElementById('cb-def').value.trim();
    const inclusion = document.getElementById('cb-inc').value.trim();
    const exclusion = document.getElementById('cb-exc').value.trim();
    const example = document.getElementById('cb-example').value.trim();
    if (!name) {
      S.showToast('코드 이름을 입력해 주세요.');
      return;
    }
    const snap = createUndoSnapshot();
    workspace.codebook.unshift({ id: S.generateId('cb'), actorId, name, definition, inclusion, exclusion, example });
    ['cb-name', 'cb-def', 'cb-inc', 'cb-exc', 'cb-example'].forEach((id) => (document.getElementById(id).value = ''));
    recordHistory('코드북', '코드북 추가', '-', name, snap);
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast(`코드북에 '${name}'을(를) 추가했습니다.`);
  }

  function deleteCodebookEntry(cbId) {
    const target = workspace.codebook.find((c) => c.id === cbId);
    if (!target) return;
    const snap = createUndoSnapshot();
    workspace.codebook = workspace.codebook.filter((c) => c.id !== cbId);
    recordHistory('코드북', '코드북 삭제', target.name, '삭제됨', snap);
    persistWorkspace(true);
    renderToolsPanel();
  }

  function addCustomActor() {
    const name = document.getElementById('new-actor-name').value.trim();
    const actantType = document.getElementById('new-actor-type').value;
    const defaultLayer = document.getElementById('new-actor-layer').value;
    const desc = document.getElementById('new-actor-desc').value.trim();
    if (!name) {
      S.showToast('새 행위자 이름을 입력해 주세요.');
      return;
    }
    const snap = createUndoSnapshot();
    const newActor = { id: S.generateId('CustomActor'), label: name, actantType, defaultLayer, description: desc, isCustom: true };
    workspace.customActors.push(newActor);
    workspace.dictionary.unshift({ id: S.generateId('dict'), actorId: newActor.id, defaultDirection: '판단 보류', terms: [name] });
    document.getElementById('new-actor-name').value = '';
    document.getElementById('new-actor-desc').value = '';
    recordHistory('행위자', '행위자 직접 추가', '-', name, snap);
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast(`'${name}' 행위자를 추가했습니다.`);
  }

  function deleteCustomActor(actorId) {
    const snap = createUndoSnapshot();
    workspace.customActors = workspace.customActors.filter((a) => a.id !== actorId);
    workspace.dictionary = workspace.dictionary.filter((d) => d.actorId !== actorId);
    recordHistory('행위자', '추가 행위자 삭제', actorId, '삭제됨', snap);
    persistWorkspace(true);
    renderToolsPanel();
  }

  function applyCustomTTL() {
    const text = document.getElementById('ttl-editor-textarea').value;
    const parsed = S.parseTTLActors(text);
    if (parsed.length === 0) {
      S.showToast('유효한 행위자가 없습니다.');
      return;
    }
    workspace.ttlText = text;
    baseActors = parsed;
    persistWorkspace(true);
    renderToolsPanel();
    S.showToast(`TTL 행위자 ${parsed.length}개를 반영했습니다.`);
  }

  function resetDefaultTTL() {
    workspace.ttlText = S.DEFAULT_TTL_CONTENT;
    baseActors = S.parseTTLActors(workspace.ttlText);
    persistWorkspace(true);
    renderToolsPanel();
  }

  // ============================================================================
  // 9. 5번 탭: 결과 · 비교 (동심원 지도 · 번역 4단계 · 여러 인터뷰 비교표)
  // ============================================================================
  function switchResultTab(tabName) {
    activeResultTab = tabName;
    ['map', 'translation', 'compare'].forEach((t) => {
      document.getElementById(`res-panel-${t}`).classList.toggle('hidden', t !== tabName);
      document.getElementById(`res-tab-${t}`).classList.toggle('active', t === tabName);
    });
    if (tabName === 'map') renderAdminMap();
    if (tabName === 'translation') renderAdminTranslation();
    if (tabName === 'compare') renderAdminComparison();
  }

  function renderResultsPanel() {
    const intv = getActiveInterview();
    const kpiRow = document.getElementById('result-kpi-row');
    if (kpiRow) {
      const app = getApprovedCodes(intv);
      kpiRow.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">승인된 코드</div><div class="kpi-value">${app.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">돕는 관계</div><div class="kpi-value is-help">${app.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">가로막는 관계</div><div class="kpi-value is-hinder">${app.filter((c) => c.direction === '가로막는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">둘 다 (복합)</div><div class="kpi-value" style="color: var(--both-color);">${app.filter((c) => c.direction === '둘 다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">판단 보류</div><div class="kpi-value" style="color: var(--hold-color);">${app.filter((c) => c.direction === '판단 보류').length}건</div></div>
      `;
    }
    switchResultTab(activeResultTab);
  }

  function toggleShowAllActors(checked) {
    showAllActorsOnMap = Boolean(checked);
    renderAdminMap();
  }

  function resetAdminMapZoom() {
    if (adminMapZoom && window.d3) {
      window.d3.select('#admin-network-svg').transition().duration(250).call(adminMapZoom.transform, window.d3.zoomIdentity);
    }
  }

  function renderAdminMap() {
    const intv = getActiveInterview();
    const svgEl = document.getElementById('admin-network-svg');
    const approved = getApprovedCodes(intv).map(getDisplayCodeView);

    adminMapZoom = S.renderConcentricMapSvg({
      svgElement: svgEl,
      actors: getAllActors(),
      codes: approved,
      actorJudgments: intv ? intv.actorJudgments : {},
      showAllActors: showAllActorsOnMap,
      selectedActorId: selectedMapActorId,
      onSelectActor: (actorId) => {
        selectedMapActorId = actorId;
        renderAdminMapInspector(actorId);
        if (window.d3) {
          window.d3.selectAll('#admin-network-svg .node-group').classed('selected', (d) => d.id === actorId);
        }
      }
    });

    const firstActor = approved.length > 0 ? approved[0].actorId : null;
    renderAdminMapInspector(selectedMapActorId || firstActor);
  }

  function renderAdminMapInspector(actorId) {
    const panel = document.getElementById('admin-map-inspector');
    const intv = getActiveInterview();
    if (!panel) return;
    if (!intv || !actorId) {
      panel.innerHTML = `<h3 class="card-title" style="font-size: 1rem;">근거 인용문 및 행위자 판단</h3><p class="card-desc">승인된 코드가 없거나 선택된 행위자가 없습니다.</p>`;
      return;
    }

    const actor = getActorById(actorId);
    if (!actor) return;
    const codes = getApprovedCodes(intv).map(getDisplayCodeView).filter((c) => c.actorId === actor.id);
    const j = intv.actorJudgments[actor.id] || intv.actorJudgments[actorId] || { isOPP: false, oppReason: '', role: '', roleReason: '' };

    const quotesHtml =
      codes.length === 0
        ? `<div class="empty-suggestion">인터뷰에서 확인되지 않음</div>`
        : codes
            .map(
              (c) => `
            <div class="quote-box ${c.direction === '가로막는다' ? 'is-hinder' : ''}">
              <div class="btn-group" style="margin-bottom: 4px;">
                <span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span>
                <span class="badge badge-hold">${S.escapeHtml((S.SYSTEM_LAYERS[c.systemLayer] || {}).label || c.systemLayer)}</span>
                ${c.publishQuote ? '<span class="badge badge-new">공개 인용 선택됨</span>' : ''}
              </div>
              <div>"${S.escapeHtml(c.quote)}"</div>
              ${c.memo ? `<div style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 4px;">메모: ${S.escapeHtml(c.memo)}</div>` : ''}
            </div>
          `
            )
            .join('');

    const roleOpts = S.ROLE_OPTIONS.map(
      (r) => `<option value="${S.escapeHtml(r.value)}" ${r.value === j.role ? 'selected' : ''}>${S.escapeHtml(r.label)}</option>`
    ).join('');

    panel.innerHTML = `
      <h3 class="card-title" style="font-size: 1.05rem;">${S.escapeHtml(actor.label)}</h3>
      <div class="form-label" style="margin-bottom: 6px;">승인된 근거 인용문 (${codes.length}건)</div>
      <div style="margin-bottom: 14px;">${quotesHtml}</div>
      <div style="border-top: 1px solid var(--border-light); padding-top: 12px;">
        <div class="form-label" style="margin-bottom: 8px;">이 인터뷰에서의 행위자 판단 (연구자 지정)</div>
        <label class="checkbox-label" style="margin-bottom: 8px; font-size: 0.9rem;">
          <input type="checkbox" ${j.isOPP ? 'checked' : ''} onchange="updateActorJudgment('${S.escapeHtml(actorId)}', 'isOPP', this.checked)" />
          <span>핵심 길목(필수통과지점, OPP)으로 지정</span>
        </label>
        <div class="form-field" style="margin-bottom: 8px;">
          <label class="form-label">핵심 길목 근거</label>
          <input type="text" class="text-input" style="padding: 6px 8px; font-size: 0.88rem;" value="${S.escapeHtml(j.oppReason || '')}" onchange="updateActorJudgment('${S.escapeHtml(actorId)}', 'oppReason', this.value)" />
        </div>
        <div class="form-field" style="margin-bottom: 8px;">
          <label class="form-label">역할 구분</label>
          <select class="select-input" style="padding: 6px 8px; font-size: 0.88rem;" onchange="updateActorJudgment('${S.escapeHtml(actorId)}', 'role', this.value)">${roleOpts}</select>
        </div>
        <div class="form-field">
          <label class="form-label">역할 근거</label>
          <input type="text" class="text-input" style="padding: 6px 8px; font-size: 0.88rem;" value="${S.escapeHtml(j.roleReason || '')}" onchange="updateActorJudgment('${S.escapeHtml(actorId)}', 'roleReason', this.value)" />
        </div>
      </div>
    `;
  }

  function updateActorJudgment(actorId, field, value) {
    const intv = getActiveInterview();
    if (!intv) return;
    if (!intv.actorJudgments[actorId]) {
      intv.actorJudgments[actorId] = { isOPP: false, oppReason: '', role: '', roleReason: '' };
    }
    const snap = createUndoSnapshot();
    const prev = intv.actorJudgments[actorId][field];
    intv.actorJudgments[actorId][field] = value;
    recordHistory(`${intv.pseudonymId} 행위자판단`, `${actorId}.${field}`, prev, value, snap);
    persistWorkspace(true);
    renderAdminMap();
  }

  function renderAdminTranslation() {
    const grid = document.getElementById('admin-translation-grid');
    const intv = getActiveInterview();
    if (!grid) return;
    const approved = getApprovedCodes(intv);

    grid.innerHTML = S.TRANSLATION_STAGES.map((st) => {
      const linkObj = (intv && intv.translationLinks[st.key]) || { codeIds: [], memo: '' };
      const linked = linkObj.codeIds.map((id) => approved.find((c) => c.id === id)).filter(Boolean);
      const available = approved.filter((c) => !linkObj.codeIds.includes(c.id));

      const linkedHtml =
        linked.length === 0
          ? `<div class="empty-suggestion">인터뷰에서 확인되지 않음</div>`
          : linked
              .map((c) => {
                const a = getActorById(c.actorId);
                return `
                  <div class="quote-box">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                      <strong style="font-size: 0.86rem;">${S.escapeHtml(a ? a.label : c.actorId)}</strong>
                      <button type="button" class="btn btn-sm" style="min-height: 26px; padding: 2px 8px;" onclick="unlinkTranslationCode('${S.escapeHtml(st.key)}', '${S.escapeHtml(c.id)}')">해제</button>
                    </div>
                    <div>"${S.escapeHtml(c.quote)}"</div>
                  </div>
                `;
              })
              .join('');

      const selHtml =
        available.length > 0
          ? `
            <div class="btn-group">
              <select id="tr-sel-${S.escapeHtml(st.key)}" class="select-input" style="flex: 1; padding: 6px 8px; font-size: 0.86rem;">
                <option value="">승인 인용문 선택...</option>
                ${available
                  .map((c) => `<option value="${S.escapeHtml(c.id)}">${S.escapeHtml(c.quote.slice(0, 38))}</option>`)
                  .join('')}
              </select>
              <button type="button" class="btn btn-sm" onclick="linkTranslationCode('${S.escapeHtml(st.key)}')">연결</button>
            </div>
          `
          : '';

      return `
        <article class="stage-card">
          <h3 class="stage-title">${S.escapeHtml(st.title)}</h3>
          <p class="stage-sub">${S.escapeHtml(st.desc)}</p>
          <div>${linkedHtml}</div>
          ${selHtml}
          <input type="text" class="text-input" style="padding: 6px 8px; font-size: 0.88rem;" value="${S.escapeHtml(linkObj.memo || '')}" placeholder="단계 메모" onchange="updateTranslationMemo('${S.escapeHtml(st.key)}', this.value)" />
        </article>
      `;
    }).join('');
  }

  function linkTranslationCode(stageKey) {
    const intv = getActiveInterview();
    const sel = document.getElementById(`tr-sel-${stageKey}`);
    if (!intv || !sel || !sel.value) return;
    if (!intv.translationLinks[stageKey]) intv.translationLinks[stageKey] = { codeIds: [], memo: '' };
    if (!intv.translationLinks[stageKey].codeIds.includes(sel.value)) {
      intv.translationLinks[stageKey].codeIds.push(sel.value);
    }
    persistWorkspace(true);
    renderAdminTranslation();
  }

  function unlinkTranslationCode(stageKey, codeId) {
    const intv = getActiveInterview();
    if (!intv || !intv.translationLinks[stageKey]) return;
    intv.translationLinks[stageKey].codeIds = intv.translationLinks[stageKey].codeIds.filter((id) => id !== codeId);
    persistWorkspace(true);
    renderAdminTranslation();
  }

  function updateTranslationMemo(stageKey, text) {
    const intv = getActiveInterview();
    if (!intv) return;
    if (!intv.translationLinks[stageKey]) intv.translationLinks[stageKey] = { codeIds: [], memo: '' };
    intv.translationLinks[stageKey].memo = text;
    persistWorkspace(true);
  }

  function renderAdminComparison() {
    const wrap = document.getElementById('admin-compare-matrix');
    const detail = document.getElementById('admin-compare-detail');
    if (!wrap) return;
    if (detail) detail.classList.add('hidden');

    const fS = document.getElementById('cmp-filter-school')?.value || 'ALL';
    const fC = document.getElementById('cmp-filter-career')?.value || 'ALL';
    const fE = document.getElementById('cmp-filter-employment')?.value || 'ALL';
    const fR = document.getElementById('cmp-filter-region')?.value || 'ALL';

    const items = workspace.interviews.filter((i) => {
      if (i.deletedAt) return false;
      if (fS !== 'ALL' && i.schoolLevel !== fS) return false;
      if (fC !== 'ALL' && i.career !== fC) return false;
      if (fE !== 'ALL' && i.employment !== fE) return false;
      if (fR !== 'ALL' && i.region !== fR) return false;
      return true;
    });

    const activeActorIds = new Set();
    items.forEach((it) => getApprovedCodes(it).map(getDisplayCodeView).forEach((c) => activeActorIds.add(c.actorId)));

    if (items.length === 0 || activeActorIds.size === 0) {
      wrap.innerHTML = `<div class="empty-suggestion" style="margin: 12px;">비교할 승인 코드가 없습니다.</div>`;
      return;
    }

    const actors = getAllActors().filter((a) => activeActorIds.has(a.id));
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>행위자</th>
            ${items.map((it) => `<th>${S.escapeHtml(it.pseudonymId)}<br /><span style="font-weight:400; font-size:0.8rem;">${S.escapeHtml(it.schoolLevel)}</span></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${actors
            .map((a) => {
              const cells = items
                .map((it) => {
                  const codes = getApprovedCodes(it).map(getDisplayCodeView).filter((c) => c.actorId === a.id);
                  if (codes.length === 0) return `<td>-</td>`;
                  const h = codes.filter((c) => c.direction === '돕는다').length;
                  const b = codes.filter((c) => c.direction === '가로막는다').length;
                  const both = codes.filter((c) => c.direction === '둘 다').length;
                  const hold = codes.filter((c) => c.direction === '판단 보류').length;
                  const badges = [];
                  if (h) badges.push(`<span class="badge badge-help">돕 ${h}</span>`);
                  if (b) badges.push(`<span class="badge badge-hinder">막 ${b}</span>`);
                  if (both) badges.push(`<span class="badge badge-both">둘 ${both}</span>`);
                  if (hold) badges.push(`<span class="badge badge-hold">보 ${hold}</span>`);
                  return `<td><button type="button" class="compare-cell-btn" onclick="showAdminCompareDetail('${S.escapeHtml(it.id)}', '${S.escapeHtml(a.id)}')">${badges.join(' ')}</button></td>`;
                })
                .join('');
              return `<tr><td><strong>${S.escapeHtml(a.label)}</strong></td>${cells}</tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  function showAdminCompareDetail(intvId, actorId) {
    const detail = document.getElementById('admin-compare-detail');
    const it = workspace.interviews.find((i) => i.id === intvId);
    const a = getActorById(actorId);
    if (!detail || !it || !a) return;
    const codes = getApprovedCodes(it).map(getDisplayCodeView).filter((c) => c.actorId === a.id);
    detail.classList.remove('hidden');
    detail.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <strong>${S.escapeHtml(it.pseudonymId)} (${S.escapeHtml(it.schoolLevel)}) — ${S.escapeHtml(a.label)}</strong>
        <button type="button" class="btn btn-sm" onclick="document.getElementById('admin-compare-detail').classList.add('hidden')">닫기</button>
      </div>
      ${codes.map((c) => `<div class="quote-box"><span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span> "${S.escapeHtml(c.quote)}"</div>`).join('')}
    `;
  }

  // ============================================================================
  // 10. 4단계: 백업과 복원 (덮어쓰기/합치기 + 중복 미리보기 · CSV UTF-8 BOM)
  // ============================================================================
  function renderExportAndBackupPanel() {
    const statusBox = document.getElementById('backup-status-box');
    if (statusBox) {
      const lastStr = workspace.lastBackupAt
        ? new Date(workspace.lastBackupAt).toLocaleString('ko-KR')
        : '아직 백업한 기록이 없습니다.';
      const activeCnt = workspace.interviews.filter((i) => !i.deletedAt).length;
      const trashCnt = workspace.interviews.filter((i) => Boolean(i.deletedAt)).length;
      statusBox.innerHTML = `
        <div><strong>마지막 백업 일시:</strong> ${S.escapeHtml(lastStr)}</div>
        <div><strong>마지막 백업 이후 변경 횟수:</strong> ${workspace.changesSinceBackup || 0}건</div>
        <div><strong>현재 브라우저 보관 데이터:</strong> 인터뷰 ${activeCnt}건 (휴지통 ${trashCnt}건), 사전 ${workspace.dictionary.length}건, 코드북 ${workspace.codebook.length}건</div>
      `;
    }
    renderPublicExportPreview();
  }

  function buildFullBackupPayload() {
    return {
      exportedAt: new Date().toISOString(),
      version: 4,
      ttlText: workspace.ttlText,
      customActors: workspace.customActors,
      dictionary: workspace.dictionary,
      codebook: workspace.codebook,
      interviews: workspace.interviews,
      history: workspace.history
    };
  }

  function exportFullBackupJSON() {
    const payload = buildFullBackupPayload();
    S.downloadTextFile(
      `학교도서관_관리자_전체백업_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    workspace.lastBackupAt = new Date().toISOString();
    workspace.changesSinceBackup = 0;
    persistWorkspace(false);
    renderExportAndBackupPanel();
    S.showToast('전체 작업을 JSON 파일로 백업했습니다.');
  }

  function analyzeImportPayload(parsed) {
    const incoming = Array.isArray(parsed.interviews) ? parsed.interviews : [];
    const existingIds = new Set(workspace.interviews.map((i) => i.id));
    const existingPseudonyms = new Set(workspace.interviews.map((i) => i.pseudonymId));
    const duplicates = [];
    const fresh = [];

    incoming.forEach((rawIt) => {
      const pid = rawIt.pseudonymId || rawIt.speaker || '(미지정)';
      if (existingIds.has(rawIt.id) || existingPseudonyms.has(pid)) {
        duplicates.push({ id: rawIt.id, pseudonymId: pid, schoolLevel: rawIt.schoolLevel || '-' });
      } else {
        fresh.push({ id: rawIt.id, pseudonymId: pid, schoolLevel: rawIt.schoolLevel || '-' });
      }
    });

    return { total: incoming.length, fresh, duplicates };
  }

  function previewBackupJSONImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result || ''));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.interviews)) {
          S.showToast('올바른 백업 JSON 파일이 아닙니다.');
          return;
        }
        loadImportPayloadForPreview(parsed);
      } catch (err) {
        S.showToast('JSON 파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  }

  function loadImportPayloadForPreview(parsed) {
    pendingImportPayload = parsed;
    const analysis = analyzeImportPayload(parsed);
    const box = document.getElementById('backup-import-preview');
    const summary = document.getElementById('backup-import-summary');
    if (!box || !summary) return;

    const dupHtml =
      analysis.duplicates.length === 0
        ? `<div style="color: var(--ok-color);">중복 항목 없음</div>`
        : `<div><strong>중복 항목 (${analysis.duplicates.length}건):</strong> ${analysis.duplicates
            .map((d) => `${S.escapeHtml(d.pseudonymId)}(${S.escapeHtml(d.schoolLevel)})`)
            .join(', ')}</div>`;

    summary.innerHTML = `
      <div>백업 파일 내 인터뷰: <strong>${analysis.total}건</strong> (신규 ${analysis.fresh.length}건, 중복 ${analysis.duplicates.length}건)</div>
      ${dupHtml}
    `;
    box.classList.remove('hidden');
  }

  function applyBackupPayload(parsed, mode) {
    const snap = createUndoSnapshot();
    const incomingMigrated = [];
    (parsed.interviews || []).forEach((raw) => {
      incomingMigrated.push(migrateInterview(raw, incomingMigrated));
    });

    if (mode === 'overwrite') {
      const rawTtl = typeof parsed.ttlText === 'string' && parsed.ttlText.trim() ? parsed.ttlText : '';
      workspace.ttlText = !rawTtl || S.isLegacyDefaultTTL(rawTtl) ? S.DEFAULT_TTL_CONTENT : rawTtl;
      workspace.customActors = Array.isArray(parsed.customActors) ? parsed.customActors : [];
      workspace.dictionary =
        Array.isArray(parsed.dictionary) && parsed.dictionary.length > 0
          ? parsed.dictionary
          : JSON.parse(JSON.stringify(S.DEFAULT_DICTIONARY));
      workspace.codebook =
        Array.isArray(parsed.codebook) && parsed.codebook.length > 0
          ? parsed.codebook
          : JSON.parse(JSON.stringify(S.DEFAULT_CODEBOOK));
      workspace.interviews = incomingMigrated;
      const firstActive = workspace.interviews.find((i) => !i.deletedAt);
      workspace.activeInterviewId = firstActive ? firstActive.id : null;
    } else {
      // 합치기 (merge 또는 merge_update)
      const byId = new Map(workspace.interviews.map((i) => [i.id, i]));
      incomingMigrated.forEach((inc) => {
        if (byId.has(inc.id)) {
          if (mode === 'merge_update') {
            const idx = workspace.interviews.findIndex((i) => i.id === inc.id);
            if (idx >= 0) workspace.interviews[idx] = inc;
          }
        } else {
          workspace.interviews.push(inc);
        }
      });
      if (Array.isArray(parsed.customActors)) {
        const curActorIds = new Set(workspace.customActors.map((a) => a.id));
        parsed.customActors.forEach((a) => {
          if (!curActorIds.has(a.id)) workspace.customActors.push(a);
        });
      }
      if (Array.isArray(parsed.codebook)) {
        const curCbIds = new Set(workspace.codebook.map((c) => c.id));
        parsed.codebook.forEach((c) => {
          if (!curCbIds.has(c.id)) workspace.codebook.push(c);
        });
      }
    }

    baseActors = S.parseTTLActors(workspace.ttlText);
    recordHistory('백업 복원', `JSON 복원 (${mode})`, '-', `인터뷰 ${workspace.interviews.length}건`, snap);
    persistWorkspace(false);
    refreshAllUI();
  }

  function confirmBackupJSONImport() {
    if (!pendingImportPayload) return;
    const modeEl = document.querySelector('input[name="import-mode"]:checked');
    const mode = modeEl ? modeEl.value : 'merge';
    applyBackupPayload(pendingImportPayload, mode);
    pendingImportPayload = null;
    document.getElementById('backup-import-preview').classList.add('hidden');
    S.showToast('백업 데이터를 복원했습니다.');
  }

  function cancelBackupJSONImport() {
    pendingImportPayload = null;
    document.getElementById('backup-import-preview').classList.add('hidden');
  }

  function exportApprovedCodesCSV(scope) {
    const list =
      scope === 'current'
        ? [getActiveInterview()].filter(Boolean)
        : workspace.interviews.filter((i) => !i.deletedAt);

    const headers = [
      '가명ID', '상태', '학교급', '경력', '고용형태', '지역규모', '면담일',
      '인용문장', '행위자', '방향', '생태체계층위', '공개선택', '메모'
    ];
    const rows = [];
    list.forEach((it) => {
      getApprovedCodes(it).forEach((c) => {
        const a = getActorById(c.actorId);
        const effLayer = S.resolveDisplaySystemLayer(c.actorId, c.systemLayer, getAllActors());
        const l = S.SYSTEM_LAYERS[effLayer];
        rows.push([
          S.csvCell(it.pseudonymId),
          S.csvCell(it.status),
          S.csvCell(it.schoolLevel),
          S.csvCell(it.career),
          S.csvCell(it.employment),
          S.csvCell(it.region),
          S.csvCell(it.interviewDate),
          S.csvCell(c.quote),
          S.csvCell(a ? a.label : c.actorId),
          S.csvCell(c.direction),
          S.csvCell(l ? l.label : effLayer),
          S.csvCell(c.publishQuote ? '예' : '아니오'),
          S.csvCell(c.memo)
        ]);
      });
    });

    if (rows.length === 0) {
      S.showToast('내보낼 승인된 코드가 없습니다.');
      return;
    }

    const csv = '\uFEFF' + [headers.map(S.csvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    S.downloadTextFile(`학교도서관_승인코드_${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8;');
    S.showToast(`승인된 코드 ${rows.length}건을 CSV(UTF-8 BOM)로 저장했습니다.`);
  }

  // ============================================================================
  // 11. 5단계: 공개용 내보내기 (public.json) — 확정+익명화+동의 필수, 원문 제외, 재식별 경고
  // ============================================================================
  function buildPublicExportData() {
    const hideDetails = Boolean(document.getElementById('pub-opt-hide-details')?.checked);
    const activeInterviews = workspace.interviews.filter((i) => !i.deletedAt);
    const included = [];
    const excluded = [];

    activeInterviews.forEach((it) => {
      const reasons = [];
      if (it.status !== '확정') reasons.push(`상태가 '${it.status}'임('확정' 필요)`);
      if (!it.anonymizedChecked) reasons.push('익명화 확인 미체크');
      if (!it.consentResearch) reasons.push('연구 참여 미동의');

      if (reasons.length > 0) {
        excluded.push({ pseudonymId: it.pseudonymId, reasons });
      } else {
        included.push(it);
      }
    });

    // 재식별(신원 추정) 위험 분석
    const reidWarnings = [];
    if (included.length > 0 && included.length < 5) {
      reidWarnings.push(`공개 대상 인터뷰가 ${included.length}건으로 적습니다. 소수 응답자 데이터는 속성 조합으로 신원이 추정될 수 있습니다.`);
    }

    const comboCounts = new Map();
    included.forEach((it) => {
      const comboKey = hideDetails
        ? `${it.schoolLevel} / ${it.employment}`
        : `${it.schoolLevel} / ${it.career} / ${it.employment} / ${it.region}`;
      comboCounts.set(comboKey, (comboCounts.get(comboKey) || 0) + 1);
    });
    const rareCombos = [];
    comboCounts.forEach((cnt, key) => {
      if (cnt <= 2) rareCombos.push(`${key} (${cnt}명)`);
    });
    if (rareCombos.length > 0) {
      reidWarnings.push(
        `속성 조합이 2명 이하인 경우가 있습니다: ${rareCombos.join(', ')}. 위 [세부 속성 숨기기]를 체크하거나 공개 범위를 조정해 주세요.`
      );
    }

    // 공개용 인터뷰 객체 구성 (원문 전체 절대 제외!)
    const publicInterviews = included.map((it) => {
      const approved = getApprovedCodes(it);
      const allowQuotes = Boolean(it.consentQuote);

      const publicCodes = approved.map((c) => {
        const canExposeQuote = allowQuotes && Boolean(c.publishQuote);
        return {
          actorId: c.actorId,
          direction: c.direction,
          systemLayer: c.systemLayer,
          quote: canExposeQuote ? c.quote : null
        };
      });

      // 번역 4단계도 공개 허용된 인용문만 포함
      const publicTranslation = {};
      S.TRANSLATION_STAGES.forEach((st) => {
        const linkObj = (it.translationLinks && it.translationLinks[st.key]) || { codeIds: [], memo: '' };
        const quotes = linkObj.codeIds
          .map((cid) => approved.find((c) => c.id === cid))
          .filter((c) => c && allowQuotes && c.publishQuote)
          .map((c) => ({ actorId: c.actorId, direction: c.direction, quote: c.quote }));
        publicTranslation[st.key] = {
          linkedCount: linkObj.codeIds.filter((cid) => approved.some((c) => c.id === cid)).length,
          quotes
        };
      });

      const pubJudgments = {};
      Object.entries(it.actorJudgments || {}).forEach(([aid, j]) => {
        if (j && (j.isOPP || j.role)) {
          pubJudgments[aid] = { isOPP: Boolean(j.isOPP), role: j.role || '' };
        }
      });

      return {
        pseudonymId: it.pseudonymId,
        schoolLevel: it.schoolLevel,
        career: hideDetails ? '비공개' : it.career,
        employment: it.employment,
        region: hideDetails ? '비공개' : it.region,
        codes: publicCodes,
        actorJudgments: pubJudgments,
        translation: publicTranslation
      };
    });

    // 공개 파일에 등장하는 행위자 메타데이터만 포함 (예전 ID도 표시용 새 ID 기준으로 포함, 저장 원본은 변경 안 함)
    const allActorsNow = getAllActors();
    const usedActorIds = new Set(['TeacherLibrarian']);
    publicInterviews.forEach((pi) => pi.codes.forEach((c) => usedActorIds.add(S.resolveActorId(c.actorId, allActorsNow))));
    const publicActors = allActorsNow
      .filter((a) => usedActorIds.has(a.id))
      .map((a) => ({
        id: a.id,
        label: a.label,
        actantType: a.actantType,
        defaultLayer: a.defaultLayer,
        description: a.description
      }));

    const payload = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      privacyNote: '이 파일에는 인터뷰 원문 전체가 포함되지 않으며, 확정·익명화·동의가 확인된 집계 및 선별 인용문만 담겨 있습니다.',
      actors: publicActors,
      interviews: publicInterviews
    };

    return { payload, included, excluded, reidWarnings };
  }

  function renderPublicExportPreview() {
    const warnBox = document.getElementById('public-reid-warning');
    const eligBox = document.getElementById('public-eligibility-summary');
    const quotesBox = document.getElementById('public-quotes-preview');
    const jsonPre = document.getElementById('public-json-preview');
    if (!eligBox || !jsonPre) return;

    const { payload, included, excluded, reidWarnings } = buildPublicExportData();

    if (warnBox) {
      if (reidWarnings.length > 0) {
        warnBox.innerHTML = `<strong>신원 추정(재식별) 위험 경고:</strong><ul style="margin:6px 0 0; padding-left:18px;">${reidWarnings
          .map((w) => `<li>${S.escapeHtml(w)}</li>`)
          .join('')}</ul>`;
        warnBox.classList.remove('hidden');
      } else {
        warnBox.classList.add('hidden');
      }
    }

    const excludedHtml =
      excluded.length === 0
        ? '<div>제외된 인터뷰 없음</div>'
        : `<div style="margin-top:6px;"><strong>공개에서 자동 제외된 인터뷰 (${excluded.length}건):</strong><ul style="margin:4px 0 0; padding-left:18px;">${excluded
            .map((e) => `<li><strong>${S.escapeHtml(e.pseudonymId)}</strong>: ${S.escapeHtml(e.reasons.join(', '))}</li>`)
            .join('')}</ul></div>`;

    eligBox.innerHTML = `
      <div><strong>공개 대상 인터뷰:</strong> ${included.length}건 (${included.map((i) => S.escapeHtml(i.pseudonymId)).join(', ') || '없음'})</div>
      ${excludedHtml}
    `;

    // 공개될 인용문 미리보기
    if (quotesBox) {
      const pubQuotes = [];
      payload.interviews.forEach((pi) => {
        pi.codes.forEach((c) => {
          if (c.quote) {
            const a = getActorById(c.actorId);
            pubQuotes.push({ pid: pi.pseudonymId, actor: a ? a.label : c.actorId, dir: c.direction, quote: c.quote });
          }
        });
      });

      if (pubQuotes.length === 0) {
        quotesBox.innerHTML = `<div class="empty-suggestion">공개될 인용문이 없습니다. (인용 공개 동의 및 문장 검토에서 '공개용 인용문으로 선택'이 체크된 승인 코드만 포함됩니다.)</div>`;
      } else {
        quotesBox.innerHTML = pubQuotes
          .map(
            (q) =>
              `<div class="quote-box"><strong>${S.escapeHtml(q.pid)} · ${S.escapeHtml(q.actor)} (${S.escapeHtml(q.dir)})</strong><div>"${S.escapeHtml(q.quote)}"</div></div>`
          )
          .join('');
      }
    }

    jsonPre.textContent = JSON.stringify(payload, null, 2);
  }

  function downloadPublicJson() {
    const { payload } = buildPublicExportData();
    S.downloadTextFile('public.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    S.showToast('public.json 파일을 내려받았습니다.');
  }

  function inspectLocalPublicJsonFile(event) {
    const file = event.target.files && event.target.files[0];
    const preview = document.getElementById('admin-local-public-preview');
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result || ''));
        if (!parsed || !Array.isArray(parsed.interviews)) {
          S.showToast('올바른 public.json 형식이 아닙니다.');
          return;
        }
        const totalInterviews = parsed.interviews.length;
        const totalCodes = parsed.interviews.reduce((sum, it) => sum + (Array.isArray(it.codes) ? it.codes.length : 0), 0);
        const totalQuotes = parsed.interviews.reduce(
          (sum, it) => sum + (Array.isArray(it.codes) ? it.codes.filter((c) => Boolean(c.quote)).length : 0),
          0
        );
        const hasRawTranscript = parsed.interviews.some((it) => typeof it.transcript === 'string' && it.transcript.trim());
        if (preview) {
          preview.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <strong>불러온 public.json 확인: ${S.escapeHtml(file.name)}</strong>
              <button type="button" class="btn btn-sm" onclick="document.getElementById('admin-local-public-preview').classList.add('hidden')">닫기</button>
            </div>
            <div>생성 일시: ${S.escapeHtml(parsed.generatedAt || '-')} · 공개 인터뷰: <strong>${totalInterviews}건</strong> · 승인 코드: <strong>${totalCodes}건</strong> · 공개 인용문: <strong>${totalQuotes}건</strong></div>
            <div style="margin-top:4px; color:${hasRawTranscript ? 'var(--danger-color)' : 'var(--ok-color)'};">
              ${hasRawTranscript ? '주의: 원문(transcript) 필드가 포함되어 있습니다. 공개용 파일로 사용하지 마세요.' : '원문(transcript) 필드 없음 확인 완료'}
            </div>
          `;
          preview.classList.remove('hidden');
        }
        S.showToast(`${file.name} 내용을 확인했습니다 (${totalInterviews}건).`);
      } catch (_) {
        S.showToast('public.json 파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  }

  function refreshAllUI() {
    updateUndoHeaderButton();
    updateBackupAlertBanner();
    renderActiveInterviewBar();
    if (activeAdminTab === 'list') renderInterviewList();
    if (activeAdminTab === 'edit') renderEditAndAnonymizePanel();
    if (activeAdminTab === 'review') renderReviewPanel();
    if (activeAdminTab === 'tools') renderToolsPanel();
    if (activeAdminTab === 'results') renderResultsPanel();
    if (activeAdminTab === 'export') renderExportAndBackupPanel();
  }

  // ============================================================================
  // 12. Firebase 이메일/비밀번호 관리자 인증 게이트 & 익명 응답 파일 수합
  // ============================================================================
  const FB_SESSION_TOKEN_KEY = 'ant_fb_admin_token_v1';
  const FB_SESSION_EMAIL_KEY = 'ant_fb_admin_email_v1';
  const FB_SESSION_EXPIRES_KEY = 'ant_fb_admin_expires_v1';
  let fbAdminToken = '';
  let fbAdminEmail = '';
  let fbAdminExpiresAt = 0;
  let cloudSyncTimer = null;
  let sessionCheckTimer = null;

  function loadFirebaseAdminSession() {
    try {
      fbAdminToken = sessionStorage.getItem(FB_SESSION_TOKEN_KEY) || '';
      fbAdminEmail = sessionStorage.getItem(FB_SESSION_EMAIL_KEY) || '';
      fbAdminExpiresAt = Number(sessionStorage.getItem(FB_SESSION_EXPIRES_KEY) || '0') || 0;
    } catch (_) {
      fbAdminToken = '';
      fbAdminEmail = '';
      fbAdminExpiresAt = 0;
    }
  }

  function clearFirebaseAdminSession() {
    fbAdminToken = '';
    fbAdminEmail = '';
    fbAdminExpiresAt = 0;
    try {
      sessionStorage.removeItem(FB_SESSION_TOKEN_KEY);
      sessionStorage.removeItem(FB_SESSION_EMAIL_KEY);
      sessionStorage.removeItem(FB_SESSION_EXPIRES_KEY);
    } catch (_) {}
  }

  function isAdminSessionValid() {
    if (!fbAdminToken) return false;
    if (fbAdminExpiresAt && Date.now() >= fbAdminExpiresAt - 5000) return false;
    return true;
  }

  function showAdminShell() {
    const gate = document.getElementById('admin-access-gate');
    const shell = document.getElementById('admin-app-shell');
    if (gate) gate.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
  }

  function showAdminGate(expiredMessage) {
    const gate = document.getElementById('admin-access-gate');
    const shell = document.getElementById('admin-app-shell');
    const expBox = document.getElementById('admin-session-expired-msg');
    const apiWrap = document.getElementById('gate-apikey-wrap');
    if (gate) gate.classList.remove('hidden');
    if (shell) shell.classList.add('hidden');
    if (expBox) {
      if (expiredMessage) {
        expBox.textContent = expiredMessage;
        expBox.classList.remove('hidden');
      } else {
        expBox.textContent = '';
        expBox.classList.add('hidden');
      }
    }
    if (apiWrap) {
      const cfg = S.FirestoreClient.getConfig();
      apiWrap.classList.toggle('hidden', Boolean(cfg.apiKey));
    }
  }

  function handleAdminAuthExpired(message) {
    clearFirebaseAdminSession();
    updateFirebaseInboxUI();
    showAdminGate(message || '관리자 로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
  }

  async function submitFirebaseAdminGateLogin(event) {
    if (event) event.preventDefault();
    const emailInput = document.getElementById('gate-admin-email');
    const passInput = document.getElementById('gate-admin-password');
    const apiInput = document.getElementById('gate-admin-apikey');
    const errEl = document.getElementById('admin-login-error');
    const loginBtn = document.getElementById('btn-admin-login');

    const email = (emailInput ? emailInput.value : '').trim();
    const password = (passInput ? passInput.value : '').trim();
    const apiKeyInput = (apiInput ? apiInput.value : '').trim();
    if (apiKeyInput) S.FirestoreClient.saveLocalApiKey(apiKeyInput);

    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }

    if (!email || !password) {
      if (errEl) {
        errEl.textContent = '관리자 이메일과 비밀번호를 입력해 주세요.';
        errEl.classList.remove('hidden');
      }
      return { ok: false };
    }

    if (loginBtn) {
      loginBtn.disabled = true;
      loginBtn.textContent = '로그인 확인 중...';
    }

    const res = await S.FirestoreClient.signInAdmin(email, password, apiKeyInput);

    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.textContent = '관리자 로그인';
    }

    if (!res.ok) {
      if (errEl) {
        errEl.textContent = `로그인에 실패했습니다: ${res.error || '이메일 또는 비밀번호를 확인해 주세요.'}`;
        errEl.classList.remove('hidden');
      }
      return { ok: false, error: res.error };
    }

    const expiresInSec = Number(res.expiresIn) || 3600;
    fbAdminToken = res.idToken;
    fbAdminEmail = res.email || email;
    fbAdminExpiresAt = Date.now() + expiresInSec * 1000;
    try {
      sessionStorage.setItem(FB_SESSION_TOKEN_KEY, fbAdminToken);
      sessionStorage.setItem(FB_SESSION_EMAIL_KEY, fbAdminEmail);
      sessionStorage.setItem(FB_SESSION_EXPIRES_KEY, String(fbAdminExpiresAt));
    } catch (_) {}

    if (passInput) passInput.value = '';
    const expBox = document.getElementById('admin-session-expired-msg');
    if (expBox) {
      expBox.textContent = '';
      expBox.classList.add('hidden');
    }

    showAdminShell();
    updateFirebaseInboxUI();
    refreshAllUI();
    S.showToast('관리자 로그인되었습니다. 동의 응답과 저장 데이터를 불러옵니다...');
    await pullAdminInterviewsFromFirestore(true);
    await syncSubmissionsFromFirestore(true);
    return { ok: true };
  }

  function signOutFirebaseAdmin() {
    clearFirebaseAdminSession();
    updateFirebaseInboxUI();
    showAdminGate('');
    S.showToast('관리자 로그아웃되었습니다.');
  }

  function normalizeIncomingUserCodesForAdminReview(rawCodes) {
    return (Array.isArray(rawCodes) ? rawCodes : []).map((c) => {
      const isExcluded = c && c.status === 'excluded';
      return {
        ...c,
        status: isExcluded ? 'excluded' : 'suggested',
        needsReview: Boolean((c && c.needsReview) || (c && c.direction === '판단 보류'))
      };
    });
  }

  function handleUserSubmissionsUpload(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const snap = createUndoSnapshot();
    let loaded = 0;
    let imported = 0;
    let skippedNoConsent = 0;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(String(e.target.result || ''));
          if (parsed && typeof parsed === 'object' && typeof parsed.transcript === 'string') {
            if (parsed.consentResearch !== true) {
              skippedNoConsent += 1;
            } else {
              const newId = getNextPseudonymId(workspace.interviews);
              const created = migrateInterview(
                {
                  id: S.generateId('intv'),
                  pseudonymId: newId,
                  speaker: newId,
                  schoolLevel: parsed.schoolLevel || '중학교',
                  employment: parsed.employment || '미입력',
                  career: parsed.career || '미입력',
                  region: parsed.region || '미입력',
                  interviewDate: parsed.interviewDate || new Date().toISOString().slice(0, 10),
                  consentResearch: true,
                  consentQuote: Boolean(parsed.consentQuote),
                  memo: `일반 이용자 익명 응답 · 1차 자동 해석(관리자 검토 필요, ${file.name})`,
                  transcript: parsed.transcript,
                  sentences: Array.isArray(parsed.sentences) ? parsed.sentences : [],
                  codes: normalizeIncomingUserCodesForAdminReview(parsed.codes),
                  status: '입력됨',
                  anonymizedChecked: false
                },
                workspace.interviews
              );
              workspace.interviews.unshift(created);
              imported += 1;
            }
          }
        } catch (_) {}
        loaded += 1;
        if (loaded === files.length) {
          if (imported > 0) {
            recordHistory('익명 응답 수합', `이용자 응답 ${imported}건 가져오기`, '-', `${imported}건`, snap);
            persistWorkspace(true);
            renderInterviewList();
            const skipMsg = skippedNoConsent > 0 ? ` (연구 미동의 ${skippedNoConsent}건 제외)` : '';
            S.showToast(`일반 이용자 익명 응답 ${imported}건을 가져왔습니다.${skipMsg}`);
          } else if (skippedNoConsent > 0) {
            S.showToast(`연구 참여에 동의하지 않은 응답 ${skippedNoConsent}건은 가져오지 않았습니다.`);
          } else {
            S.showToast('유효한 익명 응답 JSON 파일을 찾지 못했습니다.');
          }
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    event.target.value = '';
  }

  // ============================================================================
  // 13. Firebase Cloud Firestore 실시간 양방향 연동 (ant-school-9fcaa)
  //     - /submissions: 연구 참여에 동의한 일반 이용자 익명 응답만 수합
  //     - /admin_interviews: 관리자 오프라인/수합 인터뷰 자동 업로드
  //     - /public_results/latest: 확정된 공개 결과 자동 업로드 (index.html 반영)
  // ============================================================================
  function updateFirebaseInboxUI() {
    const cfg = S.FirestoreClient.getConfig();
    const projEl = document.getElementById('fb-project-label');
    const authStatus = document.getElementById('fb-auth-status-text');
    if (projEl) projEl.textContent = cfg.projectId || '미설정';
    if (authStatus) {
      authStatus.textContent = isAdminSessionValid() ? `로그인됨 (${fbAdminEmail})` : '미로그인';
    }
  }

  // 관리자 화면에서 입력·수정·확정 시 자동으로 /admin_interviews + /public_results/latest 업로드
  function scheduleAdminCloudAutoUpload() {
    if (!isAdminSessionValid()) return;
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      autoUploadActiveAndPublic(true);
    }, 700);
  }

  async function autoUploadActiveAndPublic(silent = true) {
    if (!isAdminSessionValid()) {
      if (!silent) handleAdminAuthExpired('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
      return { ok: false, authNeeded: true };
    }

    const statusEl = document.getElementById('fb-inbox-status');
    const stTop = document.getElementById('autosave-status');
    const active = getActiveInterview();

    let interviewRes = { ok: true };
    if (active) {
      interviewRes = await S.FirestoreClient.upsertAdminInterview(active, fbAdminToken);
    }
    const pubRes = await publishPublicResultsToFirestore(true);

    if (interviewRes.ok && pubRes.ok) {
      const tStr = new Date().toLocaleTimeString('ko-KR');
      const pubCnt = pubRes.count || 0;
      if (stTop) stTop.textContent = `Firebase 자동 업로드됨 (${tStr} · 공개 ${pubCnt}건)`;
      if (statusEl) {
        statusEl.textContent = `Firebase 자동 업로드 완료 (${tStr}) · 공개 결과 ${pubCnt}건이 일반 이용자 화면에 실시간 반영되었습니다.`;
      }
      if (!silent) S.showToast(`Firebase 자동 업로드 완료 (공개 결과 ${pubCnt}건 반영)`);
      return { ok: true, pubCount: pubCnt };
    }

    const authNeeded =
      interviewRes.status === 401 || interviewRes.status === 403 || pubRes.status === 401 || pubRes.status === 403;
    if (authNeeded) {
      handleAdminAuthExpired('인증이 만료되었거나 관리자 권한이 없습니다. 다시 로그인해 주세요.');
    }
    return { ok: false, authNeeded };
  }

  async function publishPublicResultsToFirestore(silent = false) {
    if (!isAdminSessionValid()) {
      if (!silent) handleAdminAuthExpired('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
      return { ok: false, status: 401, error: '세션 만료', count: 0 };
    }

    const { payload } = buildPublicExportData();
    const res = await S.FirestoreClient.publishPublicResults(payload, fbAdminToken);
    if (res.ok) {
      if (!silent) {
        S.showToast(`확정된 공개 결과 ${payload.interviews.length}건을 Firebase에 즉시 반영했습니다.`);
      }
      return { ok: true, count: payload.interviews.length };
    }
    if (res.status === 401 || res.status === 403) {
      handleAdminAuthExpired('인증이 만료되었거나 관리자 권한이 없습니다. 다시 로그인해 주세요.');
    } else if (!silent) {
      S.showToast(`Firebase 공개 반영 실패: ${res.error}`);
    }
    return { ok: false, status: res.status, error: res.error, count: payload.interviews.length };
  }

  async function syncAllAdminDataToFirestore(silent = false) {
    if (!isAdminSessionValid()) {
      handleAdminAuthExpired('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
      return { ok: false, uploaded: 0, pubCount: 0 };
    }

    const statusEl = document.getElementById('fb-inbox-status');
    if (statusEl && !silent) statusEl.textContent = '모든 인터뷰와 공개 결과를 Firebase에 업로드하는 중...';

    let uploaded = 0;
    let lastErrStatus = 0;
    for (const it of workspace.interviews) {
      const r = await S.FirestoreClient.upsertAdminInterview(it, fbAdminToken);
      if (r.ok) uploaded += 1;
      else lastErrStatus = r.status;
    }

    const pubRes = await publishPublicResultsToFirestore(true);

    if (pubRes.ok) {
      const msg = `Firebase 전체 업로드 완료 (${new Date().toLocaleTimeString('ko-KR')}) · 관리자 인터뷰 ${uploaded}건 저장, 공개 결과 ${pubRes.count}건 일반 화면 반영됨.`;
      if (statusEl) statusEl.textContent = msg;
      if (!silent) S.showToast(msg);
      return { ok: true, uploaded, pubCount: pubRes.count };
    }

    if (lastErrStatus === 401 || lastErrStatus === 403 || pubRes.status === 401 || pubRes.status === 403) {
      handleAdminAuthExpired('인증이 만료되었거나 관리자 권한이 없습니다. 다시 로그인해 주세요.');
    } else if (!silent) {
      S.showToast(`업로드 중 오류가 발생했습니다: ${pubRes.error || ''}`);
    }
    return { ok: false, uploaded, pubCount: pubRes.count };
  }

  async function pullAdminInterviewsFromFirestore(silent = true) {
    if (!isAdminSessionValid()) return { added: 0 };
    const res = await S.FirestoreClient.listAdminInterviews(fbAdminToken);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        handleAdminAuthExpired('인증이 만료되었거나 관리자 권한이 없습니다. 다시 로그인해 주세요.');
      }
      return { added: 0 };
    }
    if (!Array.isArray(res.items) || res.items.length === 0) return { added: 0 };

    let added = 0;
    res.items.forEach((remoteIt) => {
      const exists = workspace.interviews.find((localIt) => localIt.id === remoteIt.id);
      if (!exists) {
        workspace.interviews.push(migrateInterview(remoteIt, workspace.interviews));
        added += 1;
      }
    });
    if (added > 0) {
      persistWorkspace(false);
      renderInterviewList();
      if (!silent) S.showToast(`Firebase에서 관리자 인터뷰 ${added}건을 불러왔습니다.`);
    }
    return { added };
  }

  function importFirestoreSubmissionDocs(docs) {
    if (!Array.isArray(docs) || docs.length === 0) return { added: 0, updated: 0, skippedNoConsent: 0 };

    // 연구 참여 동의(consentResearch === true)한 응답만 수합 (미동의 문서는 가져오지 않으며 서버 문서는 삭제하지 않음)
    const bySession = new Map();
    let skippedNoConsent = 0;
    docs.forEach((doc) => {
      if (!doc || typeof doc.transcript !== 'string' || !doc.transcript.trim()) return;
      if (doc.consentResearch !== true) {
        skippedNoConsent += 1;
        return;
      }
      const key = doc.sessionKey || doc._docId;
      const prev = bySession.get(key);
      if (!prev) {
        bySession.set(key, doc);
      } else {
        const prevTime = String(prev.submittedAt || prev._createTime || '');
        const currTime = String(doc.submittedAt || doc._createTime || '');
        const preferCurr =
          (doc.stage === 'completed' && prev.stage !== 'completed') ||
          (doc.stage === prev.stage && currTime >= prevTime);
        if (preferCurr) bySession.set(key, doc);
      }
    });

    const snap = createUndoSnapshot();
    let added = 0;
    let updated = 0;

    bySession.forEach((doc, sessionKey) => {
      let sentences = [];
      let codes = [];
      try {
        sentences = doc.sentencesJson ? JSON.parse(doc.sentencesJson) : [];
      } catch (_) {}
      try {
        codes = doc.codesJson ? JSON.parse(doc.codesJson) : [];
      } catch (_) {}

      const existing = workspace.interviews.find(
        (it) => it.firebaseSessionKey === sessionKey || (doc._docId && it.firebaseDocId === doc._docId)
      );

      if (existing) {
        if (existing.status === '입력됨' && doc._docId !== existing.firebaseDocId && doc.stage === 'completed') {
          existing.transcript = doc.transcript;
          existing.sentences = Array.isArray(sentences) ? sentences : existing.sentences;
          existing.codes = Array.isArray(codes) ? normalizeIncomingUserCodesForAdminReview(codes) : existing.codes;
          existing.firebaseDocId = doc._docId;
          existing.updatedAt = new Date().toISOString();
          updated += 1;
        }
        return;
      }

      const newId = getNextPseudonymId(workspace.interviews);
      const created = migrateInterview(
        {
          id: S.generateId('intv'),
          pseudonymId: newId,
          speaker: newId,
          schoolLevel: doc.schoolLevel || '중학교',
          employment: doc.employment || '미입력',
          career: doc.career || '미입력',
          region: doc.region || '미입력',
          interviewDate: doc.interviewDate || String(doc.submittedAt || '').slice(0, 10),
          consentResearch: true,
          consentQuote: Boolean(doc.consentQuote),
          memo: 'Firebase 온라인 익명 응답 (1차 자동 해석 · 관리자 검토 필요)',
          transcript: doc.transcript,
          sentences: Array.isArray(sentences) ? sentences : [],
          codes: normalizeIncomingUserCodesForAdminReview(codes),
          status: '입력됨',
          anonymizedChecked: false,
          firebaseDocId: doc._docId || '',
          firebaseSessionKey: sessionKey
        },
        workspace.interviews
      );
      workspace.interviews.unshift(created);
      added += 1;
    });

    if (added > 0 || updated > 0) {
      recordHistory('Firebase 수신함', '익명 응답 동기화', '-', `신규 ${added}건, 갱신 ${updated}건`, snap);
      persistWorkspace(true);
      renderInterviewList();
    }

    return { added, updated, skippedNoConsent };
  }

  async function syncSubmissionsFromFirestore(silent = false) {
    if (!isAdminSessionValid()) {
      if (!silent) handleAdminAuthExpired('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
      return { ok: false, status: 401, error: '세션 만료' };
    }

    const statusEl = document.getElementById('fb-inbox-status');
    if (statusEl && !silent) statusEl.textContent = 'Firebase(ant-school-9fcaa)에서 동의한 익명 응답을 확인하는 중...';

    const res = await S.FirestoreClient.listSubmissions(fbAdminToken);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        handleAdminAuthExpired('인증이 만료되었거나 관리자 권한이 없습니다. 다시 로그인해 주세요.');
      } else {
        if (statusEl) statusEl.textContent = `Firebase 연결 오류: ${res.error}`;
        if (!silent) S.showToast(`Firebase 불러오기 실패: ${res.error}`);
      }
      return res;
    }

    const { added, updated, skippedNoConsent } = importFirestoreSubmissionDocs(res.items);
    const totalRemote = res.items.length;
    const skipNote = skippedNoConsent > 0 ? ` (미동의 ${skippedNoConsent}건 제외)` : '';
    if (statusEl) {
      statusEl.textContent = `Firebase 수신함 확인 완료 (${new Date().toLocaleTimeString('ko-KR')}) · 서버 응답 ${totalRemote}건 중 신규 ${added}건 수합됨${skipNote}.`;
    }
    if (!silent) {
      S.showToast(
        added > 0 || updated > 0
          ? `Firebase에서 신규 익명 응답 ${added}건(갱신 ${updated}건)을 수합했습니다.${skipNote}`
          : `새로 들어온 동의 응답이 없습니다 (서버 총 ${totalRemote}건${skipNote}).`
      );
    }
    return { ok: true, added, updated, skippedNoConsent, totalRemote };
  }

  // ============================================================================
  // 14. 초기화 및 전역 노출 (HTML onclick 및 자동 테스트용)
  // ============================================================================
  window.addEventListener('DOMContentLoaded', () => {
    loadWorkspaceFromStorage();
    loadFirebaseAdminSession();
    baseActors = S.parseTTLActors(workspace.ttlText);
    updateUndoHeaderButton();
    updateBackupAlertBanner();
    updateFirebaseInboxUI();
    renderInterviewList();

    if (isAdminSessionValid()) {
      showAdminShell();
      pullAdminInterviewsFromFirestore(true);
      syncSubmissionsFromFirestore(true);
    } else if (fbAdminToken && fbAdminExpiresAt && Date.now() >= fbAdminExpiresAt - 5000) {
      handleAdminAuthExpired('이전 로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
    } else {
      showAdminGate('');
    }

    if (sessionCheckTimer) clearInterval(sessionCheckTimer);
    sessionCheckTimer = setInterval(() => {
      const shell = document.getElementById('admin-app-shell');
      if (shell && !shell.classList.contains('hidden') && !isAdminSessionValid()) {
        handleAdminAuthExpired('로그인 세션이 만료되어 화면이 잠겼습니다. 다시 로그인해 주세요.');
      }
    }, 30000);
  });

  // HTML 이벤트 핸들러 및 검증용 API 노출
  Object.assign(window, {
    submitFirebaseAdminGateLogin,
    signOutFirebaseAdmin,
    handleUserSubmissionsUpload,
    syncSubmissionsFromFirestore,
    syncAllAdminDataToFirestore,
    publishPublicResultsToFirestore,
    inspectLocalPublicJsonFile,
    switchAdminTab,
    changeActiveInterviewStatus,
    createNewInterview,
    openInterview,
    duplicateInterview,
    moveToTrash,
    restoreFromTrash,
    permanentlyDeleteInterview,
    setTrashView,
    handleMultiTxtUpload,
    renderInterviewList,
    onEditFieldChange,
    onEditTranscriptInput,
    onAnonymizedCheckChange,
    applySinglePiiReplace,
    maskSelectedTranscriptRange,
    replaceAllInTranscript,
    markAnonymizedComplete,
    proceedToSentenceReview,
    rescanWithCurrentDictionary,
    rescanAllInterviewsWithDictionary,
    setReviewFilter,
    setFocusedSentence,
    setCodeStatus,
    updateCodeProperty,
    deleteCodeItem,
    addManualCode,
    markInterviewConfirmed,
    switchToolsTab,
    addDictionaryEntry,
    updateDictionaryTerms,
    deleteDictionaryEntry,
    mergeSelectedDictionaryEntries,
    resetDictionaryToDefault,
    addCodebookEntry,
    deleteCodebookEntry,
    addCustomActor,
    deleteCustomActor,
    applyCustomTTL,
    resetDefaultTTL,
    undoLastChange,
    switchResultTab,
    toggleShowAllActors,
    resetAdminMapZoom,
    updateActorJudgment,
    linkTranslationCode,
    unlinkTranslationCode,
    updateTranslationMemo,
    renderAdminComparison,
    showAdminCompareDetail,
    exportFullBackupJSON,
    previewBackupJSONImport,
    confirmBackupJSONImport,
    cancelBackupJSONImport,
    exportApprovedCodesCSV,
    renderPublicExportPreview,
    downloadPublicJson,
    // 테스트/검증 헬퍼
    __adminApi: {
      getWorkspace: () => workspace,
      getActiveInterview,
      buildFullBackupPayload,
      applyBackupPayload,
      buildPublicExportData,
      persistWorkspace,
      importFirestoreSubmissionDocs,
      autoUploadActiveAndPublic,
      syncAllAdminDataToFirestore,
      isAdminSessionValid,
      handleAdminAuthExpired,
      suggestCodesForSentence
    }
  });
})();
