const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {inferProduct,parseJson,validateIntel}=require('../src/services/product-intelligence');

function sample(){
 const creative=(id,name)=>({id,name,angle:'Product-specific benefit',headline:'Plan with clarity',supportingCopy:'A practical digital toolkit',scene:'A refined editorial scene suited to the product',artDirection:'Premium commercial photography',composition:'Product weighted to the right with clear negative space',palette:'Warm neutral and deep teal',layout:{product:[0.5,0.2,0.4,0.6],copy:[0.05,0.1,0.4,0.3],price:[0.05,0.8,0.2,0.1],benefits:[0.05,0.5,0.3,0.2],darkOverlay:0.15}});
 return {category:'Digital planner',audience:'Digital planning buyers',positioning:'Practical planning toolkit',productTitle:'Sample Planner',shortDescription:'A digital planner',keyBenefits:['Organise tasks'],format:'Digital download',price:'USD 9.99',brand:'Unfold Deals',creatives:[creative('one','Editorial campaign'),creative('two','Lifestyle campaign')]};
}

async function main(){
 const originalFetch=global.fetch;
 const originalAccount=process.env.CLOUDFLARE_ACCOUNT_ID;
 const originalToken=process.env.CLOUDFLARE_API_TOKEN;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'unfold-ai-test-'));
 const imagePath=path.join(temp,'product.png');
 fs.writeFileSync(imagePath,Buffer.from('89504e470d0a1a0a','hex'));
 const calls=[];
 process.env.CLOUDFLARE_ACCOUNT_ID='test-account';
 process.env.CLOUDFLARE_API_TOKEN='test-token';
 global.fetch=async(url,options={})=>{
  calls.push({url:String(url),options});
  return {ok:true,status:200,json:async()=>({success:true,result:{response:JSON.stringify(sample())}})};
 };
 try{
  const result=await inferProduct({title:'Sample Planner',description:'A digital planner',price:'USD 9.99',imagePath});
  assert.equal(result.creatives.length,2);
  assert.equal(result.productTitle,'Sample Planner');
  assert.equal(result.imagePath,imagePath);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/api\.cloudflare\.com\/client\/v4\/accounts\/test-account\/ai\/run\/@cf\/meta\/llama-3\.2-11b-vision-instruct/);
  assert.equal(calls[0].options.headers.Authorization,'Bearer test-token');
  const sent=JSON.parse(calls[0].options.body);
  assert.equal(sent.messages[1].content[1].type,'image_url');
  assert.match(sent.messages[1].content[1].image_url.url,/^data:image\/png;base64,/);
  assert.equal(parseJson(' ```json\n{"ok":true}\n``` ').ok,true);
  assert.throws(()=>validateIntel({...sample(),creatives:sample().creatives.slice(0,1)}),/exactly two/);
  const withoutLayouts=sample();
  withoutLayouts.creatives.forEach(creative=>delete creative.layout);
  const normalized=validateIntel(withoutLayouts);
  assert.deepEqual(normalized.creatives[0].layout.product,[0.52,0.22,0.42,0.58]);
  assert.deepEqual(normalized.creatives[1].layout.product,[0.08,0.26,0.42,0.54]);
  assert.notDeepEqual(normalized.creatives[0].layout.product,normalized.creatives[1].layout.product);
  assert.equal(parseJson({ok:true}).ok,true);
  calls.length=0;
  global.fetch=async(url,options={})=>{
   calls.push({url:String(url),options});
   if(calls.length===1)return {ok:true,status:200,json:async()=>({success:true,result:{response:'I will analyse the listing and prepare two concepts.'}})};
   return {ok:true,status:200,json:async()=>({success:true,result:{response:sample()}})};
  };
  const recovered=await inferProduct({title:'Sample Planner',description:'A digital planner',price:'USD 9.99',imagePath});
  assert.equal(recovered.creatives.length,2);
  assert.equal(calls.length,2);
  assert.match(calls[1].url,/llama-3\\.3-70b-instruct-fp8-fast/);
  assert.deepEqual(JSON.parse(calls[1].options.body).response_format,{type:'json_object'});
  console.log('PASS: Non-JSON vision output recovers through structured JSON mode (mocked; no AI credits)');
  console.log('PASS: Cloudflare Workers AI product analysis (mocked; no network or AI credits)');
  console.log('PASS: Product image is sent to the vision model');
  console.log('PASS: Exactly two creative concepts are enforced');
  console.log('PASS: Missing model layout guidance receives two distinct safe layouts');
  console.log('PASS: JSON parsing and validation');
 }finally{
  global.fetch=originalFetch;
  if(originalAccount===undefined)delete process.env.CLOUDFLARE_ACCOUNT_ID;else process.env.CLOUDFLARE_ACCOUNT_ID=originalAccount;
  if(originalToken===undefined)delete process.env.CLOUDFLARE_API_TOKEN;else process.env.CLOUDFLARE_API_TOKEN=originalToken;
  fs.rmSync(temp,{recursive:true,force:true});
 }
}
main().catch(error=>{console.error('Product intelligence tests failed:',error);process.exit(1);});
