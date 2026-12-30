import { calc, choice, close, ranked, mapping, links } from '../oracle.mjs';

const colour = nm => nm >= 630 && nm <= 770 ? 'красный' : nm > 570 && nm < 590 ? 'жёлтый' :
  nm > 495 && nm < 570 ? 'зелёный' : nm > 390 && nm < 435 ? 'фиолетовый' : null;
const slope = g => (g.at(-1)[1]-g[0][1])/(g.at(-1)[0]-g[0][0]);

export default {
  'light-pulse-v3': calc('ед.',(_,g)=>0.3*slope(g)),
  interface: choice((s,[lambda],{v:[l,n]})=>close(lambda*n,l)&&/скорость уменьшилась при прежней частоте/.test(s)),
  delay: choice((s,[t],{v:[,d,v,ms]})=>/одинаковые интервалы/.test(s)||(/позже/.test(s)&&t*v===d*ms)),
  fringes: calc('мм',(_,g)=>slope(g)),
  'paths-v2': choice((s,[m],{v:[l,d]})=>{
    const path = m*l/(s.endsWith('полуволн') ? 2 : 1);
    const inPhase = Number.isInteger(d/l);
    return path===d && (inPhase ? /^Максимум/ : /^Минимум/).test(s);
  }),
  'optical-path': ranked(([s,n])=>s*n),
  grating: calc('нм',([d],g)=>d*1e3*slope(g)),
  'last-beam': choice((s,[m],{v:[d,l]})=>m*l<d&&(m+1)*l>=d&&s.includes('параллелен')),
  diffract: choice((s,[n],{v:[a,b]})=>s.startsWith('Первые максимумы')||(/^Синус/.test(s)&&a*n===b)),
  'reflection-v2': calc('°',([x,y],g,f,q)=>q.includes('уменьшился')?2*(y-x):2*(x-y)),
  'mirror-motion': choice((s,[d],{v:[x,a,b]})=>d===(b+(b-x))-(a+(a-x))&&/пополам/.test(s)),
  'image-depth-v2': choice((s,[x],{v:[d]})=>s.startsWith('Высота')||s.includes('за зеркалом')&&x===d||s.startsWith('Расстояние')&&x===2*d),
  focus: calc('см',([p,f])=>2*(p-f)),
  'mirror-map': mapping((l,r,[d],_,{v:[f]})=>{
    const F=l.startsWith('Вогнутое') ? f : -f;
    const image=F*d/(d-F);
    return r.includes(image>0?'действительное':'мнимое') &&
      r.includes(image>0?'Перевёрнутое':'Прямое') &&
      r.includes(Math.abs(image)>d?'увеличенное':'уменьшенное');
  }),
  'ray-v2': choice(/назад.*по нормали/, /продолжение за зеркалом пройдёт через фокус/),
  'snell-v2': calc('ед.',(_,g)=>1/slope(g)),
  'critical-v2': choice((s,_,{v:[n,m,a,b]})=>{
    const limit=m/n;
    return a>limit&&b<limit?s.startsWith('Только в первом, угол превышает'):
      b>limit&&a<limit&&s.startsWith('Только во втором, угол больше');
  }),
  'bend-v2': choice((s,[x,y],{v:[a,b]})=>s.startsWith('Если')?x===b&&y===a:
    a>b ? /^У второй|скорость света меньше/.test(s) : /^У первой|скорость света больше/.test(s)),
  slab: calc('°',([x])=>90-x),
  'prism-v2': choice(/^Показатели для разных цветов различаются/,/^Вторая граница возвращает/),
  colors: mapping((l,r,_,[nm])=>colour(nm)===l.toLowerCase()),
  screen: calc('см',([x,z,y])=>(z-x)*(y-z)/(y-x)),
  'in-contact': calc('дптр',([a,b])=>100*(b-a)/(a*b)),
  magnify: choice((s,[y],{v:[h,a,b]})=>y*a===h*b && s.includes('перевёрнутое')),
  frame: calc('Мп',([a,b])=>(a/1000)*(b/1000)),
  camera: choice(/^Удлинить выдержку/,/^Расширить отверстие/),
  'camera-map-v2': links([[/Объектив/,/Формирование|Собрать/],[/Матрица/,/Регистрация|Преобразовать/],
    [/Затвор/,/длительности|промежуток/],[/Диафрагма/,/поперечного|отверстия/]]),
  magnifier: calc('раз',([f,d])=>10*d/f),
  eye: choice(/^Увеличить оптическую силу/,/^Уменьшиться/),
  instruments: choice(/действительное промежуточное|как через лупу/,/^Действительное изображение|^Окуляр увеличивает угол/),
  'chapter-index-v2': calc('длин волн',([d,n,l])=>(n*d-d)*1e3/l),
  'chapter-filter': choice((s,[l],{v:[d,sine]})=>close(l,d*1e3*sine)&&s.startsWith(colour(l))),
  'chapter-face': calc('см',([a,b])=>Math.abs(-a-b)),
  'chapter-distinguish': choice(/^Вогнутое зеркало.*после отражения/,/^Собирающая линза.*прошедшие/),
  'chapter-prism-v2': choice((s,[value],{v:[x],g})=>{
    const t=slope(g);
    const limit=value??(s.includes('третям') ? 2/3 : s.includes('пятым') ? 4/5 : 1);
    return s.startsWith(x>t?'Нет':'Да') && close(t,limit);
  }),
  'chapter-macro': calc('мм',([h],g)=>h/slope(g)),
  'chapter-loupe': calc('дптр',([m,d])=>100*m/d)
};
