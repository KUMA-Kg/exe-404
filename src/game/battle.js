"use strict";
/* src/game/battle.js — 戦闘：手順、欲望・悪魔化、札の効果、敵の手番、勝敗。見た目・音は書かず emit で合図する。（ゲーム担当） */
var DEMON_THRESHOLD=20,DEMON_TICK=12,SHARD_MAX=10;
/* 敵の手番中は true。入力を受け付けない（画面側も読む） */
var enemyPhase=false;
function demonActive(){return !!(S.run&&S.run.demonTurns>0)}
function demonBonus(){return demonActive()?4:0}
function startDemon(){
  S.run.demonTurns=2+Math.floor(Math.random()*3); /* 2〜4ターン */
  S.run.desire=Math.max(0,S.run.desire-DEMON_THRESHOLD);
  if(S.battle){S.battle.stage=2;blog("悪魔化。死体の目が開き、操演が逆転した（"+S.run.demonTurns+"ターン）。ターン終了ごとに"+DEMON_TICK+"ダメージ。")}
  emit(EV.DEMON_START,{turns:S.run.demonTurns});
}
function addDesire(n){
  if(!S.run||n===0)return;
  var before=Math.floor(S.run.desire/15);
  S.run.desire=Math.max(0,S.run.desire+n);
  var after=Math.floor(S.run.desire/15);
  if(after>before&&S.battle){var c=pick(CURSES);S.battle.discard.push({id:c,up:false,uid:uid()});blog("欲望が閾値を越えた。「"+CARDS[c].name+"」が捨札に混ざった。")}
  emit(EV.DESIRE,{delta:n,desire:S.run.desire});
  if(S.battle&&!demonActive()&&S.run.desire>=DEMON_THRESHOLD)startDemon();
}
function blog(m){if(S.battle){S.battle.log.push(m);if(S.battle.log.length>4)S.battle.log.shift()}}
/* 狙いカーソルは画面の枠順（左→右）で管理する。強敵・ボスは配列先頭でも右端の枠にいるため、
   配列番号ではなく enemy.slot を正とする。召喚は倒れた敵の枠へ入り、枠が増える場合は強敵が右へ送られる。 */
function foeSlot(e,i){return e&&typeof e.slot==="number"?e.slot:i}
function assignInitialFoeSlots(foes,kind){
  var eliteSide=(kind==="elite"||kind==="boss");
  foes.forEach(function(e,i){e.slot=eliteSide?(i===0?foes.length-1:i-1):i});
}
var ensuringFoeSlots=false;
function ensureFoeSlots(){
  var b=S.battle;if(!b||ensuringFoeSlots)return;
  if(b.enemies.every(function(e){return typeof e.slot==="number"}))return;
  if(b.enemies.every(function(e){return typeof e.slot!=="number"})){assignInitialFoeSlots(b.enemies,b.kind);return}
  ensuringFoeSlots=true;
  try{b.enemies.forEach(function(e){if(typeof e.slot!=="number")assignSummonSlot(e)})}
  finally{ensuringFoeSlots=false}
}
function aliveFoeIndexesBySlot(){
  var b=S.battle;if(!b)return[];
  ensureFoeSlots();
  return b.enemies.map(function(e,i){return i}).filter(function(i){return b.enemies[i].hp>0})
    .sort(function(a,c){return foeSlot(b.enemies[a],a)-foeSlot(b.enemies[c],c)||a-c});
}
function leftmostAliveTarget(){
  var alive=aliveFoeIndexesBySlot();
  return alive.length?alive[0]:-1;
}
/* 狙っていた敵が倒れたら、処理の終わりに右隣の生存敵へ移す。右にいなければ左端へ戻る。
   狙いが生きていれば動かさない。全滅時は -1（カーソルなし）。 */
function retargetAfterDeath(){
  var b=S.battle;if(!b)return -1;
  ensureFoeSlots();
  var cur=b.enemies[b.target];
  if(cur&&cur.hp>0)return b.target;
  var alive=aliveFoeIndexesBySlot();
  if(!alive.length){b.target=-1;return -1}
  if(cur){
    var deadSlot=foeSlot(cur,b.target);
    var right=alive.filter(function(i){return foeSlot(b.enemies[i],i)>deadSlot});
    b.target=right.length?right[0]:alive[0];
  }else b.target=alive[0];
  return b.target;
}
function assignSummonSlot(child){
  var b=S.battle;if(!b){child.slot=0;return child.slot}
  ensureFoeSlots();
  var holders=[];
  b.enemies.forEach(function(e,i){if(e!==child)holders[foeSlot(e,i)]=e});
  for(var s=0;s<holders.length;s++){
    if(!holders[s]||holders[s].hp<=0){child.slot=s;return child.slot}
  }
  var ns=holders.length,last=ns-1;
  if((b.kind==="elite"||b.kind==="boss")&&last>=0&&holders[last]===b.enemies[0]&&b.enemies[0].hp>0){
    b.enemies[0].slot=ns;child.slot=last;
  }else child.slot=ns;
  return child.slot;
}
function startBattle(kind){
  enemyPhase=false;emit(EV.BATTLE_START,{kind:kind});
  var L=S.run.layer,elite=(kind==="elite");
  var scale=1+S.meta.clears*0.12;
  if(!S.run.encounter)genEncounter();
  var enc=S.run.encounter;
  var mainDef=(kind==="boss")?ENEMY_BY_ID.scales:(kind==="core101")?ENEMY_BY_ID.core:ENEMY_BY_ID[enc.main];
  var compIds=(kind==="boss"||kind==="core101")?[]:enc.companions.slice();
  if(elite&&compIds.length===0&&L>=3){ /* 強敵は単独では来ない */
    var extra=ENEMIES.filter(function(e){return e.id!==mainDef.id&&e.tier<=L&&e.id!=="core"&&e.id!=="scales"});
    if(extra.length)compIds.push(pick(extra).id);
  }
  var count=1+compIds.length;
  var mainHpMul=count>=3?0.90:(count===2?0.97:1);
  /* 敵は層で強化：HPは層ごとの基準HP（HP_CURVE）の比で1回だけ掛ける。攻撃+1/3層（第1層が基準）。
     以前は HP_CURVE の比に加えて HP+7%/層 も掛けており、ボスが想定130→212になっていた（opus-fix 2026-12-17） */
  var layerAtk=Math.floor((L-1)/LAYER_ATK_STEP);
  var foes=[makeEnemy(mainDef,elite,scale,{
    hpMul:mainHpMul*HP_CURVE[L]/HP_CURVE[mainDef.tier]*(elite?ELITE_HP:1)*((S.run.weakfoe&&L<=3)?0.8:1),
    atkAdj:Math.round((L-mainDef.tier)*1.2)+layerAtk})];
  compIds.forEach(function(id){
    var d=ENEMY_BY_ID[id];
    foes.push(makeEnemy(d,false,scale,{
      hpMul:(count>=3?0.30:0.34)*HP_CURVE[L]/HP_CURVE[d.tier]*((S.run.weakfoe&&L<=3)?0.8:1),
      atkAdj:Math.round((L-d.tier)*0.9)+layerAtk,atkMul:0.55,supMul:0.65,small:true}));
  });
  var bossPlan=null,bossNote="";
  if(kind==="boss"){
    bossPlan=S.run.bossPlan||"front";S.run.bossPlan=null;
    var rage=(S.run.afterRest?1:0)+(bossPlan==="heal"?1:0);
    if(rage){foes[0].atkUp+=BOSS_RAGE_ATK*rage;foes[0].hp=foes[0].maxhp=Math.round(foes[0].maxhp*(1+BOSS_RAGE_HP*rage));
      bossNote+="悪魔が昂ぶっている（"+bossRageText(rage)+"）。"}
    if(bossPlan==="chip"){foes[0].block+=BOSS_CHIP_ARMOR;bossNote+="待つ間に鱗が厚くなった（防御"+BOSS_CHIP_ARMOR+"）。"}
    if(bossPlan==="front")bossNote+="先手を取った（"+bossFrontText()+"）。";
  }
  if(kind==="core101"){ /* 10.1コア戦: 戦闘画面の死にイベント。HP999・攻撃999（2026-12-18 熊谷指示） */
    foes[0].name="コア";foes[0].hp=foes[0].maxhp=999;foes[0].pattern=[{t:"atk",v:999}];foes[0].idx=0;foes[0].block=0;foes[0].atkUp=0;
  }
  assignInitialFoeSlots(foes,kind);
  var rested=S.run.afterRest;S.run.afterRest=false;
  var draw=S.run.deck.map(function(d){return{id:d.id,up:d.up,uid:uid()}});
  S.battle={kind:kind,enemies:foes,drawPile:shuffle(draw),discard:[],exhaustPile:[],hand:[],energy:3,block:S.run.armor?6:0,stage:demonActive()?2:0,completions:0,turn:1,target:0,buffNext:0,log:[],over:false,mottoCount:0,mottoTurn:0,chipUsed:false,chainTurn:0,chainEnergyUsed:false,exhausted:0,netNext:false,atkWeak:0,showLine:true,str:0,thorns:0,blockNext:0,drawNext:0,energyNext:0,energyPerTurn:0};
  S.battle.target=leftmostAliveTarget(); /* 最初のカーソルは画面左端の生存敵 */
  S.run.elite=elite;
  var names=foes.map(function(e){return e.name}).join("、");
  blog(names+"が現れた。"+(kind==="core101"?"ボスが持っていたコアが、青い炎のまま残っている。砕けば終わる。はずだった。":kind==="boss"?"目的の悪魔だ。駆除する。":foes.length>1?"群れだ。":"")+(rested&&kind!=="boss"?"休憩の代償だ。":"")+(S.run.corpse?"借りた肉がつぶやく。「"+S.run.corpse.line+"」":"糸だけが空を切る。まだ肉を借りていない。")+(demonActive()?"悪魔化は続いている（残り"+S.run.demonTurns+"ターン）。":""));
  if(bossNote)blog(bossNote);
  var extraDraw=0;
  if(bossPlan==="front"){S.battle.energy+=BOSS_FRONT_ENERGY;extraDraw+=BOSS_FRONT_DRAW}
  /* 6. 借りた死体の癖（opus-fix 2026-12-17） */
  var cfx=corpseFx();
  if(cfx){
    var cid=S.run.corpse.id;
    if(cid==="jill"){S.battle.block+=5;emit(EV.BLOCK,{amount:5,from:"corpse"})}
    if(cid==="delivery")extraDraw+=1;
    if(cid==="farmer")foes.forEach(function(e){e.poison=(e.poison||0)+2});
    if(cid==="fisher")foes[0].weak+=1;
    blog("借りた肉の癖「"+cfx.nm+"」："+cfx.short+"。");
  }
  drawCards(5+extraDraw);S.screen="battle";save();
  emit(EV.BATTLE_OPEN,{layer:L});
}
function toExhaust(inst){if(!inst)return;var b=S.battle;if(!b.exhaustPile)b.exhaustPile=[];b.exhaustPile.push(inst);b.exhausted=(b.exhausted||0)+1}
function drawCards(n){
  var b=S.battle,drawn=[];
  for(var i=0;i<n;i++){
    if(b.drawPile.length===0){if(b.discard.length===0)break;b.drawPile=shuffle(b.discard);b.discard=[];blog("捨札を再同期した。")}
    if(b.hand.length>=10)break;
    var inst=b.drawPile.pop();b.hand.push(inst);drawn.push(inst.uid);
  }
  if(drawn.length)emit(EV.DRAW,{uids:drawn});
}
function totalIncoming(){return S.battle.enemies.reduce(function(s,e){return s+(e.hp>0?intentAtk(e):0)},0)}
/* 被害予測：ターン終了〜敵行動で実際に減るHPと、防御で止まる量を、endTurn と同じ順序で計算だけする。
   順: 手札の呪い（終了時ダメージ・欲望で悪魔化）→ 毒（敵が死ぬ／ボス第2形態で行動が変わる）→
       悪魔化の代償（防御を最大6消費してから敵攻撃）→ 敵行動（全体強化・回復・荊で攻撃者が死ぬ、まで）。
   旧表示式は防御を敵攻撃と悪魔代償で二重に数え、毒死・全体強化・荊・呪い経由の悪魔化を見ていなかった（2026-12-19修正）。 */
function predictedHurt(extraBlock){
  var b=S.battle,r=S.run;
  var hp=r.hp,block=b.block+(extraBlock||0),hurt=0,blocked=0,demonHurt=0;
  var desire=r.desire,demon=demonActive();
  var foes=b.enemies.map(function(e){return{id:e.id,hp:e.hp,maxhp:e.maxhp,weak:e.weak,vuln:e.vuln,poison:e.poison||0,atkUp:e.atkUp,idx:e.idx,pattern:e.pattern,phase2:!!e.phase2}});
  function phase2(e){
    if((e.id==="core"||e.id==="scales")&&e.hp>0&&e.hp<=(e.id==="scales"?Math.floor(e.maxhp/2):CORE_PHASE2_HP)&&!e.phase2){
      e.phase2=true;e.pattern=[{t:"atk",v:16},{t:"summon"},{t:"block",v:8,menace:1},{t:"atk",v:24}];e.idx=0;
      if(e.id==="scales"){e.weak=0;e.vuln=0;e.poison=0}
    }
  }
  /* 1. 手札の呪い（防御では防げない）。欲望が閾値を越えると悪魔化し、そのターンの代償も払う */
  b.hand.forEach(function(inst){
    var fx=CARDS[inst.id].fx;
    if(fx.endDmg){hurt+=fx.endDmg;hp-=fx.endDmg}
    if(fx.endDesire){desire+=fx.endDesire;if(!demon&&desire>=DEMON_THRESHOLD){demon=true;desire-=DEMON_THRESHOLD}}
  });
  if(hp<=0)return{hurt:hurt,blocked:blocked,demon:demonHurt};
  /* 行動を残した分と自然冷却で欲望が下がる。addDesire は下がる場合も閾値を判定するので、
     欲望20以上で悪魔化していない状態だとここで悪魔化して代償を払う */
  if(b.energy>0){desire=Math.max(0,desire-2*b.energy);
    if(!demon&&desire>=DEMON_THRESHOLD){demon=true;desire-=DEMON_THRESHOLD}}
  desire=Math.max(0,desire-1);
  if(!demon&&desire>=DEMON_THRESHOLD){demon=true;desire-=DEMON_THRESHOLD}
  /* 2. 毒：敵が行動前に死ぬ／ボスが第2形態になって行動が変わる */
  foes.forEach(function(e){
    if(e.hp>0&&e.poison>0){e.hp-=e.poison+(e.vuln>0?2:0);e.poison--;phase2(e)}
  });
  if(foes.every(function(e){return e.hp<=0}))return{hurt:hurt,blocked:blocked,demon:demonHurt};
  /* 3. 悪魔化の代償：防御を最大6まで先に消費する */
  if(demon){
    var db=Math.min(block,6);block-=db;blocked+=db;demonHurt=DEMON_TICK-db;hurt+=demonHurt;hp-=demonHurt;
    if(hp<=0)return{hurt:hurt,blocked:blocked,demon:demonHurt};
  }
  /* 4. 敵行動（配列順。召喚の子はこのターン行動しない） */
  var shards=r.shards;
  var actorsN=foes.length; /* 召喚の子はこのターン行動しない */
  for(var ai=0;ai<actorsN;ai++){
    var e=foes[ai];if(e.hp<=0)continue;
    var it=e.pattern[e.idx%e.pattern.length];
    if(it.t==="atk"||it.t==="desireatk"){
      var hits=it.hits||1;
      for(var h=0;h<hits;h++){
        var v=it.v+e.atkUp;if(e.weak>0)v=Math.floor(v*0.75);
        var bl=Math.min(block,v);block-=bl;blocked+=bl;v-=bl;
        hurt+=v;hp-=v;
        if(b.thorns>0&&e.hp>0){e.hp-=b.thorns;phase2(e)}
        if(hp<=0||e.hp<=0)break;
      }
    }else if(it.t==="curseatk"){
      var cv=it.v+e.atkUp;if(e.weak>0)cv=Math.floor(cv*0.75);
      var cbl=Math.min(block,cv);block-=cbl;blocked+=cbl;cv-=cbl;
      hurt+=cv;hp-=cv;
    }
    else if(it.t==="buff")e.atkUp+=it.v;
    else if(it.t==="buffall")foes.forEach(function(x){if(x.hp>0)x.atkUp+=it.v});
    else if(it.t==="heal")e.hp=Math.min(e.maxhp,e.hp+it.v);
    else if(it.t==="healall")foes.forEach(function(x){if(x.hp>0)x.hp=Math.min(x.maxhp,x.hp+it.v)});
    else if(it.t==="steal"){if(shards>0)shards--}
    else if(it.t==="summon"){
      if(foes.filter(function(x){return x.hp>0}).length<3)foes.push({id:"summon",hp:it.hp||24,maxhp:it.hp||24,weak:0,vuln:0,poison:0,atkUp:0,idx:0,pattern:[{t:"atk",v:it.atk||8}],phase2:false});
      else e.atkUp+=2;
    }
    if(hp<=0)break;
  }
  return{hurt:hurt,blocked:blocked,demon:demonHurt};
}
function cardDmg(inst){
  var c=CARDS[inst.id],fx=c.fx;if(!fx.dmg)return 0;
  var d=fx.dmg+(inst.up?(fx.upDmg!=null?fx.upDmg:3):0)+demonBonus(); /* 強化後の火力下げ分は fx.upDmg（2026-12-18） */
  if(S.battle&&S.battle.str)d+=S.battle.str;
  if(fx.shardDmg)d+=Math.min(10,S.run.shards);
  if(fx.exhaustDmg&&S.battle)d+=Math.min(fx.exhaustCap||12,(S.battle.exhausted||0)*fx.exhaustDmg);
  if(fx.symBonus&&S.battle&&S.battle.stage===1)d+=fx.symBonus;
  if(fx.stageDmg&&S.battle&&c.stage>=0&&c.stage===S.battle.stage)d+=fx.stageDmg; /* 手順の段に沿って使うと強い */
  if(fx.desireDmg&&S.run.desire>=10)d+=fx.desireDmg; /* 欲望10以上で強い */
  if(fx.demonDmg&&demonActive())d+=fx.demonDmg; /* 悪魔化中で強い */
  if(fx.curseDmg&&S.battle){var curseN=S.battle.hand.concat(S.battle.discard).filter(function(x){return CARDS[x.id].rarity==="curse"}).length;d+=Math.min(3,curseN)*fx.curseDmg} /* 呪いを抱えるほど強い */
  if(fx.dmgHand&&S.battle){
    var others=S.battle.hand.length-(S.battle.hand.indexOf(inst)>=0?1:0);
    d+=Math.min(12,Math.max(0,others)*fx.dmgHand);
  }
  if(fx.dmgDesire)d+=Math.min(10,Math.floor(S.run.desire/2));
  if(fx.desireScale)d+=Math.min(fx.desireCap||14,S.run.desire); /* 欲望スケール執行 */
  if(S.battle&&(fx.dmgStatus||fx.dmgExecute)){
    var t=S.battle.enemies[S.battle.target]; /* 対象厳守：選択中の敵だけを見る。死亡時はボーナスなし */
    if(t&&t.hp>0&&fx.dmgStatus&&(t.weak>0||t.vuln>0))d+=fx.dmgStatus;
    if(t&&t.hp>0&&fx.dmgExecute&&t.hp<=t.maxhp*(fx.executePct||0.3))d*=2;
  }
  if(S.battle&&S.battle.buffNext)d+=S.battle.buffNext;
  if(S.battle&&S.battle.atkWeak)d=Math.floor(d*0.75); /* 出席簿：次の攻撃-25% */
  return d;
}
function returnStolen(e){
  if(e.hp<=0&&(e.stolenChips||0)>0){
    var n=e.stolenChips;e.stolenChips=0;var got=addShards(n);
    blog(e.name+"を倒し、盗まれたチップ"+got+"個を取り戻した（所持"+S.run.shards+"/10）。"+(got<n?"上限で"+(n-got)+"個は戻らなかった。":""));
  }
}
function damageEnemy(e,amount){
  if(e.hp<=0)return 0;
  var total=amount;
  if(e.vuln>0)total=Math.floor(total*1.5);
  var blocked=Math.min(e.block,total);e.block-=blocked;total-=blocked;
  e.hp-=total;emit(EV.ENEMY_HIT,{enemy:e,amount:total});
  corePhase2(e);returnStolen(e);
  e._hit=total;e._hitAt=Date.now();
  return total;
}
/* ボスの第2形態。HPが減るどの経路（札・手順完了・毒・荊）でも同じ条件で入る（以前は damageEnemy だけだった） */
var CORE_PHASE2_HP=45,CORE_PHASE2_BLOCK=20;
function corePhase2(e){
  if((e.id==="core"||e.id==="scales")&&e.hp>0&&e.hp<=(e.id==="scales"?Math.floor(e.maxhp/2):CORE_PHASE2_HP)&&!e.phase2){e.phase2=true;e.pattern=[{t:"atk",v:16},{t:"summon"},{t:"block",v:8,menace:1},{t:"atk",v:24}];e.idx=0;e.block+=CORE_PHASE2_BLOCK;if(e.id==="scales"){e.weak=0;e.vuln=0;e.poison=0;blog("招かれた鱗が脱皮した。弱体が剥がれ、脱いだ皮が装甲+"+CORE_PHASE2_BLOCK+"。")}else blog("悪魔のコアが割れた。第2形態。装甲+"+CORE_PHASE2_BLOCK+"、行動が変わる。");emit(EV.BOSS_PHASE2,{enemy:e})}
}
function checkWin(){
  var b=S.battle;
  if(b.enemies.every(function(e){return e.hp<=0})&&!b.over){
    b.over=true;enemyPhase=false;emit(EV.BATTLE_END,{won:true});S.run.kills++;
    var boss=b.kind==="boss";
    var mainFoe=b.enemies[0];
    if(boss){S.corpseNote="悪魔の鱗には糸が届かない。触れた糸が、鱗に変わる。"}
    else if(mainFoe&&NO_CORPSE[mainFoe.id]){S.corpseNote="白い布をかけた。この肉は、操演素材にしない。"}
    else if(mainFoe){S.run.corpse={id:mainFoe.id,name:mainFoe.name,line:mainFoe.line};
      var gotFx=corpseFx();
      S.corpseNote="肉、取得。自我、停止。呪い、残存。「"+mainFoe.name+"」の手、借用。"+(gotFx?"癖「"+gotFx.nm+"」："+gotFx.short+"（次の戦闘から）。":"")}
    S.chipPickup=(Math.random()<0.5)?addShards(1):0; /* ステージクリア後、チップを拾えるかは50%。拾えたら+1（初期0・上限10、熊谷指示2026-12-18） */
    if(b.kind==="elite"&&ELITE_MAXHP){S.run.maxhp+=ELITE_MAXHP;S.run.hp+=ELITE_MAXHP} /* 強敵の外殻で補強 */
    S.run.desire=Math.max(0,S.run.desire-6);
    if(!boss)S.run.hp=Math.min(S.run.maxhp,S.run.hp+(S.run.elite?7:4));
    S.demonEnded=false;
    if(demonActive()){ /* 悪魔化は戦闘終了で解除。残りターンの代償は払わない */
      S.run.demonTurns=0;S.run.desire=Math.min(S.run.desire,10);S.demonEnded=true;emit(EV.DEMON_END,{by:"battleEnd"});
    }
    if(boss){S.meta.clears++;S.bossReward=true;S.reward=makeReward("boss");S.screen="reward";S.battle=null;emit(EV.VICTORY,{boss:true})}
    else{S.bossReward=false;S.reward=makeReward(b.kind==="elite"?"elite":"normal");S.screen="reward";emit(EV.VICTORY,{boss:false})}
    save();return true;
  }
  return false;
}
function advanceStage(fromCard){
  var b=S.battle;
  if(b.stage>=2){completeProcedure();return}
  b.stage++;
  emit(EV.PROCEDURE_STEP,{stage:b.stage}); /* 表示専用：照準(1)・執行(2)に進んだ */
}
function completeProcedure(perAttack){
  var b=S.battle;b.completions++;b.stage=demonActive()?2:0;
  b.chainTurn=(b.chainTurn||0)+1; /* このターンの手順完了回数＝連鎖 */
  var chain=b.chainTurn>=2;
  var bonus=(perAttack?(4+b.completions):(5+S.run.layer+b.completions))+corpseProcBonus();
  if(chain)bonus+=6; /* 連鎖：同じターンに2回目以降の手順完了は+6 */
  var t=b.enemies[b.target]&&b.enemies[b.target].hp>0?b.enemies[b.target]:null; /* 対象厳守：処理中は別敵へ移らない。カーソル移動は処理後 */
  if(t){damageEnemy(t,bonus);blog((chain?"手順連鎖！":"手順完了。")+"死体の手が斬った。完了効果 "+bonus+" ダメージ。")}
  else blog("手順完了。だが狙いが倒れている。完了効果の斬撃は空を切った。");
  if(!perAttack){drawCards(1);b.block+=3;emit(EV.BLOCK,{amount:3,from:"procedure"});blog("手順が通った。防御+3、1枚引いた。")}
  if(chain&&!b.chainEnergyUsed){b.chainEnergyUsed=true;b.energy+=1;blog("連鎖が回路を回した。行動+1。")}
  if(b.procPower){b.block+=4;addDesire(2);blog("手順完了トリガー。防御+4、欲望+2。")}
  emit(EV.PROCEDURE_COMPLETE,{bonus:bonus,chain:chain});
}
/* 単体札（単体攻撃・弱体・亀裂・毒・毒拡散の起点）は選択中の敵だけに当たる。全体札は生存敵全体。
   狙いが倒れた場合は、その処理が終わった後に右隣（いなければ左端）へカーソルが移る。 */
function needsTarget(fx){return !!((fx.dmg&&!fx.all)||fx.weak||fx.vuln||fx.poison||fx.poisonSpread)}
function targetAlive(){var b=S.battle;return !!(b&&b.enemies[b.target]&&b.enemies[b.target].hp>0)}
function playCard(handIdx){
  var b=S.battle;if(!b||b.over)return;
  var inst=b.hand[handIdx];if(!inst)return;
  var c=CARDS[inst.id],fx=c.fx;
  if(c.cost> b.energy)return;
  if(needsTarget(fx)&&!targetAlive())retargetAfterDeath();
  if(needsTarget(fx)&&!targetAlive()){blog("狙える敵がいない。");render();return}
  if(fx.curse&&fx.curse!=="edible"&&fx.curse!=="return")return;
  emit(EV.CARD_PLAY,{id:inst.id,handIdx:handIdx});
  var fxShown=false; /* 焼却・捨札の演出を既に出したか（出していなければ最後に「焼却」を出す） */
  b.energy-=c.cost;b.hand.splice(handIdx,1);
  var upBonus=inst.up?3:0;
  if(fx.dmg){
    var d=cardDmg(inst),hits=fx.hits||1;
    for(var h=0;h<hits;h++){
      if(fx.all){b.enemies.forEach(function(e){damageEnemy(e,d)})}
      else{var t=b.enemies[b.target];if(!t||t.hp<=0)break;damageEnemy(t,d)} /* 対象厳守：途中で倒れたら残りヒットは消える */
    }
    if(b.atkWeak){b.atkWeak=0;blog("出席簿の弱体が解けた。")}
    b.buffNext=0;emit(EV.ATTACK,{id:inst.id,dmg:d,hits:hits,all:!!fx.all});
    blog("「"+c.name+"」"+(fx.all?"全体に":"")+d+(hits>1?"×"+hits:"")+"ダメージ。");
  }
  var stageMatch=(c.stage>=0&&c.stage===b.stage);
  var blockGain=(fx.block?fx.block+upBonus:0)+(fx.blockDesire?Math.min(14,S.run.desire)+(inst.up?3:0):0)+(fx.blockPerFoe?fx.blockPerFoe*b.enemies.filter(function(e){return e.hp>0}).length:0)+(fx.stageBlock&&stageMatch?fx.stageBlock:0);
  if(blockGain>0){b.block+=blockGain;emit(EV.BLOCK,{amount:blockGain,from:"card"});blog("防御+"+blockGain+"。金属の盾が鳴った。")}
  else if(fx.block||fx.blockDesire)blog("防御は増えなかった。欲望が、足りない。");
  if(fx.heal){
    var hpBeforeHeal=S.run.hp;
    S.run.hp=Math.min(S.run.maxhp,S.run.hp+fx.heal+upBonus);
    var healed=S.run.hp-hpBeforeHeal;
    emit(EV.HEAL,{from:hpBeforeHeal,amount:healed});
    blog("回復+"+healed+"。緑の光が素体を巡った。");
  }
  if(fx.buff||(fx.stageBuff&&stageMatch)){var buffGain=(fx.buff?fx.buff+upBonus:0)+((fx.stageBuff&&stageMatch)?fx.stageBuff:0);b.buffNext+=buffGain;blog("次の攻撃+"+buffGain+"。")}
  if(fx.weak){var wt=b.enemies[b.target];if(wt&&wt.hp>0)wt.weak+=fx.weak+((fx.stageWeak&&stageMatch)?fx.stageWeak:0)}
  if(fx.weakAll||(fx.stageWeakAll&&stageMatch)){var weakAllN=(fx.weakAll||0)+((fx.stageWeakAll&&stageMatch)?fx.stageWeakAll:0);b.enemies.forEach(function(e){if(e.hp>0)e.weak+=weakAllN});blog("群れの輪唱がずれた。全体を弱体"+weakAllN+"ターン。")}
  if(fx.vuln){var vt=b.enemies[b.target];if(vt&&vt.hp>0)vt.vuln+=fx.vuln+((fx.stageVuln&&stageMatch)?fx.stageVuln:0);blog("亀裂を刻んだ。")}
  if(fx.vulnAll){b.enemies.forEach(function(e){if(e.hp>0)e.vuln+=fx.vulnAll});blog("弱点を群れに共有した。")}
  if(fx.shard){var gotShard=addShards(fx.shard);blog(gotShard>0?"記憶片チップ+"+gotShard+"（所持"+S.run.shards+"/10）。":"チップは上限10。これ以上持てない。");
    if(fx.shardDrawAt&&S.run.shards>=fx.shardDrawAt){drawCards(1);blog("チップが"+fx.shardDrawAt+"個以上ある。写しが1枚引いた。")}}
  if(fx.str){b.str=(b.str||0)+fx.str;blog("出力増幅。この戦闘中、攻撃+"+b.str+"。");emit(EV.POWER,{kind:"str"})}
  if(fx.thorns){b.thorns=(b.thorns||0)+fx.thorns;blog("荊+"+fx.thorns+"（合計"+b.thorns+"）。触れる者は傷つく。")}
  if(fx.poison){var pt=b.enemies[b.target];
    if(pt&&pt.hp>0){pt.poison=(pt.poison||0)+fx.poison;blog(pt.name+"に毒"+fx.poison+"（合計"+pt.poison+"）。")}emit(EV.POISON,{all:false})}
  if(fx.poisonAll){b.enemies.forEach(function(e){if(e.hp>0)e.poison=(e.poison||0)+fx.poisonAll});blog("猛毒の霧。敵全員に毒"+fx.poisonAll+"。");emit(EV.POISON,{all:true})}
  if(fx.stagePoison&&stageMatch){var spt=b.enemies[b.target];if(spt&&spt.hp>0){spt.poison=(spt.poison||0)+fx.stagePoison;blog("照準が合った。毒+"+fx.stagePoison+"。")}}
  if(fx.poisonSpread){var pst=b.enemies[b.target];var spread=(pst&&pst.hp>0)?Math.floor((pst.poison||0)/2):0;
    if(spread>0){b.enemies.forEach(function(e){if(e.hp>0)e.poison=(e.poison||0)+spread});blog("腐食ログが拡散した。敵全体に毒"+spread+"。");emit(EV.POISON,{all:true})}else blog("拡散する毒は、なかった。")}
  if(fx.shardIfZero&&S.run.shards<=0){addShards(1);blog("替えの部品からチップ+1。")}
  if(fx.chipUsedDraw&&b.chipUsed){drawCards(1);blog("チップ回収。1枚引いた。")}
  if(fx.blockNext){b.blockNext=(b.blockNext||0)+fx.blockNext;blog("次のターン、防御+"+fx.blockNext+"。")}
  if(fx.drawNext){b.drawNext=(b.drawNext||0)+fx.drawNext;blog("次のターン、"+fx.drawNext+"枚多く引く。")}
  if(fx.energyNext){b.energyNext=(b.energyNext||0)+fx.energyNext;blog("次のターン、行動+"+fx.energyNext+"。")}
  if(fx.energyPerTurn){b.energyPerTurn=(b.energyPerTurn||0)+fx.energyPerTurn;b.desirePerTurn=(b.desirePerTurn||0)+(fx.desirePerTurn||2);blog("欲望機関が回り始めた。毎ターン、行動+"+b.energyPerTurn+"、欲望+"+b.desirePerTurn+"。");emit(EV.POWER,{kind:"engine"})}
  if(fx.procPower){b.procPower=true;blog("手順完了トリガーが常駐した。手順完了のたび防御+4、欲望+2。");emit(EV.POWER,{kind:"proc"})}
  if(fx.chipAdvance){b.chipAdvance=true;blog("チップ起動が常駐した。チップを使うと手順が1段進む。")}
  if(fx.mottoChip){b.mottoChip=true;blog("もっと拡張が常駐した。「もっと」のHP代償をチップ1個で肩代わりできる（1戦1回）。")}
  if(fx.selfDmg){var hpBeforeSelf=S.run.hp;S.run.hp-=fx.selfDmg;blog("限界駆動の代償。HP-"+fx.selfDmg+"。");emit(EV.SELF_DAMAGE,{from:hpBeforeSelf,amount:fx.selfDmg})}
  if(fx.energy)b.energy+=fx.energy;
  if(fx.desire){var dn=fx.desire;if(dn>0&&S.run.cool&&(inst.id==="motto"||inst.id==="mottomotto"))dn=Math.max(0,dn-1);addDesire(dn)}
  if(fx.demonExtend&&demonActive()){S.run.demonTurns=Math.min(6,S.run.demonTurns+fx.demonExtend);blog("悪魔化の保険。持続+"+fx.demonExtend+"ターン（残り"+S.run.demonTurns+"）。")}
  if(fx.demonReset){
    var wasDemon=demonActive();
    S.run.demonTurns=0;S.run.desire=0;
    if(wasDemon){b.stage=0;emit(EV.DEMON_END,{by:"forceCut"});blog("強制遮断。回線を引き抜いた。悪魔化が解け、欲望は0になった。死体の目が閉じた。")}
    else blog("強制遮断。欲望を0にした。回線は、静かだ。");
    emit(EV.FORCE_CUT,{wasDemon:wasDemon});
  }
  if(fx.demonAll&&demonActive()){b.enemies.forEach(function(e){damageEnemy(e,fx.demonAll)});blog("悪魔化の反動が全体を焼いた。全体に"+fx.demonAll+"ダメージ。")}
  if(fx.tutorStage){
    var ti=b.drawPile.findIndex(function(x){return CARDS[x.id].stage===b.stage});
    if(ti>=0){var tutored=b.hand.length<10?b.drawPile.splice(ti,1)[0]:null;if(tutored)b.hand.push(tutored);blog("探索。次の段「"+STAGE[b.stage]+"」の札「"+CARDS[tutored.id].name+"」を引いた。")}
    else{drawCards(1);blog("探索。次の段の札は山札になかった。1枚引いた。")}
  }
  if(fx.burn){
    var ci=b.discard.findIndex(function(x){return CARDS[x.id].rarity==="curse"});
    var burned=null;
    if(ci>=0){burned=b.discard[ci];b.discard.splice(ci,1)}
    else{var hi=b.hand.findIndex(function(x){return CARDS[x.id].rarity==="curse"});if(hi>=0){burned=b.hand[hi];b.hand.splice(hi,1)}}
    if(burned){
      blog("「"+CARDS[burned.id].name+"」を焼いた。");
      toExhaust(burned);emit(EV.CARD_BURN,{id:burned.id,reason:"burn"});fxShown=true;
      if(fx.burnDesire){addDesire(fx.burnDesire);blog("呪いを焼いた分、欲望が静まった（欲望"+fx.burnDesire+"）。")}
    }else blog("焼く呪いは、なかった。");
  }
  if(fx.burnAll){
    var cursesGone=[];
    b.hand=b.hand.filter(function(x){if(CARDS[x.id].rarity==="curse"){cursesGone.push(x);return false}return true});
    b.discard=b.discard.filter(function(x){if(CARDS[x.id].rarity==="curse"){cursesGone.push(x);return false}return true});
    if(cursesGone.length){
      blog("呪い"+cursesGone.length+"枚をすべて焼いた。");
      cursesGone.forEach(toExhaust);emit(EV.CARD_BURN,{id:cursesGone[0].id,reason:"burnAll",count:cursesGone.length});fxShown=true;
      if(fx.burnDesire){addDesire(fx.burnDesire*cursesGone.length);blog("呪いを返した分、欲望が静まった。")}
    }else blog("返す呪いは、なかった。");
  }
  if(fx.discardHandDraw){
    var discardedCurses=b.hand.filter(function(x){return CARDS[x.id].rarity==="curse"}).length;
    var discarded=b.hand.length;
    var firstDiscarded=b.hand[0];
    b.discard=b.discard.concat(b.hand);b.hand=[];
    var redrawN=fx.discardDrawSame?discarded:discarded+1;drawCards(redrawN);
    blog("手札"+discarded+"枚を捨て、"+redrawN+"枚引き直した。");
    if(discardedCurses>0){addDesire(-2*discardedCurses);blog("呪い"+discardedCurses+"枚も捨てた。欲望-"+(2*discardedCurses)+"。")}
    if(discarded>0&&firstDiscarded){
      emit(EV.CARD_DISCARD,{id:firstDiscarded.id,reason:"redraw",count:discarded});fxShown=true;
    }
  }
  if(fx.exhaustHand&&b.hand.length){
    var ei=b.hand.findIndex(function(x){return CARDS[x.id].rarity==="curse"});
    if(ei<0)ei=Math.floor(Math.random()*b.hand.length);
    var exhaustedCard=b.hand[ei];
    blog("「"+CARDS[exhaustedCard.id].name+"」を廃棄した。");
    var exhaustedIsCurse=CARDS[exhaustedCard.id].rarity==="curse";
    b.hand.splice(ei,1);toExhaust(exhaustedCard);
    if(exhaustedIsCurse&&fx.curseExhaustEnergy){b.energy+=fx.curseExhaustEnergy;blog("呪いを廃棄した。行動+"+fx.curseExhaustEnergy+"。")}
    if(exhaustedIsCurse&&fx.curseExhaustDraw){drawCards(fx.curseExhaustDraw);blog("呪いを廃棄した。"+fx.curseExhaustDraw+"枚引いた。")}
    if(fx.exhaustShard&&!b.exhaustShardTurn){b.exhaustShardTurn=true;var exGot=addShards(1);blog(exGot>0?"廃棄リターン。チップ+1（所持"+S.run.shards+"/10）。":"廃棄リターン。チップは上限10。")}
    emit(EV.CARD_BURN,{id:exhaustedCard.id,reason:"exhaustHand"});fxShown=true;
  }
  if(fx.draw)drawCards(fx.draw);
  if(fx.stageDraw&&stageMatch){drawCards(fx.stageDraw);blog("起動が合った。さらに"+fx.stageDraw+"枚引いた。")}
  if(fx.randDiscard){
    for(var rd=0;rd<fx.randDiscard;rd++){
      var pool=b.hand.map(function(x,i){return i}).filter(function(i){return !CARDS[b.hand[i].id].fx.retain});
      if(!pool.length){blog("捨てる札がなかった。");break}
      var rdi=pool[Math.floor(Math.random()*pool.length)],rdCard=b.hand[rdi];
      b.hand.splice(rdi,1);b.discard.push(rdCard);
      blog("「"+CARDS[rdCard.id].name+"」をランダムに捨てた。");
      emit(EV.CARD_DISCARD,{id:rdCard.id,reason:"randDiscard",count:1});fxShown=true;
    }
  }
  /* procedure */
  if(demonActive()&&fx.dmg){completeProcedure(true)}
  else if(c.stage>=0&&c.stage===b.stage){advanceStage(true);if(fx.stageAdvance){blog("手順ブリッジ。手順がさらに1段進んだ。");advanceStage(false)}}
  else if(fx.advance){advanceStage(false)}
  b.showLine=false;
  if(fx.exhaust){
    toExhaust(inst);
    if(!fxShown)emit(EV.CARD_BURN,{id:inst.id,reason:"exhaust"});
  }else b.discard.push(inst);
  /* 対象厳守：カード処理中は狙いを移さない（多段の残り・手順完了効果は消える）。処理後にだけ右隣／左端へ移す */
  retargetAfterDeath();
  var wonNow=checkWin();
  if(!wonNow&&S.run.hp<=0)die(demonActive()?"demon":null);
  else if(!wonNow)save();
  render();
}
function mottoCost(){
  /* 1ターン2回まで。代償はターンごとにリセット：1回目 欲望+5、2回目 欲望+9・HP-6 */
  var n=(S.battle&&S.battle.mottoTurn)||0;
  return{desire:Math.max(0,(n?9:5)-(S.run&&S.run.cool?1:0)),hp:n?6:0,count:n};
}
function pressMotto(){
  var b=S.battle;if(!b||b.over||(b.mottoTurn||0)>=2)return;
  b.showLine=false;
  var cost=mottoCost();b.mottoCount=(b.mottoCount||0)+1;b.mottoTurn=(b.mottoTurn||0)+1;
  b.energy+=1;drawCards(1);
  if(cost.hp>0&&b.mottoChip&&!b.mottoChipUsed&&S.run.shards>0){b.mottoChipUsed=true;S.run.shards--;blog("もっと拡張。HP代償"+cost.hp+"をチップ1個で肩代わりした（残り"+S.run.shards+"/10）。")}
  else if(cost.hp>0){S.run.hp-=cost.hp;blog("もっと。代償に"+cost.hp+"ダメージ。体が軋む。")}
  addDesire(cost.desire);
  blog("もっと（今ターン"+b.mottoTurn+"回目）。行動+1、1枚引いた。欲望+"+cost.desire+"。");
  emit(EV.MOTTO,{count:b.mottoTurn});
  if(S.run.hp<=0){die();render();return}
  save();render();
}
function useChip(){
  var b=S.battle;if(!b||b.over||b.chipUsed||S.run.shards<=0)return;
  b.showLine=false;
  S.run.shards--;b.chipUsed=true;b.block+=6;emit(EV.BLOCK,{amount:6,from:"chip"});
  b.buffNext=(b.buffNext||0)+2;
  drawCards(1);
  blog("記憶片チップを使った。防御+6、次の攻撃+2、1枚引いた（残り"+S.run.shards+"/10）。");
  if(b.chipAdvance){blog("チップ起動。手順が1段進んだ。");advanceStage(false)}
  retargetAfterDeath();
  emit(EV.CHIP_USE,{shards:S.run.shards});save();render();
}
async function endTurn(){
  var b=S.battle;if(!b||b.over||enemyPhase)return;
  emit(EV.TURN_END,{});
  if(b.hand.length){
    enemyPhase=true;
    var dis=b.hand.filter(function(x){return !CARDS[x.id].fx.retain});if(dis.length)emit(EV.CARD_DISCARD,{id:dis[0].id,reason:"turnEnd",count:dis.length});render();
    await sleepMs(400);
    emit(EV.CARD_FX_CLEAR,{});
    if(!S.battle||S.battle!==b){enemyPhase=false;return}
  }
  /* curse end effects: 手札に残った呪いは毎ターン罰を与える（防御では防げない） */
  b.hand.forEach(function(inst){
    var cd=CARDS[inst.id],fx=cd.fx;
    if(fx.endDmg){S.run.hp-=fx.endDmg;blog("「"+cd.name+"」が"+fx.endDmg+"ダメージ。")}
    if(fx.endDesire){addDesire(fx.endDesire);blog("「"+cd.name+"」が手に残った。欲望+"+fx.endDesire+"。")}
  });
  if(b.energy>0){addDesire(-2*b.energy);blog("行動を"+b.energy+"残した。欲望が静まった。")}
  addDesire(-1); /* ターン終了で欲望-1、自然に冷める */
  /* 残留(retain)の札は捨てずに手札に残す */
  b.discard=b.discard.concat(b.hand.filter(function(x){return !CARDS[x.id].fx.retain}));b.hand=b.hand.filter(function(x){return CARDS[x.id].fx.retain});
  if(S.run.hp<=0){die();render();return}
  /* poison ticks at end of player turn, ignoring block */
  var poisoned=false;
  b.enemies.forEach(function(e){
    if(e.hp>0&&e.poison>0){var poisonDmg=e.poison+(e.vuln>0?2:0);e.hp-=poisonDmg;e._hit=poisonDmg;e._hitAt=Date.now();poisoned=true;corePhase2(e);
      blog(e.name+"に毒が回った。"+poisonDmg+"ダメージ"+(e.vuln>0?"（亀裂で+2）":"")+"。");e.poison--;returnStolen(e)}
  });
  if(poisoned){retargetAfterDeath();emit(EV.POISON_TICK,{});if(checkWin()){render();return}}
  if(demonActive()){
    var demonDmg=DEMON_TICK,demonBlocked=Math.min(b.block,6); /* 防御で最大6まで軽減できる */
    b.block-=demonBlocked;demonDmg-=demonBlocked;
    S.run.hp-=demonDmg;S.run.demonTurns--;
    blog("悪魔化の代償。"+demonDmg+"ダメージ"+(demonBlocked>0?"（防御で"+demonBlocked+"軽減）":"")+"（残り"+S.run.demonTurns+"ターン）。");
    emit(EV.DEMON_TICK,{dmg:demonDmg,blocked:demonBlocked});
    if(S.run.hp<=0){die("demon");render();return}
    if(S.run.demonTurns<=0){
      b.stage=0;blog("悪魔化が解けた。");emit(EV.DEMON_END,{by:"timeout"});
      if(S.run.desire>=DEMON_THRESHOLD)startDemon();
    }
  }
  /* enemy phase: one foe at a time, claw slash per hit, input locked */
  enemyPhase=true;
  var hurt=false;
  var actors=b.enemies.slice(); /* summoned children do not act this turn */
  render();
  await sleepMs(260);
  for(var ai=0;ai<actors.length;ai++){
    var e=actors[ai];
    if(e.hp<=0)continue;
    var eIdx=b.enemies.indexOf(e);
    var it=intentOf(e);e.idx++;
    if(it.t==="atk"||it.t==="desireatk"){
      var hits=it.hits||1,throughDmg=0;
      for(var h=0;h<hits;h++){
        emit(EV.FOE_WINDUP,{idx:eIdx,hit:h});render();
        await sleepMs(h===0?300:210);
        var v=it.v+e.atkUp;if(e.weak>0)v=Math.floor(v*0.75);
        var hpBefore=S.run.hp;
        var blocked=Math.min(b.block,v);b.block-=blocked;v-=blocked;
        if(v>0){S.run.hp-=v;hurt=true;throughDmg+=v;blog(e.name+"の攻撃。爪が素体を裂いた。"+v+"ダメージ。")}
        else blog(e.name+"の攻撃を防御で弾いた。被害0。");
        if(b.thorns>0&&e.hp>0){e.hp-=b.thorns;e._hit=b.thorns;e._hitAt=Date.now();corePhase2(e);returnStolen(e);
          blog("荊が"+e.name+"を刺した。"+b.thorns+"ダメージ。");retargetAfterDeath()}
        emit(EV.HERO_HIT,{from:hpBefore,dmg:v,blocked:(v<=0),absorbed:blocked,idx:eIdx,kind:"claw"});
        render();
        emit(EV.HERO_HIT_SHOWN,{dmg:v,kind:"claw",absorbed:blocked});
        await sleepMs(v>0?660:600);
        emit(EV.FOE_ATTACK_END,{idx:eIdx});
        if(it.t==="desireatk"&&h===hits-1&&S.run.hp>0){
          if(throughDmg>0){addDesire(it.desire||ELITE_DESIRE_ATK);blog(e.name+"の欲望攻撃。青い火が欲望を煽った。欲望+"+(it.desire||ELITE_DESIRE_ATK)+"（現在"+S.run.desire+"）。")}
          else blog(e.name+"の欲望攻撃を防御で止めた。欲望は上がらない。");
          emit(EV.FOE_INTENT,{t:"desireatk",desire:throughDmg>0?(it.desire||ELITE_DESIRE_ATK):0});render()}
        if(S.run.hp<=0||e.hp<=0)break;
        if(h<hits-1){render();await sleepMs(110)}
      }
    }else{
      emit(EV.FOE_ACT,{idx:eIdx,t:it.t});render();
      await sleepMs(240);
      if(it.t==="buff"){e.atkUp+=it.v;blog(e.name+"が昂ぶった。攻撃+"+it.v+"。");emit(EV.FOE_INTENT,{t:"buff"})}
      else if(it.t==="buffall"){b.enemies.forEach(function(x){if(x.hp>0)x.atkUp+=it.v});blog("群れが同期した。");emit(EV.FOE_INTENT,{t:"buffall"})}
      else if(it.t==="block"){e.block+=it.v;blog(e.name+"が身を固めた。");emit(EV.FOE_INTENT,{t:"block"})}
      else if(it.t==="blockall"){b.enemies.forEach(function(x){if(x.hp>0)x.block+=it.v});blog(e.name+"が群れを守った。全体に防御"+it.v+"。");emit(EV.FOE_INTENT,{t:"blockall"})}
      else if(it.t==="steal"){emit(EV.FOE_INTENT,{t:"steal"});
        if(S.run.shards>0){S.run.shards--;e.stolenChips=(e.stolenChips||0)+1;blog(e.name+"がチップを1個盗んだ（残り"+S.run.shards+"）。倒せば取り戻せる。")}
        else{addDesire(4);blog(e.name+"が取り立てた。欲望+4（現在"+S.run.desire+"）。")}}
      else if(it.t==="procback"){emit(EV.FOE_INTENT,{t:"procback"});
        if(b.stage>0&&!demonActive()){b.stage--;blog(e.name+"の拍子がずれた。手順が1段戻った（現在「"+STAGE[b.stage]+"」）。")}
        else blog(e.name+"の拍子がずれた。だが手順は戻らなかった。")}
      else if(it.t==="net"){emit(EV.FOE_INTENT,{t:"net"});b.netNext=true;blog(e.name+"が網を打った。次のターン、行動-1。")}
      else if(it.t==="pweak"){emit(EV.FOE_INTENT,{t:"pweak"});b.atkWeak=1;blog(e.name+"が出席簿を開いた。次の攻撃-25%。")}
      else if(it.t==="heal"){e.hp=Math.min(e.maxhp,e.hp+it.v);blog(e.name+"が恥肉を食った。回復"+it.v+"。");emit(EV.FOE_INTENT,{t:"heal"})}
      else if(it.t==="healall"){b.enemies.forEach(function(x){if(x.hp>0)x.hp=Math.min(x.maxhp,x.hp+it.v)});blog("祈りが群れを癒した。");emit(EV.FOE_INTENT,{t:"healall"})}
      else if(it.t==="curse"){var c=pick(CURSES);b.discard.push({id:c,up:false,uid:uid()});blog(e.name+"が呪いを唱えた。「"+CARDS[c].name+"」。");emit(EV.FOE_INTENT,{t:"curse"})}
      else if(it.t==="blockbuff"){e.block+=it.v;e.atkUp+=it.buff||0;blog(e.name+"が装甲を張り、昂ぶった。防御"+it.v+"、攻撃+"+(it.buff||0)+"。");emit(EV.FOE_INTENT,{t:"blockbuff"})}
      else if(it.t==="curseatk"){var c2=pick(CURSES);b.discard.push({id:c2,up:false,uid:uid()});
        var cv=it.v+e.atkUp;if(e.weak>0)cv=Math.floor(cv*0.75);
        var cblocked=Math.min(b.block,cv);b.block-=cblocked;cv-=cblocked;
        if(cv>0){S.run.hp-=cv;hurt=true}emit(EV.HERO_HIT,{from:S.run.hp+cv,dmg:cv,blocked:cv<=0,absorbed:cblocked,idx:eIdx,kind:"curse"});
        blog(e.name+"が呪いを唱えながら襲った。「"+CARDS[c2].name+"」"+(cv>0?"、"+cv+"ダメージ。":"、被害0。"));emit(EV.FOE_INTENT,{t:"curseatk",dmg:cv})}
      else if(it.t==="summon"&&(e.id==="core"||e.id==="scales")){
        if(b.enemies.filter(function(x){return x.hp>0}).length<3){
          var coreChild=makeEnemy({id:"summon",name:"鱗の子",species:e.species,role:"鱗の子",art:e.art,hp:14,small:true,pattern:[{t:"atk",v:5},{t:"atk",v:6}]},false,1);
          assignSummonSlot(coreChild);b.enemies.push(coreChild);blog("鱗の子が現れた。");emit(EV.FOE_INTENT,{t:"summon"});
        }else{e.atkUp+=2;blog("もう増えない。"+e.name+"が昂ぶった。攻撃+2。")}
      }
      else if(it.t==="summon"){
        if(b.enemies.filter(function(x){return x.hp>0}).length<3){
          var childName=it.name||"子猿",childAtk=it.atk||8;
          var child=makeEnemy({id:"summon",name:childName,species:e.species,role:childName,art:e.art,hp:it.hp||24,small:true,pattern:[{t:"atk",v:childAtk},{t:"atk",v:childAtk+1}]},false,1);
          assignSummonSlot(child);b.enemies.push(child);blog(childName+"が現れた。");emit(EV.FOE_INTENT,{t:"summon"});
        }else{e.atkUp+=2;blog("もう増えない。"+e.name+"が昂ぶった。攻撃+2。")}
      }
      render();
      await sleepMs(430);
      emit(EV.FOE_ACT_END,{idx:eIdx});
    }
    if(e.weak>0)e.weak--;if(e.vuln>0)e.vuln--;
    if(S.run.hp<=0)break;
    if(ai<actors.length-1){render();await sleepMs(130)}
  }
  retargetAfterDeath();
  emit(EV.FOE_PHASE_END,{});enemyPhase=false;
  if(hurt&&b.stage>0&&!demonActive()){b.stage--;blog("傷で手順が1段戻った。")} /* 悪魔化中は執行固定：被弾でも段は戻らない（手順干渉と同じ） */
  if(S.run.hp<=0){die();render();return}
  if(checkWin()){render();return}
  b.turn++;b.energy=Math.max(1,3+(b.energyNext||0)+(b.energyPerTurn||0)-(b.netNext?1:0));b.energyNext=0;
  if(b.netNext){blog("網が絡んでいる。行動-1（今ターン行動"+b.energy+"）。");b.netNext=false}
  b.block=b.blockNext||0;b.blockNext=0;b.chipUsed=false;b.mottoTurn=0;b.chainTurn=0;b.chainEnergyUsed=false;b.exhaustShardTurn=false;
  if(b.energyPerTurn)addDesire(b.desirePerTurn||2*b.energyPerTurn);
  drawCards(5+(b.drawNext||0));b.drawNext=0;
  emit(EV.TURN_START,{turn:b.turn,layer:S.run.layer});
  save();render();
}
function die(cause){
  enemyPhase=false;emit(EV.BATTLE_END,{won:false});
  if(S.battle&&S.battle.kind==="core101"){ /* コア戦の死にイベント: クリア確定のまま、既存文言のセリフ画面へ */
    S.stage101=1;S.screen="stage101";S.battle=null;save();return;
  }
  S.deathDemonSelf=(cause==="demon"); /* 悪魔化の代償・自傷で倒れた場合のみ死亡画面が変わる */
  S.meta.deaths++;S.meta.bodies++;
  S.incentiveChoices=sample(INCENTIVES,3).map(function(x){return x.id});
  S.screen="death";S.battle=null;emit(EV.DEATH,{});save();
}
function isPlayable(inst){
  if(!S.battle||!inst)return false;
  var c=CARDS[inst.id];
  return c.cost<=S.battle.energy&&!(c.fx.curse&&c.fx.curse!=="edible"&&c.fx.curse!=="return")
    &&(!needsTarget(c.fx)||targetAlive());
}
/* 札を使ったときの結果を、playCard と同じ順で計算だけする（状態は変えない）。
   順: 札のダメージ（1発ごとに 亀裂×1.5→防御）→ 亀裂付与（単体・全体）→ 欲望で悪魔化 → 悪魔化の全体ダメージ → 手順完了効果。
   画面の予告表示は廃止したが、自動プレイ（tools/autoplay.js）と単体テスト（tools/damage_check_2026_12_17.js）が使う。
   dmg は敵ごとに実際に減るHP、blocked は防御で止まった分。 */
function previewAll(inst){
  var b=S.battle,c=CARDS[inst.id],fx=c.fx;
  var sim=b.enemies.map(function(e){return{id:e.id,hp:e.hp,maxhp:e.maxhp,block:e.block,vuln:e.vuln,phase2:!!e.phase2}});
  var dmg=sim.map(function(){return 0});
  var blocked=sim.map(function(){return 0});
  var targeted=sim.map(function(){return false});
  function hit(i,amount){
    var s2=sim[i];if(!s2||s2.hp<=0)return 0;
    var t=amount;if(s2.vuln>0)t=Math.floor(t*1.5);
    var bl=Math.min(s2.block,t);s2.block-=bl;t-=bl;blocked[i]+=bl;
    s2.hp-=t;dmg[i]+=t;
    if((s2.id==="core"||s2.id==="scales")&&s2.hp>0&&s2.hp<=(s2.id==="scales"?Math.floor((s2.maxhp||130)/2):CORE_PHASE2_HP)&&!s2.phase2){s2.phase2=true;s2.block+=CORE_PHASE2_BLOCK}
    return t;
  }
  function effTarget(){
    if(sim[b.target]&&sim[b.target].hp>0)return b.target;
    return -1; /* 対象厳守：処理中は別敵へ移らない（多段の残り・手順完了ボーナスも消える） */
  }
  var stageMatch=(c.stage>=0&&c.stage===b.stage);
  if(fx.dmg){
    var d=cardDmg(inst),hits=fx.hits||1;
    for(var h=0;h<hits;h++){
      if(fx.all){sim.forEach(function(s2,i){if(s2.hp>0){targeted[i]=true;hit(i,d)}})}
      else{var ti=effTarget();if(ti>=0){targeted[ti]=true;hit(ti,d)}}
    }
  }
  /* 札が付ける亀裂は同じ札のダメージのあと（次の手順完了効果・悪魔化全体からは乗る） */
  if(fx.vuln&&sim[b.target]&&sim[b.target].hp>0)sim[b.target].vuln+=fx.vuln+((fx.stageVuln&&stageMatch)?fx.stageVuln:0);
  if(fx.vulnAll)sim.forEach(function(s2){if(s2.hp>0)s2.vuln+=fx.vulnAll});
  var demon=demonActive(),triggered=false;
  if(fx.desire){
    var dn=fx.desire;
    if(dn>0&&S.run.cool&&(inst.id==="motto"||inst.id==="mottomotto"))dn=Math.max(0,dn-1);
    if(!demon&&S.run.desire+dn>=DEMON_THRESHOLD){demon=true;triggered=true}
  }
  if(fx.demonAll&&demon){sim.forEach(function(s2,i){if(s2.hp>0){targeted[i]=true;hit(i,fx.demonAll)}})}
  var stage=triggered?2:b.stage;
  var completes=false,perAttack=false;
  if(demon&&fx.dmg){completes=true;perAttack=true}
  else if(c.stage>=0&&c.stage===stage&&stage>=2){completes=true}
  else if(fx.advance&&stage>=2){completes=true}
  var bonusRaw=0,bonusActual=0,bonusTarget=-1;
  if(completes){
    bonusRaw=(perAttack?(4+b.completions+1):(5+S.run.layer+(b.completions+1)))+corpseProcBonus();if((b.chainTurn||0)>=1)bonusRaw+=6; /* 連鎖+6 */
    bonusTarget=effTarget();
    if(bonusTarget>=0){targeted[bonusTarget]=true;bonusActual=hit(bonusTarget,bonusRaw)}
    else bonusRaw=0;
  }
  return{dmg:dmg,blocked:blocked,targeted:targeted,completes:completes,perAttack:perAttack,
    bonusRaw:bonusRaw,bonusActual:bonusActual,bonusTarget:bonusTarget,triggered:triggered};
}
/* 狙う敵を決める。persist なら保存する（画面側のタップ・ドラッグから呼ぶ） */
function setTarget(idx,persist){S.battle.target=idx;if(persist)save()}
