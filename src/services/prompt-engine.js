function createPrompts(intel){
 if(!Array.isArray(intel.creatives)||intel.creatives.length!==2)throw new Error('Exactly two AI concepts are required.');
 return intel.creatives.map((c,i)=>({id:'creative-'+(i+1),name:c.name,creative:c,prompt:[
 'Create a photorealistic premium commercial advertising background photograph.',
 'Product: '+intel.productTitle+'. Target buyer: '+intel.audience+'. Marketing angle: '+c.angle+'.',
 'Scene: '+c.scene+'. Art direction: '+c.artDirection+'. Composition: '+c.composition+'. Palette: '+c.palette+'.',
 'Preserve clean negative space for the product image and typography to be added by software.',
 'Absolutely no text, letters, numbers, logos, watermarks, labels, signage, packaging, readable pages, screens, UI or pseudo-writing.',
 'Do not fabricate the product; exact Etsy listing image is composited later.',
 'Premium campaign photography, realistic materials, natural shadows, intentional art direction, portrait 4:5 framing.'
 ].join(' ')}));
}
module.exports={createPrompts};
