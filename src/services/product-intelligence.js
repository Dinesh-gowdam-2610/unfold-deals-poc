const fs=require('fs');

function extractModelText(data){
 const candidates=[
  data&&data.result&&data.result.response,
  data&&data.response,
  data&&data.result&&data.result.output_text,
  data&&data.output_text
 ];
 for(const value of candidates)if(typeof value==='string'&&value.trim())return value.trim();
 throw new Error('Cloudflare Workers AI returned no text response.');
}

function parseJson(text){
 const cleaned=text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
 const start=cleaned.indexOf('{'),end=cleaned.lastIndexOf('}');
 if(start<0||end<=start)throw new Error('Cloudflare AI response did not contain a JSON object.');
 return JSON.parse(cleaned.slice(start,end+1));
}

function validateIntel(intel){
 if(!intel||typeof intel!=='object')throw new Error('AI analysis must be a JSON object.');
 const required=['category','audience','positioning','productTitle','shortDescription','keyBenefits','format','price','brand','creatives'];
 for(const key of required)if(!(key in intel))throw new Error('AI analysis is missing: '+key);
 if(!Array.isArray(intel.keyBenefits)||!Array.isArray(intel.creatives)||intel.creatives.length!==2)
  throw new Error('AI must return keyBenefits and exactly two creative concepts.');
 for(const [index,c] of intel.creatives.entries()){
  for(const key of ['id','name','angle','headline','supportingCopy','scene','artDirection','composition','palette','layout'])
   if(typeof c[key]!=='string'&&key!=='layout')throw new Error('Creative '+(index+1)+' is missing valid '+key+'.');
  if(!c.layout||typeof c.layout!=='object')throw new Error('Creative '+(index+1)+' is missing layout guidance.');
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
  'Each layout must contain product, copy, price, benefits as normalized [x,y,width,height] arrays between 0 and 1, plus darkOverlay as a number between 0 and 1.',
  'Scenes, art direction, lighting, palette, composition and marketing angle must fit this particular product. Avoid generic desk scenes unless appropriate.',
  'Never invent features, file counts, guarantees, reviews, discounts or claims. Headlines must be truthful and under 8 words.',
  'The generated background will contain no text, letters, numbers, logos, screens, UI or pseudo-writing; exact product screenshot and typography are composited later.',
  'Required JSON keys: category, audience, positioning, productTitle, shortDescription, keyBenefits (array), format, price, brand, creatives (array of exactly two objects).',
  'Listing facts: '+JSON.stringify({title:product.title,description:product.description,price:product.price,format:product.format||'Digital download',brand:'Unfold Deals'})
 ].join('\n');
 const url='https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(accountId)+'/ai/run/'+encodeURIComponent(model);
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
 try{intel=validateIntel(parseJson(extractModelText(data)));}
 catch(error){throw new Error('Could not validate Cloudflare product analysis: '+error.message);}
 intel.imagePath=product.imagePath;
 intel.logoPath=product.logoPath||null;
 intel.brand='Unfold Deals';
 return intel;
}

module.exports={inferProduct,extractModelText,parseJson,validateIntel};
