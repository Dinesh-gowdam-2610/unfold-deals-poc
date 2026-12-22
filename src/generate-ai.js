const fs=require('fs'),path=require('path');
const {getEtsyListing,getManualListing}=require('./services/etsy-listing');
const {inferProduct}=require('./services/product-intelligence');
const {createPrompts}=require('./services/prompt-engine');
const {generateBackground}=require('./services/flux-engine');
const {compositeOne}=require('./services/canvas-compositor');
function args(){const a=process.argv.slice(2),o={};for(let i=0;i<a.length;i++){if(a[i].startsWith('--')){if(a[i+1]===undefined||a[i+1].startsWith('--'))throw Error('Missing value for '+a[i]);o[a[i].slice(2)]=a[++i];}}return o;}
async function main(){
 const a=args();if(!a.url&&(!a.title||!a['image-url']))throw Error('Provide --url for automatic Etsy retrieval, or --title and --image-url for manual product input.');
 const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+require('crypto').randomBytes(3).toString('hex');
 const imagePath=path.resolve('storage/uploads/product-'+runId+'.img');
 const listing=a.url?await getEtsyListing(a.url,imagePath):await getManualListing({title:a.title,description:a.description||'',price:a.price||'',imageUrl:a['image-url']},imagePath);
 const logoPath=a.logo?path.resolve(a.logo):null;
 if(logoPath&&!fs.existsSync(logoPath))throw Error('Logo image not found: '+logoPath);
 const intel=await inferProduct({...listing,brand:'Unfold Deals',logoPath});
 intel.price=listing.price||intel.price||'';intel.format=intel.format||'Digital download';
 const prompts=createPrompts(intel);
 const bgDir=path.resolve('storage/backgrounds',runId),outDir=path.resolve('storage/final',runId);
 fs.mkdirSync(bgDir,{recursive:true});fs.mkdirSync(outDir,{recursive:true});
 console.log('Run ID: '+runId);console.log('Product: '+intel.productTitle);console.log('Audience: '+intel.audience);
 console.log('Generating exactly two product-specific advertising creatives.');
 for(let i=0;i<2;i++){
  const item=prompts[i],bg=path.join(bgDir,item.id+'.jpg'),out=path.join(outDir,'unfold-deals-'+(i+1)+'.png');
  console.log('\n['+(i+1)+'/2] '+item.name);
  const result=await generateBackground(item.prompt,bg);console.log('FLUX background saved ('+result.bytes+' bytes).');
  await compositeOne(intel,item,bg,out,i);console.log('Final image saved: '+out);
 }
 fs.writeFileSync(path.join(outDir,'campaign-analysis.json'),JSON.stringify({category:intel.category,audience:intel.audience,positioning:intel.positioning,creatives:intel.creatives},null,2));
 console.log('\nExactly two images generated.');console.log('Run ID for validation: '+runId);console.log('Final images: '+outDir);
}
main().catch(e=>{console.error('\nGeneration failed:',e.message);process.exit(1);});
