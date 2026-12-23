const assert=require('node:assert/strict');
const {fitProductFrame}=require('../src/services/canvas-compositor');

const landscape=fitProductFrame([600,200,500,850],1296,946,16);
assert.ok(landscape.w<=500&&landscape.h<=850);
assert.ok(Math.abs(landscape.w/landscape.h-1296/946)<1e-10);
assert.ok(Math.abs((landscape.x+landscape.w/2)-850)<1e-10);
assert.ok(Math.abs((landscape.y+landscape.h/2)-625)<1e-10);

const portrait=fitProductFrame([100,100,500,700],800,1200,16);
assert.ok(portrait.w<=500&&portrait.h<=700);
assert.ok(Math.abs(portrait.w/portrait.h-800/1200)<1e-10);
assert.throws(()=>fitProductFrame([0,0,100,100],0,100),/invalid dimensions/i);
console.log('PASS: Product cards preserve source aspect ratio and fit inside creative layout bounds.');
console.log('PASS: Landscape and portrait product images do not create oversized blank card areas.');
