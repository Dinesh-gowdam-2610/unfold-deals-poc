const fs=require('fs'),path=require('path');
const {createCanvas,loadImage}=require('canvas');
const W=1200,H=1500,M=64;
const C={white:'#FFFFFF',ink:'#102033',green:'#10B981',cream:'#F7F5EF'};
function rect(v,fallback){
 if(!Array.isArray(v)||v.length!==4||!v.every(Number.isFinite))return fallback;
 let [x,y,w,h]=v.map(n=>Math.max(0,Math.min(1,n)));
 if(w<.05||h<.035)return fallback;
 x=Math.min(x,1-w);y=Math.min(y,1-h);
 return [x*W,y*H,w*W,h*H];
}
function rounded(ctx,x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function cover(ctx,img){const s=Math.max(W/img.width,H/img.height),w=img.width*s,h=img.height*s;ctx.drawImage(img,(W-w)/2,(H-h)/2,w,h);}
function contain(ctx,img,x,y,w,h,pad=8){const s=Math.min((w-pad*2)/img.width,(h-pad*2)/img.height),dw=img.width*s,dh=img.height*s;ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
function fitProductFrame(box,imgWidth,imgHeight,padding=16){
 const [x,y,maxW,maxH]=box,aspect=imgWidth/imgHeight;
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Product image has invalid dimensions.');
 const frameW=Math.min(maxW,maxH*aspect),frameH=frameW/aspect;
 const frameX=x+(maxW-frameW)/2,frameY=y+(maxH-frameH)/2;
 return {x:frameX,y:frameY,w:frameW,h:frameH,padding};
}
function lines(ctx,text,x,y,w,size,color,weight='400',maxLines=3,lineHeight=1.22,family='Arial'){
 const words=String(text||'').trim().split(/\s+/).filter(Boolean);if(!words.length)return y;
 let current='',out=[];ctx.font=weight+' '+size+'px '+family;
 for(const word of words){const next=current?current+' '+word:word;if(ctx.measureText(next).width>w&&current){out.push(current);current=word;}else current=next;}
 if(current)out.push(current);
 if(out.length>maxLines){out=out.slice(0,maxLines);let last=out[maxLines-1];while(last.length&&ctx.measureText(last+'…').width>w)last=last.slice(0,-1);out[maxLines-1]=last.trim()+'…';}
 ctx.fillStyle=color;ctx.font=weight+' '+size+'px '+family;out.forEach((t,i)=>ctx.fillText(t,x,y+i*size*lineHeight));return y+out.length*size*lineHeight;
}
function drawLogo(ctx,logo){
 if(logo){
  const scale=Math.min(142/logo.width,148/logo.height);
  const w=logo.width*scale,h=logo.height*scale;
  const x=(W-w)/2,y=28;
  ctx.save();ctx.shadowColor='rgba(0,0,0,.18)';ctx.shadowBlur=18;ctx.shadowOffsetY=5;
  ctx.drawImage(logo,x,y,w,h);ctx.restore();
 }else{
  ctx.fillStyle=C.green;ctx.fillRect(M,48,6,34);ctx.fillStyle=C.white;
  ctx.font='700 22px Arial';ctx.fillText('UNFOLD DEALS',M+18,74);
 }
}
async function compositeOne(intel,item,bgPath,outPath){
 const bg=await loadImage(bgPath),productPath=path.resolve(intel.imagePath);
 if(!fs.existsSync(productPath))throw Error('Product image not found: '+productPath);
 const product=await loadImage(productPath),canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
 cover(ctx,bg);
 const c=item.creative||{},l=c.layout||{};
 const productBox=rect(l.product,[610,360,510,650]);
 const copyBox=rect(l.copy,[72,180,500,300]);
 const priceBox=rect(l.price,[72,1260,460,100]);
 const benefitBox=rect(l.benefits,[72,900,490,220]);
 const overlay=Math.max(.12,Math.min(.78,Number(l.darkOverlay)||.28));
 ctx.fillStyle='rgba(5,15,29,'+overlay+')';ctx.fillRect(0,0,W,H);
 const logoPath=intel.logoPath?path.resolve(intel.logoPath):null;
 const logo=logoPath&&fs.existsSync(logoPath)?await loadImage(logoPath):null;
 drawLogo(ctx,logo);
 const frame=fitProductFrame(productBox,product.width,product.height,16);
 const {x:px,y:py,w:pw,h:ph,padding}=frame;
 // Size the product card to the source artwork's real aspect ratio. A fixed portrait
 // card around a landscape Etsy preview creates large, empty white bands.
 ctx.save();ctx.shadowColor='rgba(0,0,0,.24)';ctx.shadowBlur=28;ctx.shadowOffsetY=10;
 rounded(ctx,px,py,pw,ph,20,'#FFFDF8');ctx.restore();
 ctx.save();ctx.beginPath();ctx.roundRect(px,py,pw,ph,20);ctx.clip();
 contain(ctx,product,px,py,pw,ph,padding);
 ctx.restore();
 ctx.strokeStyle='rgba(16,32,51,.08)';ctx.lineWidth=2;
 ctx.beginPath();ctx.roundRect(px,py,pw,ph,20);ctx.stroke();
 const [cx,cy,cw,ch]=copyBox;
 rounded(ctx,cx-14,cy-55,cw+28,ch+65,18,'rgba(5,15,29,.62)');
 let titleY=cy;
 if(c.headline){titleY=lines(ctx,c.headline,cx,cy,cw,Math.min(58,Math.max(34,Math.floor(ch*.22))),C.white,'700',3,1.12,'Arial')+12;}
 lines(ctx,intel.productTitle,cx,titleY,cw,Math.min(32,Math.max(22,Math.floor(ch*.12))),'#F5F7FA','700',3,1.18,'Arial');
 const supportY=titleY+Math.min(32,Math.max(22,Math.floor(ch*.12)))*3.2;
 if(c.supportingCopy)lines(ctx,c.supportingCopy,cx,supportY,cw,18,'#E5EAF0','400',3,1.2,'Arial');
 const [bx,by,bw,bh]=benefitBox;
 if(Array.isArray(intel.keyBenefits)&&intel.keyBenefits.length){
  rounded(ctx,bx-12,by-32,bw+24,bh+28,16,'rgba(5,15,29,.66)');
  let yy=by;for(const benefit of intel.keyBenefits.slice(0,3)){ctx.fillStyle=C.green;ctx.beginPath();ctx.arc(bx+5,yy-7,5,0,Math.PI*2);ctx.fill();yy=lines(ctx,benefit,bx+22,yy,bw-22,19,C.white,'600',2,1.15)+12;if(yy>by+bh)break;}
 }
 const [qx,qy,qw,qh]=priceBox;
 rounded(ctx,qx-12,qy-48,qw+24,qh,16,'rgba(5,15,29,.82)');
 const price=String(intel.price||'Digital download');
 let size=Math.min(54,Math.max(26,Math.floor(qh*.48)));ctx.font='700 '+size+'px Arial';while(ctx.measureText(price).width>qw&&size>18){size-=2;ctx.font='700 '+size+'px Arial';}
 ctx.fillStyle=C.green;ctx.fillText(price,qx,qy+size*.72);
 ctx.fillStyle=C.white;ctx.font='600 15px Arial';ctx.fillText((intel.format||'DIGITAL DOWNLOAD').toUpperCase()+'  •  INSTANT ACCESS',qx,qy+size*.72+28);
 fs.mkdirSync(path.dirname(outPath),{recursive:true});fs.writeFileSync(outPath,canvas.toBuffer('image/png'));return outPath;
}
module.exports={compositeOne,fitProductFrame};
