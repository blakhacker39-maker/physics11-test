import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'practical-stiffness-order-v2': ranked(([m,t],_,{v:[n]})=>m*1e-3*(2*Math.PI*n/t)**2),
  'practical-scale-errors': mapping((l,r,_,[factor])=>{
    const corrections = [
      [/период записан вдвое больше|время двух циклов/, 1/2**2],
      [/период записан вдвое меньше|половину периода/, 1/0.5**2],
      [/полный промежуток|синус угла преломления/, 2],
      [/синус угла падения|до экрана/, 0.5]
    ];
    const rule = corrections.find(([pattern])=>pattern.test(l));
    return rule && rule[1]===(r.endsWith('меньше')?1/factor:factor);
  }),
  'lab-pendulum-v2': calc('мс',([n,t,N,T])=>1000*Math.abs(t*N-T*n)/(n*N)),
  'lab-amplitude-v3': choice((s,_,{v:[a,t,x,b,u,y]})=>Math.max(t-x,u-y)<=Math.min(t+x,u+y)
    ? s.includes('интервалы перекрываются') : s.startsWith('Интервалы не пересекаются')),
  'lab-gravity':calc('м/с²',([l,n,t,pi])=>(l/100)*(2*pi/(t/n))**2,2),
  'lab-length-bias':choice((s,[L],{v:[l,r],q})=>L===l+(q.includes('верхней')?r:-r)&&
    s.includes(L>l?'занижена':'завышена')),
  'lab-dynamic-k':calc('Н/м',([m,n,t,pi])=>(2*pi*n/t)**2*m/1000,1),
  'lab-plot-k-v3': choice((s,_,{g})=>{
    const [a,b,c]=g.map(([m,t])=>t/m);
    if (s.startsWith('Оценка')) return close(a,b)&&close(b,c);
    if (s.includes('утроился')) return close(g[2][1],3*g[0][1]);
    if (s.startsWith('В первых')) return close(a,b);
    if (s.startsWith('В третьем')) return c<a;
    if (s.startsWith('При максимальной')) return c>Math.max(a,b);
    if (s.startsWith('Для большей')) return c<Math.min(a,b)&&!close(a,c);
    return close(g[1][1],4*g[0][1]);
  }),
  'lab-grating':calc('нм',([n,L,s])=>s*500000/(n*L)),
  'lab-zero':choice((s,[x,d],{v:[a,b]})=>x-d===a&&x+d===b),
  'lab-refraction':calc('ед.',([a,b,c,d])=>(a+c)/(b+d)),
  'lab-unequal-radii':choice((s,[a,b,c,d],{v:[x,R,y,r]})=>a===x&&b===R&&c===y&&d===r),
  'lab-lens-average':calc('дптр',([d,a,b,c])=>100/d+300/(a+b+c)),
  'lab-lens-exchange-v2': choice((s,[a,b],{v:[d,f]})=>(a+b)*d*f===(d+f)*a*b),
  'practical-gravity-ratio-v2': choice((s,_,{v:[a,b,n,t,m,u]})=>{
    const x=a*n*n*u*u, y=b*m*m*t*t;
    return x===y?s.includes('длины к квадрату периода совпадают'):y<x&&s.includes('длины к квадрату периода у второго меньше');
  }),
  'practical-spring':calc('г',([a,n,t,m,u])=>a*(u*n)**2/(m*t)**2),
  'practical-image-scale-v2': choice((s,_,{q})=>s.startsWith('Расчёт показателя')||
    (q.includes('Все линейные')?s.startsWith('Расчёт длины волны'):s.includes('завышена в три раза'))),
  'practical-lens-check':calc('мм',([d,f,l])=>Math.abs(l-10/(1/d+1/f)))
};
