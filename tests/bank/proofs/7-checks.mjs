import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'check-end-marks':choice((s,[a,b,c],{g,v:[z]})=>{
    const L=i=>g.find(([n])=>n===i)[1]-z;
    if(s.includes('вдвое'))return L(a)===2*L(b);
    if(s.includes('Общая'))return L(a)+L(b)===c;
    return 10*(L(a)-(s.includes('длиннее')?L(b):0))===(c??b);
  }),
  'check-fine-scale':ranked(([start,end,n])=>(end-start)/(2*n)),
  'check-celsius-map':mapping((_,__,[i],[T],{g,v:[zero,h,step,dT]})=>h+step*(T-zero)/dT===g.find(([j])=>j===i)[1]),
  'check-pulling-order':ranked(([a,b,c])=>Math.abs(c-a-b)),
  'check-water-sensors':mapping((_,__,[i],[p],{g,v:[h,rho,a]})=>100*p/(rho*a)+h===g.find(([n])=>n===i)[1]),
  'check-gas-order':ranked(([atm,extra])=>1000*atm+extra),
  'check-tank-ports':choice((s,_,{q})=>q.includes('левой площадь вдвое')?
    s.startsWith('Слева вдвое больше')&&s.includes('глубина одна'):
    q.includes('левая втрое меньше')&&s.startsWith('Слева втрое меньше')&&s.includes('равной глубине')),
  'check-power-map':mapping((_,__,[i,t],[P],{g})=>P*t===1000*g.find(([n])=>n===i)[1]),
  'check-total-energy':ranked(([h,v],_,{v:[m,a]})=>m*(a*h+v*v/2)),
  'check-friction-work':choice((s,[A],{v:[lost,gained]})=>A+lost===gained&&/сумма двух|механическая/.test(s)),
  'check-displaced-samples':choice((s,[i,j],{g,v:[z,a,b,c,m,n,k]})=>{
    const V=id=>g.find(([x])=>x===id)[1]-z;
    const rho=id=>({[a]:m,[b]:n,[c]:k})[id]/V(id);
    if(s.includes('равны'))return rho(i)===rho(j);
    if(s.startsWith('Плотность'))return rho(i)===j;
    if(s.startsWith('Объём'))return V(i)===j;
    if(s.includes('вытеснил'))return V(i)===V(j);
    return rho(i)>rho(j);
  }),
};
