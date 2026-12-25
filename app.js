'use strict';
const $ = sel => document.querySelector(sel), all = sel => [...document.querySelectorAll(sel)];
const media=$('audio'), scrub=$('#seek'), canvas=$('canvas'), ctx=canvas.getContext('2d');
const songButtons=all('.songs button'), modal=$('dialog'), panel=$('#panel');
const pad=n=>String(n).padStart(2,'0');
const stamp=s=>pad(Math.floor(s/60))+':'+pad(Math.floor(s%60));
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const names=Object.keys(models);
$('.demo').hidden=!sameAudio;
// 页面和盲听卡共用同一个字标坐标系（相对于方形主图）。
const mark={x:.28,y:.70,width:.115,angle:-31};
Object.assign($('.mark').style,{
  width:(100*mark.width)+'%',left:mark.x*100+'%',top:mark.y*100+'%',
  transform:'translate(-50%, -50%) rotate('+mark.angle+'deg)'
});
const meters='<span class="equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
let model, song=0, heard=false, choice='', locked=false, results=[], previous=[];
let cue=-1, loopRange=null, positions=[0,0], pending=null, sessionTime=Date.now();
let autoNext, notification, frame, hovered=null, lastTime=-1;
const storeKey='qdc.private.listening.v2';
const duration=()=>Number.isFinite(media.duration)&&media.duration>0?media.duration:tracks[song].duration;
const position=()=>pending??media.currentTime;
const demoText=sameAudio?'体验版中，五款耳机共用两首原始录音，暂时无法凭音色判断型号。':'';
const compactPlayer=matchMedia('(max-width:767px),(max-height:530px) and (max-width:1000px)');
compactPlayer.addEventListener('change',()=>{
  if(compactPlayer.matches){loopRange=null;cue=-1;highlight()}
});
try{
  previous=JSON.parse(localStorage.getItem(storeKey)||'[]').filter(r=>Array.isArray(r.rows)&&r.rows.every(v=>names.includes(v.answer)&&names.includes(v.guess))).slice(0,12);
}catch{previous=[]}
function rangeHint(msg){
  clearTimeout(notification);
  $('#notice').hidden=true;
  const el=$('#prompt');
  el.dataset.message=msg;
  el.textContent=msg;
  notification=setTimeout(()=>{delete el.dataset.message;showTip(position())},2000);
}
function toast(msg){
  delete $('#prompt').dataset.message;
  clearTimeout(notification);
  $('#notice').textContent=msg;
  $('#notice').hidden=false;
  notification=setTimeout(()=>$('#notice').hidden=true,2350);
}
// 按屏幕分辨率合并采样，在同一时间轴上绘制选段、播放进度和指针。
let bars=[],w,h;
function showTip(t){
  const hint=song===0?
      t<10.5?'听听每一声鼓的余音':t<27?'留意拨弦时的细响':t<58?'听蔡琴换气时的细节':''
      :t<30?'分辨掌声与吉他的远近':t>=31&&t<48?'听手鼓落下时的轻重':t>=128&&t<157?'留意歌声与伴奏的距离':'';
  const msg=!heard&&media.paused?'':media.ended?'再听一遍，或选择型号':media.paused?'已暂停':hint;
  const el=$('#prompt');
  if(el.dataset.message)return;
  if(el.textContent!==msg)el.textContent=msg;
}
function measure(){
  const scale=window.devicePixelRatio||1;
  w=canvas.clientWidth;h=canvas.clientHeight;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
  const data=waveData[tracks[song].key], n=Math.max(1,Math.floor(w/(w>450?4.35:3.6)));
  bars=Array.from({length:n},(_,i)=>{
    const group=data.slice(Math.floor(i*data.length/n),Math.ceil((i+1)*data.length/n));
    return Math.max(2.5,Math.pow((.32*Math.max(...group)+.68*group.reduce((a,b)=>a+b,0)/group.length)/100,2.5)*h*1.04);
  });
  draw();
}
function draw(){
  const total=duration(), x=position()/total*w;
  ctx.clearRect(0,0,w,h);
  if(loopRange){
    ctx.fillStyle='#8ac9ff1e';ctx.fillRect(loopRange[0]/total*w,0,(loopRange[1]-loopRange[0])/total*w,h);
  }
  const pitch=w/bars.length;
  const shades=ctx.createLinearGradient(0,0,0,h);
  shades.addColorStop(0,'#a0c4e4');shades.addColorStop(.48,'#577998');shades.addColorStop(1,'#80abcf');
  bars.forEach((v,i)=>{
    const xx=i*pitch+1;
    ctx.fillStyle=xx<=x?'#bee4ff':hovered!==null&&xx<hovered?'#9dcaee':shades;
    const bw=Math.max(1.6,pitch*.53);
    if(ctx.roundRect){ctx.beginPath();ctx.roundRect(xx,(h-v)/2,bw,v,1.2);ctx.fill()}
    else ctx.fillRect(xx,(h-v)/2,bw,v);
  });
  if(hovered!==null){ctx.fillStyle='#d2eaff88';ctx.fillRect(hovered,0,1,h)}
  ctx.fillStyle='#bedfff';ctx.fillRect(Math.min(w-2,x),2,2,h-4);
  $('.needle').style.left=Math.min(w-1,x+1)+'px';
}
function paint(){
  const t=position(),total=duration();
  if(loopRange&&!media.paused&&!media.seeking&&pending===null&&t>=loopRange[1]-.025){
    media.currentTime=loopRange[0]; return;
  }
  if(t!==lastTime){
    showTip(t);
    lastTime=t;
    if(scrub.max!==String(total))scrub.max=total;
    if(Math.abs(+scrub.value-t)>.05)scrub.value=t;
    if($('#elapsed').textContent!==stamp(t))$('#elapsed').textContent=stamp(t);
    if($('#length').textContent!==stamp(Math.round(total)))$('#length').textContent=stamp(Math.round(total));
    const progressText=stamp(t)+' / '+stamp(Math.round(total));
    if(scrub.getAttribute('aria-valuetext')!==progressText)scrub.setAttribute('aria-valuetext',progressText);
    if(cue>=0&&!loopRange&&t>=tracks[song].cues[cue][2]){cue=-1;highlight()}
    draw();
  }
}
function tick(){paint();if(!media.paused)frame=requestAnimationFrame(tick)}
function display(){
  const active=!media.paused;
  document.body.classList.toggle('playing',active);
  document.body.classList.toggle('ready',heard);
  showTip(position());
  const label=active?'暂停试听':heard?'继续试听':'开始盲听';
  $('.toggle').innerHTML=icon(active?'pause':'play')+'<span>'+label+'</span>';
  songButtons.forEach((b,i)=>{
    b.querySelector('.songIcon').innerHTML=song===i?meters:icon('play');
    b.setAttribute('aria-label',(song===i&&active?'暂停':'播放')+tracks[i].title+' · '+tracks[i].artist);
  });
  $('.toggle').setAttribute('aria-label',label);
  $('.product').setAttribute('aria-label',label);
  $('.caption').innerHTML=active?meters+tracks[song].title+' · '+tracks[song].artist:icon('headphones')+'<span>建议佩戴耳机试听</span>';
  cancelAnimationFrame(frame);tick();
}
function start(){
  if(media.error){loadTrack(position())}
  media.play().catch(e=>{
    if(e.name!=='AbortError')toast(media.error?'音频暂不可用，请换一首试试':'轻触播放键继续试听');
  });
}
function toggle(){if(media.paused)start();else media.pause()}
function seek(t){
  t=Math.max(0,Math.min(t,duration()));
  if(media.readyState>=1){media.currentTime=t;pending=null}else pending=t;
  lastTime=-1;paint();
}
function freeSeek(t){
  if(loopRange&&(t<loopRange[0]||t>=loopRange[1]))loopRange=null;
  if(!loopRange)cue=-1;
  highlight();seek(t);
}
function highlight(){
  showTip(position());
  all('#cues button').forEach((b,i)=>b.setAttribute('aria-pressed',cue===i));
  $('#loop').setAttribute('aria-pressed',!!loopRange);
  $('#loop span').textContent=loopRange?'循环中':'循环';
  $('#loop').title=loopRange?'退出循环 '+stamp(loopRange[0])+' – '+stamp(loopRange[1]):'循环选段或当前位置起 15 秒';
  draw();
}
function playCue(i){
  delete $('#prompt').dataset.message;
  cue=i;
  const [,from,to]=tracks[song].cues[i];
  if(loopRange)loopRange=[from,to];
  highlight();seek(from);start();
}
$('#loop').onclick=()=>{
  if(loopRange){loopRange=null;rangeHint('已退出循环')}
  else {
    if(cue<0){
      const from=Math.min(position(),Math.max(0,duration()-15));
      loopRange=[from,Math.min(from+15,duration())];seek(from);
    }else{loopRange=tracks[song].cues[cue].slice(1);seek(loopRange[0])}
    rangeHint('循环试听　'+stamp(loopRange[0])+' – '+stamp(loopRange[1]));start();
  }
  highlight();
};
function loadTrack(from){
  delete $('#prompt').dataset.message;
  pending=from;lastTime=-1;
  const file=models[model][song];
  media.src=typeof embedded!=='undefined'?embedded[file]:file;
  media.load();
  songButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===song));
  $('#cues').replaceChildren();
  tracks[song].cues.forEach(([title,from],i)=>{
    const b=document.createElement('button');
    b.innerHTML=icon(({'鼓点':'drum','吉他':'guitar','人声':'mic'})[title]||'play')+title;
    b.title='从 '+stamp(from)+' 试听'+title;
    b.onclick=()=>playCue(i);$('#cues').append(b);
  });
  measure();highlight();display();
}
songButtons.forEach((b,i)=>b.onclick=()=>{
  if(i===song){toggle();return}
  positions[song]=media.ended?0:position();
  song=i;cue=-1;loopRange=null;
  loadTrack(positions[i]);start();
});
scrub.oninput=()=>freeSeek(+scrub.value);
scrub.onpointermove=e=>{
  const x=e.clientX-scrub.getBoundingClientRect().left;
  hovered=Math.max(0,Math.min(w,x));
  $('output').hidden=false;
  $('output').textContent=stamp(duration()*hovered/w);
  $('output').style.left=Math.max(21,Math.min(w-21,hovered))+'px';draw();
};
scrub.onpointercancel=scrub.onpointerup=scrub.onpointerleave=()=>{hovered=null;$('output').hidden=true;draw()};
$('.toggle').onclick=$('.product').onclick=toggle;
$('#prev').onclick=()=>freeSeek(position()-10);
$('#skip').onclick=()=>freeSeek(position()+10);
media.onloadedmetadata=()=>{seek(pending??media.currentTime);display()};
media.onplay=media.onpause=display;
media.onplaying=()=>{heard=true;display();refreshConfirm()};
media.ontimeupdate=paint;
media.onended=()=>{if(loopRange){seek(loopRange[0]);start()}else display()};
media.onerror=()=>{toast('音频加载失败，请检查文件或切换歌曲');display()};
new ResizeObserver(measure).observe(canvas);
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!modal.open&&!e.repeat&&!e.target.closest('button,input')){
    e.preventDefault();toggle();
  }
});

// 每轮只在本机抽取型号。答题状态与播放状态分开，切换曲目不重抽。
function progress(){
  $('#round').textContent=pad(Math.min(sessionLength,results.length+1));
  all('.steps i').forEach((el,i)=>{
    el.className=i<results.length?(results[i].answer===results[i].guess?'right':'wrong'):i===results.length?'current':'';
  });
}
function newRound(resume){
  clearTimeout(autoNext);
  if(modal.open)modal.close();
  panel.replaceChildren();
  const recent=results.slice(-2).map(r=>r.answer);
  const pool=names.filter(name=>name!==model&&!recent.includes(name));
  model=pool[Math.floor(Math.random()*pool.length)];
  choice='';heard=false;locked=false;
  positions=[0,0];
  refreshConfirm();
  progress();
  const from=loopRange?.[0]??tracks[song].cues[cue]?.[1]??0;
  loadTrack(from);
  if(resume){
    document.body.classList.remove('changing');
    void $('.product').offsetWidth;
    document.body.classList.add('changing');
    start();
  }
}
function sheet(title,html,kicker=''){
  $('#notice').hidden=true;
  panel.innerHTML='<article>'+(kicker?'<div class="eyebrow">'+kicker+'</div>':'')+
    '<h2 id="sheetTitle">'+title+'</h2>'+html+'</article>';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function dismiss(){
  if($('#backTo')){summary();return}
  if(!locked){modal.close();panel.replaceChildren();return}
  if(results.length===sessionLength){reset(false);return}
  newRound(false);
}
$('.x').onclick=dismiss;
modal.oncancel=e=>{e.preventDefault();dismiss()};
modal.onclick=e=>{if(e.target===modal&&!locked)dismiss()};
function refreshConfirm(){
  $('#confirm').disabled=!heard||!choice||locked;
  all('.option').forEach((button,i)=>{
    button.setAttribute('aria-pressed',choice===names[i]);
    button.disabled=!heard||locked;
  });
}
names.forEach(name=>{
  const button=document.createElement('button');
  button.className='option';
  button.textContent=name;
  button.onclick=()=>{
    if(!heard||locked)return;
    choice=name;
    refreshConfirm();
  };
  $('.options').append(button);
});
$('#confirm').onclick=()=>{if(heard&&choice&&!locked)reveal()};
function reveal(){
  locked=true;refreshConfirm();media.pause();
  modal.showModal();
  const correct=choice===model, last=results.length===sessionLength-1;
  results.push({answer:model,guess:choice,song});
  progress();
  if(last){
    previous.unshift({date:sessionTime,rows:results.slice()});
    previous=previous.slice(0,12);
    try{localStorage.setItem(storeKey,JSON.stringify(previous))}catch{}
  }
  const timed=!correct&&!last;
  const label=last?'查看本组成绩':correct?'试听下一轮':'即将试听下一轮';
  panel.innerHTML='<article class="feedback"><div class="stamp '+(correct?'good':'bad')+'">'+icon(correct?'check':'close')+'</div>'+
    '<h2 id="sheetTitle">'+(correct?'答对了，是 '+model:'这一轮是 '+model)+'</h2>'+
    '<p>'+(correct?'已答对 '+score(results)+' 轮，共 5 轮。':'你选的是 '+choice+'。')+'</p>'+
    '<button id="continue" class="primary '+(timed?'count':'')+'">'+label+icon('arrow')+'</button></article>';
  $('#continue').onclick=()=>last?summary():newRound(true);
  modal.scrollTop=0;
  $('#continue').focus({preventScroll:true});
  if(timed)autoNext=setTimeout(()=>newRound(true),3600);
}
const score=rows=>rows.filter(r=>r.guess===r.answer).length;
function table(rows){
  return '<div class="line tableHead"><span>轮次</span><span>你的选择</span><span>本轮型号</span></div>'+
    rows.map(({answer,guess},i)=>'<div class="line"><span>'+pad(i+1)+'</span><span>'+guess+'</span><span>'+answer+'</span>'+
    (answer===guess?'<span class="good" aria-label="答对">'+icon('check'):'<span class="bad" aria-label="答错">'+icon('close'))+'</span></div>').join('');
}
function reset(resume){
  results=[];sessionTime=Date.now();cue=-1;loopRange=null;newRound(resume);
}
function summary(){
  sheet('答对 '+score(results)+' / '+sessionLength+' 轮',table(results)+
    '<p class="note">'+demoText+'</p><div class="pair"><button id="save">保存盲听卡</button><button id="again" class="primary">再听一组'+icon('arrow')+'</button></div>','本组盲听记录');
  $('#save').onclick=showCard;
  $('#again').onclick=()=>reset(true);
}
function records(page=0){
  const size=4, count=Math.ceil(previous.length/size);
  const entries=previous.slice(page*size,(page+1)*size).map(({date,rows})=>{
    const d=new Date(+date);
    return '<button class="entry"><span>'+d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+'　'+pad(d.getHours())+':'+pad(d.getMinutes())+'</span><b>'+score(rows)+' / '+rows.length+'</b>'+icon('arrow')+'</button>';
  });
  const current=results.length?'<button class="entry" id="current"><span>本组已答 '+results.length+' 轮</span><b>'+score(results)+' / '+results.length+'</b>'+icon('arrow')+'</button>':'<p>本组还没有作答。</p>';
  const pager=count>1?'<div class="pager"><button id="earlier" '+(page?'':'disabled')+'>上一页</button>'+(page+1)+' / '+count+'<button id="later" '+(page+1<count?'':'disabled')+'>下一页</button></div>':'';
  sheet('盲听记录',current+entries.join('')+pager+
    '<p class="note">当前浏览器保留最近 12 组记录。</p><button class="primary" id="return">返回试听</button>');
  $('#return').onclick=dismiss;
  if(count>1){
    $('#earlier').onclick=()=>records(page-1);
    $('#later').onclick=()=>records(page+1);
  }
  all('.entry').forEach((el,i)=>el.onclick=()=>{
    const rows=el.id==='current'?results:previous[page*size+i-(results.length?1:0)].rows;
    sheet('答对 '+score(rows)+' / '+rows.length+' 轮',table(rows)+'<button id="list" class="primary sheetButton">返回记录</button>','盲听记录');
    $('#list').onclick=()=>records(page);
  });
}
$('#records').onclick=()=>records();
$('#guide').onclick=()=>{
  sheet('盲听玩法','<p>点耳机或歌曲试听。音乐响起后，直接在下方选型号，确认前可以改选。同一轮切歌不换型号。</p>'+
    (compactPlayer.matches?'<p>拖动波形可跳到想听的位置。播放键两侧的按钮可以后退或前进 10 秒。</p>':'<p>拖动波形定位，点鼓点、吉他或人声跳转。循环可重复选段，未选段时重复 15 秒。</p>')+
    '<p>答对后点下一轮，答错自动换一款。每组 5 轮，结束后可保存盲听卡。</p>'+
    '<p class="note">'+demoText+'</p><button class="primary" id="understood">知道了</button>');
  $('#understood').onclick=dismiss;
};
newRound(false);

// 本地生成可保存的成绩卡。只绘制本场的结果，卡片不引用网络地址。
async function showCard(){
  let logo=$('.brand img'), shadow=$('.product img');
  const trigger=$('#save');
  if(location.protocol==='file:' && typeof embedded==='undefined'){
    trigger.disabled=true;
    try{
      if(!window.cardArt)await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.onload=resolve;script.onerror=reject;
        script.src='offline-images.js';document.head.append(script);
      });
      [logo,shadow]=await Promise.all(window.cardArt.map(async src=>{
        const im=new Image();im.src=src;await im.decode();return im;
      }));
    }catch{/* Browsers with unrestricted local files can use the original PNGs. */}
    if(!trigger.isConnected)return;
    trigger.disabled=false;
  }
  const card=document.createElement('canvas');
  card.width=1080;card.height=1440;
  const c=card.getContext('2d'), fg='#f4f9ff', sub='#a8c1d9';
  const font='Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
  function text(str,x,y,size,color=fg,align='left',family=font){
    c.fillStyle=color;c.font=size+'px '+family;c.textAlign=align;c.fillText(str,x,y);
  }
  function rule(y){
    c.fillStyle='#324a60';c.fillRect(78,y,924,1);
  }
  c.fillStyle='#05101c';c.fillRect(0,0,1080,1440);
  c.drawImage(shadow,365,-72,805,805);
  c.save();
  c.globalAlpha=.78;
  c.translate(365+805*mark.x,-72+805*mark.y);
  c.rotate(mark.angle*Math.PI/180);
  const mw=805*mark.width,mh=mw*logo.naturalHeight/logo.naturalWidth;
  c.drawImage(logo,-mw/2,-mh/2,mw,mh);
  c.restore();
  const fade=c.createLinearGradient(365,0,702,0);
  fade.addColorStop(0,'#05101c');fade.addColorStop(1,'#05101c00');
  c.fillStyle=fade;c.fillRect(365,0,337,740);
  const foot=c.createLinearGradient(0,555,0,716);
  foot.addColorStop(0,'#05101c00');foot.addColorStop(1,'#05101c');
  c.fillStyle=foot;c.fillRect(0,555,1080,190);
  c.drawImage(logo,78,72,150,78);
  text('15 单元系列盲听',78,286,48,fg,'left','Georgia, Title, "Songti SC", STSong, SimSun, serif');
  text('本组答对',80,399,31,sub);
  text(String(score(results)),73,560,158,'#badfff','left','Georgia');
  text('/  05',190,554,54,sub,'left','Georgia');
  const d=new Date(sessionTime);
  text(d.getFullYear()+' . '+pad(d.getMonth()+1)+' . '+pad(d.getDate()),78,645,27,sub);
  ['轮次','试听曲目','我的选择','本轮型号'].forEach((s,i)=>text(s,[78,224,525,804][i],751,27,sub));
  rule(783);
  results.forEach((r,i)=>{
    const y=849+i*91;
    text(pad(i+1),78,y,29,sub);
    text(tracks[r.song].title,224,y,34);
    text(r.guess,525,y,34,r.guess===r.answer?'#a0e2d9':fg);
    text(r.answer,804,y,34);
    rule(y+25);
  });
  text('qdc  私享试听',78,1350,29);
  text(sameAudio?'体验版  /  五款共用音源':'15 单元系列',1002,1350,25,sub,'right');
  let uri;
  try{uri=card.toDataURL('image/jpeg',.95)}
  catch{
    sheet('盲听卡',table(results)+'<p class="note">当前浏览器限制本地图片导出，可截图保存本页。'+demoText+'</p><button class="primary" id="backTo">返回成绩</button>');
    $('#backTo').onclick=summary;return;
  }
  sheet('我的盲听卡','<img id="card" alt="本组五轮盲听成绩单"><p class="note">手机上也可以长按图片保存</p><div class="pair"><button id="backTo">返回成绩</button><a class="primary" download="qdc-盲听卡.jpg">保存图片</a></div>');
  $('#card').src=uri;$('.pair a').href=uri;
  $('#backTo').onclick=summary;
}
