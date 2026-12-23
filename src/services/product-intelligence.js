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
 const cleaned=value.replace(/^```(?:json)?\\s*/i,'').replace(/\\s*```$/,'').trim();
 const start=cleaned.indexOf('{'),end=cleaned.lastIndexOf('}');
 if(start<0||end<=start)throw new Error('Cloudflare AI response did not contain a JSON object.');
 return JSON.parse(cleaned.slice(start,end+1));
}
function defaultLayout(index){
 if(index===0)return {product:[0.52,0.22,0.42,0.58],copy:[0.06,0.15,0.39,0.25],benefits:[0.06,0.58,0.38,0.18],price:[0.06,0.82,0.38,0.08],darkOverlay:0.25};
 return {product:[0.08,0.26,0.42,0.54],copy:[0.55,0.16,0.38,0.25],benefits:[0.55,0.55,0.36,0.18],price:[0.55,0.82,0.35,0.08],darkOverlay:0.3};
}

function validateIntel(intel){
 if(!intel||typeof intel!=='object')throw new Error('AI analysis must be a JSON object.');
 const required=['category','audience','positioning','productTitle','shortDescription','keyBenefits','format','price','brand','creatives'];
 for(const key of required)if(!(key in intel))throw new Error('AI analysis is missing: '+key);
 if(!Array.isArray(intel.keyBenefits)||!Array.isArray(intel.creatives)||intel.creatives.length!==2)
  throw new Error('AI must return keyBenefits and exactly two creative concepts.');
 for(const [index,c] of intel.creatives.entries()){
  if(!c||typeof c!=='object')throw new Error('Creative '+(index+1)+' must be an object.');
  for(const key of ['id','name','angle','headline','supportingCopy','scene','artDirection','composition','palette'])
   if(typeof c[key]!=='string'||!c[key].trim())throw new Error('Creative '+(index+1)+' is missing valid '+key+'.');
  // Some vision-model responses omit the nested layout object. Supply two distinct,
  // compositor-compatible placements rather than failing the entire campaign.
  if(!c.layout||typeof c.layout!=='object'||Array.isArray(c.layout))c.layout=defaultLayout(index);
  const fallback=defaultLayout(index);
  for(const key of ['product','copy','price','benefits']){
   const box=c.layout[key];
   if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box.some(n=>n<0||n>1)||box[2]<=0||box[3]<=0)c.layout[key]=fallback[key];
  }
  if(!Number.isFinite(c.layout.darkOverlay)||c.layout.darkOverlay<0||c.layout.darkOverlay>1)c.layout.darkOverlay=fallback.darkOverlay;
 }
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
  intel=validateIntel(parseJson(firstOutput));
 }catch(firstError){
  // The vision model occasionally answers in prose instead of JSON. Recover using
  // a text model with Workers AI JSON mode; this endpoint/model supports JSON mode.
  if(!/did not contain a JSON object|did not contain text or a JSON object/i.test(firstError.message))
   throw new Error('Could not validate Cloudflare product analysis: '+firstError.message);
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
  ].join('\\n');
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
  try{intel=validateIntel(parseJson(extractModelText(repairData)));}
  catch(repairError){throw new Error('Could not validate Cloudflare product analysis after JSON recovery: '+repairError.message);}
 }
 intel.imagePath=product.imagePath;
 intel.logoPath=product.logoPath||null;
 intel.brand='Unfold Deals';
 return intel;
}

module.exports={inferProduct,extractModelText,parseJson,validateIntel};
