import { calc, choice, close, mapping, ranked } from '../oracle.mjs';

export default {
  plateau: calc('мкА',([k],g)=>Math.max(...g.map(p=>p[1]))*k),
  threshold: choice((s,[f],{v:[limit]})=>s.startsWith('Поднять частоту')&&f>limit),
  retarding: choice(/^Ток насыщения увеличился|остался прежним/,/^Ток насыщения уменьшился|остался прежним/),
  'photon-work': calc('эВ',([l,u,hc])=>(hc-u*l)/l),
  'red-edge': choice((s,_,{v:[a,b,l]})=>s.startsWith('Только с '+(a>=l?'К':'Л')) &&
    (a-l)*(b-l)<0 && s.includes('достаточна энергия')),
  'photon-balance': mapping((l,r,[e],[k],{v:[a]})=>e<a ? /^Нет/.test(r) : close(k+a,e)),
  pressure: calc('мкН',([p,s])=>2*(p*1e-6*s)*1e6),
  duality: choice(/локализована|волновые свойства/),
  'reflect-rank': ranked(([area],s)=>area*(s.startsWith('Ч')?1:2)),
  'chapter-counter': calc('ТГц',(_,[[x,y],,[x1,y1]])=>(x*y1-x1*y)/(y1-y)),
  'chapter-attenuate': choice(/^Ток насыщения уменьшится|^Давление света уменьшится/),
  'chapter-lamps': calc('В',([a,b,hc])=>hc*(a-b)/(a*b))
};
