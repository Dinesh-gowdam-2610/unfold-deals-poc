const fs = require('fs');
const path = require('path');
function decode(v){return String(v||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');}
function meta(html,key){
 const a=html.match(new RegExp('<meta[^>]+property=["\\\\']'+key+'["\\\\'][^>]+content=["\\\\']([^"\\\\']*)','i'));
 const b=html.match(new RegExp('<meta[^>]+content=["\\\\']([^"\\\\']*)["\\\\'][^>]+property=["\\\\']'+key+'["\\\\']','i'));
 const c=html.match(new RegExp('<meta[^>]+name=["\\\\']'+key+'["\\\\'][^>]+content=["\\\\']([^"\\\\']*)','i'));
 return decode((a&&a[1])||(b&&b[1])||(c&&c[1])||'');
}
function getProductJsonLd(html){
 for(const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const v=JSON.parse(m[1]);const list=Array.isArray(v)?v:[v];for(const n of list){if(n['@type']==='Product')return n;if(Array.isArray(n['@graph'])){const p=n['@graph'].find(x=>x['@type']==='Product');if(p)return p;}}}catch{}
 }return {};
}
async function downloadImage(url,out){
 const u=new URL(url);if(u.protocol!=='https:'||!['i.etsystatic.com','etsystatic.com'].includes(u.hostname))throw new Error('Product image is not hosted on an approved Etsy image domain.');
 const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error('Could not download Etsy product image (HTTP '+r.status+').');
 if(!(r.headers.get('content-type')||'').startsWith('image/'))throw new Error('Etsy did not return an image.');
 const b=Buffer.from(await r.arrayBuffer());if(b.length<1000||b.length>12582912)throw new Error('Product image must be between 1 KB and 12 MB.');
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,b);return out;
}
async function getEtsyListing(value,imagePath){
 let url;try{url=new URL(value);}catch{throw new Error('Enter a valid public Etsy listing URL.');}
 if(url.protocol!=='https:'||!['etsy.com','www.etsy.com'].includes(url.hostname)||!url.pathname.startsWith('/listing/'))throw new Error('Provide a public HTTPS Etsy listing URL in the form etsy.com/listing/...');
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
module.exports={getEtsyListing};
