import { calc, choice, close, mapping, ranked } from '../oracle.mjs';

const integral = g => g.slice(1).reduce((a,[v,p],i)=>a+(v-g[i][0])*(g[i][1]+p)/2,0);

export default {
  'delta-u': calc('Дж',([p,v,q,w])=>1.5*q*w-1.5*p*v),
  'internal-v2': choice(/охладили|Нагрели|температура выросла/,
    /При охлаждении|температура газа увеличилась|с понижением температуры/),
  'compare-u': ranked(([n,t])=>n*t),
  'area-v2': calc('Дж',(_,g)=>integral(g)),
  'external-work': choice((s,[n],{v:[a,b,p]})=>n===p*a-p*b&&s.includes('противоположна')),
  segments: mapping((l,r,[p,a,b],[work])=>work===p*b-p*a),
  'heat-capacity': calc('Дж/(кг·К)',([mass],g)=>{
    const [[q0,T0],[q,T]]=g;
    return 1000*(q-q0)/((T-T0)*(mass/1000));
  }),
  latent: choice((s,[x],{v:[m,q,L]})=>x<m&&x*L===q*1e3&&s.includes('осталась')),
  evaporate: choice((s,[q],{v:[m,h]})=>close(q,m*h)&&/потребовалось|выделением/.test(s)),
  'first-law': calc('Дж',([a,q],_,form)=>form==='A'?a-q:q-a),
  isoprocess: choice((s,[n],{v:[a],q})=>n===a&&s.includes(q.includes('расширяется')?'получил':'отдал')),
  paths: calc('Дж',([q,a,b])=>q+(b-a)),
  engine: calc('%',([q,a])=>100*(1-a/q)),
  'cycle-v2': choice(/нужен отвод части тепла/,/отвод части теплоты требуется/),
  emission: choice((s,[d],{v:[a,b]})=>/меньше/.test(s)&&close((100-d)*b,a*100)),
  'chapter-piston-v2': calc('Дж',([,,d],g)=>integral(g)+d),
  'chapter-fixed': calc('Дж',([v,p,q])=>1.5*v*q-1.5*v*p),
  'chapter-fuel': calc('МДж',([m,h,p])=>m*h*p/1e5),
  'chapter-cycle': choice((s,[w],{v:[a,b]})=>w+b===a && /восстановилось/.test(s))
};
