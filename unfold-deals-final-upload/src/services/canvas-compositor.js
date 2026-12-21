const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('canvas');

const W = 1200, H = 1500;
const M = 76;
const NAVY = '#0B1F3A';
const DEEP = '#07172C';
const GREEN = '#10B981';
const WHITE = '#FFFFFF';
const CREAM = '#F7F5EF';
const INK = '#172B40';
const GOLD = '#D8B77A';

function rounded(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function cover(ctx, img) {
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W-w)/2, (H-h)/2, w, h);
}
function fit(ctx, text, maxWidth, start, min=28, weight='700', family='Arial') {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}
function wrapped(ctx, text, x, y, width, lineHeight, size, color, weight='400', family='Arial', maxLines=4) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  let line = '', row = 0, cy = y;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > width && line) {
      if (row >= maxLines - 1) {
        let last = line;
        while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
        ctx.fillText(`${last.trim()}…`, x, cy);
        return cy + lineHeight;
      }
      ctx.fillText(line, x, cy);
      line = word; cy += lineHeight; row++;
    } else line = candidate;
  }
  if (line && row < maxLines) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}
function brand(ctx, logo, dark=false) {
  if (logo) {
    const s = Math.min(190/logo.width, 58/logo.height);
    ctx.drawImage(logo, M, 48, logo.width*s, logo.height*s);
  } else {
    ctx.fillStyle = GREEN; ctx.fillRect(M, 52, 6, 34);
    ctx.fillStyle = dark ? NAVY : WHITE;
    ctx.font = '700 23px Arial'; ctx.fillText('UNFOLD DEALS', M+19, 78);
  }
}
function productCard(ctx, img, x, y, w, h, pad=18) {
  ctx.save(); ctx.shadowColor='rgba(0,0,0,.28)'; ctx.shadowBlur=32; ctx.shadowOffsetY=15;
  rounded(ctx,x,y,w,h,22,WHITE); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.roundRect(x,y,w,h,22); ctx.clip();
  ctx.fillStyle=WHITE; ctx.fillRect(x,y,w,h);
  const s=Math.min((w-2*pad)/img.width,(h-2*pad)/img.height);
  const dw=img.width*s, dh=img.height*s;
  ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  ctx.restore();
}
function price(ctx, value, x, y, size=52) {
  ctx.fillStyle=GREEN; ctx.font=`700 ${size}px Arial`;
  ctx.fillText(value || 'Digital Download',x,y);
}
function headline(ctx, text, x, y, width, size=58, color=WHITE) {
  const s=fit(ctx,text,width,size,34);
  ctx.font=`700 ${s}px Arial`; ctx.fillStyle=color; ctx.fillText(text,x,y);
}

function campaignHeadline(intel) {
  const headlines = {
    'planner-workbook': 'PLAN YOUR NEXT BIG MOVE',
    'wall-art': 'GIVE YOUR SPACE A NEW PERSPECTIVE',
    'coloring-book': 'MAKE ROOM TO UNWIND',
    'party-printable': 'MAKE EVERY CELEBRATION PERSONAL',
    'digital-template': 'BRING YOUR IDEAS TO LIFE',
    'digital-product': 'A BETTER WAY TO GET STARTED'
  };
  return headlines[intel.category] || headlines['digital-product'];
}

function drawBenefits(ctx, intel, x, y, width, color=WHITE, limit=2) {
  const benefits = (intel.keyBenefits || []).slice(0, limit);
  ctx.textAlign = 'left';
  benefits.forEach((benefit, i) => {
    const rowY = y + i * 43;
    ctx.fillStyle = GREEN;
    ctx.font = '700 18px Arial';
    ctx.fillText('•', x, rowY);
    wrapped(ctx, benefit, x + 22, rowY, width - 22, 21, 15, color, '600', 'Arial', 1);
  });
}

function wash(ctx, a=.24) {
  ctx.fillStyle=`rgba(4,15,29,${a})`; ctx.fillRect(0,0,W,H);
}
function footer(ctx, intel, x=M, y=1370, width=W-2*M, dark=true) {
  rounded(ctx,x,y-122,width,142,18,dark?'rgba(7,23,44,.94)':CREAM);
  price(ctx,intel.price,x+28,y-48,48);
  ctx.fillStyle=dark?WHITE:INK; ctx.font='600 17px Arial';
  ctx.fillText(`${intel.format || 'Digital download'}  •  INSTANT ACCESS`,x+30,y-12);
}
function drawHero(ctx,img,intel,logo) {
  wash(ctx,.28); brand(ctx,logo);
  ctx.fillStyle=GREEN; ctx.font='700 16px Arial'; ctx.fillText(campaignHeadline(intel),M,175);
  headline(ctx,campaignHeadline(intel),M,265,W-2*M,55);
  wrapped(ctx,intel.shortDescription || intel.productTitle,M,320,W-2*M,32,21,WHITE,'400','Arial',2);
  productCard(ctx,img,145,500,910,650,22);
  footer(ctx,intel,M,1380,W-2*M,true);
}
function drawEditorial(ctx,img,intel,logo) {
  ctx.fillStyle=CREAM; ctx.fillRect(0,0,500,H);
  ctx.fillStyle='rgba(5,18,35,.24)'; ctx.fillRect(500,0,700,H);
  brand(ctx,logo,true);
  ctx.fillStyle=GOLD; ctx.font='700 15px Arial'; ctx.fillText('THE EDITORIAL EDIT',M,190);
  wrapped(ctx,intel.productTitle,M,300,350,62,48,INK,'700','Georgia',5);
  wrapped(ctx,intel.shortDescription || 'A thoughtfully designed digital download.',M,650,350,31,20,'#526274','400','Arial',5);
  ctx.fillStyle=INK; ctx.font='700 15px Arial'; drawBenefits(ctx,intel,M,1030,330,INK,2);
  productCard(ctx,img,430,390,700,620,22);
  rounded(ctx,560,1130,570,205,18,NAVY);
  price(ctx,intel.price,594,1210,48);
  ctx.fillStyle=WHITE; ctx.font='600 16px Arial'; ctx.fillText('DIGITAL DOWNLOAD  •  INSTANT ACCESS',596,1260);
}
function drawShowcase(ctx,img,intel,logo) {
  wash(ctx,.13); brand(ctx,logo);
  ctx.textAlign='center'; ctx.fillStyle=WHITE;
  ctx.font='700 16px Arial'; ctx.fillText(campaignHeadline(intel),600,175);
  ctx.font='700 48px Georgia'; ctx.fillText(intel.productTitle || 'Thoughtfully made. Ready to use.',600,245);
  ctx.textAlign='left';
  // Offset backing layers are abstract cards only; no fake product content is drawn.
  ctx.save(); ctx.translate(600,700); ctx.rotate(.045); rounded(ctx,-425,-260,850,540,18,'#E9E3D8'); ctx.restore();
  ctx.save(); ctx.translate(600,700); ctx.rotate(-.025); rounded(ctx,-440,-270,880,560,18,'#FFFFFF'); ctx.restore();
  productCard(ctx,img,150,420,900,590,18);
  footer(ctx,intel,M,1380,W-2*M,true);
}

function panelText(ctx, text, x, y, width, lineHeight, size, color,
                   weight='400', family='Arial', maxLines=4) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;

  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > width) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = last.trim() + '…';
  }

  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  ctx.restore();
}

function panelPrice(ctx, value, x, y, maxWidth, startSize) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = GREEN;
  let size = startSize;
  const label = String(value || 'Digital Download');

  do {
    ctx.font = `700 ${size}px Arial`;
    if (ctx.measureText(label).width <= maxWidth) break;
    size -= 2;
  } while (size >= 14);

  ctx.fillText(label, x, y);
  ctx.restore();
}


function drawPrice(ctx,img,intel,logo) {
  wash(ctx,.18);

  // Product visual first.
  productCard(ctx,img,650,430,485,620,18);

  // Opaque information panel and foreground content.
  rounded(ctx,58,250,510,1045,26,'#071223');

  brand(ctx,logo);

  panelText(ctx,campaignHeadline(intel),92,330,430,22,15,GOLD,'700','Arial',1);
  panelText(ctx,intel.productTitle,92,420,430,54,43,WHITE,'700','Arial',3);
  panelText(ctx,intel.shortDescription || 'A practical digital download.',
    92,735,420,31,19,'#D6DEE8','400','Arial',4);

  drawBenefits(ctx,intel,92,900,420,'#E7EDF5',2);

  ctx.textAlign='left';
  ctx.fillStyle=GREEN;
  ctx.font='700 14px Arial';
  ctx.fillText('BUNDLE PRICE',92,1050);

  panelPrice(ctx,intel.price,92,1135,430,50);

  ctx.fillStyle='#E7EDF5';
  ctx.font='600 13px Arial';
  ctx.fillText('DIGITAL DOWNLOAD • INSTANT ACCESS',92,1215);
}

function drawLifestyle(ctx,img,intel,logo) {
  wash(ctx,.10);

  // Product visual first.
  productCard(ctx,img,650,735,485,535,18);

  // Opaque information panel.
  rounded(ctx,64,790,510,470,22,'#07172C');

  brand(ctx,logo);

  panelText(ctx,campaignHeadline(intel),76,205,1048,20,14,
    '#FFFDF8','700','Arial',1);

  panelText(ctx,intel.productTitle || 'A little more clarity. A lot more momentum.',
    76,300,1010,58,48,'#FFFDF8','700','Georgia',2);

  panelText(ctx,intel.shortDescription || intel.productTitle,
    98,865,440,31,19,WHITE,'400','Arial',4);

  ctx.textAlign='left';
  ctx.fillStyle=GREEN;
  ctx.font='700 14px Arial';
  ctx.fillText('YOUR DIGITAL DOWNLOAD',98,1050);

  panelPrice(ctx,intel.price,98,1130,476,46);
}

const layouts=[drawHero,drawEditorial,drawShowcase,drawPrice,drawLifestyle];

async function compositeOne(intel,prompt,bgPath,outPath,index) {
  const bg=await loadImage(bgPath);
  const productPath=path.resolve(intel.imagePath);
  if(!fs.existsSync(productPath)) throw new Error(`Product image not found: ${productPath}`);
  const product=await loadImage(productPath);
  const canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
  cover(ctx,bg);

  // Preserve layouts 1–3; apply stronger softening only to layouts 4–5.
  ctx.save();
  if (index >= 3) {
    ctx.filter='blur(3px)';
    ctx.globalAlpha=1;
  } else {
    ctx.filter='blur(1.2px)';
    ctx.globalAlpha=.88;
  }
  cover(ctx,bg);
  ctx.restore();
  const logoPath = intel.logoPath ? path.resolve(intel.logoPath) : null;
  const logo = logoPath && fs.existsSync(logoPath)
    ? await loadImage(logoPath)
    : null;
  layouts[index](ctx,product,intel,logo);
  fs.mkdirSync(path.dirname(outPath),{recursive:true});
  fs.writeFileSync(outPath,canvas.toBuffer('image/png'));
  return outPath;
}
module.exports={compositeOne};
