import { calc, choice, links, mapping, ranked } from '../oracle.mjs';

export default {
  'spring-offset': choice((s,[f],{v:[n,step,display],q})=>{
    const zero=n*step*(q.includes('отрицательных')?-1:1);
    return Math.abs(f+zero-display)<1e-10;
  }),
  'support-share': calc('усл. ед.',([a,b,c,d,x,y,z])=>d+(a-x)+(b-y)+(c-z)),
  'elastic-size': calc('мм',([loaded,free],_,form,q)=>(loaded-10*free)*(q.includes('растянута')?1:-1)),
  'force-description': choice(/Точки приложения/,/Направление действия/),
  'force-scale': calc('раз',([a,b])=>b*10/a),
  'force-effect-v2': choice(/стал двигаться быстрее|сплющился|начал двигаться вверх/,
    /скорость.*упала|сжался|в противоположную сторону/),
  'gravity-ratio': calc('раз',([m,M])=>M/(m/1000)),
  'earth-v2': choice(/Из центра шара вертикально вниз/,/Оставить начало в центре.*вертикально вниз/),
  'gravity-density': ranked(([d,V])=>d*V),
  'elastic-contact': choice(/к светильнику.*вверх/,/на чемодан вверх/),
  'elastic-direction': choice((s,_,{q})=>q.includes('сместили вправо')?/растянули.*влево/.test(s):/сжали.*вправо/.test(s)),
  'elastic-recovery-v2': choice(/снова стала|снова получил/,/вернулся к исходной|приняла исходную/),
  weight: choice(/Скворечник тянет шнур/,/Чайник давит/),
  'weightless-v2': choice(/перестаёт давить|Земля по-прежнему/,/перестаёт растягивать нить|Масса груза сохраняется/),
  'uniform-lift-v2': choice(/прежним.*растяжение/,/У средней метки, поскольку вес/),
  dynamometer: calc('Н',([a,b,n,k])=>(a*(n-k)+b*k)/n),
  'mass-from-force': calc('г',([a,b,g])=>1000*(b/g-a/g)),
  'force-units-v2': ranked(([n],s)=>n*(s.endsWith(' мН')?1:s.endsWith(' кН')?1e6:1000)),
  graduation: mapping((l,r,[n],[f],{v:[m,g]})=>f*1000===m*g*n),
  resultant: choice((s,[x],{v:[a,b,c]})=>x*(s.includes('вправо')?1:-1)===a+b-c),
  balance: calc('Н',([right,left])=>right-left),
  'one-body': choice(/Притяжение книги|действующую на книгу/,/тяжести фонаря|тросик тянет фонарь/),
  sliding: choice((s,[n],{q,v:[,f]})=>n===f&&s.includes(q.includes('вправо')?'влево':'вправо')),
  'friction-data': calc('Н',([a,b],g)=>g.find(([x])=>x===b)[1]-g.find(([x])=>x===a)[1]),
  reduce: choice(/ролики|Смазать/,/катки|уменьшив прижатие/),
  'platform-plot': choice((s,[u,v],{g})=>v===0&&g.every(([t,x])=>x===u*t)),
  'round-trip': calc('м/с',([L,t,w,u])=>L/(30*(t+w+u))),
  'brake-v2': choice((s,_,{q})=>s.includes('неуравновешенные')||s.startsWith('Груз ещё движется '+q.match(/ехала (вправо|влево)/)[1])),
  'suspended-sample': calc('г/см³',([weight,V,g])=>weight/(g*V)*1000),
  agents: links([[/Сила тяжести/,/Земля тянет/],[/^Вес/,/Груз тянет/],
    [/Сила упругости/,/Шнур тянет/],[/крепления/,/Крюк|Штатив/]]),
  'traction-plot-v2': calc('Н',([tow,back],g)=>{
    const speed=g.at(-1)[1]/g.at(-1)[0];
    if (speed<=0 || !g.every(([time,path])=>path===time*speed)) return NaN;
    return tow-back;
  })
};
