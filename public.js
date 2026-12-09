/**
 * public.js — 일반 이용자 익명 작성·즉시 분석 및 공개된 전체 결과 열람 화면
 * - 1단계(이야기 쓰기) → 2단계(내 협력수업 지도 바로 보기) 2단계 간편 흐름
 * - 프로그램이 1차로 자동 해석하여 지도를 바로 그리며, 원하면 결과 화면 아래 접힌 영역에서 선택 수정 가능
 * - 연구 참여 동의가 체크된 경우에만 연구 보관함으로 전송(관리자 화면에서 연구자가 검토·수정)
 */
(function () {
  'use strict';

  const S = window.ANTShared;
  const USER_DRAFT_KEY = 'ant_user_anonymous_draft_v1';
  const USER_INTRO_DISMISSED_KEY = 'ant_user_intro_dismissed_v1';

  const USER_SAMPLES = {
    mid: {
      schoolLevel: '중학교',
      employment: '정규 사서교사',
      career: '5~10년',
      region: '대도시',
      transcript:
        '올해 뜻이 맞는 교과교사 선생님들과 전문적 학습공동체를 만들었어요.\n' +
        '예산 부족은 예전만큼 심하지 않아요.\n' +
        '국어 선생님과 성취기준 재구성을 함께 하면서 생성형 AI 자료를 검증하는 수행평가를 설계했습니다.\n' +
        '다만 시간표가 빠듯해 협의할 시간을 내기가 어려워서 점심시간을 쪼개서 만났습니다.'
    },
    high: {
      schoolLevel: '고등학교',
      employment: '정규 교과교사',
      career: '10~20년',
      region: '중소도시',
      transcript:
        '고등학교에서는 수능과 입시 때문에 진도 압박이 커서 도서관 협력수업을 시작하기 어렵습니다.\n' +
        '그래도 고교학점제 선택과목에서는 학생들이 학교생활기록부 세특에 담을 탐구를 해야 해서 학교도서관 자료가 꼭 필요합니다.\n' +
        '교장선생님이 교육청 공모 사업으로 예산을 확보해 주셔서 탐구 수업이 자리를 잡아가고 있습니다.'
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

  // 가로막는 요인별 부드러운 참고 안내 (새 19개 요소 ID 기준)
  const NEXT_STEP_SUGGESTIONS = {
    TimetableHours: '긴 프로젝트 대신 1~2차시 분량의 작은 탐구 활동부터 맞추거나, 학년협의회·창체 시간을 함께 활용해 보는 방법도 있습니다.',
    CollegeEntrancePreoccupation: '진도 부담이 큰 시기에는 교과 성취기준과 학생부 세특 기록을 직접 연결하는 짧은 자료 탐색 활동으로 접점을 찾아볼 수 있습니다.',
    SchoolOperationCommittee: '학교 자체 예산이 빠듯하다면 교육청 공모 사업이나 지역 도서관·외부 독서 지원 사업을 함께 살펴보는 것도 한 방법입니다.',
    LibrarianStaffingPolicy: '근무 기간 안에서 완결할 수 있는 한 학기 단위 수업 기록과 매뉴얼을 남겨 두면 다음 해에도 협력이 이어지기 쉬워집니다.',
    PersonnelTransfer: '수업 계획안과 활동지를 학교 공용 폴더에 정리해 두면 담당자가 바뀌어도 협력 경험이 축적되는 데 도움이 됩니다.',
    SubjectTeacher: '모든 교사와 한꺼번에 시작하기보다, 평소 도서관 자료에 관심을 보이는 한두 분의 교과 선생님과 가벼운 공동 수업을 먼저 시도해 볼 수 있습니다.',
    Principal: '학생들의 탐구 결과물이나 짧은 수업 사례를 공유해 두면 교장·교감 선생님의 이해와 행정 지원을 얻는 데 도움이 될 수 있습니다.',
    Student: '학생들이 익숙한 주제나 흥미 있는 매체에서 출발해 짧은 질문 만들기 활동으로 참여 문턱을 낮춰 보는 방법도 있습니다.',
    SchoolLibrary: '도서관 공간이나 자료가 부족할 때는 학급 교실과 온라인 자료 꾸러미를 함께 활용하는 혼합 방식을 고려해 볼 수 있습니다.',
    DigitalTransformation: '디지털·AI 활용이 부담스럽다면 정보 출처 확인이나 팩트체크 한 단계만 수업에 넣어 보는 식으로 범위를 좁혀 시작할 수 있습니다.',
    PerformanceAssessment: '수행평가 채점 부담을 줄이려면 사서교사는 자료 탐색·출처 확인 과정을, 교과교사는 교과 내용 평가를 나누어 맡는 방식을 협의해 볼 수 있습니다.',
    CollaborationCulture: '거창한 공동 수업보다 자료 추천이나 짧은 북큐레이션처럼 부담 없는 접점으로 동료 간 신뢰를 쌓아 가는 방법도 있습니다.',
    PLC: '공식 모임을 새로 만들기 어렵다면 기존 학년·교과 협의회에 10분 안건으로 협력 수업 아이디어를 나누어 보는 것도 방법입니다.',
    OfficeOfEducation: '교육청의 협력수업·독서교육 연수나 공모 사업 안내를 확인해 두면 학교 안 지원 근거를 마련하는 데 도움이 됩니다.',
    PublicLibrary: '학교 장서만으로 부족한 주제는 인근 공공도서관 상호대차나 학부모 명예사서 연계를 살펴보는 것도 한 방법입니다.',
    NationalCurriculum: '교육과정 성취기준 가운데 정보 탐색·비판적 읽기가 포함된 단원 한두 곳만 골라 연결해 보는 접근도 가능합니다.',
    LibraryPromotionAct: '학교도서관진흥법과 교육청 독서교육 기본계획의 관련 조항을 근거 자료로 정리해 두면 학교 안 협의에 도움이 될 수 있습니다.',
    CareerLifeCycle: '처음부터 완성도 높은 수업보다 한 학기 1~2차시 작은 시도를 기록해 두면 해마다 협력 경험이 자연스럽게 쌓입니다.'
  };

  const baseActors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
  let userMainMode = 'write'; // 'write' | 'public'
  let userStep = 1; // 1: 쓰기, 2: 지도 결과 바로 보기
  let userReviewFilter = 'all';
  let userMapController = null;

  let userDraft = {
    schoolLevel: '중학교',
    employment: '미입력',
    career: '미입력',
    region: '미입력',
    consentResearch: false,
    consentQuote: false,
    transcript: '',
    sentences: [],
    codes: [],
    sessionKey: S.generateId('anon')
  };
  let lastSyncedSignature = '';
  let lastSyncStatus = { state: 'local', message: '연구 참여에 동의하지 않아 이 브라우저에만 남아 있습니다.' };

  // 공개 결과 상태
  let publicData = null;
  let activePublicTab = 'map';
  let publicMapController = null;

  window.addEventListener('DOMContentLoaded', async () => {
    loadUserDraft();
    syncUserFormFromDraft();
    updateConsentAndStorageNotice();
    updateWritingGuideHints(userDraft.transcript);
    initIntroModalOnFirstVisit();
    await loadPublicResultsFromServer();
  });

  // ============================================================================
  // 0. 최초 접속 프로그램 소개 팝업 (다시 보지 않기 지원)
  // ============================================================================
  function shouldShowIntroModal() {
    try {
      return localStorage.getItem(USER_INTRO_DISMISSED_KEY) !== '1';
    } catch (_) {
      return true;
    }
  }

  function openIntroModal() {
    const modal = document.getElementById('intro-modal-backdrop');
    if (!modal) return;
    modal.classList.remove('hidden');
    const startBtn = document.getElementById('btn-intro-start');
    if (startBtn) startBtn.focus();
  }

  function dismissIntroModal(neverShowAgain) {
    if (neverShowAgain) {
      try {
        localStorage.setItem(USER_INTRO_DISMISSED_KEY, '1');
      } catch (_) {}
    }
    const modal = document.getElementById('intro-modal-backdrop');
    if (modal) modal.classList.add('hidden');
  }

  function onIntroBackdropClick(event) {
    if (event && event.target && event.target.id === 'intro-modal-backdrop') {
      dismissIntroModal(false);
    }
  }

  function initIntroModalOnFirstVisit() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('intro-modal-backdrop');
        if (modal && !modal.classList.contains('hidden')) {
          dismissIntroModal(false);
        }
      }
    });
    if (shouldShowIntroModal()) {
      openIntroModal();
    }
  }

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

    if (mode === 'write' && userStep === 2) renderUserResults();
    if (mode === 'public') {
      refreshLivePublicResults(true);
    }
  }

  // ============================================================================
  // 2. 일반 이용자 익명 작성 · 동의 처리 · 최소 요소 가이드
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

    // 예전 임시저장에 남은 consentResearch: true를 신뢰하지 않고 매 방문 시 기본 해제로 초기화
    userDraft.consentResearch = false;
    userDraft.consentQuote = false;
    if (!userDraft.sessionKey) userDraft.sessionKey = S.generateId('anon');
  }

  function saveUserDraft() {
    userDraft.schoolLevel = document.getElementById('u-school-level')?.value || '중학교';
    userDraft.employment = document.getElementById('u-employment')?.value || '미입력';
    userDraft.career = document.getElementById('u-career')?.value || '미입력';
    userDraft.region = document.getElementById('u-region')?.value || '미입력';
    const consentResearch = Boolean(document.getElementById('u-consent-research')?.checked);
    const consentQuote = consentResearch && Boolean(document.getElementById('u-consent-quote')?.checked);
    userDraft.consentResearch = consentResearch;
    userDraft.consentQuote = consentQuote;
    userDraft.transcript = document.getElementById('u-transcript')?.value || '';
    if (!userDraft.sessionKey) userDraft.sessionKey = S.generateId('anon');

    try {
      const toStore = { ...userDraft, consentResearch: false, consentQuote: false };
      localStorage.setItem(USER_DRAFT_KEY, JSON.stringify(toStore));
    } catch (_) {}
  }

  function syncUserFormFromDraft() {
    const sl = document.getElementById('u-school-level');
    const emp = document.getElementById('u-employment');
    const car = document.getElementById('u-career');
    const reg = document.getElementById('u-region');
    const cr = document.getElementById('u-consent-research');
    const cq = document.getElementById('u-consent-quote');
    const ta = document.getElementById('u-transcript');

    if (sl) sl.value = userDraft.schoolLevel || '중학교';
    if (emp) emp.value = userDraft.employment || '미입력';
    if (car) car.value = userDraft.career || '미입력';
    if (reg) reg.value = userDraft.region || '미입력';
    if (cr) cr.checked = Boolean(userDraft.consentResearch);
    if (cq) {
      cq.disabled = !userDraft.consentResearch;
      cq.checked = Boolean(userDraft.consentResearch && userDraft.consentQuote);
    }
    const cqLabel = document.getElementById('u-consent-quote-label');
    if (cqLabel) cqLabel.classList.toggle('is-disabled', !userDraft.consentResearch);
    if (ta) ta.value = userDraft.transcript || '';
  }

  function onConsentChange() {
    const cr = document.getElementById('u-consent-research');
    const cq = document.getElementById('u-consent-quote');
    const cqLabel = document.getElementById('u-consent-quote-label');
    const agreed = Boolean(cr && cr.checked);

    if (cq) {
      cq.disabled = !agreed;
      if (!agreed) cq.checked = false;
    }
    if (cqLabel) {
      cqLabel.classList.toggle('is-disabled', !agreed);
    }

    saveUserDraft();
    updateConsentAndStorageNotice();
  }

  function updateConsentAndStorageNotice() {
    const noticeText = document.getElementById('u-storage-notice-text');
    const retryBtn = document.getElementById('btn-retry-cloud-save');
    const agreed = Boolean(userDraft.consentResearch);

    if (!agreed) {
      if (noticeText) {
        noticeText.innerHTML =
          '<span class="nb">연구 참여에 동의하지 않으면</span> <span class="nb">작성 내용은 이 브라우저 안에서만 분석되며 외부로 전송되지 않습니다.</span>';
      }
      if (retryBtn) retryBtn.classList.add('hidden');
      updateCloudSyncUI('local', '연구 참여에 동의하지 않아 외부로 전송되지 않았으며, 이 브라우저에만 남아 있습니다.');
    } else {
      if (noticeText) {
        noticeText.innerHTML =
          '<span class="nb">연구 참여에 동의하셨습니다.</span> <span class="nb">분석 시 익명 응답이 연구 보관함에 저장됩니다. (실명·학교명은 빼고 적어 주세요.)</span>';
      }
      if (retryBtn) retryBtn.classList.remove('hidden');
      if (lastSyncStatus.state !== 'saved' && lastSyncStatus.state !== 'saving') {
        updateCloudSyncUI('ready', '연구 참여에 동의하셨습니다. 분석을 진행하면 연구 보관함에 저장됩니다.');
      }
    }
  }

  function updateCloudSyncUI(state, message) {
    lastSyncStatus = { state, message };
    const topBadge = document.getElementById('u-cloud-sync-badge');
    const step3Text = document.getElementById('u-step3-sync-text');

    if (topBadge) {
      if (state === 'local') {
        topBadge.className = 'badge badge-hold';
        topBadge.textContent = '이 브라우저에서만 분석 (전송 안 함)';
      } else if (state === 'saving') {
        topBadge.className = 'badge badge-review';
        topBadge.textContent = '연구 보관함에 저장 중...';
      } else if (state === 'saved') {
        topBadge.className = 'badge badge-approved';
        topBadge.textContent = '동의함 · 연구 보관함 저장 완료';
      } else if (state === 'error') {
        topBadge.className = 'badge badge-danger';
        topBadge.textContent = '저장 실패 (파일 보관 가능)';
      } else {
        topBadge.className = 'badge badge-help';
        topBadge.textContent = '동의함 · 저장 대기';
      }
    }
    if (step3Text) {
      step3Text.textContent = message;
    }
  }

  async function autoSaveToFirestore(stageLabel, force = false) {
    saveUserDraft();

    if (userDraft.consentResearch !== true) {
      updateConsentAndStorageNotice();
      return { ok: false, noConsent: true };
    }

    if (!userDraft.transcript.trim()) return { ok: false, skipped: true };

    const activeCodes = getUserApprovedCodes();
    const signature = JSON.stringify({
      stage: stageLabel,
      transcript: userDraft.transcript,
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch: true,
      consentQuote: Boolean(userDraft.consentQuote),
      codes: activeCodes.map((c) => [c.actorId, c.direction, c.systemLayer, c.quote, Boolean(c.userConfirmed)])
    });

    if (!force && signature === lastSyncedSignature) {
      return { ok: true, deduped: true };
    }

    updateCloudSyncUI('saving', '익명 응답을 연구 보관함에 저장하는 중입니다...');

    const payload = {
      sessionKey: userDraft.sessionKey || S.generateId('anon'),
      stage: stageLabel,
      submittedAt: new Date().toISOString(),
      interviewDate: new Date().toISOString().slice(0, 10),
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch: true,
      consentQuote: Boolean(userDraft.consentQuote),
      transcript: userDraft.transcript,
      sentencesJson: JSON.stringify(userDraft.sentences || []),
      codesJson: JSON.stringify(userDraft.codes || []),
      approvedCount: activeCodes.length
    };

    const res = await S.FirestoreClient.createSubmission(payload);
    if (res.ok) {
      lastSyncedSignature = signature;
      const tStr = new Date().toLocaleTimeString('ko-KR');
      updateCloudSyncUI('saved', `동의하신 익명 응답이 연구 보관함에 저장되었습니다 (${tStr}).`);
      return res;
    } else {
      updateCloudSyncUI(
        'error',
        '연구 보관함 저장에 실패했습니다. 네트워크 상태를 확인하거나 아래 [내 응답 파일(.json) 보관]으로 저장할 수 있습니다.'
      );
      return res;
    }
  }

  function retryCloudAutoSave() {
    saveUserDraft();
    if (userDraft.consentResearch !== true) {
      updateConsentAndStorageNotice();
      S.showToast('연구 참여에 동의하지 않아 외부로 전송하지 않습니다. 이 브라우저에만 보관됩니다.');
      return { ok: false, noConsent: true };
    }
    return autoSaveToFirestore('completed', true);
  }

  function onUserTranscriptInput(text) {
    userDraft.transcript = text;
    saveUserDraft();
    updateWritingGuideHints(text);
  }

  function updateWritingGuideHints(text) {
    const str = String(text || '');
    const norm = S.normalizeForMatch(str);
    const sentences = S.splitSentences(str);

    const hasWho = ['사서교사', '교과교사', '선생님', '담임', '학생', '아이들', '교장', '교감', '학교장', '학부모'].some((k) =>
      norm.includes(S.normalizeForMatch(k))
    );
    const hasHelp = ['학습공동체', '전학공', '도서관', '수행평가', '생성형ai', '에듀테크', '교육과정', '성취기준', '교육청', '학년협의회', '신뢰'].some((k) =>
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
        statusBadge.textContent = `문장 ${sentences.length}개 · 권장 요소 ${coreCount}/3 포함`;
      } else {
        statusBadge.className = 'badge badge-review';
        statusBadge.textContent = `문장 ${sentences.length}개 · 권장 요소를 조금 더 적어보세요 (${coreCount}/3)`;
      }
    }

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
    S.showToast('예시 이야기를 불러왔습니다. [내 이야기 분석하고 지도 보기]를 눌러 보세요.');
  }

  function clearUserDraft() {
    userDraft = {
      schoolLevel: '중학교',
      employment: '미입력',
      career: '미입력',
      region: '미입력',
      consentResearch: false,
      consentQuote: false,
      transcript: '',
      sentences: [],
      codes: [],
      sessionKey: S.generateId('anon')
    };
    const sel = document.getElementById('u-sample-select');
    if (sel) sel.value = '';
    lastSyncedSignature = '';
    syncUserFormFromDraft();
    saveUserDraft();
    updateConsentAndStorageNotice();
    updateWritingGuideHints('');
    goUserStep(1);
  }

  // ============================================================================
  // 3. 1차 자동 해석 → 바로 지도 보기 (문장 확인은 선택 접기 영역으로 제공)
  // ============================================================================
  function suggestUserCodesForSentence(sObj) {
    const rawList = S.suggestCodesForSentence(sObj, baseActors, S.DEFAULT_DICTIONARY, { idPrefix: 'ucode' });
    return rawList.map((c) => ({
      ...c,
      // 1차 프로그램 자동 해석 결과를 바로 지도에 반영 (방향이 애매한 '판단 보류'는 지도 아래 별도 표시)
      // userConfirmed: false로 기록하여 관리자 화면에서 연구자가 별도 검토·수정할 수 있게 함
      status: 'approved',
      userConfirmed: false
    }));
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
    const optDet = document.getElementById('u-optional-review-details');
    if (optDet) optDet.open = false;

    // 1단계 작성 후 곧바로 협력수업 지도 결과 화면으로 이동
    goUserStep(2);
  }

  function goUserStep(stepNum) {
    const normalizedStep = stepNum >= 2 ? 2 : 1;

    if (normalizedStep === 2 && userDraft.sentences.length === 0) {
      if (document.getElementById('u-transcript')?.value.trim()) {
        startUserAnalysis();
        return;
      }
      S.showToast('먼저 1단계에서 이야기를 입력하고 [내 이야기 분석하고 지도 보기]를 눌러주세요.');
      return;
    }

    userStep = normalizedStep;
    [1, 2].forEach((n) => {
      const panel = document.getElementById(`u-step-panel-${n}`);
      const btn = document.getElementById(`u-step-btn-${n}`);
      if (panel) panel.classList.toggle('hidden', n !== normalizedStep);
      if (btn) btn.classList.toggle('active', n === normalizedStep);
    });

    if (normalizedStep === 2) {
      renderUserResults();
      if (userDraft.consentResearch === true) {
        autoSaveToFirestore('completed', false);
      } else {
        updateConsentAndStorageNotice();
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setUserReviewFilter(mode) {
    userReviewFilter = mode;
    ['all', 'needsReview', 'approved'].forEach((m) => {
      const id = m === 'needsReview' ? 'u-rev-review' : `u-rev-${m}`;
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', m === mode);
    });
    renderOptionalReviewList();
  }

  function getPlainLayerLabel(layerKey) {
    const l = S.SYSTEM_LAYERS[layerKey];
    if (!l) return layerKey;
    return `${l.plainLabel} (${l.label})`;
  }

  function getPlainLayerOptionText(layerObj) {
    return `${layerObj.plainLabel} (${layerObj.label}) — ${layerObj.plainDesc}`;
  }

  function renderOptionalReviewList() {
    const sumEl = document.getElementById('u-step2-summary');
    const listEl = document.getElementById('u-sentences-list');
    if (!sumEl || !listEl) return;

    const approvedCodes = getUserApprovedCodes();
    const directionalN = approvedCodes.filter((c) => c.direction !== '판단 보류').length;
    const holdN = approvedCodes.filter((c) => c.direction === '판단 보류').length;
    const confirmedN = approvedCodes.filter((c) => c.userConfirmed).length;

    sumEl.innerHTML =
      `문장 <strong>${userDraft.sentences.length}</strong>개 · ` +
      `<span style="color:var(--help-color);">지도 반영 <strong>${directionalN}</strong>건</span> · ` +
      `방향 미정 <strong>${holdN}</strong>건 · 직접 수정 <strong>${confirmedN}</strong>건`;

    const selectableActors = baseActors.filter((a) => a.id !== 'TeacherLibrarian');
    const actorOpts = (selId) => {
      const resId = S.resolveActorId(selId, baseActors);
      return selectableActors
        .map((a) => `<option value="${S.escapeHtml(a.id)}" ${a.id === resId ? 'selected' : ''}>${S.escapeHtml(a.label)}</option>`)
        .join('');
    };
    const layerOpts = (rawActorId, selL) => {
      const effL = S.resolveDisplaySystemLayer(rawActorId, selL, baseActors);
      return Object.values(S.SYSTEM_LAYERS)
        .map((l) => `<option value="${S.escapeHtml(l.key)}" ${l.key === effL ? 'selected' : ''}>${S.escapeHtml(getPlainLayerOptionText(l))}</option>`)
        .join('');
    };

    const cards = [];
    userDraft.sentences.forEach((sObj, idx) => {
      const sCodes = userDraft.codes.filter((c) => c.sentenceId === sObj.id);
      const visible = sCodes.filter((c) => {
        if (userReviewFilter === 'needsReview') return c.status !== 'excluded' && c.direction === '판단 보류';
        if (userReviewFilter === 'approved') return c.status === 'approved';
        return true;
      });
      if (userReviewFilter !== 'all' && visible.length === 0) return;

      const codesHtml =
        visible.length === 0
          ? `<div class="empty-suggestion">이 문장에서 자동으로 찾은 요소가 없습니다. 필요하면 아래 버튼으로 직접 추가해 주세요.</div>`
          : visible
              .map((c) => {
                const resolvedId = S.resolveActorId(c.actorId, baseActors);
                const actorObj = baseActors.find((a) => a.id === resolvedId);
                const actorLabel = actorObj ? actorObj.label : c.actorId;
                const isApproved = c.status === 'approved';
                const isExcluded = c.status === 'excluded';
                const isHold = isApproved && c.direction === '판단 보류';

                const stBadge = isExcluded
                  ? '<span class="badge badge-hold">제외됨</span>'
                  : isHold
                  ? '<span class="badge badge-review">방향 미정</span>'
                  : c.userConfirmed
                  ? '<span class="badge badge-approved">직접 수정함</span>'
                  : '<span class="badge badge-new">자동 해석</span>';

                return `
                  <div class="code-item status-${S.escapeHtml(c.status)} ${isHold ? 'needs-review' : ''}">
                    <div class="code-item-top">
                      <div class="btn-group">
                        <strong style="font-size: 0.98rem;">${S.escapeHtml(actorLabel)}</strong>
                        ${stBadge}
                        ${isApproved && !isHold ? `<span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span>` : ''}
                      </div>
                      <div class="dir-choice-group" role="group" aria-label="${S.escapeHtml(actorLabel)} 영향 방향 선택">
                        <button type="button" class="btn btn-sm btn-dir-help ${isApproved && c.direction === '돕는다' ? 'is-active' : ''}" onclick="chooseUserCodeDirection('${S.escapeHtml(c.id)}', '돕는다')">돕는다</button>
                        <button type="button" class="btn btn-sm btn-dir-hinder ${isApproved && c.direction === '가로막는다' ? 'is-active' : ''}" onclick="chooseUserCodeDirection('${S.escapeHtml(c.id)}', '가로막는다')">막는다</button>
                        <button type="button" class="btn btn-sm btn-dir-both ${isApproved && c.direction === '둘 다' ? 'is-active' : ''}" onclick="chooseUserCodeDirection('${S.escapeHtml(c.id)}', '둘 다')">둘 다</button>
                        <button type="button" class="btn btn-sm btn-exclude ${isExcluded ? 'is-active' : ''}" onclick="excludeUserCode('${S.escapeHtml(c.id)}')">아니에요</button>
                      </div>
                    </div>
                    ${
                      isHold
                        ? `<div style="font-size:0.86rem; color:var(--review-color); margin-bottom:6px;">${S.escapeHtml(
                            c.reviewReason || '방향이 뚜렷하지 않아 지도 아래에 따로 표시했습니다.'
                          )}</div>`
                        : ''
                    }
                    <details class="code-more-details">
                      <summary>자세히 (관련 요소 · 영향 범위 바꾸기)</summary>
                      <div class="code-item-fields" style="margin-bottom:0;">
                        <div class="form-field">
                          <label class="form-label">관련 요소</label>
                          <select class="select-input" style="padding:6px 8px; font-size:0.9rem;" onchange="updateUserCodeProp('${S.escapeHtml(c.id)}', 'actorId', this.value)">${actorOpts(c.actorId)}</select>
                        </div>
                        <div class="form-field">
                          <label class="form-label">영향 범위</label>
                          <select class="select-input" style="padding:6px 8px; font-size:0.9rem;" onchange="updateUserCodeProp('${S.escapeHtml(c.id)}', 'systemLayer', this.value)">${layerOpts(c.actorId, c.systemLayer)}</select>
                        </div>
                      </div>
                    </details>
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

  function syncAfterOptionalEdit() {
    saveUserDraft();
    renderUserResults();
    if (userDraft.consentResearch === true) {
      autoSaveToFirestore('completed', false);
    }
  }

  function chooseUserCodeDirection(codeId, direction) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c.direction = direction;
    c.status = 'approved';
    c.needsReview = false;
    c.userConfirmed = true;
    syncAfterOptionalEdit();
  }

  function excludeUserCode(codeId) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c.status = 'excluded';
    c.userConfirmed = true;
    syncAfterOptionalEdit();
  }

  function setUserCodeStatus(codeId, st) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c.status = st;
    c.userConfirmed = true;
    syncAfterOptionalEdit();
  }

  function updateUserCodeProp(codeId, prop, val) {
    const c = userDraft.codes.find((x) => x.id === codeId);
    if (!c) return;
    c[prop] = val;
    c.userConfirmed = true;
    if (prop === 'actorId') {
      const a = baseActors.find((x) => x.id === val);
      if (a) c.systemLayer = a.defaultLayer;
    }
    syncAfterOptionalEdit();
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
      status: 'approved',
      userConfirmed: true,
      needsReview: false,
      reviewReason: '',
      matchedTerm: ''
    });
    syncAfterOptionalEdit();
    S.showToast('새 요소를 추가해 지도에 반영했습니다.');
  }

  // ============================================================================
  // 4. 다섯 체계별로 보기 공통 렌더러 (내 결과 & 공개 결과)
  // ============================================================================
  function renderSystemsBreakdown(gridEl, mapData, unit, onPickActorId) {
    if (!gridEl) return;
    const nodes = (mapData && mapData.nodes) || [];

    gridEl.innerHTML = S.ECO_MAP_SYS.map(([sysKey, shortKey, plainLabel, formalLabel]) => {
      const layerObj = S.SYSTEM_LAYERS[sysKey];
      const sysNodes = nodes.filter((n) => n.sys === shortKey);
      const helpNodes = sysNodes.filter((n) => n.h > 0).sort((a, b) => b.h - a.h);
      const blockNodes = sysNodes.filter((n) => n.b > 0).sort((a, b) => b.b - a.b);

      const helpHtml =
        helpNodes.length === 0
          ? '<div class="system-empty">아직 언급 없음</div>'
          : `<div class="system-pills">${helpNodes
              .map(
                (n) =>
                  `<button type="button" class="system-pill ${n.kind === 'both' ? 'is-both' : 'is-help'}" data-sys-actor="${S.escapeHtml(
                    n.id
                  )}">${S.escapeHtml(n.name)} · ${n.h}${unit}</button>`
              )
              .join('')}</div>`;

      const blockHtml =
        blockNodes.length === 0
          ? '<div class="system-empty">아직 언급 없음</div>'
          : `<div class="system-pills">${blockNodes
              .map(
                (n) =>
                  `<button type="button" class="system-pill ${n.kind === 'both' ? 'is-both' : 'is-block'}" data-sys-actor="${S.escapeHtml(
                    n.id
                  )}">${S.escapeHtml(n.name)} · ${n.b}${unit}</button>`
              )
              .join('')}</div>`;

      return `
        <article class="system-card">
          <div class="system-card-head">
            <h4 class="system-card-title">${S.escapeHtml(plainLabel)}</h4>
            <span class="system-card-formal">${S.escapeHtml(formalLabel)}</span>
          </div>
          <p class="system-card-desc">${S.escapeHtml(layerObj ? layerObj.plainDesc : '')}</p>
          <div>
            <div class="system-group-title is-help">＋ 힘이 되는 것</div>
            ${helpHtml}
          </div>
          <div>
            <div class="system-group-title is-block">－ 어려운 것</div>
            ${blockHtml}
          </div>
        </article>
      `;
    }).join('');

    gridEl.querySelectorAll('[data-sys-actor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const aid = btn.getAttribute('data-sys-actor');
        if (onPickActorId) onPickActorId(aid);
      });
    });
  }

  // ============================================================================
  // 5. 일반 이용자 결과 보기 (요약 문장 · 다음 걸음 · 새 협력수업 지도 · 체계별 · 표)
  // ============================================================================
  function getUserApprovedCodes() {
    return (userDraft.codes || []).filter((c) => c.status === 'approved');
  }

  function getActorLabel(actorId) {
    const resolvedId = S.resolveActorId(actorId, baseActors);
    const a = baseActors.find((x) => x.id === resolvedId);
    return a ? a.label : actorId;
  }

  function renderUserSummaryAndNextSteps(mapData) {
    const summaryEl = document.getElementById('u-result-summary');
    const nextEl = document.getElementById('u-next-steps');
    const nodes = (mapData && mapData.nodes) || [];
    const holdNodes = (mapData && mapData.holdOnlyNodes) || [];

    const helpActors = nodes.filter((n) => n.kind === 'help').sort((a, b) => b.h - a.h);
    const hinderActors = nodes.filter((n) => n.kind === 'block').sort((a, b) => b.b - a.b);
    const bothActors = nodes.filter((n) => n.kind === 'both').sort((a, b) => b.n - a.n);

    const fmtNames = (arr) => arr.slice(0, 3).map((x) => x.name).join(', ');

    if (summaryEl) {
      if (nodes.length === 0 && holdNodes.length === 0) {
        summaryEl.classList.add('hidden');
      } else {
        summaryEl.classList.remove('hidden');
        const helpPart =
          helpActors.length > 0
            ? `협력을 돕는 것은 <strong>${helpActors.length}가지</strong>(${S.escapeHtml(fmtNames(helpActors))}${helpActors.length > 3 ? ' 등' : ''})`
            : '협력을 돕는 요인은 아직 뚜렷하게 잡히지 않았고';
        const hinderPart =
          hinderActors.length > 0
            ? `어렵게 하는 것은 <strong>${hinderActors.length}가지</strong>(${S.escapeHtml(fmtNames(hinderActors))}${hinderActors.length > 3 ? ' 등' : ''})`
            : '어렵게 하는 요인은 아직 뚜렷하게 잡히지 않았습니다';
        const bothPart =
          bothActors.length > 0
            ? ` 힘도 되고 어렵게도 하는 요소는 <strong>${bothActors.length}가지</strong>(${S.escapeHtml(fmtNames(bothActors))})입니다.`
            : '';
        const holdPart =
          holdNodes.length > 0
            ? ` 방향이 애매한 요소 <strong>${holdNodes.length}가지</strong>는 지도 아래에 따로 모아 두었습니다.`
            : '';

        summaryEl.innerHTML =
          `<strong>한눈에 보는 요약:</strong> 지금 이야기에서는 ${helpPart}, ${hinderPart}${hinderActors.length > 0 ? '입니다.' : ''}${bothPart}${holdPart}`;
      }
    }

    if (nextEl) {
      const challengeActors = [...hinderActors, ...bothActors];
      if (challengeActors.length === 0) {
        nextEl.classList.add('hidden');
        nextEl.innerHTML = '';
      } else {
        const rows = challengeActors.map((item) => {
          const hint =
            NEXT_STEP_SUGGESTIONS[item.id] ||
            '부담이 적은 범위에서 동료 교사나 학교 구성원과 작은 협력 사례를 먼저 나누어 보는 것도 방법입니다.';
          return `<li><strong>${S.escapeHtml(item.name)}:</strong> ${S.escapeHtml(hint)}</li>`;
        });
        nextEl.innerHTML = `
          <strong>참고해 볼 만한 다음 걸음</strong>
          <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 2px;">정답이 아니라 학교 상황에 맞게 가볍게 참고해 보실 수 있는 제안입니다.</div>
          <ul>${rows.join('')}</ul>
        `;
        nextEl.classList.remove('hidden');
      }
    }
  }

  function renderUserResults() {
    const approved = getUserApprovedCodes();
    const zeroGuide = document.getElementById('u-zero-match-guide');
    if (zeroGuide) {
      zeroGuide.classList.toggle('hidden', approved.length > 0);
    }

    const kpi = document.getElementById('u-kpi-row');
    if (kpi) {
      kpi.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">찾은 요인</div><div class="kpi-value">${approved.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">수업을 돕는 요인</div><div class="kpi-value is-help">${approved.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">어렵게 하는 요인</div><div class="kpi-value is-hinder">${approved.filter((c) => c.direction === '가로막는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">둘 다 / 방향 미정</div><div class="kpi-value" style="color:var(--both-color);">${approved.filter((c) => c.direction === '둘 다' || c.direction === '판단 보류').length}건</div></div>
      `;
    }

    const mount = document.getElementById('user-eco-map-mount');
    userMapController = S.renderEcoCollabMap({
      container: mount,
      actors: baseActors,
      codes: approved,
      countMode: 'mentions',
      onlyPublicQuotes: false
    });

    renderUserSummaryAndNextSteps(userMapController);

    renderSystemsBreakdown(document.getElementById('user-systems-grid'), userMapController, '번', (aid) => {
      if (userMapController) {
        userMapController.selectByActorId(aid);
        if (mount) mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    renderOptionalReviewList();

    const keyEl = document.getElementById('u-session-key-value');
    if (keyEl) keyEl.textContent = userDraft.sessionKey || '-';

    updateConsentAndStorageNotice();

    const tableWrap = document.getElementById('u-approved-table-wrap');
    if (tableWrap) {
      if (approved.length === 0) {
        tableWrap.innerHTML = `<div class="empty-suggestion" style="margin:12px;">아직 자동으로 찾은 요인이 없습니다. 이야기를 조금 더 적어 보시거나 위 [직접 고쳐 보기]에서 요소를 추가할 수 있습니다.</div>`;
      } else {
        tableWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>내가 쓴 문장</th><th>관련 요소</th><th>방향</th><th>영향 범위</th><th>구분</th></tr>
            </thead>
            <tbody>
              ${approved
                .map((c) => {
                  const aLabel = getActorLabel(c.actorId);
                  const effLayer = S.resolveDisplaySystemLayer(c.actorId, c.systemLayer, baseActors);
                  const lLabel = getPlainLayerLabel(effLayer);
                  const confText = c.userConfirmed ? '직접 수정' : '자동 해석';
                  return `<tr><td>${S.escapeHtml(c.quote)}</td><td><strong>${S.escapeHtml(aLabel)}</strong></td><td><span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span></td><td>${S.escapeHtml(lLabel)}</td><td><span class="badge ${c.userConfirmed ? 'badge-approved' : 'badge-new'}">${confText}</span></td></tr>`;
                })
                .join('')}
            </tbody>
          </table>
        `;
      }
    }
  }

  function copyUserSessionKey() {
    const key = userDraft.sessionKey || '';
    if (!key) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(key).then(
        () => S.showToast('응답 번호를 복사했습니다.'),
        () => S.showToast(`응답 번호: ${key}`)
      );
    } else {
      S.showToast(`응답 번호: ${key}`);
    }
  }

  function downloadAnonymousSubmissionJson() {
    saveUserDraft();
    if (!userDraft.transcript.trim()) {
      S.showToast('저장할 내용이 없습니다.');
      return;
    }
    const submission = {
      type: 'anonymous_user_submission',
      sessionKey: userDraft.sessionKey,
      submittedAt: new Date().toISOString(),
      schoolLevel: userDraft.schoolLevel,
      employment: userDraft.employment,
      career: userDraft.career,
      region: userDraft.region,
      consentResearch: Boolean(userDraft.consentResearch),
      consentQuote: Boolean(userDraft.consentResearch && userDraft.consentQuote),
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
    S.showToast('내 응답 파일(.json)을 저장했습니다.');
  }

  // ============================================================================
  // 6. 공개된 전체 연구 결과 열람 + 내 결과 병합
  // ============================================================================
  async function loadPublicResultsFromServer() {
    const fbRes = await S.FirestoreClient.fetchPublicResults();
    if (fbRes.ok && fbRes.data && Array.isArray(fbRes.data.interviews) && fbRes.data.interviews.length > 0) {
      applyPublicData(fbRes.data, '실시간 공개 결과');
      return;
    }

    try {
      const resp = await fetch('public.json', { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        if (data && Array.isArray(data.interviews) && data.interviews.length > 0) {
          applyPublicData(data, '공개 결과');
          return;
        }
      }
    } catch (_) {}

    if (window.ANT_PUBLIC_FALLBACK && Array.isArray(window.ANT_PUBLIC_FALLBACK.interviews) && window.ANT_PUBLIC_FALLBACK.interviews.length > 0) {
      applyPublicData(window.ANT_PUBLIC_FALLBACK, '공개 결과');
      return;
    }

    applyPublicData({ generatedAt: null, actors: [], interviews: [] }, '');
  }

  async function refreshLivePublicResults(silent = false) {
    await loadPublicResultsFromServer();
    if (!silent) S.showToast('최신 공개 결과를 다시 불러왔습니다.');
  }

  function buildCurrentUserAsPublicEntry() {
    const myApproved = getUserApprovedCodes();
    if (myApproved.length === 0) return null;
    const canShowQuote = Boolean(userDraft.consentResearch && userDraft.consentQuote);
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
        quote: canShowQuote ? c.quote : null
      })),
      actorJudgments: {}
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
          (publicData && publicData.note) || '아직 게시된 공개 결과가 없습니다. 나의 이야기를 먼저 분석한 뒤 확인해 보세요.';
      }
      if (emptyEl) emptyEl.classList.remove('hidden');
      if (contentEl) contentEl.classList.add('hidden');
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
    if (emptyEl) emptyEl.classList.add('hidden');
    if (contentEl) contentEl.classList.remove('hidden');
    renderPublicViews();
  }

  function getFilteredPublicInterviews() {
    const combined = getAllCombinedInterviews();
    const fSchool = document.getElementById('pub-filter-school')?.value || 'ALL';
    return combined.filter((it) => fSchool === 'ALL' || it.schoolLevel === fSchool);
  }

  function getPublicActors() {
    const merged = new Map();
    const replacesMap = S.buildReplacesMap(baseActors);
    if (publicData && Array.isArray(publicData.actors)) {
      publicData.actors.forEach((a) => {
        if (a && a.id && !replacesMap[a.id]) {
          merged.set(a.id, a);
        }
      });
    }
    baseActors.forEach((a) => merged.set(a.id, a));
    return Array.from(merged.values());
  }

  function getPublicActorById(actorId) {
    const list = getPublicActors();
    const resolvedId = S.resolveActorId(actorId, list);
    return (
      list.find((a) => a.id === resolvedId) ||
      list.find((a) => a.id === actorId) || {
        id: resolvedId || actorId,
        label: resolvedId || actorId,
        actantType: 'NonHumanActor',
        defaultLayer: 'Microsystem',
        description: ''
      }
    );
  }

  function switchPublicTab(tabName) {
    activePublicTab = tabName;
    ['map', 'systems', 'compare'].forEach((t) => {
      const panel = document.getElementById(`pub-panel-${t}`);
      const btn = document.getElementById(`pub-tab-${t}`);
      if (panel) panel.classList.toggle('hidden', t !== tabName);
      if (btn) btn.classList.toggle('active', t === tabName);
    });
    if (tabName === 'map') renderPublicMap();
    if (tabName === 'systems') renderPublicSystems();
    if (tabName === 'compare') renderPublicCompare();
  }

  function getFilteredPublicCodes() {
    const interviews = getFilteredPublicInterviews();
    const allCodes = [];
    interviews.forEach((it) => {
      (it.codes || []).forEach((c) => allCodes.push({ ...c, pseudonymId: it.pseudonymId }));
    });
    return { interviews, allCodes };
  }

  function renderPublicViews() {
    const { interviews, allCodes } = getFilteredPublicCodes();

    const sumEl = document.getElementById('pub-filter-summary');
    if (sumEl) sumEl.textContent = `참여자 ${interviews.length}명 · 확인한 요인 ${allCodes.length}건`;

    const kpiRow = document.getElementById('public-kpi-row');
    if (kpiRow) {
      kpiRow.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">공개 참여 사례</div><div class="kpi-value">${interviews.length}명</div></div>
        <div class="kpi-box"><div class="kpi-label">확인한 요인 합계</div><div class="kpi-value">${allCodes.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">돕는 관계</div><div class="kpi-value is-help">${allCodes.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">어렵게 하는 관계</div><div class="kpi-value is-hinder">${allCodes.filter((c) => c.direction === '가로막는다').length}건</div></div>
      `;
    }

    const showCompare = interviews.length > 0 && allCodes.length > 0;
    const cmpTabBtn = document.getElementById('pub-tab-compare');
    if (cmpTabBtn) cmpTabBtn.classList.toggle('hidden', !showCompare);
    if (activePublicTab === 'compare' && !showCompare) activePublicTab = 'map';

    switchPublicTab(activePublicTab);
  }

  function renderPublicMap() {
    const { allCodes } = getFilteredPublicCodes();
    const mount = document.getElementById('public-eco-map-mount');
    publicMapController = S.renderEcoCollabMap({
      container: mount,
      actors: getPublicActors(),
      codes: allCodes,
      countMode: 'participants',
      onlyPublicQuotes: true
    });
  }

  function renderPublicSystems() {
    const { allCodes } = getFilteredPublicCodes();
    const agg = S.aggregateEcoMapData({
      actors: getPublicActors(),
      codes: allCodes,
      countMode: 'participants',
      onlyPublicQuotes: true
    });

    renderSystemsBreakdown(document.getElementById('public-systems-grid'), agg, '명', (aid) => {
      switchPublicTab('map');
      if (publicMapController) {
        publicMapController.selectByActorId(aid);
      }
      const mount = document.getElementById('public-eco-map-mount');
      if (mount) mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function renderPublicCompare() {
    const wrap = document.getElementById('public-compare-wrap');
    const detail = document.getElementById('public-compare-detail');
    if (!wrap) return;
    if (detail) detail.classList.add('hidden');
    const interviews = getFilteredPublicInterviews();
    const pubActors = getPublicActors();
    const activeIds = new Set();
    interviews.forEach((it) =>
      (it.codes || []).forEach((c) => {
        const rid = S.resolveActorId(c.actorId, pubActors);
        if (rid && rid !== 'TeacherLibrarian') activeIds.add(rid);
      })
    );
    if (interviews.length === 0 || activeIds.size === 0) {
      wrap.innerHTML = `<div class="empty-suggestion" style="margin:12px;">비교할 공개 데이터가 없습니다.</div>`;
      return;
    }
    const actors = pubActors.filter((a) => activeIds.has(a.id));
    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>관련 요소</th>${interviews.map((it) => `<th>${S.escapeHtml(it.pseudonymId)}<br /><span style="font-weight:400; font-size:0.8rem;">${S.escapeHtml(it.schoolLevel)}</span></th>`).join('')}</tr></thead>
        <tbody>
          ${actors
            .map((a) => {
              const cells = interviews
                .map((it) => {
                  const codes = (it.codes || []).filter((c) => S.resolveActorId(c.actorId, pubActors) === a.id);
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
    const pubActors = getPublicActors();
    const a = getPublicActorById(actorId);
    if (!detail || !it) return;
    const codes = (it.codes || []).filter((c) => S.resolveActorId(c.actorId, pubActors) === a.id);
    const pubQuotes = codes.filter((c) => Boolean(c.quote));
    detail.classList.remove('hidden');
    detail.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <strong>${S.escapeHtml(it.pseudonymId)} — ${S.escapeHtml(a.label)}</strong>
        <button type="button" class="btn btn-sm" onclick="document.getElementById('public-compare-detail').classList.add('hidden')">닫기</button>
      </div>
      ${
        pubQuotes.length === 0
          ? `<div class="empty-suggestion">공개 허가된 인용문이 없습니다. (확인한 요인 ${codes.length}건)</div>`
          : pubQuotes.map((c) => `<div class="quote-box">"${S.escapeHtml(c.quote)}"</div>`).join('')
      }
    `;
  }

  Object.assign(window, {
    openIntroModal,
    dismissIntroModal,
    onIntroBackdropClick,
    switchUserMainMode,
    saveUserDraft,
    onConsentChange,
    onUserTranscriptInput,
    loadUserSample,
    clearUserDraft,
    startUserAnalysis,
    goUserStep,
    setUserReviewFilter,
    chooseUserCodeDirection,
    excludeUserCode,
    setUserCodeStatus,
    updateUserCodeProp,
    addUserManualCode,
    copyUserSessionKey,
    downloadAnonymousSubmissionJson,
    retryCloudAutoSave,
    refreshLivePublicResults,
    switchPublicTab,
    renderPublicViews,
    showPublicCompareDetail,
    __publicApi: {
      applyPublicData,
      getUserDraft: () => userDraft,
      getUserApprovedCodes,
      autoSaveToFirestore,
      getLastSyncStatus: () => lastSyncStatus,
      suggestUserCodesForSentence,
      getPublicActors,
      getUserMapController: () => userMapController,
      getPublicMapController: () => publicMapController
    }
  });
})();
