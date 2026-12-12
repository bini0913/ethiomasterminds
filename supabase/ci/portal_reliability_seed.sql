-- CI-only fixtures. This file is executed only against an ephemeral local Supabase database.
-- Never run this seed against production.
begin;

do $$
declare
  v_user record;
  v_manager_membership uuid := '70000000-0000-4000-8000-000000000004';
  v_teacher_membership uuid := '70000000-0000-4000-8000-000000000002';
  v_student_membership uuid := '70000000-0000-4000-8000-000000000001';
  v_finance_membership uuid := '70000000-0000-4000-8000-000000000005';
  v_hr_director_membership uuid := '70000000-0000-4000-8000-000000000019';
  v_parent_membership uuid := '70000000-0000-4000-8000-000000000006';
  v_parent_b_membership uuid := '70000000-0000-4000-8000-000000000017';
  v_academic_membership uuid := '70000000-0000-4000-8000-000000000009';
  v_kg_membership uuid := '70000000-0000-4000-8000-000000000010';
  v_elementary_membership uuid := '70000000-0000-4000-8000-000000000011';
  v_middle_membership uuid := '70000000-0000-4000-8000-000000000012';
  v_high_membership uuid := '70000000-0000-4000-8000-000000000013';
  v_unassigned_membership uuid := '70000000-0000-4000-8000-000000000014';
  v_suspended_membership uuid := '70000000-0000-4000-8000-000000000015';
  v_cross_school_membership uuid := '70000000-0000-4000-8000-000000000016';
  v_other_student_membership uuid := '70000000-0000-4000-8000-000000000018';
  v_subject_only_teacher_membership uuid := '70000000-0000-4000-8000-000000000020';
  v_school_id uuid := '20000000-0000-4000-8000-000000000001';
  v_network_id uuid;
  v_year_id uuid := '30000000-0000-4000-8000-000000000001';
  v_section_id uuid := '40000000-0000-4000-8000-000000000001';
  v_term_id uuid := '50000000-0000-4000-8000-000000000001';
  v_subject_id uuid := '60000000-0000-4000-8000-000000000001';
  v_fee_id uuid := '80000000-0000-4000-8000-000000000001';
  v_other_fee_id uuid := '80000000-0000-4000-8000-000000000002';
  v_other_school_id uuid := '20000000-0000-4000-8000-000000000002';
  v_other_year_id uuid := '30000000-0000-4000-8000-000000000002';
  v_other_section_id uuid := '40000000-0000-4000-8000-000000000002';
  v_ci_homework_id uuid;
  v_ci_sequence integer;
begin
  for v_user in
    select *
    from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'ci-student@masterminds.test', 'ci_student', 'CI Student', 16, '9', 'guardian-ci@masterminds.test', 'student'::public.app_role),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'ci-teacher@masterminds.test', 'ci_teacher', 'CI Teacher', 25, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000003'::uuid, 'ci-admin@masterminds.test', 'ci_admin', 'CI Admin', 25, '11', null, 'admin'::public.app_role),
      ('00000000-0000-4000-8000-000000000004'::uuid, 'ci-manager@masterminds.test', 'ci_manager', 'CI Manager', 25, null, null, 'manager'::public.app_role),
      ('00000000-0000-4000-8000-000000000005'::uuid, 'ci-finance@masterminds.test', 'ci_finance', 'CI Finance', 25, null, null, 'finance'::public.app_role),
      ('00000000-0000-4000-8000-000000000006'::uuid, 'ci-parent@masterminds.test', 'ci_parent', 'CI Parent', 35, null, null, 'parent'::public.app_role),
      ('00000000-0000-4000-8000-000000000017'::uuid, 'ci-parent-b@masterminds.test', 'ci_parent_b', 'CI Parent B', 35, null, null, 'parent'::public.app_role),
      ('00000000-0000-4000-8000-000000000018'::uuid, 'ci-other-school-student@masterminds.test', 'ci_other_school_student', 'CI Other School Student', 16, '9', 'guardian-ci@masterminds.test', 'student'::public.app_role),
      ('00000000-0000-4000-8000-000000000019'::uuid, 'ci-hr-director@masterminds.test', 'ci_hr_director', 'CI HR Director', 30, null, null, 'finance'::public.app_role),
      ('00000000-0000-4000-8000-000000000007'::uuid, 'ci-super-admin@masterminds.test', 'ci_super_admin', 'CI Super Admin', 30, null, null, 'super_admin'::public.app_role),
      ('00000000-0000-4000-8000-000000000008'::uuid, 'ci-extreme-admin@masterminds.test', 'ci_extreme_admin', 'CI Extreme Admin', 30, null, null, 'extreme_admin'::public.app_role),
      ('00000000-0000-4000-8000-000000000009'::uuid, 'ci-academic-director@masterminds.test', 'ci_academic_director', 'CI Academic Director', 30, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000010'::uuid, 'ci-kg-director@masterminds.test', 'ci_kg_director', 'CI KG Director', 30, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000011'::uuid, 'ci-elementary-director@masterminds.test', 'ci_elementary_director', 'CI Elementary Director', 30, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000012'::uuid, 'ci-middle-director@masterminds.test', 'ci_middle_director', 'CI Middle School Director', 30, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000013'::uuid, 'ci-high-school-director@masterminds.test', 'ci_high_school_director', 'CI High School Director', 30, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000014'::uuid, 'ci-unassigned-teacher@masterminds.test', 'ci_unassigned_teacher', 'CI Unassigned Teacher', 25, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000015'::uuid, 'ci-suspended-teacher@masterminds.test', 'ci_suspended_teacher', 'CI Suspended Teacher', 25, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000021'::uuid, 'ci-standalone-teacher@masterminds.test', 'ci_standalone_teacher', 'CI Standalone Teacher', 25, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000022'::uuid, 'ci-standalone-finance@masterminds.test', 'ci_standalone_finance', 'CI Standalone Finance', 25, null, null, 'finance'::public.app_role),
      ('00000000-0000-4000-8000-000000000016'::uuid, 'ci-cross-school-teacher@masterminds.test', 'ci_cross_school_teacher', 'CI Cross School Teacher', 25, null, null, 'teacher'::public.app_role),
      ('00000000-0000-4000-8000-000000000020'::uuid, 'ci-subject-only-teacher@masterminds.test', 'ci_subject_only_teacher', 'CI Subject Only Teacher', 25, null, null, 'teacher'::public.app_role)
    ) as users(id,email,username,display_name,age,grade,guardian_email,role)
  loop
    perform set_config('request.jwt.claim.role', 'service_role', true);
    perform set_config('request.jwt.claim.sub', v_user.id::text, true);

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, reauthentication_token,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user.id,
      'authenticated',
      'authenticated',
      v_user.email,
      crypt('Local-Only-Test-Password-2026!', gen_salt('bf')),
      now(),
      '', '', '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'name', v_user.display_name,
        'username', v_user.username,
        'age', v_user.age,
        'grade', v_user.grade,
        'guardian_email', v_user.guardian_email,
        'education_level', case when v_user.grade is not null then 'high_school' else null end,
        'avatar', 'avatar-1'
      ),
      now(),
      now()
    )
    on conflict (id) do update
      set instance_id = excluded.instance_id,
          email = excluded.email,
          encrypted_password = excluded.encrypted_password,
          email_confirmed_at = excluded.email_confirmed_at,
          confirmation_token = excluded.confirmation_token,
          recovery_token = excluded.recovery_token,
          email_change_token_new = excluded.email_change_token_new,
          email_change = excluded.email_change,
          email_change_token_current = excluded.email_change_token_current,
          reauthentication_token = excluded.reauthentication_token,
          raw_app_meta_data = excluded.raw_app_meta_data,
          raw_user_meta_data = excluded.raw_user_meta_data,
          updated_at = now();

    -- Direct auth.users inserts do not create the matching email identity.
    -- GoTrue expects the identity row when resolving email/password accounts.
    insert into auth.identities (
      user_id, provider_id, identity_data, provider, created_at, updated_at
    )
    values (
      v_user.id,
      v_user.email,
      jsonb_build_object(
        'sub', v_user.id::text,
        'email', v_user.email,
        'email_verified', true
      ),
      'email',
      now(),
      now()
    )
    on conflict (provider_id, provider) do update
      set user_id = excluded.user_id,
          identity_data = excluded.identity_data,
          updated_at = now();

    -- Refreshing the password on conflict is intentional: local migrations
    -- may already have provisioned these deterministic CI identities. The
    -- test credentials must be identical on every clean or partially seeded run.
    -- Fresh local migrations may provision a bootstrap Extreme Admin. The
    -- CI fixture transfers that singleton role to its known test principal.
    if v_user.role = 'extreme_admin'::public.app_role then
      delete from public.user_roles where role = 'extreme_admin'::public.app_role;
    end if;

    delete from public.user_roles where user_id = v_user.id;
    insert into public.user_roles(user_id, role) values (v_user.id, v_user.role);
  end loop;

  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);

  -- Learn Content Studio browser tests use a Grade 9 student whose selected
  -- curriculum and subject match the test curriculum created through the UI.
  insert into public.academic_profiles (user_id, grade, study_goal, curriculum, subjects)
  values ('00000000-0000-4000-8000-000000000001', 9, 'class', 'oromia', array['Mathematics'])
  on conflict (user_id) do update
    set grade = excluded.grade,
        study_goal = excluded.study_goal,
        curriculum = excluded.curriculum,
        subjects = excluded.subjects;

  select id into v_network_id
    from public.school_networks
   where network_key = true
   order by created_at
   limit 1;

  if v_network_id is null then
    v_network_id := '10000000-0000-4000-8000-000000000001';
    insert into public.school_networks(id, network_key, name, created_by)
    values (v_network_id, true, 'Master Minds CI Network', '00000000-0000-4000-8000-000000000004')
    on conflict do nothing;

    select id into v_network_id
      from public.school_networks
     where network_key = true
     order by created_at
     limit 1;
  end if;

  insert into public.schools(id, name, school_code, status, created_by, network_id)
  values (v_school_id, 'Master Minds CI Test School', 'CITEST01', 'active', '00000000-0000-4000-8000-000000000004', v_network_id)
  on conflict (id) do nothing;

  insert into public.schools(id, name, school_code, status, created_by, network_id)
  values (v_other_school_id, 'Master Minds CI Other School', 'CITEST02', 'active', '00000000-0000-4000-8000-000000000004', v_network_id)
  on conflict (id) do nothing;

  insert into public.school_academic_years(id, school_id, name, starts_on, ends_on, is_current)
  values (v_year_id, v_school_id, '2026 CI Academic Year', date '2026-01-01', date '2026-12-31', true)
  on conflict (id) do nothing;

  insert into public.school_memberships(id, school_id, user_id, school_role, status, age_at_enrollment, school_username, created_by)
  values
    (v_manager_membership, v_school_id, '00000000-0000-4000-8000-000000000004', 'manager', 'active', 25, 'ci_manager', '00000000-0000-4000-8000-000000000004'),
    (v_teacher_membership, v_school_id, '00000000-0000-4000-8000-000000000002', 'teacher', 'active', 25, 'ci_teacher', '00000000-0000-4000-8000-000000000004'),
    (v_finance_membership, v_school_id, '00000000-0000-4000-8000-000000000005', 'finance', 'active', 25, 'ci_finance', '00000000-0000-4000-8000-000000000004'),
    (v_hr_director_membership, v_school_id, '00000000-0000-4000-8000-000000000019', 'finance', 'active', 30, 'ci_hr_director', '00000000-0000-4000-8000-000000000004'),
    (v_parent_membership, v_school_id, '00000000-0000-4000-8000-000000000006', 'parent', 'active', 35, 'ci_parent', '00000000-0000-4000-8000-000000000004'),
    (v_parent_b_membership, v_school_id, '00000000-0000-4000-8000-000000000017', 'parent', 'active', 35, 'ci_parent_b', '00000000-0000-4000-8000-000000000004'),
    (v_academic_membership, v_school_id, '00000000-0000-4000-8000-000000000009', 'teacher', 'active', 30, 'ci_academic_director', '00000000-0000-4000-8000-000000000004'),
    (v_kg_membership, v_school_id, '00000000-0000-4000-8000-000000000010', 'teacher', 'active', 30, 'ci_kg_director', '00000000-0000-4000-8000-000000000004'),
    (v_elementary_membership, v_school_id, '00000000-0000-4000-8000-000000000011', 'teacher', 'active', 30, 'ci_elementary_director', '00000000-0000-4000-8000-000000000004'),
    (v_middle_membership, v_school_id, '00000000-0000-4000-8000-000000000012', 'teacher', 'active', 30, 'ci_middle_director', '00000000-0000-4000-8000-000000000004'),
    (v_high_membership, v_school_id, '00000000-0000-4000-8000-000000000013', 'teacher', 'active', 30, 'ci_high_school_director', '00000000-0000-4000-8000-000000000004'),
    (v_unassigned_membership, v_school_id, '00000000-0000-4000-8000-000000000014', 'teacher', 'active', 25, 'ci_unassigned_teacher', '00000000-0000-4000-8000-000000000004'),
    (v_suspended_membership, v_school_id, '00000000-0000-4000-8000-000000000015', 'teacher', 'active', 25, 'ci_suspended_teacher', '00000000-0000-4000-8000-000000000004'),
    (v_cross_school_membership, v_other_school_id, '00000000-0000-4000-8000-000000000016', 'teacher', 'active', 25, 'ci_cross_school_teacher', '00000000-0000-4000-8000-000000000004'),
    (v_subject_only_teacher_membership, v_school_id, '00000000-0000-4000-8000-000000000020', 'teacher', 'active', 25, 'ci_subject_only_teacher', '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_sections(id, school_id, academic_year_id, grade_label, section_name)
  values (v_section_id, v_school_id, v_year_id, 'Grade 9', 'A')
  on conflict (id) do nothing;

  insert into public.school_memberships(id, school_id, user_id, school_role, status, grade_label, age_at_enrollment, section_id, student_number, school_username, created_by)
  values (v_student_membership, v_school_id, '00000000-0000-4000-8000-000000000001', 'student', 'active', 'Grade 9', 16, v_section_id, 9001, 'ci_student', '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_academic_years(id, school_id, name, starts_on, ends_on, is_current)
  values (v_other_year_id, v_other_school_id, '2026 CI Other Academic Year', date '2026-01-01', date '2026-12-31', true)
  on conflict (id) do nothing;

  insert into public.school_sections(id, school_id, academic_year_id, grade_label, section_name)
  values (v_other_section_id, v_other_school_id, v_other_year_id, 'Grade 9', 'A')
  on conflict (id) do nothing;

  insert into public.school_memberships(
    id, school_id, user_id, school_role, status, grade_label, age_at_enrollment,
    section_id, student_number, school_username, created_by
  )
  values (
    v_other_student_membership, v_other_school_id, '00000000-0000-4000-8000-000000000018',
    'student', 'active', 'Grade 9', 16, v_other_section_id, 9002,
    'ci_other_school_student', '00000000-0000-4000-8000-000000000004'
  )
  on conflict (id) do nothing;

  insert into public.school_subjects(id, school_id, academic_year_id, grade_label, subject_name, active, created_by)
  values ('60000000-0000-4000-8000-000000000002', v_other_school_id, v_other_year_id, 'Grade 9', 'Mathematics', true, '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_subjects(id, school_id, academic_year_id, grade_label, subject_name, active, created_by)
  values (v_subject_id, v_school_id, v_year_id, 'Grade 9', 'Mathematics', true, '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_terms(id, school_id, academic_year_id, name, term_number, starts_on, ends_on)
  values (v_term_id, v_school_id, v_year_id, 'CI Term 1', 1, date '2026-09-01', date '2026-12-31')
  on conflict (id) do nothing;

  -- Published academic history for the Student Portal results workspace.
  insert into public.school_term_results(
    school_id, term_id, student_membership_id, section_id, grade_label, subject_name,
    average_score, letter_grade, rank_position, overall_average_score, overall_rank_position,
    status, calculated_at, published_by, published_at
  )
  select v_school_id, v_term_id, v_student_membership, v_section_id, 'Grade 9',
    'CI Result Subject ' || lpad(series.sequence::text, 3, '0'),
    80 + (series.sequence % 20), 'A', 1, 85, 1, 'published',
    now(), '00000000-0000-4000-8000-000000000004',
    now() - (series.sequence * interval '1 second')
  from generate_series(1, 105) as series(sequence)
  on conflict do nothing;

  -- Reset only this deterministic CI teacher's assignments before rebuilding both roles.
  -- The subject and homeroom assignments are both required by the portal coverage below.
  delete from public.school_teacher_assignments
   where school_id = v_school_id
     and teacher_membership_id = v_teacher_membership;

  -- school_sections.homeroom_teacher_id references public.users(id), not memberships.
  update public.school_sections
     set homeroom_teacher_id = '00000000-0000-4000-8000-000000000002'
   where id = v_section_id
     and school_id = v_school_id;

  insert into public.school_teacher_assignments(school_id, teacher_membership_id, section_id, subject_name, assignment_kind, created_by)
  values (v_school_id, v_teacher_membership, v_section_id, 'Mathematics', 'subject', '00000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  insert into public.school_teacher_assignments(school_id, teacher_membership_id, section_id, subject_name, assignment_kind, created_by)
  values (v_school_id, v_teacher_membership, v_section_id, 'CI Homeroom', 'homeroom', '00000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  -- Separate subject-only identity for the homeroom attendance boundary E2E.
  insert into public.school_teacher_assignments(school_id, teacher_membership_id, section_id, subject_name, assignment_kind, created_by)
  values (v_school_id, v_subject_only_teacher_membership, v_section_id, 'Mathematics', 'subject', '00000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  -- Seed more than one page of approved homework through the guarded teacher
  -- submission and School Manager review workflow.
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  FOR v_ci_sequence IN 1..105 LOOP
    v_ci_homework_id := public.school_teacher_create_submit_homework(
      v_section_id,
      'Mathematics',
      'CI Homework History ' || lpad(v_ci_sequence::text, 3, '0'),
      'Isolated CI homework history fixture.',
      now() + ((200 + v_ci_sequence) * interval '1 day'),
      10
    );
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
    perform public.school_review_homework(v_ci_homework_id, true, 'CI approved homework fixture');
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
  END LOOP;

  -- Seed real attendance and behavior records through their validation triggers.
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into public.school_attendance_sessions(
    id, school_id, section_id, attendance_date, recorded_by_membership_id, status, submitted_at, created_at
  )
  select md5('ci-attendance-session-' || series.sequence::text)::uuid,
    v_school_id, v_section_id, current_date - series.sequence,
    v_teacher_membership, 'open', NULL,
    now() - (series.sequence * interval '1 second')
  from generate_series(1, 105) as series(sequence)
  on conflict do nothing;

  -- The attendance-session trigger requires the signed-in homeroom teacher
  -- to create an open session first; submission timestamps are DB-managed.
  update public.school_attendance_sessions
  set status = 'submitted'
  where school_id = v_school_id
    and section_id = v_section_id
    and id IN (
      select md5('ci-attendance-session-' || series.sequence::text)::uuid
      from generate_series(1, 105) as series(sequence)
    )
    and status = 'open';

  insert into public.school_attendance_records(
    id, school_id, session_id, student_membership_id, attendance_status,
    note, recorded_by_membership_id, created_at
  )
  select md5('ci-attendance-record-' || series.sequence::text)::uuid,
    v_school_id, session.id, v_student_membership, 'present',
    'CI attendance history ' || lpad(series.sequence::text, 3, '0'),
    v_teacher_membership, now() - (series.sequence * interval '1 second')
  from generate_series(1, 105) as series(sequence)
  join public.school_attendance_sessions session
    on session.id = md5('ci-attendance-session-' || series.sequence::text)::uuid
  on conflict do nothing;

  insert into public.school_behavior_reports(
    id, school_id, student_membership_id, section_id, reported_by_membership_id,
    report_type, severity, description, status, created_at
  )
  select md5('ci-behavior-report-' || series.sequence::text)::uuid,
    v_school_id, v_student_membership, v_section_id, v_teacher_membership,
    'positive', 'low',
    'CI behavior history ' || lpad(series.sequence::text, 3, '0'),
    'pending', now() - (series.sequence * interval '1 second')
  from generate_series(1, 105) as series(sequence)
  on conflict (id) do nothing;

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform public.school_review_behavior_report(report.id, true, 'CI approved behavior fixture')
  FROM public.school_behavior_reports report
  WHERE report.school_id = v_school_id
    AND report.description LIKE 'CI behavior history %'
    AND report.status = 'pending';

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);

  insert into public.school_teacher_assignments(school_id, teacher_membership_id, section_id, subject_name, assignment_kind, created_by)
  values
    (v_school_id, v_suspended_membership, v_section_id, 'Mathematics', 'subject', '00000000-0000-4000-8000-000000000004'),
    (v_other_school_id, v_cross_school_membership, v_other_section_id, 'Mathematics', 'subject', '00000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  update public.school_memberships
     set status = 'suspended'
   where id = v_suspended_membership;

  insert into public.school_parent_student_links(school_id, parent_membership_id, student_membership_id, status, linked_by)
  values (v_school_id, v_parent_membership, v_student_membership, 'active', '00000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  insert into public.school_sections(id, school_id, academic_year_id, grade_label, section_name)
  values ('40000000-0000-4000-8000-000000000003', v_school_id, v_year_id, 'Grade 9', 'B')
  on conflict (id) do nothing;

  -- Audience fixture matrix: this Grade 9/A student should see school, grade 9,
  -- section A and students-only notices, but not grade 8, section B, staff or parents.
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  insert into public.school_announcements(
    id, school_id, title, body, audience_type, grade_label, section_id,
    created_by_membership_id, status
  ) values
    ('91000000-0000-4000-8000-000000000001', v_school_id, 'CI audience school', 'School-wide notice', 'school', null, null, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000002', v_school_id, 'CI audience grade 9', 'Grade 9 notice', 'grade', 'Grade 9', null, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000003', v_school_id, 'CI audience grade 8', 'Grade 8 notice', 'grade', 'Grade 8', null, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000004', v_school_id, 'CI audience section A', 'Section A notice', 'section', 'Grade 9', v_section_id, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000005', v_school_id, 'CI audience section B', 'Section B notice', 'section', 'Grade 9', '40000000-0000-4000-8000-000000000003', v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000006', v_school_id, 'CI audience students', 'Students-only notice', 'students', null, null, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000007', v_school_id, 'CI audience staff', 'Staff-only notice', 'staff', null, null, v_manager_membership, 'published'),
    ('91000000-0000-4000-8000-000000000008', v_school_id, 'CI audience parents', 'Parents-only notice', 'parents', null, null, v_manager_membership, 'published')
  on conflict (id) do nothing;

  -- More than one page of student-targeted notices verifies the UI's
  -- incremental announcement history without using production data.
  insert into public.school_announcements(
    id, school_id, title, body, audience_type, grade_label, section_id,
    created_by_membership_id, status, created_at
  )
  select
    md5('ci-student-announcement-' || series.sequence::text)::uuid,
    v_school_id,
    'CI long history announcement ' || lpad(series.sequence::text, 3, '0'),
    'Isolated CI announcement pagination fixture.',
    'students',
    null,
    null,
    v_manager_membership,
    'published',
    now() - (series.sequence * interval '1 second')
  from generate_series(1, 105) as series(sequence)
  on conflict (id) do nothing;

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);

  insert into public.school_division_grade_mappings(school_id, division_scope, grade_label, created_by_membership_id, updated_by_membership_id)
  values
    (v_school_id, 'kg', 'KG 1', v_manager_membership, v_manager_membership),
    (v_school_id, 'elementary', 'Grade 1', v_manager_membership, v_manager_membership),
    (v_school_id, 'middle_school', 'Grade 5', v_manager_membership, v_manager_membership),
    (v_school_id, 'high_school', 'Grade 9', v_manager_membership, v_manager_membership)
  on conflict do nothing;

  insert into public.school_leadership_appointments(
    school_id, membership_id, position, division_scope, permissions, status,
    start_date, appointed_by_membership_id, change_reason
  )
  values
    (v_school_id, v_academic_membership, 'academic_director', null, array['view_students','view_staff','view_attendance','review_attendance','view_academics','review_assessments','review_results','view_curriculum','view_reports'], 'active', current_date, v_manager_membership, 'CI fixture'),
    (v_school_id, v_kg_membership, 'kg_director', 'kg', array['view_students','view_staff','view_attendance','review_attendance','view_academics','review_assessments','review_results','view_curriculum','view_reports'], 'active', current_date, v_manager_membership, 'CI fixture'),
    (v_school_id, v_elementary_membership, 'elementary_director', 'elementary', array['view_students','view_staff','view_attendance','review_attendance','view_academics','review_assessments','review_results','view_curriculum','view_reports'], 'active', current_date, v_manager_membership, 'CI fixture'),
    (v_school_id, v_middle_membership, 'middle_school_director', 'middle_school', array['view_students','view_staff','view_attendance','review_attendance','view_academics','review_assessments','review_results','view_curriculum','view_reports'], 'active', current_date, v_manager_membership, 'CI fixture'),
    (v_school_id, v_high_membership, 'high_school_director', 'high_school', array['view_students','view_staff','view_attendance','review_attendance','view_academics','review_assessments','review_results','view_curriculum','view_reports'], 'active', current_date, v_manager_membership, 'CI fixture'),
    (v_school_id, v_hr_director_membership, 'hr_director', null, array['view_finance_summary','view_reports','manage_staff_attendance','review_staff_leave'], 'active', current_date, v_manager_membership, 'CI fixture')
  on conflict do nothing;

  insert into public.school_fee_structures(id, school_id, academic_year_id, grade_label, fee_name, amount, currency, due_date, is_mandatory, active, created_by)
  values (v_fee_id, v_school_id, v_year_id, 'Grade 9', 'CI Tuition Fee', 1000, 'ETB', date '2026-12-31', true, true, '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_fee_structures(id, school_id, academic_year_id, grade_label, fee_name, amount, currency, due_date, is_mandatory, active, created_by)
  values (v_other_fee_id, v_other_school_id, v_other_year_id, 'Grade 9', 'CI Other School Fee', 500, 'ETB', date '2026-12-31', true, true, '00000000-0000-4000-8000-000000000004')
  on conflict (id) do nothing;

  insert into public.school_student_invoices(
    school_id, fee_structure_id, student_membership_id, academic_year_id,
    invoice_number, description, amount, paid_amount, balance, currency, due_date, status, created_by
  )
  values (
    v_school_id, v_fee_id, v_student_membership, v_year_id,
    'CI-2026-0001', 'CI test tuition invoice', 1000, 0, 1000, 'ETB', date '2026-12-31', 'unpaid',
    '00000000-0000-4000-8000-000000000004'
  )
  on conflict do nothing;

  insert into public.school_student_invoices(
    school_id, fee_structure_id, student_membership_id, academic_year_id,
    invoice_number, description, amount, paid_amount, balance, currency, due_date, status, created_by
  )
  values (
    v_other_school_id, v_other_fee_id, v_other_student_membership, v_other_year_id,
    'CI-OTHER-2026-0001', 'CI other school invoice', 500, 0, 500, 'ETB', date '2026-12-31', 'unpaid',
    '00000000-0000-4000-8000-000000000004'
  )
  on conflict do nothing;

  -- More than one 500-row page of audit events exercises the Finance full-report
  -- paginator without inflating the invoice/payment lifecycle fixture.
  insert into public.school_finance_audit_events(
    id, school_id, actor_id, entity_type, entity_id, event_type, details, created_at
  )
  select
    md5('ci-finance-report-' || series.sequence::text)::uuid,
    v_school_id,
    '00000000-0000-4000-8000-000000000005'::uuid,
    'invoice',
    invoice.id,
    'ci_report_pagination',
    jsonb_build_object('sequence', series.sequence),
    now() - (series.sequence * interval '1 second')
  from public.school_student_invoices invoice
  cross join generate_series(1, 501) as series(sequence)
  where invoice.school_id = v_school_id
    and invoice.invoice_number = 'CI-2026-0001'
  on conflict (id) do nothing;

  -- Exercise the exact authenticated RPC used by the Division Director portal.
  -- These checks catch authorization/query regressions before browser E2E runs.
  declare
    v_expected record;
    v_mapping_count integer;
  begin
    for v_expected in
      select *
      from (values
        ('00000000-0000-4000-8000-000000000010'::uuid, 'KG 1'::text),
        ('00000000-0000-4000-8000-000000000011'::uuid, 'Grade 1'::text),
        ('00000000-0000-4000-8000-000000000012'::uuid, 'Grade 5'::text),
        ('00000000-0000-4000-8000-000000000013'::uuid, 'Grade 9'::text)
      ) as expected(user_id, grade_label)
    loop
      perform set_config('request.jwt.claim.sub', v_expected.user_id::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      select count(*) into v_mapping_count
      from public.school_list_division_grade_mappings(v_school_id)
      where grade_label = v_expected.grade_label;

      if v_mapping_count <> 1 then
        raise exception 'Division grade mapping RPC returned % rows for user %, expected exactly one mapping for %',
          v_mapping_count, v_expected.user_id, v_expected.grade_label;
      end if;
    end loop;

    -- A regular teacher without a leadership appointment must not see mappings.
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    select count(*) into v_mapping_count
    from public.school_list_division_grade_mappings(v_school_id);
    if v_mapping_count <> 0 then
      raise exception 'Unappointed teacher unexpectedly received % division grade mappings', v_mapping_count;
    end if;
  end;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
end;
$$;


commit;
