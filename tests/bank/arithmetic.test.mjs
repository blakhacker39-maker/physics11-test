import { test } from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../../bank/index.mjs';

// Check arithmetic printed in the *explanation*, independently of the final
// key. No evaluation of arbitrary source text. Symbolic equations, dimensions
// and the choice of physical model are handled in the topic and unit tests.
const superscript='⁰¹²³⁴⁵⁶⁷⁸⁹';
const numeric=/\d+(?:,\d+)?|⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+|[^\s]/gu;
const number=/^\d+(?:,\d+)?$/u;
const power=/^⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/u;
function value(tokens) {
  let i=0, incomplete=false;
  function factor() {
    const t=tokens[i++];
    if (t==='√') return Math.sqrt(factor());
    if (t==='−'||t==='-') return -factor();
    if (t==='+') return factor();
    let x;
    if (t==='(') {
      x=sum();
      if (tokens[i++]!==')') incomplete=true;
    } else if (number.test(t)) x=Number(t.replace(',','.'));
    else { incomplete=true; return NaN; }
    if (power.test(tokens[i])) {
      const exponent=[...tokens[i++]].map(c=>c==='⁻'?'-':superscript.indexOf(c)).join('');
      x=x**Number(exponent);
    }
    if (tokens[i]==='%') { i++; x/=100; }
    if (tokens[i]==='°') i++;
    return x;
  }
  function product() {
    let x=factor();
    while (['·','×','/'].includes(tokens[i])) {
      const op=tokens[i++];
      x=op==='/'?x/factor():x*factor();
    }
    return x;
  }
  function sum() {
    let x=product();
    while (['+','−','-'].includes(tokens[i])) {
      const op=tokens[i++];
      x+=op==='+'?product():-product();
    }
    return x;
  }
  const x=sum();
  return !incomplete && i===tokens.length?x:undefined;
}

const arithmetic=t=>number.test(t)||power.test(t)||['√','(',')','+','-','−','·','×','/','%','°'].includes(t);
function equations(text) {
  const tokens=text.match(numeric)??[], results=[];
  for (const [i,op] of tokens.entries()) {
    if (op!=='=' && op!=='≈') continue;
    let a=i, b=i+1;
    while (a>0 && arithmetic(tokens[a-1])) a--;
    while (b<tokens.length && arithmetic(tokens[b])) b++;
    const left=tokens.slice(a,i), right=tokens.slice(i+1,b);
    const x=value(left), y=value(right);
    // For example, the left part of "mv²/2 = 3 Дж" ends in "²/2".
    // That fragment cannot be checked as an independent numerical expression.
    if (x===undefined||y===undefined) continue;
    const decimals=right[0]?.split(',')[1]?.length??0;
    const tolerance=op==='≈'?0.5*10**(-decimals):64*Number.EPSILON*Math.max(Math.abs(x),Math.abs(y));
    results.push({expression:tokens.slice(a,b).join(' '),x,y,
      correct:Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=tolerance});
  }
  return results;
}

test('Явные числовые равенства внутри пошаговых решений проверяются с обеих сторон', () => {
  const failures=[];
  let count=0, checked=0;
  for (const r of records()) {
    const steps=equations(r.solution);
    if (steps.length) checked++;
    count+=steps.length;
    for (const step of steps) if (!step.correct)
      failures.push({family:r.family,form:r.form,...step});
  }
  console.log('Промежуточные вычисления',{count,checked});
  assert.deepEqual(failures,[]);
  assert.ok(count>=666 && checked>=589);
});

test('Ошибки в процентах, знаках, степенях, корнях и округлении обнаруживаются до проверки ключа', () => {
  const examples=[
    ['150/200 = 75 %','150/200 = 75'],
    ['120/150 · 100 % = 80 %','120/150 · 100 % = 8 %'],
    ['−4 − (−16) = +12','−4 − (−16) = −12'],
    ['9 · 10⁻³ = 0,009','9 · 10⁻³ = 0,09'],
    ['0,1 · 6 · 10²³ / 0,002 = 3 · 10²⁵','0,1 · 6 · 10²³ / 0,002 = 3 · 10²⁴'],
    ['25 · √(1 − 0,8²) = 15','25 · √(1 − 0,8²) = 20'],
    ['17 / 6,2 ≈ 2,742','17 / 6,2 ≈ 2,741'],
    ['2 / 0,005 = 4 / 0,010','2 / 0,005 = 4 / 0,1'],
    ['0 / 2 = 0','2 / 0 = 0'],
    ['0 / 1 = 0','0 / 0 = 0'],
    ['90° − 47° = 43°','90° − 47° = 53°']
  ];
  for (const [ok,bad] of examples) {
    assert.deepEqual(equations(ok).map(s=>s.correct),[true],ok);
    assert.deepEqual(equations(bad).map(s=>s.correct),[false],bad);
  }
  assert.deepEqual(equations('Энергия равна mv²/2 = 3 Дж.'),[]);
  const chain=equations('КПД равен 150/200 = 0,70 = 75 %.');
  assert.deepEqual(chain.map(s=>s.correct),[false,false]);
});
