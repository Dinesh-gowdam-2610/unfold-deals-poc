const fs=require('fs'),path=require('path');
const {getEtsyListing,getManualListing}=require('./services/etsy-listing');
const {inferProduct}=require('./services/product-intelligence');
const {createPrompts}=require('./services/prompt-engine');
const {generateBackground}=require('./services/flux-engine');
const {compositeOne}=require('./services/canvas-compositor');

function args(){
 const values=process.argv.slice(2),options={};
 for(let i=0;i<values.length;i++){
  if(values[i].startsWith('--')){
   if(values[i+1]===undefined||values[i+1].startsWith('--'))throw Error('Missing value for '+values[i]);
   options[values[i].slice(2)]=values[++i];
  }
 }
 return options;
}

async function main(){
 const options=args();
 const manualMode=!options.url;
 if(manualMode&&(!options.title||!options['image-url'])){
  throw Error('Provide --url for Etsy API retrieval, or --title and --image-url for manual fallback.');
 }
 const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+require('crypto').randomBytes(3).toString('hex');
 const imagePath=path.resolve('storage/uploads/product-'+runId+'.img');
 const listing=manualMode
  ?await getManualListing({title:options.title,description:options.description||'',price:options.price||'',imageUrl:options['image-url']},imagePath)
  :await getEtsyListing(options.url,imagePath);
 const logoPath=options.logo?path.resolve(options.logo):null;
 if(logoPath&&!fs.existsSync(logoPath))throw Error('Logo image not found: '+logoPath);

 const intel=await inferProduct({...listing,brand:'Unfold Deals',logoPath});
 intel.price=listing.price||intel.price||'';
 intel.format=intel.format||'Digital download';
 const prompts=createPrompts(intel);
 if(!Array.isArray(prompts)||prompts.length!==2)throw Error('Prompt engine must return exactly two ad concepts.');

 const bgDir=path.resolve('storage/backgrounds',runId),outDir=path.resolve('storage/final',runId);
 fs.mkdirSync(bgDir,{recursive:true});fs.mkdirSync(outDir,{recursive:true});
 console.log('Run ID: '+runId);
 console.log('Listing source: '+(manualMode?'manual fallback':'Etsy API (key only)'));
 console.log('Product: '+intel.productTitle);
 console.log('Audience: '+intel.audience);
 console.log('Generating exactly two product-specific advertising creatives.');

 for(let i=0;i<2;i++){
  const item=prompts[i],bg=path.join(bgDir,item.id+'.jpg'),out=path.join(outDir,'unfold-deals-'+(i+1)+'.png');
  console.log('\n['+(i+1)+'/2] '+item.name);
  const result=await generateBackground(item.prompt,bg);
  console.log('FLUX background saved ('+result.bytes+' bytes).');
  await compositeOne(intel,item,bg,out,i);
  console.log('Final image saved: '+out);
 }
 fs.writeFileSync(path.join(outDir,'campaign-analysis.json'),JSON.stringify({
  source:manualMode?'manual':'etsy-api',listingId:listing.listingId||null,
  category:intel.category,audience:intel.audience,positioning:intel.positioning,creatives:intel.creatives
 },null,2));
 console.log('\nExactly two images generated.');
 console.log('Run ID for validation: '+runId);
 console.log('Final images: '+outDir);
}
main().catch(error=>{console.error('\nGeneration failed:',error.message);process.exit(1);});
