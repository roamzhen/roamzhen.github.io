import { t, en, count as quantity } from "./i18n.js";
// Typeset a facsimile from the same public record (and image element) as the reader.
// One reusable sheet; no per-frame canvas work or additional photo requests.
const ink='#273731', vermilion='#a03d28', brown='#785031', jade='#28554c';
const paper='#fff1cf', gold='#e3bd76';
const font='"Songti SC","Noto Serif CJK SC","Noto Serif SC",serif';
export function printingPress() {
  const sheet=document.createElement('canvas');
  const c=sheet.getContext('2d');
  function fill(x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function frame(x,y,w,h,color,width=3) {
    c.strokeStyle=color;c.lineWidth=width;
    c.strokeRect(x,y,w,h);
  }
  function type(text,x,y,size,color=ink,align='center',maxWidth=1580,weight=700) {
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
    c.font=weight+' '+size+'px '+font;
    c.fillText(t(text),x,y,maxWidth);
  }
  function lines(text,size,width,limit) {
    c.font='bold '+size+'px '+font;
    const out=[];
    let line='';
    const clean=t(text || '').replace(/^### /gm,'').replace(/\s+/g,' ').trim();
    const tokens=en ? clean.match(/\S+\s?/g) || [] : clean;
    for(const ch of tokens) {
      if(line && c.measureText((line+ch).trimEnd()).width>width) {
        if(out.length===limit-1) {line=line.slice(0,-1)+'…';break;}
        out.push(line);line='';
      }
      line+=ch;
    }
    if(line) out.push(line);
    return out;
  }
  function heading(text,size,width,limit) {
    const rows=lines(text,size,width,limit);
    if(en || rows.length<2)return rows;
    if(text.includes('、')) {
      const names=text.split('、');
      const breaks=names.slice(1).map((_,i)=>[names.slice(0,i+1).join('、')+'、', names.slice(i+1).join('、')]);
      const widest=pair=>Math.max(...pair.map(name=>c.measureText(name).width));
      const best=breaks.sort((a,b)=>widest(a)-widest(b))[0];
      if(widest(best)<=width)return best;
    }
    // Preserve book titles and avoid leaving a single character on the final line.
    const match=text.match(/^(《.+?》)(.+)$/);
    if(match && c.measureText(match[1]).width<=width) {
      const rest=heading(match[2],size,width,limit-1);
      if(rest.length && !rest.at(-1).endsWith('…'))return [match[1],...rest];
    }
    const target=Math.ceil([...text].length/rows.length);
    const balanced=lines(text,size,Math.min(width,size*target+1),limit);
    return balanced.length===rows.length ? balanced : rows;
  }
  function seal(x,y,s) {
    c.save();c.translate(x,y);c.rotate(-.098);
    frame(-s/2,-s/2,s,s,vermilion,s*.061);
    fill(-s*.425,-s*.425,s*.85,s*.85,vermilion);
    type('叶',0,3,s*.7,paper);
    c.restore();
  }
  function photo(img,x,y,w,h) {
    if(!img?.naturalWidth)return false;
    const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
    const a=img.naturalWidth*k,b=img.naturalHeight*k;
    c.drawImage(img,x+(w-a)/2,y+(h-b)/2,a,b);
    return true;
  }
  function cinema({image,entry}) {
    fill(0,0,1600,900,'#171c1b');
    if(photo(image,0,0,1600,900))return;
    frame(48,45,1504,810,gold,5);frame(68,65,1464,770,gold);
    type('叶 记 放 映 室',800,242,52,gold);
    type(entry?.title || '项目看板',800,428,119,paper,'center',1350);
    type(entry?.updated?.replace('-', '   /   ') || '',800,640,66,gold);
  }
  function book({entry,index,total,image,empty}) {
    const title=entry?.title || entry?.region || '叶记书房';
    const excerpt=entry?.body || entry?.detail?.find(b=>b.text)?.text || entry?.note || entry?.summary || empty;
    const date=entry?.period || entry?.updated;
    for(const x of [0,800]){
      frame(x+48,49,704,862,'#b78a55');
      frame(x+57,58,686,844,'#c7a876',2);
    }
    type(entry?.kind || (entry?.region?'旅途选读':'藏书'),400,131,51,vermilion,'center',555);
    const head=heading(title,82,621,3);
    head.forEach((line,i)=>type(line,400,251+i*98,82,ink,'center',618));
    const top=246+head.length*98;
    if(image?.naturalWidth) {
      c.save();c.translate(394,(top+799)*.5);c.rotate(-.048);
      const h=799-top;
      const k=Math.min(572/image.naturalWidth,h/image.naturalHeight);
      const w=image.naturalWidth*k,d=image.naturalHeight*k;
      fill(-w/2-9,-d/2-11,w+38,d+45,'#6d512936');
      fill(-w/2-18,-d/2-18,w+36,d+40,'#fffdf2');
      photo(image,-w/2,-d/2,w,d);
      fill(-62,-d/2-34,124,56,'#ceab6ab5');
      c.restore();
    } else {
      seal(400,(top+792)/2,140);
    }
    type(date?.replace('-','  /  ') || '叶记经营所',400,854,48,brown);
    type('叶  记  ·  书  房',1200,132,42,brown);
    const rows=lines(excerpt,52,602,7);
    for(let i=0;i<7;i++) {
      const y=245+i*85;
      fill(897,y+39,603,2,'#d2ad7b');
      if(rows[i]) type(rows[i],903,y,52,ink,'left',601,500);
    }
    if(total) type((index+1)+'   /   '+total,1200,854,40,brown);
    seal(1427,838,74);
  }
  function accounts({period,pages,expenses}) {
    for(const [side,rows] of pages.entries()) {
      const x=800*side, active=side===Number(expenses);
      const accent=side?vermilion:jade;
      frame(x+45,49,710,866,'#ae684e',4);
      frame(x+54,57,692,850,'#c89371',2);
      fill(x+92,105,616,107,active?accent:'#edd7b2');
      type(side?'开　销':'资金与收入',x+400,161,72,active?paper:ink);
      type(period?.replace('-','  /  ') || '账期未定',x+400,277,54,brown);
      fill(x+92,333,616,5,'#b56e51');
      fill(x+92,343,616,2,'#b56e51');
      const n=4;
      for(let i=0;i<n;i++) {
        const y=404+i*100,row=rows[i];
        fill(x+92,y+48,616,2,'#bb805d');
        if(row) {
          type(row.category,x+108,y,54,ink,'left',255);
          type(side?row.item:row.status,x+693,y,49,accent,'right',312,600);
        }
      }
      if(rows.length)fill(x+383,345,2,409,'#bb805d');
      else type('本月暂无记录',x+400,505,52,brown);
      type(en ? quantity(rows.length,'条','entry','entries')+(rows.length>n?' · Sample':'') : '共 '+rows.length+' 条'+(rows.length>n?' · 节选':''),x+106,831,46,brown,'left');
      if(active)seal(x+644,828,91);
    }
  }
  function placard({entry,index,total,empty}) {
    frame(38,36,884,853,'#9a653c',5);frame(49,47,862,831,'#b48b45');
    const color=entry?.kind==='已达成'?vermilion:jade;
    fill(230,100,500,120,color);
    type(entry?.kind || '阶段档案',480,163,73,paper,'center',440);
    type(entry?.period?.replace('-','  /  ') || '',480,303,61,brown);
    fill(116,371,728,4,'#bf965f');
    const rows=heading(entry?.title || empty,88,790,4);
    rows.forEach((row,i)=>type(row,480,582+(i-(rows.length-1)*.5)*101,88,ink,'center',792));
    fill(116,790,728,3,'#bf965f');
    if(total) type((index+1)+'   /   '+total,480,835,43,brown);
  }
  function enamel() {
    frame(25,25,1550,910,brown,12);
    frame(53,53,1494,854,brown,4);
    type('葉 記 郵 局',800,465,289,jade);
    type('R O A M   &   C O .     ·     C A N T O N',800,737,58,brown);
    for (const x of [335,870]) fill(x,203,395,9,vermilion);
    type('✦',800,209,109,vermilion);
  }
  return (id,value)=>{
    sheet.width=id==='milestones'?960:1600;
    sheet.height=id==='works'?900:id==='milestones'?924:960;
    fill(0,0,sheet.width,sheet.height,paper);
    ({works:cinema,books:accounts,study:book,milestones:placard,mail:enamel})[id](value);
    return sheet;
  };
}
