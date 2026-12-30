import { createHash } from 'node:crypto';
import { books, locate } from './books.mjs';
import { quantityLabel } from './language.mjs';

// Reproducible layout for editorial review. The engine can reshuffle independently.
const tag = s => createHash('sha256').update(s, 'utf8').digest('hex');
function mix(values, id) {
  return [...values].sort((a, b) => tag(id + a).localeCompare(tag(id + b), 'en'));
}
function avoidIdentity(values, correct) {
  if (values.every((v, i) => v === correct[i])) values.push(values.shift());
  return values;
}

function answers(item, id) {
  switch (item.t) {
    case 'single':
    case 'multi': {
      const o = mix([...item.yes, ...item.no], id);
      const indices = item.yes.map(v => o.indexOf(v)).sort((a, b) => a - b);
      return { o, key: item.t === 'single' ? indices[0] : indices };
    }
    case 'match': {
      const map = new Map(item.pairs);
      const left = mix(item.pairs.map(([l]) => l), id + 'l');
      const target = left.map(l => map.get(l));
      const right = avoidIdentity(mix(target, id + 'r'), target);
      return { left, right, key: target.map(v => right.indexOf(v)) };
    }
    case 'order': {
      const items = avoidIdentity(mix(item.sequence, id), item.sequence);
      return { items, key: item.sequence.map(v => items.indexOf(v)) };
    }
    case 'number':
      return { unit: item.unit, key: item.value, places: item.places };
    default:
      throw new TypeError('Unsupported format: ' + item.t);
  }
}

function criteria({ t, unit, places }) {
  switch (t) {
    case 'number':
      return 'Записано число в единицах «' + unit + '». ' + (places === null
        ? 'Значение точное.' : 'Округление в конце, знаков после запятой — ' + places + '.');
    case 'single': return 'Выбран один верный вариант, включая обоснование, если оно дано.';
    case 'multi': return 'Выбраны все верные утверждения без лишних.';
    case 'match': return 'Установлены все пары, каждый элемент использован один раз.';
    case 'order': return 'Все элементы расположены в требуемом порядке без пропусков.';
  }
}

function taskRole(item, mode) {
  if (mode === 'chapter') return item.t === 'number' ? 'synthesis' : 'method';
  if (item.t === 'order' || item.t === 'match') return 'connect';
  if (item.t === 'number' || item.graph) return 'apply';
  return 'reason';
}

function resolveScope(grade, { p, mode, labs, lab, related = [] }, family) {
  const location = locate(grade, p);
  if (!Number.isInteger(grade) || !['section','chapter','lab'].includes(mode) ||
      !Array.isArray(related) || new Set([p,...related]).size !== related.length+1 ||
      (mode !== 'chapter' && related.length)) throw new Error('Invalid scope: ' + family);
  if (mode === 'lab' || labs !== undefined) {
    const block = books[grade].practical;
    const refs = mode === 'lab' ? [lab] : labs;
    if (!block || !Array.isArray(refs) || !refs.length || new Set(refs).size !== refs.length ||
        !Array.from(refs).every(n => Number.isInteger(n) && block.labs[n-1]) ||
        block.labs[refs[0]-1].p !== p || related.length ||
        (mode === 'lab' ? labs !== undefined : mode !== 'chapter' || lab !== undefined))
      throw new Error('Invalid lab reference: ' + family);
    const mapped = refs.map(n => block.labs[n-1].p);
    if (mapped.some(n => locate(grade,n).status !== 'verified'))
      throw new Error('Unverified practical task: ' + family);
    location.chapter = block.chapter;
    location.chapterTitle = block.title;
    if (mode === 'lab') {
      location.lab = lab;
      location.topicPage = block.labs[lab-1].page;
      location.labTitle = block.labs[lab-1].title;
    } else {
      location.topicPage = block.page;
    }
    related = [...new Set(mapped)].filter(n => n !== p);
  } else if (lab !== undefined) throw new Error('Unexpected lab number: ' + family);
  for (const ref of related) {
    const link = locate(grade, ref);
    if ((labs === undefined && link.chapter !== location.chapter) || link.status !== 'verified')
      throw new Error('Out of scope: ' + family);
  }
  if (mode === 'chapter' && location.status !== 'verified') throw new Error('Unverified chapter task: ' + family);
  return {location,related};
}

const makeId = (grade,p,family,form) => 'a4-' + grade + '-' + p + '-' + tag(family).slice(0, 12) + '-' + form;

export function expand(grade, familySpec) {
  const { p, name, skill, step, error, difficulty, mode = 'section', labs, lab } = familySpec;
  const family = ['a4', grade, p, name].join('-');
  const {location,related} = resolveScope(grade,{p,mode,labs,lab,related:familySpec.related},family);
  return ['A', 'B'].map(form => {
    const item = familySpec[form];
    const id = makeId(grade,p,family,form);
    return {
      id, ...location, ...(labs ? { labs:[...labs] } : {}), family, form, mode,
      related:[...related], skill, difficulty,
      role: familySpec.role ?? taskRole(item, mode), t: item.t, q: item.q,
      ...(item.graph ? { graph: structuredClone(item.graph) } : {}), ...answers(item, id),
      criteria: criteria(item), solution: item.solution, step: item.step ?? step, error: item.error ?? error
    };
  });
}

const allowedRoles = {
  section:['reason','apply','connect','extend'],
  chapter:['synthesis','method'],
  lab:['reading','conclusion']
};

function checkRelease(row) {
  if (!['verified','optional'].includes(row.status)) throw new Error('Unverified question: ' + row.id);
  const { grade,p,mode,lab,labs,family,form } = row;
  // Rebuild practical links from the edition, never from an imported "related"
  // list. A practical can span theory chapters only through these links.
  const { location,related } = resolveScope(grade,{
    p,mode,lab,labs,related:labs===undefined ? row.related : []
  },family);
  if (!Array.isArray(row.related) || row.related.length!==related.length ||
      related.some((value,i)=>value!==row.related[i]) ||
      Object.keys(location).some(k=>row[k]!==location[k]) ||
      row.topicPage!==location.topicPage || row.labTitle!==location.labTitle ||
      !allowedRoles[mode].includes(row.role) || !['A','B'].includes(form) ||
      typeof family!=='string' || !family.startsWith('a4-'+grade+'-'+p+'-') ||
      row.id!==makeId(grade,p,family,form))
    throw new Error('Question does not match edition or scope: ' + row.id);
}

// Project by format. A nested object in a label must never carry an answer or a
// comment into the student JSON. Copy only the two finite coordinates of a point.
const publicLists = {single:['o'],multi:['o'],order:['items'],match:['left','right'],number:[]};
const isLabel = value => typeof value === 'string' && value.trim().length > 0;
function graphData(graph) {
  const { x,y,kind,points } = graph;
  if (!isLabel(x) || !isLabel(y) || !['line','points','bars'].includes(kind) ||
      !Array.isArray(points) || points.length < 2)
    throw new TypeError('Invalid graph');
  return {x,y,kind,points:Array.from(points,pt=>{
    if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1]))
      throw new TypeError('Invalid graph point');
    return [pt[0],pt[1]];
  })};
}

export function question(row) {
  checkRelease(row);
  const { id, grade, book, p, t, q, graph } = row;
  if (![id,book,t,q].every(isLabel) || !Number.isInteger(grade) || !Object.hasOwn(publicLists,t))
    throw new TypeError('Invalid question');
  const out = { id, grade, book, p, t, q };
  for (const name of publicLists[t]) {
    const labels = Array.isArray(row[name]) ? Array.from(row[name]) : [];
    if (!labels.length || !labels.every(isLabel))
      throw new TypeError('Invalid labels: ' + id);
    out[name] = labels;
  }
  if (t === 'number') {
    if (!isLabel(row.unit)) throw new TypeError('Invalid unit: ' + id);
    out.unit = row.unit;
  }
  if (graph) {
    out.graph = graphData(graph);
    const {x,y,points} = out.graph;
    out.graphText = [x + ' | ' + y, ...points.map(pair => pair.map(v => String(v).replace('.', ',')).join(' | '))].join('\n');
  }
  return out;
}

// The caller on the trusted side verifies the state and supplies just this attempt's ids.
export function reviewAfterSubmission(rows, attempt) {
  if (attempt?.state !== 'submitted' || !Array.isArray(attempt.questionIds)) return [];
  const byId = new Map(rows.map(row => [row.id, row]));
  if (byId.size !== rows.length) throw new Error('Ambiguous attempt ids');
  return [...new Set(attempt.questionIds)].map(id => {
    const r = byId.get(id);
    if (!r) throw new Error('Unknown or unreleased id');
    checkRelease(r);
    const answer = r.t === 'number'
      ? quantityLabel(r.key,r.unit,r.places)
      : correctText(r);
    return structuredClone({ id, skill: r.skill, page: r.page, ...(r.topicPage ? {topicPage:r.topicPage} : {}), criteria: r.criteria,
      answer, solution: r.solution, error: r.error, step: r.step });
  });
}

export function correctText(r) {
  switch (r.t) {
    case 'single': return r.o[r.key];
    case 'multi': return r.key.map(i => r.o[i]);
    case 'match': return r.left.map((v, i) => [v, r.right[r.key[i]]]);
    case 'order': return r.key.map(i => r.items[i]);
    case 'number': return quantityLabel(r.key,r.unit);
  }
}

// Exact JSON fields agreed in physicslab#39. This output is private editorial material.
export function exchange(r) {
  checkRelease(r);
  const keys = ['book', 'p', 'page', 'family', 'form', 'role', 't', 'skill', 'q',
    'o', 'items', 'left', 'right', 'unit', 'graph', 'key', 'step'];
  const out = Object.fromEntries(keys.filter(k => Object.hasOwn(r, k)).map(k => [k, r[k]]));
  if (r.graph) out.graph = graphData(r.graph);
  if (r.mode === 'chapter') {
    out.final = r.chapter;
    if (r.related.length) out.also = r.related;
  }
  if (r.mode === 'lab') out.lab = r.lab;
  return structuredClone(out);
}
