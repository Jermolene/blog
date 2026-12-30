# Brief: a themed question set for Quizbuzz

Quizbuzz is a Buzz!-style family quiz played at Christmas in the UK, on a projected iPad with a buzzer on everyone's phone. A themed set is one category the players can tick in the lobby, on its own or mixed with others. Examples already in `questions/themes/`: `alan-partridge.json` and `kids-tv.json`. Read one first.

## Writing
- Write ORIGINAL questions; don't copy from quiz books or quiz websites.
- British English spelling and a British frame of reference, unless the subject is American (then American names for things in the show are fine, but the question itself is British English).
- Audience: British adults, mostly over 40, unless your brief says otherwise.
- **No sport.** No questions about sport or sportspeople at all, even in passing.
- Exactly four options, exactly one right. Distractors plausible but unambiguously wrong. No "all of the above", no "Which of these is NOT", no trick wording, no matters of opinion.
- Every question must stand alone: questions are drawn at random, so never refer to "the previous question" or "the same episode".
- Short: questions ideally under 18 words (max 25); options ideally 1–4 words (max 6). Don't make the right answer the longest option.
- Avoid facts likely to change or that depend on recent events; put dates in the question if a fact is dated.
- Nothing grim, crude or offensive (a family plays it; for an adult sitcom, keep to what would be fine to read out with children in the room).
- Difficulty `d`: 1 (most of the room would get it), 2 (about half), 3 (one or two would know). Aim for roughly 35% / 45% / 20%.
- Split the set into 2–4 `subcategory` values that mean something to players (eras, series, topics). They show as "Category · Subcategory" when the set is played alone.
- No duplicates within the set, and none with the files your brief lists.
- No giveaways. A set is often played on its own, and a long game asks most of it, so one question's wording must never contain another question's answer ("Which Belfast shipyard…" answers "In which city was she built?"). Leave the detail out, or ask about something else.
- Don't ask the same fact from the other end as a question elsewhere in the bank ("Who played Jack?" against "What is DiCaprio's character called?").

## Checking
Every question must be checked against a source by web search before it goes in: the right answer is right, and every distractor is wrong. Prefer Wikipedia, official sites, BBC, the British Comedy Guide, reputable press. If a fact can't be confirmed, drop the question or rewrite it around what you could confirm. Fewer, solid questions beat more, shaky ones.

## Output
1. `questions/themes/<file>.json`:
```json
{"code": "<code>", "category": "<Display name>", "questions": [
  {"id": "<prefix>-01", "subcategory": "…", "question": "…?", "answer": "…", "wrong": ["…", "…", "…"], "d": 2}
]}
```
`answer` is the right option and `wrong` the three distractors (the game shuffles them). Indent with 2 spaces, UTF-8 (use real ’ “ ” é etc. or plain ASCII quotes consistently).

2. `questions/themes/<file>.log.md`: one line per question: id, the fact checked, and the source URL. Then a list of anything you dropped and why.

## Set review
A fact-check looks at one question at a time, so it cannot see problems between questions. Before the set goes in, run `node questions/lint.mjs questions/themes/<file>.json` and read every line it prints:
- **giveaway**: reword one of the pair, unless the answer was already obvious from the question's own options.
- **near-duplicate**: replace the question.
- **easy/medium/hard**: if the split is well off 35/45/20, write more of what is short rather than relabelling.
- **may date**: put a year in the question or use the past tense.

Note in the log what you changed and anything you left flagged, with the reason.

Validate with `python3 -c "import json;d=json.load(open('PATH'));print(len(d['questions']))"`.
