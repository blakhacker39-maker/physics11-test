// Dependency-free batch export. No network calls, writes only to stdout.
import { parseArgs } from 'node:util';
import { records, select } from './index.mjs';
import { exchange, question } from './records.mjs';

const { values: v, positionals: [type, ...extra] } = parseArgs({
  allowPositionals: true, strict: true,
  options: {
    grade: { type: 'string' }, p: { type: 'string' }, chapter: { type: 'string' },
    form: { type: 'string' }, optional: { type: 'boolean' }, check: { type: 'boolean' }
  }
});
if (!['student', 'review', 'editor'].includes(type) || extra.length)
  throw new Error('Choose student, review or editor.');
if (type === 'student' && (!v.grade || !['A','B'].includes(v.form) || !(v.p || v.chapter)))
  throw new Error('Student export requires --grade, --p or --chapter, and --form A or B.');
if (type !== 'student' && v.form) throw new Error('Editorial exports require both forms.');
if ((v.p || v.chapter) && !v.grade) throw new Error('Supply --grade.');
if (v.check && (v.p || v.optional)) throw new Error('Chapter checks cannot select a paragraph or optional material.');
const chosen = select(records(), {
  grade: v.grade === undefined ? undefined : Number(v.grade),
  chapter: v.chapter === undefined ? undefined : Number(v.chapter),
  p: v.p === undefined ? undefined : Number(v.p),
  mode: v.check ? 'chapter' : 'section', form: v.form, optional: v.optional
});
if (!chosen.length) throw new Error('No reviewed records for this selection.');
const convert = { student: question, review: exchange, editor: r => r }[type];
process.stdout.write(JSON.stringify(chosen.map(convert), null, 2) + '\n');
