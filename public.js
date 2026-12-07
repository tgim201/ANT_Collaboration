/**
 * public.js — 공개 결과 열람 전용 화면(index.html)
 * 오직 public.json만 읽어 표시하며, 브라우저의 비공개 인터뷰 원문(localStorage)에는 접근하지 않음
 */
(function () {
  'use strict';

  const S = window.ANTShared;

  let publicData = null;
  let activePublicTab = 'map';
  let selectedActorId = null;
  let publicMapZoom = null;

  window.addEventListener('DOMContentLoaded', async () => {
    await loadPublicJsonFromServer();
    window.addEventListener('resize', () => {
      if (publicData && activePublicTab === 'map') {
        renderPublicMap();
      }
    });
  });

  async function loadPublicJsonFromServer() {
    const metaBar = document.getElementById('public-meta-bar');
    try {
      const resp = await fetch('public.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      applyPublicData(data);
    } catch (err) {
      if (metaBar) {
        metaBar.textContent = 'public.json을 불러올 수 없습니다. 상단의 [public.json 파일 열기]로 파일을 직접 확인하거나 저장소에 public.json을 올려 주세요.';
      }
      document.getElementById('public-empty-state').classList.remove('hidden');
      document.getElementById('public-content-wrap').classList.add('hidden');
    }
  }

  function handleLocalPublicJsonUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result || ''));
        applyPublicData(parsed);
        S.showToast('public.json 파일을 불러왔습니다.');
      } catch (err) {
        S.showToast('올바른 public.json 형식이 아닙니다.');
      }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
  }

  function applyPublicData(data) {
    publicData = data;
    const metaBar = document.getElementById('public-meta-bar');
    const emptyEl = document.getElementById('public-empty-state');
    const contentEl = document.getElementById('public-content-wrap');

    const interviews = data && Array.isArray(data.interviews) ? data.interviews : [];
    if (interviews.length === 0) {
      if (metaBar) {
        metaBar.textContent = data && data.note ? data.note : '현재 공개된 인터뷰 분석 결과가 없습니다.';
      }
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
      return;
    }

    const genStr = data.generatedAt ? new Date(data.generatedAt).toLocaleString('ko-KR') : '-';
    if (metaBar) {
      metaBar.textContent = `공개 데이터 기준 시각: ${genStr} · 공개 인터뷰 ${interviews.length}건 (원문 전체는 포함되지 않습니다)`;
    }
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
    renderPublicViews();
  }

  function getFilteredPublicInterviews() {
    if (!publicData || !Array.isArray(publicData.interviews)) return [];
    const fSchool = document.getElementById('pub-filter-school')?.value || 'ALL';
    return publicData.interviews.filter((it) => fSchool === 'ALL' || it.schoolLevel === fSchool);
  }

  function getPublicActors() {
    if (publicData && Array.isArray(publicData.actors) && publicData.actors.length > 0) {
      return publicData.actors;
    }
    return S.parseTTLActors(S.DEFAULT_TTL_CONTENT);
  }

  function getActorById(actorId) {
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
    interviews.forEach((it) => {
      (it.codes || []).forEach((c) => {
        allCodes.push({ ...c, pseudonymId: it.pseudonymId, schoolLevel: it.schoolLevel });
      });
    });

    const summaryEl = document.getElementById('pub-filter-summary');
    if (summaryEl) {
      summaryEl.textContent = `표시 중인 공개 인터뷰 ${interviews.length}건 · 승인 코드 ${allCodes.length}건`;
    }

    const kpiRow = document.getElementById('public-kpi-row');
    if (kpiRow) {
      kpiRow.innerHTML = `
        <div class="kpi-box"><div class="kpi-label">공개 인터뷰</div><div class="kpi-value">${interviews.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">승인 코드 합계</div><div class="kpi-value">${allCodes.length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">돕는 관계</div><div class="kpi-value is-help">${allCodes.filter((c) => c.direction === '돕는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">가로막는 관계</div><div class="kpi-value is-hinder">${allCodes.filter((c) => c.direction === '가로막는다').length}건</div></div>
        <div class="kpi-box"><div class="kpi-label">둘 다 (복합)</div><div class="kpi-value" style="color: var(--both-color);">${allCodes.filter((c) => c.direction === '둘 다').length}건</div></div>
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
        if (j.role && !mergedJudgments[aid].role) mergedJudgments[aid].role = j.role;
      });
    });

    const svgEl = document.getElementById('public-network-svg');
    publicMapZoom = S.renderConcentricMapSvg({
      svgElement: svgEl,
      actors: getPublicActors(),
      codes: allCodes,
      actorJudgments: mergedJudgments,
      showAllActors: false,
      selectedActorId,
      onSelectActor: (actorId) => {
        selectedActorId = actorId;
        renderPublicInspector(actorId, allCodes);
        if (window.d3) {
          window.d3.selectAll('#public-network-svg .node-group').classed('selected', (d) => d.id === actorId);
        }
      }
    });

    const firstId = allCodes.length > 0 ? allCodes[0].actorId : null;
    renderPublicInspector(selectedActorId || firstId, allCodes);
  }

  function renderPublicInspector(actorId, allCodes) {
    const panel = document.getElementById('public-map-inspector');
    if (!panel) return;
    if (!actorId) {
      panel.innerHTML = `<h3 class="card-title" style="font-size: 1rem;">행위자 상세</h3><p class="card-desc">지도의 점이나 선을 누르면 집계와 공개 인용문이 표시됩니다.</p>`;
      return;
    }

    const actor = getActorById(actorId);
    const related = (allCodes || []).filter((c) => c.actorId === actorId);
    const helpN = related.filter((c) => c.direction === '돕는다').length;
    const hinderN = related.filter((c) => c.direction === '가로막는다').length;
    const bothN = related.filter((c) => c.direction === '둘 다').length;
    const pubQuotes = related.filter((c) => Boolean(c.quote));

    const quotesHtml =
      pubQuotes.length === 0
        ? `<div class="empty-suggestion">공개 허가된 인용문이 없습니다. (집계 건수만 공개됨)</div>`
        : pubQuotes
            .map(
              (c) => `
            <div class="quote-box ${c.direction === '가로막는다' ? 'is-hinder' : ''}">
              <div class="btn-group" style="margin-bottom: 4px;">
                <strong>${S.escapeHtml(c.pseudonymId)}</strong>
                <span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(c.direction)}</span>
              </div>
              <div>"${S.escapeHtml(c.quote)}"</div>
            </div>
          `
            )
            .join('');

    panel.innerHTML = `
      <h3 class="card-title" style="font-size: 1.05rem;">${S.escapeHtml(actor.label)}</h3>
      <p class="card-desc">${S.escapeHtml(actor.description || '')}</p>
      <div class="subtle-box">
        승인 코드 <strong>${related.length}건</strong> (돕는 ${helpN} · 가로막는 ${hinderN} · 둘 다 ${bothN})
      </div>
      <div class="form-label" style="margin-bottom: 6px;">공개 선별 인용문 (${pubQuotes.length}건)</div>
      <div>${quotesHtml}</div>
    `;
  }

  function renderPublicTranslation() {
    const grid = document.getElementById('public-translation-grid');
    if (!grid) return;
    const interviews = getFilteredPublicInterviews();

    grid.innerHTML = S.TRANSLATION_STAGES.map((st) => {
      let totalLinked = 0;
      const quotes = [];
      interviews.forEach((it) => {
        const t = it.translation && it.translation[st.key];
        if (!t) return;
        totalLinked += t.linkedCount || 0;
        (t.quotes || []).forEach((q) => {
          quotes.push({ pseudonymId: it.pseudonymId, ...q });
        });
      });

      const bodyHtml =
        quotes.length === 0
          ? `<div class="empty-suggestion">${totalLinked > 0 ? `연결된 코드 ${totalLinked}건 (공개 인용문 없음)` : '인터뷰에서 확인되지 않음'}</div>`
          : quotes
              .map((q) => {
                const a = getActorById(q.actorId);
                return `<div class="quote-box"><strong>${S.escapeHtml(q.pseudonymId)} · ${S.escapeHtml(a.label)}</strong><div>"${S.escapeHtml(q.quote)}"</div></div>`;
              })
              .join('');

      return `
        <article class="stage-card">
          <h3 class="stage-title">${S.escapeHtml(st.title)}</h3>
          <p class="stage-sub">${S.escapeHtml(st.desc)}</p>
          <div>${bodyHtml}</div>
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
      wrap.innerHTML = `<div class="empty-suggestion" style="margin: 12px;">비교할 공개 데이터가 없습니다.</div>`;
      return;
    }

    const actors = getPublicActors().filter((a) => activeIds.has(a.id));
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>행위자</th>
            ${interviews
              .map(
                (it) =>
                  `<th>${S.escapeHtml(it.pseudonymId)}<br /><span style="font-weight:400; font-size:0.8rem;">${S.escapeHtml(
                    it.schoolLevel
                  )}</span></th>`
              )
              .join('')}
          </tr>
        </thead>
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
                  const badges = [];
                  if (h) badges.push(`<span class="badge badge-help">돕 ${h}</span>`);
                  if (b) badges.push(`<span class="badge badge-hinder">막 ${b}</span>`);
                  if (both) badges.push(`<span class="badge badge-both">둘 ${both}</span>`);
                  return `<td><button type="button" class="compare-cell-btn" onclick="showPublicCompareDetail('${S.escapeHtml(
                    it.pseudonymId
                  )}', '${S.escapeHtml(a.id)}')">${badges.join(' ') || `${codes.length}건`}</button></td>`;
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
    const a = getActorById(actorId);
    if (!detail || !it) return;

    const codes = (it.codes || []).filter((c) => c.actorId === actorId);
    const pubQuotes = codes.filter((c) => Boolean(c.quote));
    detail.classList.remove('hidden');
    detail.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <strong>${S.escapeHtml(it.pseudonymId)} (${S.escapeHtml(it.schoolLevel)}) — ${S.escapeHtml(a.label)}</strong>
        <button type="button" class="btn btn-sm" onclick="document.getElementById('public-compare-detail').classList.add('hidden')">닫기</button>
      </div>
      ${
        pubQuotes.length === 0
          ? `<div class="empty-suggestion">공개 허가된 인용문이 없습니다. (승인 코드 ${codes.length}건 집계됨)</div>`
          : pubQuotes
              .map(
                (c) =>
                  `<div class="quote-box"><span class="badge ${S.getDirectionBadgeClass(c.direction)}">${S.escapeHtml(
                    c.direction
                  )}</span> "${S.escapeHtml(c.quote)}"</div>`
              )
              .join('')
      }
    `;
  }

  Object.assign(window, {
    handleLocalPublicJsonUpload,
    switchPublicTab,
    renderPublicViews,
    resetPublicMapZoom,
    showPublicCompareDetail,
    __publicApi: {
      applyPublicData,
      getPublicData: () => publicData
    }
  });
})();
