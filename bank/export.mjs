// Dependency-free batch export. No network calls, writes only to stdout.
import { parseArgs } from 'node:util';
import { records, select } from './index.mjs';
import { exchange, question } from './records.mjs';
import { originalScope, setName } from './sets/11-01-15.mjs';

const { values: v, positionals: [type, ...extra], tokens } = parseArgs({
  allowPositionals: true, strict: true, tokens: true,
  options: {
    grade: { type: 'string' }, p: { type: 'string' }, chapter: { type: 'string' },
    lab: { type: 'string' }, labs: { type: 'boolean' }, set: { type: 'string' },
    form: { type: 'string' }, optional: { type: 'boolean' }, check: { type: 'boolean' }
  }
});
const flags = tokens.filter(t => t.kind === 'option').map(t=>t.name);
if (new Set(flags).size !== flags.length) throw new Error('Repeated option.');
for (const k of ['grade','chapter','p','lab']) {
  if (v[k] !== undefined && !/^[1-9]\d*$/.test(v[k]))
    throw new Error('Expected a positive integer for --'+k+'.');
}
if (!['student', 'review', 'editor'].includes(type) || extra.length)
  throw new Error('Choose student, review or editor.');
const fixed = v.set !== undefined;
if (fixed && (v.set !== setName || flags.some(k => !['set','form'].includes(k))))
  throw new Error('Choose --set ' + setName + ' without other selection filters.');
if (type === 'student' && (!['A','B'].includes(v.form) || (!fixed && !(v.grade && (v.p || v.chapter || v.lab)))))
  throw new Error('Student export requires a selection and --form A or B.');
if (type !== 'student' && v.form !== undefined) throw new Error('Editorial exports require both forms.');
if ((v.p || v.chapter || v.lab) && !v.grade) throw new Error('Supply --grade.');
if (v.lab && v.labs) throw new Error('Choose --lab N or --labs.');
if ((v.lab || v.labs) && (v.p || v.optional || v.check))
  throw new Error('Keep practicals separate from sections and chapter checks.');
if (v.check && (v.p || v.optional)) throw new Error('Chapter checks cannot select a paragraph or optional material.');
const chosen = fixed ? originalScope(records(), v.form) : select(records(), {
  grade: v.grade === undefined ? undefined : Number(v.grade),
  chapter: v.chapter === undefined ? undefined : Number(v.chapter),
  p: v.p === undefined ? undefined : Number(v.p),
  lab: v.lab === undefined ? undefined : Number(v.lab),
  mode: v.check ? 'chapter' : v.lab || v.labs ? 'lab' : 'section', form: v.form, optional: v.optional
});
if (!chosen.length) throw new Error('No reviewed records for this selection.');
const convert = { student: question, review: exchange, editor: r => r }[type];
process.stdout.write(JSON.stringify(chosen.map(convert), null, 2) + '\n');
