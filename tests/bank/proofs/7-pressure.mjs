import { calc, choice, ranked, mapping } from '../oracle.mjs';

export default {
  'piston-map': mapping((l,r,[area],[force],{v:[original,load]})=>original*force===area*load),
  'gas-control': calc('кПа',([a,b,c,d],_,form,q)=>q.includes('В жёстком сосуде')?b-a:c-d),
  feet: calc('кПа',([F,S],_,f,q)=>10*F/S/(q.includes('четырёх')?4:3)),
  'turn-block': choice((s,[k],{v:[a,b,c,d]})=>k===Math.max(a*b,c*d)/Math.min(a*b,c*d)
    &&s.includes(a*b<c*d?'уменьшится':'возрастёт')),
  pads: ranked(([f,S])=>f/S),
  'gas-wall': choice(/частицы.*ударяются/i),
  'gas-change-v2': choice(/Объём уменьшают|Температуру повышают/,/увеличивая объём|Газ охлаждают/),
  'gas-trend': choice((s,[d],{g})=>d===g[0][1]-g[2][1]&&/в каждом следующем опыте ниже/.test(s)&&g[0][1]>g[1][1]&&g[1][1]>g[2][1]),
  'pascal-v2': calc('кПа',([S,F])=>10*F/S),
  'pascal-area': calc('Н',([p,S])=>p*S/10),
  transmission: choice((s,[d],{v:[a,b,c]})=>d-b===c-a&&s.includes('одинакова')),
  depth: calc('кПа',([H,h,d,g])=>d*g*(H-h)*1e-5),
  'pressure-plot': calc('кг/м³',([,,G],g)=>g[1][1]/(G*g[1][0]/100)),
  bottom: choice((s,[k],{v:[a,b]})=>k*a===b&&s.startsWith('Давления равны')),
  level: calc('см',([left,d],_,f,q)=>left+(q.includes('выше левого')?-d:d)),
  connected: calc('см',([a,x,b,y])=>x+(y-x)*b/(a+b)),
  'level-instrument-v2': choice(/оставить оба конца открытыми|дождаться покоя|совместить поверхность воды/i,
    /вода колеблется|полностью перекрывающий|повысить в нём давление/),
  'gas-mass': calc('г',([a,b])=>(b-a)*1000),
  'weigh-gas': calc('Н',([d,L,g])=>d*g*L/1000),
  'atmosphere-v2': choice(/Нижние слои обычно плотнее|обычно больше масса/,/удерживает воздух|препятствует оседанию/),
  'barometer-convert': calc('Па',([before,after,ref,p])=>(after-before)*p/ref),
  'suction-v2': choice(/в пипетке.*ниже атмосферного/,/над водой.*сильнее/),
  outside: calc('Н',([p,S])=>p*S/10),
  rise: calc('м',([a,b,h,d])=>(a-b)*h/d),
  'u-tube': calc('кПа',([a,b,p,d,g])=>p+(b-a)*d*g/1e5),
  gauge: choice((s,[p],{v:[ex,atm]})=>p-ex===atm&&s.includes('прибавляют')),
  'lid-load': calc('кПа',([S,m,p,g])=>(p*S+10*m*g)/S),
  'closed-gas-v2': choice((s,[n],{v:[a,b]})=>{
    if (s.startsWith('Плотность')) return s.includes('уменьшилась')?n*a===b:n*b===a;
    if (s.includes('молекул')) return s.includes('больше')?a>b:a<b;
    return s.startsWith('Давление')&&(s.includes('выросло')?b<a:b>a);
  }),
  tower: calc('кПа',([a,b,d,g])=>d*g*(a-b)/1e3),
  'weather-vessel': calc('кПа',([first,last,x])=>x-(last-first))
};
