const fs = require('fs');
const path = require('path');
function decode(v){return String(v||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');}
function meta(html,key){
 for(const tag of html.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};
  for(const a of tag[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))attrs[a[1].toLowerCase()]=a[2]??a[3]??'';
  if((attrs.property||attrs.name||'').toLowerCase()===key.toLowerCase())return decode(attrs.content||'');
 }
 return '';
}
function getProductJsonLd(html){
 for(const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const v=JSON.parse(m[1]);const list=Array.isArray(v)?v:[v];for(const n of list){if(n['@type']==='Product')return n;if(Array.isArray(n['@graph'])){const p=n['@graph'].find(x=>x['@type']==='Product');if(p)return p;}}}catch{}
 }return {};
}
async function downloadImage(url,out){
 const u=new URL(url);if(u.protocol!=='https:'||!['i.etsystatic.com','etsystatic.com'].includes(u.hostname))throw new Error('Product image is not hosted on an approved Etsy image domain.');
 const r=await fetch(url,{signal:AbortSignal.timeout(30000)});const finalUrl=new URL(r.url);if(finalUrl.protocol!=='https:'||!['i.etsystatic.com','etsystatic.com'].includes(finalUrl.hostname))throw new Error('Product image redirected outside the approved Etsy image domain.');if(!r.ok)throw new Error('Could not download Etsy product image (HTTP '+r.status+').');
 if(!(r.headers.get('content-type')||'').startsWith('image/'))throw new Error('Etsy did not return an image.');
 const b=Buffer.from(await r.arrayBuffer());if(b.length<1000||b.length>12582912)throw new Error('Product image must be between 1 KB and 12 MB.');
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,b);return out;
}
async function getEtsyListing(value,imagePath){
 // Accept a raw URL or a Markdown link copied from a chat message.
 let input=String(value||'').trim();
 const markdown=input.match(/^\[[^\]]+\]\((https:\/\/[^\s)]+)\)$/i);
 if(markdown)input=markdown[1];
 let url;try{url=new URL(input);}catch{throw new Error('Enter a valid public Etsy listing URL (paste the URL itself, without surrounding text).');}
 // Etsy supports locale-prefixed listing paths such as /in-en/listing/123...
 const validListingPath=/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?listing\/\d+(?:\/|$)/i.test(url.pathname);
 if(url.protocol!=='https:'||!['etsy.com','www.etsy.com'].includes(url.hostname)||!validListingPath)throw new Error('Provide a public HTTPS Etsy listing URL in the form etsy.com/listing/... or etsy.com/in-en/listing/...');
 const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; UnfoldDeals/1.0)','Accept':'text/html'},redirect:'follow',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw new Error('Etsy listing could not be retrieved (HTTP '+r.status+'). Try later or use manual listing details.');
 const finalUrl=new URL(r.url);if(!['etsy.com','www.etsy.com'].includes(finalUrl.hostname))throw new Error('Etsy redirected outside Etsy; request stopped.');
 const html=await r.text();if(/captcha|robot check|verify you are human/i.test(html))throw new Error('Etsy presented an access check. This workflow will not bypass it; try later.');
 const p=getProductJsonLd(html);
 const title=p.name||meta(html,'og:title')||meta(html,'twitter:title');
 const description=p.description||meta(html,'og:description')||meta(html,'description');
 let img=Array.isArray(p.image)?(p.image[0]?.url||p.image[0]):(p.image?.url||p.image);
 img=img||meta(html,'og:image')||meta(html,'twitter:image');
 const offer=Array.isArray(p.offers)?p.offers[0]:p.offers;
 const price=offer?.price?(offer.priceCurrency||'')+' '+offer.price:'';
 if(!title||!img)throw new Error('The public Etsy page did not expose its title and main image. Provide listing details and an image manually.');
 await downloadImage(img,imagePath);
 return {title:decode(title).slice(0,240),description:decode(description).slice(0,5000),price,imagePath,listingUrl:url.toString()};
}
async function getManualListing({title,description='',price='',imageUrl},imagePath){
 const cleanTitle=String(title||'').trim();
 const cleanDescription=String(description||'').trim();
 const cleanPrice=String(price||'').trim();
 if(cleanTitle.length<3||cleanTitle.length>240)throw new Error('Manual product title is required (3–240 characters).');
 if(cleanDescription.length>5000)throw new Error('Manual product description must be 5,000 characters or fewer.');
 if(cleanPrice.length>100)throw new Error('Manual product price must be 100 characters or fewer.');
 if(!imageUrl)throw new Error('Manual mode requires a direct public product image URL.');
 await downloadImage(String(imageUrl).trim(),imagePath);
 return {title:cleanTitle,description:cleanDescription,price:cleanPrice,imagePath,listingUrl:'Manual product details'};
}
module.exports={getEtsyListing,getManualListing};
