import { choice } from '../oracle.mjs';

export default {
  'explain-transfer': choice((s,[x,n,left],{q,v:[initial,count]})=>{
    const change=q.includes('ушли')?count:-count;
    return x===initial+change && n===Math.abs(initial) && left===Math.abs(x) &&
      (x>0 ? /лишних электрона.*недостаток/u.test(s) : /восполнили недостаток.*лишними/u.test(s));
  }),
  'explain-resistance': choice((s,[u,i],{v:[a,b,c,d]})=>{
    // Cross-multiply using the meter readings in milliamperes. Comparing
    // 4 × 0.3 and 6 × 0.2 directly would turn equal resistances into unequal ones.
    const firstMA=1000*b, secondMA=1000*d;
    const before=a*secondMA, after=firstMA*c;
    return before===after ? s.startsWith('Такое же.') && s.includes('отношение сохранилось') && u===c/a
      : after>before && s.startsWith('Больше.') && s.includes('отношение напряжения к току выросло')
        && u===c/a && i===secondMA/firstMA;
  })
};
