import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'check-vapour-map':mapping((_,__,[V,m],[phi],{v:[sat]})=>Math.min(m,V*sat)*100===phi*V*sat),
  'check-volume-states':choice((s,[t,u],{g})=>{
    const p=T=>g.find(([x])=>x===T)[1];
    const ratio=s.includes('объём')?(t*p(u))/(u*p(t)):t/u;
    return s.includes('вдвое')?close(ratio,2):s.includes('больше')?ratio>1:s.includes('меньше')?ratio<1:close(ratio,1);
  }),
  'check-state-temperatures':ranked(([p,V,n])=>p*1e3*(V/1000)/(8.314*n)),
  'check-heat-ledger':mapping((s,_,[Q,W],[U])=>U+(s.includes('сам совершил')?W:-W)===(s.startsWith('Отдал')?-Q:Q)),
  'check-iso-volume':choice((s,[n],{q,v:[Q]})=>{
    if (q.includes('жёстком')) return /не совершил работы|Давление газа выросло/.test(s)||s.includes('увеличилась')&&n===Q;
    return /энергия не изменилась|Давление газа уменьшилось/.test(s)||s.includes('получил')&&n===Q;
  }),
  'check-engine-order':ranked(([heat,out])=>1-out/heat),
  'check-signed-energy':mapping((_,__,[q,u],[dE])=>q*u+dE===0),
  'check-capacitor-sort':ranked(([Q,C])=>Q*(Q/C)/2),
  'check-source-ledger':mapping((_,__,[A,I],[V],{v:[r,Q]})=>(V+I*r)*Q===A),
  'check-load-order':ranked(([I],_,{v:[E,r]})=>E*I-I*I*r),
  'check-hidden-loss':choice((s,[d],{v:[P,E,i,U,j]})=>{
    const lossA=E*i-P,lossB=U*j-P;
    return Math.abs(lossA-lossB)===d && s.startsWith(lossA>lossB?'У первого':'Во втором') && s.includes('разности полных');
  }),
  'check-loop-intervals':mapping((_,__,[a,b],[emf],{g})=>{
    const flux=t=>g.find(([x])=>x===t)[1];
    return emf*(b-a)===flux(a)-flux(b);
  }),
  'check-coil-ranking':ranked(([L,I])=>L*I*I/2),
  'check-calibrated-thermometer':calc('°C',([t,a,u,b,U,I])=>t+(U-a*I)*(u-t)/((b-a)*I)),
  'check-ion-ranking':ranked(([q1,q2,t])=>q1/t+q2/t),
  'check-tube-samples':choice((s,n,{g})=>{
    const [[t,l],[u,m],[v,k]]=g;
    if(s.startsWith('Все'))return m*t===l*u&&k*t===l*v;
    if(s.includes('согласуются с изобарной'))return n[0]===t&&n[1]===u&&m*t===l*u;
    if(s.startsWith('Для'))return n[0]===v&&n[1]*t===v*l;
    if(s.includes('меньше ожидаемой'))return k+n[1]===v*l/t;
    if(s.includes('остался'))return m===k;
    const length=T=>g.find(([x])=>x===T)[1];
    const [a,b,c]=n;
    return s.startsWith('При')?close(length(a),b*length(c)):close(length(b),c*length(a));
  }),
};
