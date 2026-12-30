// Offline editorial list for the 30 slots in the original README.
// A new edition of a family must be reviewed here, never substituted silently.
export const setName = '11-01-15';
const schedule = [
  [ 1, 'ticks', 'read-law-v2'],
  [ 2, 'pendulum-control', 'spring-plot-v2'],
  [ 3, 'energy-reading', 'equal-offsets-v2'],
  [ 4, 'sample-peak-v2', 'drive'],
  [ 5, 'snapshot', 'front'],
  [ 6, 'pitch', 'echo-depth'],
  [ 7, 'tuning-v3', 'lc-state'],
  [ 8, 'heating', 'generator'],
  [ 9, 'reverse', 'core'],
  [10, 'grid', 'line-data'],
  [11, 'renewables', 'site'],
  [12, 'radar-delta', 'spectrum'],
  [13, 'exposure', 'radiation-use'],
  [14, 'light-pulse-v3', 'interface'],
  [15, 'fringes', 'paths-v2']
];

const characteristics = ['skill','role','difficulty','t','unit','places','criteria','page','chapter'];
function comparable(a,b) {
  return characteristics.every(k => a[k]===b[k]) &&
    a.graph?.kind===b.graph?.kind && a.graph?.points?.length===b.graph?.points?.length &&
    ['o','left','right','items'].every(k => a[k]?.length===b[k]?.length);
}

export function originalScope(rows, form) {
  if (form !== undefined && !['A','B'].includes(form)) throw new Error('Unknown form.');
  const slots = schedule.flatMap(([p, first, second]) =>
    [first,second].map(name => ['a4',11,p,name].join('-')));
  const byFamily = new Map(slots.map(family => [family, []]));
  if (byFamily.size !== 30) throw new Error('Expected 30 distinct families.');
  for (const row of rows) byFamily.get(row.family)?.push(row);

  const ids = new Set();
  const pairs = slots.flatMap((family, i) => {
    const group = byFamily.get(family);
    const p = Math.floor(i/2)+1;
    const valid = group.length===2 && group[0].form!==group[1].form && comparable(...group) &&
      group.every(r => ['A','B'].includes(r.form) && r.status==='verified' &&
        r.mode==='section' && r.grade===11 && r.p===p && r.book==='zhilko-11-2021' &&
        Array.isArray(r.related) && r.related.length===0 && r.lab===undefined && r.labs===undefined &&
        typeof r.id==='string' && r.id.endsWith('-'+r.form));
    if (!valid) throw new Error('Missing or invalid reviewed pair: ' + family);
    for (const r of group) ids.add(r.id);
    return group[0].form==='A' ? group : [group[1],group[0]];
  });
  if (ids.size!==60) throw new Error('Duplicate id in selection.');
  return form === undefined ? pairs : pairs.filter(r => r.form===form);
}
