-- Grade 9 Biology Learn course: official 2023 Ethiopian Biology Student Textbook,
-- coverage through printed page 30 (Unit 1 complete; Unit 2 through Kingdom Monera introduction).
-- Original explanations and questions; not a reproduction of textbook passages.
-- All records remain draft and require the normal teacher review/publication workflow.
BEGIN;

DO $$
DECLARE
  c_id uuid := '9f2e4c10-7b63-4c9a-9a11-000000000901';
  u1 uuid := '9f2e4c10-7b63-4c9a-9a11-000000000931';
  u2 uuid := '9f2e4c10-7b63-4c9a-9a11-000000000932';
  t uuid;
  l uuid;
  rec record;
BEGIN
  -- Idempotent retry: clean CI may already have applied the original seed migration.
  IF NOT EXISTS (
    SELECT 1 FROM public.learn_units
    WHERE id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
  ) THEN
  INSERT INTO public.learn_curricula
    (id,code,name,region,academic_year_label,grade_levels,status)
  VALUES (c_id,'oromia','Oromia Curriculum','Oromia','2026/27',ARRAY[9,10,11,12],'draft')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.learn_units
    (id,curriculum_id,grade_level,subject,unit_code,title,description,sequence_number,
     learning_objectives,source_title,source_reference,source_verification,status)
  VALUES
    (u1,c_id,9,'Biology','BIO-G9-U1','Introduction to Biology',
     'Biology as the scientific study of life, scientific inquiry, the tools used by biologists, the light microscope, and safe laboratory practice.',
     2,ARRAY['Define biology and describe its scope.','Explain why biology is useful in everyday life and society.','Use the main stages of a scientific investigation.','Recognize common laboratory and field tools and their purposes.','Identify microscope parts and explain safe microscope handling.','Apply general laboratory safety principles.'],
     'Biology Student Textbook, Grade 9 (FDRE Ministry of Education, 2023)',
     'Unit 1, printed pp. 1–18. Official PDF: https://www.anrseb.gov.et/wp-content/uploads/New_Text_Books/Grade9/G9-Biology-STB-2023-ANRSEB.pdf',
     'verified','draft'),
    (u2,c_id,9,'Biology','BIO-G9-U2-P30','Characteristics and Classification of Organisms — through page 30',
     'Living characteristics, taxonomy, classification principles and hierarchy, importance of classification, binomial naming, Ethiopian examples, five-kingdom overview, and the beginning of Monera.',
     3,ARRAY['Describe shared characteristics of living organisms.','Explain taxonomy and the principles used to group organisms.','Arrange the main taxonomic ranks.','Explain why classification and scientific names are useful.','Recognize examples of Ethiopian biodiversity.','Compare the broad features of the five kingdoms and introduce Monera.'],
     'Biology Student Textbook, Grade 9 (FDRE Ministry of Education, 2023)',
     'Unit 2, printed pp. 19–30 only. Official PDF: https://www.anrseb.gov.et/wp-content/uploads/New_Text_Books/Grade9/G9-Biology-STB-2023-ANRSEB.pdf',
     'verified','draft')
  ON CONFLICT (id) DO NOTHING;

  -- Each row below creates one topic with one complete starter lesson.
  FOR rec IN
    SELECT * FROM (VALUES
      (u1,1,'Biology: the study of life','Meaning of biology, living systems, and its connections to other sciences.',
       'Biology is the scientific study of life and living organisms. The word combines the Greek roots bios (life) and logos (study). Biologists investigate living things at many scales: molecules, cells, organisms, populations and ecosystems. Biology connects with chemistry when explaining reactions in cells, physics when studying movement and energy, mathematics when analysing data, and geography when examining where organisms live.',
       'Define biology; identify its subject matter; connect biology with other fields.',
       'What does biology study?','The scientific study of life and living organisms.',
       'Think of biology as a connected science: living things are studied from tiny cell structures to whole ecosystems.',
       'Which statement best defines biology?',
       '[{"id":"A","text":"The study of rocks and minerals"},{"id":"B","text":"The scientific study of life"},{"id":"C","text":"The study of weather only"},{"id":"D","text":"The study of machines"}]'::jsonb,'B',
       'Biology studies life and living organisms. Geology studies rocks; meteorology studies weather.'),
      (u1,2,'Why study Biology?','The value of biology for health, agriculture, environment, and informed decisions.',
       'Biology helps people understand their bodies, prevent disease, improve crops and livestock, protect biodiversity, and manage natural resources. It supports medicine, public health, agriculture, biotechnology and conservation. Biological knowledge also helps communities evaluate claims about health and the environment using evidence rather than guesswork.',
       'Give practical reasons for studying biology; connect biological knowledge to community needs.',
       'How can biology help a farming community?','It can improve understanding of crops, pests, soils, livestock health and sustainable resource use.',
       'Local example: identifying a crop pest correctly helps farmers choose a suitable, responsible control method.',
       'Which is a direct application of biology?',
       '[{"id":"A","text":"Designing a crop disease prevention plan"},{"id":"B","text":"Predicting an eclipse using orbital mechanics only"},{"id":"C","text":"Measuring the height of a mountain without studying life"},{"id":"D","text":"Choosing a paint colour"}]'::jsonb,'A',
       'Biology supports agriculture and disease prevention by explaining living organisms and their interactions.'),
      (u1,3,'The scientific method','Observation, question, hypothesis, prediction, investigation, analysis, conclusion and communication.',
       'A scientific investigation begins with careful observation. An investigator asks a focused question, proposes a testable hypothesis, and predicts what should happen if the hypothesis is useful. A fair investigation changes one main factor while keeping relevant conditions consistent, measures results carefully, analyses evidence, draws a conclusion and communicates the method and findings so others can evaluate them.',
       'Outline the stages of scientific inquiry; distinguish a hypothesis from a conclusion; recognize fair testing.',
       'What makes a hypothesis scientific?','It is a proposed explanation that can be tested with evidence.',
       'Example: “If seedlings receive more light, then their average growth may increase” is testable when light is measured and other conditions are controlled.',
       'A student changes both water and light for one group of plants. What is the main weakness?',
       '[{"id":"A","text":"The investigation has no living organisms"},{"id":"B","text":"Two factors changed, so their separate effects are unclear"},{"id":"C","text":"The student made an observation"},{"id":"D","text":"The results can never be recorded"}]'::jsonb,'B',
       'Changing two factors together makes it difficult to determine which factor caused any difference.'),
      (u1,4,'Biologist’s laboratory tools','Common equipment for observing, measuring, holding and investigating specimens.',
       'Laboratory tools are selected according to the task. A beaker holds or mixes liquids; a measuring cylinder measures liquid volume; a balance measures mass; a thermometer measures temperature; a test tube holds small samples; a dropper transfers small amounts of liquid; forceps handle small objects; and a hand lens helps observe details. Tools must be used for their intended purpose and handled carefully.',
       'Match common laboratory tools with their functions; select suitable equipment for a task.',
       'Which instrument is designed to measure liquid volume?','A measuring cylinder.',
       'Do not confuse mass, volume and temperature: they require different instruments.',
       'Which tool is most suitable for measuring the mass of a sample?',
       '[{"id":"A","text":"Thermometer"},{"id":"B","text":"Balance"},{"id":"C","text":"Dropper"},{"id":"D","text":"Hand lens"}]'::jsonb,'B',
       'A balance measures mass. A thermometer measures temperature; a dropper transfers liquid.'),
      (u1,5,'Field tools and observations','Equipment used by biologists when studying organisms and environments outdoors.',
       'Field biology involves observing organisms in their natural surroundings. A field notebook records observations; a quadrat helps estimate the abundance of plants or slow-moving organisms in a defined area; a transect helps record changes along a line or gradient; binoculars support distant observation; and a GPS receiver can record location. Field observations should include date, place, method and relevant conditions.',
       'Identify field tools; explain how quadrats and transects support ecological sampling; record observations clearly.',
       'Why use a quadrat when studying vegetation?','It provides a defined sample area for estimating plant abundance or frequency.',
       'A quadrat samples a small part of a habitat. Repeating samples in suitable locations improves representativeness.',
       'A biologist wants to compare plant distribution from a riverbank toward a dry hillside. Which method is especially useful?',
       '[{"id":"A","text":"Transect"},{"id":"B","text":"Thermometer only"},{"id":"C","text":"Balance"},{"id":"D","text":"Test tube"}]'::jsonb,'A',
       'A transect records changes along a line across an environmental gradient.'),
      (u1,6,'The light microscope: parts and functions','Magnification, resolution, and the main parts of a compound light microscope.',
       'A light microscope uses visible light and lenses to make small specimens appear larger. The eyepiece lens is viewed through; objective lenses provide different magnifications; the revolving nosepiece holds objectives; the stage supports the slide; the light source or mirror illuminates it; the diaphragm controls light; and the coarse and fine adjustment knobs bring the image into focus. Total magnification is found by multiplying eyepiece magnification by objective magnification.',
       'Name major microscope parts and functions; calculate total magnification.',
       'An eyepiece is 10× and the objective is 40×. What is total magnification?','400× (10 multiplied by 40).',
       'Magnification makes an image larger; resolution is the ability to distinguish close details.',
       'A microscope has a 10× eyepiece and a 10× objective. What is its total magnification?',
       '[{"id":"A","text":"20×"},{"id":"B","text":"100×"},{"id":"C","text":"10×"},{"id":"D","text":"1000×"}]'::jsonb,'B',
       'Total magnification = eyepiece × objective = 10 × 10 = 100×.'),
      (u1,7,'Using a microscope safely','Preparing a slide, focusing in the correct order, and caring for the microscope.',
       'Carry a microscope with two hands, one supporting the arm and the other the base. Place it on a stable surface. Begin with the lowest-power objective, secure the slide, centre the specimen and use the coarse focus carefully. Once the image is visible, sharpen it with fine focus. At high power, use fine focus rather than forcing the coarse adjustment. Clean lenses only with lens paper and return the microscope safely after use.',
       'Describe safe microscope handling; follow a logical focusing sequence; care for optical parts.',
       'Why begin focusing with the low-power objective?','It gives a wider field of view and makes locating the specimen easier.',
       'Never touch glass lenses with fingers or force adjustment knobs.',
       'Which focusing practice is safest at high magnification?',
       '[{"id":"A","text":"Turn the coarse knob rapidly"},{"id":"B","text":"Use the fine adjustment carefully"},{"id":"C","text":"Push the slide with the objective lens"},{"id":"D","text":"Tilt the microscope while viewing"}]'::jsonb,'B',
       'Fine adjustment allows careful focusing and reduces the risk of the objective striking the slide.'),
      (u1,8,'General laboratory safety','Recognizing hazards, following instructions, using protective equipment, and responding responsibly.',
       'Before practical work, read instructions and identify possible hazards. Wear suitable protective equipment when instructed, tie back loose clothing or hair, keep workspaces clear, never taste laboratory materials, and do not smell substances directly. Report spills, breakages and injuries immediately to the teacher. Do not perform an experiment without permission, and wash hands after practical work. Safety rules protect everyone and the learning environment.',
       'State essential laboratory safety rules; identify safe responses to common hazards.',
       'What should a student do after noticing broken glass?','Keep away and inform the teacher; do not pick it up with bare hands.',
       'Safety is part of good scientific practice, not an optional extra.',
       'Which action follows good laboratory safety?',
       '[{"id":"A","text":"Taste an unknown sample"},{"id":"B","text":"Report a spill to the teacher"},{"id":"C","text":"Run between laboratory benches"},{"id":"D","text":"Mix chemicals without instructions"}]'::jsonb,'B',
       'Report spills and hazards to the teacher and follow the school’s safe cleanup procedure.'),
      (u2,1,'Characteristics of living things','Cellular organization, metabolism, growth, response, reproduction, homeostasis and adaptation.',
       'Living organisms share a set of characteristics. They are made of one or more cells, use energy through metabolism, grow and develop, respond to stimuli, regulate internal conditions (homeostasis), reproduce as a species, and populations can adapt over generations. No single feature should be used alone in every situation; scientists consider the pattern of characteristics together.',
       'Describe common characteristics of life; distinguish living organisms from non-living things using evidence.',
       'What is homeostasis?','The regulation of internal conditions within limits that support life.',
       'A flame may grow and use energy, but it is not made of cells and does not reproduce biologically. Use several characteristics together.',
       'Which feature is shared by all cellular living organisms?',
       '[{"id":"A","text":"They are made of one or more cells"},{"id":"B","text":"They all move from place to place"},{"id":"C","text":"They all make their own food"},{"id":"D","text":"They all have many cells"}]'::jsonb,'A',
       'All organisms are cellular, but some are unicellular and others multicellular.'),
      (u2,2,'Taxonomy and principles of classification','Taxonomy, grouping by shared features, and evidence-based classification.',
       'Taxonomy is the branch of biology concerned with identifying, naming and classifying organisms. Classification organizes biodiversity into groups so similarities and differences can be studied. Biologists compare observable structures and other evidence, including development and molecular information. Useful groupings reflect shared characteristics and evolutionary relationships rather than superficial resemblance alone.',
       'Define taxonomy; explain why organisms are classified; identify evidence used in grouping.',
       'Why is classification useful?','It organizes the diversity of organisms and helps people identify, compare and study them.',
       'Two organisms may look alike because they live in similar environments; classification uses multiple lines of evidence.',
       'Taxonomy mainly deals with which activities?',
       '[{"id":"A","text":"Identifying, naming and classifying organisms"},{"id":"B","text":"Measuring rainfall only"},{"id":"C","text":"Studying planets"},{"id":"D","text":"Manufacturing laboratory glass"}]'::jsonb,'A',
       'Taxonomy focuses on identification, naming and classification of organisms.'),
      (u2,3,'Taxonomic hierarchy','The nested ranks from broad groups to increasingly specific groups.',
       'A taxonomic hierarchy arranges organisms in nested ranks. The commonly taught sequence from broad to specific is kingdom, phylum (called division in many plant classifications), class, order, family, genus and species. As we move toward species, groups become more specific and their members generally share more characteristics. A species is the basic unit in this traditional hierarchy.',
       'List the main taxonomic ranks in order; explain how specificity changes down the hierarchy.',
       'Which rank is more specific: family or genus?','Genus is more specific than family.',
       'Memory sequence: Kingdom → Phylum → Class → Order → Family → Genus → Species.',
       'Which sequence moves from broadest to most specific?',
       '[{"id":"A","text":"Species, genus, family, order"},{"id":"B","text":"Kingdom, phylum, class, order"},{"id":"C","text":"Genus, kingdom, species, family"},{"id":"D","text":"Family, kingdom, class, species"}]'::jsonb,'B',
       'Kingdom is broader than phylum, which is broader than class and order.'),
      (u2,4,'Why classification matters','Communication, identification, biodiversity study and understanding relationships.',
       'Classification gives scientists and learners a shared way to organize organisms. It helps identify unknown organisms, compare related groups, communicate without relying on local names, study biodiversity and understand patterns of relationship. It is especially useful because common names can differ between languages and regions, and one organism may have several local names.',
       'Explain practical benefits of classification; connect scientific naming to clear communication.',
       'Why can common names cause confusion?','The same species may have different common names in different places or languages.',
       'A standardized classification system makes scientific communication more precise.',
       'Which is a major benefit of biological classification?',
       '[{"id":"A","text":"It removes biodiversity"},{"id":"B","text":"It provides an organized way to identify and compare organisms"},{"id":"C","text":"It makes every organism identical"},{"id":"D","text":"It replaces observation"}]'::jsonb,'B',
       'Classification organizes biodiversity and supports identification and comparison.'),
      (u2,5,'Linnaean binomial nomenclature','Scientific names with two parts: genus and specific epithet.',
       'The Linnaean naming system gives each species a two-part scientific name. The first word is the genus and begins with a capital letter; the second is the specific epithet and begins with a lowercase letter. When typed, the two words are italicized; when handwritten, they are usually underlined separately. Scientific names are used internationally and reduce confusion caused by different common names.',
       'Explain binomial nomenclature; recognize correct formatting of a scientific name.',
       'What are the two parts of a binomial scientific name?','The genus name and the specific epithet.',
       'Example format: Homo sapiens. Genus starts with a capital; the second word is lowercase; both are italicized in print.',
       'Which is correctly formatted as a scientific name?',
       '[{"id":"A","text":"homo Sapiens"},{"id":"B","text":"Homo sapiens"},{"id":"C","text":"HOMO SAPIENS"},{"id":"D","text":"Homo Sapiens"}]'::jsonb,'B',
       'The genus begins with a capital letter and the specific epithet is lowercase.'),
      (u2,6,'Ethiopian biodiversity examples','Recognizing examples of Ethiopian plants and animals as part of biological diversity.',
       'Ethiopia contains varied habitats, from highlands and forests to wetlands and drylands. Its biodiversity includes endemic species—organisms naturally restricted to a particular geographic area. Examples commonly associated with Ethiopia include the Ethiopian wolf, Walia ibex and gelada, as well as distinctive plants such as the Ethiopian banana (enset). Studying local species helps connect classification with conservation and habitat protection.',
       'Explain endemism; recognize selected Ethiopian species; relate biodiversity to conservation.',
       'What does endemic mean?','Naturally found in a particular geographic area and nowhere else in the wild.',
       'Local biodiversity is part of national natural heritage and may need habitat protection.',
       'An endemic species is one that:',
       '[{"id":"A","text":"Lives naturally everywhere in the world"},{"id":"B","text":"Is naturally restricted to a particular region"},{"id":"C","text":"Can live only in a laboratory"},{"id":"D","text":"Has no scientific name"}]'::jsonb,'B',
       'Endemic species have a naturally restricted geographic distribution.'),
      (u2,7,'The five-kingdom overview','Broad comparison of Monera, Protista, Fungi, Plantae and Animalia.',
       'A traditional five-kingdom model groups organisms into Monera, Protista, Fungi, Plantae and Animalia. The groups are distinguished using cell type, number of cells, cell organization and how organisms obtain nutrients. Monera includes prokaryotic organisms; Protista is a varied group of mostly simple eukaryotes; fungi absorb nutrients; plants generally photosynthesize; and animals obtain nutrients by ingestion. Modern classification has additional domains and revisions, but the five-kingdom model remains useful for introductory comparison.',
       'Name the five kingdoms; compare broad cell and nutrition features; recognize that classification models can change with evidence.',
       'Which kingdom includes organisms with prokaryotic cells in the traditional five-kingdom model?','Monera.',
       'Do not confuse nutrition methods: plants typically photosynthesize, fungi absorb, and animals ingest food.',
       'Which kingdom is generally characterized by absorbing nutrients from its surroundings?',
       '[{"id":"A","text":"Fungi"},{"id":"B","text":"Animalia"},{"id":"C","text":"Plantae"},{"id":"D","text":"Monera"}]'::jsonb,'A',
       'Fungi obtain nutrients by absorption, unlike animals which ingest food.'),
      (u2,8,'Kingdom Monera: introduction','Prokaryotic cell organization and broad features of bacteria and related organisms.',
       'In the traditional five-kingdom system, Monera contains prokaryotic organisms. Prokaryotic cells do not have a membrane-bound nucleus; their genetic material is located in a region of the cell. Most are unicellular, and many have a cell wall. Bacteria occur in soil, water, air and living organisms. Some are useful in decomposition, food production and nutrient cycling, while others can cause disease. The next textbook pages continue the study of the other kingdoms; this course segment stops at printed page 30.',
       'Describe the defining prokaryotic feature; recognize the broad diversity and ecological roles of bacteria.',
       'What distinguishes a prokaryotic cell from a eukaryotic cell?','A prokaryotic cell lacks a membrane-bound nucleus.',
       'Bacteria are not all harmful: many contribute to decomposition and ecosystem nutrient cycles.',
       'Which statement best describes a prokaryotic cell?',
       '[{"id":"A","text":"It always has a large membrane-bound nucleus"},{"id":"B","text":"It lacks a membrane-bound nucleus"},{"id":"C","text":"It is always part of a multicellular animal"},{"id":"D","text":"It cannot contain genetic material"}]'::jsonb,'B',
       'Prokaryotic cells have no membrane-bound nucleus; their genetic material is in the cell interior.'
    )) AS lessons(unit_id,seq,topic_title,topic_desc,lesson_text,objectives,recall_q,recall_a,tip,q_prompt,q_options,q_answer,q_explain)
  LOOP
    t := gen_random_uuid();
    l := gen_random_uuid();
    INSERT INTO public.learn_topics
      (id,unit_id,title,description,sequence_number,source_reference,status)
    VALUES
      (t,rec.unit_id,rec.topic_title,rec.topic_desc,rec.seq,
       CASE WHEN rec.unit_id=u1 THEN 'Biology Grade 9 (2023), Unit 1, printed pp. 1–18'
            ELSE 'Biology Grade 9 (2023), Unit 2, printed pp. 19–30' END,'draft')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.learn_lessons
      (id,topic_id,title,sequence_number,learning_objectives,estimated_minutes,content,source_reference,status)
    VALUES
      (l,t,rec.topic_title,1,ARRAY[rec.objectives],6,
       jsonb_build_object(
         'schemaVersion',2,'format','blocks',
         'blocks',jsonb_build_array(
           jsonb_build_object('type','heading','text','Learn the idea'),
           jsonb_build_object('type','paragraph','text',rec.lesson_text),
           jsonb_build_object('type','callout','text','Key question: '||rec.recall_q||' Answer: '||rec.recall_a),
           jsonb_build_object('type','callout','text',rec.tip),
           jsonb_build_object('type','question','prompt',rec.q_prompt,'options',rec.q_options,'answerKey',rec.q_answer,'hint','Review the key idea above, then choose the best answer.','explanation',rec.q_explain)
         ),
         'sourceEdition','FDRE Ministry of Education, Biology Student Textbook Grade 9, 2023',
         'coverage','Through printed page 30; original instructional adaptation'
       ),
       CASE WHEN rec.unit_id=u1 THEN 'Adapted from Biology Grade 9 (2023), Unit 1, printed pp. 1–18.'
            ELSE 'Adapted from Biology Grade 9 (2023), Unit 2, printed pp. 19–30.' END,
       'draft')
    ON CONFLICT (id) DO NOTHING;
  END LOOP;
  END IF;
END;
$$;

COMMIT;
