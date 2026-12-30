import { calc, choice, ranked } from '../oracle.mjs';

// x right, y up, positive current out of the page. The field is tangent to the
// counterclockwise circle for positive current. Test the components separately.
const field = (x,y,current) => {
  const [bx,by]=[-y*current,x*current];
  return bx>0?'вправо':bx<0?'влево':by>0?'вверх':'вниз';
};
export default {
  'core-load': calc('г',(v,g,form,q)=>{
    const currents=q.match(/\d,\d А/gu);
    const comparable=g.filter(([i])=>currents.indexOf(currents[i-1])!==currents.lastIndexOf(currents[i-1]));
    return comparable.length===2 ? Math.abs(comparable[0][1]-comparable[1][1]) : NaN;
  }),
  'needle-sweep': calc('°',([a,b],_,form,q)=>{
    const signs=q.match(/влево|вправо/gu).map(w=>w==='влево'?-1:1);
    return Math.abs(a*signs[0]-b*signs[1]);
  }),
  'compass-bearing': calc('°',([,full,south])=>(south+full/2)%full),
  'magnet-cuts': calc('полюсов',([cuts])=>2*cuts),
  'electric-work': calc('Дж',([u,i,t])=>60*t*i*u/1000),
  joule: calc('Дж',([r,t,i,s,j])=>r*(t*i*i+s*j*j)),
  'power-chart': ranked(([u,i])=>u*i),
  'same-voltage-power-v2': choice((s,[k],{v:[a,b]})=>s.includes(a<b?'первом':'втором')&&k*Math.min(a,b)===Math.max(a,b)&&s.includes('U²/R')),
  'saving-v2': calc('кВт·ч',([n,a,b,h,d])=>n*h*d*(a-b)/1000),
  protection: choice((s,[i],{v:[u,a,b,limit]})=>i*u===a+b&&s.startsWith(i>limit?'Да':'Нет')),
  'fuse-v2': choice(/проходит через вставку|плавится и разрывает/,/Разрыв последовательного|ограничило дальнейший/),
  'split-magnet': choice((s,_,{q})=>s===(q.includes('слева северный')?'S и N':'N и S')),
  'magnet-test': choice((s,_,{q})=>{
    const north=q.includes('отталкивает обращённый к нему северный');
    return /^Это|Он притягивает/.test(s)&&s.includes((s.startsWith('Это')===north)?'северный':'южный');
  }),
  'magnet-order-v4': choice((s,_,{v:[l,c,r]})=>Math.min(l,r)>c&&s.includes('сильнее середины'),
    (s,_,{v:[r,c,t]})=>Math.min(r,c)>t&&s.startsWith('Т приходится на середину')),
  compass: choice((s,_,{q})=>s===(q.includes('влево')?'вправо':'вверх по рисунку')),
  'field-lines': choice((s,_,{q})=>s===(q.includes('N слева')?'Над магнитом вправо, внутри влево':'Над магнитом влево, внутри вправо')),
  'filings-v2': choice(/форму линий|Северный конец|непрерывной линией поля/,
    /как изгибаются|Компас показывает|после удаления опилок/),
  oersted: choice((s,_,{q})=>s.endsWith(q.includes('к западу')?'к востоку':'к западу')),
  'test-current-v2': choice(/до замыкания|противоположных направлениях/,
    /передвинуть стрелку ближе|стальной инструмент/),
  'micro-magnets-v2': choice(/направлены согласованно/,/стали различными.*скомпенсировались/),
  'straight-wire': choice((s,_,{q})=>s===field(Number(q.includes('справа')),Number(q.includes('сверху')),q.includes('из листа')?1:-1)),
  coil: choice((s,_,{q})=>s===(q.includes('против часовой')?'северный полюс, поле к наблюдателю':'южный полюс, поле от наблюдателя')),
  'iron-core': choice(/в той же катушке.*обоих опытах/),
  'charged-spheres-v3': choice((s,_,{q})=>/при сближении.*притянутся/i.test(s)||s.startsWith(q.includes('положительно')?'Первая заряжена отрицательно':'Первая заряжена положительно')),
  'ion-total': calc('e',([n,p,e])=>p*n-e*n),
  'path-work': calc('Дж',([x,y,i,t])=>t*i*(x+y)/1000),
  'supply-test-v3': choice(/превращает энергию|тот же путь|Напряжение измеряют между/,/^Генератор получает механическую|^Если убрать Р|два провода от С/),
  'wire-load': calc('А',([l,S,p,R,U])=>U*S/(p*l+R*S)),
  'current-reserve-v2': calc('Вт',([U,i,a,b])=>U*(i-a/U-b/U)),
  'pole-compass': choice((s,_,{q})=>s.startsWith(q.includes('к ближайшему')?'Ближайший южный':'Ближайший северный')),
  'reverse-field': choice((s,_,{q})=>s===field(0,-1,q.includes('из листа')?-1:1))
};
