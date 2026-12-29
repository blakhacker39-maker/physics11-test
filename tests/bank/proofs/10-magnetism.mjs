import { calc, choice, close, mapping, ranked } from '../oracle.mjs';

// Right-handed coordinates on the page. z points to the reader.
const direction = ([x,y,z]) => x ? (x>0?'вправо':'влево') : y ? (y>0?'вверх':'вниз') : z ? (z>0?'к читателю':'от читателя') : null;
function cross([a,b,c],[x,y,z]) {return [b*z-c*y,c*x-a*z,a*y-b*x];}
const at = (g,t)=>g.find(p=>p[0]===t)[1];

export default {
  'parallel-wires': choice((s,_,{q})=>q.includes('вверх и вверх')
    ? /^Сначала отталкивание, затем притяжение/.test(s) : /^Сначала притяжение, затем отталкивание/.test(s)),
  'magnetic-control': choice(/Сменить направление тока при том же/,/Поменять полюса местами, сохранив ток/),
  'loop-pair': choice(/сумма сил равна нулю|могут повернуть/),
  'wire-direction': choice((s,_,{q})=>s===direction(cross([0,0,q.includes('от наблюдателя')?-1:1],
    q.includes('справа')?[1,0,0]:[0,1,0]))),
  solenoid: choice((s,_,{q})=>s===(q.includes('против часовой')?'северный, поле к наблюдателю':'южный, поле от наблюдателя')),
  'magnetic-lines': choice(/параллельны и имеют одну ориентацию|густота.*одинакова/),
  'ampere-slope': calc('Тл',([l],g)=>g.at(-1)[1]*1e-3/g.at(-1)[0]/(l/100)),
  'ampere-axis': choice((s,_,{q})=>s===direction(cross(q.includes('Ток идёт вправо')?[1,0,0]:[0,1,0],[0,0,q.includes('в лист')?-1:1]))),
  'magnetic-sum': mapping((s,t,[a,b],[c])=>a===c-b),
  track: calc('см',([v,k,,b])=>100*v*1e3/(k*1e6*b)),
  orbit: choice(/Радиус окружности вырос|Период обращения не изменился/),
  'negative-orbit': choice((s,_,{q})=>s===direction(cross([q.includes('вправо')?-1:1,0,0],[0,0,1]))),
  flux: calc('мВб',([S,B,a])=>S*1e-4*B*Math.sin(a*Math.PI/180)*1e3),
  'flux-change': choice(/Модуль индукции плавно увеличивают|вокруг оси в её плоскости/),
  'flux-rank': ranked(([a,b])=>a*b),
  coil: calc('В',([n,a,b],g)=>Math.abs(n*(at(g,a)-at(g,b))/(b-a))),
  lenz: choice((s,_,{q})=>s.startsWith(q.includes('увеличивается')?'в лист':'из листа')),
  rates: mapping((s,t,[f,time],[e])=>Math.abs(f)===e*time),
  inductance: calc('мГн',([a,b,t,e])=>e/(Math.abs(a-b)/t)),
  'stored-coil': calc('мДж',([L,a,b])=>L*(a-b)*(a+b)/2),
  'self-graph': choice((s,[a,b],{g})=>at(g,a)!==at(g,b)),
  'chapter-wires': choice((s,_,{q})=>{
    const B1=direction(cross([0,1,0],[1,0,0]));
    const B2=direction(cross([0,q.includes('отталкиваются')?-1:1,0],[-1,0,0]));
    return s.startsWith(B1)&&s.endsWith(B1===B2?'совпадают':'противоположны');
  }),
  'chapter-charges': choice((s,_,{q})=>s.startsWith(direction(cross([q.includes('горизонтально вправо')?-1:1,0,0],[0,0,-1])))&&s.includes('знак')),
  'chapter-rotate': calc('мВ',([S,B,t])=>1e3*(B/1e3)*(S/1e4)/(t/1e3)),
  'chapter-ramp': choice((s,[e],{v:[L,i,j,t]})=>/поддерживает/.test(s)||close(e*t,L*Math.abs(j-i)))
};
