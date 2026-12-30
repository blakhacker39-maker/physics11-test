// Authoring entry point, for offline use only. Do not bundle these modules into a web page.
import { expand } from './records.mjs';
import g11reasons from './content/11/reasons.mjs';
import g11checks from './content/11/checks.mjs';
import g11p01 from './content/11/01-oscillation.mjs';
import g11p02 from './content/11/02-06-waves.mjs';
import g11p07 from './content/11/07-13-electric.mjs';
import g11p14 from './content/11/14-23-optics.mjs';
import g11p24 from './content/11/24-26-relativity.mjs';
import g11p27 from './content/11/27-29-photons.mjs';
import g11p30 from './content/11/30-34-atom.mjs';
import g11p35 from './content/11/35-44-nuclei.mjs';
import g11p45 from './content/11/45-world.mjs';
import g10reasons from './content/10/reasons.mjs';
import g10checks from './content/10/checks.mjs';
import g10p01 from './content/10/01-10-molecular.mjs';
import g10p11 from './content/10/11-15-thermodynamics.mjs';
import g10p16 from './content/10/16-24-electrostatics.mjs';
import g10p25 from './content/10/25-26-dc.mjs';
import g10p27 from './content/10/27-33-magnetism.mjs';
import g10p34 from './content/10/34-37-carriers.mjs';
import g7reasons from './content/7/reasons.mjs';
import g7checks from './content/7/checks.mjs';
import g7p01 from './content/7/01-07-methods.mjs';
import g7p08 from './content/7/08-13-matter.mjs';
import g7p14 from './content/7/14-20-motion.mjs';
import g7p21 from './content/7/21-27-forces.mjs';
import g7p28 from './content/7/28-35-pressure.mjs';
import g7p36 from './content/7/36-42-energy.mjs';
import g7plabs from './content/7/labs.mjs';
import g8reasons from './content/8/reasons.mjs';
import g8checks from './content/8/checks.mjs';
import g8p01 from './content/8/01-05-transfer.mjs';
import g8p06 from './content/8/06-11-thermal.mjs';
import g8p12 from './content/8/12-18-field.mjs';
import g8p19 from './content/8/19-25-circuits.mjs';
import g8p26 from './content/8/26-31-magnets.mjs';
import g8p32 from './content/8/32-40-light.mjs';
import g8plabs from './content/8/labs.mjs';
import g9reasons from './content/9/reasons.mjs';
import g9checks from './content/9/checks.mjs';
import g9p01 from './content/9/01-05-vectors.mjs';
import g9p06 from './content/9/06-10-velocity.mjs';
import g9p11 from './content/9/11-14-kinematics.mjs';
import g9p15 from './content/9/15-20-forces.mjs';
import g9p21 from './content/9/21-24-gravity.mjs';
import g9p25 from './content/9/25-30-statics.mjs';
import g9p31 from './content/9/31-36-conservation.mjs';
import g9plabs from './content/9/labs.mjs';
import g10plabs from './content/10/labs.mjs';
import g11plabs from './content/11/labs.mjs';

export const source = {
  9: [...g9p01, ...g9p06, ...g9p11, ...g9p15, ...g9p21, ...g9p25, ...g9p31, ...g9reasons, ...g9plabs, ...g9checks],
  8: [...g8p01, ...g8p06, ...g8p12, ...g8p19, ...g8p26, ...g8p32, ...g8reasons, ...g8plabs, ...g8checks],
  7: [...g7p01, ...g7p08, ...g7p14, ...g7p21, ...g7p28, ...g7p36, ...g7reasons, ...g7plabs, ...g7checks],
  10: [...g10p01, ...g10p11, ...g10p16, ...g10p25, ...g10p27, ...g10p34, ...g10reasons, ...g10plabs, ...g10checks],
  11: [...g11p01, ...g11p02, ...g11p07, ...g11p14, ...g11p24, ...g11p27, ...g11p30, ...g11p35, ...g11p45, ...g11reasons, ...g11plabs, ...g11checks]
};

export function records() {
  return Object.entries(source).flatMap(([g, specs]) => specs.flatMap(f => expand(Number(g), f)));
}

export function select(rows, { grade, p, chapter, lab, form, mode = 'section', optional = false } = {}) {
  return rows.filter(r =>
    r.status === (optional === true ? 'optional' : 'verified') &&
    (grade === undefined || r.grade === grade) &&
    (p === undefined || r.p === p) &&
    (chapter === undefined || r.chapter === chapter) &&
    (lab === undefined || r.lab === lab) &&
    (form === undefined || r.form === form) &&
    r.mode === mode);
}
