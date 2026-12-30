import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'lab-pendulum':calc('мс',([n,t,N,T])=>1000*Math.abs(t*N-T*n)/(n*N)),
  'lab-amplitude':choice((s,_,{v:[a,t,x,b,u,y]})=>Math.max(t-x,u-y)<=Math.min(t+x,u+y)&&s.includes('интервалы перекрываются')),
  'lab-gravity':calc('м/с²',([l,n,t,pi])=>(l/100)*(2*pi/(t/n))**2,2),
  'lab-length-bias':choice((s,[L],{v:[l,r],q})=>L===l+(q.includes('верхней')?r:-r)&&
    s.includes(L>l?'занижена':'завышена')),
  'lab-dynamic-k':calc('Н/м',([m,n,t,pi])=>(2*pi*n/t)**2*m/1000,1),
  'lab-plot-k':choice((s,_,{g})=>s.startsWith('Оценка')?g.every(([m,t])=>close(m/t,g[0][0]/g[0][1])):
    s.includes('утроился')&&close(g[2][0],3*g[0][0])&&close(g[2][1],3*g[0][1])),
  'lab-grating':calc('нм',([n,L,s])=>s*500000/(n*L)),
  'lab-zero':choice((s,[x,d],{v:[a,b]})=>x-d===a&&x+d===b),
  'lab-refraction':calc('ед.',([a,b,c,d])=>(a+c)/(b+d)),
  'lab-unequal-radii':choice((s,[a,b,c,d],{v:[x,R,y,r]})=>a===x&&b===R&&c===y&&d===r),
  'lab-lens-average':calc('дптр',([d,a,b,c])=>100/d+300/(a+b+c)),
  'lab-lens-exchange':choice((s,[a,b],{v:[d,f]})=>(a+b)*d*f===(d+f)*a*b),
  'practical-gravity-ratio':choice((s,_,{v:[a,b,n,t,m,u]})=>s.includes('длины к квадрату')&&a*n*n*u*u===b*m*m*t*t),
  'practical-spring':calc('г',([a,n,t,m,u])=>a*(u*n)**2/(m*t)**2),
  'practical-image-scale':choice(s=>s.endsWith('прежний результат')),
  'practical-lens-check':calc('мм',([d,f,l])=>Math.abs(l-10/(1/d+1/f)))
};
