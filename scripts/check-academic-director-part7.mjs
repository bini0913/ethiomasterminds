import fs from "node:fs";
import assert from "node:assert/strict";
const read=p=>fs.readFileSync(p,"utf8");
const portal=read("src/pages/AcademicDirectorPortal.tsx");
const component=read("src/components/school/AcademicDirectorChallengeReadiness.tsx");
const workflow=read(".github/workflows/portal-reliability-tests.yml");
const pkg=read("package.json");
const checks=[
 [portal.includes('id: "challenge_readiness"')&&portal.includes("<AcademicDirectorChallengeReadiness"),"Academic Director navigation and page wiring exists"],
 [portal.includes("manage_meetings"),"Challenge readiness is permission-gated"],
 [component.includes("school_academic_director_list_events")&&component.includes("school_academic_director_question_bank"),"Uses existing guarded event and question-bank RPCs"],
 [component.includes("grade_labels")&&component.includes("subject_name"),"Matching is grade and subject aware"],
 [component.includes("review_status===\"approved\"")&&component.includes("approvedQuestions"),"Approved question supply is calculated separately"],
 [component.includes("answer keys are not shown")&&component.includes("not a quality judgment"),"Privacy and metric limitations are disclosed"],
 [!component.includes("correct_answer")&&!component.includes("question.prompt"),"No question prompts or answers are exposed"],
 [pkg.includes("check:academic-director-part7")&&workflow.includes("academic-director-part7"),"Part 7 contract check is registered in package and CI"],
];
for(const [ok,msg] of checks){assert.ok(ok,msg);console.log("✓ "+msg);}
console.log("Academic Director Part 7 contract: "+checks.length+" checks passed.");
