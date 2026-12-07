/**
 * shared.js — 관리자 화면(admin.html)과 공개 열람 화면(index.html) 공통 모듈
 * 빌드 도구 없는 순수 브라우저 JS + D3.js v7
 */
(function (global) {
  'use strict';

  const STORAGE_KEY_WORKSPACE = 'ant_qual_workspace_v3';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeForMatch(text) {
    return String(text || '').toLowerCase().replace(/\s+/g, '');
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function csvCell(val) {
    return `"${String(val == null ? '' : val).replace(/"/g, '""')}"`;
  }

  function downloadTextFile(filename, text, mimeType) {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = String(message || '');
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  const SYSTEM_LAYERS = {
    Microsystem: {
      key: 'Microsystem',
      label: '미시체계',
      order: 1,
      radiusRatio: 0.22,
      desc: '사서교사가 직접 만나고 상호작용하는 가장 가까운 환경'
    },
    Mesosystem: {
      key: 'Mesosystem',
      label: '중간체계',
      order: 2,
      radiusRatio: 0.38,
      desc: '사서교사가 참여하는 환경들 사이의 관계'
    },
    Exosystem: {
      key: 'Exosystem',
      label: '외체계',
      order: 3,
      radiusRatio: 0.54,
      desc: '사서교사가 직접 참여하지 않지만 영향을 주는 환경'
    },
    Macrosystem: {
      key: 'Macrosystem',
      label: '거시체계',
      order: 4,
      radiusRatio: 0.70,
      desc: '법률, 국가 교육과정, 입시 분위기 등 큰 틀의 제도와 문화'
    },
    Chronosystem: {
      key: 'Chronosystem',
      label: '시간체계',
      order: 5,
      radiusRatio: 0.86,
      desc: '경력 변화, 인사이동, 기술 전환 등 시간의 흐름에 따른 변화'
    }
  };

  const INTERVIEW_STATUSES = ['입력됨', '익명화 완료', '검토 중', '확정'];
  const DIRECTIONS = ['돕는다', '가로막는다', '둘 다', '판단 보류'];

  const ROLE_OPTIONS = [
    { value: '', label: '미지정 (인터뷰 근거로 연구자가 판단)' },
    { value: 'Mediator', label: '적극적 변화 촉진 (매개자, Mediator)' },
    { value: 'Intermediary', label: '단순 전달·연결 (중간 전달자, Intermediary)' },
    { value: 'BlackBox', label: '굳어진 구조·제도 (블랙박스, BlackBox)' }
  ];

  const TRANSLATION_STAGES = [
    {
      key: 'problematization',
      title: '1. 문제 제기하기 (문제제기, Problematization)',
      desc: '협력의 필요성을 설정하고 핵심 길목(필수통과지점, OPP)을 제안하는 장면'
    },
    {
      key: 'interessement',
      title: '2. 관심 모으기 (관심끌기, Interessement)',
      desc: '다른 행위자가 참여하도록 유인하거나 부담을 덜어주는 장면'
    },
    {
      key: 'enrolment',
      title: '3. 역할 약속하기 (등록하기, Enrolment)',
      desc: '수업 계획, 시간표, 평가 기준에서 각자의 역할을 합의하는 장면'
    },
    {
      key: 'mobilization',
      title: '4. 학교 전체로 넓히기 (동원하기, Mobilization)',
      desc: '협력이 학교 전체나 외부 지원으로 확산되고 지지받는 장면'
    }
  ];

  const NEGATION_MITIGATION_PATTERNS = [
    '없다', '없어', '없었', '없지', '없는', '없습',
    '않다', '않아', '않았', '않고', '않는', '않지만', '않습',
    '예전만큼', '덜었다', '덜어', '덜하', '줄었다', '줄어',
    '해소', '극복', '완화', '아니라', '아닌', '아닙니다', '아니에요',
    '심하지', '나아졌', '괜찮'
  ];

  const DEFAULT_TTL_CONTENT = `@prefix : <http://example.org/ant-library-collab#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

### 1. 미시체계 (기준 인물: 사서교사)
:TeacherLibrarian a :HumanActor ;
    :belongsToSystem :Microsystem ;
    :label "사서교사" ;
    :description "생태체계의 기준 인물. 학교도서관 운영과 독서·정보활용·협력수업을 이끄는 주체" .

:SubjectTeacher a :HumanActor ;
    :belongsToSystem :Microsystem ;
    :label "교과교사" ;
    :description "교과 교육과정을 담당하며 사서교사와 협동 수업을 설계·실행하는 교사" .

:Student a :HumanActor ;
    :belongsToSystem :Microsystem ;
    :label "학생" ;
    :description "도서관 협력수업에 참여하며 자료 탐색과 탐구 활동을 수행하는 학습자" .

:SchoolLibrary a :NonHumanActor ;
    :belongsToSystem :Microsystem ;
    :label "학교도서관" ;
    :description "실물 장서, 전자자료, 학습 공간을 제공하는 물리적·정보적 환경" .

:PerformanceAssessment a :NonHumanActor ;
    :belongsToSystem :Microsystem ;
    :label "수행평가" ;
    :description "탐구 과정과 결과물을 평가하는 도구이자 수업 설계와 직결되는 평가 장치" .

### 2. 중간체계 (사서교사가 참여하는 환경들 사이의 관계)
:PLC a :HumanActor ;
    :belongsToSystem :Mesosystem ;
    :label "전문적 학습공동체" ;
    :description "사서교사와 교과교사가 동료 연구자로 모여 수업을 공동 연구하는 교내 학습 조직" .

:GradeLevelCouncil a :HumanActor ;
    :belongsToSystem :Mesosystem ;
    :label "학년협의회" ;
    :description "같은 학년 교사들과 사서교사가 학사 일정과 수업 진도를 조율하는 회의체" .

:TimetableHours a :NonHumanActor ;
    :belongsToSystem :Mesosystem ;
    :label "시간표·수업시수" ;
    :description "협력수업 배정, 공동 협의 시간 확보, 시수 인정에 직접 작용하는 시간 구조" .

:StudentHome a :HumanActor ;
    :belongsToSystem :Mesosystem ;
    :label "학생 가정·학부모" ;
    :description "가정 독서 환경, 명예사서 활동, 학부모 인식을 매개로 학교와 연결되는 영역" .

:LibraryOperationCommittee a :HumanActor ;
    :belongsToSystem :Mesosystem ;
    :label "도서관운영위원회" ;
    :description "도서관 운영 계획과 자료 구입을 심의하는 교내 위원회" .

### 3. 외체계 (사서교사가 직접 참여하지 않지만 영향을 주는 환경)
:Principal a :HumanActor ;
    :belongsToSystem :Exosystem ;
    :label "학교장" ;
    :description "교육과정 반영, 시수 인정, 예산 집행을 승인하는 학교 관리자 (맥락에 따라 층위 변경 가능)" .

:SchoolOperationCommittee a :HumanActor ;
    :belongsToSystem :Exosystem ;
    :label "학교운영위원회" ;
    :description "학교 전체 예산 배분과 학사 운영 방침을 심의·의결하는 기구" .

:OfficeOfEducation a :HumanActor ;
    :belongsToSystem :Exosystem ;
    :label "교육청" ;
    :description "공모 사업, 연수, 지원 예산을 관할하는 교육행정 기관" .

:LibrarianStaffingPolicy a :NonHumanActor ;
    :belongsToSystem :Exosystem ;
    :label "사서교사 정원·배치 정책" ;
    :description "학교당 사서교사 배치 기준과 정원 규모를 결정하는 인력 정책" .

:EmploymentType a :NonHumanActor ;
    :belongsToSystem :Exosystem ;
    :label "고용 형태(정규/기간제)" ;
    :description "정규직·기간제 등 고용 안정성과 업무 권한·지속성에 영향을 주는 조건" .

:PublicLibrary a :NonHumanActor ;
    :belongsToSystem :Exosystem ;
    :label "공공도서관" ;
    :description "상호대차, 단체 대출, 독서 프로그램 등을 연계 지원하는 지역 도서관" .

### 4. 거시체계 (제도·법률·사회적 분위기)
:NationalCurriculum a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "국가 교육과정" ;
    :description "탐구 학습, 융합 수업, 디지털 소양 등을 규정하는 국가 교육 지침" .

:HighSchoolCreditSystem a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "고교학점제" ;
    :description "학생 과목 선택과 공강 시간 활용, 탐구 과목 운영을 좌우하는 고교 제도" .

:StudentRecord a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "학교생활기록부" ;
    :description "세부능력 및 특기사항 등 학생의 탐구 활동 기록이 반영되는 공적 기록 체계" .

:LibraryPromotionAct a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "학교도서관진흥법" ;
    :description "학교도서관 설치, 장서, 전담 인력 배치를 규정하는 법률" .

:CollegeEntrancePreoccupation a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "입시 중심 분위기" ;
    :description "지필평가 점수와 대입 진학 결과를 최우선시하는 교육 풍토" .

:KnowledgeInformationSociety a :NonHumanActor ;
    :belongsToSystem :Macrosystem ;
    :label "지식정보사회" ;
    :description "정보 탐색과 비판적 활용 역량을 중시하는 사회적 흐름" .

### 5. 시간체계 (시간의 흐름과 변화)
:CareerLifeCycle a :NonHumanActor ;
    :belongsToSystem :Chronosystem ;
    :label "교직 생애주기" ;
    :description "초임기부터 경력 축적에 따른 교사의 역량과 협력 범위 변화" .

:PersonnelTransfer a :NonHumanActor ;
    :belongsToSystem :Chronosystem ;
    :label "인사이동" ;
    :description "전근·전보 등 주기적 인사이동으로 인한 협력 관계의 단절 또는 재형성" .

:DigitalTransformation a :NonHumanActor ;
    :belongsToSystem :Chronosystem ;
    :label "디지털 전환" ;
    :description "클라우드, 에듀테크 등 디지털 기반으로 정보·학습 환경이 바뀌는 흐름" .

:GenerativeAI a :NonHumanActor ;
    :belongsToSystem :Chronosystem ;
    :label "생성형 AI" ;
    :description "생성형 인공지능 도구의 확산과 정보 판별·프롬프트 활용 수업 변화" .

:CurriculumCycle a :NonHumanActor ;
    :belongsToSystem :Chronosystem ;
    :label "교육과정 개정 주기" ;
    :description "2015, 2022 개정 등 주기적인 국가 교육 기조 변화" .`;

  const DEFAULT_DICTIONARY = [
    { id: 'd-plc', actorId: 'PLC', defaultDirection: '돕는다', terms: ['전문적 학습공동체', '전문적학습공동체', '전학공', '학습공동체', '교사 학습공동체', '교사 연구 모임'] },
    { id: 'd-time', actorId: 'TimetableHours', defaultDirection: '가로막는다', terms: ['시간 부족', '시간이 없다', '시간이 없', '시간이 부족', '시수 부족', '시간표', '수업 시수', '수업시수', '공강'] },
    { id: 'd-transfer', actorId: 'PersonnelTransfer', defaultDirection: '가로막는다', terms: ['인사이동', '전근', '전보', '순환근무', '다른 학교로'] },
    { id: 'd-employ', actorId: 'EmploymentType', defaultDirection: '가로막는다', terms: ['고용 불안', '계약', '기간제', '계약직', '비정규', '정규직', '고용 형태'] },
    { id: 'd-staffing', actorId: 'LibrarianStaffingPolicy', defaultDirection: '판단 보류', terms: ['사서교사 배치', '정원 배치', '정원', '1학교 1사서', '배치 정책', '인력 배치', '순회 사서'] },
    { id: 'd-student', actorId: 'Student', defaultDirection: '돕는다', terms: ['학생', '아이들', '학습자'] },
    { id: 'd-perf', actorId: 'PerformanceAssessment', defaultDirection: '판단 보류', terms: ['수행평가', '과정중심평가', '평가 부담', '루브릭', '채점'] },
    { id: 'd-genai', actorId: 'GenerativeAI', defaultDirection: '돕는다', terms: ['생성형 AI', '생성형 인공지능', '챗GPT', 'ChatGPT', 'AI 리터러시', '인공지능'] },
    { id: 'd-credit', actorId: 'HighSchoolCreditSystem', defaultDirection: '판단 보류', terms: ['고교학점제', '선택과목', '최소 성취수준'] },
    { id: 'd-record', actorId: 'StudentRecord', defaultDirection: '돕는다', terms: ['학교생활기록부', '생활기록부', '생기부', '세특', '세부능력'] },
    { id: 'd-entrance', actorId: 'CollegeEntrancePreoccupation', defaultDirection: '가로막는다', terms: ['입시', '수능', '진도 압박', '진도 부담', '지필평가', '독립 업무 선호'] },
    { id: 'd-curriculum', actorId: 'NationalCurriculum', defaultDirection: '돕는다', terms: ['국가 교육과정', '2022 개정', '성취기준 재구성', '성취기준', '융합수업', '융합 수업'] },
    { id: 'd-budget', actorId: 'SchoolOperationCommittee', defaultDirection: '가로막는다', terms: ['예산 부족', '예산', '도서 구입비', '학교운영위원회', '학운위'] },
    { id: 'd-eduoffice', actorId: 'OfficeOfEducation', defaultDirection: '돕는다', terms: ['교육청', '지원청', '공모 사업', '예산 확보'] },
    { id: 'd-principal', actorId: 'Principal', defaultDirection: '판단 보류', terms: ['학교장', '교장', '교감', '관리자'] },
    { id: 'd-library', actorId: 'SchoolLibrary', defaultDirection: '돕는다', terms: ['학교도서관', '도서관', '장서', '자료실', '탐구 수업', '탐구수업'] },
    { id: 'd-subject', actorId: 'SubjectTeacher', defaultDirection: '판단 보류', terms: ['교과교사', '교과 선생님', '담임', '국어교사', '사회교사', '과학교사'] },
    { id: 'd-council', actorId: 'GradeLevelCouncil', defaultDirection: '판단 보류', terms: ['학년협의회', '학년 회의', '동학년'] },
    { id: 'd-digital', actorId: 'DigitalTransformation', defaultDirection: '돕는다', terms: ['에듀테크', '디지털 전환', '디지털', '태블릿', '클라우드'] },
    { id: 'd-home', actorId: 'StudentHome', defaultDirection: '판단 보류', terms: ['학부모', '가정', '명예사서'] },
    { id: 'd-publib', actorId: 'PublicLibrary', defaultDirection: '돕는다', terms: ['공공도서관', '지역 도서관', '상호대차'] },
    { id: 'd-act', actorId: 'LibraryPromotionAct', defaultDirection: '돕는다', terms: ['학교도서관진흥법', '진흥법'] },
    { id: 'd-opcom', actorId: 'LibraryOperationCommittee', defaultDirection: '판단 보류', terms: ['도서관운영위원회', '도서선정'] },
    { id: 'd-career', actorId: 'CareerLifeCycle', defaultDirection: '판단 보류', terms: ['초임', '경력', '생애주기'] }
  ];

  const DEFAULT_CODEBOOK = [
    {
      id: 'cb-plc',
      actorId: 'PLC',
      name: '전문적 학습공동체',
      definition: '사서교사와 교과교사가 대등한 동료로 모여 수업을 공동 연구·설계하는 교내 학습 조직',
      inclusion: '전학공, 교사 학습공동체, 융합수업 연구 모임 등 자발적 공동 연구 언급 시 포함',
      exclusion: '단순 친목 모임이나 행정 전달 회의만 언급한 경우 제외',
      example: '뜻이 맞는 선생님들과 전문적 학습공동체를 만들어 국어·도서관 수업을 함께 설계했어요.'
    },
    {
      id: 'cb-time',
      actorId: 'TimetableHours',
      name: '시간표·수업시수',
      definition: '협력수업 시간 배정, 공동 협의 시간 확보, 시수 인정과 관련된 시간적 구조',
      inclusion: '협의 시간 부족, 공강 불일치, 수업 시수 배정, 시간표 조율 언급 시 포함',
      exclusion: '개인적 여가 시간이나 학교 밖 사적 일정은 제외',
      example: '시간표가 서로 맞지 않아 점심시간을 쪼개서 겨우 수업 협의를 했습니다.'
    },
    {
      id: 'cb-employ',
      actorId: 'EmploymentType',
      name: '고용 형태(정규/기간제)',
      definition: '정규직·기간제 등 고용 지위와 계약 기간이 협력수업의 지속성과 권한에 미치는 영향',
      inclusion: '기간제, 1년 계약, 고용 불안, 정규직 전환과 협력 관계 연결 언급 시 포함',
      exclusion: '일반적인 급여 불만 등 수업 협력과 무관한 언급은 제외',
      example: '1년 계약 기간제라 내년에도 있을지 몰라 장기 협력 프로젝트를 제안하기 어렵습니다.'
    },
    {
      id: 'cb-entrance',
      actorId: 'CollegeEntrancePreoccupation',
      name: '입시 중심 분위기',
      definition: '수능·지필평가 점수 및 빠른 교과서 진도를 최우선시하는 학교·사회적 풍토',
      inclusion: '수능, 입시 압박, 교과서 진도 부담으로 도서관 탐구수업을 기피하는 맥락 포함',
      exclusion: '입시와 무관한 일반 학사 일정 혼잡은 제외',
      example: '고등학교에서는 수능과 진도 압박 때문에 도서관 탐구수업을 선뜻 시작하기 어렵습니다.'
    }
  ];

  function parseTTLActors(ttlString) {
    const actors = [];
    const cleanLines = String(ttlString || '')
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('#') && !line.trim().startsWith('@prefix'))
      .join('\n');

    const blocks = cleanLines
      .split(/\.\s*(?:\n|$)/)
      .map((b) => b.trim())
      .filter(Boolean);

    blocks.forEach((block) => {
      const subjMatch = block.match(/^:([A-Za-z0-9_-]+)\s+([\s\S]+)$/);
      if (!subjMatch) return;
      const id = subjMatch[1];
      const body = subjMatch[2];
      const typeMatch = body.match(/a\s+:(HumanActor|NonHumanActor)/);
      if (!typeMatch) return;

      const actantType = typeMatch[1];
      const sysMatch = body.match(/:belongsToSystem\s+:([A-Za-z0-9_-]+)/);
      const labelMatch = body.match(/:label\s+"([^"]+)"/);
      const descMatch = body.match(/:description\s+"([^"]+)"/);

      const systemLayer = sysMatch && SYSTEM_LAYERS[sysMatch[1]] ? sysMatch[1] : 'Microsystem';
      const label = labelMatch ? labelMatch[1] : id;
      const description = descMatch ? descMatch[1] : '';

      actors.push({
        id,
        label,
        actantType,
        defaultLayer: systemLayer,
        description,
        isCustom: false
      });
    });

    return actors;
  }

  function splitSentences(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n+/);
    const result = [];
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const chunks = trimmed.split(/(?<=[.?!])\s+/);
      chunks.forEach((c) => {
        const s = c.trim();
        if (s) result.push({ id: generateId('sent'), text: s });
      });
    });
    return result;
  }

  function detectNegationOrMitigation(sentenceText) {
    const found = [];
    NEGATION_MITIGATION_PATTERNS.forEach((pat) => {
      if (sentenceText.includes(pat)) found.push(pat);
    });
    if (/(^|\s)(안|못)\s/.test(sentenceText)) found.push('안/못');
    return Array.from(new Set(found));
  }

  // 익명화 도우미: 패턴 탐지기 (자동 치환하지 않고 후보 위치와 유형만 반환)
  const SCHOOL_STOPWORDS = new Set([
    '초등학교', '중학교', '고등학교', '특수학교', '학교도서관', '대안학교', '공립학교', '사립학교',
    '우리학교', '이학교', '그학교', '다른학교', '최고', '참고', '수고', '사고', '보고', '예고',
    '공고', '경고', '광고', '원고', '재고', '창고', '문고', '서고', '집중', '진행중', '검토중',
    '도중', '기초', '최초', '당초', '연초', '월초', '여고', '여중', '초교', '중교', '고교'
  ]);

  const REGION_STOPWORDS = new Set([
    '지도', '제도', '정도', '태도', '속도', '온도', '년도', '학년도', '시도', '목적', '도시',
    '전시', '일시', '임시', '상시', '동시', '항시', '입시', '수시', '정시', '교시', '시수',
    '연구', '탐구', '도구', '요구', '기구', '가구', '지구', '영구', '활동', '협동', '공동',
    '행동', '이동', '변동', '자동', '수동', '면담', '화면', '측면', '장면', '관련', '방면',
    '표면', '서면', '대도시', '중소도시', '수도', '기도', '의도', '강도', '빈도', '진도',
    '감동', '노동', '운동', '아동', '초등동', '학년동', '동학년', '한시', '당시', '평시'
  ]);

  const NAME_STOPWORDS = new Set([
    '교과', '사서', '담임', '국어', '사회', '과학', '수학', '영어', '역사', '음악', '미술',
    '체육', '도덕', '기술', '가정', '정보', '특수', '보건', '영양', '상담', '기간제', '정규직',
    '초임', '신규', '경력', '우리', '다른', '모든', '전체', '학생', '학부모', '학교', '동료',
    '관리자', '교장', '교감', '부장', '선생', '교사', '연구', '담당', '대표', '회장'
  ]);

  function detectPiiCandidates(text) {
    const str = String(text || '');
    const spans = [];

    function pushMatch(type, label, start, end, value) {
      // 이미 더 긴 매치와 겹치면 건너뜀
      const overlaps = spans.some((s) => !(end <= s.start || start >= s.end));
      if (!overlaps) {
        spans.push({ type, label, start, end, value });
      }
    }

    // 1. 이메일
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    let m;
    while ((m = emailRe.exec(str)) !== null) {
      pushMatch('email', '이메일', m.index, m.index + m[0].length, m[0]);
    }

    // 2. 전화번호
    const phoneRe = /(?:01[016789]|02|0[3-6][1-5]|070)[-\s.]?\d{3,4}[-\s.]?\d{4}/g;
    while ((m = phoneRe.exec(str)) !== null) {
      pushMatch('phone', '전화번호', m.index, m.index + m[0].length, m[0]);
    }

    // 3. 학교명 (예: OO초등학교, OO중학교, OO고등학교, OO초, OO중, OO고)
    const schoolRe = /[가-힣A-Za-z0-9]{2,10}(?:초등학교|중학교|고등학교|특수학교|여중|여고|초교|중교|고교)|[가-힣]{2,5}(?:초|중|고)(?=[\s.,?!은는이가을를에서와과의]|$)/g;
    while ((m = schoolRe.exec(str)) !== null) {
      const val = m[0];
      if (!SCHOOL_STOPWORDS.has(val) && !val.startsWith('학교')) {
        pushMatch('school', '학교명', m.index, m.index + val.length, val);
      }
    }

    // 4. 지역명 (특별시/광역시/도/시/군/구/읍/면/동)
    const regionRe = /(?:서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|강원도|충청북도|충청남도|전북특별자치도|전라북도|전라남도|경상북도|경상남도|제주특별자치도|제주도|[가-힣]{2,4}(?:특별시|광역시|시|군|구|읍|면|동))(?=[\s.,?!은는이가을를에서와과의]|$)/g;
    while ((m = regionRe.exec(str)) !== null) {
      const val = m[0];
      if (!REGION_STOPWORDS.has(val)) {
        pushMatch('region', '지역명', m.index, m.index + val.length, val);
      }
    }

    // 5. 사람 이름 추정 (성명 + 직책/호칭)
    const nameRe = /([가-힣]{2,4})(?=\s*(?:선생님|교사|교장선생님|교장|교감선생님|교감|부장님|부장|팀장|연구원|박사|교수|님|씨)(?:[\s.,?!은는이가을를에서와과의]|$))/g;
    while ((m = nameRe.exec(str)) !== null) {
      const val = m[1];
      if (!NAME_STOPWORDS.has(val)) {
        pushMatch('name', '사람 이름 추정', m.index, m.index + val.length, val);
      }
    }

    spans.sort((a, b) => a.start - b.start);
    return spans;
  }

  function buildHighlightedPiiHtml(text, spans) {
    const str = String(text || '');
    if (!spans || spans.length === 0) return escapeHtml(str);
    let out = '';
    let cursor = 0;
    spans.forEach((sp) => {
      if (sp.start > cursor) {
        out += escapeHtml(str.slice(cursor, sp.start));
      }
      out += `<mark class="pii-mark pii-${escapeHtml(sp.type)}" title="${escapeHtml(sp.label)}">${escapeHtml(
        str.slice(sp.start, sp.end)
      )}</mark>`;
      cursor = sp.end;
    });
    if (cursor < str.length) {
      out += escapeHtml(str.slice(cursor));
    }
    return out;
  }

  function getDirectionBadgeClass(dir) {
    if (dir === '돕는다') return 'badge-help';
    if (dir === '가로막는다') return 'badge-hinder';
    if (dir === '둘 다') return 'badge-both';
    return 'badge-hold';
  }

  function getDirectionStroke(dir) {
    if (dir === '돕는다') return '#2563eb';
    if (dir === '가로막는다') return '#ea580c';
    if (dir === '둘 다') return '#7c3aed';
    return '#64748b';
  }

  function getDirectionFill(dir) {
    if (dir === '돕는다') return '#dbeafe';
    if (dir === '가로막는다') return '#ffedd5';
    if (dir === '둘 다') return '#ede9fe';
    return '#f1f5f9';
  }

  function getDirectionDashArray(dir) {
    if (dir === '돕는다') return null;
    if (dir === '가로막는다') return '7 5';
    if (dir === '둘 다') return '10 4 2 4';
    return '3 4';
  }

  function computeLinkDirectionType(codes) {
    if (!codes || codes.length === 0) return null;
    const dirs = new Set(codes.map((c) => c.direction));
    if (dirs.has('둘 다') || (dirs.has('돕는다') && dirs.has('가로막는다'))) return '둘 다';
    if (dirs.has('돕는다')) return '돕는다';
    if (dirs.has('가로막는다')) return '가로막는다';
    return '판단 보류';
  }

  /**
   * 공통 브론펜브레너 동심원 D3 지도 렌더러
   * @param {Object} opts
   * - svgElement: SVG DOM element
   * - actors: Array of actor objects
   * - codes: Array of approved/public code items ({ actorId, direction, systemLayer, ... })
   * - actorJudgments: { [actorId]: { isOPP, role, ... } }
   * - showAllActors: boolean
   * - selectedActorId: string | null
   * - onSelectActor: function(actorId)
   */
  function renderConcentricMapSvg(opts) {
    const { svgElement, actors, codes, actorJudgments, showAllActors, selectedActorId, onSelectActor } = opts;
    if (!svgElement || typeof global.d3 === 'undefined') return null;

    const d3 = global.d3;
    const width = svgElement.clientWidth || 660;
    const height = svgElement.clientHeight || 520;
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.45;

    const svg = d3.select(svgElement);
    svg.selectAll('*').remove();

    if ((!codes || codes.length === 0) && !showAllActors) {
      svg
        .append('text')
        .attr('x', cx)
        .attr('y', cy - 8)
        .attr('text-anchor', 'middle')
        .attr('fill', '#475569')
        .attr('font-size', '16px')
        .attr('font-weight', '600')
        .text('인터뷰에서 확인되지 않음');

      svg
        .append('text')
        .attr('x', cx)
        .attr('y', cy + 18)
        .attr('text-anchor', 'middle')
        .attr('fill', '#64748b')
        .attr('font-size', '14px')
        .text('승인된 코드가 있으면 이곳에 관계망이 표시됩니다.');
      return null;
    }

    const gRoot = svg.append('g');
    const zoom = d3
      .zoom()
      .scaleExtent([0.6, 2.4])
      .on('zoom', (event) => gRoot.attr('transform', event.transform));
    svg.call(zoom);

    const gRings = gRoot.append('g');
    Object.values(SYSTEM_LAYERS).forEach((layer) => {
      const r = maxR * layer.radiusRatio;
      gRings.append('circle').attr('cx', cx).attr('cy', cy).attr('r', r).attr('class', 'eco-ring');
      gRings
        .append('text')
        .attr('x', cx)
        .attr('y', cy - r - 4)
        .attr('class', 'eco-ring-label')
        .text(layer.label);
    });

    const mentionedIds = new Set((codes || []).map((c) => c.actorId));
    mentionedIds.add('TeacherLibrarian');

    const visibleActors = showAllActors
      ? actors
      : actors.filter((a) => mentionedIds.has(a.id));

    const nodesByLayer = {
      Microsystem: [],
      Mesosystem: [],
      Exosystem: [],
      Macrosystem: [],
      Chronosystem: []
    };

    const mapNodes = [];
    visibleActors.forEach((actor) => {
      const actorCodes = (codes || []).filter((c) => c.actorId === actor.id);
      const effLayer =
        actorCodes.length > 0
          ? actorCodes[actorCodes.length - 1].systemLayer || actor.defaultLayer
          : actor.defaultLayer || 'Microsystem';
      const judgment = (actorJudgments && actorJudgments[actor.id]) || {};
      const nodeObj = {
        ...actor,
        effectiveLayer: effLayer,
        codes: actorCodes,
        directionType: computeLinkDirectionType(actorCodes),
        isOPP: Boolean(judgment.isOPP),
        x: cx,
        y: cy
      };
      mapNodes.push(nodeObj);
      if (actor.id !== 'TeacherLibrarian') {
        const bucket = nodesByLayer[effLayer] || nodesByLayer.Microsystem;
        bucket.push(nodeObj);
      }
    });

    Object.entries(nodesByLayer).forEach(([layerKey, bucket]) => {
      const layer = SYSTEM_LAYERS[layerKey];
      const r = maxR * layer.radiusRatio;
      const count = bucket.length;
      if (count === 0) return;
      const startAngle = -Math.PI / 2 + (layer.order - 1) * 0.45;
      bucket.forEach((n, idx) => {
        const angle = startAngle + (2 * Math.PI * idx) / count;
        n.x = cx + r * Math.cos(angle);
        n.y = cy + r * Math.sin(angle);
      });
    });

    const centerNode = mapNodes.find((n) => n.id === 'TeacherLibrarian') || { x: cx, y: cy };
    const mapLinks = mapNodes
      .filter((n) => n.id !== 'TeacherLibrarian' && n.codes.length > 0)
      .map((n) => ({
        id: `link-${n.id}`,
        actorId: n.id,
        source: centerNode,
        target: n,
        directionType: n.directionType,
        count: n.codes.length
      }));

    const gLinks = gRoot.append('g');
    gLinks
      .selectAll('line')
      .data(mapLinks)
      .enter()
      .append('line')
      .attr('class', 'network-link')
      .attr('x1', (d) => d.source.x)
      .attr('y1', (d) => d.source.y)
      .attr('x2', (d) => d.target.x)
      .attr('y2', (d) => d.target.y)
      .attr('stroke', (d) => getDirectionStroke(d.directionType))
      .attr('stroke-width', (d) => Math.min(6, 2.2 + d.count * 0.8))
      .attr('stroke-dasharray', (d) => getDirectionDashArray(d.directionType))
      .attr('stroke-opacity', 0.85)
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onSelectActor) onSelectActor(d.actorId);
      });

    const gNodes = gRoot.append('g');
    const nodeGroups = gNodes
      .selectAll('g')
      .data(mapNodes)
      .enter()
      .append('g')
      .attr('class', (d) => `node-group ${d.id === selectedActorId ? 'selected' : ''}`)
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onSelectActor) onSelectActor(d.id);
      });

    nodeGroups
      .filter((d) => d.isOPP)
      .append('circle')
      .attr('r', 22)
      .attr('fill', 'none')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '3 2');

    nodeGroups.each(function (d) {
      const el = d3.select(this);
      const isCenter = d.id === 'TeacherLibrarian';
      const hasCodes = d.codes.length > 0;
      const fill = isCenter ? '#0f172a' : hasCodes ? getDirectionFill(d.directionType) : '#e2e8f0';
      const stroke = isCenter ? '#0f172a' : hasCodes ? getDirectionStroke(d.directionType) : '#94a3b8';

      if (d.actantType === 'HumanActor') {
        el.append('circle')
          .attr('class', 'node-shape')
          .attr('r', isCenter ? 17 : 13)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 2);
      } else {
        const size = 24;
        el.append('rect')
          .attr('class', 'node-shape')
          .attr('x', -size / 2)
          .attr('y', -size / 2)
          .attr('width', size)
          .attr('height', size)
          .attr('rx', 4)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 2);
      }
    });

    nodeGroups
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => (d.id === 'TeacherLibrarian' ? 32 : 27))
      .attr('fill', '#0f172a')
      .attr('font-size', '12.5px')
      .attr('font-weight', (d) => (d.id === 'TeacherLibrarian' || d.codes.length > 0 ? '700' : '500'))
      .text((d) => (d.id === 'TeacherLibrarian' ? `${d.label} (기준)` : d.label));

    return zoom;
  }

  // ============================================================================
  // Cloud Firestore REST API & Firebase Auth 클라이언트 (ant-school-9fcaa)
  // ============================================================================
  const FB_ADMIN_APIKEY_STORAGE = 'ant_fb_admin_apikey_v1';

  function getFirebaseConfig() {
    const base = global.ANT_FIREBASE_CONFIG || { projectId: 'ant-school-9fcaa', apiKey: '' };
    let storedKey = '';
    try {
      storedKey = localStorage.getItem(FB_ADMIN_APIKEY_STORAGE) || '';
    } catch (_) {}
    return {
      projectId: (base.projectId || 'ant-school-9fcaa').trim(),
      apiKey: (base.apiKey || storedKey || '').trim()
    };
  }

  function saveLocalFirebaseApiKey(apiKey) {
    try {
      if (apiKey && apiKey.trim()) {
        localStorage.setItem(FB_ADMIN_APIKEY_STORAGE, apiKey.trim());
      } else {
        localStorage.removeItem(FB_ADMIN_APIKEY_STORAGE);
      }
    } catch (_) {}
  }

  function toFirestoreValue(val) {
    if (val === null || typeof val === 'undefined') return { nullValue: null };
    if (typeof val === 'boolean') return { booleanValue: val };
    if (typeof val === 'number') {
      return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
    }
    if (typeof val === 'string') return { stringValue: val };
    if (Array.isArray(val)) {
      return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
    }
    if (typeof val === 'object') {
      const fields = {};
      Object.entries(val).forEach(([k, v]) => {
        if (typeof v !== 'undefined') fields[k] = toFirestoreValue(v);
      });
      return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
  }

  function fromFirestoreValue(fv) {
    if (!fv || typeof fv !== 'object') return null;
    if ('nullValue' in fv) return null;
    if ('booleanValue' in fv) return Boolean(fv.booleanValue);
    if ('integerValue' in fv) return parseInt(fv.integerValue, 10);
    if ('doubleValue' in fv) return Number(fv.doubleValue);
    if ('stringValue' in fv) return String(fv.stringValue);
    if ('timestampValue' in fv) return String(fv.timestampValue);
    if ('arrayValue' in fv) {
      const vals = (fv.arrayValue && fv.arrayValue.values) || [];
      return vals.map((v) => fromFirestoreValue(v));
    }
    if ('mapValue' in fv) {
      const fields = (fv.mapValue && fv.mapValue.fields) || {};
      const out = {};
      Object.entries(fields).forEach(([k, v]) => {
        out[k] = fromFirestoreValue(v);
      });
      return out;
    }
    return null;
  }

  function fromFirestoreDocument(doc) {
    if (!doc || !doc.fields) return null;
    const obj = {};
    Object.entries(doc.fields).forEach(([k, v]) => {
      obj[k] = fromFirestoreValue(v);
    });
    const parts = String(doc.name || '').split('/');
    obj._docId = parts[parts.length - 1] || '';
    obj._createTime = doc.createTime || '';
    return obj;
  }

  const FirestoreClient = {
    getConfig: getFirebaseConfig,
    saveLocalApiKey: saveLocalFirebaseApiKey,

    async createSubmission(payload) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId) return { ok: false, status: 0, error: 'Firebase projectId가 설정되지 않았습니다.' };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/submissions`;
      const fields = {};
      Object.entries(payload || {}).forEach(([k, v]) => {
        if (typeof v !== 'undefined') fields[k] = toFirestoreValue(v);
      });
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return {
            ok: false,
            status: resp.status,
            error: (data && data.error && data.error.message) || `HTTP ${resp.status}`
          };
        }
        const docId = String(data.name || '').split('/').pop() || '';
        return { ok: true, status: resp.status, docId };
      } catch (err) {
        return { ok: false, status: 0, error: String(err && err.message ? err.message : err) };
      }
    },

    async signInAdmin(email, password, customApiKey) {
      const cfg = getFirebaseConfig();
      const apiKey = (customApiKey || cfg.apiKey || '').trim();
      if (!apiKey) {
        return { ok: false, error: 'Firebase 웹 API 키(apiKey)를 입력해 주세요.' };
      }
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`;
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return {
            ok: false,
            error: (data && data.error && data.error.message) || `로그인 실패 (HTTP ${resp.status})`
          };
        }
        return { ok: true, idToken: data.idToken, email: data.email };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    },

    async listSubmissions(idToken) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId) return { ok: false, status: 0, items: [], error: 'projectId 없음' };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/submissions?pageSize=100`;
      const headers = {};
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      try {
        const resp = await fetch(url, { method: 'GET', headers });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return {
            ok: false,
            status: resp.status,
            items: [],
            error: (data && data.error && data.error.message) || `HTTP ${resp.status}`
          };
        }
        const docs = Array.isArray(data.documents) ? data.documents : [];
        const items = docs.map((d) => fromFirestoreDocument(d)).filter(Boolean);
        return { ok: true, status: resp.status, items };
      } catch (err) {
        return { ok: false, status: 0, items: [], error: String(err && err.message ? err.message : err) };
      }
    },

    async deleteSubmission(docId, idToken) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId || !docId) return { ok: false };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/submissions/${encodeURIComponent(docId)}`;
      const headers = {};
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      try {
        const resp = await fetch(url, { method: 'DELETE', headers });
        return { ok: resp.ok, status: resp.status };
      } catch (_) {
        return { ok: false, status: 0 };
      }
    },

    // 관리자 오프라인/수합 인터뷰 1건을 /admin_interviews/{id}에 자동 업로드(PATCH)
    async upsertAdminInterview(interviewObj, idToken) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId || !interviewObj || !interviewObj.id) {
        return { ok: false, status: 0, error: '유효하지 않은 인터뷰 데이터' };
      }
      const docId = String(interviewObj.id).replace(/[^A-Za-z0-9_-]/g, '_');
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/admin_interviews/${encodeURIComponent(docId)}`;
      const headers = { 'Content-Type': 'application/json' };
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      const fields = {
        id: toFirestoreValue(interviewObj.id),
        pseudonymId: toFirestoreValue(interviewObj.pseudonymId || ''),
        status: toFirestoreValue(interviewObj.status || '입력됨'),
        schoolLevel: toFirestoreValue(interviewObj.schoolLevel || ''),
        deleted: toFirestoreValue(Boolean(interviewObj.deletedAt)),
        updatedAt: toFirestoreValue(interviewObj.updatedAt || new Date().toISOString()),
        payloadJson: toFirestoreValue(JSON.stringify(interviewObj))
      };
      try {
        const resp = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ fields }) });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, status: resp.status, error: (data && data.error && data.error.message) || `HTTP ${resp.status}` };
        }
        return { ok: true, status: resp.status };
      } catch (err) {
        return { ok: false, status: 0, error: String(err && err.message ? err.message : err) };
      }
    },

    // 관리자 /admin_interviews 목록 불러오기
    async listAdminInterviews(idToken) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId) return { ok: false, status: 0, items: [], error: 'projectId 없음' };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/admin_interviews?pageSize=200`;
      const headers = {};
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      try {
        const resp = await fetch(url, { method: 'GET', headers });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, status: resp.status, items: [], error: (data && data.error && data.error.message) || `HTTP ${resp.status}` };
        }
        const docs = Array.isArray(data.documents) ? data.documents : [];
        const items = docs
          .map((d) => {
            const obj = fromFirestoreDocument(d);
            if (!obj || !obj.payloadJson) return null;
            try {
              return JSON.parse(obj.payloadJson);
            } catch (_) {
              return null;
            }
          })
          .filter(Boolean);
        return { ok: true, status: resp.status, items };
      } catch (err) {
        return { ok: false, status: 0, items: [], error: String(err && err.message ? err.message : err) };
      }
    },

    // 공개용 집계 결과(원문 제외)를 /public_results/latest에 자동 업로드
    async publishPublicResults(publicPayload, idToken) {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId) return { ok: false, status: 0, error: 'projectId 없음' };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/public_results/latest`;
      const headers = { 'Content-Type': 'application/json' };
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      const fields = {
        generatedAt: toFirestoreValue(publicPayload.generatedAt || new Date().toISOString()),
        interviewCount: toFirestoreValue(Array.isArray(publicPayload.interviews) ? publicPayload.interviews.length : 0),
        payloadJson: toFirestoreValue(JSON.stringify(publicPayload))
      };
      try {
        const resp = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ fields }) });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, status: resp.status, error: (data && data.error && data.error.message) || `HTTP ${resp.status}` };
        }
        return { ok: true, status: resp.status };
      } catch (err) {
        return { ok: false, status: 0, error: String(err && err.message ? err.message : err) };
      }
    },

    // 일반 이용자용 실시간 공개 결과 읽기 (/public_results/latest)
    async fetchPublicResults() {
      const cfg = getFirebaseConfig();
      if (!cfg.projectId) return { ok: false, status: 0, data: null };
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/public_results/latest`;
      try {
        const resp = await fetch(url, { method: 'GET' });
        if (!resp.ok) return { ok: false, status: resp.status, data: null };
        const doc = await resp.json();
        const parsed = fromFirestoreDocument(doc);
        if (!parsed || !parsed.payloadJson) return { ok: false, status: 200, data: null };
        return { ok: true, status: 200, data: JSON.parse(parsed.payloadJson) };
      } catch (_) {
        return { ok: false, status: 0, data: null };
      }
    }
  };

  global.ANTShared = {
    STORAGE_KEY_WORKSPACE,
    escapeHtml,
    normalizeForMatch,
    generateId,
    csvCell,
    downloadTextFile,
    showToast,
    SYSTEM_LAYERS,
    INTERVIEW_STATUSES,
    DIRECTIONS,
    ROLE_OPTIONS,
    TRANSLATION_STAGES,
    DEFAULT_TTL_CONTENT,
    DEFAULT_DICTIONARY,
    DEFAULT_CODEBOOK,
    parseTTLActors,
    splitSentences,
    detectNegationOrMitigation,
    detectPiiCandidates,
    buildHighlightedPiiHtml,
    getDirectionBadgeClass,
    getDirectionStroke,
    getDirectionFill,
    getDirectionDashArray,
    computeLinkDirectionType,
    renderConcentricMapSvg,
    FirestoreClient
  };
})(window);
