import { calc, choice, close, links, ranked } from '../oracle.mjs';

function plateau(points) {
  const i=points.findIndex(([,t],i)=>i>0 && t===points[i-1][1]);
  if(i<1) throw new Error('Нет участка перехода');
  return [points[i-1][0],points[i][0]];
}

export default {
  'heat-per-mass': choice((s,_,{v:[m,Q,n,H]})=>Q*n>H*m?/^Первая, на каждый килограмм/.test(s):H*m>Q*n&&/^У второй, на килограмм/.test(s)),
  cooling: calc('кДж',([m,a,b,c])=>(a-b)*m*c/1e6),
  'equal-material': calc('°C',([a,t,b,u])=>t+(u-t)*b/(a+b)),
  'capacity-plot': calc('Дж/(кг·°C)',([m],g)=>g.at(-1)[0]*1e6/m/(g.at(-1)[1]-g[0][1])),
  'equal-heat': ranked(([m,c],_,{v:[Q]})=>1000*Q/(m*c)),
  'fuel-used': calc('МДж',([a,b,q])=>(a-b)*q/1000),
  'same-energy': calc('кг',([a,q,r])=>a*q/r),
  'fuel-meaning-v2': choice((s,[x],{v:[m,q,w]})=>/^Остальные/.test(s)&&close(x+w,m*q)),
  'melt-duration': calc('мин',(_,g)=>{const [a,b]=plateau(g);return b-a;}),
  'crystal-v3': choice((s,_,{g,v:[t]})=>{
    const [a,b]=plateau(g);
    return a<t&&t<b&&(g[0][1]>g.at(-1)[1]?s.startsWith('Жидкость и образовавшиеся'):s.includes('Часть вещества расплавилась'));
  }),
  'phase-flow-v2': choice(/подводе.*масса жидкости растёт|отводе.*твёрдой части растёт|температура остаётся равной 0/,
    /При плавлении масса твёрдой части уменьшается|кристаллизации расплав отдаёт|температура может оставаться равной 232/),
  'latent-ice': calc('кДж',([m,t,,c,L])=>m*(1000*L-c*t)/1e6),
  'latent-graph': calc('кДж/кг',([m],g)=>{const [a,b]=plateau(g);return (b-a)*1000/m;}),
  freezing: choice((s,[x],{v:[m,,Q,L]})=>close((m-x)*L,1000*Q)&&s.includes('вычли массу льда')),
  'evaporation-variables': choice((s,[S,T],{v:[a,t]})=>S!==a&&T===t&&s.endsWith('без обдува')),
  'evaporation-cooling-v4': choice(/ушли быстрые молекулы.*средняя энергия движения уменьшилась/iu,
    /чаще уходят быстрые молекулы.*средняя энергия оставшихся падает/iu),
  'mass-loss': calc('г',([a,b,c,d])=>c-a-(d-b)),
  steam: calc('кДж',([a,b,r])=>(a-b)/1000*r),
  condense: calc('кДж',([m,t,f,r,c])=>m/1000*(r+c*(t-f))),
  'boil-pressure': choice((s,_,{q})=>q.includes('ниже нормального')?/будет ниже.*меньше/.test(s):/будет выше.*больше/.test(s)),
  'phase-match': links([[/Бельё|лужи/,/испарение/],[/Пузырьки|внутри всего/,/кипение/],
    [/капли|капелек/,/конденсация/],[/лёд|льда/,/кристаллизация/]]),
  'insulated-fall': calc('Дж',([all,other])=>all-other),
  'collector-v2': choice(/^Излучение, теплопроводность, конвекция$/,/^Конвекция, теплопроводность, излучение$/),
  'water-fuel-v2': calc('°C',([m,q,l,M,,c])=>(q*m-l)/(M*c)),
  'melting-time': calc('кг',([q,L],g)=>{const [a,b]=plateau(g);return q*(b-a)/L;}),
  'where-vapour-v2': choice(/С поверхности воды|при конденсации|Образование капель.*выделением теплоты/,
    /наблюдается кипение|На зеркале пар превращается|требует подвода энергии/)
};
