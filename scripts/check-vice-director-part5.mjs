import fs from "node:fs";
const sql=fs.readFileSync("supabase/migrations/20261130100000_school_division_escalations.sql","utf8");
const docs=fs.readFileSync("docs/portals/vice-director-workflows.md","utf8");
const checks=[
["escalation table and status lifecycle",/CREATE TABLE IF NOT EXISTS public\\.school_division_escalations/.test(sql)&&/open.*acknowledged.*returned.*resolved/.test(sql)],
["create RPC requires Vice Director appointment",/school_division_escalation_create/.test(sql)&&/Active Vice Director appointment in this division required/.test(sql)],
["target limited to division grade or teacher assignment",/school_division_grade_mappings/.test(sql)&&/school_teacher_assignments/.test(sql)],
["review RPC requires Division Director appointment",/school_division_escalation_review/.test(sql)&&/Active Division Director appointment in this division required/.test(sql)],
["direct table access revoked and RLS enabled",/ENABLE ROW LEVEL SECURITY/.test(sql)&&/REVOKE ALL ON public\\.school_division_escalations FROM PUBLIC,anon,authenticated/.test(sql)],
["docs Part 5",/Part 5 — structured escalation/.test(docs)]
];
for(const [name,ok] of checks){console.log((ok?"PASS ":"FAIL ")+name);if(!ok)process.exitCode=1;}
