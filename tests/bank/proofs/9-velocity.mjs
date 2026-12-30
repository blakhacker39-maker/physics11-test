import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'origin-backtrack':calc('м',([v,t,x])=>x+v*1000*t/3600),
  'law-of-motion':choice((s,[x,u],{q,v:[t,x0,speed]})=>{
    const v=s.includes('− ')?-u:u;
    return x===x0&&v===(q.includes('против')?-speed:speed);
  }),
  'uniform-trace-v2': choice((s,a)=>a.slice(2).every((x,i)=>x-a[i+1]===a[1]-a[0])),
  'line-slope':calc('м/с',(_,[[t,x],[u,y]])=>(y-x)/(u-t)),
  'velocity-rectangle-v2': choice((s,[l,d],{g,v:[a,b]})=>d===g[0][1]*(b-a)&&l===Math.abs(d)),
  'meeting-criterion-v3': choice((s,[x],{v})=>s.includes('скоростей различны')||x===v[1]),
  'round-trip':calc('м/с',([d,a,b])=>2/(a/d+b/d)),
  'two-means':choice((s,[u,v],{v:[a,t,w,b,h]})=>close(u*(t+w+h),a+b)&&close(v*(t+w+h),a-b)),
  'speed-reader-v2': choice((s,[t,v],{g})=>{
    if (s.includes('в начале и конце')) return g[0][1]===g.at(-1)[1];
    if (s.startsWith('От ')){
      const part=g.filter(([a])=>a>=t&&a<=v);
      return part.length>=2&&part.slice(1).every(([,b],i)=>s.includes('убывает')?b<part[i][1]:b>part[i][1]);
    }
    if (s.startsWith('Средняя')){
      const d=g.slice(1).reduce((sum,[x,y],i)=>sum+(x-g[i][0])*(y+g[i][1])/2,0);
      return d===t*(g.at(-1)[0]-g[0][0]);
    }
    return g.some(([x,y])=>x===t&&v===y);
  }),
  'walkway':calc('м/с',([u,v])=>v-u),
  'cross-current':choice((s,[v],{v:[a,b]})=>s.includes('вниз')&&v*v===a*a+b*b),
  'carriage-match':mapping((l,r,[x],[y],{v:[w]})=>y-x===w),
  'signed-acceleration':calc('м/с²',([t,a,b])=>(b-a)/t),
  'accelerating-or-not':choice((s,[v,a])=>v*a>0),
  'acceleration-order-v2': ranked(([a,b,t])=>(b-a)/t)
};
