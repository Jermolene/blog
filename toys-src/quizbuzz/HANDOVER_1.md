# Handover: Alan Partridge questions for QuizBuzz

## Goal
Add support for question categories to QuizBuzz, and add "Alan Partridge" as the first new category, using the 46 questions in `alan-partridge.json`.

Work out how to fit categories into QuizBuzz's existing question pipeline and game flow (picking a category, mixing categories, and so on). This handover only supplies the questions.

## The file
`alan-partridge.json`:

```json
{
  "category": "Alan Partridge",
  "questions": [
    {
      "id": "ap-01",
      "subcategory": "On Air",
      "question": "…",
      "answer": "…",
      "wrong": ["…", "…", "…"],
      "hint": "…",
      "explanation": "…",
      "verified": false
    }
  ]
}
```

- `answer` is the correct option. `wrong` holds three distractors. Shuffle the options when displaying them.
- `subcategory` splits the set by era. Use it or drop it:
  - On Air (6): On the Hour, the radio years
  - Chat Show (7): Knowing Me Knowing You
  - Travel Tavern (20): I'm Alan Partridge
  - The Comeback (13): Mid Morning Matters, Alpha Papa, This Time, the books
- `hint` and `explanation` are optional extras. Map or drop them to suit QuizBuzz's schema.
- `verified: false` appears on only 3 questions. Before shipping, run these through QuizBuzz's normal fact-check pass:
  - On the Hour as his first appearance
  - Toblerone in the Dundee breakdown line
  - Wings as "the band the Beatles could have been"

  The rest were checked against Wikipedia, the Partridge Wiki, Chortle and TV Tropes in November 2026.

## Notes
- British spelling and culture throughout, pitched at 40+ adults.
- "Which of these is NOT…" (ap-17) and "In the same pitch…" (ap-16, which follows the Monkey Tennis question) depend on context. If questions are drawn at random, reword ap-16 so it stands alone, for example: "Who was going to join Alan on his proposed arm wrestling show?"
- A few hints are only fun for people who know the trivia. One example is the Gibbons brothers' hint, "A primate surname". These are fine to cut.
