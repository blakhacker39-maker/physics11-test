import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'lab-time-error':calc('%',v=>{
    const data=v.slice(0,-1).map(t=>t*1000);
    const avg=xs=>xs.reduce((a,b)=>a+b)/xs.length;
    const t=avg(data);
    return (v.at(-1)+3*avg(data.map(x=>Math.abs(t-x))))*100/t;
  }),
  'lab-repeatability':choice((s,[a,b],{v:[m,u]})=>close((b-a)/2,u)&&close((a+b)/2,m)),
  'lab-trough':calc('м/с²',([s,a,b,c])=>18*s/(100*(a+b+c)**2)),
  'lab-start-bias':choice((s,_,{v:[measured,actual]})=>measured**2<actual**2&&s.startsWith('Оценка завышена')),
  'lab-orbit':calc('м/с',([r,t,n,pi])=>pi*r/50/(t/n)),
  'lab-turn-count':choice((s,[x,y],{v:[n,t]})=>x===t&&y===n-1&&s.startsWith('Разделить')),
  'lab-force-graph':calc('Н/м',(_,[,[x,F],[y,P]])=>(P-F)*1000/(y-x)),
  'lab-hooke-test':choice((s,[d],{v:[a,b,c,x,y,z]})=>d*a===c*x&&d*b===y*c&&d<z&&s.includes('превышает')),
  'lab-friction':calc('ед.',([P,peak,F])=>F/P),
  'lab-traction':choice((s,[x],{v:[P,F,Q,f]})=>s.includes('во втором опыте больше')?f>F:
    s.includes('Обе оценки')&&x*P===F&&x*Q===f),
  'lab-flight':calc('м/с',([h,a,b,c,g])=>(a+b+c)/300*Math.sqrt(50*g/h)),
  'lab-offset':choice((s,[d],{v:[a,b]})=>d+a===b&&s.includes('завышенной')),
  'lab-moment':calc('Н·м',([o,x,f,y,F])=>Math.abs(f*(x-o)+F*(y-o))/100),
  'lab-balance':choice((s,[F,r],{v:[a,d]})=>F*r===a*d),
  'lab-pulley-gain':calc('ед.',([P,F,k])=>(k*F-P)/F),
  'lab-pulley-loss':choice((s,_,{v:[P,B,F]})=>2*F===P+B&&s.includes('с учётом веса блока')),
  'lab-incline':calc('%',([P,F,h,l])=>100*(P/F)*(h/l)),
  'lab-incline-error':choice((s,_,{v:[P,h,F,l]})=>F*l<P*h&&s.includes('Затрат меньше')),
  'lab-liquid':calc('кг/м³',([V,P,T,g])=>(P-T)*1e6/g/V),
  'lab-submerged':choice((s,[x],{v:[a,f,b,g]})=>s.includes('Для обоих')?a-f===x&&b-g===x:s.includes('не испытывает большего')&&b-g===a-f),
  'lab-impact-range':calc('см',([a,b,L,x])=>(a*L-a*x)/b),
  'lab-impact-axis':choice(/Горизонтальная проекция.*постоянна|Вертикальная проекция.*уменьшается/),
  'lab-launch':calc('Дж',([m,h,l,g])=>m*g*l*l/(400000*h)),
  'lab-release':choice((s,[d],{v:[x,F,K]})=>s.startsWith('Энергия пружины')&&close(200*(K+d),x*F)),
  'practical-clock':choice((s,[T,u],{v:[n,t,d]})=>close(n*(T-u),t-d)&&close(n*(T+u),t+d)),
  'practical-trough':calc('см',([s,t,h,g])=>Math.sqrt(800*s*s*h/g)/t),
  'practical-slider':calc('ед.',([F,y,x,P])=>x/y*(F/P)),
  'practical-rope':calc('Н',([P,l,r])=>P*l/(2*r)),
  'practical-submerged':calc('%',([T,B,h,F,l])=>100*(T*h+B*h)/(F*l)),
  'practical-spheres':choice((s,_,{v:[v,u,w]})=>s.includes('проекция импульса сохранилась')?
    v===u+w:s.includes('движения уменьшилась')&&v*v>u*u+w*w)
};
