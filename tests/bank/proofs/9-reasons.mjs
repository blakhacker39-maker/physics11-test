import { choice } from '../oracle.mjs';

export default {
  'explain-sum': choice((s,[length],{v:[a,b],q})=>{
    const vertical=q.includes('вертикали');
    const direction=vertical?(a>b?'Вверх':'Вниз'):(a>b?'Вправо':'Влево');
    const reference=vertical?(a>b?'c':'d'):(a>b?'a':'b');
    return s.startsWith(direction+'.') && length===Math.abs(a-b) &&
      s.includes('компенсации') && s.endsWith('сторону '+reference);
  }),
  'explain-gap': choice((s,[dx],{v:[x,y,v,w=v]})=>{
    const gap=Math.abs(y-x), after=Math.abs((y+w)-(x+v));
    return after===gap
      ? s.startsWith('Не изменится. Обе координаты уменьшатся') && dx===-v && w===v
      : after<gap && s.startsWith('Сократится. Левая модель сдвинется вправо') && dx===v && -w===dx;
  }),
  'explain-braking': choice((s,_,{v:[dt,start,end]})=>{
    const acceleration=(end-start)/dt;
    return s.startsWith(acceleration>0?'Положительный.':'Отрицательный.') &&
      (start*acceleration>0 ? /растёт.*вместе со скоростью/u : /убывает.*против скорости/u).test(s);
  }),
  'explain-arm': choice((s,[before,after],{v:[x,y,u,v]})=>{
    // z component of r × F for vertical unit force (0,−1).
    const moment=(a,b)=>Math.abs(-a-0*b);
    const a=moment(x,y), b=moment(u,v);
    return a===b
      ? s.startsWith('Не изменится. Обе линии действия') && before===a
      : b<a && s.includes('Уменьшится. Расстояние до вертикальной линии действия') && before===a && after===b;
  }),
  'explain-ramp': choice((s,_,{v:[l,m,x,y=x]})=>{
    // Use the force needed per unit of useful work, not the authored answer.
    const f=100/(l*x), h=100/(m*y);
    return h*m===f*l ? /^Такая же\. Полезные работы равны.*доля.*одинакова/u.test(s)
      : h*m<f*l && /^Меньше\. Полезная работа та же.*на больший КПД/u.test(s);
  }),
  'explain-projection': choice((s,[a,b],{v:[force,cosine,parallel]})=>{
    const first=force*cosine;
    return s.startsWith(first>parallel?'В первом.':'Во втором.') &&
      s.includes('Проекция тяги') && a===Math.max(first,parallel) && b===Math.min(first,parallel);
  }),
  'explain-net': choice((s,[change],{v:[pull,drag,k]})=>{
    const end=k+pull+drag;
    return end>0 && change===end-k && (end>k
      ? s.startsWith('Увеличится. Суммарная работа положительна')
      : s.startsWith('Уменьшится. Суммарная работа отрицательна'));
  })
};
