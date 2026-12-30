import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'two-moments':calc('Н·м',([x,a,y,b])=>(x*a-y*b)/100),
  'line-of-action':choice((s,[M,x],{v:[r,F,d]})=>x===d&&100*M===F*d),
  'torque-pairs':mapping((l,r,[x],[M],{v:[F]})=>{
    const sign=(l.includes('Справа')?1:-1)*(l.includes('вверх')?1:-1);
    return M*100===sign*x*F;
  }),
  'pivot-location':calc('см',([L,f,g])=>L/(1+f/g)),
  'movable-pulley':choice((s,[v],{v:[b,p]})=>2*v===p+b),
  'lever-change-v2': choice((s,[x,y],{v:[a,b]})=>a*y===b*x),
  'incline-pull':calc('Н',([P,h,L,e])=>P*(h/L)*100/e),
  'slope-graph':calc('%',(_,[,[x,y]])=>100*y/x),
  'no-free-work-v2': choice((s,[F,d],{v:[P,h]})=>F*d>=P*h),
  'plumb-v2': sequence([/за край/,/Отметить на теле/,/за другую точку/,/вторую вертикаль/],
    [/Выбрать на фигуре/,/Свободно подвесить/,/Провести на фигуре/,/Отметить общую точку/]),
  'tip-limit':calc('см',([w,x])=>(w-2*x)/2),
  'restore-or-roll-v2': choice(/нижней точке сферической чаши|центр тяжести под осью/,
    /на вершине гладкого выпуклого купола|с центром тяжести строго над ней/),
  'buoyancy-difference':calc('см³',([a,b,r,g])=>1e6*(a-b)/(r*g)),
  'depth-graph-v2': choice((s,[x,y],{g,v:[h]})=>{
    const full=g.at(-1)[1];
    if (s.includes('постоянным объёмом')) return g.at(-2)[1]===full;
    if (y===undefined) return x===h&&g.some(([a,b])=>a===h&&b===full);
    return g.some(([a,b])=>x===a&&y===b);
  }),
  'buoyancy-pairs':ranked(([p,v])=>p*v/1000),
  'waterline':calc('т',([r,V,M,m])=>V*r/1000-(M+m)),
  'aerostat-load':choice((s,[x],{v:[V,r,p,M]})=>close(x+M,V*(r-p))),
  'less-draft-v2': choice((s,_,{v:[a,b]})=>{
    if (s.startsWith('Объём')) return s.includes('возрастёт')?a>b:a<b;
    return s.startsWith('Выталкивающая сила')||/по-прежнему равна массе|воды не изменится/.test(s);
  }),
  'winch-handle':calc('Н',([P,r,L])=>P/(2*(L/r))),
  'lift-rope-work':calc('Дж',([s,F,P])=>(F-P/2)*s),
  'tip-torque':choice((s,[b,a],{v:[P,F,h,d]})=>b>a&&100*b===h*F&&100*a===P*d&&s.startsWith('Начнётся')),
  'pontoon':calc('Н',([S,h,r,g])=>S*h*r*g/100)
};
