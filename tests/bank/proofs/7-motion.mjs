import { calc, choice, mapping, ranked } from '../oracle.mjs';

export default {
  'relative-mark': calc('см',([a,b,c,d],_,form,q)=>((d-b)-(c-a))*(q.includes('приблизилась')?-1:1)),
  rest: choice(/Стенки.*вагона/,/Двери.*каюты/),
  'two-views-v2': choice(/^Пассажир (движется относительно стены|покоится относительно своей ступени)|Отметка на стене опускается/,
    /Коробка движется относительно стеллажа|Работник покоится относительно тележки|Стеллаж движется относительно работника/),
  comparison: choice(/приближается.*удаляется/,/мимо разных меток/),
  backtrack: calc('м',([a,b])=>b+1000*a),
  time: calc('с',([h,m,t,n])=>3600*(t-h)+60*(n-m)),
  'trace-v2': choice((s,[x],{v:[a,b]})=>/криволинейна/.test(s)||x===a+b),
  speed: calc('м/с',([l,t])=>1000*l/(60*t)),
  'speeds-order-v2': ranked(([x],s)=>x*(s.endsWith('км/ч')?1000:3600)),
  steady: choice((s,[x,y],{v:[,L,z]})=>/^Нет/.test(s)&&x===z&&x+y===L&&x!==y),
  'translation-v2': choice(/Кабина.*без поворота/,/ящик.*направляющим/),
  'path-plot': calc('м/с',([a,b],g)=>{
    const dy=g.find(([x])=>x===b)[1]-g.find(([x])=>x===a)[1];
    return dy/(b-a);
  }),
  'speed-plot': calc('м',([a,b],g)=>g.every(([,v])=>v===g[0][1])?(b-a)*g[0][1]:NaN),
  slope: choice((s,[d],{g:[,[t,x]],v:[T,y]})=>d===Math.abs(x/t-y/T)&&s.includes(x*T>y*t?'первый':'второй')),
  'plot-links': mapping((l,r,[t],[s],{g})=>g.find(([x])=>x===t)[1]*t===s),
  'pause-v2': calc('м/с',([x,t,d,y,u])=>(x+y)/(60*(t+d+u))),
  'two-speeds': choice((s,[n],{v:[t,a,u,b]})=>n*(t+u)===a*t+b*u && s.includes('весь путь')),
  'route-plot': calc('м/с',([t],g)=>g.at(-1)[1]/t),
  'time-budget': calc('мин',([s,m,v])=>(60*s-v*m)/v),
  inertia: choice(/сохраняет движение вправо/,/сохранить покой/),
  coast: calc('м',([v,t])=>v*t),
  'resistance-v2': choice(/Покрытие влияет|возможно действие/,/Вода может|сохранила бы/),
  'density-plot': calc('кг/м³',([tare],g)=>(g.at(-1)[1]-tare)/1000/(g.at(-1)[0]*1e-6)),
  void: calc('см³',([V,m,d])=>(d*V-m)/d),
  'mass-inertia': choice((s,[x],{v:[p,a,q,b]})=>s.includes(p*a>q*b?'первой':'второй')&&x===Math.abs(p*a-q*b)),
  'density-links': mapping((l,r,[m,v],[d])=>m*1000===d*v)
};
