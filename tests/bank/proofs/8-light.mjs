import { calc, choice, links, mapping, ranked, sequence } from '../oracle.mjs';
const eyePath = [/Роговица/,/Водянистая/,/Хрусталик/,/Стекловидное/];

export default {
  'pupil-scale': calc('мм',([k,a,b],_,f,q)=>Math.abs(b-a)/k*(q.includes('к слабому')?1:-1)),
  'focus-shift': choice((s,_,{v:[a,b]})=>b===2*a ? /^Приблизить экран, новое фокусное расстояние вдвое меньше/.test(s) :
    a===2*b && /^Отодвинуть экран, фокусное расстояние увеличилось вдвое/.test(s)),
  'ray-turn': calc('°',([a,b])=>Math.abs(90-a-b)),
  'point-scale': calc('м',([L,a,b])=>(b/100)/(a/(100*L))),
  emit: choice(/нить работающей|Светящийся/,/светодиод|Расплавленный/),
  'point-source-v2': choice(/направления на далёкий/,/взаимного расположения светящихся меток/),
  'light-kind': links([[/Солнце|лава/,/^естественный тепловой/],[/Светлячок|организм/,/^естественный холодного/],
    [/Нить|спираль/,/^искусственный тепловой/],[/Светодиод|экрана/,/^искусственный холодного/]]),
  'light-delay': calc('км',([ms,c,k])=>(1000*c+k)*ms/2000),
  'optical-density-v3': ranked(([s,t])=>t/s),
  'sightline-v2': choice(/Прямая.*перекрыта/,/Вернуть первое отверстие на прямую/),
  'surface-angle': calc('°',([glance])=>90-glance),
  bisector: calc('°',([angle])=>(180-angle)/2),
  'diffuse-v4': choice(/разные наклоны/,/станут параллельными, у участков зеркала/),
  'mirror-gap': calc('см',([s,d],_,f,q)=>2*(s+(q.includes('от зеркала')?d:-d))),
  'virtual-v2': choice(/прямое и равно|пересекаются продолжения|Расстояние от метки/,
    /выше нижнего|становится ближе к зеркалу|Линейная высота изображения остаётся/),
  'parallel-motion-v2': choice((s,[d],{v:[,start,end]})=>{
    const sign=s.endsWith('вверх')?1:s.endsWith('вниз')?-1:0;
    return start+sign*d===end;
  }),
  'bend-v2': choice((s,_,{v:[,a,b]})=>s.startsWith(a>b?'меньше':'больше')&&s.endsWith(a>b?'медленнее':'быстрее')),
  'normal-entry': choice((s,_,{q})=>s.includes('сохранится')||s.endsWith(q.includes('из воздуха')?'уменьшится':'увеличится')),
  'measured-angles': choice((s,[z],{v:[x,y]})=>s.includes(x>y?'первая':'вторая')&&z+Math.max(x,y)===90),
  dioptre: calc('дптр',([d])=>-100/d),
  'axis-ray': calc('дптр',([x],g)=>100/(g.find(([,y])=>y===0)[0]-x)),
  'lens-pairs': mapping((s,t,[d],[p])=>s.startsWith('Собирающая')?p*d===100:p*d===-100),
  'image-range-v2': choice((s,[d],{v:[f],q})=>{
    if (d<=f) return false;
    const ratio=f/(d-f);
    return q.includes('больше')?ratio>1:ratio<1;
  }),
  similarity: calc('см',([h,d,s])=>s/(d/h)),
  'virtual-ray-v3': choice(/через оптический центр без отклонения|обратные продолжения|продолжение через ближний фокус/,
    /через центр линзы по одной прямой|провести через дальний фокус|Продлить выходящие лучи назад/),
  'image-map': mapping((l,r,[d],_,{v:[f]})=>d<f?r.startsWith('мнимое'):r.startsWith('действительное')&&
    (d===2*f?r.includes('равное'):d<2*f?r.includes('увеличенное'):r.includes('уменьшенное'))),
  'focus-eye': choice((s,_,{q})=>q.includes('с далёкой')?/выпуклым.*уменьшится/.test(s):/плоским.*увеличится/.test(s)),
  'eye-parts': links([[/Роговица/,/прозрачная/],[/Зрачок/,/отверстие/],[/Хрусталик/,/кривизну/],[/Сетчатка/,/изображение/]],
    [[/форму/,/хрусталик/],[/формируется/,/сетчатка/],[/Сужается/,/зрачок/],[/Прозрачная/,/роговица/]]),
  'eye-order': sequence(eyePath,[...eyePath].reverse()),
  correct: choice((s,_,{q})=>q.includes('перед сетчаткой')?/Близорукость, рассеивающая/.test(s):/Дальнозоркость, собирающая/.test(s)),
  'spectacle-sign': calc('дптр',([f],_,form,q)=>(q.includes('близорукости')?-100:100)/f),
  'before-eye': choice(/пучок расходящимся|дальше от хрусталика/,/Уменьшить расхождение|ближе к хрусталику/),
  'visible-v2': choice(/по прямой|попадает в глаз/,/Перекрыть прямой путь|между отметкой и глазом/),
  'mirror-normal': choice((s,[angle,x],{v:[L,a]})=>angle+a===90&&x===L),
  'slower-light': choice((s,_,{v:[x,y]})=>s.includes(x>y?'первой':'второй')&&s.endsWith(x>y?'больше':'меньше')),
  'equal-size': calc('дптр',([L])=>4/(L/100)),
  'eye-comparison': choice((s,_,{q})=>/становится выпуклее/.test(s)||s.includes(q.includes('близорукости')?'рассеивающая':'собирающая'))
};
