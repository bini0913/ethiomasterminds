# Ethiomasterminds

> A unified learning and school operations platform for ambitious students, teachers, families, and education leaders.

[![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Backend-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Ethiomasterminds brings daily learning, assessment, progress tracking, collaboration, competition, and school administration into one connected experience. Students can build momentum through guided learning and practice, while educators and school leaders get the workflows and visibility they need to support better outcomes.

## Contents

- [Why Ethiomasterminds](#why-ethiomasterminds)
- [Product experience](#product-experience)
- [Platform roles](#platform-roles)
- [Technology](#technology)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Available commands](#available-commands)
- [Quality and verification](#quality-and-verification)
- [Data and security principles](#data-and-security-principles)
- [Web, mobile, and desktop](#web-mobile-and-desktop)
- [Deployment](#deployment)
- [Development workflow](#development-workflow)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Why Ethiomasterminds

Most learning products focus on a single moment: a lesson, a quiz, or a dashboard. Ethiomasterminds is designed around the complete learning journey.

- **Learn with purpose:** Move through structured subjects, lessons, reading blocks, exercises, revision, and exam preparation.
- **Practice with feedback:** Use quizzes, flashcards, challenges, daily goals, hints, and progress signals to turn practice into a habit.
- **Stay motivated:** Earn XP, levels, achievements, badges, rewards, and avatar items while building visible momentum.
- **Learn together:** Join study rooms, multiplayer experiences, leaderboards, tournaments, community spaces, and peer conversations.
- **Support every learner:** Grade-aware experiences and tiered navigation make the product more relevant for different stages of a student’s journey.
- **Give schools one operating picture:** Teachers, managers, directors, administrators, and families can work from role-specific portals connected to student activity and school data.

## Product experience

### Student learning

- Guided Learn journeys with subjects, topics, lessons, guidebooks, and lesson previews
- Interactive quizzes, question banks, exam preparation, entrance-paper practice, and revision
- Flashcards, study planning, learning insights, and Learning DNA summaries
- Academic workspaces that adapt to the student’s grade and learning tier
- Daily challenges, recommendations, XP progression, achievements, badges, and rewards
- Avatar creation, customization, inventory, and a student-facing store
- AI learning assistance and study support
- Notifications, announcements, guardian controls, and child-safety flows

### Community and competition

- Multiplayer study rooms and real-time room experiences
- Leaderboards, tournaments, challenges, and competitive learning loops
- Social feeds, community spaces, reactions, direct chat, and study sharing
- Safety controls including blocking, reporting, moderation pathways, and community terms

### Teacher and content workflows

- Teacher dashboards and teaching workspaces
- Assessment, marks, quiz authoring, homework, grading, attendance, and evaluation workflows
- Student support, behavior tracking, communication, and resource management
- Content Studio for curriculum, lesson authoring, reading blocks, and student previews
- Responsive lesson previews for authoring and review across device sizes

### School operations

- School management and student profile workspaces
- Attendance, timetables, parent communications, staff support, and content governance
- Academic oversight, curriculum coverage, teacher performance, interventions, reports, and school rankings
- Division and vice-director coordination, escalation, and student oversight workflows
- Human resources workflows and staff leave management
- Finance oversight, invoices, payments, collections, receivables, and operational reporting
- Administrative command center, business intelligence, platform health, and incident workflows

## Platform roles

Ethiomasterminds uses role-aware experiences so each person sees the workflows relevant to their responsibilities.

| Role | Primary focus |
| --- | --- |
| Student | Learn, practise, revise, compete, collaborate, and track progress |
| Parent or guardian | Support learning, manage approvals, and stay informed |
| Teacher | Teach, assess, communicate, support students, and manage classroom work |
| School manager | Coordinate school operations, attendance, timetables, communication, and support |
| Academic director | Monitor curriculum, teaching quality, readiness, interventions, and outcomes |
| Vice director | Coordinate operational reviews, escalations, and student oversight |
| HR director | Manage staff workflows, completion, support, and leave operations |
| Administrator | Govern the platform, monitor health, manage schools, and review business intelligence |

## Technology

- **Frontend:** React, TypeScript, React Router, Vite
- **Design system:** Tailwind CSS, Radix UI primitives, shared semantic theme tokens, Lucide icons
- **Data and authentication:** Supabase Auth, Postgres, Row Level Security, database functions, and Edge Functions
- **Client data and forms:** TanStack Query, React Hook Form, Zod
- **Charts and motion:** Recharts and Framer Motion
- **Realtime and communications:** Supabase realtime capabilities, LiveKit client, push notifications, and Firebase Cloud Messaging integration
- **Mobile:** Capacitor Android
- **Desktop:** Electron packaging for Windows and other supported Electron targets
- **Verification:** TypeScript, ESLint, Playwright, focused contract checks, Supabase migrations, and pgTAP database tests

## Repository structure

```text
.
├── src/                    # React application, routes, components, contexts, hooks, and libraries
│   ├── components/         # Shared UI plus student, school, learning, social, and admin surfaces
│   ├── context/            # Application state and domain providers
│   ├── integrations/       # Supabase and external service clients
│   ├── lib/                # Domain utilities and API helpers
│   └── pages/              # Route-level screens
├── public/                 # Static assets, manifest, service worker, and public metadata
├── supabase/               # Migrations, functions, database tests, and backend configuration
├── tests/                  # End-to-end and application-level tests
├── scripts/                # Contract checks and workflow verification scripts
├── docs/                   # Product audits, runbooks, architecture notes, and operational guides
├── android/                # Capacitor Android project
├── electron/               # Desktop entry point and packaging support
└── .github/workflows/      # CI, schema checks, reliability checks, and deployment workflows
```

## Getting started

### Prerequisites

- Node.js 24.x
- npm 10 or newer
- A Supabase project for application data and authentication
- Firebase web messaging configuration if browser push notifications are enabled

### Install and run locally

```bash
git clone https://github.com/bini0913/ethiomasterminds.git
cd ethiomasterminds

npm install
cp .env.example .env.local
# Fill in the values in .env.local

npm run dev
```

The Vite development server will print the local URL in the terminal. To preview a production build locally:

```bash
npm run build
npm run preview
```

## Environment configuration

Copy `.env.example` to `.env.local` and provide the values for your environment.

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_PROJECT_ID` | Supabase project identifier |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser-safe Supabase publishable or anonymous key |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_FIREBASE_API_KEY` | Firebase web app configuration |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase authentication domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project identifier |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Cloud Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_FIREBASE_VAPID_KEY` | Browser push notification public key |

Only public browser configuration belongs in `VITE_*` variables. Never commit service-account JSON, database passwords, private signing keys, or other server-side secrets.

## Available commands

### Core development

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build |
| `npm run build:dev` | Create a development-mode build |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check application and Node configuration |
| `npm run lint` | Run ESLint across the project |
| `npm run check:routes` | Validate application route contracts |

### Feature verification

The repository includes focused checks for the Learn experience, student player, Content Studio, school manager workflows, teacher workflows, director workspaces, HR workflows, and administrative workflows. Run an individual check with the matching npm script, for example:

```bash
npm run check:learn-curriculum
npm run check:learn-content-studio
npm run check:learn-student-player
npm run check:school-manager
npm run check:school-teacher-part1
npm run check:academic-director-part1
npm run check:hr-director-final-completion
```

To see every available script:

```bash
npm run
```

## Quality and verification

Ethiomasterminds treats product workflows and data boundaries as first-class engineering concerns. Before opening a pull request, run the checks relevant to your change:

```bash
npm run typecheck
npm run lint
npm run build
```

For changes involving Supabase migrations, Edge Functions, notifications, school portals, or signed-in workflows, also run the corresponding local checks documented in `docs/` and the GitHub Actions workflows. Database changes should be tested from a clean migration history and reviewed for authorization, tenant boundaries, and backward compatibility.

## Data and security principles

- Enforce authorization in the database and backend layer; client-side route guards are not a security boundary.
- Keep school, staff, guardian, and student data scoped to the authenticated user and their permitted organization.
- Use publishable browser keys only in frontend configuration.
- Keep private keys, service credentials, database passwords, and signing material outside the repository.
- Treat account deletion, guardian consent, child safety, moderation, and notification delivery as audited workflows.
- Do not edit historical database migrations after they have been applied; add a new migration instead.
- Preserve existing contracts when improving presentation or responsive behavior.

Operational guidance and detailed runbooks are available in [`docs/`](./docs/), including notification operations, child-safety moderation, Supabase deployment, Android signing, and account deletion.

## Web, mobile, and desktop

The core application is a responsive web experience. The same product is also prepared for platform-specific packaging:

- **Web:** Vite production build, deployable to a static hosting provider or the repository’s configured web deployment target.
- **Android:** Capacitor project under [`android/`](./android/), with setup and signing guidance in [`docs/android-release-signing.md`](./docs/android-release-signing.md).
- **Desktop:** Electron entry point under [`electron/`]. See [`BUILD_EXE.md`](./BUILD_EXE.md) for Windows packaging instructions.

## Deployment

Application deployment and backend deployment are intentionally separated:

1. Build and deploy the frontend using the hosting environment configured for the project.
2. Apply reviewed Supabase migrations through the Supabase deployment workflow.
3. Deploy changed Supabase Edge Functions through the corresponding workflow.
4. Configure production environment variables and notification credentials in the deployment system, never in source control.
5. Validate authentication, role boundaries, critical student flows, notifications, and database health after release.

The repository contains GitHub Actions for signed-in portal reliability, database schema checks, notification checks, and Supabase deployment. Review the workflow files in [`.github/workflows/`](./.github/workflows/) before changing release behavior.

## Development workflow

1. Create a focused branch from `main`.
2. Read the relevant architecture notes in [`AGENTS.md`](./AGENTS.md) and the matching documentation in [`docs/`](./docs/).
3. Make the smallest coherent change that preserves existing data and authorization contracts.
4. Run type checks, lint, build, and feature-specific verification.
5. Test responsive behavior and role boundaries for affected screens.
6. Open a pull request with a clear summary, screenshots or recordings for UI changes, and the verification commands you ran.

## Roadmap

Current product direction includes:

- Continuing the Learn journey, topic navigation, lesson previews, guidebooks, and action flows across devices
- Refining the Content Studio authoring experience and live phone, tablet, and desktop previews
- Expanding the Grades 9–12 workspace with a cohesive responsive shell and deeper academic workflows
- Continuing to strengthen school leadership, learning analytics, and operational reporting

The working roadmap is maintained in [`roadmap.md`](./roadmap.md). Larger audits and design decisions are documented in [`docs/`](./docs/).

## Contributing

Contributions should improve learning outcomes, operational clarity, accessibility, reliability, or maintainability without weakening privacy and authorization guarantees.

When submitting a change:

- Explain the user or operational problem it solves.
- Keep UI changes consistent with the shared semantic design system.
- Include tests or contract checks for behavior that could regress.
- Avoid introducing secrets or environment-specific values.
- Document migration, deployment, moderation, or support implications when relevant.

## Project status

Ethiomasterminds is under active development. Some workflows are production-oriented while others are still being refined through the roadmap and verification suites. Treat the repository’s checks, documentation, and current implementation as the source of truth for the behavior available in a given release.

## License

No license file is currently included in this repository. Until a license is added, all rights are reserved by the project owner.
