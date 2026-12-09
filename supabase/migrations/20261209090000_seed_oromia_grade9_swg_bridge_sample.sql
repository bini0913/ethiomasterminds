-- Seed one clearly labelled Grade 9 bridge sample for the Oromia curriculum.
-- This is adapted from Grade 8 SWG, Unit 3, section 3.1; it is NOT official Grade 9 curriculum.
-- Additive and isolated: creates one curriculum path, one unit, one topic, and one lesson.
BEGIN;

DO $$
DECLARE
  v_curriculum_id uuid := '9f2e4c10-7b63-4c9a-9a11-000000000901';
  v_unit_id       uuid := '9f2e4c10-7b63-4c9a-9a11-000000000902';
  v_topic_id      uuid := '9f2e4c10-7b63-4c9a-9a11-000000000903';
  v_lesson_id     uuid := '9f2e4c10-7b63-4c9a-9a11-000000000904';
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.learn_curricula
    WHERE code = 'oromia' AND id <> v_curriculum_id
  ) THEN
    RAISE EXCEPTION 'A Learn curriculum with code oromia already exists. Review it before adding this sample lesson.';
  END IF;

  INSERT INTO public.learn_curricula (
    id, code, name, region, academic_year_label, grade_levels, status
  ) VALUES (
    v_curriculum_id, 'oromia', 'Oromia Curriculum', 'Oromia',
    'Sample content', ARRAY[9,10,11,12], 'draft'
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.learn_units (
    id, curriculum_id, grade_level, subject, unit_code, title, description,
    sequence_number, learning_objectives, source_title, source_reference,
    source_verification, status
  ) VALUES (
    v_unit_id, v_curriculum_id, 9, 'General Science',
    'G9-SAMPLE-CHEM-01',
    'Organic and Inorganic Compounds — Bridge Sample',
    'A short Grade 9 bridge sample adapted from a Grade 8 SWG textbook section. It is for testing the Learn student experience and is not official Grade 9 curriculum.',
    1,
    ARRAY[
      'Define organic and inorganic compounds in introductory terms.',
      'Classify familiar examples as organic or inorganic.',
      'Explain the historical importance of Friedrich Wöhler’s urea synthesis.'
    ],
    'Saayinsii Waliigalaa Kutaa 8 (Grade 8 SWG Student Textbook)',
    'Unit 3, section 3.1, pp. 49–51 (PDF pp. 54–56); adapted as a Grade 9 bridge sample.',
    'verified',
    'draft'
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.learn_topics (
    id, unit_id, title, description, sequence_number, source_reference, status
  ) VALUES (
    v_topic_id, v_unit_id,
    'Introduction to Organic and Inorganic Compounds',
    'Distinguish the two broad introductory groups and recognize common examples.',
    1,
    'Grade 8 SWG textbook, Unit 3, section 3.1, pp. 49–51; adapted for a Grade 9 sample experience.',
    'draft'
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.learn_lessons (
    id, topic_id, title, sequence_number, learning_objectives,
    estimated_minutes, content, source_reference, status
  ) VALUES (
    v_lesson_id,
    v_topic_id,
    'What Are Organic and Inorganic Compounds?',
    1,
    ARRAY[
      'Describe the introductory meaning of organic and inorganic compounds.',
      'Identify examples of each group and avoid common classification mistakes.',
      'Summarize why Wöhler’s urea synthesis was historically important.'
    ],
    7,
    $lesson$
    {
      "schemaVersion": 2,
      "format": "blocks",
      "blocks": [
        {
          "type": "callout",
          "text": "GRADE 9 BRIDGE SAMPLE — This lesson is adapted from the Grade 8 SWG textbook for previewing the Learn experience. It is not an official Grade 9 curriculum lesson."
        },
        {
          "type": "heading",
          "text": "1. What is a compound?"
        },
        {
          "type": "paragraph",
          "text": "A compound is a pure substance formed when two or more different elements chemically combine in a fixed proportion. Compounds can be grouped in different ways. One introductory way is to study organic and inorganic compounds."
        },
        {
          "type": "heading",
          "text": "2. Organic compounds"
        },
        {
          "type": "paragraph",
          "text": "Organic compounds are commonly studied as carbon-containing compounds, especially those with carbon–hydrogen bonds. Many are found in living things, but they can also be made in laboratories. Examples include methane, glucose and ethanol."
        },
        {
          "type": "example",
          "text": "Examples: methane (CH₄), glucose (C₆H₁₂O₆) and ethanol (C₂H₅OH)."
        },
        {
          "type": "heading",
          "text": "3. Inorganic compounds"
        },
        {
          "type": "paragraph",
          "text": "Inorganic compounds are generally considered separately from the usual organic compounds. They include many salts, minerals, acids and oxides. Examples include sodium chloride, water and calcium carbonate."
        },
        {
          "type": "example",
          "text": "Examples: sodium chloride (NaCl), water (H₂O) and calcium carbonate (CaCO₃)."
        },
        {
          "type": "callout",
          "text": "Important: Not every compound that contains carbon is classified as organic. Carbon dioxide (CO₂), carbon monoxide (CO) and carbonates such as CaCO₃ are commonly classified as inorganic."
        },
        {
          "type": "heading",
          "text": "4. Wöhler’s urea experiment"
        },
        {
          "type": "paragraph",
          "text": "In 1828, Friedrich Wöhler prepared urea in a laboratory from ammonium cyanate, an inorganic compound. This result challenged the old idea that organic substances could only be produced by living organisms. It became an important event in the development of organic chemistry."
        },
        {
          "type": "example",
          "text": "Historical idea: a substance associated with living organisms could also be prepared by a chemical process in a laboratory."
        },
        {
          "type": "heading",
          "text": "5. Check your understanding"
        },
        {
          "type": "question",
          "prompt": "Which of the following is commonly classified as an organic compound?",
          "options": [
            {"id":"A","text":"Sodium chloride (NaCl)"},
            {"id":"B","text":"Methane (CH₄)"},
            {"id":"C","text":"Water (H₂O)"},
            {"id":"D","text":"Calcium carbonate (CaCO₃)"}
          ],
          "answerKey": "B",
          "hint": "Look for the familiar carbon–hydrogen compound.",
          "explanation": "Methane (CH₄) is a simple organic compound. The other options are commonly classified as inorganic."
        },
        {
          "type": "question",
          "prompt": "Which statement about organic compounds is most accurate?",
          "options": [
            {"id":"A","text":"Every compound containing carbon is organic."},
            {"id":"B","text":"Organic compounds can only be found in plants."},
            {"id":"C","text":"Many organic compounds contain carbon–hydrogen bonds."},
            {"id":"D","text":"Organic compounds never occur in laboratories."}
          ],
          "answerKey": "C",
          "hint": "Remember that some carbon-containing compounds are still inorganic.",
          "explanation": "Many organic compounds contain carbon–hydrogen bonds. Carbon dioxide and carbonates are examples of carbon-containing inorganic compounds."
        },
        {
          "type": "question",
          "prompt": "Which one is commonly classified as inorganic?",
          "options": [
            {"id":"A","text":"Glucose"},
            {"id":"B","text":"Ethanol"},
            {"id":"C","text":"Methane"},
            {"id":"D","text":"Carbon dioxide"}
          ],
          "answerKey": "D",
          "hint": "It is a carbon oxide.",
          "explanation": "Carbon dioxide (CO₂) contains carbon, but it is commonly classified as an inorganic compound."
        },
        {
          "type": "question",
          "prompt": "What did Wöhler prepare in his 1828 experiment?",
          "options": [
            {"id":"A","text":"Urea from ammonium cyanate"},
            {"id":"B","text":"Glucose from water"},
            {"id":"C","text":"Sodium chloride from methane"},
            {"id":"D","text":"Ethanol from calcium carbonate"}
          ],
          "answerKey": "A",
          "hint": "The experiment is associated with the history of organic chemistry.",
          "explanation": "Wöhler prepared urea from ammonium cyanate, showing that a substance associated with living organisms could be synthesized in a laboratory."
        },
        {
          "type": "question",
          "prompt": "Why was Wöhler’s experiment historically important?",
          "options": [
            {"id":"A","text":"It proved that all compounds are organic."},
            {"id":"B","text":"It showed that organic substances could be synthesized in a laboratory."},
            {"id":"C","text":"It showed that carbon is not an element."},
            {"id":"D","text":"It proved that water is an organic compound."}
          ],
          "answerKey": "B",
          "hint": "Think about the old belief that organic substances needed living organisms to be made.",
          "explanation": "The synthesis challenged the idea that organic substances could only be formed by living organisms and helped the development of organic chemistry."
        }
      ]
    }
    $lesson$::jsonb,
    'Adapted from Grade 8 SWG Student Textbook, Unit 3, section 3.1, pp. 49–51 (PDF pp. 54–56). Grade 9 bridge sample; not official Grade 9 curriculum.',
    'draft'
  ) ON CONFLICT (id) DO NOTHING;

  -- Publish in dependency order so immutable snapshots expose the full student path.
  UPDATE public.learn_curricula
    SET status = 'published', published_at = COALESCE(published_at, now())
    WHERE id = v_curriculum_id AND status <> 'published';
  UPDATE public.learn_units
    SET status = 'published', published_at = COALESCE(published_at, now())
    WHERE id = v_unit_id AND status <> 'published';
  UPDATE public.learn_topics
    SET status = 'published', published_at = COALESCE(published_at, now())
    WHERE id = v_topic_id AND status <> 'published';
  UPDATE public.learn_lessons
    SET status = 'published', published_at = COALESCE(published_at, now())
    WHERE id = v_lesson_id AND status <> 'published';
END $$;

COMMIT;
