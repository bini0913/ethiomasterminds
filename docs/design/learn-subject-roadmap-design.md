# Master Minds Learn — Subject Roadmap Design System

**Status:** Approved design; responsive roadmap foundation in implementation (PR #838)  
**Audience:** Grade 9–12 students  
**Product area:** Learn subject home + curriculum roadmap  
**Visual direction:** Duolingo-inspired progression, original Master Minds academic identity

## 1. Product idea

The roadmap should feel like a guided journey through a subject, not a table of contents. A student should understand three things within five seconds:

1. **Where am I?** — current subject, grade, unit, topic, and mastery.
2. **What should I do next?** — one recommended lesson with a single primary action.
3. **Why should I return?** — daily goal, a clear next step, and visible progress. Streaks, XP, gems, and scheduled review appear only after reliable backend data and anti-duplication rules exist.

The experience uses a winding learning road as the visual metaphor, but the road is always backed by real published curriculum, lesson progress, and question attempts. Mastery follows the V5 evidence rules; challenge counts and completion follow the V6 topic-wide question pool. Decorative motion must never imply progress that is not stored.

## 2. Experience architecture

### A. Subject home

The subject home is the entry point after choosing a subject. It contains:

- A compact top bar with back navigation, subject name, and grade/curriculum. Streak, XP, and gems are deferred until reliable backend data and anti-duplication rules exist.
- A horizontal subject switcher: Mathematics, Physics, Chemistry, Biology, plus an overflow control for additional subjects.
- A **Continue learning** card with the recommended next lesson. This is the only dominant primary action on the page.
- A compact daily goal meter: `2 of 3 lessons` or the learner's selected goal.
- A progress summary: unit progress and evidence-based topic mastery. A review queue is deferred until review scheduling exists.
- The roadmap itself, grouped by unit and topic.

### B. Unit chapter

Each unit is a chapter in the road, not a separate page by default. A unit header contains:

- Unit number and curriculum code.
- Unit title and one-line outcome statement.
- Progress bar and completed lesson count.
- Estimated remaining time.
- Optional “View objectives” disclosure.

The unit header creates a visual pause between sections so the page remains scannable even when the curriculum is large.

### C. Topic journey

Each topic is a small route with 3–7 lesson nodes followed by one challenge node. Topic headers show:

- Topic number and title.
- `0/5 lessons`, accuracy, and mastery state.
- A small state badge: New, In progress, Performance review recommended, or Mastered. Do not imply scheduled review.
- A muted description that can be expanded without leaving the page.

### D. Nodes

Nodes are touch targets, not decoration. Every node opens a preview panel before the learner enters a lesson.

| Node | Meaning | Visual treatment | Action |
|---|---|---|---|
| Completed | Lesson finished | Deep teal circle + check | Revisit lesson |
| Current | Best next action | Deep teal filled circle + halo + “Up next” | Continue |
| Available | Unlocked but not recommended | White circle + teal outline | Start learning |
| Locked | Prerequisite not met | Muted circle + lock | Explain prerequisite |
| Review | Low recorded performance (not a scheduled review) | Coral circle + circular arrow | Revisit topic |
| Mastered | Topic evidence threshold met | Sage/gold circle + crown/star | Practice again |
| Challenge | Topic checkpoint | Larger gold circle + sword/crown | Take challenge |

## 3. Desktop composition

Use a centered `max-width: 1180px` workspace with a 12-column layout.

- **Header:** full width, 64–72px tall.
- **Subject switcher:** immediately below header, horizontally scrollable on smaller desktop widths.
- **Continue card:** 8 columns wide; Today panel 4 columns wide.
- **Roadmap:** 8 columns wide; the right rail becomes sticky only above `xl`.
- **Right rail:** Today, a mastery legend, and “Edit subjects” controls. A review queue is deferred until review scheduling exists.
- **Road:** maximum visual width 520px inside the roadmap column, centered. The SVG path scales with the available width while lesson nodes retain touch-friendly dimensions. Keep node spacing between 104–136px; never stretch nodes across the entire viewport.

The roadmap is not a full-width zig-zag list. Its surrounding whitespace and chapter cards create rhythm while keeping the next action visually dominant.

## 4. Mobile composition

Mobile is the primary learning surface, not a compressed desktop view.

- 16px page padding.
- Compact top bar with back navigation and subject context. Streak and XP are deferred until reliable backend data exists.
- Subject switcher is a horizontal scroll strip with a visible active pill.
- Continue card remains above the road and takes no more than 220px height. On phone and tablet layouts, the recommended next lesson is shown before the roadmap; the desktop information rail appears only at the `xl` breakpoint.
- One topic header is visible at a time with a compact progress summary.
- Road width is 100%; node centers travel within a safe 64–88px horizontal band.
- Node preview opens as a bottom sheet or inline card, never as a tooltip that can be clipped.
- Bottom navigation keeps Learn active. The roadmap must leave at least `5.5rem + safe-area-inset-bottom` of bottom padding.
- Avoid nested scroll regions. The page should have one natural vertical scroll.

## 5. Design tokens

These tokens extend the existing upper-tier theme rather than replacing it.

### Brand and semantic colors

| Token | Value | Use |
|---|---|---|
| Paper | `#FAF9F6` | Page background |
| Ink | `#243447` | Primary text |
| Primary 600 | `#176B5B` | Current node, primary actions, path |
| Primary 700 | `#125448` | Hover/pressed primary |
| Sage | `#DDEDE7` | Mastery surfaces |
| Coral | `#D95D39` | Review, attention, corrective feedback |
| Gold | `#D99A24` | Challenges, streak accents, rewards |
| Mist | `#EEF3F0` | Locked and muted surfaces |
| Border | `#D7E1DC` | Card and control borders |
| White | `#FFFFFF` | Elevated cards and node centers |

Text on Primary 600 must remain white. Text on Gold and Sage uses Ink. Coral text should be used only on light Coral surfaces unless it is a large icon or label.

### Typography

- Display and headings: existing `Space Grotesk`.
- Body and UI labels: existing application sans-serif stack.
- H1: 30–36px desktop / 24–28px mobile.
- Unit title: 20–24px.
- Topic title: 17–20px.
- Node metadata: 11–12px, uppercase only for status labels.
- Never communicate state by color alone; pair with icon, label, or shape.

### Shape and elevation

- Page cards: 20px radius.
- Compact controls: 12–14px radius.
- Lesson nodes: circular, 64–72px; challenge nodes 76–84px.
- Primary buttons: 12px radius with a restrained 2–4px depth cue.
- Card shadow: soft, low-opacity, no floating neon/glass effects in the academic tier.

## 6. Road behavior

### Recommended lesson algorithm

The subject home should choose one recommendation in this order:

1. Resume an unfinished lesson.
2. If a future review scheduler is implemented, review a topic that is actually due; until then, do not invent due dates.
3. Start the first unlocked lesson in the current topic.
4. Start the first lesson in the next unlocked topic.
5. If everything is complete, offer the lowest-mastery review or topic challenge.

The recommendation must have a plain-language reason such as “Continue where you stopped.” Only show performance-based review reasons when backed by recorded attempts.

### Progress rules

- Lesson completion is separate from mastery.
- A completed lesson does not automatically make its topic mastered.
- Topic challenge completion must be based on attempts across every published lesson in that topic. Topic mastery remains separate and follows the V5 evidence rule (all lessons complete, at least five distinct questions answered, and at least 80% accuracy).
- Locked nodes must explain the prerequisite in the preview panel.
- Review nodes must identify what needs review and provide a direct review action.
- Published lesson version changes must not silently invalidate the student's previous progress; the UI should show the current published version and let backend rules decide equivalence.

### Roadmap interaction

1. Tap/click a node.
2. Open a preview card with title, type, estimated time, question count, and status reason.
3. Show one primary action: Continue, Start learning, Review topic, or Practice again.
4. Keep the preview open until the learner dismisses it or starts the lesson.
5. On completion, return to the same topic position and show the changed, persisted node state.

## 7. Motion and accessibility

- Current node: a slow 2-second halo pulse, never a bouncing page-wide animation.
- Path progress: animate once on first render, 600–800ms.
- Node hover: max 3px lift; node press: max 2px down.
- Completion: a restrained check transition. Any confetti/reward celebration is deferred until completion rewards are backed by persisted, verified behavior.
- `prefers-reduced-motion: reduce` disables halo, path drawing, and decorative transitions.
- All nodes are keyboard reachable with visible focus rings.
- Every node has an accessible name including lesson title and state.
- Preview card uses `role="dialog"` only when it behaves as a dialog; on mobile bottom sheets must trap focus.
- Locked state is explained in text, not only inferred from a lock icon.
- Touch targets are at least 44px.

## 8. Content and empty states

- No published curriculum: explain that reviewed content is being prepared and offer Practice/AI Tutor without pretending the road exists.
- Published unit with no lessons: show a chapter placeholder with “Lessons coming soon.”
- No recorded progress: show the first node as “Start here,” not “0% complete” alone.
- Network failure: retain the last loaded roadmap if available, show a retry banner, and never clear saved progress from the screen.
- Missing lesson metadata: use “Short lesson” and omit unsupported claims.

## 9. Subject theming

The structure stays consistent, while each subject gets a restrained illustration/icon language:

- Mathematics: teal + gold; compass, graph, equation, geometric grid motifs.
- Physics: teal + indigo; orbit, wave, force-vector motifs.
- Chemistry: teal + coral; molecule, flask, reaction motifs.
- Biology: teal + sage; cell, leaf, microscope motifs.

Subject colors are accents inside unit headers and icons only. They must not replace the accessible upper-tier semantic colors or make the page feel like four unrelated products.

## 10. Component inventory

- `LearnSubjectHeader`
- `LearnSubjectSwitcher`
- `LearnContinueCard`
- `LearnDailyGoalMeter`
- `LearnProgressSummary`
- `LearnUnitChapter`
- `LearnTopicHeader`
- `LearnRoadCanvas`
- `LearnRoadNode`
- `LearnNodePreview`
- `LearnReviewQueue` (future, only after a real review scheduler exists)
- `LearnMasteryLegend`
- `LearnCompletionCelebration`

The existing `LearnJourneyRoad` can become the data/orchestration layer, while visual responsibilities move into these smaller components. This reduces conditional markup and makes mobile behavior testable.

## 11. Implementation sequence

### Phase 1 — visual foundation

- Refactor the subject page into header, switcher, continue card, unit chapter, and road components.
- Apply the token system and compact responsive layout.
- Preserve existing Supabase queries, access guards, published snapshots, progress saving, and secure answer RPCs.
- Use existing completion-branch motion/reduced-motion improvements only after reviewing the type changes.

### Phase 2 — roadmap behavior

- Add recommendation selection and explicit node preview states.
- Make topic sections collapse/expand without losing the learner's scroll position.
- Add review reason and challenge status to the roadmap.
- Ensure the first available action is visually and semantically obvious.

### Phase 3 — progression layer (deferred; not part of this roadmap PR)

- Keep the existing adjustable daily goal.
- XP, streaks, gems, completion rewards, review queues, and spaced-review scheduling require separately reviewed backend semantics, idempotent reward handling, and dedicated tests before any UI is shown.
- Add unit completion and topic mastery celebrations only when the corresponding completion/mastery evidence is persisted and verified.

### Phase 4 — verification

- Run foundation, curriculum, content-studio, and student-player contract checks.
- Test desktop and mobile layouts at 320px, 390px, 768px, 1024px, and 1440px.
- Verify keyboard navigation, reduced motion, empty/error states, and lesson resume.
- Perform authenticated student journeys against real published content before calling the roadmap complete.

## 12. Success criteria

A Grade 9–12 student can open Learn, switch subjects, immediately see the recommended next action, understand their position in the curriculum, open any unlocked lesson without dead ends, identify why a lesson is locked or needs review, and return to the same point after completing a lesson. The page feels motivating and game-like, but every visual state remains honest to stored learning evidence. XP, streaks, gems, and scheduled reviews are not part of this implementation.


## 13. Current implementation boundary (PR #827)

This roadmap slice is presentation and navigation only. It must preserve the current V5 mastery evidence threshold and V6 topic-wide Boss Challenge route (`mode=challenge&topicId=...`). It must not create curriculum records, sample lessons, XP rewards, streaks, gems, review schedules, or new backend/database behavior. The student road may show only published lessons and recorded progress. Any future reward or spaced-review system requires a separate design, backend contract, security review, and tests.


## 14. Responsive foundation implementation (PR #838)

- The road canvas now uses the approved 520px maximum visual width instead of the previous 360px cap.
- The SVG path geometry scales to the available container width; node controls keep fixed, accessible touch dimensions, with a larger challenge node.
- Phone and tablet layouts remain single-column. The recommended next lesson appears before the road, avoiding a long-scroll search for the primary action.
- The desktop information rail and sticky behavior begin at the `xl` breakpoint, rather than squeezing the road beside a sidebar at tablet widths.
- A visible road guide explains the meaning of the current, completed, mastered, and locked states.
- This is a presentation-only change. It preserves published-content queries, student progress, mastery thresholds, topic-wide challenge behavior, and all database/security boundaries.
- Visual verification at 320, 390, 768, 1024, 1280, and 1440px remains required before calling the redesign complete.
