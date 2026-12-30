import { calc, choice, links, mapping, ranked, close } from '../oracle.mjs';

export default {
  'change-wire': choice((s,[factor],{v:[length,area]})=>close(factor,length/area)?
    s.startsWith('Возросло')&&s.includes('длины'):close(factor,area/length)&&s.startsWith('Меньше')&&s.includes('площади перевесило')),
  'source-energy': calc('Дж',([incoming,x,y])=>incoming-(x+y)),
  'current-v2': choice(/общее направленное/,/встречных направлениях/),
  generators: links([[/панель|фотоэлемент/,/излучения/],[/Генератор/,/механическая/],
    [/Гальванический|аккумулятор/,/химических/],[/Термопара/,/теплового/]]),
  'maintain-v2': choice(/поддерживает разделение|превращается в электрическую|поддерживать направленное движение/,
    /преобразует механическую|поддерживается разделение|нет источника для длительного тока/),
  transport: calc('Кл',([mA,minutes])=>mA*minutes*60/1000),
  direction: choice((s,_,{q})=>s.endsWith((q.includes('идёт вправо')===s.startsWith('Положительные'))?'вправо':'влево')),
  'charge-time': calc('А',([a,b],g)=>(g.at(-1)[1]-g[0][1])/(b-a)),
  'meters-v2': choice(/^Амперметр последовательно.*вольтметр параллельно/,/^В разрыве амперметр, на выводах вольтметр/),
  voltmeter: calc('В',([a,b,n,k])=>(k*a+(n-k)*b)/n),
  'circuit-role-v2': links([[/Батарея|Аккумулятор/,/источник/],[/Лампа|Электродвигатель/,/потребитель/],
    [/Кнопка|Тумблер/,/ключ/],[/перемычки|Провода/,/проводники/]]),
  'ohm-ratio': calc('мА',([i,x,y])=>i*x/y),
  'current-plot': calc('мА',([U],g)=>U*g.at(-1)[1]/g.at(-1)[0]),
  'meter-load': choice(/Малое.*амперметра|Большое.*вольтметра/,/большое.*амперметра|малое.*вольтметра/),
  wire: calc('Ом',([L,S,p])=>p*L/(100*S)),
  'wire-series-data': ranked(([l,S])=>l/S),
  'wire-material': calc('Ом·мм²/м',([l,S,U,mA])=>U*S*1000/(mA*l)),
  divider: calc('В',([r,R,U])=>U/(1+R/r)),
  slider: choice((s,_,{q})=>q.includes('левому')?/увеличится, ток уменьшится/.test(s):/уменьшится, ток увеличится/.test(s)),
  'serial-meter': calc('Ом',([U,V,i])=>(U-V)*1000/i),
  'serial-links': mapping((l,r,_,[x],{v:[a,b,c,u]})=>{
    const R={'Первый':a,'Второй':b,'Третий':c,'Первый и второй вместе':a+b};
    return x*(a+b+c)===R[l]*u;
  }),
  'parallel-inverse-v2': calc('Ом',([u,i,j])=>u/(i-j)),
  'parallel-equivalent': choice((s,[r],{v:[a,b]})=>close(1/r,1/a+1/b)&&s.includes('обратные')),
  'parallel-remove-v2': choice((s,[n],{v:[a,b,U]})=>{
    if (s.startsWith('Ток в первом')) return close(n*a,U);
    if (s.startsWith('Сопротивление участка')) return n===a;
    return s.startsWith('Полный ток уменьшится')&&close(n*b,U);
  }),
  'parallel-graph-v2': calc('А',([R,U],g)=>g.find(([u])=>u===U)[1]-U/R)
};
