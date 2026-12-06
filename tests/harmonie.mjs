// Gammes d'un accord : la table attendue (celle des manuels : Open Music Theory, Music Theory for the 21st-Century Classroom).
import assert from 'node:assert/strict';
import { ACCORDS, GAMMES, gammesPour, tirerAccordGammes, sansDoublon } from '../chant.js';
const T = { maj7: ['majeure', 'lydien'], maj7s11: ['lydien'], maj7s5: ['lydienS5'], m7: ['mineure', 'pentaMin', 'dorien', 'phrygien', 'dorienB2', 'blues'],
  m7b5: ['locrien', 'locrien2'], dim7: ['dimTD'], mMaj7: ['harmonique', 'melodique'], m6: ['dorien', 'melodique', 'dorienB2'], m9: ['mineure', 'dorien'],
  7: ['mixolydien', 'lydienB7', 'mixoB13', 'mixoB9B13', 'dimDT'], '7s11': ['lydienB7', 'dimDT'], '7s5': ['alteree', 'parTons'], '7b9': ['mixoB9B13', 'dimDT'],
  '7s9': ['dimDT'], '7alt': ['alteree'], '7b13': ['mixoB13', 'mixoB9B13'], 9: ['mixolydien', 'lydienB7', 'mixoB13'] };
for (const [a, g] of Object.entries(T)) assert.deepEqual(gammesPour(a), g, a);
for (const a of ACCORDS) assert.ok(gammesPour(a.id).length >= 1, `${a.id} : aucune gamme`);
assert.equal(new Set(GAMMES.map((g) => g.id)).size, GAMMES.length); assert.equal(new Set(ACCORDS.map((a) => a.id)).size, ACCORDS.length);
assert.ok(!sansDoublon(GAMMES.map((g) => g.id)).includes('ionien') && !sansDoublon(GAMMES.map((g) => g.id)).includes('eolien'));
// tirage : toujours au moins une gamme à trouver, parmi celles cochées ; un accord sans gamme cochée n'est pas tiré
for (let i = 0; i < 2000; i++) {
  const q = tirerAccordGammes({ types: ['maj7', '7alt', 'dim7'], gammes: ['majeure', 'ionien', 'lydien', 'alteree'] });
  assert.ok(q.id !== 'dim7' && q.bons.length >= 1 && q.bons.every((g) => ['majeure', 'lydien', 'alteree'].includes(g)), JSON.stringify(q));
  assert.ok(q.tons.every((m) => m >= 48 && m <= 79));
}
assert.ok(tirerAccordGammes({ types: [], gammes: [] }).bons.length >= 1);
console.log('ok  gammes d\'un accord : table, tirage');
