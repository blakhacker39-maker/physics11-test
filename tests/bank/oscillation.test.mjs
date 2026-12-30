import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from './replay.mjs';
import { records, select } from '../../bank/index.mjs';

const exercises = select(records(), {grade:11,p:1});
const data = text => [...text.matchAll(/−?\d+(?:,\d+)?/g)].map(m => +m[0].replace('−','-').replace(',','.'));
const close = (a,b) => Math.abs(a-b) < 1e-8;
function one(q, check) {
  const fit = q.o.map((s,i) => check(s) ? i : -1).filter(i => i >= 0);
  assert.deepEqual(fit, [q.key], q.id);
}
function quantity(q, value, unit, places = null) {
  assert.equal(q.unit, unit);
  assert.equal(q.places, places);
  if (places !== null) {
    const scaled = value * 10 ** places;
    assert.ok(!close(scaled % 1, 0.5));
    value = Math.round(scaled) / 10 ** places;
  }
  assert.equal(Number(q.key), value);
}
const proofs = {
  crossing(q) {
    const [dt] = data(q.q);
    one(q, label => close(data(label)[0] / 2, dt));
  },
  ticks(q) {
    const [a,t,b,u] = data(q.q);
    // Consecutive end positions give a period. Invert this, round only at the end.
    const period = (u - t) / (b - a);
    quantity(q, 1 / period, 'Гц', 1);
  },
  trace(q) {
    const samples = q.graph.points;
    const zeros = samples.filter(([,x]) => x === 0);
    assert.equal(zeros.length, 3);
    const period = zeros[2][0] - zeros[0][0];
    assert.match(q.graph.x, /мс$/);
    quantity(q, period / 1000, 'с');
    for (const [t,x] of samples)
      assert.ok(close(samples[0][1]*Math.cos(2*Math.PI*(t-samples[0][0])/period), x));
  },
  'travel-v2'(q) {
    const [lo,hi,n] = data(q.q);
    const center = (lo+hi)/2;
    const path = 4 * n * (hi - center);
    assert.match(q.q, /мм/);
    quantity(q, path / 10, 'см');
  },
  model(q) {
    // Reject a wrong sign or period by evaluating every extremum.
    one(q, label => {
      const [start,omegaPi] = data(label);
      return q.graph.points.every(([t,x]) => close(start * Math.cos(omegaPi*Math.PI*t), x));
    });
  },
  'read-law-v2'(q) {
    const [a,omegaPi] = data(q.q);
    const period = 2 / omegaPi;
    const truth = q.o.map((s,i) => {
      const [v,w] = data(s);
      if (s.startsWith('За ')) return close(w * period, v);
      if (s.startsWith('Расстояние')) return close(v, 200*a);
      if (s.startsWith('Период')) return close(v, period);
      if (s.startsWith('Амплитуда')) return close(v, a*100);
      assert.match(s, /t = 0/);
      return close(a*Math.cos(0),0);
    });
    assert.deepEqual(truth.flatMap((v,i) => v ? [i] : []), q.key);
  },
  units(q) {
    q.left.forEach((ms,i) => {
      const matching = q.right.flatMap((omega,j) => close(data(ms)[0]*data(omega)[0],2000) ? [j] : []);
      assert.deepEqual(matching, [q.key[i]]);
    });
  },
  rank(q) {
    const seq = q.key.map(k => data(q.items[k]));
    for (let i=1; i<seq.length; ++i) {
      const [n1,t1] = seq[i-1], [n2,t2] = seq[i];
      assert.ok(n1*t2 < n2*t1, q.id);
    }
  },
  phase(q) {
    const [,angular,denominator,time] = data(q.q);
    const phasePi = (angular*time + 1/denominator) % 2;
    one(q, text => {
      const ns = data(text);
      return close(phasePi, (ns.length === 1 ? 1 : ns[0]) / ns.at(-1));
    });
  },
  speed(q) {
    const [lo,hi] = data(q.q);
    const velocity = x => Math.sqrt((hi-x)*(x-lo));
    const expect = q.o.flatMap((s,i) => {
      const [x,y] = data(s);
      if (y !== undefined) return velocity(x)<velocity(y) ? [i] : [];
      return velocity(x) === (s.includes('нулю') ? 0 : (hi-lo)/2) ? [i] : [];
    });
    assert.deepEqual(expect,q.key);
  },
  repetition(q) {
    const [gap] = data(q.q);
    const extrema = [2,1,2,1,2,1];
    const offset = [1,2,3,4].find(n => extrema.slice(n).every((h,j) => h === extrema[j]));
    one(q, label => data(label)[0] === gap*offset);
  }
};
test('§ 1 · независимое решение всех одиннадцати пар по числам, графикам и смыслу ответа', () => {
  assert.equal(exercises.length, 22);
  for (const row of exercises) proofs[row.family.replace(/^a4-11-1-/, '')](row);
});
test('§ 1 · обнаружение ошибки в ключе каждого формата', () => {
  for (const r of exercises) {
    const key = typeof r.key === 'string' ? String(+r.key+1) :
      Array.isArray(r.key) ? [...r.key].reverse() : (r.key + 1) % r.o.length;
    assert.throws(() => proofs[r.family.replace(/^a4-11-1-/, '')]({...r,key}), assert.AssertionError);
  }
});

test('§ 1 · повторное решение всех перестановок из JSON и проверка альтернативных ответов', () => {
  const result = replay(exercises,r=>proofs[r.family.replace(/^a4-11-1-/,'')]);
  assert.equal(result.numbers,6);
  assert.equal(result.shuffled,1872);
  console.log('Повторная проверка первого комплекта',result);
});
