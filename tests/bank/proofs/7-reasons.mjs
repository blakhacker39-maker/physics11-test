import { choice } from '../oracle.mjs';

export default {
  'explain-body': choice((s,_,{q})=>q.includes('разрезали')
    ? /^Стало больше тел\. .*отдельных предмета из одного и того же вещества/u.test(s)
    : /^Стало меньше тел\. .*отдельных предмета сменились одним из того же вещества/u.test(s)),
  'explain-unit': choice((s,[cm],{v:[x,y]})=>{
    const longer=x>100*y?'Красная':'Чёрная';
    return s.startsWith(longer+'.') && s.includes('В одном метре сто сантиметров') && cm===100*y;
  }),
  'explain-time': choice((s,[seconds],{v:[whole,more,decimal]})=>{
    const first=60*whole+more>60*decimal;
    return s.startsWith(first?'Первая.':'Вторая.') && /половин[уа] минуты/u.test(s) &&
      seconds===60*(decimal-whole);
  }),
  'explain-offset': choice((s,[length,a,b],{v:[step,start,end]})=>{
    let intervals=0;
    for (let p=start;p<end;p+=step) intervals++;
    return length===intervals*step && a===start && b===end && s.includes('промежутков');
  }),
  'explain-flat': choice((s,_,{q,v:[start,end,level]})=>{
    const isPath=q.includes('по вертикали — пройденный путь');
    const distance=isPath?0:(end-start)*level;
    return distance===0 ? /^Стояла\. Пройденный путь.*не увеличился/u.test(s)
      : s.startsWith('Двигалась. Каждую секунду') && s.endsWith('ещё '+level+' м');
  }),
  'explain-sample': choice((s,_,{v:[mass,vol],q})=>{
    const ratio=q.includes('оставшейся')?vol/mass:mass/vol;
    return ratio===1 ? /^Не изменилась\. На единицу объёма приходится та же масса/u.test(s)
      : ratio===0.5 && /^Меньше\..*на единицу объёма приходится вдвое меньше/u.test(s);
  })
};
