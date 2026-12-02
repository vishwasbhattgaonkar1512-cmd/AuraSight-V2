# AuraSight V2

### Privacy-First, Offline-First Healthcare Intelligence Platform

<p align="center">
  <strong>Understand health signals. Protect personal data. Keep intelligence close to the user.</strong>
</p>

<p align="center">
  <em>AuraSight V2 is a research-oriented healthcare intelligence platform exploring on-device analysis, explainable insights, longitudinal tracking and private medical-document understanding.</em>
</p>

---

## Table of Contents

- [Overview](#overview)
- [The Problem](#the-problem)
- [Our Approach](#our-approach)
- [Key Capabilities](#key-capabilities)
- [How the Platform Is Organized](#how-the-platform-is-organized)
- [Technology Stack](#technology-stack)
- [Privacy, Safety and Clinical Boundaries](#privacy-safety-and-clinical-boundaries)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
- [Development Commands](#development-commands)
- [Project Status](#project-status)
- [Team and Contribution Credits](#team-and-contribution-credits)
- [Git Branch and Collaboration Notes](#git-branch-and-collaboration-notes)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Acknowledgements](#acknowledgements)
- [Disclaimer](#disclaimer)

---

## Overview

**AuraSight V2** is an offline-first healthcare intelligence project designed around a simple principle: sensitive health-related information should remain under the user's control wherever possible.

The project brings together experimental screening modules, local machine-learning utilities, medical-document OCR, explainable outputs and longitudinal data structures in one application architecture. Its intended experience is to help users review selected health-related signals and understand changes over time, without presenting an automated result as a medical diagnosis.

AuraSight explores multiple analysis areas:

- Facial movement and symmetry indicators
- Skin-image pattern screening
- Motor activity and tapping patterns
- Speech-related biomarkers
- Cognitive task indicators
- Gait and movement indicators
- Medical document text extraction
- Explainable AI summaries and QR-based health-data portability

> **Project direction:** privacy-first, local processing wherever supported, transparent confidence indicators and human oversight.

## The Problem

Healthcare information is often fragmented across reports, screening tools and disconnected records. Users may find it difficult to understand their information, compare results over time or share a useful summary while maintaining control over sensitive data.

Many AI-powered experiences also depend on cloud services, which can introduce connectivity, privacy and accessibility concerns.

AuraSight explores a different direction: a modular platform that can perform selected analysis tasks locally, preserve structured history on the device and communicate uncertainty instead of overstating a result.

## Our Approach

AuraSight is built around four design principles:

1. **Privacy by design** — prefer local processing and local data storage for supported workflows.
2. **Modular intelligence** — keep screening modules and their analysis engines separated so they can be developed and validated independently.
3. **Explainability and trust** — expose quality, confidence and interpretation information rather than presenting every output as certain.
4. **Longitudinal context** — structure sessions, baselines and results so that changes can be reviewed over time.

## Key Capabilities

The repository contains implementation work and supporting architecture for the following areas. Availability and completeness vary by module; see [Project Status](#project-status).

| Capability | Purpose |
|---|---|
| Face analysis | Extract facial movement and symmetry-related indicators using face-landmark utilities. |
| Skin screening | Run image-based skin-pattern analysis using a local TensorFlow.js model asset. |
| Motor screening | Analyze hand-tapping or motor-task measurements. |
| Speech screening | Extract speech-related measurements for further review. |
| Cognitive screening | Capture task performance indicators such as reaction and response patterns. |
| Gait analysis | Organize gait-related measurements and biomarker processing. |
| Medical report OCR | Extract text from medical documents using a locally configured Tesseract.js worker. |
| Explainable AI | Provide an explanation layer for model and screening outputs. |
| Patient history | Store profiles, sessions, module results, baselines and audit-related records locally. |
| QR health passport | Encode and scan structured health-summary data for portability. |
| Clinical safety layer | Apply quality, trust and interpretation rules to avoid treating weak inputs as reliable results. |

## How the Platform Is Organized

At a high level, the codebase separates the user interface, module workflows, machine-learning utilities and shared platform services.

```text
User Interface
     |
     v
Screening and Document Modules
     |
     v
ML / Biomarker Engines
     |
     v
Quality, Trust and Interpretation Layer
     |
     v
Local Data Repository  <---->  History / Baselines / QR Passport
     |
     v
Results and Explainability
```

### Main architectural areas

- **UI layer (`src/ui/`)** — application screens and reusable interface components.
- **Module layer (`src/modules/`)** — module-specific workflow and processing contracts.
- **ML engines (`src/ml_engines/`)** — face, skin, gait, motor, speech, cognition, OCR and explainability utilities.
- **Core services (`src/core/`)** — baseline, trust, quality, consistency, clinical-firewall, storage and passport-related logic.
- **Local database (`src/db.ts`)** — Dexie database schemas for profiles, sessions, screening results, documents, consent, baselines, audit events and related records.
- **Public model assets (`public/`)** — locally hosted OCR, face-mesh and skin-model resources.

## Technology Stack

The following reflects the **uploaded repository's current package configuration and source assets**.

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Build and development | Vite 8 |
| ML runtime | TensorFlow.js |
| In-browser language model runtime | MLC WebLLM |
| Face landmark assets | MediaPipe Face Mesh assets |
| OCR | Tesseract.js 7, WebAssembly assets |
| Local structured storage | Dexie / IndexedDB |
| QR generation and scanning | `qrcode`, `jsqr` |
| Progressive Web App | `vite-plugin-pwa` |
| Code quality | Oxlint |

**Architecture note:** the project description may refer to a Flutter/mobile direction and technologies such as TensorFlow Lite, Isar or a Qwen 2.5 0.5B INT4 model. Those are not the dependencies declared by the uploaded repository's `package.json`. This README documents the code that is present in the supplied ZIP; update this section if the implementation is migrated or those components are integrated.

## Privacy, Safety and Clinical Boundaries

AuraSight is designed to prioritize local data handling for supported workflows. The repository includes local OCR worker/model assets and a Dexie database schema for health-related records.

The project also contains trust and interpretation concepts such as:

- Input-quality checks and insufficient-data outcomes
- Confidence and trust tiers
- Baseline-aware comparisons
- Clinical interpretation labels
- Consent, audit and history data structures

These mechanisms are software safeguards, not proof of clinical validity. Before real-world use, every screening model and threshold must be independently evaluated with appropriate datasets, clinical expertise, privacy review and regulatory assessment.

**Offline does not automatically mean every feature is fully offline.** Initial model loading, browser capabilities and individual workflows must be tested in a disconnected environment before making a 100% offline claim.

## Repository Structure

```text
AuraSight-V2/
├── public/
│   ├── face_mesh/             # Face Mesh runtime assets
│   └── models/                # OCR and skin model assets
├── src/
│   ├── core/                  # Trust, baseline, storage and safety services
│   ├── data/                  # Supporting data resources
│   ├── ml_engines/            # Biomarker, OCR and XAI utilities
│   ├── modules/               # Feature-specific module logic
│   ├── ui/
│   │   ├── components/        # Reusable UI components
│   │   └── screens/           # Screening, history and results screens
│   ├── db.ts                  # Dexie database schema
│   ├── App.tsx                # React application entry component
│   └── main.tsx               # Application bootstrap
├── package.json
├── vite.config.ts
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (use a current LTS release)
- npm
- Git
- A modern browser with JavaScript and WebAssembly support

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd AuraSight-V2
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal.

### 4. Create a production build

```bash
npm run build
```

### 5. Preview the production build

```bash
npm run preview
```

## Development Commands

| Command | Description |
|---|---|
| `npm run dev` | Starts the Vite development server. |
| `npm run build` | Runs TypeScript project builds and creates the production bundle. |
| `npm run lint` | Runs Oxlint. |
| `npm run preview` | Serves the production build locally for preview. |

## Project Status

AuraSight V2 is an actively developed project. The supplied source archive contains module screens, ML utility files, local model/runtime assets, database schemas and core architecture components. However, the archive also contains unfinished areas and a default Vite starter implementation in `src/App.tsx`.

Some core services are currently marked with `TODO`, and the presence of a screen or engine file does not by itself establish that the complete user workflow is production-ready. The project should therefore be presented as **in development / research prototype**, not as a clinically validated or production-ready medical product.

Before a public release, the team should complete and verify:

- End-to-end navigation and integration of every screening workflow
- Model provenance, licensing, versioning and reproducible loading
- Input validation, quality gates and error handling
- Offline operation after installation and model availability
- Data export, deletion, consent and security review
- Accessibility, browser/device compatibility and performance testing
- Clinical validation and appropriate expert review

## Team and Contribution Credits

AuraSight V2 is a collaborative project. Each team member contributes a different area of ownership to the product, from architecture and integration to AI/ML, user experience, testing and validation.

| Team member | Project responsibility | Contribution credit |
|---|---|---|
| **Vishwas Bhattgaonkar** | Flutter Architect & Integration Lead *(team-designated role)* | Project architecture, integration coordination, cross-module alignment and overall technical direction. Git branch visible in the supplied screenshot: `vishwas-integration`. |
| **Dhiraj Devalkar** | AI/ML Lead | AI/ML direction, model and biomarker work, and analytical pipeline leadership. Git branch visible in the supplied screenshot: `Dheeraj-Devolkar`. |
| **Saurav Jadhav** | UI/UX Lead | User experience planning, interface design direction, visual consistency and usability. |
| **Shreyas Khade** | QA, Research & Validation Lead | Quality assurance planning, research, test design, validation activities and feedback on reliability. |

### Contribution recognition

We recognize both the technical work and the coordination, research, design and validation that help move AuraSight forward. Project responsibilities above are the roles supplied by the team; they are not a claim that every individual file or commit has been independently attributed to a specific person.

If you want to add direct GitHub profile links, replace the names with links once each member confirms their exact GitHub username. Do not guess account handles.

## Git Branch and Collaboration Notes

The supplied GitHub Branches screenshot shows these branch names:

| Branch | What can be confirmed from the screenshot |
|---|---|
| `main` | Repository default branch. |
| `vishwas-integration` | A branch listed under the repository owner's branches. |
| `frontend-ui-ocr-qr-updates` | A branch listed under the repository owner's branches and also shown in the active-branches section. |
| `Dheeraj-Devolkar` | An active branch with recent activity at the time the screenshot was captured. |

Branch names are included as collaboration references only. A branch name or status does not prove the complete scope of a person's contribution. The ZIP archive does not include the repository's full Git commit history, so individual commit counts, pull requests and file-level authorship cannot be verified from the supplied files.

### Suggested collaboration workflow

1. Create a focused branch for each feature or fix.
2. Keep commits small and use clear commit messages.
3. Open a pull request against the agreed integration branch.
4. Request review from the relevant module owner and QA lead.
5. Run the build and lint checks before merging.
6. Merge tested work into `main` only after review and integration checks.

## Roadmap

The following is a suggested development roadmap, not a statement that these items are already complete.

- [ ] Complete the main application shell and connect all feature screens.
- [ ] Finalize face, skin, motor, speech, cognition and gait workflows.
- [ ] Complete quality-gate, evidence and longitudinal comparison services.
- [ ] Integrate and validate the offline assistant/model workflow.
- [ ] Complete medical report extraction and user verification flow.
- [ ] Finish explainability and patient-history experience.
- [ ] Validate QR passport export and scan workflows.
- [ ] Add automated tests and repeatable QA scenarios.
- [ ] Verify offline behavior, privacy controls and data lifecycle.
- [ ] Conduct expert review before any clinical or public deployment.

## Contributing

We welcome thoughtful contributions that improve reliability, privacy, accessibility, explainability and maintainability.

1. Discuss a significant change with the team before implementation.
2. Create a feature or fix branch from the team's agreed base branch.
3. Follow the existing module boundaries and naming conventions.
4. Include tests or reproducible validation steps where practical.
5. Document model sources, licenses and data requirements.
6. Open a pull request with a clear summary, screenshots where relevant and known limitations.

Never commit real patient data, private medical documents, API secrets, credentials or other sensitive information. Use synthetic or appropriately de-identified test data.

## Acknowledgements

Thanks to every team member who contributes engineering, AI/ML research, interface design, testing, validation and project coordination. AuraSight V2 is built through that combined effort.

## Disclaimer

AuraSight V2 is a software development and research project. It is **not a medical device**, does not provide a diagnosis and must not be used as a substitute for a qualified healthcare professional. Screening outputs may be incomplete, inaccurate or affected by input quality and model limitations. Users should consult qualified medical professionals for health concerns.

---

<p align="center">
  <strong>AuraSight V2 — Private by design. Explainable by intent. Built for responsible healthcare intelligence.</strong>
</p>
