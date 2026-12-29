import { calc, choice, mapping, ranked, close } from '../oracle.mjs';

export default {
  'spring-plot': calc('рад/с', ([mass],g) => {
    const [x,f] = g.at(-1);
    return Math.sqrt(1e5*f/(mass*x));
  }),
  'pendulum-control': choice((_,[l,m,a],{v}) => l!==v[0] && m===v[1] && a===v[2]),
  'period-ratio': mapping((s,r,[factor],[x,y=1]) => {
    const square = s.includes('Масса на нити') ? 1 : s.includes('Жёсткость') ? 1/factor : factor;
    return close(x*x/(y*y), square);
  }),
  'energy-reading': calc('мДж', ([time],g) => Math.max(...g.map(p=>p[1])) - g.find(([t])=>t===time)[1]),
  'equal-offsets': choice((s,ns,{v:[a,x,y]}) => x===-y && (a*a===4*x*x) &&
    /Кинетические энергии равны|четверть полной/.test(s)),
  'energy-rate': calc('Гц', ([t,n]) => 1/(t/(2*n))),
  'sample-peak': choice((s,[n],{g}) => n === [...g].sort((a,b)=>b[1]-a[1])[0][0] && /между точками/.test(s)),
  road: calc('Гц', ([v,d]) => 1000*v/(3600*d)),
  drive: choice((s,[f],{v}) => (f===v[1] && /установления/.test(s)) || /амплитуда свободного движения убывает/.test(s)),
  snapshot: calc('м/с', ([nu],g) => nu*(g.at(-1)[0]-g[2][0])/100),
  front: choice(/^Волна поперечная, энергия передаётся вправо$/, /^Волна продольная, энергия передаётся вправо$/),
  'wave-rank': ranked(([speed,hz]) => speed/hz),
  'echo-depth': calc('см', ([speed,from,to]) => (to-from)*speed/20000),
  pitch: mapping((l,r,[a,b]) => {
    if (a) return b/a===2 ? r.startsWith('Повышение') : b/a===0.5 && r.startsWith('Понижение');
    return (l.includes('усилился') && r.startsWith('Рост')) ||
      (l.includes('ослаб') && r.startsWith('Падение')) ||
      (l.includes('обертоны') && r.includes('тембра')) || (l.includes('шорох') && r.includes('шума'));
  }),
  arrival: calc('м/с', (_,g) => 1000*(g[2][0]-g[0][0])/(g[2][1]-g[0][1])),
  'chapter-trace': choice((s,[t],{g}) => (s.includes('Период') && t===g.at(-1)[0]) ||
    (s.includes('кинетическая энергия максимальна') && g.find(([x])=>x===t)[1]===0)),
  'chapter-swing': calc('циклов', ([a,n,b]) => Math.sqrt(n*n*a/b)),
  'chapter-loss': calc('%', ([a,b]) => 100*(a-b)*(a+b)/a**2),
  'chapter-method': choice(/^Сохранить амплитуду силы и сравнивать установившиеся размахи$/),
  'chapter-sound': calc('Гц', ([t,d,l]) => (100*d/l)/(t/1000))
};
