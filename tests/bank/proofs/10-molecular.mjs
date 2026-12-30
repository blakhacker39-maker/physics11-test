import { calc, choice, close, links, mapping, ranked, numbers } from '../oracle.mjs';

export default {
  coalescence: calc('мм²',([n,s,a,b])=>Math.max(n*s-a,n*s-b)),
  cleavage: calc('раз',([x,y],_,form,q)=>{
    const weak = q.includes('чем в продольном') ? x : y;
    return Math.max(x,y)/weak;
  }),
  diffusion: choice(/по другую сторону/,/проникают между частицами/),
  'brownian-v3': choice(/непрерывно движутся|не всегда уравновешены/,/видна частица из многих молекул|интенсивность броуновского движения возрастает/),
  'number-density': calc('тыс./см³',(_,g)=>(g[2][1]-g[0][1])/(g[2][0]-g[0][0])),
  moles: calc('10²³ молекул',([m,M,h])=>m*(h*1e23)/M/1e23),
  'particle-mass': choice((s,[a,b],{v:[x,y]})=>s.includes('легче')&&a*x===b*y),
  'amount-order-v2': ranked(([m,M])=>m/M),
  'momentum-flux': calc('кПа',([rho,v])=>(2/3)*(rho*v*v/2)/1e3),
  'speed-ratio': choice((s,[k],{v:[u,n]})=>s.startsWith('Возросло')&&k*n===u*u&&s.includes('квадратичной')),
  'slope-gas-v2': choice((s,[r],{g})=>{
    const [a,b,c]=g.map(([n,p])=>p/n);
    if (s.includes('втрое')&&s.includes('концентраци')) return g[2][0]===3*g[0][0];
    if (s.startsWith('В первых двух')) return a===b;
    if (s.startsWith('В последней точке')) return close(c/a,r);
    if (/Отношение давления|Во всех точках отношение|Средняя кинетическая/.test(s)) return a===b&&b===c;
    return false;
  }),
  kelvin: calc('раз',([lo,hi,k])=>1+(hi-lo)/(lo+k)),
  thermometer: choice((s,[k],{v:[ratio]})=>k*k===ratio&&s.includes('при одинаковых')),
  'equilibrium-v3': choice(/показывают одну температуру|компенсирован обратным|продолжают тепловое движение/,
    /термометров в отсеках совпадают|перенос теплоты через стенку равен нулю|молекул в отсеках может быть различным/),
  'state-v2': calc('л',([m,M,T,p,R])=>1e3*R*T*(m/1e3)/(p*1e3*(M/1e3))),
  partial: choice((s,[d],{v:[p,a,b]})=>d+a+b===p&&/член суммы/.test(s)),
  'gas-map': mapping((l,r,[p,V],[amount],{v:[rt]})=>close(amount*rt,p*V)),
  isotherm: calc('л',([p],g)=>g.reduce((sum,[x,y])=>sum+x*y,0)/g.length/p),
  rigid: choice((s,[q],{v:[t,u,p]})=>q*t===p*u&&/отношение давления/.test(s)),
  isobar: choice((s,[V],{v:[t,u,x]})=>/^На графике.*горизонтален/.test(s)||V*t===u*x),
  lattice: links([[/Чередуются|Удержание ионов/,/^Ионный/],[/ковалентн|Общие электронные пары/,/^Атомный/],
    [/целыми молекулами|между отдельными молекулами/,/^Молекулярный/],[/Положительные ионы|ионов металла/,/^Металлический/]]),
  'direction-v2': choice((s,_,{v:[a,b,d]})=>Math.abs(b-a)>2*d?s.includes('Обнаружена анизотропия'):s.includes('допускают общее значение')),
  'amorphous-v2': choice(/^Аморфная пластина размягчается|^Усреднение/,/порядок частиц внутри отдельного зерна|нет резкой температуры плавления/),
  'local-order-v2': choice(/временных положений/,/Частицы близки/),
  'drop-v2': choice(/наименьшая площадь|сократить свободную/,/площадь меньше суммарной|способствует сокращению/),
  'area-test': choice((s,[v,a],{v:[V],options})=>v===V &&
    a>=Math.cbrt(36*Math.PI*V*V) && options.map(numbers).every(([x,y])=>x!==v || y>=a)),
  saturated: calc('мг',([a,m,b])=>m+(b-a)*m/a),
  'phase-balance': choice((s,[n],{v:[k]})=>n===k&&/потоки равны/.test(s)),
  'vapour-v2': choice((s,[p],{g})=>/^Давление насыщенного/.test(s)&&p===g[0][1]||
    s.includes('последней точке пар ненасыщенный')&&g.at(-1)[1]<g[0][1]),
  humidity: calc('%',([,V,m,r])=>100*m/V/r),
  'dew-v2': choice((s,[t],{g,v:[,d]})=>g.some(([x,y])=>x===t&&y===d)&&s.includes('сравняется')),
  'wet-bulb-v2': ranked(([t],s,{v:[dry]})=>s.startsWith('Разность')?dry-t:t),
  'chapter-sample': calc('кПа',([n,V,e,,h])=>2*(e*1e-21)*(n*h*1e23)/(3*V)),
  'chapter-bath': calc('кПа',([a,p,b,k])=>p*(b+k)/a),
  'chapter-mixture': choice((s,[f],{v:[a,p,q,b]})=>f*b===p*a+q*a&&s.includes('оба вклада')),
  'chapter-structure-v2': choice(/бывает и в аморфном/,/возможен сходный ближний/),
  'chapter-moisture': calc('г',([V,,h,,r,d])=>V*r*h/100-d*V)
};
