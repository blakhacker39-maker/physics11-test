import { calc, choice, mapping, ranked, close } from '../oracle.mjs';

export default {
  'sound-path': choice(/^Стержень передаёт деформации/,/^Сигнала от вибратора не будет, путь в упругой среде прерван/),
  'spring-plot-v2': calc('рад/с', ([mass],g) => {
    const [x,f] = g.at(-1);
    return Math.sqrt(1e5*f/(mass*x));
  }),
  'pendulum-control': choice((_,[l,m,a],{v}) => l!==v[0] && m===v[1] && a===v[2]),
  'period-ratio': mapping((s,r,[factor],[x,y=1]) => {
    const square = s.includes('Масса на нити') ? 1 : s.includes('Жёсткость') ? 1/factor : factor;
    return close(x*x/(y*y), square);
  }),
  'energy-reading': calc('мДж', ([time],g) => Math.max(...g.map(p=>p[1])) - g.find(([t])=>t===time)[1]),
  'equal-offsets-v2': choice((s,[p,d],{v:[a,x,y]})=>{
    const u=(x/a)**2;
    if (x!==-y) return false;
    if (/Кинетические энергии равны|запас упругой энергии одинаков/.test(s)) return true;
    if (s.includes('втрое')) return close(1-u,3*u);
    if (d) return close(p/d,s.startsWith('Кинетическая')?1-u:u);
    return false;
  }),
  'energy-rate-v2': calc('Гц',([a,b,t])=>1/(2*t/(b-a))),
  'sample-peak-v2': choice((s,[n],{g}) => n === [...g].sort((a,b)=>b[1]-a[1])[0][0] && /между точками/.test(s)),
  road: calc('Гц', ([v,d]) => 1000*v/(3600*d)),
  drive: choice((s,[f],{v}) => (f===v[1] && /установления/.test(s)) || /амплитуда свободного движения убывает/.test(s)),
  snapshot: calc('м/с', ([nu],g) => nu*(g.at(-1)[0]-g[2][0])/100),
  front: choice(/^Волна поперечная, энергия передаётся вправо$/, /^Волна продольная, энергия передаётся вправо$/),
  'wave-rank-v2': ranked(([speed,hz]) => speed/hz),
  'echo-depth': calc('см', ([speed,from,to]) => (to-from)*speed/20000),
  pitch: mapping((l,r,[a,b]) => {
    if (a) return b/a===2 ? r.startsWith('Повышение') : b/a===0.5 && r.startsWith('Понижение');
    return (l.includes('усилился') && r.startsWith('Рост')) ||
      (l.includes('ослаб') && r.startsWith('Падение')) ||
      (l.includes('обертоны') && r.includes('тембра')) || (l.includes('шорох') && r.includes('шума'));
  }),
  arrival: calc('м/с', (_,g) => 1000*(g[2][0]-g[0][0])/(g[2][1]-g[0][1])),
  'chapter-trace-v2': choice((s,[t],{g})=>{
    if (s.startsWith('Период')) return t===g.at(-1)[0]-g[0][0];
    if (!t) return false;
    const x=g.find(p=>p[0]===t)[1];
    if (s.includes('модуль скорости равен нулю')) return Math.abs(x)===Math.max(...g.map(p=>p[1]));
    return x===0;
  }),
  'chapter-swing': calc('циклов', ([a,n,b]) => Math.sqrt(n*n*a/b)),
  'chapter-loss': calc('%', ([a,b]) => 100*(a-b)*(a+b)/a**2),
  'chapter-method-v2': choice(/^Сохранить амплитуду силы и сравнивать установившиеся размахи$/, /после завершения переходного процесса/),
  'chapter-sound': calc('Гц', ([t,d,l]) => (100*d/l)/(t/1000))
};
