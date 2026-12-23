const fs=require('fs');

function extractModelText(data){
 const candidates=[
  data&&data.result&&data.result.response,
  data&&data.response,
  data&&data.result&&data.result.output_text,
  data&&data.output_text
 ];
 for(const value of candidates){
  if(typeof value==='string'&&value.trim())return value.trim();
  if(value&&typeof value==='object')return value;
 }
 throw new Error('Cloudflare Workers AI returned no text response.');
}

function parseJson(value){
 if(value&&typeof value==='object'&&!Array.isArray(value))return value;
 if(typeof value!=='string')throw new Error('Cloudflare AI response did not contain text or a JSON object.');
 const cleaned=value.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
 const start=cleaned.indexOf('{'),end=cleaned.lastIndexOf('}');
 if(start<0||end<=start)throw new Error('Cloudflare AI response did not contain a JSON object.');
 return JSON.parse(cleaned.slice(start,end+1));
}
function defaultLayout(index){
 if(index===0)return {product:[0.52,0.22,0.42,0.58],copy:[0.06,0.15,0.39,0.25],benefits:[0.06,0.58,0.38,0.18],price:[0.06,0.82,0.38,0.08],darkOverlay:0.25};
 return {product:[0.08,0.26,0.42,0.54],copy:[0.55,0.16,0.38,0.25],benefits:[0.55,0.55,0.36,0.18],price:[0.55,0.82,0.35,0.08],darkOverlay:0.3};
}

function textOr(value,fallback){
 return typeof value==='string'&&value.trim()?value.trim():fallback;
}
function fallbackCreative(index,intel){
 const title=textOr(intel.productTitle,'This digital product');
 const description=textOr(intel.shortDescription,'A practical product designed for everyday use.');
 const category=textOr(intel.category,'digital product');
 return {
  id:'creative-'+(index+1),
  name:'Product campaign concept '+(index+1),
  angle:index===0?'Product value and key benefit':'Product use case and buyer appeal',
  headline:title,
  supportingCopy:description,
  scene:'A premium, product-appropriate commercial scene for '+category+', styled around the actual listing image.',
  artDirection:'Photorealistic premium commercial photography with natural materials and controlled studio lighting.',
  composition:'Keep the exact listing image prominent, with uncluttered negative space for readable campaign copy.',
  palette:'A restrained palette sampled conceptually from the actual product image.',
  layout:defaultLayout(index)
 };
}
function validateIntel(intel,product={}){
 if(!intel||typeof intel!=='object'||Array.isArray(intel))throw new Error('AI analysis must be a JSON object.');
 // Treat model output as untrusted/incomplete data. Listing facts remain the source
 // of truth and deterministic defaults complete optional creative metadata.
 intel.category=textOr(intel.category,'Digital product');
 intel.audience=textOr(intel.audience,'People interested in '+intel.category.toLowerCase());
 intel.positioning=textOr(intel.positioning,'A useful, product-specific digital resource');
 intel.productTitle=textOr(intel.productTitle,product.title||'Digital product');
 intel.shortDescription=textOr(intel.shortDescription,product.description||intel.productTitle);
 intel.keyBenefits=Array.isArray(intel.keyBenefits)?intel.keyBenefits.filter(v=>typeof v==='string'&&v.trim()).slice(0,5):[];
 intel.format=textOr(intel.format,product.format||'Digital download');
 intel.price=textOr(intel.price,product.price||'');
 intel.brand='Unfold Deals';
 const source=Array.isArray(intel.creatives)?intel.creatives:[];
 intel.creatives=source.slice(0,2);
 while(intel.creatives.length<2)intel.creatives.push(fallbackCreative(intel.creatives.length,intel));
 intel.creatives=intel.creatives.map((raw,index)=>{
  const c=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const fallback=fallbackCreative(index,intel);
  for(const key of ['id','name','angle','headline','supportingCopy','scene','artDirection','composition','palette'])
   c[key]=textOr(c[key],fallback[key]);
  // Always provide compositor-safe, distinct layouts, even when the model omits
  // individual fields or returns malformed coordinates.
  if(!c.layout||typeof c.layout!=='object'||Array.isArray(c.layout))c.layout=defaultLayout(index);
  const layoutFallback=defaultLayout(index);
  for(const key of ['product','copy','price','benefits']){
   const box=c.layout[key];
   if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box.some(n=>n<0||n>1)||box[2]<=0||box[3]<=0)c.layout[key]=layoutFallback[key];
  }
  if(!Number.isFinite(c.layout.darkOverlay)||c.layout.darkOverlay<0||c.layout.darkOverlay>1)c.layout.darkOverlay=layoutFallback.darkOverlay;
  return c;
 });
 return intel;
}

async function inferProduct(product){
 const accountId=process.env.CLOUDFLARE_ACCOUNT_ID;
 const token=process.env.CLOUDFLARE_API_TOKEN;
 if(!accountId||!token)throw new Error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required for product analysis.');
 const model=process.env.CLOUDFLARE_VISION_MODEL||'@cf/meta/llama-3.2-11b-vision-instruct';
 const img=fs.readFileSync(product.imagePath);
 const mime=img.subarray(0,3).toString('hex')==='ffd8ff'?'image/jpeg':img.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'image/png':'image/webp';
 const imageUrl='data:'+mime+';base64,'+img.toString('base64');
 const prompt=[
  'You are a senior ecommerce advertising creative director. Analyse the Etsy listing facts AND the supplied actual product image.',
  'Identify the real product, buyer, truthful benefits, product format and visual cues. Do not infer unsupported features from the image.',
  'Return ONLY one valid JSON object. Do not use Markdown fences or commentary.',
  'Create exactly TWO substantially different, product-specific advertising concepts. Do not use a fixed template library.',
  'For each concept provide id, name, angle, headline, supportingCopy, scene, artDirection, composition, palette, and layout.',
  'For each creative, layout MUST be an object with product, copy, price and benefits. Each is a normalized [x,y,width,height] array, all four numbers between 0 and 1; darkOverlay is a number between 0 and 1.',
  'Use this exact layout shape in BOTH creative objects: "layout":{"product":[0.52,0.22,0.42,0.58],"copy":[0.06,0.15,0.39,0.25],"price":[0.06,0.82,0.38,0.08],"benefits":[0.06,0.58,0.38,0.18],"darkOverlay":0.25}. Adapt the coordinates for the scene and vary the placement between the two concepts.',
  'Do not omit layout. Do not replace it with a prose description.',
  'Scenes, art direction, lighting, palette, composition and marketing angle must fit this particular product. Avoid generic desk scenes unless appropriate.',
  'Never invent features, file counts, guarantees, reviews, discounts or claims. Headlines must be truthful and under 8 words.',
  'The generated background will contain no text, letters, numbers, logos, screens, UI or pseudo-writing; exact product screenshot and typography are composited later.',
  'Required JSON keys: category, audience, positioning, productTitle, shortDescription, keyBenefits (array), format, price, brand, creatives (array of exactly two objects).',
  'Listing facts: '+JSON.stringify({title:product.title,description:product.description,price:product.price,format:product.format||'Digital download',brand:'Unfold Deals'})
 ].join('\n');
 const url='https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(accountId)+'/ai/run/'+model;
 const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({
  messages:[{role:'system',content:'You produce precise, valid JSON for ecommerce advertising workflows.'},{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:imageUrl}}]}],
  max_tokens:3500,temperature:0.7
 }),signal:AbortSignal.timeout(90000)});
 if(!response.ok){
  const body=await response.text();
  throw new Error('Cloudflare product analysis failed ('+response.status+'): '+body.slice(0,1000));
 }
 const data=await response.json();
 if(data&&data.success===false)throw new Error('Cloudflare product analysis failed: '+JSON.stringify(data.errors||data.messages||[]).slice(0,1000));
 let intel;
 const firstOutput=extractModelText(data);
 try{
  intel=validateIntel(parseJson(firstOutput),product);
 }catch(firstError){
  // The vision model occasionally answers in prose instead of JSON. Recover using
  // a text model with Workers AI JSON mode; this endpoint/model supports JSON mode.
  const repairModel=process.env.CLOUDFLARE_JSON_MODEL||'@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  const repairUrl='https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(accountId)+'/ai/run/'+repairModel;
  const repairPrompt=[
   'Convert the supplied product analysis into exactly one valid JSON object for an ecommerce advertising workflow.',
   'Return the required keys category, audience, positioning, productTitle, shortDescription, keyBenefits (array), format, price, brand, creatives (array of exactly two objects).',
   'Each creative must include id, name, angle, headline, supportingCopy, scene, artDirection, composition, palette, and layout.',
   'Each layout must contain product, copy, price, benefits as normalized [x,y,width,height] arrays and darkOverlay between 0 and 1.',
   'Preserve factual details. Do not invent product features, file counts, reviews, discounts, guarantees, or claims.',
   'If the supplied analysis is unusable, create conservative concepts using only the listing facts. Keep the two concepts distinct.',
   'Listing facts: '+JSON.stringify({title:product.title,description:product.description,price:product.price,format:product.format||'Digital download',brand:'Unfold Deals'}),
   'Initial vision-model output: '+(typeof firstOutput==='string'?firstOutput:JSON.stringify(firstOutput))
  ].join('\n');
  const repairResponse=await fetch(repairUrl,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({
   messages:[{role:'system',content:'Return only a valid JSON object. Follow the requested structure exactly.'},{role:'user',content:repairPrompt}],
   response_format:{type:'json_object'},max_tokens:3500,temperature:0.2
  }),signal:AbortSignal.timeout(90000)});
  if(!repairResponse.ok){
   const body=await repairResponse.text();
   throw new Error('Cloudflare JSON recovery failed ('+repairResponse.status+'): '+body.slice(0,1000));
  }
  const repairData=await repairResponse.json();
  if(repairData&&repairData.success===false)
   throw new Error('Cloudflare JSON recovery failed: '+JSON.stringify(repairData.errors||repairData.messages||[]).slice(0,1000));
  try{intel=validateIntel(parseJson(extractModelText(repairData)),product);}
  catch(repairError){throw new Error('Could not validate Cloudflare product analysis after JSON recovery: '+repairError.message);}
 }
 intel.imagePath=product.imagePath;
 intel.logoPath=product.logoPath||null;
 intel.brand='Unfold Deals';
 return intel;
}

module.exports={inferProduct,extractModelText,parseJson,validateIntel};
