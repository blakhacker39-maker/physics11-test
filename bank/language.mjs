// Unit identifiers stay stable in the editor's contract. Inflect counted words
// only while rendering a phrase or an answer that includes the number.
const forms = new Map([
  ['раз',['раз','раза']],
  ['мер',['мера','меры']],
  ['моделей',['модель','модели']],
  ['шариков',['шарик','шарика']],
  ['атомов',['атом','атома']],
  ['электронов',['электрон','электрона']],
  ['нейтронов',['нейтрон','нейтрона']],
  ['ядер',['ядро','ядра']],
  ['дырок',['дырка','дырки']],
  ['циклов',['цикл','цикла']],
  ['длин волн',['длина волны','длины волны']],
  ['случаев',['случай','случая']],
  ['порядков',['порядок','порядка']],
  ['полюсов',['полюс','полюса']],
  ['полных колебаний',['полное колебание','полных колебания']]
]);
const ru = new Intl.PluralRules('ru',{maximumFractionDigits:12});

export function quantityLabel(value,unit,places=null) {
  const n=Number(value);
  const digits=(places===null?String(value):n.toFixed(places)).replace('.',',');
  if (unit==='°') return digits+unit;
  if (unit==='10²³ молекул') return digits+' · '+unit;
  const choices=forms.get(unit);
  if (!choices) return digits+' '+unit;
  const count=ru.select(n);
  const word=count==='one'?choices[0]:count==='many'?unit:choices[1];
  return digits+' '+word;
}
