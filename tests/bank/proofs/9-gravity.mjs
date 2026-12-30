import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'horizontal-distance':calc('м',([h,u,g])=>Math.sqrt(2*h*u*u/g)),
  'top-gravity':choice((s,[v,a],{v:[u,g]})=>v===0&&a===-g),
  'simultaneous-fall-v2': choice(/достигнут.*одновременно|модуль скорости второго будет больше|потеряют одинаковую высоту/,
    (s,_,{v:[,v,w]})=>s.startsWith('Время полёта')||v>w&&/пролетит по горизонтали дальше|у первого больше/.test(s)),
  'oblique-time':calc('с',([v,a,_,sin,g])=>2*v*Math.sin(Math.PI*a/180)/g),
  'oblique-range':calc('м',([x,y,g])=>2*x*y/g),
  'oblique-top':choice((s,[v],{v:[x]})=>s.includes('перпендикулярно')||v===x),
  'gravity-radius':calc('м/с²',([r,g,h])=>g/(1+h/r)**2),
  'gravitate-rank-v2': ranked(([a,b,r])=>a*b/r**2),
  'satellite-speed-v2': choice((s,[u],{v:[f,v]})=>close(u*u*f,v*v)&&s.includes('корню')),
  'braking-lift':calc('Н',([a,m,g],_,f,q)=>m*(g+(q.includes('вниз')?a:-a))),
  'free-weight-v2': choice((s,[F],{v:[m,g]})=>/Вес ящика равен нулю/.test(s)||s.includes('вниз')&&F===m*g),
  'scale-reading':mapping((l,r,[P],[a],{v:[m,g]})=>P-m*g===m*a),
  'sled-tension':calc('см',([N,u,k])=>N*u/(k/100)),
  'paired-forces-v2': choice((s,[a],{v:[F,m,k,w]})=>{
    if (s.startsWith('Проекция силы')) return a===-F;
    return s.startsWith('Проекция ускорения')&&(s.includes('первой')?a*m===F:a*k*w===-F);
  }),
  'drop-scale-v2': calc('с',([m,F,h])=>Math.sqrt(2*h*m/F)),
  'twin-planets':choice((s,[P,n],{v:[k,F]})=>s.includes('уменьшится')&&P*n===F&&n===k*k),
  'drag-graph':calc('Н',([t,m,F],[[a,u],,[b,v]])=>F-m*(v-u)/(b-a))
};
