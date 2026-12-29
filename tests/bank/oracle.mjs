// Independent checks. These functions see the authored problem, not the authoring
// constructors, expected solution, error messages, or the engine's scoring code.
import assert from 'node:assert/strict';

export function numbers(text) {
  return [...text.matchAll(/[−-]?\d+(?:[,.]\d+)?/gu)].map(m => Number(m[0].replace('−','-').replace(',','.')));
}
export const close = (a,b) => Math.abs(a-b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
const argument = r => ({ q:r.q, v:numbers(r.q), g:r.graph?.points, options:r.o, form:r.form });
const forForm = (a,b,r) => r.form === 'B' && b !== undefined ? b : a;
const matches = (pattern, text, r) => typeof pattern === 'function'
  ? pattern(text, numbers(text), argument(r))
  : pattern instanceof RegExp ? pattern.test(text) : pattern === text;

export function calc(unit, compute, places = null) {
  return r => {
    assert.equal(r.t, 'number');
    assert.equal(r.unit, unit);
    assert.equal(r.places, places);
    const { v,g,form,q } = argument(r);
    const x = compute(v,g,form,q);
    assert.ok(Number.isFinite(x));
    if (places === null) {
      assert.ok(close(x, Number(r.key)), 'exact value ' + x + ' vs ' + r.key);
      assert.ok(!r.key.includes('.') || r.key.split('.')[1].length <= 4);
    } else {
      const scaled = Math.abs(x) * 10**places;
      assert.ok(!close(scaled % 1, 0.5), 'avoid tie rounding');
      assert.equal(Math.sign(x)*Math.round(scaled)/10**places,Number(r.key));
    }
  };
}

export function choice(a,b) {
  return r => {
    assert.ok(['single','multi'].includes(r.t));
    const test = forForm(a,b,r);
    const hits = r.o.flatMap((s,i) => matches(test,s,r) ? [i] : []);
    assert.deepEqual(hits, [r.key].flat());
  };
}

export function ranked(compute) {
  return r => {
    assert.equal(r.t,'order');
    const values = r.items.map(s => compute(numbers(s),s,argument(r)));
    assert.ok(values.every(Number.isFinite));
    assert.equal(new Set(values).size,values.length);
    const indices = [...values].sort((a,b)=>a-b).map(n => values.indexOf(n));
    assert.deepEqual(r.key,indices);
  };
}

export function sequence(a,b) {
  return r => {
    assert.equal(r.t,'order');
    const order = forForm(a,b,r);
    const indices = order.map(p => {
      const hits = r.items.flatMap((s,i) => matches(p,s,r) ? [i] : []);
      assert.equal(hits.length,1,String(p));
      return hits[0];
    });
    assert.deepEqual(r.key,indices);
  };
}

export function mapping(test) {
  return r => {
    assert.equal(r.t,'match');
    const pairs = r.left.map(l => {
      const hits = r.right.flatMap((s,j) => test(l,s,numbers(l),numbers(s),argument(r)) ? [j] : []);
      assert.equal(hits.length,1,l);
      return hits[0];
    });
    assert.deepEqual(r.key,pairs);
  };
}

export function links(a,b) {
  return mapping((l,r,ns,vs,ctx) => forForm(a,b,ctx)
    .some(([left,right]) => matches(left,l,ctx) && matches(right,r,ctx)));
}
