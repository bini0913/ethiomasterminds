# Project architecture
- Keep age-tier mapping in `getUserTier` and expose it through `TierProvider` inside `UserProvider`, deriving from the loaded profile grade; this avoids duplicate user data and lets future screens branch without a second database request.
- Define shared theme roles in `src/index.css` and map them through Tailwind semantic colors; this keeps shared controls consistent in light and dark modes while individual screens are migrated in later phases.
- Keep Learn guidebooks and path interactions in presentation components backed by existing published content and progress operations; this allows interface upgrades without changing curriculum, persistence, or mastery rules.
- Render reading blocks through LessonReadingBlock in both the live student player and the local draft preview; shared presentation prevents author previews drifting from published lessons.
- Keep draft preview interactions local and non-modal on large screens, using constrained device widths; authors can edit without losing state and no practice or publication records are written.
- Keep supplementary exercises in local practice presentation, with pure readiness/evaluation helpers; saved scores, XP and mastery must continue using existing server operations.
- Route contextual Learn assistance into the existing connected Plus tutor with an explicit, unsent draft; this preserves the configured AI service and keeps challenge answers out of assistance.
- Render lesson TeX through safe KaTeX with plain-text fallback; malformed formulas must not break student or author screens.
