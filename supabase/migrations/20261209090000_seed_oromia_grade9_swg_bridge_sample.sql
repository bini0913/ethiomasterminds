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
    v_unit_id, v_curriculum_id, 9, 'Saayinsii Waliigalaa',
    'G9-SAMPLE-CHEM-01',
    'Kompaawundoota Orgaanikiifi Inorgaanikii — Fakkeenya Ce’umsaa',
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
    'Seensa Kompaawundoota Orgaanikiifi Inorgaanikii',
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
    'Kompaawundoonni Orgaanikiifi Inorgaanikii Maali?',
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
          "text": "FAKKEENYA CE’UMSAA KUTAA 9 — Barumsi kun kitaaba SWG Kutaa 8 irraa fudhatamee muuxannoo Learn agarsiisuuf qophaa’e. Qabiyyee mootummaa Kutaa 9 keessatti mirkanaa’e miti."
        },
        {
          "type": "heading",
          "text": "1. Kompaawundii jechuun maali?"
        },
        {
          "type": "paragraph",
          "text": "Kompaawundiin wanta qulqulluu elementoota garaagaraa lamaa ol ta’an reeshiyoo murtaa’een walnyaatinsa keemikaalaa keessa seenanii uumamu dha. Kompaawundoonni karaa adda addaatiin ramadamuu danda’u. Ramaddii bu’uuraa tokko kompaawundoota orgaanikii fi inorgaanikii jedhaman qo’achuu dha."
        },
        {
          "type": "heading",
          "text": "2. Kompaawundoota orgaanikii"
        },
        {
          "type": "paragraph",
          "text": "Kompaawundoonni orgaanikii yeroo baay’ee kompaawundoota kaarboon of keessaa qaban, keessumaa kanneen hidhaa kaarboonii-hayidiroojiinii qaban jedhamanii baratamu. Isaan keessaa hedduun lubbu-qabeeyyii keessatti argamu; garuu laaboraatoorii keessattis qophaa’uu danda’u. Fakkeenyonni isaanii meetaanii, gilukoosii fi etaanaalii dha."
        },
        {
          "type": "example",
          "text": "Fakkeenya: meetaanii (CH₄), gilukoosii (C₆H₁₂O₆) fi etaanaalii (C₂H₅OH)."
        },
        {
          "type": "heading",
          "text": "3. Kompaawundoota inorgaanikii"
        },
        {
          "type": "paragraph",
          "text": "Kompaawundoonni inorgaanikii kompaawundoota orgaanikii irraa adda baafamanii ilaalamu. Isaan keessaa soogiddoota, albuudota, asiidota fi oksaayidota hedduutu jira. Fakkeenyonni isaanii soodiyem kilooraayidii, bishaanii fi kaalsiyeem kaarbooneetii dha."
        },
        {
          "type": "example",
          "text": "Fakkeenya: soodiyem kilooraayidii (NaCl), bishaan (H₂O) fi kaalsiyeem kaarbooneetii (CaCO₃)."
        },
        {
          "type": "callout",
          "text": "Hubadhu: Kompaawundii kaarboon qabu hundi orgaanikii miti. Kaarboon daayoksaayidii (CO₂), kaarboon monoksaayidii (CO) fi kaarbooneetota akka CaCO₃ yeroo baay’ee inorgaanikii jedhanii ramadu."
        },
        {
          "type": "heading",
          "text": "4. Qorannoo Yuuriyaa Wöhler"
        },
        {
          "type": "paragraph",
          "text": "Bara 1828, Friedrich Wöhler yuuriyaa kompaawundii inorgaanikii ammooniyeem saaynaate irraa laaboraatoorii keessatti qopheesse. Bu’aan kun yaada durii, wantoonni orgaanikii lubbu-qabeeyyii qofaan uumamuu danda’u jedhu, morme. Kunis guddina keemistirii orgaanikii keessatti taatee guddaa ta’e."
        },
        {
          "type": "example",
          "text": "Yaadannoo seenaa: wanti lubbu-qabeeyyii waliin walqabatu adeemsa keemikaalaa fayyadamuun laaboraatoorii keessatti qophaa’uu danda’a."
        },
        {
          "type": "heading",
          "text": "5. Hubannoo kee mirkaneessi"
        },
        {
          "type": "question",
          "prompt": "Kan armaan gadii keessaa kamtu yeroo baay’ee kompaawundii orgaanikii jedhamee ramadama?",
          "options": [
            {"id":"A","text":"Soodiyem kilooraayidii (NaCl)"},
            {"id":"B","text":"Meetaanii (CH₄)"},
            {"id":"C","text":"Bishaan (H₂O)"},
            {"id":"D","text":"Kaalsiyeem kaarbooneetii (CaCO₃)"}
          ],
          "answerKey": "B",
          "hint": "Kompaawundii hidhaa kaarboonii-hayidiroojiinii qabu barbaadi.",
          "explanation": "Meetaaniin (CH₄) kompaawundii orgaanikii salphaa dha. Filannoowwan hafan yeroo baay’ee inorgaanikii jedhanii ramadu."
        },
        {
          "type": "question",
          "prompt": "Himni kompaawundoota orgaanikii ilaalchisee sirrii ta’e kami?",
          "options": [
            {"id":"A","text":"Kompaawundii kaarboon qabu hundi orgaanikii dha."},
            {"id":"B","text":"Kompaawundoonni orgaanikii biqiltoota keessatti qofa argamu."},
            {"id":"C","text":"Kompaawundoonni orgaanikii hedduun hidhaa kaarboonii-hayidiroojiinii qabu."},
            {"id":"D","text":"Kompaawundoonni orgaanikii laaboraatoorii keessatti hin argaman."}
          ],
          "answerKey": "C",
          "hint": "Kompaawundoonni kaarboon qaban tokko tokko ammas inorgaanikii ta’uu yaadadhu.",
          "explanation": "Kompaawundoonni orgaanikii hedduun hidhaa kaarboonii-hayidiroojiinii qabu. Kaarboon daayoksaayidii fi kaarbooneetonni fakkeenya kompaawundoota inorgaanikii kaarboon qaban ti."
        },
        {
          "type": "question",
          "prompt": "Kan armaan gadii keessaa kamtu yeroo baay’ee inorgaanikii jedhamee ramadama?",
          "options": [
            {"id":"A","text":"Gilukoosii"},
            {"id":"B","text":"Etaanaalii"},
            {"id":"C","text":"Meetaanii"},
            {"id":"D","text":"Kaarboon daayoksaayidii"}
          ],
          "answerKey": "D",
          "hint": "Inni oksaayidii kaarboonii dha.",
          "explanation": "Kaarboon daayoksaayidiin (CO₂) kaarboon qaba; garuu yeroo baay’ee kompaawundii inorgaanikii jedhamee ramadama."
        },
        {
          "type": "question",
          "prompt": "Wöhler qorannoo isaa bara 1828 keessatti maal qopheesse?",
          "options": [
            {"id":"A","text":"Yuuriyaa ammooniyeem saaynaate irraa"},
            {"id":"B","text":"Gilukoosii bishaan irraa"},
            {"id":"C","text":"Soodiyem kilooraayidii meetaanii irraa"},
            {"id":"D","text":"Etaanaalii kaalsiyeem kaarbooneetii irraa"}
          ],
          "answerKey": "A",
          "hint": "Qorannoon kun seenaa keemistirii orgaanikii waliin walqabata.",
          "explanation": "Wöhler yuuriyaa ammooniyeem saaynaate irraa qopheesse; kunis wanti lubbu-qabeeyyii waliin walqabatu laaboraatoorii keessatti qophaa’uu akka danda’u agarsiise."
        },
        {
          "type": "question",
          "prompt": "Qorannoon Wöhler seenaa keessatti maaliif barbaachisaa ture?",
          "options": [
            {"id":"A","text":"Kompaawundoonni hundi orgaanikii ta’uu mirkaneesse."},
            {"id":"B","text":"Wantoonni orgaanikii laaboraatoorii keessatti qophaa’uu akka danda’an agarsiise."},
            {"id":"C","text":"Kaarboon elementii akka hin taane agarsiise."},
            {"id":"D","text":"Bishaan kompaawundii orgaanikii ta’uu mirkaneesse."}
          ],
          "answerKey": "B",
          "hint": "Yaada durii, wantoonni orgaanikii lubbu-qabeeyyii qofaan uumamu jedhu yaadadhu.",
          "explanation": "Qophiin kun yaada wantoonni orgaanikii lubbu-qabeeyyii qofaan uumamu jedhu mormuun guddina keemistirii orgaanikii gargaare."
        }
      ]
    }
    $lesson$::jsonb,
    'Adapted from Grade 8 SWG Student Textbook, Unit 3, section 3.1, pp. 49–51 (PDF pp. 54–56). Grade 9 bridge sample; not official Grade 9 curriculum.',
    'draft'
  ) ON CONFLICT (id) DO NOTHING;

  -- Keep all seeded records in draft. The normal teacher-review workflow must approve
  -- each exact content version before any curriculum path can be published.
END $$;

COMMIT;
