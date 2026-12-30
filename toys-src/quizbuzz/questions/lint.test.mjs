import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dated, giveaways, mirrors, sameFact, split } from './lint.mjs'

const q = (id, question, answer, d = 2) => ({ id, question, answer, wrong: ['x', 'y', 'z'], d })

test('a question whose wording contains another question\'s answer is a giveaway', () => {
  const set = [q('a', 'In which city was the Titanic built?', 'Belfast'), q('b', 'Which Belfast shipyard built the Titanic?', 'Harland & Wolff'), q('c', 'How many funnels did she have?', 'Four')]
  assert.deepEqual(giveaways(set), [{ gives: 'b', away: 'a', answer: 'Belfast' }])
})

test('short and numeric answers are matched as whole words only', () => {
  const set = [q('a', 'How many funnels?', 'Four'), q('b', 'Which fourteen-year-old survived?', 'Nobody'), q('c', 'In which year did she sink?', '1912'), q('d', 'In which month of 1912 did she sail?', 'April')]
  assert.deepEqual(giveaways(set), [{ gives: 'd', away: 'c', answer: '1912' }])
})

test('a question that mirrors one elsewhere in the bank is a near-duplicate', () => {
  const set = [q('ti-36', 'Who played Jack in the 1997 film Titanic?', 'Leonardo DiCaprio')]
  const bank = [{ id: 'film-1', question: 'What is Leonardo DiCaprio’s character called in Titanic?', answer: 'Jack Dawson' }, { id: 'film-2', question: 'Who directed Jaws?', answer: 'Steven Spielberg' }]
  assert.deepEqual(mirrors(set, bank), [{ id: 'ti-36', other: 'film-1' }])
})

test('difficulty split is reported as percentages of easy, medium and hard', () => {
  assert.deepEqual(split([q('a', '', '', 1), q('b', '', '', 2), q('c', '', '', 2), q('d', '', '', 3)]), [25, 50, 25])
})

test('present-tense facts about people are flagged as likely to date', () => {
  const set = [q('a', 'Lisa Rinna is married to which actor?', 'Harry Hamlin'), q('b', 'Who hosts the reunion shows?', 'Andy Cohen'), q('c', 'Which actor did Lisa Rinna marry in 1997?', 'Harry Hamlin'), q('d', 'What is the capital of France?', 'Paris')]
  assert.deepEqual(dated(set), ['a', 'b'])
})

test('a question worded exactly like one elsewhere in the bank is a near-duplicate, since the build keeps only one', () => {
  const set = [q('na-50', 'Conkers are the seeds of which tree?', 'Horse chestnut')]
  const bank = [{ id: 'sci#20', question: 'conkers are the seeds of which tree? ', answer: 'Horse chestnut' }]
  assert.deepEqual(mirrors(set, bank), [{ id: 'na-50', other: 'sci#20' }])
})

test('two questions with the same answer and shared wording are reported as the same fact', () => {
  const bank = [
    { id: 'geo#168', question: 'At which Welsh castle was Prince Charles\'s 1969 investiture held?', answer: 'Caernarfon' },
    { id: 'hist#152', question: 'At which Welsh castle was Prince Charles invested as Prince of Wales in 1969?', answer: 'Caernarfon' },
    { id: 'sci#144', question: 'Which is the tallest animal in the world?', answer: 'Giraffe' },
    { id: 'an-11', question: 'Which animal is the tallest?', answer: 'A giraffe' },
    { id: 'geo#2', question: 'Which city is the capital of England?', answer: 'London' },
    { id: 'hist#9', question: 'The Great Fire of 1666 struck which city?', answer: 'London' },
  ]
  assert.deepEqual(sameFact(bank), [{ a: 'geo#168', b: 'hist#152', answer: 'Caernarfon' }, { a: 'sci#144', b: 'an-11', answer: 'Giraffe' }])
})
