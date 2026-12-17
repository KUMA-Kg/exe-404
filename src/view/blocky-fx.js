"use strict";
/* src/view/blocky-fx.js — ブロック調の演出（blocky 2026-12-17）。（グラフィック担当）
   ・効果／ダメージ種別ごとのエフェクト（assets/fx/*.webp のコマ送り）
   ・ダメージ量で大きさ・粒子数（重ね枚数）・揺れを変える
   ・フレーム揺れ：通常＝小さな横揺れだけ（受けたら左・与えたら右）。高ダメージ＝ひび割れ＋ヒットストップ＋赤縁点滅＋大揺れ
   ・セリフ（吹き出し）：敵・主人公・ビッグリソース
   ゲームの数値・乱数には一切触れない（Math.random を呼ばない。選び方はカウンタと時刻だけ）。
   DOM が無い環境（tools/autoplay.js）では何もしない（FX_LIVE=false）。 */

/* ---- エフェクト帳：名前 → [コマ帳ファイル, コマ数]（docs/effects-by-effect-2026-12-17.md の対応表どおり） ---- */
var FX_STRIP={
  slash:["r1-1",6],boom:["r1-2",6],shield:["r1-3",6],exec:["r1-4",6],
  poison:["r2-1",6],curse:["r2-2",6],demon:["r2-3",6],blueflame:["r2-4",6],
  heal:["r3-1",6],death:["r3-2",6],revive:["r3-3",6],chip:["r3-4",6],
  bite:["e1-1",6],claw:["e1-2",6],swarm:["e1-3",6],ritual:["e1-4",6],
  vuln:["e2-1",6],weak:["e2-2",6],buff:["e2-3",6],draw:["e2-4",6],
  energy:["e3-1",7],exhaust:["e3-2",7],insectheal:["e3-3",7],ink:["e3-4",7],
  /* effects-by-effect-4/5（8種）：荊・欲望・手順・名札焼却（8コマ）／チップ獲得・自傷・悪魔化解除・手札捨て引き直し（6コマ） */
  thorn:["e4-1",8],desire:["e4-2",8],proc:["e4-3",8],nameburn:["e4-4",8],
  chipget:["e5-1",6],selfdmg:["e5-2",6],demonend:["e5-3",6],redraw:["e5-4",6]
};
/* 高ダメージの目安（実数値）：1発15以上、または相手の最大HPの3割以上。とどめは常に */
var BIG_ABS=15,BIG_PCT=0.3;
var fxCount={spawned:0,big:0,shake:0,say:0,split:0,byName:{},minRatio:99,soft:0}; /* 確認用の実測カウンタ（window.__fxCount） */
if(FX_LIVE)window.__fxCount=fxCount;
function fxRectOf(sel){
  var el=document.querySelector(sel);
  if(!el)return null;
  var r=el.getBoundingClientRect();
  if(!r.width&&!r.height)return null;
  return r;
}
function foeRect(i){return fxRectOf('.combat .foe[data-idx="'+i+'"] .port')||fxRectOf('.foes .foe[data-idx="'+i+'"]')}
function heroRect(){return fxRectOf(".combat .hero-port")||fxRectOf(".hero-port")}
function centerRect(){var w=window.innerWidth,h=window.innerHeight;return{left:w/2-1,top:h/2-1,width:2,height:2}}
/* コマ送りの表示時間（ms）。tap-status 2026-12-17 で現行の約1.5倍に：通常 480→720、連撃の途中の1発 380→570、死亡 560/600→840/900、復活 700→1050。
   命中の間隔（delay）は変えない＝連撃・全体攻撃は前の1発が消える前に次が重なり、テンポは従来のまま。ゲーム側の待ち時間にも触れない。 */
var FX_MS=720;
/* ---- リッチ化（fx-rich 2026-12-17）：ピクセル粒子・発光・残像・スケールポップ ----
   既存コマ絵（色）に合わせた3色 [明, 中(発光色), 暗]。系統ごとに粒子の飛び方(dir)を変える。
   dir: h=横へ飛ぶ／up=上へ昇る／down=下へ垂れる／rad=放射／ring=周囲を回る。残像(ghost)は斬撃・爪・執行・悪魔系だけ。
   乱数は Math.random を使わない（決定的な疑似乱数 fxRnd）。演出DOMは1回あたり30個以内・全体で上限あり、終われば必ず除去。 */
var FX_RICH={
  slash:["#ffffff","#a6f04a","#3f9a1a","h",1],claw:["#ffffff","#dfe6ee","#9aa7b8","h",1],bite:["#ffd0d0","#ff4d4d","#a01826","h",1],
  swarm:["#ffe27a","#7fd4ff","#c58bff","rad",0],ritual:["#e6c4ff","#b66bff","#5a2a9a","down",0],
  boom:["#fff4b0","#ffa030","#e0402a","rad",0],shield:["#ffffff","#7fd4ff","#1577b6","ring",0],exec:["#ffffff","#d9a8ff","#8a3de0","rad",1],
  poison:["#d6ff7a","#7acb2a","#3f8a1a","down",0],curse:["#e6c4ff","#b66bff","#5a2a9a","down",0],demon:["#ffb3b3","#ff3d4d","#8a1030","up",1],
  blueflame:["#ffffff","#9fe8ff","#2f8cff","up",0],heal:["#ffffff","#a6ffb8","#3fd16a","up",0],death:["#ffffff","#b4b4c0","#4a4a58","down",0],
  revive:["#ffffff","#d8ff9a","#6fe04a","up",0],chip:["#ffffff","#ffe27a","#ffb020","up",0],chipget:["#ffffff","#ffe27a","#ffb020","up",0],
  vuln:["#ffe0a0","#ff9a30","#c05a10","down",0],weak:["#ffffff","#c4ccd8","#7f8898","down",0],buff:["#fff6a8","#ff8a3c","#e0402a","up",0],
  draw:["#ffffff","#7fb8ff","#2f5fd0","up",0],energy:["#ffffff","#ffee5a","#ffb020","up",0],exhaust:["#d9a8ff","#8a3de0","#4a2080","up",0],
  insectheal:["#ffffff","#a6ffb8","#3fd16a","up",0],ink:["#bfeaff","#4fb0ff","#6a3ac0","rad",0],thorn:["#ffb3b3","#e0405a","#7a1030","rad",0],
  desire:["#ffd0ea","#ff5aa8","#c0206a","up",0],proc:["#ffffff","#a6f04a","#3f9a1a","h",0],nameburn:["#ffd6ff","#b66bff","#6a2aa8","up",0],
  selfdmg:["#ffb3b3","#ff4d4d","#4a4a58","rad",0],demonend:["#ffffff","#7fb8ff","#2f5fd0","up",0],redraw:["#ffffff","#dfe6ee","#7fd4ff","ring",0]
};
/* 小さめ調整（2026-12-17）：大きさ換算 ×0.7、対象の長辺に対する下限 1.3→0.9 */
var FX_SCALE=0.7,FX_MIN=0.9;
var fxSeed=12345,fxLive=0,FX_LIVE_MAX=56;
function fxRnd(){fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0;return fxSeed/4294967296}
function fxAdd(el,ms){document.body.appendChild(el);fxLive++;setTimeout(function(){fxLive--;if(el.parentNode)el.parentNode.removeChild(el)},ms)}
/* 四角いピクセル片を散らす。ms 内に収める。1回の fxSpawn で最大12個 */
function fxParticles(name,cx,cy,size,ms,delay){
  var P=FX_RICH[name];if(!P||reducedMotion())return;
  var room=FX_LIVE_MAX-fxLive;if(room<8)return;
  var n=Math.min(12,room-4,5+Math.round(size/FX_SCALE/45)),i,dir=P[3];
  for(i=0;i<n;i++){
    var col=P[Math.floor(fxRnd()*3)],px=fxRnd()<0.5?3:4,sx=(fxRnd()-0.5)*size*0.3,sy=(fxRnd()-0.5)*size*0.3,dx=0,dy=0,r;
    if(dir==="h"){dx=(i%2?1:-1)*(12+fxRnd()*size*0.42);dy=(fxRnd()-0.5)*18}
    else if(dir==="up"){dx=(fxRnd()-0.5)*size*0.35;dy=-(14+fxRnd()*size*0.42)}
    else if(dir==="down"){dx=(fxRnd()-0.5)*size*0.22;dy=10+fxRnd()*size*0.36}
    else if(dir==="ring"){var a=i/n*6.2832;sx=Math.cos(a)*size*0.3;sy=Math.sin(a)*size*0.3;a+=0.95;dx=Math.cos(a)*size*0.3-sx;dy=Math.sin(a)*size*0.3-sy}
    else{var b=fxRnd()*6.2832;r=size*(0.22+fxRnd()*0.26);dx=Math.cos(b)*r;dy=Math.sin(b)*r}
    var d=document.createElement("i");
    d.className="fxp";d.setAttribute("aria-hidden","true");
    d.style.cssText="left:"+Math.round(cx+sx)+"px;top:"+Math.round(cy+sy)+"px;width:"+px+"px;height:"+px+"px;background:"+col
      +";--dx:"+Math.round(dx)+"px;--dy:"+Math.round(dy)+"px;animation-duration:"+Math.round(ms*(0.55+fxRnd()*0.4))+"ms;animation-delay:"+(delay+Math.round(fxRnd()*120))+"ms";
    fxAdd(d,ms+delay+180);
  }
  fxCount.particles=(fxCount.particles||0)+n;
}
/* エフェクト1つ：対象の中心に size px のコマ送りを重ねる。mix-blend-mode:screen なので黒地は消える */
function fxSpawn(name,rect,size,opt){
  if(!FX_LIVE)return;
  var def=FX_STRIP[name];if(!def)return;
  if(fxLive>=90)return; /* 暴走防止：同時に90個を超える演出は出さない（通常の連撃・全体攻撃では届かない） */
  opt=opt||{};
  var real=!!rect;
  rect=rect||centerRect();
  var scaled=!!opt.scaled;
  if(!scaled)size=Math.round(size*FX_SCALE); /* 小さめ調整：全体を約0.7倍（残像は計算済みの大きさで呼ぶ） */
  /* 大きさの下限：対象ポートレートの長辺の1.3倍（コマ内の絵は約6割を占めるので、見える絵が8割以上になる） */
  if(real&&!scaled){var pm=Math.max(rect.width,rect.height);size=Math.max(size,Math.round(pm*FX_MIN));
    var ratio=size*0.62/pm;if(ratio<fxCount.minRatio)fxCount.minRatio=Math.round(ratio*100)/100}
  var n=def[1],sc=size/256,dispW=1536*sc,dispH=256*sc,fw=dispW/n;
  var el=document.createElement("div");
  el.className="fxs fxs-"+name;
  el.setAttribute("aria-hidden","true");
  var cx=rect.left+rect.width/2+(opt.dx||0),cy=rect.top+rect.height*(opt.cy==null?0.5:opt.cy)+(opt.dy||0);
  var ms=opt.ms||FX_MS,P=FX_RICH[name],ghost=!!opt.ghost,dl=opt.delay||0;
  var extra=ghost?"":(",fxpop "+ms+"ms ease-out "+dl+"ms both,fxglow "+ms+"ms steps(6) "+dl+"ms both");
  el.style.cssText="left:"+Math.round(cx-fw/2)+"px;top:"+Math.round(cy-dispH/2)+"px;width:"+Math.round(fw)+"px;height:"+Math.round(dispH)+"px;"
    +"background-image:url(assets/fx/"+def[0]+".webp);background-size:"+Math.round(dispW)+"px "+Math.round(dispH)+"px;"
    +"--fx-end:-"+Math.round(fw*n)+"px;--fxc:"+(P?P[1]:"#fff")+";animation:fxplay "+ms+"ms steps("+n+") "+dl+"ms both"+extra+(opt.flip?";transform:scaleX(-1)":"");
  if(ghost)el.classList.add("fxg");
  fxAdd(el,ms+dl+60);
  if(ghost)return;
  fxCount.spawned++;fxCount.byName[name]=(fxCount.byName[name]||0)+1;
  if(!opt.noP&&!reducedMotion()){
    fxParticles(name,cx,cy,size,ms,dl);
    /* 残像：斬撃・爪・執行・悪魔系だけ。本体を少しずらして薄く重ね、遅れて消す（同じ時間内に収める） */
    if(P&&P[4]&&FX_LIVE_MAX-fxLive>=10){
      fxSpawn(name,rect,size,{dx:(opt.dx||0)-(opt.flip?-1:1)*Math.round(size*0.07),dy:(opt.dy||0)+Math.round(size*0.03),cy:opt.cy,delay:dl+90,ms:Math.max(300,ms-90),ghost:true,scaled:true,flip:opt.flip});
      fxCount.ghosts=(fxCount.ghosts||0)+1;
    }
  }
}
/* ダメージ量 → 大きさ（px）と重ね枚数（粒子の数）。 */
function fxSizeFor(amount){return Math.round(120+Math.min(amount,40)*4)}
function fxLayersFor(amount){return amount>=30?3:amount>=15?2:1}
function fxBurst(name,rect,amount,opt){
  var size=fxSizeFor(amount),k=fxLayersFor(amount);
  fxSpawn(name,rect,size,opt);
  for(var i=1;i<k;i++)fxSpawn(name,rect,Math.round(size*(1-0.18*i)),{dx:(i%2?-1:1)*14*i,dy:(i%2?8:-8)*i,delay:70*i,ms:(opt&&opt.ms)||FX_MS,noP:true});
}

/* ---- フレーム揺れ ---- */
var hitstopTimer=0,crackTimer=0;
function frameShake(dir,big,soft,mid){
  if(!FX_LIVE)return;
  var app=document.getElementById("app");if(!app)return;
  fxCount.shake++;
  var cls=(big?"fs-big-":soft?"fs-soft-":mid?"fs-mid-":"fs-")+(dir<0?"l":"r");
  if(mid&&!big)fxCount.mid=(fxCount.mid||0)+1;
  if(soft)fxCount.soft++;
  var go=function(){
    app.classList.remove("fs-l","fs-r","fs-big-l","fs-big-r","fs-soft-l","fs-soft-r","fs-mid-l","fs-mid-r");void app.offsetWidth;app.classList.add(cls);
    setTimeout(function(){app.classList.remove(cls)},big?520:mid?340:260);
  };
  if(!big){go();return}
  fxCount.big++;
  if(reducedMotion()){crackFlash(dir);return}
  /* ヒットストップ：一瞬すべての動きを止めてから、大きく揺らす */
  var root=document.documentElement;
  root.classList.add("hitstop");
  clearTimeout(hitstopTimer);
  hitstopTimer=setTimeout(function(){root.classList.remove("hitstop");go();crackFlash(dir)},90);
}
function crackFlash(dir){
  var d=document.createElement("div");
  d.className="crack-fx"+(dir<0?" from-right":" from-left");
  d.setAttribute("aria-hidden","true");
  d.innerHTML='<i class="crack"></i><i class="edge"></i>';
  document.body.appendChild(d);
  setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d)},820);
}
function isBigHit(amount,maxhp,kill){return !!kill||amount>=BIG_ABS||(maxhp>0&&amount>=maxhp*BIG_PCT)}

/* ---- 札の種類 → 攻撃エフェクト ---- */
var curCardId=null;
function attackFxName(id){
  var c=id&&CARDS[id];if(!c)return"slash";
  var t=c.name+" "+(c.desc||""),f=c.fx||{};
  /* 札の効果で種類を決める（2026-12-17 整理）。何の攻撃かを色と形で分ける：
     青い炎＝青／悪魔化の刃＝赤い悪魔／全体＝爆ぜる赤橙／手順一致＝紫の十字／名札焼却＝炎／処刑＝紫の断ち／連打＝噛みつき／弱った敵狩り・亀裂＝爪／記憶・欲望＝墨／呪・祭＝儀式 */
  if(/青い炎/.test(c.name))return"blueflame";
  if(f.demonDmg)return"demon";
  if(f.dmgExecute||f.exhaustDmg)return"exec";
  if(f.burn||f.burnAll)return"nameburn";
  if(f.hits>1||/噛|牙/.test(t))return"bite";
  if(f.vuln)return"claw";
  if(f.dmgStatus)return"claw";
  if(f.shardDmg||f.desireDmg||f.dmgDesire)return"ink";
  if(/爪|引き?裂/.test(t))return"claw";
  if(/虫|群れ|蜂|蝕/.test(t))return"swarm";
  if(/呪|祭|儀|鎖|名札/.test(t))return"ritual";
  if(/イカ|墨|烏賊/.test(t))return"ink";
  if(f.all)return"boom";
  if(f.stageDmg||f.stageBuff)return"proc";
  return"slash";
}
/* ---- 敵が受けた：合図でためておき、命中の瞬間に出す ---- */
var hitBuf=[],hitTimer=0;
on(EV.ENEMY_HIT,function(p){
  if(!FX_LIVE||!S.battle)return;
  var idx=S.battle.enemies.indexOf(p.enemy);
  hitBuf.push({idx:idx,amount:p.amount,maxhp:p.enemy.maxhp,kill:p.enemy.hp<=0,card:curCardId,name:p.enemy.id});
  clearTimeout(hitTimer);hitTimer=setTimeout(flushHitFx,170);
});
on(EV.CARD_PLAY,function(p){curCardId=p.id;var c=CARDS[p.id];if(!c||!FX_LIVE)return;
  var f=c.fx||{};
  /* 状態効果の札：種類で出し分ける（対象は現在の狙い） */
  var b=S.battle,t=b&&b.enemies[b.target];
  var tr=(t&&foeRect(b.target))||null;
  /* 攻撃も兼ねる札は、命中の演出（140〜600ms）と重ならないよう、状態のエフェクトを命中の後ろ（440ms）・少し上に出す */
  var atk=!!(f.dmg||f.hits),later=function(fn){setTimeout(fn,atk?440:150)},up=atk?{cy:0.28}:{};
  if(f.vuln||f.vulnAll||f.stageVuln)later(function(){fxSpawn("vuln",tr,Math.max(150,tr?tr.height*1.3:0),up)});
  if(f.weak||f.weakAll||f.stageWeak||f.stageWeakAll)later(function(){fxSpawn("weak",tr,Math.max(150,tr?tr.height*1.3:0),up)});
  if(f.buff||f.str||f.stageBuff)later(function(){fxBurst("buff",heroRect(),14)});
  if(f.draw)later(function(){fxSpawn("draw",heroRect(),150)});
  if(f.energy)later(function(){fxSpawn("energy",heroRect(),150)});
  if(f.shard)later(function(){fxSpawn("chipget",heroRect(),170)});
  if(f.thorns)later(function(){fxBurst("thorn",heroRect(),16)});
  if(f.exhaust||f.exhaustHand)later(function(){fxSpawn("exhaust",heroRect(),130)});
  if(f.heal)later(function(){fxBurst("heal",heroRect(),12)});
});
function flushHitFx(){
  if(!FX_LIVE||!hitBuf.length)return;
  clearTimeout(hitTimer);
  var list=hitBuf;hitBuf=[];
  /* 同じ敵への連続ヒットは、最後の1発だけ大きく（合計で高ダメージ判定） */
  var byIdx={};
  list.forEach(function(h){(byIdx[h.idx]=byIdx[h.idx]||[]).push(h)});
  var anyBig=false,anyKill=false,total=0;
  Object.keys(byIdx).forEach(function(k){
    var hs=byIdx[k],sum=hs.reduce(function(a,h){return a+h.amount},0),last=hs[hs.length-1];
    var rect=foeRect(parseInt(k,10));
    var kind=attackFxName(last.card);
    hs.forEach(function(h,i){
      var isLast=i===hs.length-1;
      var d=i*90;
      if(h.amount<=0){fxSpawn("shield",rect,150,{delay:d});return}
      if(!isLast){fxSpawn(kind,rect,fxSizeFor(h.amount)*0.8,{delay:d,ms:570});return}
      var big=isBigHit(sum,last.maxhp,last.kill);
      if(last.kill){fxBurst("exec",rect,Math.max(sum,20),{delay:d});fxSpawn("death",rect,260,{delay:d+160,ms:840});anyKill=true}
      else if(big){fxBurst("boom",rect,sum,{delay:d});fxSpawn(kind,rect,fxSizeFor(sum),{delay:d+40})}
      else fxBurst(kind,rect,sum,{delay:d});
      if(big)anyBig=true;
    });
    total+=sum;
  });
  if(total>0||anyKill)frameShake(1,anyBig||anyKill,false,!(anyBig||anyKill)&&total>=8);
  if(anyKill)foeSay("death");else foeSay("hurt");
}
/* 手順完了（執行）：紫の十字斬り */
on(EV.PROCEDURE_COMPLETE,function(){
  if(!FX_LIVE||!S.battle)return;
  var b=S.battle,i=b.target;if(!b.enemies[i]||b.enemies[i].hp<=0)i=b.enemies.findIndex(function(e){return e.hp>0});
  fxBurst("exec",foeRect(i<0?0:i),18,{delay:60});
  var hr=heroRect(),fr=foeRect(i<0?0:i);
  if(hr&&fr)fxSpawn("proc",{left:(hr.left+fr.left)/2,top:hr.top,width:hr.width,height:hr.height},170,{delay:0});
  heroSay("exec");
});
/* 連撃の何発目か（最後の1発だけ大きく揺らす）。敵の定義の hits から数える */
var curHit={idx:-1,hit:0,total:1};
on(EV.FOE_WINDUP,function(p){
  var e=S.battle&&S.battle.enemies[p.idx],total=1;
  if(e&&e.pattern&&e.pattern.length){var it=e.pattern[(((e.idx||1)-1)%e.pattern.length+e.pattern.length)%e.pattern.length];total=(it&&it.hits)||1}
  curHit={idx:p.idx,hit:p.hit,total:total};
});
/* 主人公が受けた：止めた分＝青い盾（弱く揺れる）／通った分＝爪か鎖（強く揺れる）。連撃は1発ごと小さく、最後だけ大きく */
on(EV.HERO_HIT_SHOWN,function(p){
  if(!FX_LIVE)return;
  var r=heroRect(),maxhp=S.run?S.run.maxhp:0,abs=p.absorbed||0;
  if(abs>0){fxSpawn("shield",r,Math.min(260,130+abs*4),{delay:abs>0&&p.dmg>0?0:0});fxCount.split++}
  if(p.dmg<=0){frameShake(-1,false,true);heroSay("hit");return}
  /* 受けた攻撃の種類：呪い＝儀式（紫）／連撃の敵＝噛みつき／それ以外＝爪痕（赤） */
  var lastHit=curHit.hit>=curHit.total-1;
  fxBurst(p.kind==="curse"?"ritual":curHit.total>1?"bite":"claw",r,p.dmg,{delay:abs>0?110:0});
  var big=lastHit&&isBigHit(p.dmg,maxhp,S.run&&S.run.hp<=0);
  frameShake(-1,big,false,!big&&(p.dmg>=8||(curHit.total>1&&lastHit)));
  if(S.battle&&S.battle.thorns>0&&curHit.idx>=0)fxSpawn("thorn",foeRect(curHit.idx),170,{delay:160});
  heroSay("hit");
});
on(EV.HERO_HIT,function(p){if(FX_LIVE&&p.dmg>0&&S.run&&S.run.hp<=0)fxSpawn("death",heroRect(),260,{delay:300,ms:840})});
on(EV.BLOCK,function(p){if(FX_LIVE&&(p.from==="card"||p.from==="chip"))fxBurst("shield",heroRect(),Math.min(30,p.amount*2),{delay:140})});
on(EV.HEAL,function(p){if(FX_LIVE&&p.amount>0)fxBurst("heal",heroRect(),Math.min(30,p.amount*2),{delay:100})});
on(EV.POISON,function(p){if(!FX_LIVE||!S.battle)return;
  var b=S.battle;
  if(p.all)b.enemies.forEach(function(e,i){if(e.hp>0)fxSpawn("poison",foeRect(i),180,{delay:120})});
  else fxSpawn("poison",foeRect(b.target),180,{delay:120})});
on(EV.POISON_TICK,function(){if(!FX_LIVE||!S.battle)return;
  S.battle.enemies.forEach(function(e,i){if(e.hp>0&&e.poison>0)fxSpawn("poison",foeRect(i),130)})});
on(EV.CARD_BURN,function(p){if(!FX_LIVE)return;var c=CARDS[p.id];
  if(c&&c.type==="呪い")fxBurst("nameburn",heroRect(),18,{delay:60});else fxSpawn("exhaust",heroRect(),120,{delay:60})});
on(EV.CARD_DISCARD,function(p){if(FX_LIVE&&p.reason==="redraw")fxSpawn("redraw",heroRect(),170,{delay:60})});
on(EV.SELF_DAMAGE,function(p){if(FX_LIVE){fxSpawn("selfdmg",heroRect(),170,{delay:80});frameShake(-1,false)}});
on(EV.DESIRE,function(p){if(FX_LIVE&&p.delta>0)fxSpawn("desire",heroRect(),Math.min(240,120+p.delta*12),{delay:80})});
on(EV.DEMON_END,function(p){if(FX_LIVE&&p.by!=="battleEnd")fxSpawn("demonend",heroRect(),180,{delay:60})});
on(EV.PROCEDURE_STEP,function(p){if(FX_LIVE&&p.stage===1)heroSay("aim")});
on(EV.CHIP_USE,function(){if(FX_LIVE)fxSpawn("chip",heroRect(),170)});
on(EV.DEMON_START,function(){if(FX_LIVE){fxBurst("demon",heroRect(),24);frameShake(-1,true);heroSay("demon")}});
on(EV.DEMON_TICK,function(p){if(FX_LIVE&&p.dmg>0)fxSpawn("blueflame",heroRect(),150)});
on(EV.DEATH,function(){if(FX_LIVE)fxSpawn("death",heroRect(),280,{ms:900})});
on(EV.REVIVE,function(){if(FX_LIVE)setTimeout(function(){fxSpawn("revive",centerRect(),420,{ms:1050,cy:0.55})},120)});
on(EV.BOSS_PHASE2,function(){if(FX_LIVE){fxBurst("blueflame",foeRect(0),30);frameShake(1,true)}});
/* 敵の行動（攻撃以外）：強化・回復・防御・呪い */
on(EV.FOE_INTENT,function(p){
  if(!FX_LIVE||!S.battle)return;
  var i=(typeof actingIdx!=="undefined"&&actingIdx>=0)?actingIdx:0;
  if(p.t==="buff"||p.t==="buffall"||p.t==="blockbuff")fxSpawn("buff",foeRect(i),150);
  else if(p.t==="heal"||p.t==="healall")fxSpawn("insectheal",foeRect(i),170);
  else if(p.t==="block"||p.t==="blockall")fxSpawn("shield",foeRect(i),150);
  else if(p.t==="desireatk")fxBurst("desire",heroRect(),16,{delay:60});
  else if(p.t==="curse"||p.t==="curseatk")fxBurst("curse",heroRect(),14,{delay:60});
  else if(p.t==="summon")fxSpawn("swarm",foeRect(i),190);
  else if(p.t==="steal")fxSpawn("chip",heroRect(),110,{delay:120});
});

/* ======== セリフ ======== */
var sayN={},saidAt={},battleSerial=0;
/* 同じ種類は2本を順番に回す（カウンタのみ。乱数を使わない＝戦闘の乱数列を変えない） */
function pickLine(arr,key){var n=sayN[key]=(sayN[key]||0)+1;return arr[(n-1)%arr.length]}
function saySay(sel,txt,cls,ms){
  if(!FX_LIVE||!txt)return;
  var rect=fxRectOf(sel);if(!rect)return;
  var old=document.querySelectorAll(".say."+cls);
  for(var i=0;i<old.length;i++)if(old[i].parentNode)old[i].parentNode.removeChild(old[i]);
  var d=document.createElement("div");
  d.className="say "+cls;d.setAttribute("aria-hidden","true");d.textContent="「"+txt+"」";
  var W=window.innerWidth,bw=Math.min(188,W-16);
  var cx=rect.left+rect.width/2;
  var left=Math.max(8,Math.min(W-bw-8,cx-bw/2));
  d.style.cssText="width:"+bw+"px;left:"+Math.round(left)+"px;top:"+Math.max(4,Math.round(rect.top-6))+"px";
  document.body.appendChild(d);fxCount.say++;
  setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d)},ms||2100);
}
function sayOK(key,gap){var t=Date.now();if(saidAt[key]&&t-saidAt[key]<(gap||2600))return false;saidAt[key]=t;return true}
function defOfFoe(i){var b=S.battle,e=b&&b.enemies[i];return e?ENEMY_BY_ID[e.id]||ENEMY_BY_ID[e.art]:null}
function foeSay(cat,idx){
  if(!FX_LIVE||!S.battle)return;
  var i=idx!=null?idx:S.battle.target;
  var e=S.battle.enemies[i];if(!e)return;
  var def=defOfFoe(i);if(!def||!def.lines||!def.lines[cat])return;
  if(cat!=="death"&&!sayOK("foe"+i,2600))return;
  saySay('.combat .foe[data-idx="'+i+'"] .port',pickLine(def.lines[cat],def.id+cat),"say-foe",cat==="death"?1500:2100);
}
function heroSay(cat){
  if(!FX_LIVE||!HERO_LINES[cat])return;
  if(cat==="hit"&&!sayOK("hero",3200))return;
  var arr=HERO_LINES[cat];
  /* 被弾の3回に1回は、水なし世界の一言（記録調） */
  if(cat==="hit"&&(sayN.hero=(sayN.hero||0)+1)%3===0)arr=HERO_LINES.env;
  saySay(".combat .hero-port",pickLine(arr,"hero"+cat),"say-hero",2300);
}
on(EV.FOE_WINDUP,function(p){if(FX_LIVE&&p.hit===0)foeSay("attack",p.idx)});
on(EV.BATTLE_OPEN,function(p){
  battleSerial++;
  if(!FX_LIVE)return;
  setTimeout(function(){
    heroSay("boot");
    /* 3戦に1回、層に合わせた「穴の中・水なし・虫食」の一言を、先頭の敵が言う */
    if(battleSerial%3===0&&S.battle){
      var band=p.layer>=7?"deep":p.layer>=4?"mid":"top";
      var d=defOfFoe(0);
      setTimeout(function(){saySay('.combat .foe[data-idx="0"] .port',pickLine(ENV_LINES[band],"env"+band),"say-foe",2300)},700);
    }
  },350);
});
