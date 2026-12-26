// Frustraitors' part of toys-src/build.mjs: the quiz rounds use Quizbuzz's fact-checked general knowledge questions,
// scrambled the same way; afterwards a standalone copy is written here for the tests, and the site's meta goes in.
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {bank} from '../quizbuzz/build-hook.mjs';

export async function before(html, {dir}) {
  // only the general knowledge questions of difficulty 1 and 2 (the themed sets are too niche for this crowd)
  const KEY = Buffer.from('quizbuzz'), xor = b => b.map((x, i) => x ^ KEY[i % KEY.length]);
  const all = JSON.parse(xor(Buffer.from(await bank(join(dir, '../quizbuzz')), 'base64')).toString());
  const GENERAL = ['hist', 'geo', 'tv', 'film', 'music', 'food', 'words', 'sci', 'xmas'], use = all.filter(q => GENERAL.includes(q.c) && q.d <= 2);
  console.log(`frustraitors: ${use.length} of those questions`);
  const enc = xor(Buffer.from(JSON.stringify(use))).toString('base64');
  return html.replace('__BANK__', () => enc);
}

const META = `<meta name="description" content="A game of traitors for a family Christmas: secret roles on everyone's phone, quizzes, missions and secret tasks, and a Round Table on the big screen where the castle tries to banish the traitors before they murder everyone">
<meta name="toy-tagline" content="Traitors at Christmas: secret roles on every phone, a Round Table on the big screen">
<meta name="toy-category" content="games">
<meta name="theme-color" content="#120c18">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<script src="../pwa.js" defer></script>
`;
export async function after(html, {dir}) {
  const nl = html.indexOf('\n') + 1, note = html.slice(0, nl), body = html.slice(nl);
  await writeFile(join(dir, 'frustraitors-standalone.html'), '<!doctype html>\n<html lang="en-GB">\n' + body + '\n</html>\n');
  if (!body.includes('<title>Frustraitors</title>\n')) throw new Error('no <title> to put the site meta after');
  return '<!doctype html>\n' + note + '<html lang="en-GB">\n' + body.replace('<title>Frustraitors</title>\n', '<title>Frustraitors</title>\n' + META) + '\n</html>\n';
}
