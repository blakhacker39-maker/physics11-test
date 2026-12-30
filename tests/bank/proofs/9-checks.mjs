import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'check-signed-interval':mapping((_,__,[u,v],[dx],{v:[t]})=>close(dx,u*t+(v-u)/t*t*t/2)),
  'check-catch-up':ranked(([d,b,a])=>d/(b-a)),
  'check-lift-scale':mapping((_,__,[F],[a],{v:[m,g]})=>m*(a+g)===F),
  'check-slide-order':ranked(([m,F,mu],_,{v:[g]})=>F/m-mu*g),
  'check-submerged-load':mapping((_,__,[i],[T],{v:[P,rho,g],g:graph})=>close((P-T)/(rho*g)*1e6,graph.find(([n])=>n===i)[1])),
  'check-raising-block':choice((s,[x],{v:[w,W,h],q})=>{
    const direct=q.includes('равномерно подняли');
    const rise=direct?h:h/2;
    const load=direct?W:w;
    if(s.startsWith('Сам груз'))return x===load;
    if(s.startsWith('Работа по'))return x*100===load*rise;
    if(s.startsWith('Работа тяги'))return x*100===(w+W)*rise;
    if(s.includes('переместили'))return x===2*rise;
    if(s.includes('поднялся'))return x===rise;
    return 2*x===w+W;
  }),
  'check-lever-balance':ranked(([P,l,r])=>P*l/r),
  'check-cart-impulse':mapping((_,__,[a,b],[J],{v:[m],g})=>{
    const p=t=>m*g.find(([x])=>x===t)[1];
    return p(a)+J===p(b);
  }),
  'check-slowing-work':ranked(([m,u,v])=>Math.abs(m*(u-v)*(u+v)/2)),
  'check-spring-fluid':calc('кг/м³',([V,x,y,a],g)=>{
    const [lower,upper]=[g.at(0),g.at(-1)];
    const F=h=>lower[1]+(h-lower[0])*(upper[1]-lower[1])/(upper[0]-lower[0]);
    return (F(x)-F(y))*1e6/(a*V);
  }),
};
