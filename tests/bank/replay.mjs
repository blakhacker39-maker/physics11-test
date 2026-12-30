// Replay the data contract, not the engine. No access to the editor's yes/no,
// sequence, pairing table, explanation or original answer text is needed here.
import assert from 'node:assert/strict';
import { exchange } from '../../bank/records.mjs';

const layouts = new Map();
function orders(n) {
  if (layouts.has(n)) return layouts.get(n);
  const indices = Array.from({length:n},(_,i)=>i);
  function arrange(available) {
    if (!available.length) return [[]];
    return available.flatMap(i => arrange(available.filter(j=>j!==i)).map(tail=>[i,...tail]));
  }
  const all = arrange(indices);
  layouts.set(n, all);
  return all;
}

// A permutation lists old indices in new display order. The matching key is
// indexed by the new left row and points into the independently moved right side.
function* displays(data) {
  if (data.t === 'match') {
    for (const l of orders(data.left.length)) for (const r of orders(data.right.length)) {
      yield {
        ...data, left:l.map(i=>data.left[i]), right:r.map(i=>data.right[i]),
        key:l.map(i=>r.indexOf(data.key[i]))
      };
    }
  } else {
    const field = data.t === 'order' ? 'items' : 'o';
    for (const perm of orders(data[field].length)) {
      const key = data.t === 'single' ? perm.indexOf(data.key) : data.key.map(i=>perm.indexOf(i));
      if (data.t==='multi') key.sort((a,b)=>a-b);
      yield {...data,[field]:perm.map(i=>data[field][i]),key};
    }
  }
}

function* alternativeKeys(data) {
  if (data.t === 'single') {
    yield* data.o.keys();
  } else if (data.t === 'multi') {
    for (let mask=0; mask<2**data.o.length; mask++)
      yield data.o.flatMap((_,i)=>mask & (1<<i) ? [i] : []);
  } else if (data.t === 'number') {
    const places = data.places ?? 4;
    const unit = 10**(-places);
    for (const direction of [-1,1])
      yield (Number(data.key)+direction*unit).toFixed(places);
  } else {
    yield* orders(data.key.length);
  }
}

const sameKey = (a,b) => Array.isArray(a)
  ? a.length===b.length && a.every((v,i)=>v===b[i])
  : a===b;

export function replay(rows, proofOf) {
  let shuffled = 0, rejected = 0, numbers = 0;
  for (const row of rows) {
    const prove = proofOf(row);
    // The review channel deliberately omits decimal precision. Recover it from
    // the pupil-facing instruction, without consulting the author's places field.
    const data = JSON.parse(JSON.stringify(exchange(row)));
    if (data.t==='number') {
      const precision = data.q.match(/округлите до (целых|десятых|сотых|тысячных)/iu);
      data.places = precision ? ['целых','десятых','сотых','тысячных'].indexOf(precision[1].toLowerCase()) : null;
      numbers++;
    }
    const where = row.family+'/'+row.form;
    try {
      prove(data);
      if (data.t!=='number') {
        for (const item of displays(data)) {
          prove(item);
          shuffled++;
        }
      } else {
        assert.throws(()=>prove({...data,unit:data.unit==='м'?'см':'м'}),assert.AssertionError);
        assert.throws(()=>prove({...data,places:data.places===null?1:null}),assert.AssertionError);
      }
      // Exhaust all other discrete answers on one layout. A move to another
      // layout is bijective. Numeric values get the two adjacent grid points.
      for (const key of alternativeKeys(data)) {
        if (sameKey(key,data.key)) continue;
        assert.throws(()=>prove({...data,key}),assert.AssertionError,where+' '+JSON.stringify(key));
        rejected++;
      }
    } catch (error) {
      error.message = where+' — '+error.message;
      throw error;
    }
  }
  return {shuffled,rejected,numbers};
}
