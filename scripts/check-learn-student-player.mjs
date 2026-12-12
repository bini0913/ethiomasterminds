import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../src/App.tsx");
const routeManifest = read("../public/manus-routes.json");
const player = read("../src/pages/LearnLessonPage.tsx");
const road = read("../src/components/learn/LearnJourneyRoad.tsx");
const studio = read("../src/pages/LearnContentStudioPage.tsx");
const migration = read("../supabase/migrations/20261130140000_learn_student_player_v4.sql");
const masteryMigration = read("../supabase/migrations/20261201123000_learn_mastery_progression_v5.sql");
const progressionMigration = read("../supabase/migrations/20261202100000_learn_lesson_progression_integrity.sql");
const challengeGateMigration = read("../supabase/migrations/20261202120000_learn_topic_challenge_prerequisite.sql");
const bossChallengeMigration = read("../supabase/migrations/20261202130000_learn_boss_challenge_attempt_context.sql");
const sequentialAccessMigration = read("../supabase/migrations/20261211211000_learn_enforce_sequential_lesson_access.sql");
const parentScopeMigration = read("../supabase/migrations/20261202230000_learn_content_parent_integrity.sql");
const reviewCycleMigration = read("../supabase/migrations/20261202231000_learn_content_review_revision_cycle.sql");
const today = read("../src/components/learn/LearnTodayPanel.tsx");
const styles = read("../src/index.css");
const contract = read("../docs/learn-lesson-content-contract-v2.md");
assert.ok(app.includes('path="/learn/lesson/:lessonId"'), "Lesson player route must be registered");
assert.ok(routeManifest.includes('"/learn/lesson/:lessonId"'), "Lesson player route must be in the route manifest");
assert.ok(player.includes('from("learn_published_lessons")'), "Student player must read published lesson snapshots");
assert.ok(player.includes('learn_save_lesson_progress'), "Lesson progress must be saved through the database RPC");
assert.ok(player.includes('learn_submit_lesson_answer') && player.includes('learn_submit_topic_challenge_answer'), "Lesson and Boss Challenge answers must use their separate database RPCs");
assert.ok(player.includes('block.type==="question"'), "Challenge mode must focus on question blocks");
assert.ok(player.includes('eq("topic_id",challengeTopicId)') && player.includes("questionPool"), "Boss Challenge must assemble questions from every published lesson in the selected topic");
assert.ok(/p_lesson_id:\s*question\.lessonId/.test(player) && /p_block_index:\s*question\.index/.test(player), "Topic challenge answers must be checked against their original published lesson and block");
assert.ok(road.includes('from("learn_published_lessons")'), "Road must only show published lessons");
assert.ok(road.includes('learn_student_lesson_progress') && road.includes('learn_student_lesson_attempts'), "Road must recalculate completion from current lesson versions and question attempts");
assert.ok(road.includes('mode=challenge'), "Road must provide a separate question point");
assert.ok(road.includes("challengeQuestionCount") && road.includes("topicId=${node.topic.id}") && road.includes("questions across this topic"), "Boss Challenge must advertise and open the full topic question pool");
assert.ok(road.includes('attempt_context') && road.includes('row.attempt_context === "challenge"') && road.includes("challengeAnsweredCount >= questionKeys.length"), "Boss Challenge completion must count only distinct attempts made in challenge mode, not ordinary lesson practice");
assert.ok(studio.includes('schemaVersion: 2, format: "blocks", blocks:'), "Content Studio must author structured blocks");
assert.ok(migration.includes("ENABLE ROW LEVEL SECURITY"), "Student progress and attempts must use RLS");
assert.ok(migration.includes("block - ARRAY['answerKey','explanation','correctOption']"), "Published lessons must not expose answer keys or explanations");
assert.ok(migration.includes("learn_submit_lesson_answer"), "Answer validation must happen in a database function");
assert.ok(migration.includes("REVOKE ALL ON FUNCTION public.learn_submit_lesson_answer"), "Answer validation RPC must be restricted");
assert.ok(migration.includes("learn_student_lesson_progress"), "Lesson progress persistence must be present");
assert.ok(migration.includes("learn_student_topic_progress"), "Topic completion persistence must be present");
assert.ok(migration.includes("learn_assert_student_lesson_access"), "Database RPCs must enforce the student grade and curriculum, not rely on client-side route checks");
assert.ok(migration.includes("JOIN public.academic_profiles academic ON academic.user_id=auth.uid()"), "Published lesson reads must be scoped to the signed-in student curriculum");
assert.ok(contract.includes('"schemaVersion": 2'), "Structured lesson contract must be documented");
assert.ok((road.includes("roadPath(section.nodes.length)") || road.includes("roadPath(nodes.length)")) && road.includes("motion.path"), "Learning road must render a connected animated SVG track");
assert.ok(road.includes(': !assigned ? "active" : "locked"'), "Future lessons must remain locked until earlier lessons are completed");
assert.ok(player.includes('rpc("learn_assert_student_lesson_access"') && sequentialAccessMigration.includes("v_prior_incomplete > 0"), "The student player and server must enforce sequential lesson access");
assert.ok(sequentialAccessMigration.includes("prior_topic.sequence_number < v_topic_sequence") && sequentialAccessMigration.includes("prior_lesson.sequence_number < v_lesson_sequence"), "Sequential access must follow topic and lesson order across a unit");
assert.ok(sequentialAccessMigration.includes("progress.lesson_version = prior_lesson.version") && sequentialAccessMigration.includes("progress.completed"), "Only completion of the current published version unlocks the next lesson");
assert.ok(sequentialAccessMigration.includes("SECURITY INVOKER"), "The student access gate must not introduce another exposed SECURITY DEFINER function");
assert.ok(road.includes("openTopic === section.topic.id") && road.includes("aria-expanded={expanded}"), "Topics must be collapsible and expose their expanded state accessibly");
assert.ok(road.includes("w-[min(17rem,calc(100vw-5rem))]") && road.includes("role=\"group\""), "Node previews must remain viewport-safe and use non-modal semantics");
assert.ok(road.includes("answeredCount >= REVIEW_EVIDENCE_MIN_QUESTIONS") && road.includes("const REVIEW_EVIDENCE_MIN_QUESTIONS = 5") && road.includes("const REVIEW_ACCURACY_THRESHOLD = 0.8") && road.includes("accuracy < REVIEW_ACCURACY_THRESHOLD") && road.includes("persistedTopicProgress.get(topic.id)?.challenge_completed"), "Road review recommendations must use the five-question, below-80% evidence threshold while mastery comes from persisted challenge completion");
assert.ok(road.includes("const ROAD_WIDTH = 520") && road.includes("const ROAD_SWING = 126"), "Road geometry must use the wider responsive design canvas");
assert.ok(road.includes("max-w-[520px]") && !road.includes("max-w-[360px]"), "Road must scale up to the agreed 520px visual width");
assert.ok(road.includes("xl:grid-cols-[minmax(0,1fr)_280px]") && road.includes("xl:sticky xl:top-28"), "The roadmap information rail must move to the desktop layout only");
assert.ok(road.includes('aria-label="Recommended next lesson"') && road.includes("xl:hidden"), "The recommended next lesson must appear before the road on phone and tablet layouts");
assert.ok(road.includes("Road guide") && road.includes("Evidence threshold reached"), "The roadmap must explain its visual progress states in text");
assert.ok(road.includes("node.lesson.title}</span>") && road.includes("line-clamp-2") && road.includes("title={node.kind === \"challenge\" ? \"Topic challenge\" : node.lesson.title}"), "Roadmap node labels must show the real published lesson title and remain readable when long");

assert.ok(masteryMigration.includes("v_attempted >= 5") && masteryMigration.includes("v_right::numeric / NULLIF(v_attempted, 0) >= 0.8"), "Server mastery must use the same five-distinct-question and 80% evidence threshold as the road");
assert.ok(masteryMigration.includes("v_done = v_total") && masteryMigration.includes("v_lessons_done"), "Server mastery must require all current published lessons to be completed");
assert.ok(masteryMigration.includes("bool_or(a.is_correct)") && masteryMigration.includes("GROUP BY a.lesson_id, a.lesson_version, a.block_index"), "Mastery evidence must count distinct questions and retain best-ever correctness per question");
assert.ok(masteryMigration.includes("learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed"), "Once earned, topic mastery must not be erased by later retries");
assert.ok(today.includes("MAX_DAILY_LESSON_GOAL = 10") && today.includes("localStorage"), "Daily learning goal must be adjustable and persisted on the device");
assert.ok(player.includes("useReducedMotion") && player.includes("Lesson complete!") && player.includes("Completing a lesson is not the same as mastering the topic"), "Lesson transitions must respect reduced motion and clearly distinguish lesson completion from topic mastery");
assert.ok(styles.includes(".learn-node-active") && styles.includes("@media (prefers-reduced-motion: reduce)"), "Learn motion styles must include an accessible reduced-motion fallback");
console.log("Learn student player checks passed.");

const learnHome = read("../src/pages/LearnPage.tsx");
assert.ok(learnHome.includes('aria-label="Learn subjects"'), "Learn home must provide the subject switcher");

assert.ok(road.includes("setLoadError(true)") && road.includes("Try again"), "Roadmap query failures must show a retry state without changing saved progress");

assert.ok(styles.includes("contain: layout;") && !styles.includes("contain: layout paint"), "Road previews must not be clipped by paint containment");

const subjectLanding = read("../src/components/learn/LearnSubjectLanding.tsx");
assert.ok(learnHome.includes("LearnSubjectLanding"), "Subject pages must use the redesigned learning landing");
assert.ok(subjectLanding.includes("Awaiting approved content") && subjectLanding.includes("There are no published units"), "Empty curriculum must clearly explain the real no-content state");
assert.ok(subjectLanding.includes("has not been published yet") && subjectLanding.includes("course is not published yet"), "Empty state must not imply curriculum authoring or review is already underway");
assert.ok(!subjectLanding.includes("We are preparing") && !subjectLanding.includes("Being reviewed") && !subjectLanding.includes("course is being prepared"), "Empty state must use accurate unpublished-content wording");
assert.ok(subjectLanding.includes("Verified curriculum") && subjectLanding.includes("Reviewed lessons") && subjectLanding.includes("Topic challenges"), "Empty state must preview real learning stages without inventing lessons");
assert.ok(subjectLanding.includes("practiceRows.map") && subjectLanding.includes("Previous practice"), "Existing practice history must remain accessible in a secondary section");
assert.ok(subjectLanding.includes("onOpenUnit(unit.id)") && subjectLanding.includes("units.map"), "Published units must remain selectable when they exist");
assert.ok(subjectLanding.includes("Nothing is counted as completed"), "Empty state must not imply fake completion or mastery");

assert.ok(progressionMigration.includes("FOR UPDATE"), "Lesson progression must lock the student's progress row during validation");
assert.ok(progressionMigration.includes("p_current_block > v_saved_block + 1"), "Server must reject skipped lesson blocks");
assert.ok(progressionMigration.includes("p_current_block <> 0 OR COALESCE(p_completed, false)"), "A new lesson must start at block zero and cannot be completed in its first write");
assert.ok(progressionMigration.includes("v_saved_block < v_block_count - 2"), "Completion must require the previous block to have been reached");
assert.ok(player.includes("if(blocks.length===1) await saveProgress(0,false)"), "A one-block lesson must establish its start before completion");
assert.ok(player.includes("Number(saved.current_block) + 1"), "Resuming a lesson must continue after the last acknowledged block");
assert.ok(player.includes("saveProgress(visible[step].index)"), "Moving through a lesson must save the block being left, not trust a client-supplied future position");

assert.ok(player.includes('rpc("learn_assert_topic_challenge_access"'), "Direct topic challenge routes must verify the lesson-completion prerequisite before loading questions");
assert.ok(challengeGateMigration.includes("SECURITY INVOKER"), "Topic challenge prerequisite checks must run with the student's own RLS-scoped access");
assert.ok(challengeGateMigration.includes("progress.user_id = v_user") && challengeGateMigration.includes("progress.completed"), "Challenge access must be based on the signed-in student's saved lesson completion");
assert.ok(challengeGateMigration.includes("v_done <> v_total"), "Challenge access must reject entry until every current published lesson is complete");
assert.ok(challengeGateMigration.includes("REVOKE ALL ON FUNCTION public.learn_assert_topic_challenge_access(uuid) FROM PUBLIC, anon, authenticated") && challengeGateMigration.includes("TO authenticated"), "Challenge prerequisite RPC must be callable only by authenticated users");

assert.ok(bossChallengeMigration.includes("attempt_context text NOT NULL DEFAULT 'lesson'") && bossChallengeMigration.includes("'challenge'"), "Question attempts must distinguish ordinary lesson practice from Boss Challenge answers");
assert.ok(bossChallengeMigration.includes("learn_submit_topic_challenge_answer") && bossChallengeMigration.includes("learn_assert_topic_challenge_access"), "Boss Challenge answer submission must re-check the lesson prerequisite on the server");
assert.ok(bossChallengeMigration.includes("attempt.attempt_context = 'challenge'"), "Boss Challenge completion must count only dedicated challenge attempts");
assert.ok(player.includes('challengeMode ? "learn_submit_topic_challenge_answer" : "learn_submit_lesson_answer"'), "The lesson player must route challenge answers through the dedicated challenge RPC");

assert.ok(parentScopeMigration.includes("learn_validate_content_parent_scope") && parentScopeMigration.includes("grade_levels"), "Learn authoring must validate parent access and curriculum grade alignment in the database");
assert.ok(parentScopeMigration.includes("v_parent_creator = auth.uid()") && parentScopeMigration.includes("v_parent_status = 'published'"), "Teachers may create child content only under published or their own active parent content");
assert.ok(studio.includes('item.created_by === user?.id') && studio.includes('item.status === "published"'), "Content Studio parent selectors must only offer published or teacher-owned active parent content");

assert.ok(reviewCycleMigration.includes("learn_apply_content_review_outcome") && reviewCycleMigration.includes("AFTER INSERT ON public.learn_content_reviews"), "Review decisions must advance the content workflow through a database trigger");
assert.ok(reviewCycleMigration.includes("NEW.decision NOT IN ('needs_revision', 'rejected')") && reviewCycleMigration.includes("SET status = 'draft'"), "Revision requests and rejections must return the exact reviewed version to an editable draft");
