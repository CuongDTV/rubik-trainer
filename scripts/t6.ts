import { scramble222 } from '../src/scramble/s222';
import { cubeN } from '../src/cube/nxn';
const t=Date.now(); const s = scramble222(); console.log('init+1', Date.now()-t, 'ms', s);
const g = cubeN(2); let bad=0;
for (let i=0;i<200;i++){ const sc=scramble222(); const st=g.applyAlg(g.solved(), sc); if (g.isSolved(st)) bad++; 
  // check inverse solves
  const inv = sc.split(' ').reverse().map(x=>x.endsWith("'")?x[0]:x.endsWith('2')?x:x+"'").join(' ');
  if(!g.isSolved(g.applyAlg(st, inv))) bad++; }
console.log('bad', bad);
