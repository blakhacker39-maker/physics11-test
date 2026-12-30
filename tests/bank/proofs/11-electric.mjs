import { calc, choice, links, mapping, ranked, sequence, close } from '../oracle.mjs';

export default {
  'vacuum-arrival': choice(/^Придут одновременно, длина второй волны вдвое меньше$/, /^Придут одновременно, частота второго втрое больше$/),
  'lc-charge': calc('мкДж', ([c],g) => {
    const q = g.map(p=>p[1]);
    const peakVoltage = (Math.max(...q)-Math.min(...q))/(2*c);
    return c*peakVoltage**2/2;
  }),
  'tuning-v3': ranked(([l,c]) => 2*Math.PI*Math.sqrt(l*1e-3*c*1e-6)),
  'lc-state': choice(/за счёт самоиндукции/, /Вся энергия сосредоточена в магнитном поле/),
  heating: calc('Вт', ([r],g) => {
    const rms = (Math.max(...g.map(p=>p[1]))-Math.min(...g.map(p=>p[1])))/Math.sqrt(8);
    return rms**2*r;
  }),
  generator: choice(/Нормаль сохраняет направление/,/Угол между нормалью и полем постоянен/),
  'ac-count': mapping((l,r,[hz],[peaks],{v:[t]}) => peaks/hz === 2*t),
  taps: calc('В', ([n],g) => n*(g[2][1]-g[0][1])/(g[2][0]-g[0][0])),
  reverse: choice((_,[u],{v:[big,small,input]}) => close(u/big,input/small)),
  core: choice(/Поток через витки|суммарную ЭДС/, /Сердечник направляет|ЭДС складываются/),
  line: calc('Вт', ([p,u,r]) => (p*1000/(u*1000))**2*2*r),
  'line-data': choice((s,[p],{v:[i],g}) => g.every(([x,y]) => close(p*x*x,y*i*i)) && s.includes('квадрату')),
  grid: sequence([/^Подъём/,/^Передача/,/^Переход с \d+ на/,/^Переход с \d+ кВ/]),
  renewables: calc('%', (_,g,form) => {
    const renewable = form==='A' ? [1,3] : [2,4];
    const all = g.reduce((s,[,v])=>s+v,0);
    return 100*g.filter(([n])=>renewable.includes(n)).reduce((s,[,v])=>s+v,0)/all;
  }),
  site: links([[/Угольная/,/сгорания/],[/^ГЭС/,/затапливаемых/],[/^Ветро/,/штиля/],[/^АЭС/,/радиоактивными/]],
    [[/мазуте/,/дымовых/],[/Речная/,/земель/],[/Солнечная/,/света/],[/Атомная/,/радиоактивных/]]),
  'resource-v2': choice(/^Приливная станция/,/^Геотермальная установка/),
  'radar-delta': calc('км', ([t1,t2]) => (t2*1e-6*3e8/2 - t1*1e-6*3e8/2)/1e3),
  spectrum: sequence([/Рентген/,/Фиолет/,/Инфра/,/Метровые/],[/Гамма/,/Ультра/,/Красный/,/Радио/]),
  'radio-graph': calc('МГц', ([step,c],g) => {
    const zeros = g.filter(([,v])=>v===0);
    const wave = 2*(zeros[1][0]-zeros[0][0]);
    return wave===4*step ? c/wave : NaN;
  }),
  warming: calc('°C', ([lo,hi],g) => (g[1][1]-hi)+(lo-g[0][1])),
  exposure: choice(/интенсивность прежними, изменить время/,/Сохранить частоту и время, изменить/),
  'radiation-use': links([[/нагрев стены|тепловой карте/,/^Инфра/],[/кости|зуба/,/^Рентген/],
    [/зрительное|чтения глазом/,/^Видимое/],[/бактерицидное|обеззараживающее/,/^Ультра/]]),
  'chapter-tune': calc('пФ', ([c,hz,target])=>c*(hz/target)**2),
  'chapter-voltmeter': calc('В', ([a,root,n,m])=>Math.sqrt((a*Math.sqrt(root)*m/n)**2/2)),
  'chapter-scale': choice((s,[k],{v:[u,w],g:[[n,i],[m,j]]}) =>
    (s.includes('мощность в обоих') && i*u===j*w) || (k===i**2/j**2 && s.includes('нагрева'))),
  'chapter-impact-v3': choice(/^Часть энергии получена без сжигания/,/^Доля выработки на мазуте снизилась.*выбросов пока неизвестно/),
  'chapter-radiation-v2': choice((s,_,{v:[a,b],q})=>(a<b?s.includes('ниже'):s.includes('выше'))&&
    s.includes('отдельно')&&(q.includes('длительность')||q.includes('Интенсивность второй')))
};
