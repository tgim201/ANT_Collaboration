/**
 * public-fallback.js — 로컬(file://) 열람 및 초기 공개 결과 폴백 데이터
 * 원문은 일절 포함되지 않으며 확정·익명화·동의된 집계 결과만 담겨 있습니다.
 * Firebase(/public_results/latest)에 최신 결과가 올라오면 자동으로 Firebase 데이터가 우선 표시됩니다.
 */
window.ANT_PUBLIC_FALLBACK = {
  schemaVersion: 1,
  generatedAt: '2026-12-07T08:59:53.337Z',
  privacyNote: '이 파일에는 인터뷰 원문 전체가 포함되지 않으며, 확정·익명화·동의가 확인된 집계 및 선별 인용문만 담겨 있습니다.',
  actors: [
    { id: 'TeacherLibrarian', label: '사서교사', actantType: 'HumanActor', defaultLayer: 'Microsystem', description: '생태체계의 기준 인물. 학교도서관 운영과 독서·정보활용·협력수업을 이끄는 주체' },
    { id: 'SubjectTeacher', label: '교과교사', actantType: 'HumanActor', defaultLayer: 'Microsystem', description: '교과 교육과정을 담당하며 사서교사와 협동 수업을 설계·실행하는 교사' },
    { id: 'Student', label: '학생', actantType: 'HumanActor', defaultLayer: 'Microsystem', description: '도서관 협력수업에 참여하며 자료 탐색과 탐구 활동을 수행하는 학습자' },
    { id: 'SchoolLibrary', label: '학교도서관', actantType: 'NonHumanActor', defaultLayer: 'Microsystem', description: '실물 장서, 전자자료, 학습 공간을 제공하는 물리적·정보적 환경' },
    { id: 'PerformanceAssessment', label: '수행평가', actantType: 'NonHumanActor', defaultLayer: 'Microsystem', description: '탐구 과정과 결과물을 평가하는 도구이자 수업 설계와 직결되는 평가 장치' },
    { id: 'PLC', label: '전문적 학습공동체', actantType: 'HumanActor', defaultLayer: 'Mesosystem', description: '사서교사와 교과교사가 동료 연구자로 모여 수업을 공동 연구하는 교내 학습 조직' },
    { id: 'GradeLevelCouncil', label: '학년협의회', actantType: 'HumanActor', defaultLayer: 'Mesosystem', description: '같은 학년 교사들과 사서교사가 학사 일정과 수업 진도를 조율하는 회의체' },
    { id: 'TimetableHours', label: '시간표·수업시수', actantType: 'NonHumanActor', defaultLayer: 'Mesosystem', description: '협력수업 배정, 공동 협의 시간 확보, 시수 인정에 직접 작용하는 시간 구조' },
    { id: 'StudentHome', label: '학생 가정·학부모', actantType: 'HumanActor', defaultLayer: 'Mesosystem', description: '가정 독서 환경, 명예사서 활동, 학부모 인식을 매개로 학교와 연결되는 영역' },
    { id: 'Principal', label: '학교장', actantType: 'HumanActor', defaultLayer: 'Exosystem', description: '교육과정 반영, 시수 인정, 예산 집행을 승인하는 학교 관리자 (맥락에 따라 층위 변경 가능)' },
    { id: 'SchoolOperationCommittee', label: '학교운영위원회', actantType: 'HumanActor', defaultLayer: 'Exosystem', description: '학교 전체 예산 배분과 학사 운영 방침을 심의·의결하는 기구' },
    { id: 'EmploymentType', label: '고용 형태(정규/기간제)', actantType: 'NonHumanActor', defaultLayer: 'Exosystem', description: '정규직·기간제 등 고용 안정성과 업무 권한·지속성에 영향을 주는 조건' },
    { id: 'PublicLibrary', label: '공공도서관', actantType: 'NonHumanActor', defaultLayer: 'Exosystem', description: '상호대차, 단체 대출, 독서 프로그램 등을 연계 지원하는 지역 도서관' },
    { id: 'NationalCurriculum', label: '국가 교육과정', actantType: 'NonHumanActor', defaultLayer: 'Macrosystem', description: '탐구 학습, 융합 수업, 디지털 소양 등을 규정하는 국가 교육 지침' },
    { id: 'HighSchoolCreditSystem', label: '고교학점제', actantType: 'NonHumanActor', defaultLayer: 'Macrosystem', description: '학생 과목 선택과 공강 시간 활용, 탐구 과목 운영을 좌우하는 고교 제도' },
    { id: 'CollegeEntrancePreoccupation', label: '입시 중심 분위기', actantType: 'NonHumanActor', defaultLayer: 'Macrosystem', description: '지필평가 점수와 대입 진학 결과를 최우선시하는 교육 풍토' },
    { id: 'DigitalTransformation', label: '디지털 전환', actantType: 'NonHumanActor', defaultLayer: 'Chronosystem', description: '클라우드, 에듀테크 등 디지털 기반으로 정보·학습 환경이 바뀌는 흐름' },
    { id: 'GenerativeAI', label: '생성형 AI', actantType: 'NonHumanActor', defaultLayer: 'Chronosystem', description: '생성형 인공지능 도구의 확산과 정보 판별·프롬프트 활용 수업 변화' }
  ],
  interviews: [
    {
      pseudonymId: 'T07', schoolLevel: '고등학교', career: '10~20년', employment: '정규 사서교사', region: '중소도시',
      codes: [
        { actorId: 'HighSchoolCreditSystem', direction: '가로막는다', systemLayer: 'Macrosystem', quote: null },
        { actorId: 'TimetableHours', direction: '둘 다', systemLayer: 'Mesosystem', quote: null },
        { actorId: 'CollegeEntrancePreoccupation', direction: '가로막는다', systemLayer: 'Macrosystem', quote: null },
        { actorId: 'PerformanceAssessment', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'Student', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'GenerativeAI', direction: '돕는다', systemLayer: 'Chronosystem', quote: null },
        { actorId: 'Student', direction: '둘 다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'StudentHome', direction: '둘 다', systemLayer: 'Mesosystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '가로막는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'CollegeEntrancePreoccupation', direction: '가로막는다', systemLayer: 'Macrosystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    },
    {
      pseudonymId: 'T06', schoolLevel: '중학교', career: '5~10년', employment: '기간제 사서교사', region: '중소도시',
      codes: [
        { actorId: 'EmploymentType', direction: '가로막는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'PerformanceAssessment', direction: '가로막는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '가로막는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'DigitalTransformation', direction: '돕는다', systemLayer: 'Chronosystem', quote: null },
        { actorId: 'GenerativeAI', direction: '돕는다', systemLayer: 'Microsystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    },
    {
      pseudonymId: 'T05', schoolLevel: '초등학교', career: '5년 미만', employment: '정규 사서교사', region: '중소도시',
      codes: [
        { actorId: 'NationalCurriculum', direction: '돕는다', systemLayer: 'Macrosystem', quote: null },
        { actorId: 'PLC', direction: '돕는다', systemLayer: 'Mesosystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'Principal', direction: '돕는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'GenerativeAI', direction: '돕는다', systemLayer: 'Chronosystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    },
    {
      pseudonymId: 'T04', schoolLevel: '초등학교', career: '5~10년', employment: '정규 사서교사', region: '대도시',
      codes: [
        { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'GradeLevelCouncil', direction: '돕는다', systemLayer: 'Mesosystem', quote: null },
        { actorId: 'TimetableHours', direction: '가로막는다', systemLayer: 'Mesosystem', quote: null },
        { actorId: 'TimetableHours', direction: '가로막는다', systemLayer: 'Mesosystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    },
    {
      pseudonymId: 'T03', schoolLevel: '초등학교', career: '5년 미만', employment: '정규 사서교사', region: '읍·면/농산어촌',
      codes: [
        { actorId: 'SchoolLibrary', direction: '가로막는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '가로막는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'Student', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SchoolOperationCommittee', direction: '가로막는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'SchoolLibrary', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'PublicLibrary', direction: '돕는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'PublicLibrary', direction: '돕는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'Principal', direction: '돕는다', systemLayer: 'Exosystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    },
    {
      pseudonymId: 'T01', schoolLevel: '초등학교', career: '5~10년', employment: '정규 사서교사', region: '대도시',
      codes: [
        { actorId: 'Student', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SchoolLibrary', direction: '돕는다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'Student', direction: '둘 다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SchoolLibrary', direction: '판단 보류', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '둘 다', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '판단 보류', systemLayer: 'Microsystem', quote: null },
        { actorId: 'SchoolOperationCommittee', direction: '돕는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'Principal', direction: '돕는다', systemLayer: 'Exosystem', quote: null },
        { actorId: 'SubjectTeacher', direction: '판단 보류', systemLayer: 'Microsystem', quote: null }
      ],
      actorJudgments: {},
      translation: { problematization: { linkedCount: 0, quotes: [] }, interessement: { linkedCount: 0, quotes: [] }, enrolment: { linkedCount: 0, quotes: [] }, mobilization: { linkedCount: 0, quotes: [] } }
    }
  ]
};
