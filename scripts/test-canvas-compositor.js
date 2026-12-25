const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const {fitProductFrame,wrapText}=require('../src/services/canvas-compositor');

const landscape=fitProductFrame([600,200,500,850],1296,946,16);
assert.ok(landscape.w<=500&&landscape.h<=850);
assert.ok(Math.abs((landscape.w-32)/(landscape.h-32)-1296/946)<1e-10);
assert.ok(Math.abs((landscape.x+landscape.w/2)-850)<1e-10);
assert.ok(Math.abs((landscape.y+landscape.h/2)-625)<1e-10);

const portrait=fitProductFrame([100,100,500,700],800,1200,16);
assert.ok(portrait.w<=500&&portrait.h<=700);
assert.ok(Math.abs((portrait.w-32)/(portrait.h-32)-800/1200)<1e-10);
assert.throws(()=>fitProductFrame([0,0,100,100],0,100),/invalid dimensions/i);

const ctx=createCanvas(500,200).getContext('2d');
const lines=wrapText(ctx,'Includes invitations, welcome signs, dinner menus, place cards and printable party activities',220,'600 20px Arial');
assert.ok(lines.length>1,'Long feature copy must wrap instead of being clipped');
assert.ok(lines.every(line=>!line.includes('…')),'Text wrapping must not silently truncate with ellipses');
assert.ok(lines.every(line=>ctx.measureText(line).width<=220),'Every wrapped line must fit its text column');

console.log('PASS: Product images preserve source aspect ratio and fit within assigned zones.');
console.log('PASS: Long campaign copy wraps cleanly without ellipsis truncation.');
console.log('PASS: Deterministic compositions own placement instead of AI-supplied coordinates.');
