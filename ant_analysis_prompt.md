# Anti-Gravity 2.0 Agent Directives: ANT Collaborative Instruction Platform

## 1. Project Overview & Objective
- **Objective**: Build and deploy an interactive web-based Actor-Network Theory (ANT) analysis platform that investigates collaborative instruction between Teacher Librarians (사서교사) and Subject Teachers (교과교사).
- **Core Methodology**: Combines Bronfenbrenner's Ecological Systems Theory (5 layers) with Latour & Callon's Actor-Network Theory (Human/Non-human actants, OPP, Translation stages, Inscription, Black-boxing).
- **Deployment Platform**: GitHub Pages (or GitHub Actions CI/CD).
- **Database / Backend**: Firebase Realtime Database or Firestore for saving, managing, and retrieving qualitative interview records and re-analyzed network snapshots.

---

## 2. Input Data & Ontology Specification
1. Parse the companion ontology file `ant_library_collab.ttl`.
2. Extract all actants, categories, properties, and relation triples:
   - **Actant Types**: `:HumanActor` (circle nodes), `:NonHumanActor` (square/diamond nodes).
   - **System Layers**: Microsystem (미시체계), Mesosystem (중간체계), Exosystem (외체계), Macrosystem (거시체계), Chronosystem (시간체계).
   - **ANT Attributes**:
     - `isObligatoryPassagePoint` (의무통과점 OPP: 사서교사, 학교도서관, 전문적 학습공동체, 국가 교육과정, 디지털 전환).
     - `roleType`: Mediator (매개자 - 행위 변형 촉진), Intermediary (단순 전달자), BlackBox (견고화된 구조/제도).
     - Link types: `interactsWith` (연대/협력 링크), `conflictsWith` (갈등/저항 링크).

---

## 3. Autonomous Decision & Inference Rules (Self-Completion by Anti-Gravity)
Where input details or configurations are omitted, the agent must autonomously apply the following pedagogical and technical rules:
1. **Dynamic Qualitative Text Processing (Interview Parser)**:
   - When a user inputs qualitative interview transcript data (or selects sample interviewees like 사서교사 A, 교과교사 B, 관리자 C), perform keyword/sentiment extraction:
     - *Resistance/Barrier triggers* ("진도 압박", "평가 부담", "수능/입시", "예산 부족", "독립 업무 선호"): autonomously spawn or strengthen a `:conflictsWith` dashed red link between `:CollegeEntrancePreoccupation` and the target teacher node, weakening the collaborative link.
     - *Facilitator triggers* ("에듀테크", "AI 리터러시", "전문적학습공동체", "융합수업", "성취기준 재구성"): autonomously strengthen link thickness with `:PLC`, `:DigitalTransformation`, and `:NationalCurriculum`, elevating the central node's betweenness centrality.
2. **Translation Stage Auto-Mapping**:
   - Map interview findings automatically into Callon's 4 stages of translation:
     1. **Problematization (문제제기)**: Establishing the OPP (e.g., "도서관 없이는 심층 탐구 수업 불가").
     2. **Interessement (관심부여)**: Overcoming competitor lock-in (e.g., 입시 진도 압박 완화 장치 제시).
     3. **Enrolment (등록)**: Formalizing roles in lesson plans and timetable allotments.
     4. **Mobilization (동원)**: Spokespersons advocating school-wide expansion and institutional support.
3. **Graph Layout & Visual Hierarchy**:
   - Use D3.js force simulation with hierarchical gravity by system layers.
   - Micro nodes cluster at the core, meso/exo in the mid-ring, macro/chrono in the outer orbit.
   - Highlight OPP nodes with animated halos or golden badges.

---

## 4. Architecture & Implementation Specification
- **Frontend**: Single-page application (React or Vanilla JS + TailwindCSS + D3.js / Cytoscape.js) requiring zero heavy build pipelines for rapid GitHub Pages deployment.
- **Firebase Integration**:
  - Provide a dedicated UI modal to input Firebase Config (`apiKey`, `projectId`, etc.) stored in `localStorage`.
  - Provide fallback offline LocalStorage mode if Firebase credentials are not yet entered.
  - Collections/Paths:
    - `/interviews`: Store interview transcripts, participant roles, dates, and extracted tags.
    - `/network_snapshots`: Store modified node weights, dynamically generated conflict/enrolment links, and translation metrics.
- **UI Components**:
  1. **Interactive Network Canvas**: Zoomable, draggable D3 graph with filter toggles (System Layer, Actant Type, Link Type).
  2. **Actant Inspector Drawer**: Shows node details, ANT role, related triples, and interview quote evidence.
  3. **Interview Input & 2nd Stage Analysis Suite**: Text area for qualitative transcript entry, automatic entity & conflict extraction, and instant graph mutation preview.
  4. **Translation Matrix & Research Export Tab**: Formatted table view of Translation 4 stages, JSON/CSV export, and publication-ready print style.

---

## 5. Deployment Instructions for GitHub
1. Initialize Git repository:
   ```bash
   git init
   git add .
   git commit -m "feat: deploy ANT school library collaboration analysis platform"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   git push -u origin main
   ```
2. In GitHub Repository Settings -> Pages:
   - Source: Deploy from a branch -> `main` / `root`.
3. Firebase Setup:
   - Enable Firebase Authentication (Anonymous or Email) and Firestore/Realtime Database.
   - Input credentials directly in the web app's Settings panel.
