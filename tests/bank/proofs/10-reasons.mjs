import { choice } from '../oracle.mjs';

export default {
  'explain-reverse': choice((s,_,{q})=>{
    const [direction,reason]=s.split('. ');
    // Use the direction of the initial force as positive. The change of
    // the two factors in I (l × B) determines the sign of the new projection.
    const current=q.includes('удвоили')?2:-1;
    const field=q.includes('развернули на 180°')?-1:1;
    const axis=q.includes('вверх')?['Вверх','Вниз']:['Вправо','Влево'];
    return direction===axis[Number(current*field<0)] && (current<0
      ? /Каждый разворот.*два разворота восстанавливают/u.test(reason)
      : /Обращение поля.*увеличение тока меняет только её модуль/u.test(reason));
  }),
  'explain-emf': choice((s,[hi,lo],{v:[a,b,t,c,d,u]})=>{
    const first=Math.abs(a-b)/t, second=Math.abs(c-d)/u;
    return s.startsWith(first>second?'На первом':'На втором') && s.includes('за миллисекунду') &&
      hi===Math.max(first,second) && lo===Math.min(first,second);
  })
};
