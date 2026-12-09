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
      shortKey: 'micro',
      label: '미시체계',
      plainLabel: '직접 만남',
      plainDesc: '나와 직접 만나는 사람과 공간',
      order: 1,
      radiusRatio: 0.22,
      mapRatio: 0.36,
      mapFill: '#eef2ff',
      desc: '나와 직접 만나는 사람과 공간: 사서교사가 직접 참여해 얼굴을 맞대고 상호작용하는 환경'
    },
    Mesosystem: {
      key: 'Mesosystem',
      shortKey: 'meso',
      label: '중간체계',
      plainLabel: '연결',
      plainDesc: '사람과 공간을 이어 주는 연결',
      order: 2,
      radiusRatio: 0.38,
      mapRatio: 0.52,
      mapFill: '#f8fafc',
      desc: '사람과 공간을 이어 주는 연결: 교과, 학년, 도서관 등 사서교사가 참여하는 환경들 사이의 연결'
    },
    Exosystem: {
      key: 'Exosystem',
      shortKey: 'exo',
      label: '외체계',
      plainLabel: '바깥 결정',
      plainDesc: '밖에서 결정되어 영향을 주는 것',
      order: 3,
      radiusRatio: 0.54,
      mapRatio: 0.68,
      mapFill: '#f0fdfa',
      desc: '밖에서 결정되어 영향을 주는 것: 사서교사가 직접 결정하지 못하지만 협력 여건에 영향을 주는 환경'
    },
    Macrosystem: {
      key: 'Macrosystem',
      shortKey: 'macro',
      label: '거시체계',
      plainLabel: '제도·분위기',
      plainDesc: '사회의 제도와 분위기',
      order: 4,
      radiusRatio: 0.70,
      mapRatio: 0.83,
      mapFill: '#fefce8',
      desc: '사회의 제도와 분위기: 법, 교육과정, 문화와 가치'
    },
    Chronosystem: {
      key: 'Chronosystem',
      shortKey: 'chrono',
      label: '시간체계',
      plainLabel: '시간 변화',
      plainDesc: '시간이 지나며 생기는 변화',
      order: 5,
      radiusRatio: 0.86,
      mapRatio: 0.98,
      mapFill: '#fdf2f8',
      desc: '시간이 지나며 생기는 변화: 경력, 인사, 기술처럼 시간에 따른 전환과 변화'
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

  // 문장 반전·완화·부정 표현 (방향을 단정하지 않고 '판단 보류' + '확인 필요'로 표시)
  const NEGATION_MITIGATION_PATTERNS = [
    '예전만큼', '심하지', '덜었다', '덜어', '덜하', '줄었다', '줄어',
    '해소', '극복', '완화', '나아졌', '괜찮', '아니라', '아닌', '아닙니다', '아니에요',
    '않다', '않아', '않았', '않고', '않는', '않지만', '않습'
  ];

  // 서술어 기반 방향 판단용 일반 표현 사전
  const HELP_PREDICATE_PATTERNS = [
    '도움', '도왔', '돕', '지원', '확보', '넉넉', '조정해 주', '조정해주', '조율해 주', '조율해주',
    '적극', '원활', '좋았', '좋아졌', '늘었', '활성화', '함께 설계', '함께 운영', '함께 진행', '함께 연구',
    '함께 준비', '함께 만들', '함께 계획', '함께 하', '함께하', '함께 했', '함께했',
    '같이 수업', '같이 준비', '같이 운영', '같이 했', '설계했', '설계하', '만들었',
    '촉진', '보탬', '유익', '효율', '뒷받침', '협조', '격려', '응원', '호응',
    '관심을 보여', '흥미를 보', '참여가 높', '열심히 참여', '잘 참여',
    '마련해 주', '마련해주', '배려해 주', '배려해주', '지지해 주', '지지해주',
    '성과', '수월', '편해졌', '잘 맞', '활용했', '활용하', '도움이 되', '도움이 된', '도움이 됐',
    '큰 힘', '든든', '긍정적', '장려', '큰 역할', '기여', '계기가 되', '발판', '꼭 필요',
    '잘 운영', '잘 진행', '자리를 잡'
  ];

  const HINDER_PREDICATE_PATTERNS = [
    '부족', '어렵', '어려워', '어려웠', '어려운', '어려움',
    '힘들', '힘들어', '힘들었', '힘든', '힘겨',
    '부담', '압박', '갈등', '과중', '열악', '노후',
    '없다', '없어', '없었', '없지', '없는', '없습',
    '못하', '못했', '빡빡', '빠듯', '바빠', '바쁘', '바쁜', '벅차', '벅찬',
    '불안', '기피', '밀리', '막히', '제약', '한계', '눈치', '소극적',
    '단절', '끊기', '끊어', '중단', '포기', '미루', '미뤄',
    '조심스럽', '거부', '무관심', '비협조', '안 맞', '안 되', '안 돼', '안 됨',
    '불일치', '차질', '걸림돌', '부정적', '전혀 관심', '내기 어렵', '내기가 어렵', '내기가 어려웠',
    '좁아', '좁고', '줄어들', '혼자 감당'
  ];

  // 막는 명사 + '없다/없어/없었' 패턴 (예: "부담이 없어요", "예산 부족이 없다" → 긍정/완화 반전으로 확인 필요)
  const HINDER_NOUN_NEGATED_REGEX = /(부족|부담|압박|갈등|어려움|불안|문제|제약|한계)[이가은는도]?\s*(거의\s*|전혀\s*|별로\s*)?(없다|없어|없었|없지|없는|없습)/;

  // 과목 + 선생님/교사 일반 패턴 (교과교사 자동 인식)
  const SUBJECT_TEACHER_REGEX = /(국어|영어|수학|사회|과학|역사|도덕|음악|미술|체육|기술|가정|정보|한문|윤리|지리|물리|화학|생명과학|지구과학|실과|통합|진로|보건|제2외국어)\s*(선생님|교사)/;

  // 넓은 의미로 쓰여 오탐·방향 혼동이 잦은 표현 (항상 '판단 보류' + '확인 필요'로 표시)
  const BROAD_REVIEW_TERMS = new Set([
    '시험', '경력', '올해부터', '바뀌', '작년', '해마다', '분위기', '소통', '가정'
  ]);

  // 예전 기본 TTL (관리자 브라우저 localStorage의 예전 기본값 여부 판별 및 예전 기본 체계 호환용)
  const LEGACY_DEFAULT_TTL_CONTENT = `@prefix : <http://example.org/ant-library-collab#> .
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

  // 개정된 새 온톨로지 (ant_library_collab.ttl과 동일 — 19개 요소)
  const DEFAULT_TTL_CONTENT = `@prefix : <http://example.org/ant-library-collab#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<http://example.org/ant-library-collab> a owl:Ontology ;
    rdfs:label "브론펜브레너 생태체계이론 기반 사서교사 협력수업 온톨로지" ;
    rdfs:comment "사서교사를 중심으로 협력수업을 돕거나 가로막는 요소를 다섯 체계로 분류. 2026-12 개정" .

### 유형
:Actor a owl:Class ; rdfs:label "영향 요소" .
:HumanActor a owl:Class ; rdfs:subClassOf :Actor ; rdfs:label "사람·조직" .
:NonHumanActor a owl:Class ; rdfs:subClassOf :Actor ; rdfs:label "공간·제도·환경" .
:EcologicalSystem a owl:Class ; rdfs:label "생태 체계" .
:Microsystem a owl:Class ; rdfs:subClassOf :EcologicalSystem ; rdfs:label "미시체계" ; rdfs:comment "나와 직접 만나는 사람과 공간: 사서교사가 직접 참여해 얼굴을 맞대고 상호작용하는 환경" .
:Mesosystem a owl:Class ; rdfs:subClassOf :EcologicalSystem ; rdfs:label "중간체계" ; rdfs:comment "사람과 공간을 이어 주는 연결: 교과, 학년, 도서관 등 사서교사가 참여하는 환경들 사이의 연결" .
:Exosystem a owl:Class ; rdfs:subClassOf :EcologicalSystem ; rdfs:label "외체계" ; rdfs:comment "밖에서 결정되어 영향을 주는 것: 사서교사가 직접 결정하지 못하지만 협력 여건에 영향을 주는 환경" .
:Macrosystem a owl:Class ; rdfs:subClassOf :EcologicalSystem ; rdfs:label "거시체계" ; rdfs:comment "사회의 제도와 분위기: 법, 교육과정, 문화와 가치" .
:Chronosystem a owl:Class ; rdfs:subClassOf :EcologicalSystem ; rdfs:label "시간체계" ; rdfs:comment "시간이 지나며 생기는 변화: 경력, 인사, 기술처럼 시간에 따른 전환과 변화" .

### 속성
:belongsToSystem a owl:ObjectProperty ; rdfs:domain :Actor ; rdfs:range :EcologicalSystem ; rdfs:label "소속 체계" .
:interactsWith a owl:ObjectProperty ; rdfs:domain :Actor ; rdfs:range :Actor ; rdfs:label "관련 요소" .
:replaces a owl:ObjectProperty ; rdfs:label "통합 전 요소" .
:description a owl:DatatypeProperty ; rdfs:range xsd:string ; rdfs:label "쉬운 설명" .
:keywords a owl:DatatypeProperty ; rdfs:range xsd:string ; rdfs:label "분석 사전용 표현" .
:evidence a owl:DatatypeProperty ; rdfs:range xsd:string ; rdfs:label "분류 근거" .

### 미시체계 - 나와 직접 만나는 사람과 공간
:TeacherLibrarian a :HumanActor ;
    rdfs:label "사서교사" ;
    :belongsToSystem :Microsystem ;
    :description "분석의 중심. 협력에 대한 태도, 전문성, 협력 경험, 스스로 해낼 수 있다는 판단을 포함" ;
    :keywords "사서교사, 협력 경험, 자신감, 전문성" ;
    :evidence "김승희·박지홍(2019) 태도, 주관적 규범, 지각된 통제가능성, 협력 경험" ;
    :interactsWith :SubjectTeacher, :SchoolLibrary .

:SubjectTeacher a :HumanActor ;
    rdfs:label "교과·담임교사" ;
    :belongsToSystem :Microsystem ;
    :description "함께 수업을 설계하고 운영하는 교사" ;
    :keywords "교과교사, 교과 선생님, 담임, 국어 선생님, 사회 선생님, 과학 선생님" ;
    :evidence "서울지역 고등학교 교과교사 인식 연구" ;
    :interactsWith :TeacherLibrarian, :SchoolLibrary .

:Student a :HumanActor ;
    rdfs:label "학생" ;
    :belongsToSystem :Microsystem ;
    :description "협력수업에 참여하는 학생의 관심, 준비도, 반응" ;
    :keywords "학생, 아이들, 학습자" ;
    :evidence "연구자 설정(추가 검토 필요)" ;
    :interactsWith :SubjectTeacher .

:Principal a :HumanActor ;
    rdfs:label "교장·교감" ;
    :belongsToSystem :Microsystem ;
    :description "협력수업에 대한 이해, 지지, 시수와 일정 배려" ;
    :keywords "교장, 교감, 학교장, 관리자" ;
    :evidence "Koh 등, Colvin 등(2024) 관리자 지원" ;
    :interactsWith :TeacherLibrarian, :SchoolOperationCommittee .

:SchoolLibrary a :NonHumanActor ;
    rdfs:label "학교도서관" ;
    :belongsToSystem :Microsystem ;
    :description "수업 공간, 장서, 기기, 이용 가능한 시간" ;
    :keywords "학교도서관, 도서관, 장서, 자료실" ;
    :evidence "송기호(2017) 도서관 환경 요인(후속 연구에서 재인용)" ;
    :interactsWith :TeacherLibrarian, :SubjectTeacher .

:PerformanceAssessment a :NonHumanActor ;
    rdfs:label "수행평가·학생부 기록" ;
    :belongsToSystem :Microsystem ;
    :description "협력수업이 평가와 학생부 기록으로 이어지는 정도" ;
    :keywords "수행평가, 과정중심평가, 루브릭, 학생부, 생기부, 생활기록부, 세특" ;
    :evidence "연구자 설정(추가 검토 필요)" ;
    :interactsWith :SubjectTeacher, :Student ;
    :replaces :StudentRecord .


### 중간체계 - 사람과 공간을 이어 주는 연결
:CollaborationCulture a :HumanActor ;
    rdfs:label "신뢰·협력 문화" ;
    :belongsToSystem :Mesosystem ;
    :description "사서교사 역할에 대한 이해, 동료 간 신뢰, 소통, 함께하려는 분위기" ;
    :keywords "신뢰, 소통, 분위기, 역할 이해, 갈등, 협조" ;
    :evidence "Koh 등, Montiel-Overall(2008) 학교 문화, 소통, 동기" ;
    :interactsWith :TeacherLibrarian, :SubjectTeacher .

:TimetableHours a :NonHumanActor ;
    rdfs:label "협의 시간·시간표" ;
    :belongsToSystem :Mesosystem ;
    :description "함께 계획할 시간, 시간표 조율, 수업 시수, 업무 부담" ;
    :keywords "시간표, 협의 시간, 시간 부족, 시간 내기, 수업 시수, 공강, 업무 과중" ;
    :evidence "Montiel-Overall 협의 시간, Merga(2025) 공동 계획 시간 부족" ;
    :interactsWith :SubjectTeacher, :TeacherLibrarian .

:PLC a :HumanActor ;
    rdfs:label "교사 모임·협의회" ;
    :belongsToSystem :Mesosystem ;
    :description "전문적 학습공동체, 학년·교과 협의회" ;
    :keywords "전문적 학습공동체, 전학공, 학습공동체, 학년협의회, 교과협의회, 연구 모임" ;
    :evidence "Montiel-Overall 협력 과정, 생태체계 교사 학습 연구" ;
    :interactsWith :TeacherLibrarian, :SubjectTeacher ;
    :replaces :GradeLevelCouncil .


### 외체계 - 밖에서 결정되어 영향을 주는 것
:SchoolOperationCommittee a :HumanActor ;
    rdfs:label "학교 예산·운영 결정" ;
    :belongsToSystem :Exosystem ;
    :description "도서관 예산과 운영 방침을 정하는 위원회와 절차" ;
    :keywords "예산, 도서 구입비, 학교운영위원회, 도서관운영위원회, 학운위" ;
    :evidence "연구자 설정(추가 검토 필요)" ;
    :interactsWith :Principal, :SchoolLibrary ;
    :replaces :LibraryOperationCommittee .

:OfficeOfEducation a :HumanActor ;
    rdfs:label "교육청 지원" ;
    :belongsToSystem :Exosystem ;
    :description "공모 사업, 연수, 지원 예산, 지원센터" ;
    :keywords "교육청, 지원청, 공모 사업, 연수" ;
    :evidence "Koh 등 전문성 개발 기회" ;
    :interactsWith :Principal, :TeacherLibrarian .

:LibrarianStaffingPolicy a :NonHumanActor ;
    rdfs:label "배치·고용 형태" ;
    :belongsToSystem :Exosystem ;
    :description "사서교사 정원과 배치, 정규·기간제, 순회 근무" ;
    :keywords "정원, 배치, 기간제, 계약, 정규직, 고용 불안, 순회" ;
    :evidence "2025년 정규 사서교사 배치율 약 16%" ;
    :interactsWith :TeacherLibrarian, :OfficeOfEducation ;
    :replaces :EmploymentType .

:PublicLibrary a :NonHumanActor ;
    rdfs:label "학부모·지역 연계" ;
    :belongsToSystem :Exosystem ;
    :description "학부모 지원, 공공도서관, 지역 기관과의 연계" ;
    :keywords "학부모, 가정, 명예사서, 공공도서관, 지역 도서관, 상호대차, 지역 기관" ;
    :evidence "연구자 설정(추가 검토 필요)" ;
    :interactsWith :SchoolLibrary ;
    :replaces :StudentHome .


### 거시체계 - 사회의 제도와 분위기
:NationalCurriculum a :NonHumanActor ;
    rdfs:label "교육과정·고교학점제" ;
    :belongsToSystem :Macrosystem ;
    :description "국가 교육과정의 탐구·융합 수업 요구와 고교학점제" ;
    :keywords "교육과정, 성취기준, 2022 개정, 융합 수업, 고교학점제, 선택과목" ;
    :evidence "교육과정 연계가 협력의 조건이라는 송기호 등의 논의" ;
    :interactsWith :SubjectTeacher, :PLC ;
    :replaces :HighSchoolCreditSystem, :CurriculumCycle .

:CollegeEntrancePreoccupation a :NonHumanActor ;
    rdfs:label "입시·진도 중심 문화" ;
    :belongsToSystem :Macrosystem ;
    :description "시험 점수와 진도를 우선해 탐구 수업을 미루는 분위기" ;
    :keywords "입시, 수능, 진도, 지필평가, 시험" ;
    :evidence "교과교사 연구에서 진도 부담이 미실시 이유로 응답됨" ;
    :interactsWith :SubjectTeacher, :Student .

:LibraryPromotionAct a :NonHumanActor ;
    rdfs:label "학교도서관 법·제도" ;
    :belongsToSystem :Macrosystem ;
    :description "학교도서관진흥법과 교원 정원 제도, 국가의 독서교육 정책" ;
    :keywords "진흥법, 학교도서관진흥법, 교원 정원 제도, 독서교육 정책" ;
    :evidence "학교도서관진흥법, 송기호(2017) 제도 요인" ;
    :interactsWith :LibrarianStaffingPolicy .


### 시간체계 - 시간이 지나며 생기는 변화
:CareerLifeCycle a :NonHumanActor ;
    rdfs:label "경력과 협력 경험의 축적" ;
    :belongsToSystem :Chronosystem ;
    :description "초임에서 경력이 쌓이며, 또는 협력을 거듭하며 달라지는 변화" ;
    :keywords "초임, 신규, 경력, 작년, 올해부터, 해마다" ;
    :evidence "김승희·박지홍(2019) 협력 경험에 따른 차이(시간 변화는 연구자 설정)" ;
    :interactsWith :TeacherLibrarian .

:PersonnelTransfer a :NonHumanActor ;
    rdfs:label "인사이동·담당자 교체" ;
    :belongsToSystem :Chronosystem ;
    :description "전근, 계약 만료, 관리자나 동료 교체로 끊기거나 새로 시작되는 협력" ;
    :keywords "인사이동, 전근, 전보, 계약 만료, 새로 부임, 바뀌" ;
    :evidence "연구자 설정(추가 검토 필요)" ;
    :interactsWith :SubjectTeacher, :Principal .

:DigitalTransformation a :NonHumanActor ;
    rdfs:label "디지털·AI 환경 변화" ;
    :belongsToSystem :Chronosystem ;
    :description "에듀테크와 생성형 AI 확산으로 달라지는 정보 환경과 수업 요구" ;
    :keywords "디지털, 에듀테크, 태블릿, 생성형 AI, 챗GPT, 인공지능, 팩트체크" ;
    :evidence "교육과정·기술 환경이 접근에 영향(협력 모형 연구)" ;
    :interactsWith :SchoolLibrary, :SubjectTeacher ;
    :replaces :GenerativeAI, :KnowledgeInformationSociety .`;

  const DEFAULT_DICTIONARY = [
    { id: 'd-subject', actorId: 'SubjectTeacher', defaultDirection: '판단 보류', terms: ['교과교사', '교과 선생님', '담임', '담임 선생님', '국어 선생님', '영어 선생님', '수학 선생님', '사회 선생님', '과학 선생님', '국어교사', '사회교사', '과학교사'] },
    { id: 'd-student', actorId: 'Student', defaultDirection: '판단 보류', terms: ['학생', '아이들', '학습자'] },
    { id: 'd-principal', actorId: 'Principal', defaultDirection: '판단 보류', terms: ['교장', '교장선생님', '교감', '교감선생님', '학교장', '관리자'] },
    { id: 'd-library', actorId: 'SchoolLibrary', defaultDirection: '판단 보류', terms: ['학교도서관', '도서관', '장서', '자료실', '탐구 수업', '탐구수업'] },
    { id: 'd-perf', actorId: 'PerformanceAssessment', defaultDirection: '판단 보류', terms: ['수행평가', '과정중심평가', '평가 부담', '루브릭', '채점', '학생부', '생기부', '생활기록부', '학교생활기록부', '세특', '세부능력'] },
    { id: 'd-culture', actorId: 'CollaborationCulture', defaultDirection: '판단 보류', terms: ['신뢰', '소통', '분위기', '역할 이해', '갈등', '협조'] },
    { id: 'd-time', actorId: 'TimetableHours', defaultDirection: '판단 보류', terms: ['시간표', '협의 시간', '협의할 시간', '시간 부족', '시간 내기', '시간을 내기', '시간이 없다', '시간이 없', '시간이 부족', '수업 시수', '수업시수', '시수 부족', '공강', '업무 과중'] },
    { id: 'd-plc', actorId: 'PLC', defaultDirection: '판단 보류', terms: ['전문적 학습공동체', '전문적학습공동체', '전학공', '학습공동체', '교사 학습공동체', '학년협의회', '학년 회의', '동학년', '교과협의회', '연구 모임', '교사 연구 모임'] },
    { id: 'd-budget', actorId: 'SchoolOperationCommittee', defaultDirection: '판단 보류', terms: ['예산', '예산 부족', '예산 지원', '예산 확보', '도서 구입비', '학교운영위원회', '도서관운영위원회', '학운위', '도서선정'] },
    { id: 'd-eduoffice', actorId: 'OfficeOfEducation', defaultDirection: '판단 보류', terms: ['교육청', '지원청', '공모 사업', '연수'] },
    { id: 'd-staffing', actorId: 'LibrarianStaffingPolicy', defaultDirection: '판단 보류', terms: ['정원', '배치', '사서교사 배치', '정원 배치', '1학교 1사서', '배치 정책', '인력 배치', '기간제', '계약', '계약직', '비정규', '정규직', '고용 불안', '고용 형태', '순회', '순회 사서'] },
    { id: 'd-publib', actorId: 'PublicLibrary', defaultDirection: '판단 보류', terms: ['학부모', '가정', '명예사서', '공공도서관', '지역 도서관', '상호대차', '지역 기관'] },
    { id: 'd-curriculum', actorId: 'NationalCurriculum', defaultDirection: '판단 보류', terms: ['교육과정', '국가 교육과정', '성취기준', '성취기준 재구성', '2022 개정', '융합 수업', '융합수업', '고교학점제', '선택과목', '최소 성취수준'] },
    { id: 'd-entrance', actorId: 'CollegeEntrancePreoccupation', defaultDirection: '판단 보류', terms: ['입시', '수능', '진도', '진도 압박', '진도 부담', '지필평가', '시험', '독립 업무 선호'] },
    { id: 'd-act', actorId: 'LibraryPromotionAct', defaultDirection: '판단 보류', terms: ['진흥법', '학교도서관진흥법', '교원 정원 제도', '독서교육 정책'] },
    { id: 'd-career', actorId: 'CareerLifeCycle', defaultDirection: '판단 보류', terms: ['초임', '신규', '경력', '작년', '올해부터', '해마다', '생애주기'] },
    { id: 'd-transfer', actorId: 'PersonnelTransfer', defaultDirection: '판단 보류', terms: ['인사이동', '전근', '전보', '순환근무', '계약 만료', '새로 부임', '다른 학교로', '바뀌'] },
    { id: 'd-digital', actorId: 'DigitalTransformation', defaultDirection: '판단 보류', terms: ['디지털', '디지털 전환', '에듀테크', '태블릿', '클라우드', '생성형 AI', '생성형 인공지능', '챗GPT', 'ChatGPT', '인공지능', 'AI 리터러시', '팩트체크'] }
  ];

  const DEFAULT_CODEBOOK = [
    {
      id: 'cb-plc',
      actorId: 'PLC',
      name: '교사 모임·협의회',
      definition: '전문적 학습공동체, 학년·교과 협의회 등 사서교사와 교과교사가 함께 수업을 연구·조율하는 모임',
      inclusion: '전학공, 교사 학습공동체, 학년협의회, 교과협의회, 연구 모임 언급 시 포함',
      exclusion: '단순 친목 모임이나 행정 전달 회의만 언급한 경우 제외',
      example: '뜻이 맞는 선생님들과 전문적 학습공동체를 만들어 국어·도서관 수업을 함께 설계했어요.'
    },
    {
      id: 'cb-time',
      actorId: 'TimetableHours',
      name: '협의 시간·시간표',
      definition: '함께 계획할 시간, 시간표 조율, 수업 시수, 업무 부담 등 협력의 시간적 조건',
      inclusion: '협의 시간 부족, 시간 내기 어려움, 공강 불일치, 수업 시수 배정, 시간표 조율, 업무 과중 언급 시 포함',
      exclusion: '개인적 여가 시간이나 학교 밖 사적 일정은 제외',
      example: '시간표가 서로 맞지 않아 점심시간을 쪼개서 겨우 수업 협의를 했습니다.'
    },
    {
      id: 'cb-culture',
      actorId: 'CollaborationCulture',
      name: '신뢰·협력 문화',
      definition: '사서교사 역할에 대한 이해, 동료 간 신뢰, 소통, 함께하려는 학교 분위기',
      inclusion: '동료 신뢰, 역할 이해, 소통 분위기, 협조 또는 갈등 언급 시 포함',
      exclusion: '수업 협력과 무관한 일반 친목 언급은 제외',
      example: '동료 교사들이 사서교사의 수업 역할을 이해해 주어 협력이 한결 수월해졌습니다.'
    },
    {
      id: 'cb-staffing',
      actorId: 'LibrarianStaffingPolicy',
      name: '배치·고용 형태',
      definition: '사서교사 정원과 배치, 정규·기간제 고용 지위, 순회 근무가 협력 지속성에 미치는 영향',
      inclusion: '정원, 배치, 기간제, 계약직, 고용 불안, 정규직, 순회 근무와 협력 관계 연결 언급 시 포함',
      exclusion: '일반적인 급여 불만 등 수업 협력과 무관한 언급은 제외',
      example: '1년 계약 기간제라 내년에도 있을지 몰라 장기 협력 프로젝트를 제안하기 어렵습니다.'
    },
    {
      id: 'cb-entrance',
      actorId: 'CollegeEntrancePreoccupation',
      name: '입시·진도 중심 문화',
      definition: '시험 점수와 진도를 우선해 탐구·협력 수업을 미루는 학교·사회적 분위기',
      inclusion: '수능, 입시 압박, 지필평가, 교과서 진도 부담으로 도서관 탐구수업을 미루는 맥락 포함',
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

    function extractColonRefs(rawList) {
      if (!rawList) return [];
      const refs = [];
      const re = /:([A-Za-z0-9_-]+)/g;
      let mm;
      while ((mm = re.exec(rawList)) !== null) {
        refs.push(mm[1]);
      }
      return refs;
    }

    blocks.forEach((block) => {
      const subjMatch = block.match(/^:([A-Za-z0-9_-]+)\s+([\s\S]+)$/);
      if (!subjMatch) return;
      const id = subjMatch[1];
      const body = subjMatch[2];
      const typeMatch = body.match(/a\s+:(HumanActor|NonHumanActor)/);
      if (!typeMatch) return;

      const actantType = typeMatch[1];
      const sysMatch = body.match(/:belongsToSystem\s+:([A-Za-z0-9_-]+)/);
      const labelMatch = body.match(/(?:rdfs:label|:label)\s+"([^"]+)"/);
      const descMatch = body.match(/:description\s+"([^"]+)"/);
      const keywordsMatch = body.match(/:keywords\s+"([^"]+)"/);
      const evidenceMatch = body.match(/:evidence\s+"([^"]+)"/);
      const interactsMatch = body.match(/:interactsWith\s+([^;.\n]+)/);
      const replacesMatch = body.match(/:replaces\s+([^;.\n]+)/);

      const systemLayer = sysMatch && SYSTEM_LAYERS[sysMatch[1]] ? sysMatch[1] : 'Microsystem';
      const label = labelMatch ? labelMatch[1] : id;
      const description = descMatch ? descMatch[1] : '';
      const keywords = keywordsMatch
        ? keywordsMatch[1].split(',').map((k) => k.trim()).filter(Boolean)
        : [];
      const evidence = evidenceMatch ? evidenceMatch[1] : '';
      const interactsWith = interactsMatch ? extractColonRefs(interactsMatch[1]) : [];
      const replaces = replacesMatch ? extractColonRefs(replacesMatch[1]) : [];

      actors.push({
        id,
        label,
        actantType,
        defaultLayer: systemLayer,
        description,
        keywords,
        evidence,
        interactsWith,
        replaces,
        isCustom: false
      });
    });

    return actors;
  }

  // 예전 기본 TTL의 각 요소 기본 체계 맵 (표시 시 예전 기본값이면 새 기본값으로 변환, 연구자 지정값은 유지)
  const LEGACY_ACTOR_DEFAULT_LAYERS = {};
  parseTTLActors(LEGACY_DEFAULT_TTL_CONTENT).forEach((a) => {
    LEGACY_ACTOR_DEFAULT_LAYERS[a.id] = a.defaultLayer;
  });

  function isLegacyDefaultTTL(ttlText) {
    const a = String(ttlText || '').replace(/\r\n/g, '\n').trim();
    const b = LEGACY_DEFAULT_TTL_CONTENT.replace(/\r\n/g, '\n').trim();
    return Boolean(a && a === b);
  }

  function buildReplacesMap(actorsList) {
    const map = {};
    const list = Array.isArray(actorsList) && actorsList.length > 0 ? actorsList : parseTTLActors(DEFAULT_TTL_CONTENT);
    list.forEach((a) => {
      (a.replaces || []).forEach((oldId) => {
        if (oldId) map[oldId] = a.id;
      });
    });
    return map;
  }

  function resolveActorId(rawActorId, actorsList) {
    if (!rawActorId) return rawActorId;
    const map = buildReplacesMap(actorsList);
    return map[rawActorId] || rawActorId;
  }

  function resolveDisplaySystemLayer(rawActorId, storedLayer, actorsList) {
    const list = Array.isArray(actorsList) && actorsList.length > 0 ? actorsList : parseTTLActors(DEFAULT_TTL_CONTENT);
    const resolvedId = resolveActorId(rawActorId, list);
    const targetActor = list.find((a) => a.id === resolvedId);
    const newDefault = targetActor && SYSTEM_LAYERS[targetActor.defaultLayer] ? targetActor.defaultLayer : 'Microsystem';

    if (!storedLayer || !SYSTEM_LAYERS[storedLayer]) return newDefault;

    const legacyDefault = LEGACY_ACTOR_DEFAULT_LAYERS[rawActorId];
    if (legacyDefault && storedLayer === legacyDefault) {
      return newDefault;
    }
    return storedLayer;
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
    const str = String(sentenceText || '');
    const found = [];
    NEGATION_MITIGATION_PATTERNS.forEach((pat) => {
      if (str.includes(pat)) found.push(pat);
    });
    if (/(^|\s)(안|못)\s/.test(str)) found.push('안/못');
    if (HINDER_NOUN_NEGATED_REGEX.test(str)) found.push('부정·완화(없다)');
    return Array.from(new Set(found));
  }

  /**
   * 서술어(돕는 표현 / 막는 표현 / 부정·완화 표현)를 함께 살펴 방향을 추론
   * 단어 자체의 defaultDirection에만 의존하지 않고 문맥 서술어를 우선 적용
   */
  function inferDirectionFromPredicate(sentenceText) {
    const str = String(sentenceText || '');
    const negations = detectNegationOrMitigation(str);
    if (negations.length > 0) {
      return {
        direction: '판단 보류',
        needsReview: true,
        reviewReason: `부정·완화 표현 감지(${negations.join(', ')})`
      };
    }

    const helpHits = HELP_PREDICATE_PATTERNS.filter((p) => str.includes(p));
    const hinderHits = HINDER_PREDICATE_PATTERNS.filter((p) => str.includes(p));

    if (helpHits.length > 0 && hinderHits.length > 0) {
      return {
        direction: '판단 보류',
        needsReview: true,
        reviewReason: `긍정(${helpHits[0]})과 부정(${hinderHits[0]}) 표현이 함께 있음`
      };
    }
    if (helpHits.length > 0) {
      return { direction: '돕는다', needsReview: false, reviewReason: '' };
    }
    if (hinderHits.length > 0) {
      return { direction: '가로막는다', needsReview: false, reviewReason: '' };
    }
    return {
      direction: '판단 보류',
      needsReview: true,
      reviewReason: '돕는지 막는지 서술어가 뚜렷하지 않아 확인이 필요합니다'
    };
  }

  /**
   * 문장 1건에 대해 행위자 코드 후보 제안 (공백 무시 + 동의어 + 과목+선생님 패턴 + 서술어 기반 방향)
   */
  function suggestCodesForSentence(sentenceObj, actorsList, dictionaryList, options) {
    const opts = options || {};
    const actors = actorsList || parseTTLActors(DEFAULT_TTL_CONTENT);
    const dictionary = dictionaryList || DEFAULT_DICTIONARY;
    const isFromDictUpdate = Boolean(opts.isFromDictUpdate);
    const idPrefix = opts.idPrefix || 'code';

    const text = String(sentenceObj.text || '');
    const normSentence = normalizeForMatch(text);
    const pred = inferDirectionFromPredicate(text);

    const matchedByActor = new Map();

    dictionary.forEach((entry) => {
      const resolvedId = resolveActorId(entry.actorId, actors);
      const actor = actors.find((a) => a.id === resolvedId);
      if (!actor) return;
      const matchedTerms = [];
      (entry.terms || []).forEach((term) => {
        const normTerm = normalizeForMatch(term);
        if (normTerm && normSentence.includes(normTerm)) {
          matchedTerms.push(term);
        }
      });
      if (matchedTerms.length > 0) {
        if (!matchedByActor.has(actor.id)) {
          matchedByActor.set(actor.id, { actor, matchedTerms });
        } else {
          const prev = matchedByActor.get(actor.id);
          prev.matchedTerms = Array.from(new Set([...prev.matchedTerms, ...matchedTerms]));
        }
      }
    });

    // 일반 패턴: '과목 + 선생님/교사' → SubjectTeacher
    const subjMatch = text.match(SUBJECT_TEACHER_REGEX);
    if (subjMatch) {
      const subjActor = actors.find((a) => a.id === 'SubjectTeacher');
      if (subjActor) {
        if (!matchedByActor.has('SubjectTeacher')) {
          matchedByActor.set('SubjectTeacher', { actor: subjActor, matchedTerms: [subjMatch[0]] });
        } else {
          const prev = matchedByActor.get('SubjectTeacher');
          prev.matchedTerms = Array.from(new Set([...prev.matchedTerms, subjMatch[0]]));
        }
      }
    }

    const out = [];
    matchedByActor.forEach((info, actorId) => {
      const allBroad =
        info.matchedTerms.length > 0 &&
        info.matchedTerms.every((t) => BROAD_REVIEW_TERMS.has(String(t || '').trim()));

      const finalDirection = allBroad ? '판단 보류' : pred.direction;
      const finalNeedsReview = allBroad ? true : pred.needsReview;
      const finalReason = allBroad
        ? `넓은 표현 감지(${info.matchedTerms.join(', ')}) — 문맥 확인이 필요합니다`
        : pred.reviewReason;

      out.push({
        id: generateId(idPrefix),
        sentenceId: sentenceObj.id,
        quote: text,
        actorId,
        direction: finalDirection,
        systemLayer: info.actor.defaultLayer || 'Microsystem',
        memo: '',
        status: 'suggested',
        needsReview: finalNeedsReview,
        reviewReason: finalReason,
        matchedTerm: info.matchedTerms.join(', '),
        publishQuote: false,
        isNewFromDict: isFromDictUpdate,
        userConfirmed: false
      });
    });

    return out;
  }

  // 익명화 도우미: 패턴 탐지기 (자동 치환 금지, 오탐 최소화 일반 규칙)
  const SCHOOL_STOPWORDS = new Set([
    '초등학교', '중학교', '고등학교', '특수학교', '학교도서관', '대안학교', '공립학교', '사립학교',
    '우리학교', '이학교', '그학교', '다른학교', '최고', '참고', '수고', '사고', '보고', '예고',
    '공고', '경고', '광고', '원고', '재고', '창고', '문고', '서고', '집중', '진행중', '검토중',
    '도중', '기초', '최초', '당초', '연초', '월초', '여고', '여중', '초교', '중교', '고교',
    '그리고', '그런데', '그래서', '하지만', '그러나', '그러고', '있고', '없고', '하고', '되고',
    '좋고', '많고', '크고', '작고', '높고', '낮고', '쉽고', '어렵고', '힘들고', '받고', '주고',
    '열고', '닫고', '읽고', '쓰고', '듣고', '말고', '알고', '찾고', '넣고', '빼고', '뽑고',
    '맞고', '틀리고', '길고', '짧고', '넓고', '좁고', '빠르고', '느리고', '지나고', '끝나고',
    '바뀌고', '생기고', '늘고', '줄고', '나오고', '들어가고', '시작하고', '준비하고', '운영하고',
    '진행하고', '협력하고', '협의하고', '설계하고', '참여하고', '활용하고', '지원하고', '담당하고'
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
    '관리자', '교장', '교감', '부장', '선생', '교사', '연구', '담당', '대표', '회장', '팀장',
    '교장선생', '교감선생', '사서선생', '담임선생', '교과선생', '학부모님', '선생님',
    '실과', '윤리', '지리', '물리', '화학', '한문', '진로', '통합', '동학년', '학년', '교육청'
  ]);

  // 한글 음절에 받침 'ㅆ'(종성 인덱스 20: 했, 었, 았, 였, 됐, 갔, 왔, 봤, 줬, 쳤, 썼 등 과거시제)이 있는지 판별
  function hasDoubleSsiotBatchim(ch) {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return false;
    return (code - 0xac00) % 28 === 20;
  }

  // 동사·형용사 연결어미 '~고'로 끝나는 일반 용언인지 판별 (예: 시작했고, 진행하고, 높고)
  function isLikelyVerbEndingWithGo(word) {
    if (!word || word.length < 2 || !word.endsWith('고')) return false;
    const prevChar = word[word.length - 2];
    if (hasDoubleSsiotBatchim(prevChar)) return true; // 시작했고, 만들었고, 좋았고 등 모든 과거시제 + 고
    if ('하되겠있없같싶좋많적크작받주보가오나열닫읽쓰듣말살알겪찾넣빼뽑맞쉽높낮길짧넓좁'.includes(prevChar)) {
      return true;
    }
    return false;
  }

  function detectPiiCandidates(text) {
    const str = String(text || '');
    const spans = [];

    function pushMatch(type, label, start, end, value) {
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

    // 3. 학교명 (풀네임 + 축약형, 단 동사 연결어미 '~했고/~하고' 등 오탐 제외)
    const schoolFullRe = /[가-힣A-Za-z0-9]{2,10}(?:초등학교|중학교|고등학교|특수학교|여중|여고|초교|중교|고교|과고|외고|자사고)/g;
    while ((m = schoolFullRe.exec(str)) !== null) {
      const val = m[0];
      if (!SCHOOL_STOPWORDS.has(val) && !val.startsWith('학교')) {
        pushMatch('school', '학교명', m.index, m.index + val.length, val);
      }
    }

    const schoolShortRe = /(?:^|[\s,("'“‘])([가-힣]{2,4}(?:초|중|고))(?=[\s.,?!은는이가을를에서와과의]|$)/g;
    while ((m = schoolShortRe.exec(str)) !== null) {
      const fullMatch = m[0];
      const val = m[1];
      const offset = m.index + (fullMatch.length - val.length);
      if (!SCHOOL_STOPWORDS.has(val) && !val.startsWith('학교') && !isLikelyVerbEndingWithGo(val)) {
        pushMatch('school', '학교명', offset, offset + val.length, val);
      }
    }

    // 4. 지역명 (특별시/광역시/도/시/군/구/읍/면/동)
    const regionRe = /(?:^|[\s,("'“‘])((?:서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|강원도|충청북도|충청남도|전북특별자치도|전라북도|전라남도|경상북도|경상남도|제주특별자치도|제주도|[가-힣]{2,4}(?:특별시|광역시|시|군|구|읍|면|동)))(?=[\s.,?!은는이가을를에서와과의]|$)/g;
    while ((m = regionRe.exec(str)) !== null) {
      const fullMatch = m[0];
      const val = m[1];
      const offset = m.index + (fullMatch.length - val.length);
      if (!REGION_STOPWORDS.has(val)) {
        pushMatch('region', '지역명', offset, offset + val.length, val);
      }
    }

    // 5. 사람 이름 추정 (경계 뒤 2~3글자 한글 + 호칭/직책; 직책·과목·'선생' 포함 합성어 제외)
    const nameRe = /(?:^|[\s,("'“‘])([가-힣]{2,3})(?=\s*(?:선생님|교사|교장선생님|교장|교감선생님|교감|부장님|부장|팀장|연구원|박사|교수|님|씨)(?:[\s.,?!은는이가을를에서와과의]|$))/g;
    while ((m = nameRe.exec(str)) !== null) {
      const fullMatch = m[0];
      const val = m[1];
      const offset = m.index + (fullMatch.length - val.length);
      const isRoleWord =
        NAME_STOPWORDS.has(val) ||
        /(?:선생|교장|교감|교사|사서|담임|부장|학생|학부모|팀장|교수|박사)$/.test(val);
      if (!isRoleWord) {
        pushMatch('name', '사람 이름 추정', offset, offset + val.length, val);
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
    const {
      svgElement,
      actors,
      codes,
      actorJudgments,
      showAllActors,
      selectedActorId,
      onSelectActor,
      usePlainLayerLabels
    } = opts;
    if (!svgElement || typeof global.d3 === 'undefined') return null;

    const d3 = global.d3;
    const width = svgElement.clientWidth || 660;
    const isNarrow = width <= 460;
    const height = svgElement.clientHeight || (isNarrow ? 390 : 520);
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * (isNarrow ? 0.39 : 0.44);

    const svg = d3.select(svgElement);
    svg.selectAll('*').remove();

    if ((!codes || codes.length === 0) && !showAllActors) {
      svg
        .append('text')
        .attr('x', cx)
        .attr('y', cy - 8)
        .attr('text-anchor', 'middle')
        .attr('fill', '#475569')
        .attr('font-size', isNarrow ? '14px' : '16px')
        .attr('font-weight', '600')
        .text(usePlainLayerLabels ? '확인한 요인이 아직 없습니다' : '인터뷰에서 확인되지 않음');

      svg
        .append('text')
        .attr('x', cx)
        .attr('y', cy + 18)
        .attr('text-anchor', 'middle')
        .attr('fill', '#64748b')
        .attr('font-size', isNarrow ? '12.5px' : '14px')
        .text(
          usePlainLayerLabels
            ? '이전 단계에서 요인을 선택하면 이곳에 관계 지도가 표시됩니다.'
            : '승인된 코드가 있으면 이곳에 관계망이 표시됩니다.'
        );
      return null;
    }

    const gRoot = svg.append('g');
    const zoom = d3
      .zoom()
      .scaleExtent([0.6, 2.4])
      .filter((event) => {
        if (!event) return true;
        if (event.type === 'wheel') return false;
        if (event.type === 'touchstart' && (!event.touches || event.touches.length < 2)) return false;
        return !event.ctrlKey && !event.button;
      })
      .on('zoom', (event) => gRoot.attr('transform', event.transform));
    svg.call(zoom);

    const gRings = gRoot.append('g');
    Object.values(SYSTEM_LAYERS).forEach((layer) => {
      const r = maxR * layer.radiusRatio;
      gRings.append('circle').attr('cx', cx).attr('cy', cy).attr('r', r).attr('class', 'eco-ring');
      if (!isNarrow || layer.order % 2 === 1 || layer.order === 5) {
        gRings
          .append('text')
          .attr('x', cx)
          .attr('y', cy - r - 4)
          .attr('class', 'eco-ring-label')
          .attr('font-size', isNarrow ? '10px' : '11.5px')
          .text(usePlainLayerLabels ? layer.plainLabel || layer.label : layer.label);
      }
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
      const baseR = maxR * layer.radiusRatio;
      const count = bucket.length;
      if (count === 0) return;
      const startAngle = -Math.PI / 2 + (layer.order - 1) * 0.52;
      const stagger = isNarrow ? (count >= 4 ? 14 : 0) : count >= 6 ? 16 : 0;
      bucket.forEach((n, idx) => {
        const angle = startAngle + (2 * Math.PI * idx) / count;
        const rOffset = stagger ? (idx % 2 === 0 ? -stagger * 0.45 : stagger * 0.55) : 0;
        const r = Math.max(26, baseR + rOffset);
        n.x = cx + r * Math.cos(angle);
        n.y = cy + r * Math.sin(angle);
        n.angle = angle;
      });
    });

    // 모바일·밀집 상태에서 라벨 겹침 완화 (단순 반발 패스)
    const minNodeDist = isNarrow ? 50 : 62;
    const outerNodes = mapNodes.filter((n) => n.id !== 'TeacherLibrarian');
    for (let iter = 0; iter < 6; iter += 1) {
      for (let i = 0; i < outerNodes.length; i += 1) {
        for (let j = i + 1; j < outerNodes.length; j += 1) {
          const a = outerNodes[i];
          const b = outerNodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist < minNodeDist) {
            const push = (minNodeDist - dist) * 0.45;
            const ux = dx / dist;
            const uy = dy / dist;
            a.x -= ux * push;
            a.y -= uy * push;
            b.x += ux * push;
            b.y += uy * push;
          }
        }
      }
    }

    const padX = isNarrow ? 34 : 48;
    const padY = isNarrow ? 28 : 38;
    outerNodes.forEach((n) => {
      n.x = Math.max(padX, Math.min(width - padX, n.x));
      n.y = Math.max(padY, Math.min(height - padY, n.y));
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
      .attr('stroke-width', (d) => Math.min(isNarrow ? 4.5 : 6, (isNarrow ? 1.8 : 2.2) + d.count * 0.7))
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
      .attr('tabindex', '0')
      .attr('role', 'button')
      .attr('aria-label', (d) => {
        const dirText =
          d.id === 'TeacherLibrarian'
            ? '기준'
            : d.codes.length > 0
            ? `${d.directionType}, 근거 ${d.codes.length}건`
            : '언급 없음';
        return `${d.label} (${dirText})`;
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onSelectActor) onSelectActor(d.id);
      })
      .on('keydown', (event, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          if (onSelectActor) onSelectActor(d.id);
        }
      });

    nodeGroups
      .filter((d) => d.isOPP)
      .append('circle')
      .attr('r', isNarrow ? 18 : 22)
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
          .attr('r', isCenter ? (isNarrow ? 14 : 17) : isNarrow ? 10.5 : 13)
          .attr('fill', fill)
          .attr('stroke', stroke)
          .attr('stroke-width', 2);
      } else {
        const size = isNarrow ? 19 : 24;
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

    const formatNodeLabel = (d) => {
      if (d.id === 'TeacherLibrarian') return isNarrow ? '사서교사' : `${d.label} (기준)`;
      const txt = String(d.label || '');
      if (isNarrow && txt.length > 7) return txt.slice(0, 6) + '…';
      return txt;
    };

    nodeGroups
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => {
        if (d.id === 'TeacherLibrarian') return isNarrow ? 25 : 32;
        return isNarrow ? 21 : 27;
      })
      .attr('fill', '#0f172a')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .attr('paint-order', 'stroke')
      .attr('font-size', isNarrow ? '10.5px' : '12.5px')
      .attr('font-weight', (d) => (d.id === 'TeacherLibrarian' || d.codes.length > 0 ? '700' : '500'))
      .text(formatNodeLabel);

    nodeGroups.append('title').text((d) => `${d.label}${d.codes.length ? ` (${d.directionType}, ${d.codes.length}건)` : ''}`);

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
      if (!payload || payload.consentResearch !== true) {
        return { ok: false, status: 400, noConsent: true, error: '연구 참여 동의가 없어 전송하지 않았습니다.' };
      }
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
        return {
          ok: true,
          idToken: data.idToken,
          email: data.email,
          uid: data.localId || '',
          expiresIn: Number(data.expiresIn || 3600)
        };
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

  // ============================================================================
  // 2단계: 새 협력수업 지도 (map_preview.html 시안 기반 · 순수 SVG · D3 줌 없음)
  // ============================================================================
  const ECO_MAP_SYS = [
    ['Microsystem', 'micro', '직접 만남', '미시체계', 0.36, '#eef2ff'],
    ['Mesosystem', 'meso', '연결', '중간체계', 0.52, '#f8fafc'],
    ['Exosystem', 'exo', '바깥 결정', '외체계', 0.68, '#f0fdfa'],
    ['Macrosystem', 'macro', '제도·분위기', '거시체계', 0.83, '#fefce8'],
    ['Chronosystem', 'chrono', '시간 변화', '시간체계', 0.98, '#fdf2f8']
  ];

  const ECO_MAP_COLOR = { help: 'var(--emap-help)', block: 'var(--emap-block)', both: 'var(--emap-both)' };
  const ECO_MAP_SIGN = { help: '＋', block: '－', both: '±' };
  const ECO_MAP_WORD = { help: '힘이 되는 편', block: '어렵게 하는 편', both: '힘도 되고 어렵게도 함' };

  /**
   * 코드 목록을 새 19개 요소 체계에 맞춰 집계 (저장 데이터 변경 없이 표시용으로만 해석)
   * - countMode: 'mentions' (내 결과, 단위: 번) | 'participants' (공개 결과, 단위: 명)
   */
  function aggregateEcoMapData(opts) {
    const actors = Array.isArray(opts.actors) && opts.actors.length > 0 ? opts.actors : parseTTLActors(DEFAULT_TTL_CONTENT);
    const codes = Array.isArray(opts.codes) ? opts.codes : [];
    const countMode = opts.countMode === 'participants' ? 'participants' : 'mentions';
    const onlyPublicQuotes = Boolean(opts.onlyPublicQuotes);

    const actorById = new Map();
    actors.forEach((a) => actorById.set(a.id, a));

    const buckets = new Map();

    codes.forEach((c) => {
      if (!c || !c.actorId) return;
      const resolvedId = resolveActorId(c.actorId, actors);
      if (resolvedId === 'TeacherLibrarian') return;

      const actorObj = actorById.get(resolvedId) || {
        id: resolvedId,
        label: resolvedId,
        defaultLayer: 'Microsystem',
        description: ''
      };
      const resolvedLayer = resolveDisplaySystemLayer(c.actorId, c.systemLayer, actors);
      const sysTuple = ECO_MAP_SYS.find((s) => s[0] === resolvedLayer) || ECO_MAP_SYS[0];

      if (!buckets.has(resolvedId)) {
        buckets.set(resolvedId, {
          id: resolvedId,
          name: actorObj.label,
          description: actorObj.description || '',
          sysKey: sysTuple[0],
          sys: sysTuple[1],
          layerVotes: {},
          h: 0,
          b: 0,
          hold: 0,
          helpSet: new Set(),
          blockSet: new Set(),
          allDirSet: new Set(),
          holdSet: new Set(),
          quotes: []
        });
      }

      const bk = buckets.get(resolvedId);
      bk.layerVotes[resolvedLayer] = (bk.layerVotes[resolvedLayer] || 0) + 1;

      const pid = String(c.pseudonymId || c.participantId || 'self');
      const dir = c.direction || '판단 보류';

      if (countMode === 'participants') {
        if (dir === '돕는다') {
          bk.helpSet.add(pid);
          bk.allDirSet.add(pid);
        } else if (dir === '가로막는다') {
          bk.blockSet.add(pid);
          bk.allDirSet.add(pid);
        } else if (dir === '둘 다') {
          bk.helpSet.add(pid);
          bk.blockSet.add(pid);
          bk.allDirSet.add(pid);
        } else {
          bk.holdSet.add(pid);
        }
      } else {
        if (dir === '돕는다') {
          bk.h += 1;
        } else if (dir === '가로막는다') {
          bk.b += 1;
        } else if (dir === '둘 다') {
          bk.h += 1;
          bk.b += 1;
        } else {
          bk.hold += 1;
        }
      }

      const qText = typeof c.quote === 'string' ? c.quote.trim() : '';
      if (qText && (!onlyPublicQuotes || c.quote !== null)) {
        bk.quotes.push({
          quote: qText,
          direction: dir,
          pseudonymId: countMode === 'participants' ? String(c.pseudonymId || '') : ''
        });
      }
    });

    const nodes = [];
    const holdOnlyNodes = [];
    let idx = 0;

    buckets.forEach((bk) => {
      // 가장 많이 쓰인 해석 체계를 대표 체계로 사용
      let bestLayer = bk.sysKey;
      let bestVotes = -1;
      Object.entries(bk.layerVotes).forEach(([lk, cnt]) => {
        if (cnt > bestVotes && SYSTEM_LAYERS[lk]) {
          bestVotes = cnt;
          bestLayer = lk;
        }
      });
      const sysTuple = ECO_MAP_SYS.find((s) => s[0] === bestLayer) || ECO_MAP_SYS[0];

      const h = countMode === 'participants' ? bk.helpSet.size : bk.h;
      const b = countMode === 'participants' ? bk.blockSet.size : bk.b;
      const holdCount = countMode === 'participants' ? bk.holdSet.size : bk.hold;
      const n = countMode === 'participants' ? bk.allDirSet.size : h + b;

      if (h === 0 && b === 0) {
        if (holdCount > 0) {
          holdOnlyNodes.push({
            id: bk.id,
            name: bk.name,
            description: bk.description,
            sysKey: sysTuple[0],
            sys: sysTuple[1],
            holdCount,
            quotes: bk.quotes
          });
        }
        return;
      }

      const kind =
        b === 0
          ? 'help'
          : h === 0
          ? 'block'
          : h / (h + b) >= 0.75
          ? 'help'
          : b / (h + b) >= 0.75
          ? 'block'
          : 'both';

      nodes.push({
        i: idx++,
        id: bk.id,
        name: bk.name,
        description: bk.description,
        sysKey: sysTuple[0],
        sys: sysTuple[1],
        h,
        b,
        holdCount,
        kind,
        n,
        quotes: bk.quotes
      });
    });

    return { nodes, holdOnlyNodes };
  }

  /**
   * map_preview.html 시안과 동일한 구조·스타일·배치 알고리즘으로 협력수업 지도를 렌더링
   */
  function renderEcoCollabMap(opts) {
    const container = opts && opts.container;
    if (!container || typeof document === 'undefined') return null;

    // 이전 마운트의 이벤트 리스너 정리
    if (typeof container._emapCleanup === 'function') {
      container._emapCleanup();
      container._emapCleanup = null;
    }

    const countMode = opts.countMode === 'participants' ? 'participants' : 'mentions';
    const unit = countMode === 'participants' ? '명' : '번';
    const legendLastText =
      countMode === 'participants'
        ? '언급한 사람 수는 영향의 크기가 아님'
        : '언급 횟수는 영향의 크기가 아님';

    const { nodes, holdOnlyNodes } = aggregateEcoMapData({
      actors: opts.actors,
      codes: opts.codes,
      countMode,
      onlyPublicQuotes: opts.onlyPublicQuotes
    });

    const wrap = document.createElement('div');
    wrap.className = 'emap-wrap';
    wrap.innerHTML = `
      <div class="emap-cards">
        <section class="emap-card help"><h2>＋ 협력에 힘이 되는 것</h2><div class="emap-top-help"></div></section>
        <section class="emap-card block"><h2>－ 협력을 어렵게 하는 것</h2><div class="emap-top-block"></div></section>
      </div>
      <div class="emap-tools"></div>
      <div class="emap-stage"><svg class="emap-svg" viewBox="0 0 1100 720" aria-label="협력수업 관계망 지도"></svg></div>
      <div class="emap-list"></div>
      <div class="emap-hold-box hidden"></div>
      <div class="emap-panel" aria-live="polite"></div>
      <ul class="emap-legend">
        <li>＋ 파랑: 힘이 됨</li>
        <li>－ 주황: 어렵게 함</li>
        <li>± 보라: 둘 다</li>
        <li>원이 클수록 자주 언급</li>
        <li>중심에서 멀수록 바깥 체계</li>
        <li>${escapeHtml(legendLastText)}</li>
      </ul>
    `;

    container.innerHTML = '';
    container.appendChild(wrap);

    const topHelpEl = wrap.querySelector('.emap-top-help');
    const topBlockEl = wrap.querySelector('.emap-top-block');
    const toolsEl = wrap.querySelector('.emap-tools');
    const svg = wrap.querySelector('.emap-svg');
    const listEl = wrap.querySelector('.emap-list');
    const holdBoxEl = wrap.querySelector('.emap-hold-box');
    const panel = wrap.querySelector('.emap-panel');

    const CX = 550;
    const CY = 352;
    const RX = 430;
    const RY = 326;
    const NS = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs, parent, text) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    };
    const ratio = (k) => (ECO_MAP_SYS.find((s) => s[1] === k) || ECO_MAP_SYS[0])[4];

    // 좌우 구역 배치 (시안 그대로)
    const SECTOR = { help: [122, 238], block: [-58, 58], both: [68, 112] };
    for (const kind in SECTOR) {
      const group = nodes.filter((n) => n.kind === kind).sort((a, b) => ratio(a.sys) - ratio(b.sys) || a.i - b.i);
      if (group.length === 0) continue;
      const [from, to] = SECTOR[kind];
      const order = [];
      group.forEach((n, i) => (i % 2 ? order.push(n) : order.unshift(n)));
      order.forEach((n, i) => {
        const a = ((from + ((to - from) * (i + 0.5)) / order.length) * Math.PI) / 180;
        n.x = CX + RX * ratio(n.sys) * Math.cos(a);
        n.y = CY + RY * ratio(n.sys) * Math.sin(a);
        n.r = 13 + Math.min(n.n, 8) * 1.6;
      });
    }

    // 겹침 밀어내기 (시안 그대로)
    const wid = (n) => Math.max(n.name.length * 13, n.r * 2) + 10;
    for (let it = 0; it < 600; it++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const ox = (wid(a) + wid(b)) / 2 - Math.abs(a.x - b.x);
          const top = (n) => n.y - n.r;
          const bot = (n) => n.y + n.r + 22;
          const oy = Math.min(bot(a), bot(b)) - Math.max(top(a), top(b)) + 4;
          if (ox > 0 && oy > 0) {
            moved = true;
            if (oy < ox) {
              const d = (a.y <= b.y ? -1 : 1) * oy * 0.3;
              a.y += d;
              b.y -= d;
            } else {
              const d = (a.x <= b.x ? -1 : 1) * ox * 0.3;
              a.x += d;
              b.x -= d;
            }
          }
        }
        const dx = a.x - CX;
        const dy = a.y - CY;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = 40 + a.r + 14;
        if (d < min) {
          a.x = CX + (dx / d) * min;
          a.y = CY + (dy / d) * min;
        }
      }
      if (!moved) break;
      if (it < 450) {
        nodes.forEach((n) => {
          const px = (n.x - CX) / RX;
          const py = (n.y - CY) / RY;
          const now = Math.hypot(px, py);
          if (now > 1e-6) {
            const want = ratio(n.sys);
            const k = 1 + (want / now - 1) * 0.08;
            n.x = CX + px * k * RX;
            n.y = CY + py * k * RY;
          }
        });
      }
      nodes.forEach((n) => {
        n.x = Math.max(wid(n) / 2, Math.min(1100 - wid(n) / 2, n.x));
        n.y = Math.max(n.r + 6, Math.min(720 - n.r - 24, n.y));
        if (n.kind === 'help') n.x = Math.min(n.x, CX - 80);
        if (n.kind === 'block') n.x = Math.max(n.x, CX + 80);
      });
    }

    // 타원 고리 & 라벨
    [...ECO_MAP_SYS].reverse().forEach(([, k, , , r, fill]) => {
      el('ellipse', { cx: CX, cy: CY, rx: RX * r + 34, ry: RY * r + 24, fill, class: 'emap-ring', 'data-sys': k }, svg);
    });
    ECO_MAP_SYS.forEach(([, , plain, , r]) => {
      el('text', { x: CX, y: CY - RY * r - 6, class: 'emap-ringlabel' }, svg, plain);
    });
    el('text', { x: 24, y: 34, class: 'emap-side', fill: '#2563eb' }, svg, '＋ 힘이 되는 쪽');
    el('text', { x: 1076, y: 34, class: 'emap-side', fill: '#ea580c', 'text-anchor': 'end' }, svg, '어렵게 하는 쪽 －');

    // 연결 곡선
    nodes.forEach((n) => {
      const mx = (CX + n.x) / 2;
      const my = (CY + n.y) / 2 - (n.x < CX ? 18 : n.x > CX ? -18 : 0);
      n.link = el(
        'path',
        {
          d: `M${CX},${CY} Q${mx},${my} ${n.x},${n.y}`,
          class: 'emap-link',
          stroke: ECO_MAP_COLOR[n.kind],
          'stroke-dasharray': n.kind === 'block' ? '7 5' : n.kind === 'both' ? '9 4 2 4' : 'none',
          'stroke-opacity': 0.7
        },
        svg
      );
    });

    // 중심 사서교사
    const me = el('g', {}, svg);
    el('circle', { cx: CX, cy: CY, r: 40, fill: '#0f172a' }, me);
    el('text', { x: CX, y: CY + 5, 'text-anchor': 'middle', fill: '#fff', 'font-size': 15, 'font-weight': 800 }, me, '사서교사');

    // 요소 노드 (이름은 줄이거나 ...으로 자르지 않고 한 줄 유지)
    nodes.forEach((n) => {
      const g = (n.g = el(
        'g',
        { class: 'emap-node', tabindex: 0, role: 'button', 'aria-label': `${n.name}, ${ECO_MAP_WORD[n.kind]}` },
        svg
      ));
      el('circle', { cx: n.x, cy: n.y, r: n.r + 9, fill: ECO_MAP_COLOR[n.kind], class: 'emap-halo' }, g);
      el('circle', { cx: n.x, cy: n.y, r: n.r, fill: ECO_MAP_COLOR[n.kind], stroke: '#fff', 'stroke-width': 3, class: 'dot' }, g);
      el('text', { x: n.x, y: n.y + 6, 'text-anchor': 'middle', fill: '#fff', 'font-size': 17, 'font-weight': 800 }, g, ECO_MAP_SIGN[n.kind]);
      el('text', { x: n.x, y: n.y + n.r + 16, 'text-anchor': 'middle', class: 'name' }, g, n.name);
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        pick(n);
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick(n);
        }
      });
    });

    // 860px 이하 목록 보기
    let anyListChip = false;
    for (const kind of ['help', 'block', 'both']) {
      const grp = nodes.filter((n) => n.kind === kind).sort((a, b) => b.n - a.n);
      if (grp.length === 0) continue;
      anyListChip = true;
      const h = document.createElement('h3');
      h.textContent = `${ECO_MAP_SIGN[kind]} ${ECO_MAP_WORD[kind]}`;
      listEl.appendChild(h);
      grp.forEach((n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = `${n.name} · ${n.n}${unit}`;
        b.style.borderColor = ECO_MAP_COLOR[kind];
        b.onclick = () => pick(n);
        n.chip = b;
        listEl.appendChild(b);
      });
    }
    if (!anyListChip) {
      const emptyP = document.createElement('p');
      emptyP.className = 'emap-empty-rank';
      emptyP.textContent = '아직 언급이 없습니다';
      listEl.appendChild(emptyP);
    }

    // 결론 카드 2개 (도움/어려움 각 상위 3개, 없으면 "아직 언급이 없습니다")
    [
      [topHelpEl, 'h'],
      [topBlockEl, 'b']
    ].forEach(([targetEl, key]) => {
      const top = nodes.filter((n) => n[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 3);
      if (top.length === 0) {
        const p = document.createElement('p');
        p.className = 'emap-empty-rank';
        p.textContent = '아직 언급이 없습니다';
        targetEl.appendChild(p);
        return;
      }
      const max = top[0][key];
      top.forEach((n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'emap-rank';
        b.innerHTML = `<span>${escapeHtml(n.name)}</span><span class="emap-bar"><i style="width:${(n[key] / max) * 100}%"></i></span><b>${n[key]}${unit}</b>`;
        b.onclick = () => pick(n);
        targetEl.appendChild(b);
      });
    });

    // "판단 보류"만 있는 요소 -> 지도 아래에 별도 표시
    if (holdOnlyNodes.length > 0) {
      holdBoxEl.classList.remove('hidden');
      holdBoxEl.innerHTML = `
        <div class="emap-hold-title">아직 방향을 정하지 않은 요소</div>
        <div class="emap-hold-chips"></div>
      `;
      const chipsWrap = holdBoxEl.querySelector('.emap-hold-chips');
      holdOnlyNodes.forEach((hn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'emap-hold-chip';
        b.textContent = `${hn.name} · ${hn.holdCount}${unit}`;
        b.onclick = () => pickHoldOnly(hn);
        chipsWrap.appendChild(b);
      });
    }

    function paint(test) {
      nodes.forEach((n) => {
        const on = !test || test(n);
        [n.g, n.link, n.chip].forEach((nodeEl) => {
          if (nodeEl) nodeEl.classList.toggle('emap-dim', !on);
        });
        if (n.g) n.g.classList.toggle('emap-lit', Boolean(test && on));
        if (n.link) n.link.classList.toggle('emap-lit', Boolean(test && on));
      });
    }

    let picked = null;
    function press(id) {
      toolsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    }

    function reset() {
      picked = null;
      press('all');
      paint(null);
      panel.style.borderLeftColor = 'var(--emap-ink)';
      panel.innerHTML =
        '<strong>요소를 눌러 보세요.</strong><br><span class="nb">선택한 요소만 빛나고,</span> <span class="nb">설명이 여기에 나옵니다.</span>';
    }

    function buildQuotesExtraHtml(description, quotes) {
      const parts = [];
      if (description) {
        parts.push(`<p class="emap-panel-desc">${escapeHtml(description)}</p>`);
      }
      if (quotes && quotes.length > 0) {
        const renderOne = (q, extraHidden) => {
          const prefix = q.pseudonymId ? `<b>${escapeHtml(q.pseudonymId)}</b> · ` : '';
          const dirTag = q.direction ? `<span class="emap-q-dir">[${escapeHtml(q.direction)}]</span> ` : '';
          return `<li class="${extraHidden ? 'emap-q-extra hidden' : ''}">${prefix}${dirTag}“${escapeHtml(q.quote)}”</li>`;
        };
        const itemsHtml = quotes.map((q, idx) => renderOne(q, idx >= 2)).join('');
        const moreBtn =
          quotes.length > 2
            ? `<button type="button" class="emap-more-btn" data-expanded="false">더 보기 (${quotes.length - 2}개 더)</button>`
            : '';
        parts.push(`<div class="emap-quotes-wrap"><div class="emap-quotes-title">근거 문장 (${quotes.length}건)</div><ul class="emap-quotes-list">${itemsHtml}</ul>${moreBtn}</div>`);
      } else if (countMode === 'participants') {
        parts.push('<p class="emap-panel-note">공개에 동의한 인용문은 없으며 참여자 집계만 표시됩니다.</p>');
      }
      return parts.length > 0 ? `<div class="emap-panel-extra">${parts.join('')}</div>` : '';
    }

    function bindMoreToggle() {
      const btn = panel.querySelector('.emap-more-btn');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const expanded = btn.getAttribute('data-expanded') === 'true';
        const next = !expanded;
        btn.setAttribute('data-expanded', String(next));
        const extraItems = panel.querySelectorAll('.emap-q-extra');
        extraItems.forEach((li) => li.classList.toggle('hidden', !next));
        btn.textContent = next ? '접기' : `더 보기 (${extraItems.length}개 더)`;
      });
    }

    function pick(n) {
      if (picked === n) return reset();
      picked = n;
      press('');
      paint((m) => m === n);
      panel.style.borderLeftColor = ECO_MAP_COLOR[n.kind];
      const s = ECO_MAP_SYS.find((sysItem) => sysItem[1] === n.sys) || ECO_MAP_SYS[0];
      panel.innerHTML =
        `<strong>${ECO_MAP_SIGN[n.kind]} ${escapeHtml(n.name)}</strong><br>` +
        `<span class="nb">${escapeHtml(s[2])} (${escapeHtml(s[3])})</span><br>` +
        `<span class="nb">힘이 됨 ${n.h}${unit} ·</span> <span class="nb">어렵게 함 ${n.b}${unit}</span><br>` +
        `<b style="color:${ECO_MAP_COLOR[n.kind]}">→ ${ECO_MAP_WORD[n.kind]}</b>` +
        buildQuotesExtraHtml(n.description, n.quotes);
      bindMoreToggle();
    }

    function pickHoldOnly(hn) {
      picked = null;
      press('');
      paint(() => false);
      panel.style.borderLeftColor = 'var(--emap-sub)';
      const s = ECO_MAP_SYS.find((sysItem) => sysItem[1] === hn.sys) || ECO_MAP_SYS[0];
      panel.innerHTML =
        `<strong>${escapeHtml(hn.name)}</strong><br>` +
        `<span class="nb">${escapeHtml(s[2])} (${escapeHtml(s[3])})</span><br>` +
        `<span class="nb">아직 방향을 정하지 않음 ${hn.holdCount}${unit}</span>` +
        buildQuotesExtraHtml(hn.description, hn.quotes);
      bindMoreToggle();
    }

    // 상단 필터 버튼 8개 (시안 그대로)
    const filters = [
      ['all', '전체', null],
      ['help', '＋ 힘 되는 것만', (n) => n.h > 0],
      ['block', '－ 어려운 것만', (n) => n.b > 0],
      ...ECO_MAP_SYS.map((s) => [s[1], s[2], (n) => n.sys === s[1]])
    ];
    filters.forEach(([id, label, test]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.dataset.id = id;
      b.onclick = () => {
        if (!test) return reset();
        picked = null;
        press(id);
        paint(test);
        const hit = nodes.filter(test);
        panel.style.borderLeftColor = ECO_MAP_COLOR[id] || 'var(--emap-ink)';
        panel.innerHTML =
          `<strong>${escapeHtml(label)}</strong><br>` +
          (hit.map((n) => `<span class="nb">${ECO_MAP_SIGN[n.kind]} ${escapeHtml(n.name)}</span>`).join(' · ') ||
            '아직 언급이 없습니다.');
      };
      toolsEl.appendChild(b);
    });

    svg.addEventListener('click', reset);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') reset();
    };
    const onBeforePrint = () => {
      reset();
    };
    document.addEventListener('keydown', onKeyDown);
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeprint', onBeforePrint);
    }
    container._emapCleanup = () => {
      document.removeEventListener('keydown', onKeyDown);
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeprint', onBeforePrint);
      }
    };

    reset();

    return {
      nodes,
      holdOnlyNodes,
      reset,
      selectByActorId(actorId) {
        const resolved = resolveActorId(actorId, opts.actors);
        const target = nodes.find((n) => n.id === resolved);
        if (target) {
          if (picked === target) picked = null;
          pick(target);
          return true;
        }
        const holdTarget = holdOnlyNodes.find((hn) => hn.id === resolved);
        if (holdTarget) {
          pickHoldOnly(holdTarget);
          return true;
        }
        return false;
      }
    };
  }

  const exported = {
    STORAGE_KEY_WORKSPACE,
    escapeHtml,
    normalizeForMatch,
    generateId,
    csvCell,
    downloadTextFile,
    showToast,
    SYSTEM_LAYERS,
    ECO_MAP_SYS,
    INTERVIEW_STATUSES,
    DIRECTIONS,
    ROLE_OPTIONS,
    TRANSLATION_STAGES,
    BROAD_REVIEW_TERMS,
    LEGACY_DEFAULT_TTL_CONTENT,
    LEGACY_ACTOR_DEFAULT_LAYERS,
    DEFAULT_TTL_CONTENT,
    DEFAULT_DICTIONARY,
    DEFAULT_CODEBOOK,
    parseTTLActors,
    isLegacyDefaultTTL,
    buildReplacesMap,
    resolveActorId,
    resolveDisplaySystemLayer,
    splitSentences,
    detectNegationOrMitigation,
    inferDirectionFromPredicate,
    suggestCodesForSentence,
    detectPiiCandidates,
    buildHighlightedPiiHtml,
    getDirectionBadgeClass,
    getDirectionStroke,
    getDirectionFill,
    getDirectionDashArray,
    computeLinkDirectionType,
    renderConcentricMapSvg,
    aggregateEcoMapData,
    renderEcoCollabMap,
    FirestoreClient
  };

  global.ANTShared = exported;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
