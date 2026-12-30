import { choice } from '../oracle.mjs';

export default {
  'explain-wave': choice((s,[n1,x1,n2],{v,q})=>{
    const [f1,f2,l1,l2]=q.startsWith('На первом')?v:[v[2],v[3],v[0],v[1]];
    const first=l1*f1>l2*f2;
    const [claim,evidence]=s.split('. ');
    if (claim!==(first?'На первом':'Во втором')) return false;
    const [a,b]=first?[l1,l2]:[l2,l1];
    return evidence.includes('длиннее') && n1===a && x1===b && n2===undefined &&
      (first ? f1===4 && f2===5 && /^Четыре .*пяти /u.test(evidence)
        : f1===4 && f2===6 && /^Шесть .*четырёх /u.test(evidence));
  }),
  'explain-share': choice((s,[x,y],{v:[a,b,c,d]})=>{
    const from=100*a/(a+b), to=100*c/(c+d);
    return s.startsWith(from>to?'Уменьшилась.':'Увеличилась.') &&
      s.includes('к общей') && x===from && y===to;
  }),
  'explain-focus': choice((s,_,{v:[d,e,f]})=>{
    const screen=x=>x*f/(x-f);
    const closer=screen(e)<screen(d);
    return s.startsWith(closer?'Ближе к линзе.':'Дальше от линзы.') &&
      (closer?/убывании 1\/d.*1\/f возрастает/u:/росте 1\/d.*1\/f уменьшается/u).test(s);
  }),
  'explain-kinetic': choice((s,[k],{q,v:[magnitude,initial]})=>{
    const change=q.includes('выросла')?magnitude:-magnitude;
    return k+change===initial && (change>0
      ?s.includes('покрыт за счёт энергии движения'):s.includes('перешла в энергию движения'));
  })
};
