// Kiểm tra vài khẳng định trong mẹo PLL bằng đặc điểm tính được
import { pllViews } from '../src/recogTips';
const v = pllViews();
const has = (p: string) => [...v.entries()].filter(([, vs]) => vs.some((x) => x.includes(p as any))).map(([n]) => n).sort().join(',');
console.log('bar3:', has('bar3'));
console.log('outer-opp:', has('outer-opp'));
const all4 = (p: string) => [...v.entries()].filter(([, vs]) => vs.every((x) => x[0] === p && x[1] === p)).map(([n]) => n).join(',');
console.log('all lights-opp', all4('lights-opp'), 'all lights-adj', all4('lights-adj'), 'all block-R', all4('block-R'), 'all block-L', all4('block-L'));
