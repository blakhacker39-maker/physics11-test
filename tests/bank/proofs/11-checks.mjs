import { calc, choice, close, links, mapping, ranked } from '../oracle.mjs';

export default {
  'check-state-clock':mapping((_,s,[t],__,{v:[T],q})=>{
    const angle=2*Math.PI*t/T-(q.includes('прошёл центр вправо')?Math.PI/2:0);
    const x=Math.cos(angle),v=-Math.sin(angle);
    if (close(v,0)) return s.includes('потенциальная')&&s.startsWith(x<0?'Левый':'Правый');
    return close(x,0)&&s.includes('кинетическая')&&s.startsWith(v<0?'Влево':'Вправо');
  }),
  'check-wave-runs-v2': ranked(([lambda,n,t])=>lambda/(t/n)),
  'check-windings':mapping((_,__,[n,m],[v],{v:[u]})=>n*v===m*u),
  'check-wire-budget':ranked(([i,t])=>i*(i*t*60)),
  'check-camera-sizes':mapping((_,__,[d,f],[h],{v:[H]})=>h*d===H*f),
  'check-normal-speed':choice(/Линия распространения|гребнями стало меньше|равной частоте в воздухе/,
    /Угол преломления равен нулю|Скорость распространения стала больше|Время одного колебания осталось/),
  'check-optical-delays-v2': ranked(([L,n],_,{v:[D]})=>L*1e7/(3e8/n)+(D-L)*1e7/3e8),
  'check-moving-track':mapping((_,__,[v],[u],{q,v:[platform]})=>u-v===(q.includes('движется вправо')?platform:-platform)),
  'check-rod-clock':choice((s,[x],{v,form})=>{
    const [b,L,t]=form==='A'?v:[v[1],v[0],v[2]];
    return s.endsWith('мкс')?close(x*x*(1-b*b),t*t):close(x*x+(b*L)**2,L*L);
  }),
  'check-lengths':ranked(([L,b])=>L*L-(b*L)**2),
  'check-photon-recoil':mapping((s,_,[e],[p])=>e-p===(s.includes('отражение')?-e:0)),
  'check-threshold-order':ranked(([E,K])=>(E-K)/4.136e-15),
  'check-quantum-rate':choice((s,_,{q})=>q.includes('Частоту')?
    s.startsWith('Уменьшится вдвое')&&s.endsWith('вдвое меньше'):s.startsWith('Удвоится')&&s.includes('больше фотонов')),
  'check-transition-map':mapping((_,s,[i,j],[e],{g})=>{
    const U=n=>g.find(([idx])=>idx===n)[1];
    return U(i)+(s.startsWith('Поглощение')?e:-e)===U(j);
  }),
  'check-gas-lines':choice((s,[E],{v:[low,mid,top]})=>{
    if (s.includes('спуске с верхнего на средний')||s.includes('с верхнего уровня на средний')) return mid+E===top;
    if (/на нижний/.test(s)) return low+E===top;
    return [mid,top].includes(low+E);
  }),
  'check-nuclear-signatures':mapping((s,_,__,[a,z])=>{
    const alpha=/альфа/iu.test(s)?(/^Два/.test(s)?2:1):0;
    const beta=/бета/iu.test(s)?(/два электронных/iu.test(s)?2:1):0;
    return a+4*alpha===0 && z+2*alpha===beta;
  }),
  'check-decayed-shares':ranked(([t,T])=>1-2**(-t/T)),
  'check-unified-theories':links([[/магнетизм|радиоволн/,/Максвелла/],[/бета-распад|слабых превращений/,/^Электрослабая/],
    [/сильных|сильного/,/^Великое/],[/тяготение|гравитации/,/^Полное/]]),
  'check-range-scale':calc('раз',(_,[[,strong],[,weak]],f,q)=>{
    if(!q.includes('10⁻¹⁵ м')||!q.includes('10⁻¹⁸ м')) return NaN;
    return (weak*1e-3/1e-18)/(strong*1e-3/1e-15);
  }),
  'check-optical-bench':choice((s,[F,beta],{g,v:[d]})=>g.every(([a,b])=>F*(a+b)===a*b)&&
    g.some(([a,b])=>a===d&&close(beta*d,b))),
};
