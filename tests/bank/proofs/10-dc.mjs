import { calc, choice, mapping, ranked, close } from '../oracle.mjs';

export default {
  emf: calc('В',([q,r,a,b])=>(b-a)/(r-q)),
  separation: choice(/Разность потенциалов убывает/,/Сторонние силы.*против/),
  'power-source': calc('Дж',([E,i,t])=>E*i*60*t/1000),
  'source-order': ranked(([a,q])=>a/q),
  'cell-graph': calc('Ом',(_,[[x,y],,[x1,y1]])=>(y-y1)/(x1-x)),
  terminal: choice((s,[u],{v:[E,r,R]})=>close(u+u/R*r,E)&&s.includes('внешнем')),
  'load-efficiency': choice((s,[eta],{v:[r,a,b]})=>/^Ток.*уменьшился/.test(s)?b>a:
    /^КПД/.test(s)&&eta*(b+r)===100*b),
  meter: mapping((s,t,_,[x],{v:[E,i,u]})=>s==='ЭДС'?t.endsWith(' В')&&x===E:
    s.startsWith('Падение')?t.endsWith(' В')&&x+u===E:t.endsWith(' Ом')&&x*i===(s.startsWith('Внешнее')?u:E-u)),
  'chapter-emf': calc('А',([W,q,r,R])=>W/(q*(R+r))),
  'chapter-reading': calc('Дж',([q],[[x,y],,[z,w]])=>q*(y*z-w*x)/(z-x)),
  'chapter-loss': choice((s,[n],{v:[a,b]})=>s.startsWith('Внутри')?n+b===a:s.startsWith('КПД')&&n*a===100*b)
};
