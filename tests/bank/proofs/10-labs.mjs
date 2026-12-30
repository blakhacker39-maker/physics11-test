import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'practical-volume-order': ranked(([area,length])=>area*1e-4*length*1e-2),
  'practical-internal-map': mapping((l,r,[current,U],[resistance],{v:[emf]})=>close(U+current*resistance,emf)),
  'lab-isothermal':calc('см',([L,p,h,r,g])=>L/(1+p*1000/(r*g*h/100))),
  'lab-thermal-equilibrium-v2': choice((s,[x,y],{v:[a,l,b,d]})=>{
    if (s.startsWith('Произведени')) return s.endsWith('больше')?a*l<b*d:a*l===b*d;
    if (s.startsWith('Отношение')) return s.includes('начального')?x*d===y*l:x*l===y*d;
    return s.includes('равновесия с водой')||s.includes('к температуре воды');
  }),
  'lab-isobaric':calc('см',([L,a,b,c])=>L*(a-b)/(a+c)),
  'lab-pressure-control-v2': choice((s,_,{q})=>q.includes('ниже')?s.includes('больше начального'):s.includes('меньше начального')),
  'lab-humidity':calc('г/м³',([hot,cold,r],g)=>r*g.find(([d])=>d===hot-cold)[1]/100,2),
  'lab-wick-v3': choice(/нет нужного испарительного охлаждения/,/стал работать как сухой/),
  'lab-open-voltage':calc('В',(_,[[a,U],,[b,V]])=>(b*U-a*V)/(b-a)),
  'lab-source-test':choice((s,[i,u],{v:[a,U,b,V]})=>close((u-U)*(b-a),(V-U)*(i-a))),
  'practical-process':choice((s,_,{v:[p,l,P,L,t,x,T,X]})=>{
    const isoT=p*l===P*L, isoP=x*T===t*X;
    return isoT!==isoP&&s.startsWith('Только')&&s.includes(isoT?'температурой':'давлением');
  }),
  'practical-humidity':calc('г/м³',([a,A,b,B])=>(B*b-A*a)/100),
  'practical-load':calc('В',([e,i,u,I])=>u-(I-i)*(e-u)/i)
};
