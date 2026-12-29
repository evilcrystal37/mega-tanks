# Game design patterns for embedding early reading (phonics, syllables, sight words) in an entertainment sandbox for a 5-year-old pre-reader

Context for the report writer: the target game is a browser sandbox. The child places monsters (Verity, Slenderman, Siren Head), animals (cow, dog, whale) and blocks, then plays a hero who survives day/night zombie waves. Names are already spoken by the browser's speech synthesis when an item is picked. The goal is to put reading practice inside play, not in quizzes.

## 1. Stealth learning / intrinsic integration: why the reading must live inside the core mechanic

### Takeaway
The strongest controlled evidence (Habgood & Ainsworth 2011) shows that putting the learning content inside the core game mechanic produced more learning under fixed time and over 7 times more voluntary play than the same content delivered as quizzes between levels. For this game, reading should be the way you summon, build, or fight, not a pop-up question after a wave.

### Cited Findings
- Full citation: Habgood, M. P. J. & Ainsworth, S. E. (2011). "Motivating Children to Learn Effectively: Exploring the Value of Intrinsic Integration in Educational Games." *Journal of the Learning Sciences* 20(2), 169–206. DOI 10.1080/10508406.2010.508029 — [ERIC record](https://eric.ed.gov/?id=EJ922627); [author PDF (Sheffield Hallam)](https://shura.shu.ac.uk/3556/1/Habgood_Ainsworth_final.pdf); [PDF mirror (Illinois)](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- The paper criticises educational software that uses games "as a sugar coating for learning content", that is, as extrinsic motivation — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- Their definition has two parts. (1) Intrinsically integrated games "deliver learning material through the parts of the game that are the most fun to play, riding on the back of the flow experience ... and not interrupting or diminishing its impact." (2) They "embody the learning material within the structure of the gaming world and the player's interactions with it, providing an external representation of the learning content that is explored through the core mechanics of the gameplay." — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- The game was Zombie Division (maths, division) for 7–11-year-olds. In the intrinsic version, the maths was the combat (you attack skeletons with the right divisor). In the extrinsic version, combat had no maths and the same content came back as a multiple-choice quiz at the end of each level. The control version had no maths — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- Study 1: 58 children played for 2 hours. The intrinsic version produced greater learning gains than both the extrinsic and control versions — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- Study 2: 16 children had a free choice of version. They spent 75.7 min (SD 35.5) on the intrinsic version against 10.28 min (SD 10.28) on the extrinsic one, "more than 7 times longer" (t(15) = 7.38, p < .001, r = .89) — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- In interviews, children called the extrinsic (quiz) version "slower and less fun" and also "too easy". One child said the intrinsic game was "like mixing paint ... the maths in the game with the fun ... you don't really think you're doing that much." — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)
- The authors also say game performance did not predict learning gains. Children with all levels of skill learned from the game, and the intrinsic version may have encouraged better learning strategies — [Habgood & Ainsworth 2011 (search summary of paper)](https://eric.ed.gov/?id=EJ922627)

### Inferences
- Caveat: the evidence comes from maths with 7–11-year-olds, not reading with 5-year-olds. The principle transfers as a design rule, not as a proven effect size.
- Concrete patterns for this game (each tied to a skill):
  - **Sound-spell summoning (blending).** To spawn a decodable creature (cat, dog, pig, hen, bug, fox), the hero taps 2–3 "sound stones". Each plays one sound (/d/ /o/ /g/), then they slide together and the full word is spoken ("dddooog → dog"). The creature appears. Reading *is* the spawn action.
  - **Zombie weak-spot words (segmenting / Elkonin boxes).** A zombie's armour shows 3 boxes. The hero "pops" one box per sound as the game says the word slowly. This mirrors Zombie Division, where the maths was the attack.
  - **Syllable stomp (syllable segmentation).** A big monster (Ver-i-ty, Si-ren Head) moves one step per beat. The child taps once per syllable to make it walk or attack.
  - **Day-time word signposts (sight words).** Doors, chests and cave entrances carry one sight word ("go", "up", "look"), which is always spoken when touched and triggers that action. The word is used, not tested.
- The extrinsic trap to avoid: a "Spell this to continue" screen between night waves is exactly the extrinsic version that children in Study 2 abandoned.

### Gaps
- No controlled study found that tests intrinsic vs extrinsic integration specifically for early reading in 4–6-year-olds.

## 2. Presenting phonics to a pre-reader: continuous sounds, stretchy blending, sound buttons, CVC words, Elkonin boxes, and how GraphoGame / Teach Your Monster to Read progress

### Takeaway
Start with a few letter-sounds, hold continuous sounds while blending ("mmmaaap"), use short CVC words that begin with continuous sounds, and show one box or token per sound. GraphoGame shows a workable, adaptive structure: introduce a small set of sounds, build rime units, add onsets to make words, then demonstrate the whole word. Neither commercial game has strong standalone evidence, so the game should complement, not replace, school phonics.

### Cited Findings
- **Continuous blending.** Reading Rockets recommends holding continuous sounds while blending ("continuous blending"), e.g. stretching "am" as "aaaammmm" before saying the word. It lists Elkonin boxes, manipulatives (coins or tiles) and hand motions as supports — [Reading Rockets: Blending and segmenting games](https://www.readingrockets.org/classroom/classroom-strategies/blending-and-segmenting-games) (seen as a search summary only; full page not fetched)
- **Which sounds first.** Start beginners with continuous sounds such as /f/, /l/, /m/, /n/, /r/, /s/, /v/, /z/ at the start of words, with stop sounds at the end — [Literacy Learn](https://literacylearn.com/blending-sounds-and-words/). A Colorado Department of Education handout also counts vowels, /w/ and /y/ as continuous — [CDE handout](https://www.cde.state.co.us/coloradoliteracy/phonicsblendingsegmentinglabhandout). Sources differ slightly on the exact list.
- **Stop sounds vs continuous sounds.** Stop sounds (b, c, d, g, p, t, k, j) are short bursts that invite an added "uh". Continuous sounds (m, s, f, l) can be held and are easier to blend — [What I Have Learned Teaching](https://whatihavelearnedteaching.com/stop-sounds-vs-continuous-sounds/)
- **"Stretch and shorten" game.** A parent says a word slowly, stretching each sound, and the child says it at normal speed. Then they swap roles. Start with 2-sound words (at, up), move to 3 (map, van), then 4 (mint, club), and drop back to fewer sounds when a word is too hard — [Reading Rockets: Stretch and shorten](https://www.readingrockets.org/topics/early-literacy-development/articles/playing-word-sounds-stretch-and-shorten)
- **Elkonin boxes.** These build phonemic awareness by splitting words into phonemes, one token per sound. They can also support phoneme–grapheme mapping. The main emphasis is segmenting, but they are also used for blending — [Reading Rockets: Elkonin boxes](https://www.readingrockets.org/classroom/classroom-strategies/elkonin-boxes); [Understood.org](https://www.understood.org/en/articles/evidence-based-literacy-strategy-elkonin-sound-boxes)
- For first use of Elkonin boxes, choose 2- or 3-sound words that begin with continuous sounds — [Center for Literacy Improvement (PDF)](https://cli.org/wp-content/uploads/2023/12/Elkonin-Boxes.pdf)
- **GraphoGame structure (English "Rime" version).** It is built on Goswami's rhyme-analogy research and onset-rime units: "divide at the vowel ('s-ing', 'st-ing', 'spr-ing')". It teaches "individual letter-sound correspondences within rhyming families of words" — [GraphoGame EEF Teachers' Handbook, Oct 2018 (Cambridge)](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- GraphoGame has 25 "streams" of 5–9 levels each. Streams 1–5 each start by introducing a subset of single letter sounds. These are combined into 2-letter rime units, then single letters are added in front to make words, "followed by a demonstration of how all the individual sounds/letters come together to make the same word." Streams 6–7 add digraphs and 3-letter rimes — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- GraphoGame core task: after a short spoken introduction, the child clicks the letter, rime or word that matches what they hear. Other tasks have the child build a written word from smaller parts to match a spoken word. Scenes vary (submarine, farmyard, game show, digging for diamonds) — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- **GraphoGame evidence is mixed.** Two small researcher-led studies showed good efficacy, but those children also had school phonics. The large EEF randomised trial found no evidence that GraphoGame improved reading more than teacher-led intervention (both groups gained about 9 months of reading age). The handbook says it is "likely to be most effective when children are also experiencing a rich oral language curriculum" — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf); [NFER/EEF evaluation report](https://www.nfer.ac.uk/media/idlhbicn/graphogame_rime_evaluation_report_and_executive_summary.pdf)
- A 2020 further analysis of the UK trial data found GraphoGame Rime more effective than business-as-usual for phonics knowledge across subgroups. This is a secondary analysis, not the primary outcome — [Frontiers in Education 2020](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2020.00132/pdf)
- **Teach Your Monster to Read.** The developer's explainer, written by University of Roehampton academics, says the game follows systematic synthetic phonics. Children match letters to sounds, and the game models blending (for reading) and segmenting (for spelling), set as challenges in a fictional world. The article gives no detailed sound order and cites no outcome studies — [Teach Your Monster help article](https://help.teachyourmonster.org/en/articles/5736688-how-is-teach-your-monster-to-read-educational)
- The main other evidence for Teach Your Monster is a university-submitted research-impact case study, which is self-reported — [REF 2021 impact case study](https://results2021.ref.ac.uk/impact/7c8d1f47-70f3-45ac-8a99-9f1e9d42f162/pdf)
- **Phonics in general.** The EEF Teaching and Learning Toolkit rates phonics at about +5 months' progress on average — [EEF Phonics toolkit](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/phonics). Early-years literacy approaches average +4 months — [EEF Early Years toolkit](https://educationendowmentfoundation.org.uk/early-years/toolkit/early-literacy-approaches). Programme results vary: an EEF trial of Read Write Inc. found +1 month after two years — [EEF RWI evaluation](https://educationendowmentfoundation.org.uk/news/eef-publishes-independent-evaluation-of-read-write-inc-phonics-and-fresh-start)

### Inferences
- **First creature word set for this game.** Pick CVC words that start with a continuous sound and that fit the game's world: *sun, mud, map, fan, fox, hen, rat, log, net, ram, man, sap*. Then add stop-sound starts the child already loves: *cat, dog, pig, cow (not CVC-regular — see section 6), bug, bat*.
- **Sound buttons.** Show each letter of a target word as a tappable "gem" with a dot under it (the "sound button" idea used in UK classrooms). Tapping the gem plays its sound. Swiping across all the gems plays the stretched blend, then the word. Pair this with the creature appearing so the meaning arrives as the reward.
- **Rime families as "monster families".** Following GraphoGame, a nest that makes "-at" creatures (cat, bat, rat, hat-wearing zombie) lets the child swap only the first sound stone. This practises onset–rime with very little new to learn each time.
- **Small sets, then demonstration.** Introduce 4–6 sounds at a time (GraphoGame introduces "a subset" per stream; s, a, t, p, i, n is the usual UK first set — not verified in these sources), and always end a build with the full spoken word.

### Gaps
- I did not retrieve the exact sound order used by Teach Your Monster to Read; its overview page returned 404.
- The NFER/EEF GraphoGame report PDF was blocked (HTTP 403), so effect sizes from the primary trial are not quoted here.

## 3. Syllable segmentation activities that fit games

### Takeaway
Syllables are the easiest, earliest layer of sound awareness, so they suit a 5-year-old and the game's long monster names. Turn syllables into rhythm: one beat, step, hit or drum per syllable.

### Cited Findings
- Phonological awareness runs on a continuum from large, concrete units (words, syllables) to small, abstract units (phonemes). It is not a strict stage model where one level must be mastered before the next — [PMC figure note](https://pmc.ncbi.nlm.nih.gov/articles/PMC4450148/figure/F1)
- Reading Rockets places syllable segmentation and blending at the centre of the continuum, and rhyming and sentence segmentation at the easier end — [Reading Rockets: Phonological awareness instructional and assessment guidelines](https://www.readingrockets.org/topics/phonological-and-phonemic-awareness/articles/phonological-awareness-instructional-and)
- Phonological skills develop in a predictable progression; the Reading Rockets milestone table is attributed to Moats & Tolman's LETRS materials — [Reading Rockets: Development of phonological skills](https://www.readingrockets.org/topics/developmental-milestones/articles/development-phonological-skills)
- Pufpaff (2009, *Psychology in the Schools*) reports that broader phonological skills are easier and generally acquired before phonemic awareness skills — cited via [Reading Rockets / search summary](https://www.readingrockets.org/topics/developmental-milestones/articles/development-phonological-skills) (original not fetched)

### Inferences
- **Syllable stomp.** Big monsters walk or attack in syllable beats: "Ver-i-ty" = 3 stomps, "Si-ren Head" = 3, "Slen-der-man" = 3, "whale" = 1, "zom-bie" = 2. The child taps along. A correct count makes a power attack. A wrong count just makes a normal attack (no penalty).
- **Drum-to-summon.** The game says a creature's name in chunks with a drum hit per chunk. The child copies the drum pattern to summon it.
- **Syllable building blocks.** Since the game already has blocks, a 3-syllable name can be built as a tower of 3 blocks. Each block speaks its chunk when tapped, and the full name plays when the tower is complete.
- **Use this for the long names.** Syllable work is where "Slenderman", "Siren Head" and "Verity" belong. They are good for clapping but poor for sounding out (see section 6).

### Gaps
- No source found that tests syllable-rhythm mechanics in a digital game for this age.

## 4. Sight words: which ones first and how to get repetition

### Takeaway
Use the Dolch pre-primer list (40 words) as the pool. Pick words the game can *use* as actions (go, up, look, see, run, help, jump, come) and show each one many times, always spoken, always tied to an action.

### Cited Findings
- The Dolch pre-primer list has 40 words, starting: a, and, away, big, blue, can, come, down, find, for, funny, go, help, here, I, in, is, it, jump, little ... — [Wikipedia: Dolch word list](https://www.wikipedia.org/wiki/Dolch_word_list); [ReadWriteThink Dolch list (PDF)](https://readwritethink.org/sites/default/files/resources/lesson_images/lesson301/dolchwordlist.pdf)
- "see", "run" and "me" are also on the pre-primer list; "look" is identified as a pre-primer word — [Leon County Schools pre-primer set (PDF)](https://www.leonschools.net/cms/lib/FL01903265/Centricity/Domain/5361/dolchsightwordspreprimerset.pdf); [Teach Starter](https://www.teachstarter.com/us/learning-area/dolch-sight-words/pre-kindergarten/)
- The Fry list is the other common high-frequency list — [Broward Schools Fry Word Lists (PDF)](https://www.browardschools.com/cms/lib/FL01803656/Centricity/Domain/15952/Fry%20Word%20Lists.pdf)

### Inferences
- **Action words first.** The pre-primer words that can be game verbs or labels: *go, run, jump, up, down, look, see, help, come, away, big, little, red, blue, yellow, I, me*. Use "go" on the start button, "up/down" on ladders and elevators, "jump" on a jump pad, "help" on a hero's call button, "big/little" on a size-changing potion.
- **Repetition by design.** Instead of drilling, place the same 3–5 words everywhere the child already goes many times per session (spawn menu, day/night switch, the hero's action buttons). Every time a word is touched, speak it, then do the action. Add a new word only when the current ones are being tapped on purpose.
- **Decodable sight words.** Some pre-primer words are fully decodable CVC words (*run, big, up, it, in, can, red*). Treat those as phonics words with sound buttons, and keep "whole-word" sight treatment for irregular ones (*the, I, said, come, look*).
- Note: "the" is not on the pre-primer list snippet I saw; it is commonly taught early, but I did not confirm its list level here.

### Gaps
- I could not confirm from the fetched snippets that "up" and "the" are on the Dolch pre-primer list (my belief is that "up" is; check the full list).
- No source found on how many exposures a 5-year-old needs to learn a sight word in a game.

## 5. Feedback design for 4–6-year-olds: errorless learning, no punishing failure, audio-first, short sessions, parent co-play

### Takeaway
The one game with documented design detail (GraphoGame) guides the child to the correct answer straight away after an error, adapts difficulty, and is introduced by speech. Its designers stress that it works best alongside rich spoken language at home or school, which supports parent co-play. I found little direct research on feedback design for this age in the time available.

### Cited Findings
- GraphoGame: "If an inaccurate response to an item is given, the game immediately guides the player to a correct answer, and in this way adapts to the player's learning level." It sets practice and progression "in accordance with individual ability" — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- GraphoGame gates progress by a success threshold, but lets the child move on after 3 tries at a level, so a child is not stuck forever — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- Every GraphoGame task begins with a short spoken introduction (audio-first) — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- GraphoGame's parent/teacher dashboard has alerts for low play frequency or high error rates, and offers a child-friendly "Paper Map" level picker for unsupervised play — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- GraphoGame is "likely to be most effective when children are also experiencing a rich oral language curriculum" — [GraphoGame Handbook](https://www.cne.psychol.cam.ac.uk/files/graphogame_eef_teachers_handbookoct2018.pdf)
- Reading Rockets' stretch-and-shorten game is a parent–child turn-taking game: the child also stretches words for the parent to guess, and the advice is to keep it playful and drop to easier words when needed — [Reading Rockets](https://www.readingrockets.org/topics/early-literacy-development/articles/playing-word-sounds-stretch-and-shorten)
- Habgood & Ainsworth found that children saw "ease" as a positive in the intrinsic game and as "too easy" (negative) in the quiz version, which suggests perceived challenge matters — [Habgood & Ainsworth 2011](https://tca2.education.illinois.edu/docs/librariesprovider23/default-document-library/j-of-the-learning-sc-2011-habgood.pdf?sfvrsn=c838d23d_2)

### Inferences
- **No fail state on reading.** A wrong sound pick should never cost a life or let zombies win. Instead, the correct stone glows and the full blend plays again ("guide to correct answer"), and the creature still spawns. The reward for getting it right first time can be a bonus (shiny/golden creature), not avoiding a penalty.
- **Audio-first everything.** Any text on screen must be tappable and speak itself. Instructions are spoken, never only written.
- **Short reading moments, long play.** Keep each reading action to a few seconds inside normal play; do not batch them.
- **Parent co-play hooks.** A "Grown-up mode" button that shows which words and sounds the child has used, plus a two-player "you stretch, I guess" mode where the parent says a stretched word and the child picks the creature.

### Gaps
- No peer-reviewed source fetched on errorless learning in early literacy apps, optimal session length for 5-year-olds, or effects of parent co-play with literacy games. These are design inferences, not cited findings.

## 6. Pitfalls: letter names vs sounds, irregular/long names as reading targets, undecodable text, and synthetic speech mispronouncing phonemes

### Takeaway
Teach letter *sounds*, not letter names, and say them "pure" (no added "uh"). Do not use names like "Slenderman", "Siren Head", "Verity", "cow" or "whale" as sound-out targets; use them for listening and syllable games. Browser speech synthesis cannot be trusted to say isolated phonemes, so record the ~40 sounds as audio files.

### Cited Findings
- **Added "uh" (schwa) breaks blending.** Saying "cuh-a-tuh" turns "cat" into "cuatuh"; the extra vowel makes blending harder. Stop sounds (b, c, d, g, p, t, k, j) are most at risk — [Monster Phonics: The importance of pure sounds](https://monsterphonics.com/the-importance-of-pure-sounds-in-phonics/); [Twinkl: Pure sound](https://www.twinkl.com/teaching-wiki/pure-sound); [What I Have Learned Teaching](https://whatihavelearnedteaching.com/stop-sounds-vs-continuous-sounds/)
- Practical fix: say /c/ as if you are starting "cat" but stop right after the /c/ — [Bug Club guide, via search summary](https://hennock-cp.eschools.co.uk/storage/secure_download/RXlpMWtOeUNnelR4ZnlndW1CU3Evdz09)
- A phoneme-pronunciation guide linked to David Kilpatrick's materials gives US-accent guidance for saying each phoneme in isolation and advises teaching q as "qu", not alone — [Utah State University: A guide to pronouncing phonemes in isolation (PDF)](https://cehs.usu.edu/teal/centers-and-labs/literacy-clinic/files/kilpatrick-resources/a-guide-to-pronouncing-phonemes-in-isolation-us-accent-2021.pdf)
- **Web Speech API does not define how letters or sounds are voiced.** Output depends on the browser's synthesis engine. Speaking a single letter usually gives the letter *name* — [W3C public-speech-api list, Dominic Mazzoni (Google), 2013](https://lists.w3.org/Archives/Public/public-speech-api/2013Aug/0001.html)
- **SSML in browsers.** W3C's pronunciation gap analysis says there is "no standardized (and supported) method" for inlining SSML in HTML, and that browser support could be slow or non-existent. Any SSML handling in `speechSynthesis` depends on the underlying engine — [W3C Pronunciation Gap Analysis](https://www.w3.org/TR/pronunciation-gap-analysis/); [W3C Pronunciation Use Cases](https://www.w3.org/TR/pronunciation-use-cases)
- SSML `<phoneme>` works in cloud TTS services (e.g. Azure), where Microsoft also advises always providing a readable fallback — [Microsoft Learn: Pronunciation with SSML](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-synthesis-markup-pronunciation)
- **Respelling tricks are unreliable.** In a different TTS tool, respelling a short /a/ as "Ahh" did not work and "Ay" was read as the letter name — [Articulate community thread](https://community.articulate.com/discussions/articulate-storyline/how-to-get-text-to-speech-to-pronounce-phonetics-and-all-the-individual-letters-sounds) (not Web Speech API; treat as a hint only)
- MDN's guide covers using `speechSynthesis` / `SpeechSynthesisUtterance` (rate, pitch, voice) — [MDN: Using the Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) (URL from search; page not fetched)

### Inferences
- **Recorded phonemes are the reliable path.** Record about 40 pure sounds once (a parent's voice is fine and may increase engagement) as short audio files and play them with `HTMLAudioElement` or Web Audio. Keep speech synthesis for whole words and names, which it handles well.
- **If synthesis must be used for a sound,** say it *inside a word* ("/s/ as in sun") or as a held continuous string ("sssss", "mmmm") and test each sound per browser and voice. Never use it for stop sounds alone (/b/, /t/), where it will say a letter name or add a vowel.
- **Name-target rules.** Monster/animal names stay as spoken labels and syllable-clap targets. Only regular CVC words become sound-out targets. Examples of why: "cow" and "whale" use vowel spellings (ow, a_e, wh) taught much later; "Slenderman" has a consonant cluster plus 3 syllables; "Siren Head" has an irregular "ea"; "Verity" has an r-controlled vowel and a final "y" saying /ee/.
- **Text the child cannot decode** should either be hidden, or always speak itself when tapped, so on-screen words never become noise the child learns to ignore.
- **Letter names.** Avoid showing an "A–Z" alphabet that speaks letter names in the same place as phonics stones; it will teach the child that "c" says "see".

### Gaps
- I found no source that systematically tested which browsers/voices can say isolated phonemes via `speechSynthesis`; this needs a hands-on test on the child's actual device.
- No authoritative research source was found on letter-name vs letter-sound teaching order; the pitfall guidance here comes from teacher-practice sources.
