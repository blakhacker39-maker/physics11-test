import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'check-water-mixing':mapping((_,__,[cold,hot],[t],{v:[a,b]})=>cold*(t-a)===hot*(b-t)),
  'check-last-ice':ranked(([m,water])=>(m-water)/1000),
  'check-second-branch':mapping((_,__,[i],[P],{v:[U,I],g})=>close(P+U*g.find(([n])=>n===i)[1]/1000,U*I/1000)),
  'check-wire-heat':ranked(([I,R,t])=>(I*R)*(I*t)),
  'check-screen-map':mapping((_,__,[i],[image],{g,v:[h,d]})=>h*g.find(([n])=>n===i)[1]===image*d),
  'check-mirror-angles':ranked(([a],s)=>s.includes('нормалью')?2*a:180-2*a),
  'check-meter-transfer':choice((s,[x],{v:[I,u,v,U]})=>{
    if(s.startsWith('Суммарный'))return close(x,U*I*(u+v)/(u*v));
    if(s.startsWith('Напряжение'))return x===U;
    return close(x*(s.includes('первый')?u:v),U*I);
  }),
};
