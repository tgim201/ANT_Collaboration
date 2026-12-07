/**
 * public.js — 일반 이용자 익명 작성·분석 및 공개 결과(public.json) 열람 화면
 * - 모드 A: 일반 이용자가 로그인 없이 익명으로 자신의 상황을 작성 → 문장 확인 → 동심원 지도 결과 확인
 * - 모드 B: 연구자가 배포한 public.json만 읽어 전체 공개 결과 열람 (관리자 비공개 원문에는 접근하지 않음)
 */
(function () {
  'use strict';

  const S = window.ANTShared;
  const USER_DRAFT_KEY = 'ant_user_anonymous_draft_v1';

  const USER_SAMPLES = {
    mid: {
      schoolLevel: '중학교',
      employment: '정규 사서교사',
      career: '5~10년',
      region: '대도시',
      transcript:
        '올해 뜻이 맞는 교과교사 선생님들과 전문적 학습공동체를 만들었어요.\n' +
        '예산 부족은 예전만큼 심하지 않아요.\n' +
        '국어 교과교사와 성취기준 재구성을 함께 하면서 생성형 AI 자료를 검증하는 수행평가를 설계했습니다.\n' +
        '다만 시간표가 빠듯해 협의할 시간이 부족해서 점심시간을 쪼개서 만났습니다.'
    },
    high: {
      schoolLevel: '고등학교',
      employment: '정규 교과교사',
      career: '10~20년',
      region: '중소도시',
      transcript:
        '고등학교에서는 수능과 입시 때문에 진도 압박이 커서 도서관 협력수업을 시작하기 어렵습니다.\n' +
        '그래도 고교학점제 선택과목에서는 학생들이 학교생활기록부 세특에 담을 탐구를 해야 해서 학교도서관 자료가 꼭 필요합니다.\n' +
        '학교장이 교육청 공모 사업으로 예산을 확보해 주셔서 탐구 수업이 자리를 잡아가고 있습니다.'
    },
    elem: {
      schoolLevel: '초등학교',
      employment: '기간제 사서교사',
      career: '5년 미만',
      region: '읍·면/농산어촌',
      transcript:
        '1년 계약 기간제 신분이라 고용 불안이 크고, 내년 인사이동을 생각하면 장기적인 협력수업을 제안하기가 조심스럽습니다.\n' +
        '사서교사 정원 배치 정책이 안정되어야 교사와 신뢰를 쌓을 수 있습니다.\n' +
        '그래도 학년협의회에서 담임 선생님들이 학생 독서 탐구에 관심을 보여 주셔서 한 학기 융합 수업을 함께 운영했습니다.'
    }
  };

  // 일반 이용자 자가 분석 상태 (관리자 localStorage와 완전히 분리된 초안 키 사용)
  const baseActors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
  let userMainMode = 'write'; // 'write' | 'public'
  let userStep = 1;
  let userReviewFilter = 'all';
  let userShowAllActors = false;
  let userSelectedActorId = null;
  let userMapZoom = null;

  let userDraft = {
    schoolLevel: '중학교',
    employment: '미입력',
    career: '미입력',
    region: '미입력',
    consentResearch: true,
    consentQuote: false,
    transcript: '',
    sentences: [],
    codes: [],
    sessionKey: S.generateId('anon')
  };
  let lastSyncedSignature = '';
  let lastSyncStatus = { state: 'idle', message: '분석을 시작하면 연구 데이터베이스에 자동 저장됩니다.' };

  // 공개 결과(public.json) 상태
  let publicData = null;
  let activePublicTab = 'map';
  let publicSelectedActorId = null;
  let publicMapZoom = null;

  window.addEventListener('DOMContentLoaded', async () => {
    loadUserDraft();
    syncUserFormFromDraft();
    updateWritingGuideHints(userDraft.transcript);
    await loadPublicJsonFromServer();

    window.addEventListener('resize', () => {
      if (userMainMode === 'write' && userStep === 3) renderUserMap();
      if (userMainMode === 'public' && publicData && activePublicTab === 'map') renderPublicMap();
    });
  });

  // ============================================================================
  // 1. 모드 전환 (나의 상황 분석하기 <-> 공개된 전체 결과 보기)
  // ============================================================================
  function switchUserMainMode(mode) {
    userMainMode = mode;
    document.getElementById('user-mode-write').classList.toggle('hidden', mode !== 'write');
    document.getElementById('user-mode-public').classList.toggle('hidden', mode !== 'public');

    const btnW = document.getElementById('main-mode-write');
    const btnP = document.getElementById('main-mode-public');
    if (btnW && btnP) {
      btnW.className = mode === 'write' ? 'btn btn-sm btn-primary' : 'btn btn-sm';
      btnP.className = mode === 'public' ? 'btn btn-sm btn-primary' : 'btn btn-sm';
    }

    if (mode === 'write' && userStep === 3) renderUserMap();
    if (mode === 'public') {
      refreshLivePublicResults(true);
    }
  }

  // ============================================================================
  // 2. 일반 이용자 익명 작성 & 최소 요소 가이드
  // ============================================================================
  function loadUserDraft() {
    try {
      const raw = localStorage.getItem(USER_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        userDraft = { ...userDraft, ...parsed };
      }
    } catch (_) {}
  }

  function saveUserDraft() {
    userDraft.schoolLevel = document.getElementById('u-school-level')?.value || '중학교';
    userDraft.employment = document.getElementById('u-employment')?.value || '미입력';
    userDraft.career = document.getElementById('u-career')?.value || '미입력';
    userDraft.region = document.getElementById('u-region')?.value || '미입력';
    userDraft.consentResearch = Boolean(document.getElementById('u-consent-research')?.checked);
    userDraft.consentQuote = Boolean(document.getElementById('u-consent-quote')?.checked);
    userDraft.transcript = document.getElementById('u-transcript')?.value || '';
    if (!userDraft.sessionKey) userDraft.sessionKey = S.generateId('anon');
    try {
      localStorage.setItem(USER_DRAFT_KEY, JSON.stringify(userDraft));
    } catch (_) {}
  }

  function syncUserFormFromDraft() {
    document.getElementById('u-school-level').value = userDraft.schoolLevel || '중학교';
    document.getElementById('u-employment').value = userDraft.employment || '미입력';
    document.getElementById('u-career').value = userDraft.career || '미입력';
    document.getElementById('u-region').value = userDraft.region || '미입력';
    const cr = document.getElementById('u-consent-research');
    const cq = document.getElementById('u-consent-quote');
    if (cr) cr.checked = userDraft.consentResearch !== false;
    if (cq) cq.checked = Boolean(userDraft.consentQuote);
    document.getElementById('u-transcript').value = userDraft.transcript || '';
  }

  function updateCloudSyncUI(state, message) {
    lastSyncStatus = { state, message };
    const topBadge = document.getElementById('u-cloud-sync-badge');
    const step3Text = document.getElementById('u-step3-sync-text');

    if (topBadge) {
      if (state === 'saving') {
        topBadge.className = 'badge badge-review';
        topBadge.textContent = 'Firebase 저장 중...';
      } else if (state === 'saved') {
        topBadge.className = 'badge badge-approved';
        topBadge.textContent = '연구 DB 자동 저장 완료';
      } else if (state === 'error') {
        topBadge.className = 'badge badge-danger';
        topBadge.textContent = 'DB 저장 실패 (파일 저장 가능)';
      } else {
        topBadge.className = 'badge badge-hold';
        topBadge.textContent = '자동 저장 대기';
      }
    }
    if (step3Text) {
      step3Text.textContent = message;
    }
  }

  async function autoSaveToFirestore(stageLabel, force = false) {
    saveUserDraft();
    if (!userDraft.transcript.trim()) return { ok: false, skipped: true };

    const approvedCodes = getUserApprovedCodes();
    const signature = JSON.stringify({
      stage: stageLabel,
      transcript: userDraft.transcript,
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch: userDraft.consentResearch,
      consentQuote: userDraft.consentQuote,
      approved: approvedCodes.map((c) => [c.actorId, c.direction, c.systemLayer, c.quote])
    });

    if (!force && signature === lastSyncedSignature) {
      return { ok: true, deduped: true };
    }

    updateCloudSyncUI('saving', '익명 응답을 연구 데이터베이스(Firebase)에 저장하는 중입니다...');

    const payload = {
      sessionKey: userDraft.sessionKey || S.generateId('anon'),
      stage: stageLabel,
      submittedAt: new Date().toISOString(),
      interviewDate: new Date().toISOString().slice(0, 10),
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch: Boolean(userDraft.consentResearch),
      consentQuote: Boolean(userDraft.consentQuote),
      transcript: userDraft.transcript,
      sentencesJson: JSON.stringify(userDraft.sentences || []),
      codesJson: JSON.stringify(userDraft.codes || []),
      approvedCount: approvedCodes.length
    };

    const res = await S.FirestoreClient.createSubmission(payload);
    if (res.ok) {
      lastSyncedSignature = signature;
      const tStr = new Date().toLocaleTimeString('ko-KR');
      updateCloudSyncUI('saved', `Firebase에 익명 응답이 자동 저장되었습니다 (${tStr}).`);
      return res;
    } else {
      updateCloudSyncUI(
        'error',
        `Firebase 저장에 실패했습니다 (${res.error || '네트워크 또는 규칙 확인 필요'}). 아래 [내 응답 파일(.json) 보관]으로 저장할 수 있습니다.`
      );
      return res;
    }
  }

  function retryCloudAutoSave() {
    autoSaveToFirestore('completed', true);
  }

  function onUserTranscriptInput(text) {
    userDraft.transcript = text;
    saveUserDraft();
    updateWritingGuideHints(text);
  }

  // 최소 작성 요소 실시간 안내 (점수나 지어낸 해석 없이, 어떤 영역을 언급했는지만 표시)
  function updateWritingGuideHints(text) {
    const str = String(text || '');
    const norm = S.normalizeForMatch(str);
    const sentences = S.splitSentences(str);

    const hasWho = ['사서교사', '교과교사', '선생님', '담임', '학생', '아이들', '교장', '교감', '학교장', '학부모'].some((k) =>
      norm.includes(S.normalizeForMatch(k))
    );
    const hasHelp = ['학습공동체', '전학공', '도서관', '수행평가', '생성형ai', '에듀테크', '교육과정', '성취기준', '교육청', '학년협의회'].some((k) =>
      norm.includes(S.normalizeForMatch(k))
    );
    const hasHinder = ['시간', '시간표', '입시', '수능', '진도', '예산', '기간제', '계약', '인사이동', '전근', '부담', '부족', '어렵'].some((k) =>
      norm.includes(S.normalizeForMatch(k))
    );
    const hasChange = ['확산', '약속', '역할', '변화', '생기부', '생활기록부', '세특', '설계', '운영', '자리'].some((k) =>
      norm.includes(S.normalizeForMatch(k))
    );

    const setChip = (id, matched) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('is-covered', matched);
    };
    setChip('guide-chk-who', hasWho);
    setChip('guide-chk-help', hasHelp);
    setChip('guide-chk-hinder', hasHinder);
    setChip('guide-chk-change', hasChange);

    const statusBadge = document.getElementById('live-guide-status');
    if (statusBadge) {
      const coreCount = [hasWho, hasHelp, hasHinder].filter(Boolean).length;
      if (sentences.length === 0) {
        statusBadge.className = 'badge badge-hold';
        statusBadge.textContent = '작성 대기 중';
      } else if (coreCount >= 2 && sentences.length >= 2) {
        statusBadge.className = 'badge badge-approved';
        statusBadge.textContent = `문장 ${sentences.length}개 · 핵심 요소 ${coreCount}/3 포함`;
      } else {
        statusBadge.className = 'badge badge-review';
        statusBadge.textContent = `문장 ${sentences.length}개 · 핵심 요소를 조금 더 적어보세요 (${coreCount}/3)`;
      }
    }

    // 실명·학교명·연락처 포함 시 익명 작성 주의 안내
    const piiBox = document.getElementById('u-pii-warning');
    if (piiBox) {
      const spans = S.detectPiiCandidates(str);
      if (spans.length > 0) {
        const samples = Array.from(new Set(spans.map((sp) => `${sp.label}(${sp.value})`))).slice(0, 5);
        piiBox.innerHTML = `<strong>익명 확인 안내:</strong> 개인이나 학교가 드러날 수 있는 표현이 보입니다: ${S.escapeHtml(
          samples.join(', ')
        )}. 필요하면 지우거나 [OO고], [교사 A]처럼 바꾸어 주세요.`;
        piiBox.classList.remove('hidden');
      } else {
        piiBox.classList.add('hidden');
      }
    }
  }

  function loadUserSample(key) {
    if (!key || !USER_SAMPLES[key]) return;
    const s = USER_SAMPLES[key];
    userDraft.schoolLevel = s.schoolLevel;
    userDraft.employment = s.employment;
    userDraft.career = s.career;
    userDraft.region = s.region;
    userDraft.transcript = s.transcript;
    userDraft.sentences = [];
    userDraft.codes = [];
    syncUserFormFromDraft();
    saveUserDraft();
    updateWritingGuideHints(s.transcript);
    S.showToast('예시 이야기를 불러왔습니다. [내 이야기 분석하기]를 눌러 확인해 보세요.');
  }

  function clearUserDraft() {
    userDraft = {
      schoolLevel: '중학교',
      employment: '미입력',
      career: '미입력',
      region: '미입력',
      transcript: '',
      sentences: [],
      codes: []
    };
    document.getElementById('u-sample-select').value = '';
    syncUserFormFromDraft();
    saveUserDraft();
    updateWritingGuideHints('');
    goUserStep(1);
  }

  // ============================================================================
  // 3. 일반 이용자 문장 분리 · 코드 제안 · 승인/수정/제외
  // ============================================================================
  function suggestUserCodesForSentence(sObj) {
    const normSentence = S.normalizeForMatch(sObj.text);
    const negations = S.detectNegationOrMitigation(sObj.text);
    const hasNegation = negations.length > 0;
    const matched = new Map();

    S.DEFAULT_DICTIONARY.forEach((entry) => {
      const actor = baseActors.find((a) => a.id === entry.actorId);
      if (!actor) return;
      const hitTerms = [];
      (entry.terms || []).forEach((t) => {
        const nt = S.normalizeForMatch(t);
        if (nt && normSentence.includes(nt)) hitTerms.push(t);
      });
      if (hitTerms.length > 0 && !matched.has(entry.actorId)) {
        matched.set(entry.actorId, {
          actor,
          defaultDirection: entry.defaultDirection || '판단 보류',
          matchedTerm: hitTerms.join(', ')
        });
      }
    });

    const out = [];
    matched.forEach((info, actorId) => {
      out.push({
        id: S.generateId('ucode'),
        sentenceId: sObj.id,
        quote: sObj.text,
        actorId,
        direction: hasNegation ? '판단 보류' : info.defaultDirection,
        systemLayer: info.actor.defaultLayer || 'Microsystem',
        memo: '',
        status: 'suggested',
        needsReview: hasNegation,
        reviewReason: hasNegation ? `부정·완화 표현 감지(${negations.join(', ')})` : '',
        matchedTerm: info.matchedTerm
      });
    });
    return out;
  }

  function startUserAnalysis() {
    saveUserDraft();
    if (!userDraft.transcript.trim()) {
      S.showToast('먼저 나의 현장 이야기를 입력해 주세요.');
      return;
    }

    const prevText = (userDraft.sentences || []).map((s) => s.text).join('\n');
    const nextSentences = S.splitSentences(userDraft.transcript);
    const nextText = nextSentences.map((s) => s.text).join('\n');

    if (userDraft.sentences.length === 0 || prevText !== nextText) {
      userDraft.sentences = nextSentences;
      const proposals = [];
      nextSentences.forEach((sObj) => proposals.push(...suggestUserCodesForSentence(sObj)));
      userDraft.codes = proposals;
      saveUserDraft();
    }

    userReviewFilter = 'all';
    goUserStep(2);
    // 1단계 분석 시작 시 Firebase에 익명 응답 자동 저장
    autoSaveToFirestore('analyzed', false);
  }

  function goUserStep(stepNum) {
    if (stepNum === 2 && userDraft.sentences.length === 0) {
      if (document.getElementById('u-transcript').value.trim()) {
        startUserAnalysis();
        return;
      }
      S.showToast('먼저 1단계에서 이야기를 입력하고 [내 이야기 분석하기]를 눌러주세요.');
      return;
    }
    userStep = stepNum;
    [1, 2, 3].forEach((n) => {
      document.getElementById(`u-step-panel-${n}`).classList.toggle('hidden', n !== stepNum);
      document.getElementById(`u-step-btn-${n}`).classList.toggle('active', n === stepNum);
    });
    if (stepNum === 2) renderUserStep2();
    if (stepNum === 3) {
      renderUserStep3();
      // 3단계 결과 진입 시 승인 코드 포함 최종본 Firebase 자동 저장
      autoSaveToFirestore('completed', false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setUserReviewFilter(mode) {
    userReviewFilter = mode;
    ['all', 'needsReview', 'approved'].forEach((m) => {
      const id = m === 'needsReview' ? 'u-rev-review' : `u-rev-${m}`;
      document.getElementById(id).classList.toggle('active', m === mode);
    });
    renderUserStep2();
  }

  function approveAllClearUserCodes() {
    let cnt = 0;
    userDraft.codes.forEach((c) => {
      if (c.status === 'suggested' && !c.needsReview) {
        c.status = 'approved';
        cnt += 1;
      }
    });
    saveUserDraft();
    renderUserStep2();
    S.showToast(cnt > 0 ? `명확한 제안 ${cnt}건을 승인했습니다. '확인 필요' 문장은 직접 확인해 주세요.` : '일괄 승인할 일반 제안이 없습니다.');
  }

  function renderUserStep2() {
    const sumEl = document.getElementById('u-step2-summary');
    const listEl = document.getElementById('u-sentences-list');
    if (!sumEl || !listEl) return;

    const approvedN = userDraft.codes.filter((c) => c.status === 'approved').length;
    const reviewN = userDraft.codes.filter((c) => c.status === 'suggested' && c.needsReview).length;
    sumEl.innerHTML = `문장 <strong>${userDraft.sentences.length}</strong>개 · 전체 제안 <strong>${userDraft.codes.length}</strong>건 · 확인 필요 <strong>${reviewN}</strong>건 · <span style="color:var(--help-color);">승인 완료 <strong>${approvedN}</strong>건</span>`;

    const actorOpts = (selId) =>
      baseActors.map((a) => `<option value="${S.escapeHtml(a.id)}" ${a.id === selId ? 'selected' : ''}>${S.escapeHtml(a.label)}</option>`).join('');
    const dirOpts = (selDir) =>
      S.DIRECTIONS.map((d) => `<option value="${S.escapeHtml(d)}" ${d === selDir ? 'selected' : ''}>${S.escapeHtml(d)}</option>`).join('');
    const layerOpts = (selL) =>
      Object.values(S.SYSTEM_LAYERS)
        .map((l) => `<option value="${S.escapeHtml(l.key)}" ${l.key === selL ? 'selected' : ''}>${S.escapeHtml(l.label)}</option>`)
        .join('');

    const cards = [];
    userDraft.sentences.forEach((sObj, idx) => {
      const sCodes = userDraft.codes.filter((c) => c.sentenceId === sObj.id);
      const visible = sCodes.filter((c) => {
        if (userReviewFilter === 'needsReview') return c.needsReview && c.status !== 'approved' && c.status !== 'excluded';
        if (userReviewFilter === 'approved') return c.status === 'approved';
        return true;
      });
      if (userReviewFilter !== 'all' && visible.length === 0) return;

      const codesHtml =
        visible.length === 0
          ? `<div class="empty-suggestion">제안할 코드 없음</div>`
          : visible
              .map((c) => {
                const stBadge =
                  c.status === 'approved'
                    ? '<span class="badge badge-approved">승인됨</span>'
                    : c.status === 'excluded'
                    ? '<span class="badge badge-hold">제외됨</span>'
                    : c.needsReview
                    ? '<span class="badge badge-review">확인 필요</span>'
                    : '<span class="badge badge-hold">제안</span>';
                return `
                  <div class="code-item status-${S.escapeHtml(c.status)} ${c.needsReview && c.status === 'suggested' ? 'needs-review' : ''}">
                    <div class="code-item-top">
                      <div class="btn-group">
                        ${stBadge}
                        <span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span>
                      </div>
                      <div class="btn-group">
                        <button type="button" class="btn btn-sm btn-approve ${c.status === 'approved' ? 'is-active' : ''}" onclick="setUserCodeStatus('${S.escapeHtml(c.id)}', 'approved')">맞아요 (승인)</button>
                        <button type="button" class="btn btn-sm btn-exclude ${c.status === 'excluded' ? 'is-active' : ''}" onclick="setUserCodeStatus('${S.escapeHtml(c.id)}', 'excluded')">제외</button>
                      </div>
                    </div>
                    ${
                      c.needsReview && c.status === 'suggested'
                        ? `<div style="font-size:0.86rem; color:var(--review-color); margin-bottom:8px;">${S.escapeHtml(c.reviewReason)} — 문맥에 맞는 방향을 직접 골라 승인해 주세요.</div>`
                        : ''
                    }
                    <div class="code-item-fields" style="margin-bottom:0;">
                      <div class="form-field">
                        <label class="form-label">관련 요소</label>
                        <select class="select-input" style="padding:6px 8px; font-size:0.9rem;" onchange="updateUserCodeProp('${S.escapeHtml(c.id)}', 'actorId', this.value)">${actorOpts(c.actorId)}</select>
                      </div>
                      <div class="form-field">
                        <label class="form-label">영향 방향</label>
                        <select class="select-input" style="padding:6px 8px; font-size:0.9rem;" onchange="updateUserCodeProp('${S.escapeHtml(c.id)}', 'direction', this.value)">${dirOpts(c.direction)}</select>
                      </div>
                      <div class="form-field">
                        <label class="form-label">환경 층위</label>
                        <select class="select-input" style="padding:6px 8px; font-size:0.9rem;" onchange="updateUserCodeProp('${S.escapeHtml(c.id)}', 'systemLayer', this.value)">${layerOpts(c.systemLayer)}</select>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('');

      cards.push(`
        <article class="sentence-card">
          <div class="sentence-header">
            <p class="sentence-text">${S.escapeHtml(sObj.text)}</p>
            <span style="font-size:0.84rem; font-weight:700; color:var(--text-muted); white-space:nowrap;">문장 ${idx + 1}</span>
          </div>
          ${codesHtml}
          <button type="button" class="btn btn-sm" onclick="addUserManualCode('${S.escapeHtml(sObj.id)}')">+ 이 문장에 요소 직접 추가</button>
        </article>
      `);
    });

    listEl.innerHTML = cards.length > 0 ? cards.join('') : `<div class="empty-suggestion">해당 조건의 문장이 없습니다.</div>`;
  }

  function setUserCodeStatus(codeId, st) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c.status = st;
    saveUserDraft();
    renderUserStep2();
  }

  function updateUserCodeProp(codeId, prop, val) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c[prop] = val;
    if (prop === 'actorId') {
      const a = baseActors.find((x) => x.id === val);
      if (a) c.systemLayer = a.defaultLayer;
    }
    saveUserDraft();
    renderUserStep2();
  }

  function addUserManualCode(sentenceId) {
    const sObj = userDraft.sentences.find((s) => s.id === sentenceId);
    if (!sObj) return;
    userDraft.codes.push({
      id: S.generateId('ucode'),
      sentenceId: sObj.id,
      quote: sObj.text,
      actorId: 'SubjectTeacher',
      direction: '돕는다',
      systemLayer: 'Microsystem',
      memo: '',
      status: 'suggested',
      needsReview: false,
      reviewReason: '',
      matchedTerm: ''
    });
    saveUserDraft();
    renderUserStep2();
  }

  // ============================================================================
  // 4. 일반 이용자 결과 보기 + 익명 응답 JSON 저장 (연구자 전달용)
  // ============================================================================
  function getUserApprovedCodes() {
    return (userDraft.codes || []).filter((c) => c.status === 'approved');
  }

  function renderUserStep3() {
    const approved = getUserApprovedCodes();
    const kpi = document.getElementById('u-kpi-row');
    if (kpi) {
      kpi.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">내가 승인한 요인</div><div class="kpi-value">${approved.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">수업을 돕는 요인</div><div class="kpi-value is-help">${approved.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">수업을 가로막는 요인</div><div class="kpi-value is-hinder">${approved.filter((c) => c.direction === '가로막는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">둘 다 (복합)</div><div class="kpi-value" style="color:var(--both-color);">${approved.filter((c) => c.direction === '둘 다').length}건</div></div>
      `;
    }

    renderUserMap();

    const tableWrap = document.getElementById('u-approved-table-wrap');
    if (tableWrap) {
      if (approved.length === 0) {
        tableWrap.innerHTML = `<div class="empty-suggestion" style="margin:12px;">인터뷰에서 확인되지 않음 (2단계에서 요인을 승인해 주세요.)</div>`;
      } else {
        tableWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>내가 쓴 문장</th><th>관련 요소</th><th>방향</th><th>환경 층위</th></tr>
            </thead>
            <tbody>
              ${approved
                .map((c) => {
                  const a = baseActors.find((x) => x.id === c.actorId);
                  const l = S.SYSTEM_LAYERS[c.systemLayer];
                  return `<tr><td>${S.escapeHtml(c.quote)}</td><td><strong>${S.escapeHtml(a ? a.label : c.actorId)}</strong></td><td><span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span></td><td>${S.escapeHtml(l ? l.label : c.systemLayer)}</td></tr>`;
                })
                .join('')}
            </tbody>
          </table>
        `;
      }
    }
  }

  function toggleUserShowAllActors(checked) {
    userShowAllActors = Boolean(checked);
    renderUserMap();
  }

  function resetUserMapZoom() {
    if (userMapZoom && window.d3) {
      window.d3.select('#user-network-svg').transition().duration(250).call(userMapZoom.transform, window.d3.zoomIdentity);
    }
  }

  function renderUserMap() {
    const approved = getUserApprovedCodes();
    const svgEl = document.getElementById('user-network-svg');
    userMapZoom = S.renderConcentricMapSvg({
      svgElement: svgEl,
      actors: baseActors,
      codes: approved,
      actorJudgments: {},
      showAllActors: userShowAllActors,
      selectedActorId: userSelectedActorId,
      onSelectActor: (aid) => {
        userSelectedActorId = aid;
        renderUserInspector(aid);
        if (window.d3) {
          window.d3.selectAll('#user-network-svg .node-group').classed('selected', (d) => d.id === aid);
        }
      }
    });
    const firstId = approved.length > 0 ? approved[0].actorId : null;
    renderUserInspector(userSelectedActorId || firstId);
  }

  function renderUserInspector(actorId) {
    const panel = document.getElementById('user-map-inspector');
    if (!panel) return;
    if (!actorId) {
      panel.innerHTML = `<h3 class="card-title" style="font-size:1rem;">선택한 요소의 근거 문장</h3><p class="card-desc">인터뷰에서 확인되지 않음. 2단계에서 요인을 승인하면 이곳에 내가 쓴 문장이 표시됩니다.</p>`;
      return;
    }
    const actor = baseActors.find((a) => a.id === actorId);
    const codes = getUserApprovedCodes().filter((c) => c.actorId === actorId);
    panel.innerHTML = `
      <h3 class="card-title" style="font-size:1.05rem;">${S.escapeHtml(actor ? actor.label : actorId)}</h3>
      <p class="card-desc">${S.escapeHtml(actor ? actor.description : '')}</p>
      <div class="form-label" style="margin-bottom:6px;">내가 쓴 근거 문장 (${codes.length}건)</div>
      ${
        codes.length === 0
          ? `<div class="empty-suggestion">인터뷰에서 확인되지 않음</div>`
          : codes
              .map(
                (c) =>
                  `<div class="quote-box ${c.direction === '가로막는다' ? 'is-hinder' : ''}"><span class="badge ${S.getDirectionBadgeClass(
                    c.direction
                  )}">${S.escapeHtml(c.direction)}</span><div style="margin-top:4px;">"${S.escapeHtml(c.quote)}"</div></div>`
              )
              .join('')
      }
    `;
  }

  // 일반 이용자 익명 응답 JSON 다운로드 (관리자 화면에서 불러오기 호환)
  function downloadAnonymousSubmissionJson() {
    saveUserDraft();
    if (!userDraft.transcript.trim()) {
      S.showToast('저장할 내용이 없습니다.');
      return;
    }
    const consentResearch = Boolean(document.getElementById('u-consent-research')?.checked);
    const consentQuote = Boolean(document.getElementById('u-consent-quote')?.checked);
    const submission = {
      type: 'anonymous_user_submission',
      submittedAt: new Date().toISOString(),
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch,
      consentQuote,
      interviewDate: new Date().toISOString().slice(0, 10),
      transcript: userDraft.transcript,
      sentences: userDraft.sentences,
      codes: userDraft.codes
    };
    S.downloadTextFile(
      `익명응답_${userDraft.schoolLevel}_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(submission, null, 2),
      'application/json;charset=utf-8'
    );
    S.showToast('익명 응답 파일(.json)을 저장했습니다.');
  }

  // ============================================================================
  // 5. 공개된 전체 연구 결과 열람 (Firebase /public_results/latest 실시간 + 내 결과 병합)
  // ============================================================================
  async function loadPublicJsonFromServer() {
    // 1순위: Firebase Cloud Firestore (/public_results/latest) 실시간 조회
    const fbRes = await S.FirestoreClient.fetchPublicResults();
    if (fbRes.ok && fbRes.data && Array.isArray(fbRes.data.interviews) && fbRes.data.interviews.length > 0) {
      applyPublicData(fbRes.data, 'Firebase 실시간 공개 결과');
      return;
    }

    // 2순위: 저장소 정적 public.json 조회
    try {
      const resp = await fetch('public.json', { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        if (data && Array.isArray(data.interviews) && data.interviews.length > 0) {
          applyPublicData(data, '저장소 공개 결과(public.json)');
          return;
        }
      }
    } catch (_) {}

    // 3순위: 내장 폴백 데이터 (로컬 file:// 열람 시에도 즉시 표시)
    if (window.ANT_PUBLIC_FALLBACK && Array.isArray(window.ANT_PUBLIC_FALLBACK.interviews) && window.ANT_PUBLIC_FALLBACK.interviews.length > 0) {
      applyPublicData(window.ANT_PUBLIC_FALLBACK, '공개 결과');
      return;
    }

    applyPublicData({ generatedAt: null, actors: [], interviews: [] }, '');
  }

  async function refreshLivePublicResults(silent = false) {
    await loadPublicJsonFromServer();
    if (!silent) S.showToast('Firebase에서 최신 공개 결과를 다시 불러왔습니다.');
  }

  function handleLocalPublicJsonUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        applyPublicData(JSON.parse(String(e.target.result || '')), '로컬 파일');
        S.showToast('public.json 파일을 불러왔습니다.');
      } catch (_) {
        S.showToast('올바른 public.json 형식이 아닙니다.');
      }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  }

  function buildCurrentUserAsPublicEntry() {
    const myApproved = getUserApprovedCodes();
    if (myApproved.length === 0) return null;
    return {
      pseudonymId: '나 (현재 작성)',
      schoolLevel: userDraft.schoolLevel || '중학교',
      career: userDraft.career || '미입력',
      employment: userDraft.employment || '미입력',
      region: userDraft.region || '미입력',
      codes: myApproved.map((c) => ({
        actorId: c.actorId,
        direction: c.direction,
        systemLayer: c.systemLayer,
        quote: c.quote
      })),
      actorJudgments: {},
      translation: {}
    };
  }

  function getAllCombinedInterviews() {
    const remoteList = publicData && Array.isArray(publicData.interviews) ? publicData.interviews : [];
    const includeMineEl = document.getElementById('pub-include-mine');
    const includeMine = includeMineEl ? includeMineEl.checked : true;
    const myEntry = includeMine ? buildCurrentUserAsPublicEntry() : null;
    return myEntry ? [myEntry, ...remoteList] : [...remoteList];
  }

  function applyPublicData(data, sourceLabel = '') {
    publicData = data || { generatedAt: null, actors: [], interviews: [] };
    const metaBar = document.getElementById('public-meta-bar');
    const emptyEl = document.getElementById('public-empty-state');
    const contentEl = document.getElementById('public-content-wrap');

    const remoteInterviews = Array.isArray(publicData.interviews) ? publicData.interviews : [];
    const combined = getAllCombinedInterviews();

    if (combined.length === 0) {
      if (metaBar) {
        metaBar.textContent =
          (publicData && publicData.note) || '아직 Firebase에 게시된 공개 결과가 없습니다. 나의 이야기를 먼저 분석하거나 관리자가 확정한 뒤 확인해 보세요.';
      }
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
      return;
    }

    const genStr = publicData.generatedAt ? new Date(publicData.generatedAt).toLocaleString('ko-KR') : '방금';
    const srcText = sourceLabel ? `[${sourceLabel}] ` : '';
    const myCount = combined.length - remoteInterviews.length;
    if (metaBar) {
      metaBar.textContent = `${srcText}기준 시각: ${genStr} · 다른 참여자 공개 결과 ${remoteInterviews.length}건${
        myCount > 0 ? ' + 나의 분석 결과 1건 함께 표시 중' : ''
      }`;
    }
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
    renderPublicViews();
  }

  function getFilteredPublicInterviews() {
    const combined = getAllCombinedInterviews();
    const fSchool = document.getElementById('pub-filter-school')?.value || 'ALL';
    return combined.filter((it) => fSchool === 'ALL' || it.schoolLevel === fSchool);
  }

  function getPublicActors() {
    const merged = new Map();
    baseActors.forEach((a) => merged.set(a.id, a));
    if (publicData && Array.isArray(publicData.actors)) {
      publicData.actors.forEach((a) => merged.set(a.id, a));
    }
    return Array.from(merged.values());
  }

  function getPublicActorById(actorId) {
    return getPublicActors().find((a) => a.id === actorId) || { id: actorId, label: actorId, actantType: 'NonHumanActor', defaultLayer: 'Microsystem', description: '' };
  }

  function switchPublicTab(tabName) {
    activePublicTab = tabName;
    ['map', 'translation', 'compare'].forEach((t) => {
      document.getElementById(`pub-panel-${t}`).classList.toggle('hidden', t !== tabName);
      document.getElementById(`pub-tab-${t}`).classList.toggle('active', t === tabName);
    });
    if (tabName === 'map') renderPublicMap();
    if (tabName === 'translation') renderPublicTranslation();
    if (tabName === 'compare') renderPublicCompare();
  }

  function renderPublicViews() {
    const interviews = getFilteredPublicInterviews();
    const allCodes = [];
    interviews.forEach((it) => (it.codes || []).forEach((c) => allCodes.push({ ...c, pseudonymId: it.pseudonymId })));

    const sumEl = document.getElementById('pub-filter-summary');
    if (sumEl) sumEl.textContent = `공개 인터뷰 ${interviews.length}건 · 승인 코드 ${allCodes.length}건`;

    const kpiRow = document.getElementById('public-kpi-row');
    if (kpiRow) {
      kpiRow.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">공개 인터뷰</div><div class="kpi-value">${interviews.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">승인 코드 합계</div><div class="kpi-value">${allCodes.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">돕는 관계</div><div class="kpi-value is-help">${allCodes.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">가로막는 관계</div><div class="kpi-value is-hinder">${allCodes.filter((c) => c.direction === '가로막는다').length}건</div></div>
      `;
    }
    switchPublicTab(activePublicTab);
  }

  function resetPublicMapZoom() {
    if (publicMapZoom && window.d3) {
      window.d3.select('#public-network-svg').transition().duration(250).call(publicMapZoom.transform, window.d3.zoomIdentity);
    }
  }

  function renderPublicMap() {
    const interviews = getFilteredPublicInterviews();
    const allCodes = [];
    const mergedJudgments = {};
    interviews.forEach((it) => {
      (it.codes || []).forEach((c) => allCodes.push({ ...c, pseudonymId: it.pseudonymId }));
      Object.entries(it.actorJudgments || {}).forEach(([aid, j]) => {
        if (!mergedJudgments[aid]) mergedJudgments[aid] = { isOPP: false, role: '' };
        if (j.isOPP) mergedJudgments[aid].isOPP = true;
      });
    });

    publicMapZoom = S.renderConcentricMapSvg({
      svgElement: document.getElementById('public-network-svg'),
      actors: getPublicActors(),
      codes: allCodes,
      actorJudgments: mergedJudgments,
      showAllActors: false,
      selectedActorId: publicSelectedActorId,
      onSelectActor: (aid) => {
        publicSelectedActorId = aid;
        renderPublicInspector(aid, allCodes);
      }
    });
    renderPublicInspector(publicSelectedActorId || (allCodes[0] ? allCodes[0].actorId : null), allCodes);
  }

  function renderPublicInspector(actorId, allCodes) {
    const panel = document.getElementById('public-map-inspector');
    if (!panel) return;
    if (!actorId) {
      panel.innerHTML = `<h3 class="card-title" style="font-size:1rem;">행위자 상세</h3><p class="card-desc">지도의 점이나 선을 눌러 보세요.</p>`;
      return;
    }
    const actor = getPublicActorById(actorId);
    const related = (allCodes || []).filter((c) => c.actorId === actorId);
    const helpN = related.filter((c) => c.direction === '돕는다').length;
    const hinderN = related.filter((c) => c.direction === '가로막는다').length;
    const bothN = related.filter((c) => c.direction === '둘 다').length;
    const holdN = related.filter((c) => c.direction === '판단 보류').length;
    const pubQuotes = related.filter((c) => Boolean(c.quote));

    // 참여자별 방향 분포 요약
    const byParticipant = new Map();
    related.forEach((c) => {
      const pid = c.pseudonymId || '-';
      if (!byParticipant.has(pid)) byParticipant.set(pid, []);
      byParticipant.get(pid).push(c.direction);
    });
    const participantRows = Array.from(byParticipant.entries())
      .map(
        ([pid, dirs]) => `
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:6px; font-size:0.88rem;">
          <strong>${S.escapeHtml(pid)}</strong>
          ${dirs.map((d) => `<span class="badge ${S.getDirectionBadgeClass(d)}">${S.escapeHtml(d)}</span>`).join('')}
        </div>
      `
      )
      .join('');

    panel.innerHTML = `
      <h3 class="card-title" style="font-size:1.05rem;">${S.escapeHtml(actor.label)}</h3>
      <p class="card-desc">${S.escapeHtml(actor.description || '')}</p>
      <div class="subtle-box">
        <div>승인 코드 총 <strong>${related.length}건</strong></div>
        <div class="btn-group" style="margin-top:6px;">
          <span class="badge badge-help">돕는 ${helpN}</span>
          <span class="badge badge-hinder">가로막는 ${hinderN}</span>
          <span class="badge badge-both">둘 다 ${bothN}</span>
          <span class="badge badge-hold">판단 보류 ${holdN}</span>
        </div>
      </div>
      <div class="form-label" style="margin-bottom:6px;">참여자별 언급 내역</div>
      <div style="margin-bottom:12px;">${participantRows || '<div class="empty-suggestion">언급 없음</div>'}</div>
      <div class="form-label" style="margin-bottom:6px;">공개 선별 인용문 (${pubQuotes.length}건)</div>
      ${
        pubQuotes.length === 0
          ? `<div class="empty-suggestion">공개 허가된 인용문은 없으며 위 집계 결과만 공개되었습니다.</div>`
          : pubQuotes.map((c) => `<div class="quote-box ${c.direction === '가로막는다' ? 'is-hinder' : ''}"><strong>${S.escapeHtml(c.pseudonymId)}</strong> <span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span><div style="margin-top:4px;">"${S.escapeHtml(c.quote)}"</div></div>`).join('')
      }
    `;
  }

  function renderPublicTranslation() {
    const grid = document.getElementById('public-translation-grid');
    if (!grid) return;
    const interviews = getFilteredPublicInterviews();
    grid.innerHTML = S.TRANSLATION_STAGES.map((st) => {
      const quotes = [];
      let totalLinked = 0;
      interviews.forEach((it) => {
        const t = it.translation && it.translation[st.key];
        if (!t) return;
        totalLinked += t.linkedCount || 0;
        (t.quotes || []).forEach((q) => quotes.push({ pseudonymId: it.pseudonymId, ...q }));
      });
      return `
        <article class="stage-card">
          <h3 class="stage-title">${S.escapeHtml(st.title)}</h3>
          <p class="stage-sub">${S.escapeHtml(st.desc)}</p>
          ${
            quotes.length === 0
              ? `<div class="empty-suggestion">${totalLinked > 0 ? `연결 ${totalLinked}건 (공개 인용문 없음)` : '인터뷰에서 확인되지 않음'}</div>`
              : quotes.map((q) => `<div class="quote-box"><strong>${S.escapeHtml(q.pseudonymId)}</strong><div>"${S.escapeHtml(q.quote)}"</div></div>`).join('')
          }
        </article>
      `;
    }).join('');
  }

  function renderPublicCompare() {
    const wrap = document.getElementById('public-compare-wrap');
    const detail = document.getElementById('public-compare-detail');
    if (!wrap) return;
    if (detail) detail.classList.add('hidden');
    const interviews = getFilteredPublicInterviews();
    const activeIds = new Set();
    interviews.forEach((it) => (it.codes || []).forEach((c) => activeIds.add(c.actorId)));
    if (interviews.length === 0 || activeIds.size === 0) {
      wrap.innerHTML = `<div class="empty-suggestion" style="margin:12px;">비교할 공개 데이터가 없습니다.</div>`;
      return;
    }
    const actors = getPublicActors().filter((a) => activeIds.has(a.id));
    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>행위자</th>${interviews.map((it) => `<th>${S.escapeHtml(it.pseudonymId)}<br /><span style="font-weight:400; font-size:0.8rem;">${S.escapeHtml(it.schoolLevel)}</span></th>`).join('')}</tr></thead>
        <tbody>
          ${actors
            .map((a) => {
              const cells = interviews
                .map((it) => {
                  const codes = (it.codes || []).filter((c) => c.actorId === a.id);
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
                  return `<td><button type="button" class="compare-cell-btn" onclick="showPublicCompareDetail('${S.escapeHtml(it.pseudonymId)}', '${S.escapeHtml(a.id)}')">${badges.join(' ')}</button></td>`;
                })
                .join('');
              return `<tr><td><strong>${S.escapeHtml(a.label)}</strong></td>${cells}</tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  function showPublicCompareDetail(pseudonymId, actorId) {
    const detail = document.getElementById('public-compare-detail');
    const it = getFilteredPublicInterviews().find((i) => i.pseudonymId === pseudonymId);
    const a = getPublicActorById(actorId);
    if (!detail || !it) return;
    const codes = (it.codes || []).filter((c) => c.actorId === actorId);
    const pubQuotes = codes.filter((c) => Boolean(c.quote));
    detail.classList.remove('hidden');
    detail.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <strong>${S.escapeHtml(it.pseudonymId)} — ${S.escapeHtml(a.label)}</strong>
        <button type="button" class="btn btn-sm" onclick="document.getElementById('public-compare-detail').classList.add('hidden')">닫기</button>
      </div>
      ${
        pubQuotes.length === 0
          ? `<div class="empty-suggestion">공개 허가된 인용문이 없습니다. (승인 ${codes.length}건)</div>`
          : pubQuotes.map((c) => `<div class="quote-box">"${S.escapeHtml(c.quote)}"</div>`).join('')
      }
    `;
  }

  Object.assign(window, {
    switchUserMainMode,
    saveUserDraft,
    onUserTranscriptInput,
    loadUserSample,
    clearUserDraft,
    startUserAnalysis,
    goUserStep,
    setUserReviewFilter,
    approveAllClearUserCodes,
    setUserCodeStatus,
    updateUserCodeProp,
    addUserManualCode,
    toggleUserShowAllActors,
    resetUserMapZoom,
    downloadAnonymousSubmissionJson,
    retryCloudAutoSave,
    refreshLivePublicResults,
    handleLocalPublicJsonUpload,
    switchPublicTab,
    renderPublicViews,
    resetPublicMapZoom,
    showPublicCompareDetail,
    __publicApi: {
      applyPublicData,
      getUserDraft: () => userDraft,
      getUserApprovedCodes,
      autoSaveToFirestore,
      getLastSyncStatus: () => lastSyncStatus
    }
  });
})();
