import assert from 'node:assert/strict';
import test from 'node:test';
import { records } from '../../bank/index.mjs';
import { close, numbers } from './oracle.mjs';

// Unlike the independent solution in proofs/, try plausible *incorrect*
// rules on the items in the accepted order. No wrong rule below should
// reproduce that order, even with a tie that a pupil might break by chance.
const orders = records().filter(r=>r.t==='order');
const base = r=>r.family.slice(3).replace(/-v\d+$/u,'');
const data = r=>r.key.map(i=>numbers(r.items[i]));
const numerical = orders.filter(r=>{
  const [first,...rest] = data(r);
  return first.length>0 && rest.every(ns=>ns.length===first.length);
});

function changesDirection(values,label) {
  assert.ok(values.every(Number.isFinite),label);
  const signs = new Set(values.slice(1).map((x,i)=>close(x,values[i])?0:Math.sign(x-values[i])));
  assert.ok(signs.has(1)&&signs.has(-1),label+' '+JSON.stringify(values));
}

test('Числовые последовательности не решаются сортировкой одного напечатанного столбца',()=>{
  // Exclude sequences of events, procedures and concepts (e.g. stages of
  // power transmission). Some steps mention a number and some do not.
  const counted = new Map();
  for (const r of numerical) {
    const matrix=data(r);
    for (let i=0;i<matrix[0].length;i++)
      changesDirection(matrix.map(v=>v[i]),r.family+' '+r.form+' '+i);
    counted.set(base(r),(counted.get(base(r))??0)+1);
  }
  assert.ok(counted.size>=63);
  assert.ok([...counted.values()].every(n=>n===2));
  assert.throws(()=>changesDirection([1,2,2,4],'ascending'),assert.AssertionError);
  assert.throws(()=>changesDirection([12,8,5,3],'descending'),assert.AssertionError);
});

// Typical wrong computations, grouped by numerical operation. Variables
// follow the order in the printed item, with no use of the author's solution.
const wrong = new Map();
function reject(ids,...rules) {
  for (const id of ids.split(' ')) {
    if (!wrong.has(id)) wrong.set(id,[]);
    wrong.get(id).push(...rules);
  }
}

reject('7-28-pads 7-37-machines 7-18-practical-speed-order 8-23-wire-series-data 8-33-optical-density '+
  '10-2-amount-order 10-20-density-rank 10-23-plates 10-25-source-order 11-1-rank 11-5-wave-rank '+
  '11-37-binding-rank 11-39-check-decayed-shares',(a,b)=>a*b);
reject('7-22-gravity-density 8-6-equal-heat 8-26-power-chart 9-29-buoyancy-pairs 10-11-compare-u '+
  '10-31-flux-rank 10-6-practical-volume-order 11-7-tuning 11-15-optical-path',(a,b)=>a/b);
reject('7-7-check-fine-scale',(a,b)=>b-a,(a,b,n)=>b/n);
reject('7-26-check-pulling-order',(a,b,c)=>a+b+c,(a,b)=>a+b,(a,b,c)=>a+b-c);
reject('7-35-check-gas-order',(p,x)=>p+x,(p,x)=>p-x/1000);
reject('7-42-check-total-energy',(h,v)=>10*h+v/2,(h,v)=>10*h+v*v);
reject('8-26-check-wire-heat',(i,r,t)=>i*r*t,(i,r)=>i*i*r,(i,r,t)=>i*i*t/r);
reject('9-4-projection-sum',(a,b)=>Math.abs(a)+Math.abs(b),(a,b)=>Math.abs(a+b));
reject('9-10-acceleration-order',(u,v)=>v-u,(u,v,t)=>v/t);
reject('9-11-new-speed',(u,a)=>u+a);
reject('9-14-centripetal-order',(r,w)=>r*w,(r,w)=>w*w/r);
reject('9-23-gravitate-rank',(a,b)=>a*b,(a,b,r)=>a*b/r,(a,b,r)=>(a+b)/r**2);
reject('9-19-practical-spring-order',(F,x,y)=>F/y,(F,x,y)=>y-x);
reject('9-9-check-catch-up',(d,u)=>d/u,(d,u,v)=>d/(u+v),(d,u,v)=>u-v);
reject('9-20-check-slide-order',(m,F)=>F/m,(m,F,mu)=>F-10*m*mu);
reject('9-26-check-lever-balance',(F,l)=>F*l,(F,l,r)=>F*r/l,(F,l,r)=>l/r);
reject('9-35-check-slowing-work',(m,u,v)=>m*(u-v)**2,(m,u,v)=>m*(u-v),(m,u)=>m*u*u,(m,u,v)=>u*u-v*v);
reject('10-17-coulomb-order',(q,r)=>q/r**2,(q,r)=>Math.abs(q)/r);
reject('10-5-check-state-temperatures',(p,V)=>p*V,(p,V,n)=>p*V*n,(p,V,n)=>V/n,(p,V,n)=>p/n);
reject('10-15-check-engine-order',(Q,q)=>Q-q);
reject('10-24-check-capacitor-sort',(q,C)=>q/C,(q,C)=>q*C,(q,C)=>q*q*C);
reject('10-33-check-coil-ranking',(L,I)=>L*I,(L,I)=>I*I/L);
reject('10-35-check-ion-ranking',(a,b,t)=>(a-b)/t,(a,b)=>a+b,(a,b,t)=>a/t,(a,b,t)=>b/t);
reject('11-2-practical-stiffness-order',(m,t)=>m/t);
reject('11-5-check-wave-runs',(l,n)=>l*n,(l,n,t)=>n/t,(l,n,t)=>l/t,(l,n,t)=>l*t/n);
reject('11-10-check-wire-budget',(i,t)=>i*t);
reject('11-15-check-optical-delays',(d,n)=>d*n,(d,n)=>d/n);
reject('11-25-check-lengths',(l,b)=>l*(1-b),(l,b)=>l*(1-b*b));
reject('11-7-tuning 8-9-check-last-ice 11-26-heat-mass 11-31-cascade 11-28-check-threshold-order',(a,b)=>a+b);

test('Ошибки в законах, единицах, знаках и выборе измерений меняют порядок в обеих формах',()=>{
  let attempts=0;
  for (const [id,rules] of wrong) {
    const rows=numerical.filter(r=>base(r)===id);
    assert.deepEqual(rows.map(r=>r.form),['A','B'],id);
    for (const r of rows) for (const rule of rules) {
      changesDirection(data(r).map(ns=>rule(...ns)),id+' '+r.form+' '+rule);
      attempts++;
    }
  }
  console.log('Последовательности с числами',numerical.length,'проверки ошибочных способов',attempts);
});
