import test from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../../bank/index.mjs';
import { exchange, question, reviewAfterSubmission } from '../../bank/records.mjs';

// Independent reading of the unit requested in the sentence addressed to the
// pupil. Each family also has a separate calculation in the subject proofs.
const rows=records().filter(r=>r.t==='number');
const alternatives={
  'мер':'мер', 'шариков':'шарик', 'см³':'кубических сантиметр', 'см²':'квадратных сантиметр',
  'м':'метр(?![а-яё]* в секунду)', 'см':'сантиметр(?![а-яё]* в секунду)', 'мм':'миллиметр',
  'км':'километр', 'нм':'нанометр','мл':'миллилитр','л':'литр',
  'кг':'килограмм', 'г':'грамм', 'нг':'нанограмм', 'т':'тонн',
  'кг/м³':'килограммах на кубический метр','г/см³':'граммах на кубический сантиметр',
  'с':'секунд','ч':'часах','мин':'минут','мс':'миллисекунд','мкс':'микросекунд',
  'м/с':'метр[а-яё]* в секунду','см/с':'сантиметр[а-яё]* в секунду',
  'Гц':'герц', 'МГц':'мегагерц', 'рад/с':'радиан[а-яё]* в секунду',
  'Н':'ньютон', 'мкН':'микроньютон', 'Па':'паскал','кПа':'килопаскал',
  'Дж':'джоул', 'мДж':'миллиджоул', 'мкДж':'микроджоул', 'кДж':'килоджоул',
  'МДж':'мегаджоул', 'ГДж':'гигаджоул', 'кДж/кг':'килоджоулях на килограмм',
  'эВ':'электронвольт', 'МэВ/нуклон':'МэВ на нуклон',
  'Вт':'ватт', 'кВт':'киловатт', 'кВт·ч':'киловатт-час',
  '°C':'градус[а-яё]* Цельсия','°':'градус(?![а-яё]* Цельсия)',
  'Дж/(кг·°C)':'джоулях на килограмм и градус Цельсия',
  'Кл':'кулон','А':'ампер(?!метр)','мА':'миллиампер','В':'вольт(?!метр)','мВ':'милливольт','Ом':'ом',
  'пФ':'пикофарад','мкФ':'микрофарад','Тл':'тесл','мГн':'миллигенри',
  'дптр':'диоптри','Мп':'мегапиксел','мм/м':'миллиметров.*на каждый метр',
  'мГр':'миллигре','%':'процент','раз':'раз','случаев':'случаям',
  'усл. ед.':'в тех же единицах','тыс./см³':'кубическом сантиметре в тысячах',
  'ед.':'коэффициент трения|безразмерн|выигрыш|показатель преломления',
  'e':'элементарны[а-яё]* заряд'
};
const quote=s=>s.replace(/[.*+?^$()|[\]\\]/gu,'\\$&');
const directions=/(?<!\p{L})(?:найдите|вычислите|чему|как[а-яё]+|сколько|скольким|оцените|определите|выразите|укажите|ответ|насколько|введите|восстановите|что он покажет)(?!\p{L})/iu;

function request(q) {
  // Preserve decimal values and words following a comma. Omit trailing
  // constants and directions about rounding if they form separate sentences.
  const candidates=q.split(/(?<=[.?!])\s+(?=[А-ЯЁ])/u)
    .filter(s=>directions.test(s)&&!/^Укажите знак\.|^Ответ дайте числом\.|^Дайте точный ответ по этим данным\./u.test(s));
  return candidates.at(-1)??'';
}

function asked(q,unit) {
  const part=request(q);
  const symbol=new RegExp('(?<![\\p{L}\\p{N}/·])'+quote(unit)+'(?![\\p{L}\\p{N}/·])','u');
  // Single-letter symbols can be Russian prepositions or a point label.
  if (unit.length>1||!/[а-яё]/iu.test(unit)) {
    if (symbol.test(part)) return true;
  } else if (new RegExp('(?:в|сколько) '+quote(unit)+'(?![\\p{L}\\p{N}/·])','iu').test(part)) {
    return true;
  }
  const words=alternatives[unit];
  return Boolean(words&&new RegExp('(?<!\\p{L})(?:'+words+')','u').test(part));
}

test('Фраза с вопросом запрашивает ту же единицу, что и поля ученика и редактора', () => {
  const missing=[];
  for (const r of rows) {
    const student=question(r);
    const exported=exchange(r);
    assert.equal(student.unit,exported.unit,r.id);
    if (!asked(student.q,student.unit)) missing.push([r.family,r.form,student.unit,request(student.q)]);
  }
  assert.deepEqual(missing,[]);
});

// Ratios, counts of objects and signed multiples of the elementary charge may
// be reported as bare numbers in the worked explanation. Their unit is
// still specified in the answer shown after submission.
const counts=new Set(['ед.','раз','мер','шариков','электронов','нейтронов','атомов',
  'дырок','циклов','длин волн','случаев','ядер','порядков','полюсов','e']);
function withUnit(r) {
  const digits=(r.places===null?r.key:Number(r.key).toFixed(r.places)).replace('.',',');
  const unit=({'усл. ед.':'условных единиц','МэВ/нуклон':'МэВ на нуклон','10²³ молекул':'· 10²³ молекул'})[r.unit]??r.unit;
  const result=(Number(r.key)>0?'[+]?':'')+quote(digits)+(r.unit==='°'?'':' ')+quote(unit);
  return new RegExp('(?<![\\d,+-])'+result+'(?![\\p{L}\\p{N}/·])','u').test(r.solution.replaceAll('−','-'));
}

test('В размерном решении итоговое число написано со своей единицей и нужной точностью', () => {
  const review=reviewAfterSubmission(rows,{state:'submitted',questionIds:rows.map(r=>r.id)});
  const missing=[];
  for (const [i,r] of rows.entries()) {
    const value=review[i].answer.match(/^[−+-]?\d+(?:,\d+)?/u);
    assert.ok(value,r.id);
    assert.equal(Number(value[0].replace(',','.').replace('−','-')),Number(r.key),r.id);
    if (counts.has(r.unit)) continue;
    if (!withUnit(r)) missing.push([r.family,r.form,r.key,r.unit,r.solution.slice(-80)]);
  }
  assert.deepEqual(missing,[]);
});

test('Подмена приставки, знака, степени или величины в пояснении обнаруживается отдельно от ключа', () => {
  for (const [text,right,other] of [
    ['Найдите работу в миллиджоулях.','мДж','Дж'],
    ['В цепи было 10 В. Что он покажет в милливольтах?','мВ','В'],
    ['Сколько миллиметров прошла метка?','мм','м'],
    ['Чему равна площадь в см²?','см²','см'],
    ['Каково ускорение в м/с²? Укажите знак.','м/с²','м/с'],
    ['Какова мощность в кВт?','кВт','Вт'],
    ['Каков угол в градусах?','°','°C'],
    ['На сколько градусов Цельсия нагрелся образец?','°C','°']
  ]) {
    assert.ok(asked(text,right),text);
    assert.ok(!asked(text,other),text+' / '+other);
  }
  const ref={key:'-1.3',unit:'м/с',places:2};
  assert.ok(withUnit({...ref,solution:'Проекция равна −1,30 м/с.'}));
  for (const solution of ['+1,30 м/с','−1,30 м/с²','−1,30 км/с','−1,3 м/с','−1,03 м/с'])
    assert.ok(!withUnit({...ref,solution}),solution);
});
