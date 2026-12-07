/**
 * tests/analysis.test.js — 분석 정확도, 개인정보 감지, 동의 기반 전송 차단 검증
 * 실행: node tests/analysis.test.js
 * 외부 패키지 없이 Node.js 내장 assert와 shared.js만 사용하며 운영 Firebase에는 접근하지 않습니다.
 */
'use strict';

const assert = require('assert');
const S = require('../shared.js');

const baseActors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);

function analyzeSentence(text) {
  return S.suggestCodesForSentence({ id: 'sent-1', text }, baseActors, S.DEFAULT_DICTIONARY);
}

const results = [];

async function runCase(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err && err.message ? err.message : String(err) });
    console.error(`FAIL: ${name}\n  -> ${err && err.message ? err.message : err}`);
  }
}

(async function main() {
  // 1. 시간표를 조정해 주셔서 큰 도움이 되었습니다. -> 시간표·수업시수, "가로막는다"가 아님
  await runCase('1. 긍정 서술어가 있는 시간표 문장은 가로막는다로 분류하지 않음', () => {
    const codes = analyzeSentence('시간표를 조정해 주셔서 큰 도움이 되었습니다.');
    const target = codes.find((c) => c.actorId === 'TimetableHours');
    assert.ok(target, 'TimetableHours(시간표·수업시수)가 제안되어야 합니다.');
    assert.notStrictEqual(target.direction, '가로막는다', `방향이 가로막는다로 분류되었습니다: ${target.direction}`);
    assert.strictEqual(target.direction, '돕는다');
  });

  // 2. 예산 지원을 넉넉히 받았습니다. -> 예산 관련 요소가 "가로막는다"가 아님
  await runCase('2. 예산 지원 긍정 문장은 가로막는다로 분류하지 않음', () => {
    const codes = analyzeSentence('예산 지원을 넉넉히 받았습니다.');
    const target = codes.find((c) => c.actorId === 'SchoolOperationCommittee');
    assert.ok(target, '예산 관련 요소(SchoolOperationCommittee)가 제안되어야 합니다.');
    assert.notStrictEqual(target.direction, '가로막는다', `방향이 가로막는다로 분류되었습니다: ${target.direction}`);
    assert.strictEqual(target.direction, '돕는다');
  });

  // 3. 협의할 시간을 내기가 어려웠어요. -> 시간표·수업시수, "가로막는다"
  await runCase('3. 일상 표현("시간을 내기" + 어렵다) -> 시간표·수업시수 가로막는다', () => {
    const codes = analyzeSentence('협의할 시간을 내기가 어려웠어요.');
    const target = codes.find((c) => c.actorId === 'TimetableHours');
    assert.ok(target, 'TimetableHours(시간표·수업시수)가 제안되어야 합니다.');
    assert.strictEqual(target.direction, '가로막는다', `기대: 가로막는다, 실제: ${target.direction}`);
  });

  // 4. 협의할 시간이 부족했어요. -> 시간표·수업시수, "가로막는다"
  await runCase('4. 일상 표현("협의할 시간" + 부족) -> 시간표·수업시수 가로막는다', () => {
    const codes = analyzeSentence('협의할 시간이 부족했어요.');
    const target = codes.find((c) => c.actorId === 'TimetableHours');
    assert.ok(target, 'TimetableHours(시간표·수업시수)가 제안되어야 합니다.');
    assert.strictEqual(target.direction, '가로막는다', `기대: 가로막는다, 실제: ${target.direction}`);
  });

  // 5. 국어 선생님과 수업했어요. -> 교과교사
  await runCase('5. 과목 + 선생님 표현("국어 선생님") -> 교과교사 인식', () => {
    const codes = analyzeSentence('국어 선생님과 수업했어요.');
    const target = codes.find((c) => c.actorId === 'SubjectTeacher');
    assert.ok(target, 'SubjectTeacher(교과교사)가 제안되어야 합니다.');
  });

  // 6. 학생들이 전혀 관심이 없었어요. -> 학생, "돕는다"가 아님
  await runCase('6. 부정 서술어("전혀 관심이 없었어요") -> 학생이 돕는다로 분류되지 않음', () => {
    const codes = analyzeSentence('학생들이 전혀 관심이 없었어요.');
    const target = codes.find((c) => c.actorId === 'Student');
    assert.ok(target, 'Student(학생)가 제안되어야 합니다.');
    assert.notStrictEqual(target.direction, '돕는다', `방향이 돕는다로 분류되었습니다: ${target.direction}`);
  });

  // 7. 교장선생님이 적극 지원해 주셨어요. -> 개인정보 경고 없음
  await runCase('7. 직책 표현("교장선생님")은 개인정보 이름 오탐 없음', () => {
    const pii = S.detectPiiCandidates('교장선생님이 적극 지원해 주셨어요.');
    assert.strictEqual(pii.length, 0, `오탐 발생: ${JSON.stringify(pii)}`);
  });

  // 8. 올해 수업을 시작했고 좋았어요. -> 개인정보 경고 없음
  await runCase('8. 동사 어미("시작했고")는 학교명 오탐 없음', () => {
    const pii = S.detectPiiCandidates('올해 수업을 시작했고 좋았어요.');
    assert.strictEqual(pii.length, 0, `오탐 발생: ${JSON.stringify(pii)}`);
  });

  // 9. 김민수 선생님과 했어요. -> 사람 이름 경고 있음
  await runCase('9. 실제 실명("김민수 선생님")은 사람 이름 경고 발생', () => {
    const pii = S.detectPiiCandidates('김민수 선생님과 했어요.');
    const nameHit = pii.find((item) => item.type === 'name' && item.value.includes('김민수'));
    assert.ok(nameHit, `이름 경고가 탐지되어야 합니다. 실제: ${JSON.stringify(pii)}`);
  });

  // 10. 동의 해제 상태에서 분석 실행 -> Firestore 호출 0회 (가짜 fetch로 검증)
  await runCase('10. 연구 참여 동의 해제 상태에서 분석 및 전송 시도 시 Firestore 호출 0회', async () => {
    let fetchCallCount = 0;
    const origFetch = global.fetch;
    global.fetch = async () => {
      fetchCallCount += 1;
      return { ok: true, status: 200, json: async () => ({}) };
    };

    try {
      const transcript = '국어 선생님과 수행평가 수업을 준비했지만 협의할 시간이 부족했어요.';
      const sentences = S.splitSentences(transcript);
      const codes = sentences.flatMap((sObj) =>
        S.suggestCodesForSentence(sObj, baseActors, S.DEFAULT_DICTIONARY)
      );
      assert.ok(codes.length > 0, '미동의 상태에서도 분석 제안은 정상 동작해야 합니다.');

      const res = await S.FirestoreClient.createSubmission({
        sessionKey: 'test-no-consent',
        consentResearch: false,
        transcript
      });
      assert.strictEqual(res.ok, false);
      assert.strictEqual(res.noConsent, true);
      assert.strictEqual(fetchCallCount, 0, `미동의 상태에서 fetch가 ${fetchCallCount}회 호출되었습니다.`);
    } finally {
      global.fetch = origFetch;
    }
  });

  // 11. 새 TTL 19개 요소 파싱 (체계별 6, 3, 4, 3, 3) 및 확장 속성 확인
  await runCase('11. 새 TTL이 19개 요소(체계별 6,3,4,3,3)와 keywords/interactsWith/replaces/evidence로 읽힘', () => {
    const actors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
    assert.strictEqual(actors.length, 19, `기대: 19개, 실제: ${actors.length}개`);
    const counts = { Microsystem: 0, Mesosystem: 0, Exosystem: 0, Macrosystem: 0, Chronosystem: 0 };
    actors.forEach((a) => { counts[a.defaultLayer] = (counts[a.defaultLayer] || 0) + 1; });
    assert.strictEqual(counts.Microsystem, 6, `Microsystem 기대 6, 실제 ${counts.Microsystem}`);
    assert.strictEqual(counts.Mesosystem, 3, `Mesosystem 기대 3, 실제 ${counts.Mesosystem}`);
    assert.strictEqual(counts.Exosystem, 4, `Exosystem 기대 4, 실제 ${counts.Exosystem}`);
    assert.strictEqual(counts.Macrosystem, 3, `Macrosystem 기대 3, 실제 ${counts.Macrosystem}`);
    assert.strictEqual(counts.Chronosystem, 3, `Chronosystem 기대 3, 실제 ${counts.Chronosystem}`);

    const nat = actors.find((a) => a.id === 'NationalCurriculum');
    assert.ok(nat && nat.keywords.length > 0, 'keywords 파싱 확인');
    assert.ok(nat.interactsWith.includes('SubjectTeacher'), 'interactsWith 파싱 확인');
    assert.ok(nat.replaces.includes('HighSchoolCreditSystem') && nat.replaces.includes('CurriculumCycle'), 'replaces 파싱 확인');
    assert.ok(nat.evidence.length > 0, 'evidence 파싱 확인');
  });

  // 12. 넓은 표현("시험", "경력", "올해부터", "바뀌")은 항상 판단 보류 + 확인 필요
  await runCase('12. 넓은 표현(시험, 경력, 올해부터, 바뀌)은 판단 보류 및 확인 필요로 분류', () => {
    const samples = [
      ['이번 시험 준비가 큰 도움이 되었습니다.', 'CollegeEntrancePreoccupation'],
      ['경력 덕분에 수업에 큰 도움이 되었습니다.', 'CareerLifeCycle'],
      ['올해부터 협력이 큰 도움이 되었습니다.', 'CareerLifeCycle'],
      ['담당자가 바뀌어서 큰 도움이 되었습니다.', 'PersonnelTransfer']
    ];
    samples.forEach(([text, expectedActor]) => {
      const codes = analyzeSentence(text);
      const hit = codes.find((c) => c.actorId === expectedActor);
      assert.ok(hit, `"${text}"에서 ${expectedActor}가 탐지되어야 합니다.`);
      assert.strictEqual(hit.direction, '판단 보류', `"${text}" 방향 기대: 판단 보류, 실제: ${hit.direction}`);
      assert.strictEqual(hit.needsReview, true, `"${text}" needsReview는 true여야 합니다.`);
    });
  });

  // 13. 예전 ID(:replaces) 및 예전 기본 체계 호환 (저장값 유지, 연구자 지정 체계 유지)
  await runCase('13. 예전 ID(:replaces) 해석 및 예전 기본 체계→새 기본 체계(지정값 유지)', () => {
    const actors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
    const pairs = [
      ['StudentRecord', 'PerformanceAssessment'],
      ['GradeLevelCouncil', 'PLC'],
      ['LibraryOperationCommittee', 'SchoolOperationCommittee'],
      ['EmploymentType', 'LibrarianStaffingPolicy'],
      ['StudentHome', 'PublicLibrary'],
      ['HighSchoolCreditSystem', 'NationalCurriculum'],
      ['CurriculumCycle', 'NationalCurriculum'],
      ['GenerativeAI', 'DigitalTransformation'],
      ['KnowledgeInformationSociety', 'DigitalTransformation']
    ];
    pairs.forEach(([oldId, newId]) => {
      assert.strictEqual(S.resolveActorId(oldId, actors), newId, `${oldId} -> ${newId}`);
    });
    // 예전 기본값(Principal: Exosystem) -> 새 기본값(Microsystem)
    assert.strictEqual(S.resolveDisplaySystemLayer('Principal', 'Exosystem', actors), 'Microsystem');
    // 예전 기본값(StudentHome: Mesosystem) -> PublicLibrary 새 기본값(Exosystem)
    assert.strictEqual(S.resolveDisplaySystemLayer('StudentHome', 'Mesosystem', actors), 'Exosystem');
    // 연구자가 따로 지정한 값(GenerativeAI: Microsystem; 예전 기본값은 Chronosystem) -> Microsystem 유지
    assert.strictEqual(S.resolveDisplaySystemLayer('GenerativeAI', 'Microsystem', actors), 'Microsystem');
  });

  // 14. 새 지도 집계 규칙(75% 판정, 둘 다 양쪽 카운트, 판단 보류 분리, 공개 참여자 수 집계)
  await runCase('14. 지도 집계 규칙(75% 판정, 둘 다 카운트, 판단 보류 분리, 참여자 수 집계)', () => {
    const actors = S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
    const sampleCodes = [
      { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: 'a', pseudonymId: 'T01' },
      { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: 'b', pseudonymId: 'T02' },
      { actorId: 'SubjectTeacher', direction: '돕는다', systemLayer: 'Microsystem', quote: 'c', pseudonymId: 'T03' },
      { actorId: 'SubjectTeacher', direction: '가로막는다', systemLayer: 'Microsystem', quote: 'd', pseudonymId: 'T04' }, // 3/4 = 75% -> help
      { actorId: 'TimetableHours', direction: '둘 다', systemLayer: 'Mesosystem', quote: 'e', pseudonymId: 'T01' }, // h=1, b=1 -> both
      { actorId: 'Student', direction: '판단 보류', systemLayer: 'Microsystem', quote: 'f', pseudonymId: 'T01' } // holdOnly
    ];
    const aggMentions = S.aggregateEcoMapData({ actors, codes: sampleCodes, countMode: 'mentions' });
    const st = aggMentions.nodes.find((n) => n.id === 'SubjectTeacher');
    const tt = aggMentions.nodes.find((n) => n.id === 'TimetableHours');
    const holdStudent = aggMentions.holdOnlyNodes.find((n) => n.id === 'Student');
    assert.strictEqual(st.kind, 'help', '3/4(75%)는 help여야 합니다.');
    assert.strictEqual(tt.h, 1);
    assert.strictEqual(tt.b, 1);
    assert.strictEqual(tt.kind, 'both');
    assert.ok(holdStudent && !aggMentions.nodes.some((n) => n.id === 'Student'), '판단 보류만 있는 요소는 holdOnlyNodes로 분리');

    // 공개 참여자 모드: 한 사람이 양쪽 언급 시 양쪽에 1명씩 카운트
    const pubCodes = [
      { actorId: 'SchoolLibrary', direction: '돕는다', systemLayer: 'Microsystem', quote: null, pseudonymId: 'T03' },
      { actorId: 'SchoolLibrary', direction: '가로막는다', systemLayer: 'Microsystem', quote: null, pseudonymId: 'T03' }
    ];
    const aggPub = S.aggregateEcoMapData({ actors, codes: pubCodes, countMode: 'participants', onlyPublicQuotes: true });
    const lib = aggPub.nodes.find((n) => n.id === 'SchoolLibrary');
    assert.strictEqual(lib.h, 1);
    assert.strictEqual(lib.b, 1);
    assert.strictEqual(lib.n, 1);
    assert.strictEqual(lib.kind, 'both');
  });

  const failed = results.filter((r) => !r.ok);
  console.log(`\n총 ${results.length}건 중 ${results.length - failed.length}건 통과, ${failed.length}건 실패`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
})();
