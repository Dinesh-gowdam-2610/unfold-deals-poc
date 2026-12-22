const fs=require('fs');
function outputText(data){if(data.output_text)return data.output_text;for(const item of data.output||[])for(const part of item.content||[])if(part.type==='output_text'&&part.text)return part.text;throw new Error('OpenAI returned no analysis text.');}
async function inferProduct(product){
 const key=process.env.OPENAI_API_KEY;if(!key)throw new Error('OPENAI_API_KEY is missing.');
 const img=fs.readFileSync(product.imagePath);
 const mime=img.subarray(0,3).toString('hex')==='ffd8ff'?'image/jpeg':img.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'image/png':'image/webp';
 const rect={type:'array',items:{type:'number'},minItems:4,maxItems:4};
 const creative={type:'object',additionalProperties:false,required:['id','name','angle','headline','supportingCopy','scene','artDirection','composition','palette','layout'],properties:{
 id:{type:'string'},name:{type:'string'},angle:{type:'string'},headline:{type:'string'},supportingCopy:{type:'string'},scene:{type:'string'},artDirection:{type:'string'},composition:{type:'string'},palette:{type:'string'},
 layout:{type:'object',additionalProperties:false,required:['product','copy','price','benefits','darkOverlay'],properties:{product:rect,copy:rect,price:rect,benefits:rect,darkOverlay:{type:'number'}}}
 }};
 const schema={type:'object',additionalProperties:false,required:['category','audience','positioning','productTitle','shortDescription','keyBenefits','format','price','brand','creatives'],properties:{
 category:{type:'string'},audience:{type:'string'},positioning:{type:'string'},productTitle:{type:'string'},shortDescription:{type:'string'},keyBenefits:{type:'array',items:{type:'string'},maxItems:4},format:{type:'string'},price:{type:'string'},brand:{type:'string'},creatives:{type:'array',minItems:2,maxItems:2,items:creative}
 }};
 const prompt='Act as a senior advertising creative director. Analyse listing details AND product image. Identify the real product, its buyer, truthful benefits and visual cues. Create exactly TWO substantially different, product-specific ad concepts. No fixed template library. Scenes, art direction, lighting, palette, composition and marketing angle must fit the product; avoid generic desk scenes unless appropriate. Never invent features, file counts, guarantees, reviews, discounts or claims. Headlines should be truthful and under 8 words. Backgrounds must contain no lettering, text, numbers, logos, screens, UI or pseudo-writing; exact product screenshot and typography are composited later. Layout rectangles are normalized [x,y,width,height] in 0..1 on a 1200x1500 portrait canvas; keep within bounds and readable. Product area should be prominent. Listing: '+JSON.stringify({title:product.title,description:product.description,price:product.price,format:product.format||'Digital download',brand:'Unfold Deals'});
 const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',input:[{role:'user',content:[{type:'input_text',text:prompt},{type:'input_image',image_url:'data:'+mime+';base64,'+img.toString('base64')}]}],text:{format:{type:'json_schema',name:'unfold_deals_campaign',strict:true,schema}}}),signal:AbortSignal.timeout(90000)});
 if(!r.ok){const t=await r.text();throw new Error('OpenAI analysis failed ('+r.status+'): '+t.slice(0,1000));}
 const data=await r.json();let intel;try{intel=JSON.parse(outputText(data));}catch(e){throw new Error('Could not parse AI analysis: '+e.message);}
 if(!Array.isArray(intel.creatives)||intel.creatives.length!==2)throw new Error('AI must return exactly two creative concepts.');
 intel.imagePath=product.imagePath;intel.logoPath=product.logoPath||null;intel.brand='Unfold Deals';return intel;
}
module.exports={inferProduct};
