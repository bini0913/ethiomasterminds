# Practice redesign audit

Reference inspected: https://copy-twine-55742428.figma.site/quiz

## Reference direction

The supplied Figma reference presents Practice as a focused “quick win” surface rather than a dense quiz catalog. The page uses a short eyebrow (`QUICK PRACTICE`), a direct headline (`Ready for a quick win?`), one supporting sentence, and a single recommendation card under `RECOMMENDED FOR YOU`. The recommendation foregrounds a lesson-linked quiz title, subject context, compact duration/question/XP metadata, and one primary `Start quiz` action. The page then repeats a small `QUICK PRACTICE` prompt for building a custom session. The visual language is quiet, editorial, and spacious, with teal primary actions and warm light surfaces consistent with the upper-tier portal.

## Current implementation findings

- `src/pages/Quiz.tsx` already preserves the important quiz behavior: approved question loading, grade/subject/topic/type filters, adaptive difficulty, anti-repeat tracking, secure source quiz IDs, completion persistence, and route-query deep links.
- The current menu is catalog-first and visually dense. It exposes generated practice sets, a large browse/random tab surface, legacy gradient/glow treatments, and a redundant footer.
- `src/pages/QuizFilter.tsx` is a functional but generic form. It does not share the reference hierarchy and has weak mobile grouping and feedback around selected filters.
- `src/components/quiz/QuizView.tsx` owns the secure answer submission and reward lifecycle. It should remain behaviorally intact while receiving a calmer progress header, stronger question framing, and a clearer result state.
- The existing upper-tier shell already supplies the desktop rail, top bar, mobile dock, warm background, teal primary, coral accent, Space Grotesk headings, and DM Sans body text. Practice should consume that shell rather than introduce another navigation system.

## Redesign contract

Keep all database queries, secure submission RPCs, answer/reward behavior, route guards, and existing `/quiz` and `/quiz/filter` URLs. Redesign the setup/menu surfaces into a recommendation-led Practice Studio with compact stats, subject shortcuts, an accessible custom-session panel, truthful loading/error/empty states, and responsive layouts that work above the mobile dock safe area.
