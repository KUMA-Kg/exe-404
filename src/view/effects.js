"use strict";
/* src/view/effects.js — 演出の状態と、ゲームの合図（events.js）を見た目・音に変える処理。（グラフィック担当） */
/* 画面の状態（演出用。保存しない） */
var overlay=null, flashMsg=null, hitFx={};
var heroFx=null, attackingIdx=-1, actingIdx=-1, actingKind="", heroHpFrom=null;
var shieldFxAt=0, shieldGainFx=null, healFx=null, cardFx=null;
var lastDrawn={uids:[],at:0}, lastDrawSndAt=0;
function reducedMotion(){try{return !!window.matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}}
/* sleepMs: ゲーム側の待ち時間を刻む。待ち時間は縮めない（敵攻撃1回は構え300ms＋余韻660ms＝約960msのまま）。
   reduced-motion のときだけ最大140msにする。 */
function sleepMs(ms){
  var rm=reducedMotion();
  return new Promise(function(res){setTimeout(res,rm?Math.min(ms,140):ms)});
}
/* ============ 合図キュー（view/polish-1 2026-12-17） ============
   合図の受け取りは同期のまま（emit の契約は変えない）。受け手は「見た目の手順（steps）」をキューに積むだけ。
   - 1つの演出 = {name, steps:[{at:ミリ秒, fn}]}。at の順に実行し、非同期で動いた手順のあとは render()（部分更新）する。
   - 演出は1本ずつ順番に再生する。次の演出は前の演出が終わってから始まる。
   - 安全弁：待ちが MAX_PENDING を超える／1本が STALE_MS を超えて残る／新しい操作（札を使う・ターン終了）／
     画面が戦闘以外になる → flush() で残りの手順を「描き直しなしで」即実行して空にする。音は鳴らし損ねない（回数は変わらない）。
   - キューは入力を一切止めない。演出中でも次の札を選べる・使える（使った瞬間に前の演出は flush される）。
   - DOM が無い環境（tools/autoplay.js）では FX_LIVE=false。積んだ手順はその場で同期実行し、タイマーを使わない。 */
var FX_LIVE=(typeof document!=="undefined"&&!!document.body&&typeof document.createElement==="function");
var FXQ=(function(){
  var active=null,pending=[],timer=0,MAX_PENDING=3,STALE_MS=1500;
  /* タイマーからの描き直しは戦闘画面だけ。札をドラッグ中は描き直さない（指の下の札を作り直さない。離した時に必ず描き直される） */
  function fxRender(){if(FX_LIVE&&S&&S.screen==="battle"&&!(typeof dragInfo!=="undefined"&&dragInfo))render()}
  function runStep(st){try{st.fn()}catch(e){try{console.error(e)}catch(e2){}}}
  /* sync=true：合図の受け手の中から呼ばれた（直後にゲームが render() するので、ここでは描き直さない） */
  function start(seq,sync){active={name:seq.name,steps:seq.steps.slice(),t0:Date.now()};pump(sync)}
  function pump(sync){
    if(timer){clearTimeout(timer);timer=0}
    if(!active)return;
    var el=Date.now()-active.t0,ran=false;
    while(active.steps.length&&active.steps[0].at<=el){runStep(active.steps.shift());ran=true}
    if(ran&&!sync)fxRender();
    if(!active.steps.length){active=null;if(pending.length)start(pending.shift(),sync);return}
    timer=setTimeout(function(){timer=0;pump(false)},Math.max(0,active.steps[0].at-(Date.now()-active.t0)));
  }
  function flush(){
    if(timer){clearTimeout(timer);timer=0}
    for(var guard=0;(active||pending.length)&&guard<64;guard++){
      if(!active)active={name:pending[0].name,steps:pending.shift().steps.slice(),t0:0};
      while(active.steps.length)runStep(active.steps.shift());
      active=null;
    }
    active=null;pending=[];
  }
  function push(seq,opt){
    var k=reducedMotion()?0.35:1;
    seq={name:seq.name,steps:seq.steps.map(function(st){return{at:Math.round(st.at*k),fn:st.fn}})
      .sort(function(a,b){return a.at-b.at})};
    if(!FX_LIVE){for(var i=0;i<seq.steps.length;i++)runStep(seq.steps[i]);return}
    if(opt&&opt.now)flush();
    if(active&&Date.now()-active.t0>STALE_MS)flush();
    if(!active){start(seq,true);return}
    pending.push(seq);
    if(pending.length>MAX_PENDING)flush();
  }
  return{push:push,flush:flush,busy:function(){return !!active||pending.length>0}};
})();
if(FX_LIVE)document.addEventListener("visibilitychange",function(){if(document.hidden)FXQ.flush()});
/* 札1枚の演出中だけ、見た目の数値を「使う前」に止めておく（命中・防御の瞬間に放す） */
var playHold=null;   /* {hp:[],eblock:[],block,hpHeld,blockHeld,shield,shieldSnd,seq,released} */
var heroAct=null;    /* 主人公の動き: "windup"（溜め）/"strike"（踏み込み）/"guard"（構え）/null */
var heroNum=null;    /* 被弾数字（爪痕より長く残す）{txt,blocked,key,at} */
var foeHpFrom=null;  /* 命中した瞬間の敵HPバー：減る前の値（ゴースト表示用。描いたら消す） */
var foeHitKick=null; /* 命中した敵の番号（のけぞりを確実に再生し直す） */
function shakeApp(){
  var app=document.getElementById("app");
  if(!app||!app.classList)return;
  app.classList.remove("shake-sm");void app.offsetWidth;app.classList.add("shake-sm");
}
function releaseHold(){
  var h=playHold;if(!h||h.released)return;
  h.released=true;
  if(h.hpHeld&&S.battle){
    foeHpFrom={};foeHitKick=[];
    S.battle.enemies.forEach(function(e,i){
      if(h.hp[i]!=null&&h.hp[i]!==e.hp){foeHpFrom[i]=h.hp[i];foeHitKick.push(i)}
    });
  }
  h.hpHeld=false;h.blockHeld=false;
  if(h.shield>0){shieldFxAt=Date.now();shieldGainFx={amount:h.shield,at:Date.now()};if(h.shieldSnd)SND.shield()}
}
/* 命中した敵ののけぞりを、続けて当たった時も頭から再生し直す（描き直しの後に呼ぶ） */
function kickFoeHits(){
  if(!FX_LIVE||!foeHitKick)return;
  var list=foeHitKick;foeHitKick=null;
  list.forEach(function(i){
    var el=document.querySelector('.foes .foe[data-idx="'+i+'"]');
    if(!el)return;
    el.classList.remove("hit");void el.offsetWidth;el.classList.add("hit");
  });
}
/* 使った札が手札から抜けて飛ぶ（見た目だけの複製。手札のDOMには触れない） */
function castGhost(handIdx){
  if(!FX_LIVE||reducedMotion())return;
  try{
    var src=document.querySelector('.hand-fan .card[data-idx="'+handIdx+'"]');
    if(!src)return;
    var r=src.getBoundingClientRect(),g=src.cloneNode(true);
    g.removeAttribute("data-act");g.removeAttribute("data-key");g.setAttribute("aria-hidden","true");
    g.className=src.className.replace(/\b(selected|dragging|just-drawn|expanded)\b/g,"")+" card-cast";
    g.style.cssText="position:fixed;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px;margin:0;transform:none;z-index:120;pointer-events:none";
    document.body.appendChild(g);
    setTimeout(function(){if(g.parentNode)g.parentNode.removeChild(g)},300);
  }catch(e){}
}
/* 攻撃札：溜め(0) → 命中(140：音・光・揺れ・HP減少・数字) → 戻り(420)。合計 約600ms */
/* 敵が全員0ダメージ（防御で止められた）か。命中の瞬間の音を斬撃でなく金属音にする */
function allFoeHitsBlocked(){
  try{return typeof hitBuf!=="undefined"&&hitBuf.length>0&&hitBuf.every(function(h){return h.amount<=0})}catch(e){return false}
}
/* 攻撃札の種類 → 攻撃側の動きと音。kind: normal/all/combo/exec/flame/demon/ritual */
function attackKind(p){
  var c=CARDS[p.id],f=(c&&c.fx)||{};
  if(f.dmgExecute||f.exhaustDmg)return"exec";
  if(p.all)return"all";
  if(p.hits>1)return"combo";
  var n=typeof attackFxName==="function"?attackFxName(p.id):"slash";
  return n==="blueflame"?"flame":n==="demon"?"demon":(n==="ritual"||n==="nameburn")?"ritual":"normal";
}
var ATK_SND={normal:"slash",all:"swingAll",combo:"slash",exec:"slashExec",flame:"slashFlame",demon:"slashDemon",ritual:"slashRitual"};
function attackSnd(kind){if(allFoeHitsBlocked())SND.blockHit();else SND[ATK_SND[kind]]()}
/* 攻撃札：溜め(0) → 命中(140：音・光・揺れ・HP減少・数字) → 戻り(420)。合計 約600ms。
   全体＝大振り(踏み込み深め＋残像)／連撃＝小刻みに発数ぶん／執行＝溜め長め→一閃。命中の間隔はfx側(90ms刻み)のまま */
function attackSeq(p){
  var kind=p?attackKind(p):"normal",hit=function(act){heroAct=act;releaseHold();attackSnd(kind);if(FX_LIVE){flushHitFx();setTimeout(kickFoeHits,0)}};
  if(kind==="combo"){
    var n=Math.min(5,p.hits),st=[{at:0,fn:function(){heroAct="windup"}},{at:140,fn:function(){hit("strike")}}];
    for(var i=1;i<n;i++)(function(i){st.push({at:140+90*i,fn:function(){heroAct=i%2?"strike2":"strike";if(!allFoeHitsBlocked())SND.slash();else SND.blockHit()}})})(i);
    st.push({at:420+90*(n-1),fn:function(){heroAct=null}});
    return{name:"attack",steps:st};
  }
  if(kind==="exec")return{name:"attack",steps:[
    {at:0,fn:function(){heroAct="charge"}},
    {at:260,fn:function(){hit("strike")}},
    {at:540,fn:function(){heroAct=null}}]};
  return{name:"attack",steps:[
    {at:0,fn:function(){heroAct="windup"}},
    {at:140,fn:function(){hit(kind==="all"?"strikeall":"strike")}},
    {at:kind==="all"?500:420,fn:function(){heroAct=null}}]};
}
/* 技能（防御以外・攻撃以外）：構えて戻る（盾は出さない） */
function castSeq(){
  return{name:"cast",steps:[{at:0,fn:function(){heroAct="cast"}},{at:420,fn:function(){heroAct=null}}]};
}
/* 防御札：構え(0) → 盾が出る(140：音・防御の数字・盾の弾み) → 戻り(480)。合計 約500ms */
function guardSeq(){
  return{name:"guard",steps:[
    {at:0,fn:function(){heroAct="guard"}},
    {at:140,fn:function(){releaseHold()}},
    {at:480,fn:function(){heroAct=null}}
  ]};
}
var demonImpactAt=0;
/* 姿の段階: 通常 / 欲望10-14 赤目・小さな角 / 欲望15-19 角と牙 / 悪魔化 大角・牙むき出し */
function heroForm(){
  if(demonActive())return{cls:" demon",img:HERO_ART.demon,nm:"悪魔化・操演逆転",
    alt:"悪魔化。大きな血の角が生え、スクリーンにも牙が生え、青い炎をまとって操演が逆転した右向きのEXE-404"};
  if(S.run&&S.run.desire>=15)return{cls:" desire2",img:HERO_ART.desire2,nm:"欲望・牙むき出し",
    alt:"欲望が満ちて角が伸び、目が赤く光り、牙をむき出しにした右向きのEXE-404"};
  if(S.run&&S.run.desire>=10)return{cls:" desire1",img:HERO_ART.desire1,nm:"欲望・赤い目",
    alt:"欲望が燻り、目が赤く光って小さな角が生え始めた右向きのEXE-404"};
  return{cls:"",img:HERO_ART.normal,nm:"EXE-404＋肉",
    alt:"右を向き敵と向き合うEXE-404。汚れた白の素体がケーブルと赤い糸で半分生きた猿の死体を吊り、その手に黄緑の刀を握らせている"};
}
/* ============ 合図 → 見た目・音（src/shared/events.js の一覧を参照） ============
   分割前はゲーム処理の中に直接書かれていた演出。中身・順番は分割前と同じ。
   ここは画面担当が自由に変えてよい（ゲームの数値・乱数には影響しない……ただし ENEMY_HIT と HERO_HIT の
   Math.random() は分割前の乱数の消費順を保つために残している。消すと同じseedの自動プレイ結果が変わる）。 */
on(EV.NEW_GAME,function(){SND.waan()});
on(EV.RESUME,function(){SND.waan()});
on(EV.REVIVE,function(){SND.waan();SND.flame()});
on(EV.REST,function(p){if(p.kind==="altar")SND.chant();else SND.notify()});
on(EV.REWARD_TAKEN,function(){SND.install()}); /* 札入手＝インストール音（8bit調） */
on(EV.ALTAR_DONE,function(p){if(p.mode==="heal")SND.chant();else SND.notify()});
on(EV.CARD_REMOVED,function(){SND.burn();flashMsg="切除"});
on(EV.BATTLE_START,function(){FXQ.flush();playHold=null;heroAct=null;heroNum=null;selectedIdx=null;cardFx=null});
on(EV.BATTLE_OPEN,function(p){if(p.layer>=8)SND.flame();else if(p.layer>=5)SND.chant();else SND.drum()});
on(EV.BATTLE_END,function(){FXQ.flush();stopAmbient()});
on(EV.VICTORY,function(p){if(p.boss)SND.waan();else SND.notify()});
on(EV.DEATH,function(){flashMsg="404";SND.dogon();SND.waan()});
on(EV.DRAW,function(p){
  lastDrawn={uids:p.uids,at:Date.now()};
  if(Date.now()-lastDrawSndAt>130){lastDrawSndAt=Date.now();SND.drawCards()}
});
/* 札を使った：前の演出を最後まで進めてから（flush）、使う前の敵HP・防御を控えておく */
on(EV.CARD_PLAY,function(p){
  FXQ.flush();
  castGhost(p.handIdx);
  var b=S.battle;
  playHold=b?{hp:b.enemies.map(function(e){return e.hp}),eblock:b.enemies.map(function(e){return e.block}),
    block:b.block,hpHeld:false,blockHeld:false,shield:0,shieldSnd:false,seq:false,released:false}:null;
  selectedIdx=null;cardFx=null;
  /* 攻撃・防御を持たない技能（回復・バフ・デバフ・毒など）は、構えるだけの動き。攻撃/防御の合図が来たら playHold.seq 側が優先 */
  var cc=CARDS[p.id],cf=(cc&&cc.fx)||{};
  if(FX_LIVE&&playHold&&cc&&!cf.dmg&&!cf.block&&!cf.blockDesire&&!cf.blockPerFoe&&!cf.stageBlock)FXQ.push(castSeq());
});
/* 攻撃：斬撃音は命中の瞬間（attackSeq の 140ms）に鳴らす。鳴らす回数は従来どおり1回 */
on(EV.ATTACK,function(p){
  if(playHold&&!playHold.released&&!playHold.seq){playHold.hpHeld=true;playHold.seq=true;FXQ.push(attackSeq(p));return}
  SND.slash();
});
on(EV.ENEMY_HIT,function(p){hitFx[p.enemy.name+Math.random()]=p.amount});
on(EV.BOSS_PHASE2,function(){flashMsg="第2形態";SND.demonStart()});
on(EV.BLOCK,function(p){
  if(p.from==="corpse"){shieldGainFx={amount:p.amount,at:Date.now()};return}
  var snd=(p.from==="card"||p.from==="chip");
  /* 札1枚の中の防御（札・手順完了）は、命中か盾の瞬間にまとめて見せる */
  if(playHold&&!playHold.released&&(p.from==="card"||p.from==="procedure")){
    playHold.blockHeld=true;playHold.shield+=p.amount;if(snd)playHold.shieldSnd=true;
    if(!playHold.seq){playHold.seq=true;FXQ.push(guardSeq())}
    return;
  }
  shieldFxAt=Date.now();shieldGainFx={amount:p.amount,at:Date.now()};
  if(snd)SND.shield();
});
on(EV.HEAL,function(p){heroHpFrom=p.from;healFx={amount:p.amount,at:Date.now()};SND.heal()});
on(EV.SELF_DAMAGE,function(p){heroHpFrom=p.from;SND.dogon()});
on(EV.POWER,function(){SND.chant()});
on(EV.POISON,function(){SND.curse()});
on(EV.POISON_TICK,function(){SND.curse()});
var CARD_FX_LABEL={burn:"焼却",exhaust:"焼却",exhaustHand:"廃棄"};
on(EV.CARD_BURN,function(p){
  var c=CARDS[p.id];
  cardFx={kind:"burn",label:p.reason==="burnAll"?"呪い焼却 ×"+p.count:CARD_FX_LABEL[p.reason],name:c.name,img:cardArt(p.id),at:Date.now()};
  SND.burn();
});
on(EV.CARD_DISCARD,function(p){
  var c=CARDS[p.id];
  cardFx={kind:"discard",label:"手札"+p.count+(p.reason==="turnEnd"?"枚を捨札へ":"枚を捨てた"),name:c.name,img:cardArt(p.id),count:p.count,at:Date.now()};
  SND.discardFx();
});
on(EV.CARD_FX_CLEAR,function(){cardFx=null});
on(EV.PROCEDURE_COMPLETE,function(){flashMsg="執行";SND.dogon();SND.slash()});
on(EV.DESIRE,function(p){if(p.delta>0&&p.desire>=10&&!demonActive())SND.heartThump((p.desire-9)/11)});
on(EV.DEMON_START,function(){flashMsg="悪魔化";demonImpactAt=Date.now();SND.demonStart()});
on(EV.DEMON_END,function(){SND.demonEnd()});
on(EV.DEMON_TICK,function(){SND.dogon()});
on(EV.FORCE_CUT,function(){flashMsg="遮断"});
on(EV.MOTTO,function(){selectedIdx=null;SND.chant()});
on(EV.CHIP_USE,function(){selectedIdx=null;SND.notify()});
on(EV.TURN_END,function(){FXQ.flush();selectedIdx=null;lastDrawn={uids:[],at:0}});
on(EV.TURN_START,function(p){if(p.layer>=8)SND.flame()});
/* 敵の攻撃1回：構え(FOE_WINDUP) → 待ち300 → 命中(HERO_HIT：HP減少・爪痕・数字、HERO_HIT_SHOWN：音・揺れ)
   → 余韻660 → 戻り(FOE_ATTACK_END)。合計 約960ms（変更前と同じ）。待ちはゲーム側の sleepMs が刻む。
   受け手はキューに「今すぐ」積む（前の演出を終わらせてから同期で実行。ゲームの直後の render() に間に合わせる） */
on(EV.FOE_WINDUP,function(p){FXQ.push({name:"foeWindup",steps:[{at:0,fn:function(){
  attackingIdx=p.idx;actingIdx=-1;heroFx=null;if(p.hit===0)SND.windup()}}]},{now:true})});
on(EV.HERO_HIT,function(p){
  var key=Date.now()+Math.random(); /* この Math.random() は分割前の乱数の消費順を保つために残す（消さない・動かさない） */
  FXQ.push({name:"heroHit",steps:[{at:0,fn:function(){
    var ab=p.absorbed||0;
    heroHpFrom=p.from;heroFx={dmg:p.dmg,blocked:p.blocked,key:key,absorbed:ab};
    /* 防御の内訳：止めた分（青）／通った分（赤）。表示専用 */
    heroNum={txt:ab>0?'<span class="num-pass">通った'+(p.dmg>0?"−":"")+p.dmg+'</span><span class="num-stop">止めた'+ab+'</span>'
      :(p.blocked?"防御！被害0":"−"+p.dmg),blocked:!!p.blocked,key:key,at:Date.now()}}}]},{now:true});
});
on(EV.HERO_HIT_SHOWN,function(p){FXQ.push({name:"heroHitShown",steps:[{at:0,fn:function(){
  if(p.dmg>0){SND.claw()}else SND.blockHit();
}}]},{now:true})});
on(EV.FOE_ATTACK_END,function(){FXQ.push({name:"foeAttackEnd",steps:[{at:0,fn:function(){heroFx=null;attackingIdx=-1}}]},{now:true})});
on(EV.FOE_ACT,function(p){actingIdx=p.idx;actingKind=p.t||"";attackingIdx=-1;heroFx=null});
var FOE_INTENT_SND={buff:"foeBuff",buffall:"foeBuffAll",block:"foeBlock",blockall:"foeBlockAll",blockbuff:"foeBlock",
  heal:"foeHeal",healall:"foeHealAll",steal:"foeSteal",curse:"curse",summon:"foeSummon",
  procback:"curse",net:"foeBlockAll",pweak:"curse"};
on(EV.FOE_INTENT,function(p){
  if(p.t==="desireatk"){SND.curse();return}
  if(p.t==="curseatk"){SND.curse();if(p.dmg>0)SND.claw();return}
  var snd=FOE_INTENT_SND[p.t];if(snd&&SND[snd])SND[snd]();
});
on(EV.FOE_ACT_END,function(){actingIdx=-1});
on(EV.FOE_PHASE_END,function(){heroFx=null;attackingIdx=-1;actingIdx=-1});
/* 画像が読めないとき（ファイル未作成・名前違い）は仮画像に差し替える */
document.addEventListener("error",function(ev){
  var t=ev.target;
  if(t&&t.tagName==="IMG"&&t.classList&&t.classList.contains("head-img")){
    /* 首画像が読めないときは「？」仮画像を出さず、首トロフィーごと隠す */
    var wrap=t.closest?t.closest(".head-trophy"):null;
    if(wrap)wrap.style.display="none";else t.style.display="none";
    return;
  }
  if(t&&t.tagName==="IMG"&&t.getAttribute("src")!==ASSET_PLACEHOLDER){t.setAttribute("src",ASSET_PLACEHOLDER)}
},true);

/* ---- 首トロフィー（表示専用・2026-12-17）：倒した敵IDを層ごとに覚え、次の層の戦闘で腰から吊って見せる。ゲーム状態は触らない ---- */
var HEAD_ART_DIR="assets/heads/";
var headByLayer={},headLastKill=null;
function headArtOf(id){return HEAD_ART_DIR+id+".webp"}
/* 記録がないとき：1つ前の層の代表敵＝ENEMIESの並びで tier===層-1 の先頭の敵（出現の主敵は tier が 層-1〜層+1 から選ばれるため、tier=層-1 が「その層に相当する敵」） */
function headFallbackId(L){
  var t=L-1;if(t<1||typeof ENEMIES==="undefined")return null;
  for(var i=0;i<ENEMIES.length;i++)if(ENEMIES[i].tier===t)return ENEMIES[i].id;
  return null;
}
/* 首画像が実在する敵IDだけを許す（召喚の子 id="summon" や旧セーブの未知IDで「？」にしない） */
function headValidId(id){
  if(!id||id==="core"||typeof ENEMIES==="undefined")return null;
  for(var i=0;i<ENEMIES.length;i++)if(ENEMIES[i].id===id)return id;
  return null;
}
function headIdForLayer(L){
  if(!(L>1))return null;
  return headValidId(headByLayer[L-1])||headFallbackId(L);
}
on(EV.NEW_GAME,function(){headByLayer={};headLastKill=null});
on(EV.REVIVE,function(){headByLayer={};headLastKill=null});
on(EV.BATTLE_START,function(){headLastKill=null});
on(EV.ENEMY_HIT,function(p){if(p.enemy&&p.enemy.hp<=0){var hid=headValidId(p.enemy.art||p.enemy.id);if(hid)headLastKill=hid}});
on(EV.BATTLE_END,function(p){
  if(!p.won||!S.run||!S.battle)return;
  var id=headValidId(headLastKill);
  if(!id){var en=S.battle.enemies;for(var i=en.length-1;i>=0&&!id;i--)id=headValidId(en[i].art||en[i].id)}
  if(id)headByLayer[S.run.layer]=id;
});
