import { calc, choice, mapping, ranked, sequence } from '../oracle.mjs';

const polarity = (sgn) => sgn > 0 ? 'положительный' : 'отрицательный';
const same = action => action==='отталкивает' ? 1 : -1;
export default {
  'induced-balance': calc('усл. ед.',([q,r])=>-(q+r)),
  'sphere-transfer': calc('усл. ед.',([initial])=>initial/2-(initial/2)/2),
  'charge-groups': calc('шариков',([total,negative],_,form,q)=>{
    const probe=q.includes('отталкивается от отрицательного')?-1:1;
    const select=probe*(q.includes('шариков притянутся')?-1:1);
    return select===1 ? total-negative : negative;
  }),
  'charge-chain': choice((s,_,{q})=>{
    const [first,second]=q.match(/отталкивает|притягивает/g);
    const b=(q.includes('У А заряд положительный')?1:-1)*same(first);
    return s===polarity(b)+' и '+polarity(b*same(second));
  }),
  'both-charged-v2': choice(/порознь.*новой нейтральной/,/этот опыт не различает/),
  repel: choice((s,_,{q})=>s.endsWith(polarity((q.includes('положительно')?1:-1)*(s.startsWith('Её')?1:-1)))),
  'bridge-v2': choice(/Сплошным.*зачищенными/,/сухая пластмасса/),
  'hold-charge-v2': choice(/сухую пластмассовую|сухую стеклянную|сухой шёлковой/,
    /медным проводом|солёной водой|босиком на влажном/),
  'material-v2': choice(/Обычно воздух.*при грозовом/,/плёнка может дать путь/),
  'induced-sides': choice((s,_,{q})=>{
    const source=q.includes('положительным')?1:-1;
    return s==='Ближний '+polarity(-source)+', дальний '+polarity(source);
  }),
  'induced-order-v2': sequence([/^Поднести/,/^Разомкнуть/,/^Отдалить/,/^Восстановить/],[/^Разорвать/,/^Унести/,/^Записать/,/^Снова/]),
  'induction-return-v2': choice((s,_,{q})=>{
    if (s.startsWith('Пока предмет рядом')) return q.includes('К левой')?
      s.includes('левая сфера заряжена отрицательно'):s.includes('правая сфера заряжена положительно');
    return /снова нейтральны|до нейтральности сфер/.test(s);
  }),
  discreteness: choice((s,[n],{q})=>Number.isInteger(n)&&Math.sign(n)===(q.includes('получило')?-1:1)),
  'electron-count': calc('электронов',([q,,e])=>-q*1e-17/(e*1e-19)),
  separation: choice((s,[v],{q,v:[m]})=>v===(q.includes('со второй')?m:-m)),
  neutrality: calc('e',([p,,e])=>p-e),
  'ion-map': mapping((l,r,[p,e],[z])=>p-e===z),
  'electron-shell-v2': choice((s,[x],{q,v:[p]})=>{
    const z=q.includes('отдал')?1:-1;
    if (s.startsWith('При изменении')) return s.includes('заряд ядра не изменился');
    return s.startsWith('Электронов') ? x===p-z : s.startsWith('Ион')&&s.includes(z>0?'положительным':'отрицательным');
  }),
  'field-v2': choice(/отклонение.*разрядили/,/смене знака.*направление отклонения/),
  'field-rank-v2': ranked(([v],s)=>s.endsWith('мДж')?v:1000*v),
  'field-sum': calc('усл. ед.',([sum,a])=>sum-a),
  'work-charge': calc('Дж',([kV,mC])=>kV*mC),
  'voltage-plot': calc('В',(_,g)=>g.at(-1)[1]/g.at(-1)[0]),
  'split-work': choice((s,[w],{v:[q,a,b]})=>w===q*a+q*b&&s.includes('сумму'))
};
