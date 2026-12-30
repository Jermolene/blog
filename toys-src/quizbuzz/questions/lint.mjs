#!/usr/bin/env node
// Set-level checks that a fact-check of each question on its own cannot make:
//   node questions/lint.mjs                      every themed set, then same-fact pairs involving the general categories
//   node questions/lint.mjs questions/themes/titanic.json   just the ones named
// Everything is printed for a person to judge. With --strict, giveaways and near-duplicates also fail the run.
import {readFile, readdir} from 'node:fs/promises';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const TARGET = [35, 45, 20];
const SMALL_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'from', 'that', 'this', 'which', 'what', 'who']);
const norm = s => String(s).toLowerCase().replace(/[’']s\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = s => norm(s).split(' ').filter(Boolean);
const withoutArticle = s => norm(s).replace(/^(the|a|an) /, '');
const hasPhrase = (text, phrase) => phrase !== '' && ` ${norm(text)} `.includes(` ${phrase} `);

// question B gives away question A when A's answer is written out in B's wording; sets are played alone, so the two will meet
export function giveaways(set) {
  const found = [];
  for (const away of set) {
    const answer = withoutArticle(away.answer);
    if (SMALL_WORDS.has(answer)) continue;
    for (const gives of set) if (gives !== away && hasPhrase(gives.question, answer)) found.push({gives: gives.id, away: away.id, answer: away.answer});
  }
  return found;
}

// the same fact asked from the other end: "Who played Jack?" against "What is DiCaprio's character called?"
export function mirrors(set, bank) {
  const found = [];
  for (const mine of set) for (const other of bank) {
    const theirAnswerWords = words(other.answer).filter(w => w.length >= 4 && !SMALL_WORDS.has(w));
    const sameWording = norm(mine.question) === norm(other.question);
    if (sameWording || (hasPhrase(other.question, withoutArticle(mine.answer)) && theirAnswerWords.some(w => hasPhrase(mine.question, w)))) found.push({id: mine.id, other: other.id});
  }
  return found;
}

// the same fact in different words: the same answer and at least two telling words shared by the questions. It also
// reports honest coincidences (two unrelated questions about one person), so a person has to read the list.
const QUESTION_WORDS = new Set(['many', 'does', 'have', 'were', 'name', 'named', 'called', 'known', 'first', 'famous']);
const KEY_WORD = w => (w.length >= 4 || /^\d+$/.test(w)) && !SMALL_WORDS.has(w) && !QUESTION_WORDS.has(w);
export function sameFact(bank) {
  const byAnswer = new Map();
  for (const q of bank) {
    const answer = withoutArticle(q.answer);
    if (!byAnswer.has(answer)) byAnswer.set(answer, []);
    byAnswer.get(answer).push({...q, keys: new Set(words(q.question).filter(KEY_WORD))});
  }
  const found = [];
  for (const group of byAnswer.values()) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
    const a = group[i], b = group[j];
    if ([...a.keys].filter(w => b.keys.has(w)).length >= 2) found.push({a: a.id, b: b.id, answer: a.answer});
  }
  return found;
}

export function split(set) {
  // a themed question with no d is built as medium
  return [1, 2, 3].map(d => Math.round(100 * set.filter(q => (q.d || 2) === d).length / set.length));
}

// wording that is true now and may not be next year
const DATED = /\b(is|are) (married|engaged|dating|the (current|reigning|latest|longest|oldest|youngest|richest))\b|\bwho (hosts|presents|plays|owns|runs|leads|manages)\b|\b(currently|at present|nowadays)\b/i;
export function dated(set) {
  return set.filter(q => DATED.test(q.question)).map(q => q.id);
}

async function main(named) {
  const dir = dirname(fileURLToPath(import.meta.url)), readJSON = async p => JSON.parse(await readFile(p, 'utf8'));
  const themeFiles = (await readdir(join(dir, 'themes'))).filter(f => f.endsWith('.json')).map(f => join(dir, 'themes', f));
  const themes = await Promise.all(themeFiles.map(async f => ({file: f, ...(await readJSON(f))})));
  const general = [];
  for (const f of (await readdir(join(dir, 'verified'))).filter(f => f.endsWith('.json'))) {
    (await readJSON(join(dir, 'verified', f))).forEach((it, i) => general.push({id: `${basename(f, '.json')}#${i + 1}`, question: it.q, answer: it.a[it.k]}));
  }
  const strict = named.includes('--strict');
  named = named.filter(f => f !== '--strict');
  const wanted = named.length ? named.map(f => resolve(f)) : themeFiles;
  const unknown = wanted.filter(f => !themeFiles.map(t => resolve(t)).includes(f));
  if (unknown.length) throw new Error(`not a themed set: ${unknown.join(', ')}`);
  let failed = false;
  for (const theme of themes.filter(t => wanted.includes(resolve(t.file)))) {
    const others = [...general, ...themes.filter(t => t !== theme).flatMap(t => t.questions)];
    const g = giveaways(theme.questions), m = mirrors(theme.questions, others), s = split(theme.questions), d = dated(theme.questions);
    console.log(`${theme.category}: ${theme.questions.length} questions, easy/medium/hard ${s.join('/')}% (aim for about ${TARGET.join('/')})`);
    g.forEach(x => console.log(`  giveaway: ${x.gives} has "${x.answer}" in its wording, the answer to ${x.away}`));
    m.forEach(x => console.log(`  near-duplicate: ${x.id} mirrors ${x.other}`));
    if (d.length) console.log(`  may date: ${d.join(', ')}`);
    if (g.length || m.length) failed = true;
  }
  if (!named.length) {
    // themed sets are checked against each other above; this adds the general categories, which are all played together
    const themed = new Set(themes.flatMap(t => t.questions.map(q => q.id)));
    const pairs = sameFact([...general, ...themes.flatMap(t => t.questions)]).filter(x => !(themed.has(x.a) && themed.has(x.b)));
    console.log(`General knowledge: ${general.length} questions, ${pairs.length} pairs to read`);
    pairs.forEach(x => console.log(`  same fact? ${x.a} and ${x.b} both answer "${x.answer}"`));
  }
  if (failed && strict) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
