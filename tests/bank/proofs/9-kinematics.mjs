import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'reverse-time':calc('с',([v,a])=>Math.abs(v)/a),
  'reverse-interval':choice((s,[t],{g})=>s.startsWith('Проекция')?
    g.every(([x,y])=>close(y,g[0][1]*(1-x/g[1][0]))):
    s.startsWith('После')&&t===g[1][0]&&g.at(-1)[1]<0),
  'new-speed':ranked(([u,a],s,{v:[t]})=>u+a*t),
  'last-second':calc('м',([a,t])=>a*(t-0.5)),
  'motion-shift':choice((s,[p],{v:[_,x,u,a,t]})=>2*(p-x)===(u+(u+a*t))*t),
  'vertex-data':choice((s,[x],{g:[[t,a],[u,b],[w,c]]})=>
    s.startsWith('Разворот')?x===b:s.startsWith('Путь составил')&&x===Math.abs(b-a)+Math.abs(c-b)),
  'rpm':calc('рад/с',([n,pi])=>pi*n/30),
  'two-marks':choice((s,[n],{v:[a,b]})=>s.startsWith('Периоды')||(s.includes('линейной')&&n*a===b)),
  'periods':mapping((l,r,[t],[T],{v:[n]})=>n*T===t),
  'normal-speed':calc('м',([v,a])=>v**2/a),
  'normal-direction':choice(/^влево, к центру/,/^вверх, к центру/),
  'centripetal-order':ranked(([r,w])=>(r*w)**2/r),
  'camera':choice(/^Положение метки на ободе.*основанием/),
  'map-sum':calc('м',([x,y,z])=>Math.hypot(x-z,y)),
  'passing-graph':calc('с',([_,x,v],[[t,a],[u,b]])=>(a-x)/(v-(b-a)/(u-t))),
  'closed-run':choice((s,[v],{v:[t,d]})=>s.includes('пути')?t*v===d:s.includes('перемещения нулевая')),
  'drift-direction':choice((s,[x,y],{v:[u,v]})=>s.includes('против')&&x===u&&x*x+y*y===v*v),
  'turn-graph':choice((s,[p,l],{v:[x],g})=>{
    const dx=g.slice(1).map(([t,v],i)=>(t-g[i][0])*(g[i][1]+v)/2);
    return p===x+dx[0]+dx[1]&&l===dx.map(Math.abs).reduce((a,b)=>a+b);
  }),
  'same-belt':choice(/Угловая скорость|Центростремительное ускорение/)
};
