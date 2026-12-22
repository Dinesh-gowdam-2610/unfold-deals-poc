const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {loadImage}=require('canvas');
async function main(){
 const a=process.argv.slice(2),i=a.indexOf('--run-id');if(i<0||!a[i+1])throw Error('Usage: npm run validate:ai -- --run-id RUN_ID');
 const id=a[i+1];if(!/^[a-zA-Z0-9T_-]+$/.test(id))throw Error('Invalid run ID.');
 const bg=path.resolve('storage/backgrounds',id),out=path.resolve('storage/final',id);
 if(!fs.existsSync(bg)||!fs.existsSync(out))throw Error('Run folders not found: '+id);
 let failures=0;const hashes=new Set();const check=(ok,msg)=>{console.log((ok?'PASS: ':'FAIL: ')+msg);if(!ok)failures++;};
 for(let n=1;n<=2;n++){
  const b=path.join(bg,'creative-'+n+'.jpg'),p=path.join(out,'unfold-deals-'+n+'.png');
  check(fs.existsSync(b),'Background '+n+' exists');check(fs.existsSync(p),'Final image '+n+' exists');
  if(fs.existsSync(b)){try{const im=await loadImage(b);check(im.width>0&&im.height>0,'Background '+n+' is readable');}catch{check(false,'Background '+n+' is readable');}}
  if(fs.existsSync(p)){const buf=fs.readFileSync(p),png=buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));check(png,'Final image '+n+' is PNG');if(png){try{const im=await loadImage(p);check(im.width===1200&&im.height===1500,'Final image '+n+' is 1200x1500');}catch{check(false,'Final image '+n+' is readable');}}const h=crypto.createHash('sha256').update(buf).digest('hex');check(!hashes.has(h),'Final image '+n+' differs from other output');hashes.add(h);}
 }
 check(hashes.size===2,'Exactly two distinct final images exist');
 const extras=fs.readdirSync(out).filter(x=>/^unfold-deals-\d+\.png$/.test(x));check(extras.length===2,'Output folder contains exactly two final PNGs');
 console.log('\nAI validation: '+(failures?'FAIL':'PASS')+' ('+failures+' failures)');if(failures)process.exitCode=1;
}
main().catch(e=>{console.error('Validation error:',e.message);process.exitCode=1;});
