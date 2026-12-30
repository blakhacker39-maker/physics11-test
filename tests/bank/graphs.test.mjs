import test from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../../bank/index.mjs';
import { exchange, question } from '../../bank/records.mjs';
import { close, numbers } from './oracle.mjs';

// The physics proofs interpret each column in fixed units. Keep the expected
// axes here as a separate specification, including the cases where the same
// physical quantity is in seconds, milliseconds or microseconds.
const axes = new Map();
function expect(kind, x, y, families) {
  for (const name of families.split(' ')) {
    assert.ok(!axes.has(name),name);
    axes.set(name,{kind,x,y});
  }
}
const line = (...args) => expect('line',...args);
const sample = (...args) => expect('points',...args);
const bars = (...args) => expect('bars',...args);

bars('Столбец, №','Длина, см','7-6-spare-length');
bars('Опыт, №','Время, мин','7-9-diffusion-times');
line('Время, с','Путь, м','7-17-path-plot 7-17-slope 7-18-route-plot 7-14-platform-plot 7-27-traction-plot');
line('Время, с','Скорость, м/с','7-17-speed-plot 7-17-plot-links');
line('Объём, см³','Масса, г','7-20-density-plot');
sample('Сила прижатия, Н','Тяга, Н','7-27-friction-data');
sample('Объём, л','Давление, кПа','7-29-gas-trend 10-6-isotherm');
line('Глубина, см','Давление, Па','7-31-pressure-plot');
line('Время, с','Работа, кДж','7-38-power-plot');
sample('Путь, м','Энергия, Дж','7-42-exchange-energy');
sample('Опыт, номер','Сила, Н','7-27-lab-friction');

line('Теплота, кДж','Температура, °C','8-6-capacity-plot 8-9-latent-graph');
line('Время, мин','Температура, °C','8-8-melt-duration 8-8-crystal 8-9-melting-time');
line('Заряд, мКл','Работа, мДж','8-18-voltage-plot');
line('Время, с','Заряд, Кл','8-20-charge-time');
line('Напряжение, В','Ток, мА','8-22-current-plot');
line('Напряжение, В','Общий ток, А','8-25-parallel-graph');
bars('Опыт, №','Масса, г','8-31-core-load');
bars('Опыт, №','Ток, мА','8-22-practical-resistance-order');
line('Координата x, см','Высота, см','8-37-axis-ray');

line('x, м','y, м','9-5-excess-path');
line('t, с','x, м','9-7-line-slope 9-7-passing-graph');
sample('t, с','x, м','9-12-vertex-data');
line('t, с','vₓ, м/с','9-7-velocity-rectangle 9-11-reverse-interval 9-12-turn-graph 9-17-drag-graph');
line('t, с','v, м/с','9-8-speed-reader');
line('F, Н','a, м/с²','9-17-mass-from-slope');
line('Затраты, Дж','Полезная, Дж','9-27-slope-graph');
line('h, см','Fₐ, Н','9-29-depth-graph');
line('t, с','Eм, Дж','9-36-energy-graph');
line('x, мм','F, Н','9-19-lab-force-graph');

line('Объём, см³','Число меток, тыс.','10-1-number-density');
sample('Концентрация, 10²⁴ м⁻³','Давление, кПа','10-3-slope-gas');
sample('Объём пара, л','Давление, кПа','10-9-vapour');
sample('Температура, °C','Плотность насыщенного пара, г/м³','10-10-dew');
line('Объём, л','Давление, кПа','10-12-area 10-12-chapter-piston');
line('Переданная теплота, кДж','Температура, °C','10-13-heat-capacity');
line('Заряд, нКл','Проекция силы, мкН','10-19-field-slope');
line('Координата, см','Потенциал, В','10-22-voltage-gradient 10-22-chapter-drop');
line('Напряжение, В','Заряд, мкКл','10-23-cap-slope');
line('Напряжение, В','Заряд обкладки, мкКл','10-23-chapter-recharge');
line('Сила тока, А','Напряжение, В','10-26-cell-graph 10-26-chapter-reading');
line('Ток, А','Сила, мН','10-29-ampere-slope');
line('Время, мс','Поток одного витка, мВб','10-32-coil');
line('Время, мс','Сила тока, А','10-33-self-graph');
line('Температура, °C','Сопротивление, Ом','10-34-metal-scale');
sample('Температура, °C','Сила тока, мА','10-34-chapter-heating');
sample('Δt, °C','φ, %','10-10-lab-humidity');
line('I, А','U, В','10-26-lab-open-voltage');

sample('Время, мс','Смещение, мм','11-1-trace');
sample('Время, с','Смещение, см','11-1-model 11-1-chapter-trace');
line('Удлинение, см','Сила, Н','11-2-spring-plot');
sample('Время, с','Потенциальная энергия, мДж','11-3-energy-reading');
sample('Частота, Гц','Амплитуда, мм','11-4-sample-peak');
sample('Координата, см','Смещение, мм','11-5-snapshot');
sample('Расстояние, м','Показание, мс','11-6-arrival');
sample('Время, мкс','Заряд, мкКл','11-7-lc-charge');
sample('Время, мс','Ток, А','11-8-heating');
sample('Число витков, шт.','Напряжение, В','11-9-taps');
sample('Ток, А','Потери, Вт','11-10-line-data');
bars('Станция, №','Выработка, МВт·ч','11-11-renewables');
sample('Координата, м','Проекция поля, В/м','11-12-radio-graph');
sample('Время, мин','Температура, °C','11-13-warming');
bars('Опыт, №','Ток, А','11-10-chapter-scale');
line('Длина, м','Время, нс','11-14-light-pulse');
sample('Порядок, №','Координата, мм','11-15-fringes');
sample('Порядок, №','Синус угла, ед.','11-16-grating');
line('Синус угла падения, ед.','Синус угла преломления, ед.','11-19-snell');
line('Синус угла в воздухе, ед.','Синус угла в призме, ед.','11-19-chapter-prism');
line('Предмет, мм','Изображение, мм','11-21-chapter-macro');
line('Время, с','Координата, м','11-24-relative-speed');
sample('Время, с','Уменьшение массы, нг','11-26-chapter-store');
sample('Напряжение, В','Фототок, мкА','11-27-plateau');
line('Частота, ТГц','Энергия, эВ','11-28-chapter-counter');
sample('Длина волны, нм','Пропускание, %','11-32-dark-lines');
line('Расстояние, м','Диаметр, мм','11-34-divergence');
bars('Массовое число, ед.','Энергия связи, МэВ','11-37-specific');
sample('Время, ч','Среднее число ядер, шт.','11-39-half-graph');
sample('Время, ч','Остаток, млрд ядер','11-43-chapter-dose');
bars('Столбец, №','Показатель k, ед.','11-45-intensity-scale');
sample('m, кг','T², с²','11-2-lab-plot-k');
bars('Уровень, №','Энергия, эВ','11-31-check-transition-map');
bars('Схема, №','Длина на схеме, мм','11-45-check-range-scale');
sample('До предмета, см','До экрана, см','11-21-check-optical-bench');
sample('Температура, К','Давление, кПа','10-6-check-volume-states');
line('Время, мс','Поток, мВб','10-32-check-loop-intervals');
sample('Температура, К','Длина столба, см','10-6-check-tube-samples');
bars('Лента, №','Отметка, см','7-6-check-end-marks');
bars('Наблюдение, №','Высота, мм','7-13-check-celsius-map');
bars('Опыт, №','Высота воды, см','7-31-check-water-sensors');
bars('Запуск, №','Работа, кДж','7-38-check-power-map');
bars('Образец, №','Отсчёт, мл','7-20-check-displaced-samples');
bars('Опыт, №','Ток, мА','8-26-check-second-branch');
bars('Линза, №','До экрана, см','8-38-check-screen-map');
bars('Тело, №','Объём, см³','9-29-check-submerged-load');
line('t, с','vₓ, м/с','9-31-check-cart-impulse');
line('Удлинение, мм','Сила, Н','9-19-check-spring-fluid');

const data = records().filter(r=>r.graph);
const key = r => r.family.slice(3).replace(/-v\d+$/u,'');
function checkAxes(r,{kind,x,y}) {
  assert.deepEqual({kind,x,y},axes.get(key(r)),r.id);
}

test('Обе оси, единицы и вид графика независимо заданы для каждой формы', () => {
  for (const form of ['A','B']) {
    const rows = data.filter(r=>r.form===form);
    assert.equal(rows.length,axes.size);
    assert.deepEqual(new Set(rows.map(key)),new Set(axes.keys()));
  }
  for (const r of data) {
    const copy = JSON.parse(JSON.stringify(exchange(r))).graph;
    checkAxes(r,copy);
    assert.throws(()=>checkAxes(r,{...copy,x:copy.y,y:copy.x}),assert.AssertionError);
    assert.throws(()=>checkAxes(r,{...copy,kind:copy.kind==='line'?'points':'line'}),assert.AssertionError);
  }
  const q = data.find(r=>key(r)==='11-7-lc-charge');
  assert.throws(()=>checkAxes(q,{...q.graph,x:'Время, мс'}),assert.AssertionError);
});

test('Таблица для чтения без рисунка сохраняет подписи, знаки и десятичные разряды всех точек', () => {
  for (const r of data) {
    const { graphText,graph } = JSON.parse(JSON.stringify(question(r)));
    checkAxes(r,graph);
    const [header,...rows] = graphText.split('\n');
    const {x,y}=axes.get(key(r));
    assert.deepEqual(header.split(' | '),[x,y],r.id);
    const points = rows.map(row=>row.split(' | ').map(s=>{
      assert.match(s,/^-?\d+(?:,\d+)?$/u,r.id);
      return Number(s.replace(',','.'));
    }));
    assert.deepEqual(points,r.graph.points,r.id);
    assert.deepEqual(points,graph.points,r.id);
  }
});

// Consecutive segment slopes. A plateau in a heating curve and a rest
// interval in a distance plot are part of the problem, not drawing details.
const pieces = {
  '9-31-check-cart-impulse':['+0-+','-+-0'],
  '10-32-check-loop-intervals':['+0-+','0-+-'],
  '7-18-route-plot':'+0+', '7-38-power-plot':'++',
  '8-8-melt-duration':'+0+', '8-8-crystal':['-0-','+0+'],
  '8-9-latent-graph':'+0+', '8-9-melting-time':'+0+', '8-37-axis-ray':'0-',
  '9-5-excess-path':'+-', '9-8-speed-reader':'+-', '9-29-depth-graph':'++0',
  '9-36-energy-graph':'-0', '10-12-area':'++', '10-13-heat-capacity':'++0',
  '10-32-coil':['0-0','0+0'], '10-33-self-graph':['+0-0','0+0-']
};

function checkSegments(r) {
  const id = key(r);
  const points = r.graph.points;
  const slopes = points.slice(1).map(([x,y],i)=>(y-points[i][1])/(x-points[i][0]));
  const pattern=pieces[id];
  if (!pattern) {
    assert.ok(slopes.every(k=>close(k,slopes[0])),r.id);
  } else {
    const expected = Array.isArray(pattern) ? pattern[Number(r.form==='B')] : pattern;
    assert.equal(slopes.map(k=>k>0?'+':k<0?'-':'0').join(''),expected,r.id);
    if (id==='7-38-power-plot') assert.ok(slopes[1]>slopes[0],r.id);
    if (id==='10-12-area') assert.ok(slopes[1]<slopes[0],r.id);
    if (expected==='++0') assert.ok(close(slopes[0],slopes[1]),r.id);
  }
}

test('Прямые и ломаные сохраняют заданные участки движения, нагрева и измерений', () => {
  const lines = data.filter(r=>r.graph.kind==='line');
  assert.ok(Object.keys(pieces).every(id=>lines.some(r=>key(r)===id)));
  for (const r of lines) checkSegments(r);
  for (const id of ['7-27-traction-plot','8-9-latent-graph','10-33-self-graph']) {
    const bad=structuredClone(lines.find(r=>key(r)===id));
    bad.graph.points[1][1]+=0.1;
    assert.throws(()=>checkSegments(bad),assert.AssertionError);
  }
});

test('Задержка прибора и наклон согласованы с каждой отметкой светового импульса', () => {
  for (const r of data.filter(r=>key(r)==='11-14-light-pulse')) {
    const [delay,dt,ds]=numbers(r.q);
    assert.match(r.q,/прибавляет/u);
    for (const [length,time] of r.graph.points) {
      assert.ok(time>delay,r.id);
      assert.ok(close((time-delay)*ds,dt*Number(r.key)*length),r.id);
    }
  }
});


// Verify the physical model at intermediate samples as well as at the two
// measurements needed for an answer. Discrete data remain disconnected.
const constant = xs => xs.every(v=>Number.isFinite(v)&&close(v,xs[0]));
const step = g => g[1][0]-g[0][0];
const uniform = g => g.every(([x],i)=>close(x,g[0][0]+i*step(g)));
const rising = g => g.every(([,y],i)=>!i||y>g[i-1][1]);
const falling = g => g.every(([,y],i)=>!i||y<g[i-1][1]);
const positiveCategories = g => g.every(([x,y])=>Number.isInteger(x)&&x>0&&y>0);
const sampledWave = (fun,angle) => g => {
  const amplitude = g[0][1]||g[1][1];
  return amplitude!==0 && uniform(g) && g.every(([,y],i)=>close(y,amplitude*fun(i*angle)));
};
const cosQuarter = sampledWave(Math.cos,Math.PI/2);
const sinQuarter = sampledWave(Math.sin,Math.PI/2);
const isothermal = g => constant(g.map(([V,p])=>p*V));
const linearSamples = g => constant(g.slice(1).map(([x,y])=>(y-g[0][1])/(x-g[0][0])));
const exponential = g => g.every(([,n])=>n>0)&&falling(g)&&
  linearSamples(g.map(([time,n])=>[time,Math.log2(n)]));
const sampleTests = {
  '9-29-check-submerged-load':(g,form)=>positiveCategories(g)&&g.length===4&&g.every(([n,V],i)=>n===i+1&&V<(form==='A'?400:500)),
  '8-38-check-screen-map':(g,form)=>positiveCategories(g)&&g.length===4&&g.every(([n],i)=>i+1===n)&&
    g.some(([,d])=>d===(form==='A'?20:24)),
  '8-26-check-second-branch':(g,form)=>positiveCategories(g)&&g.length===4&&g.every(([n,I],i)=>n===i+1&&I<(form==='A'?500:600)),
  '7-38-check-power-map':g=>positiveCategories(g)&&g.length===4&&g.every(([n],i)=>n===i+1),
  '7-20-check-displaced-samples':(g,form)=>positiveCategories(g)&&g.length===3&&new Set(g.map(p=>p[1])).size===2&&
    g.every(([n,h],i)=>n===i+1&&h>(form==='A'?40:30)),
  '7-31-check-water-sensors':(g,form)=>positiveCategories(g)&&g.length===4&&g.every(([n,h],i)=>n===i+1&&h>(form==='A'?20:15)),
  '7-6-check-end-marks':(g,form)=>positiveCategories(g)&&g.length===3&&g.every(([n,h],i)=>n===i+1&&h>(form==='A'?3:4)),
  '7-13-check-celsius-map':(g,form)=>positiveCategories(g)&&g.length===4&&g.filter(([,h])=>h<(form==='A'?12:15)).length===2,
  '10-6-check-tube-samples':(g,form)=>rising(g)&&constant(g.slice(0,2).map(([T,L])=>L/T))&&
    (form==='A'?constant(g.map(([T,L])=>L/T)):g[2][1]*g[0][0]>g[2][0]*g[0][1]),
  '10-6-check-volume-states':(g,form)=>form==='A'?
    constant(g.slice(0,3).map(([T,p])=>p/T))&&g[2][1]===g[3][1]:
    constant(g.slice(1).map(([T,p])=>p/T))&&g[0][1]===g[1][1],
  '11-45-check-range-scale':g=>positiveCategories(g)&&g.length===2&&falling(g),
  '11-21-check-optical-bench':g=>falling(g)&&constant(g.map(([d,f])=>1/d+1/f))&&g[1][0]===g[1][1],
  '11-31-check-transition-map':g=>positiveCategories(g)&&rising(g)&&g.every(([n],i)=>n===i+1),
  '7-6-spare-length':g=>positiveCategories(g)&&g[0][1]>g[1][1]+g[2][1],
  '7-9-diffusion-times':(g,form)=>positiveCategories(g)&&(form==='A'
    ? g[1][1]<g[2][1] && g[2][1]<g[0][1] : rising(g)),
  '7-27-friction-data':rising,
  '7-29-gas-trend':isothermal,
  '7-42-exchange-energy':g=>falling(g)&&g.at(-1)[1]===0,
  '7-27-lab-friction':positiveCategories,
  '8-31-core-load':(g,form)=>positiveCategories(g)&&(form==='A'
    ? g[1][1]>g[2][1]&&g[2][1]>g[0][1] : g[0][1]>g[2][1]&&g[2][1]>g[1][1]),
  '8-22-practical-resistance-order':g=>positiveCategories(g)&&g.length===4&&g.every(([n],i)=>n===i+1),
  '9-12-vertex-data':g=>uniform(g)&&g[0][1]===g[2][1]&&g[1][1]>g[0][1],
  '10-3-slope-gas':(g,form)=>{
    const [a,b,c]=g.map(([density,p])=>p/density);
    return close(a,b)&&close(c,form==='A'?a:1.5*a);
  },
  '10-6-isotherm':isothermal,
  '10-9-vapour':g=>constant(g.slice(0,-1).map(p=>p[1]))&&falling(g.slice(-2))&&isothermal(g.slice(-2)),
  '10-10-dew':rising,
  '10-34-chapter-heating':(g,form)=>form==='A'?falling(g):rising(g),
  '10-10-lab-humidity':g=>falling(g)&&g.every(([,y])=>0<y&&y<100),
  '11-1-trace':cosQuarter,
  '11-1-model':sampledWave(Math.cos,Math.PI),
  '11-1-chapter-trace':cosQuarter,
  '11-2-lab-plot-k':(g,form)=>{
    const [a,b,c]=g.map(([mass,square])=>square/mass);
    return close(a,b)&&(form==='A'?close(a,c):a>c);
  },
  '11-3-energy-reading':sampledWave(angle=>Math.cos(angle)**2,Math.PI/3),
  '11-4-sample-peak':g=>rising(g.slice(0,3))&&falling(g.slice(2)),
  '11-5-snapshot':cosQuarter,
  '11-6-arrival':g=>linearSamples(g)&&rising(g)&&g[0][1]>g[0][0]*(g[1][1]-g[0][1])/step(g),
  '11-7-lc-charge':sinQuarter,
  '11-8-heating':sinQuarter,
  '11-9-taps':g=>constant(g.map(([N,U])=>U/N)),
  '11-10-line-data':g=>constant(g.map(([I,P])=>P/(I*I))),
  '11-10-chapter-scale':positiveCategories,
  '11-11-renewables':positiveCategories,
  '11-12-radio-graph':cosQuarter,
  '11-13-warming':rising,
  '11-15-fringes':g=>linearSamples(g)&&g.every(([n])=>Number.isInteger(n)),
  '11-16-grating':g=>linearSamples(g)&&g[0][1]===0&&g.every(([n,s])=>Number.isInteger(n)&&Math.abs(s)<1),
  '11-26-chapter-store':rising,
  '11-27-plateau':g=>rising(g.slice(0,3))&&constant(g.slice(2).map(p=>p[1])),
  '11-32-dark-lines':g=>uniform(g)&&g.every(([,y],i)=>y>0&&y<=100&&
    (y===100||(g[i-1]?.[1]===100&&g[i+1]?.[1]===100))),
  '11-37-specific':g=>positiveCategories(g)&&g.every(([A,E])=>E/A<9),
  '11-39-half-graph':exponential,
  '11-43-chapter-dose':exponential,
  '11-45-intensity-scale':g=>positiveCategories(g)&&g.map(p=>p[1]).sort((a,b)=>a-b).join(',')==='2,10,38'
};

test('Отдельные отсчёты и диаграммы согласованы с моделью, в том числе между крайними точками', () => {
  const samples=data.filter(r=>r.graph.kind!=='line');
  assert.deepEqual(new Set(samples.map(key)),new Set(Object.keys(sampleTests)));
  for (const r of samples) assert.ok(sampleTests[key(r)](r.graph.points,r.form),r.id);
  for (const name of ['10-6-isotherm','11-5-snapshot','11-10-line-data','11-43-chapter-dose']) {
    const altered=structuredClone(samples.find(r=>key(r)===name).graph.points);
    altered[1][1]+=0.1;
    assert.equal(sampleTests[name](altered,'A'),false,name);
  }
});
