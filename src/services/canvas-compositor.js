const fs=require('fs'),path=require('path');
const {createCanvas,loadImage}=require('canvas');
const W=1200,H=1500;
const C={white:'#FFFFFF',ink:'#102033',green:'#10B981',cream:'#F7F5EF'};
function rounded(ctx,x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function cover(ctx,img){const s=Math.max(W/img.width,H/img.height),w=img.width*s,h=img.height*s;ctx.drawImage(img,(W-w)/2,(H-h)/2,w,h);}
function contain(ctx,img,x,y,w,h,pad=12){const s=Math.min((w-pad*2)/img.width,(h-pad*2)/img.height),dw=img.width*s,dh=img.height*s;ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
function fitProductFrame(box,imgWidth,imgHeight,padding=16){
 const [x,y,maxW,maxH]=box,aspect=imgWidth/imgHeight;
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Product image has invalid dimensions.');
 const scale=Math.min((maxW-padding*2)/imgWidth,(maxH-padding*2)/imgHeight);
 const w=imgWidth*scale+padding*2,h=imgHeight*scale+padding*2;
 return {x:x+(maxW-w)/2,y:y+(maxH-h)/2,w,h,padding};
}
function wrapText(ctx,text,maxWidth,font){
 ctx.font=font;const words=String(text||'').trim().split(/\s+/).filter(Boolean),lines=[];let line='';
 for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}
 if(line)lines.push(line);return lines;
}
function fitText(ctx,text,x,y,maxWidth,maxHeight,options={}){
 const {size=32,minSize=17,maxSize=size,color=C.white,weight='600',lineHeight=1.2,family='Arial',align='left'}=options;
 let chosen=size,lines=[];
 while(chosen>=minSize){const font=weight+' '+chosen+'px '+family;lines=wrapText(ctx,text,maxWidth,font);if(lines.length*chosen*lineHeight<=maxHeight)break;chosen-=1;}
 if(lines.length*chosen*lineHeight>maxHeight)throw Error('Text cannot fit safely in assigned ad layout: '+String(text).slice(0,80));
 ctx.save();ctx.fillStyle=color;ctx.font=weight+' '+chosen+'px '+family;ctx.textAlign=align;
 lines.forEach((line,i)=>ctx.fillText(line,x,y+i*chosen*lineHeight));ctx.restore();
 return {lines,fontSize:chosen,height:lines.length*chosen*lineHeight,bottom:y+lines.length*chosen*lineHeight};
}
function drawLogo(ctx,logo){
 if(!logo)return;
 const scale=Math.min(136/logo.width,132/logo.height),w=logo.width*scale,h=logo.height*scale,x=(W-w)/2,y=24;
 ctx.save();ctx.shadowColor='rgba(0,0,0,.2)';ctx.shadowBlur=16;ctx.shadowOffsetY=4;ctx.drawImage(logo,x,y,w,h);ctx.restore();
}
function drawProduct(ctx,product,box){
 const frame=fitProductFrame(box,product.width,product.height,18),{x,y,w,h,padding}=frame;
 ctx.save();ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=26;ctx.shadowOffsetY=10;
 rounded(ctx,x,y,w,h,20,'#FFFDF8');ctx.restore();
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,20);ctx.clip();contain(ctx,product,x,y,w,h,padding);ctx.restore();
 ctx.strokeStyle='rgba(16,32,51,.1)';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(x,y,w,h,20);ctx.stroke();
 return frame;
}
function drawBenefits(ctx,benefits,x,y,width,maxHeight,fontSize=22){
 const items=(Array.isArray(benefits)?benefits:[]).filter(v=>typeof v==='string'&&v.trim()).slice(0,3);
 if(!items.length)return y;
 let yy=y;
 for(const item of items){
  ctx.fillStyle=C.green;ctx.beginPath();ctx.arc(x+6,yy-8,6,0,Math.PI*2);ctx.fill();
  const fit=fitText(ctx,item,x+26,yy,width-26,maxHeight-(yy-y),{size:fontSize,minSize:17,maxSize:fontSize,color:C.white,weight:'600',lineHeight:1.18});
  yy=fit.bottom+18;
 }
 return yy;
}
function drawPrice(ctx,price,format,x,y,width){
 rounded(ctx,x,y,width,112,18,'rgba(5,15,29,.88)');
 fitText(ctx,price||'Digital download',x+22,y+45,width-44,40,{size:38,minSize:22,color:C.green,weight:'700',lineHeight:1});
 fitText(ctx,(format||'DIGITAL DOWNLOAD').toUpperCase()+'  •  INSTANT ACCESS',x+22,y+78,width-44,22,{size:16,minSize:12,color:C.white,weight:'600',lineHeight:1});
}
function drawCreativeOne(ctx,intel,item,product){
 // Composition A: editorial hero. Product gets the visual centre; copy and benefits occupy separate bands.
 fitText(ctx,item.creative.headline,80,220,1040,150,{size:62,minSize:42,color:C.white,weight:'700',lineHeight:1.08});
 fitText(ctx,intel.productTitle,80,390,1040,58,{size:34,minSize:24,color:'#F5F7FA',weight:'700',lineHeight:1.1});
 drawProduct(ctx,product,[190,485,820,565]);
 rounded(ctx,56,1110,1088,310,24,'rgba(5,15,29,.88)');
 fitText(ctx,item.creative.supportingCopy,92,1170,1016,58,{size:25,minSize:18,color:'#E8EDF2',weight:'500',lineHeight:1.15});
 drawBenefits(ctx,intel.keyBenefits,96,1250,700,190,20);
 drawPrice(ctx,intel.price,intel.format,820,1250,280);
}
function drawCreativeTwo(ctx,intel,item,product){
 // Composition B: split editorial layout. Product left; concise campaign copy and price right.
 rounded(ctx,56,250,1088,1060,28,'rgba(5,15,29,.42)');
 drawProduct(ctx,product,[76,510,650,540]);
 fitText(ctx,item.creative.headline,760,345,360,210,{size:48,minSize:32,color:C.white,weight:'700',lineHeight:1.08});
 fitText(ctx,intel.productTitle,760,585,360,125,{size:28,minSize:21,color:'#F5F7FA',weight:'700',lineHeight:1.15});
 fitText(ctx,item.creative.supportingCopy,760,735,360,130,{size:21,minSize:17,color:'#E8EDF2',weight:'500',lineHeight:1.18});
 drawBenefits(ctx,intel.keyBenefits,770,900,340,260,18);
 drawPrice(ctx,intel.price,intel.format,760,1160,360);
}
async function compositeOne(intel,item,bgPath,outPath,index=0){
 const bg=await loadImage(bgPath),productPath=path.resolve(intel.imagePath);
 if(!fs.existsSync(productPath))throw Error('Product image not found: '+productPath);
 const product=await loadImage(productPath),canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
 cover(ctx,bg);
 // Keep the generated scene visible. Legibility comes from local panels, not a full-canvas dark wash.
 ctx.fillStyle='rgba(5,15,29,.16)';ctx.fillRect(0,0,W,H);
 const logoPath=intel.logoPath?path.resolve(intel.logoPath):null;
 const logo=logoPath&&fs.existsSync(logoPath)?await loadImage(logoPath):null;
 drawLogo(ctx,logo);
 if(index===0)drawCreativeOne(ctx,intel,item,product);else drawCreativeTwo(ctx,intel,item,product);
 fs.mkdirSync(path.dirname(outPath),{recursive:true});fs.writeFileSync(outPath,canvas.toBuffer('image/png'));return outPath;
}
module.exports={compositeOne,fitProductFrame,wrapText,fitText};
