import { calc, choice, mapping, ranked, sequence, links, close } from '../oracle.mjs';

export default {
  'heat-comparison': choice((s,[delta],{v:[shared,x,y],q})=>{
    const diff = q.includes('получили по') ? (shared-x)-(shared-y) : (x-shared)-(y-shared);
    return delta===Math.abs(diff) && (diff>0 ? /^У первого.*меньшая часть/ : /^У второй.*дополнительное тепло/).test(s);
  }),
  'binding-sign': choice(/^Она меньше, так как энергия покоя связанной системы снизилась$/, /^Она больше, поскольку для разделения потребовалось передать энергию$/),
  neutrons: calc('нейтронов',([a,e])=>a-e),
  isotopes: choice((s,[a,y],{v:[z,n]})=>z===y&&a-y!==n&&s.includes('нейтронов')),
  'nucleon-map': mapping((l,r,[a,n],[z])=>z+n===a),
  missing: choice((s,[i,j],{v:[a,z,b,y]})=>b+i===a&&y+j===z),
  'reaction-q': calc('МэВ',([a,b])=>a-b),
  'balance-v2': choice(/электрический заряд|вектор импульса|полная энергия/,/Сумма массовых чисел|электрический заряд|Полная энергия/),
  specific: calc('МэВ/нуклон',([a],g)=>g.find(([n])=>n===a)[1]/a),
  defect: calc('МэВ',([free,bound,unit])=>unit*free-unit*bound,1),
  'binding-rank': ranked(([a,e])=>e/a),
  transmutation: calc('нейтронов',([a,z])=>(a-4)-(z-2)),
  'beta-minus': choice((s,[b,y],{v:[a,z]})=>a===b&&y-1===z&&s.includes('нейтрон превратился')),
  'gamma-v2': choice((s,[x],{v:[a,z]})=>s.startsWith('Энергия возбуждения уменьшилась')||
    s.startsWith('Число нейтронов')&&x===a-z||s.startsWith('Число протонов')&&x===z),
  'half-graph': calc('ч',(_,[[t,n],[u,m]])=>(u-t)/Math.log2(n/m)),
  decayed: calc('ядер',([n,h,t])=>n*(1-Math.pow(0.5,t/h))),
  probability: choice((s,[m],{v:[n]})=>m*2===n&&s.startsWith('В среднем')&&s.includes('возможны отклонения')),
  fission: choice(/^Два массивных осколка/,/^Делению/),
  'chain-v2': choice(/испускание нейтронов при делении|нейтроны от делений.*вызывают деления/iu,/нейтроны из предыдущих|снова возникают свободные нейтроны/),
  'energy-share': calc('%',([e,a,b])=>100-100*(e-a-b)/e),
  plant: sequence([/Нагрев|Осколки/,/Передача тепла|теплообменник/,/Вращение турбины|лопатками/,/электроэнергии|электрическую/]),
  'heat-budget': calc('ГДж',([received,sent])=>received-sent),
  station: links([[/теплоноситель|жидкость/,/Перенос/],[/турбина/,/Создание вращения/],
    [/генератор/,/электрического тока/],[/отвода|охладитель/,/неиспользованного/]]),
  stellar: calc('МэВ',([energy,n])=>energy/4*n),
  barrier: choice(/доля быстрых ядер/,/Электрическое отталкивание/),
  fusion: choice(/^Меняется состав|^Суммарная масса покоя продуктов меньше/,/объединяются|конце меньше начальной/),
  absorbed: calc('мГр',([m,e])=>e*1e-3/(m/1000)*1e3),
  'weighted-v2': choice((s,[h],{v:[d,w]})=>close(h/w,d)&&s.includes('мЗв')),
  'dose-map': mapping((l,r,[m,e],[d])=>close(m*d,e)),
  positron: choice(/массой электрона и положительным/,/массой электрона и отрицательным/),
  leptons: choice(/^Электронное антинейтрино.*противоположным/,/^Электронное нейтрино.*противоположным/),
  'net-charge': calc('e',([p,e,a])=>p-e+a),
  'chapter-decays': calc('нейтронов',([a,z])=>(a-4)-(z-2+1)),
  'chapter-binding': calc('МэВ',([a,b,c])=>c-(a+b)),
  'chapter-power-v2': choice(/Торможение осколков|Пар приводит/,/тепло выделяется при торможении|генератор получает/),
  'chapter-dose': calc('мГр',([m,e,,a,b],g)=>{
    const N=t=>1e9*g.find(([x])=>x===t)[1];
    return 1000*e*1e-13*(N(a)-N(b))/m;
  }),
  'chapter-lepton': choice(/^Электрон и .*антинейтрино/)
};
