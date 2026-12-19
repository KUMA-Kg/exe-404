"use strict";
/* src/game/run.js — 降下（ラン）全体：保存、初期デッキ、支給、マップの3択、報酬・祭壇・補給、層の移動。（ゲーム担当） */
var LAYER_NAMES=["","名札の市場","債務の窓口","枯れ木の岸と祭りの外縁","注目の祭壇","教室と厨房","祭祀と警備","治療室と古傷の兵舎","女王の巣と金庫","相続の宴卓","招かれた鱗"];
function depthOf(L){return L*120}
/* 起動時報酬（2026-12-18 熊谷指示）：6択テーブルから3つ表示して選ぶ */
var INCENTIVES=[
{id:"hp",name:"装甲の継承",desc:"最大HP+8。前の個体の外殻をそのまま使う。"},
{id:"shard",name:"チップの支給",desc:"記憶片チップを2個支給（上限10）。戦闘中に使える使い切り。"},
{id:"thin",name:"不要回路の切除",desc:"開始デッキからカードを1枚削除する。薄いデッキは、強い。"},
{id:"uncommon",name:"戦闘記録の移植",desc:"アンコモンカードを1枚、開始デッキへ追加する。"},
{id:"desire",name:"欲望の先行注入",desc:"欲望メーター初期+10。悪魔化（20）まであと半分。"},
{id:"weakfoe",name:"降下路の工作",desc:"3層目までの敵HP-20%。序盤の群れが薄くなる。"}
];
/* ============ state / save ============ */
var SAVE_KEY="exe404-save-v8";
var S=null;
function freshMeta(){return{bodies:0,deaths:0,clears:0}}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(S))}catch(e){}}
function load(){try{var raw=localStorage.getItem(SAVE_KEY);if(raw){S=JSON.parse(raw);if(S.battle&&S.run&&S.run.demonTurns>0)S.battle.stage=2;return true}}catch(e){}return false}
function newState(){return{screen:"title",meta:freshMeta(),run:null,battle:null,reward:null,incentiveChoices:null,altarMode:null,supplyDelete:null,thinPick:null,uid:1,lastLayer:0}}
function uid(){return S.uid++}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function sample(a,n){return shuffle(a.slice()).slice(0,n)}
/* 初期デッキ10枚：攻撃・起動5／照準・防御4／執行1 */
function starterDeck(){return["issei","issei","issei","issei","issei","kaisen","kaisen","kaisen","kaisen","heirei"].map(function(id){return{id:id,up:false}})}
/* 不要回路の切除で選べる開始デッキ（初期10枚＋継承札があればそれも含む） */
function thinDeckPreview(){var d=starterDeck();if(S.meta.inherit&&CARDS[S.meta.inherit.id])d.push({id:S.meta.inherit.id,up:!!S.meta.inherit.up});return d}
function startRun(incentiveId,thinIdx){
  var run={hp:66,maxhp:66,deck:starterDeck(),layer:1,desire:0,shards:0,cool:false,armor:false,weakfoe:false,choices:null,elite:false,kills:0,afterRest:false,afterSupply:false,demonTurns:0,seen:[],encounter:null,rareOffset:0,corpse:null};
  if(incentiveId==="hp"){run.maxhp+=8;run.hp+=8}
  if(incentiveId==="shard")run.shards=Math.min(SHARD_MAX,run.shards+2);
  if(incentiveId==="uncommon"){var uncommons=POOL.filter(function(id){return CARDS[id].rarity==="uncommon"});run.deck.push({id:pick(uncommons),up:false})}
  if(incentiveId==="weakfoe")run.weakfoe=true;
  if(S.meta.inherit&&CARDS[S.meta.inherit.id]){run.deck.push({id:S.meta.inherit.id,up:!!S.meta.inherit.up});S.meta.inherit=null}
  /* 切除は選択画面で選んだ1枚だけを消す（2026-12-19 熊谷報告：選んだ札が見えなかった）。
     thinIdx未指定の旧経路（自動プレイ等）は従来どおり一斉照会を1枚消す */
  if(incentiveId==="thin"){var idx=(typeof thinIdx==="number"&&thinIdx>=0&&thinIdx<run.deck.length)?thinIdx:run.deck.findIndex(function(d){return d.id==="issei"});if(idx>=0)run.deck.splice(idx,1)}
  if(S.meta.clears>0)run.desire=S.meta.clears*4;
  if(incentiveId==="desire")run.desire+=10;
  S.run=run;S.battle=null;S.reward=null;genChoices();S.screen="map";save();
}
function genEncounter(){S.run.encounter=makeEncounter(null)}
function genChoices(){
  var L=S.run.layer;
  if(L>=10){
    /* 最深部も3択：正面／回復して昂ぶらせる／補給して挑む */
    S.run.choices=[{kind:"boss",main:"scales",companions:[]},
      {kind:"bossHeal",main:"scales",companions:[]},
      {kind:"bossChip",main:"scales",companions:[]}];
    S.run.encounter={main:"scales",companions:[]};S.run.afterSupply=false;
    return;
  }
  var kinds;
  if(S.run.afterSupply){
    /* 補給の後は3択とも強敵で固定（2026-12-18 熊谷指示） */
    kinds=["elite","elite","elite"];S.run.afterSupply=false;
  }else if(S.run.afterRest){
    /* 休んだ次の層は逃げ場なし。ただし降下路は3つある（強敵・群れ・強敵） */
    kinds=["elite","battle","elite"];
  }else{
    /* 休憩（祭壇・補給）の出現は合計約18%に維持。強敵の出現率は層で上がるグラデーション
       （2026-12-18 熊谷指示）：2枠目・3枠目とも強敵になる確率が後半ほど高い */
    var eliteP=[0,0.15,0.25,0.40,0.55,0.65,0.75,0.85,0.90,0.95][L]||0.95;
    var roll=Math.random();
    var third=roll<0.09?"altar":roll<0.18?"supply":(Math.random()<eliteP?"elite":"battle");
    kinds=["battle",Math.random()<eliteP?"elite":"battle",third];
  }
  var usedMains=[];
  S.run.choices=shuffle(kinds).map(function(kind){
    if(kind==="altar"||kind==="supply")return{kind:kind};
    var enc=makeEncounter(usedMains);
    usedMains.push(enc.main);
    return{kind:kind,main:enc.main,companions:enc.companions};
  });
  var firstFight=S.run.choices.filter(function(c){return c.main})[0];
  S.run.encounter=firstFight?{main:firstFight.main,companions:firstFight.companions}:makeEncounter(null);
}
function addShards(n){if(!S.run||n<=0)return 0;var before=S.run.shards;S.run.shards=Math.min(SHARD_MAX,S.run.shards+n);return S.run.shards-before}
function nextLayer(){
  S.run.layer++;S.battle=null;S.reward=null;
  if(S.run.layer>10){startCore101()}
  else{genChoices();S.screen="map"}
  save();render();
}
/* ============ 画面のボタンから呼ぶ操作（分割前はクリック処理の中にあった。処理の順番は同じ） ============ */
function newGame(){S.incentiveChoices=sample(INCENTIVES,3).map(function(x){return x.id});S.screen="mother";emit(EV.NEW_GAME,{});save();render()}
function startCore101(){S.run.layer=10;S.stage101=0;S.run.encounter={main:"core",companions:[]};startBattle("core101")}
/* 支給の選択。不要回路の切除だけは、消す札を選ぶ画面を挟む */
function chooseIncentive(id){
  if(id==="thin"){S.thinPick={from:S.screen,sel:null};S.screen="thin";save();render();return}
  startRun(id);render()}
function thinPickSelect(i){if(!S.thinPick)return;S.thinPick.sel=i;save();render()}
function thinConfirm(){if(!S.thinPick||typeof S.thinPick.sel!=="number")return;var idx=S.thinPick.sel;S.thinPick=null;emit(EV.CARD_REMOVED,{});startRun("thin",idx);render()}
function thinCancel(){var from=(S.thinPick&&S.thinPick.from)||"mother";S.thinPick=null;S.screen=from;save();render()}
function continueRun(){if(S.screen==="stage101"&&!S.battle){render();return}if(S.screen==="epilogue"){render();return}if(S.screen==="supply"||S.screen==="altar"||S.screen==="thin"){emit(EV.RESUME,{});render();return}S.screen=S.battle?"battle":(S.reward?"reward":"map");if(S.screen==="map"&&(!S.run.choices||S.run.choices.length!==3||typeof S.run.choices[0]==="string"))genChoices();emit(EV.RESUME,{});render()}
function reviveBody(){S.screen="mother";emit(EV.REVIVE,{});save();render()}
function chooseNode(kind,idx){
  var choice=(S.run.choices||[])[idx];
  if(kind==="altar"){S.run.afterRest=true;S.altarMode=null;S.screen="altar";emit(EV.REST,{kind:"altar"});save();render();return}
  if(kind==="supply"){S.run.afterRest=true;S.run.afterSupply=true;addShards(1);S.run.hp=Math.min(S.run.maxhp,S.run.hp+8);S.supplyDelete=null;S.screen="supply";emit(EV.REST,{kind:"supply"});save();render();return}
  if(kind==="boss"){S.run.bossPlan="front"}
  if(kind==="bossHeal"){S.run.hp=Math.min(S.run.maxhp,S.run.hp+Math.round(S.run.maxhp*BOSS_HEAL_PCT));S.run.bossPlan="heal";S.run.encounter={main:"scales",companions:[]};startBattle("boss");render();return}
  if(kind==="bossChip"){addShards(2);S.run.bossPlan="chip";S.run.encounter={main:"scales",companions:[]};startBattle("boss");render();return}
  if(choice&&choice.main)S.run.encounter={main:choice.main,companions:choice.companions||[]};
  startBattle(kind);render();
}
function takeReward(idx){var rw=S.reward[idx];if(typeof rw==="string")rw={id:rw,up:false};
  if(S.bossReward){S.meta.inherit={id:rw.id,up:rw.up};S.bossReward=false;S.reward=null;
    S.incentiveChoices=sample(INCENTIVES,3).map(function(x){return x.id});emit(EV.REWARD_TAKEN,{id:rw.id,boss:true});startCore101();save();render();return}
  S.run.deck.push({id:rw.id,up:rw.up});emit(EV.REWARD_TAKEN,{id:rw.id,boss:false});nextLayer()}
function skipReward(){
  if(S.bossReward){S.bossReward=false;S.reward=null;
    S.incentiveChoices=sample(INCENTIVES,3).map(function(x){return x.id});startCore101();save();render();return}
  addShards(1);nextLayer()}
function altarChoose(mode){S.altarMode=mode;
  if(S.altarMode==="heal"){S.run.hp=Math.min(S.run.maxhp,S.run.hp+Math.round(S.run.maxhp*0.35));S.altarMode=null;emit(EV.ALTAR_DONE,{mode:"heal"});nextLayer();return}
  save();render()}
function altarBack(){S.altarMode=null;render()}
function altarPick(i){var mode=S.altarMode;
  if(S.altarMode==="delete"){S.run.deck.splice(i,1);emit(EV.CARD_REMOVED,{})}
  if(S.altarMode==="upgrade")S.run.deck[i].up=true;
  S.altarMode=null;emit(EV.ALTAR_DONE,{mode:mode});nextLayer()}
/* 補給：チップ3枚でデッキ1枚削除。何枚削除するか選べる（2026-12-18 熊谷指示） */
var SUPPLY_DELETE_COST=3;
function supplyDeleteMax(){if(!S.run)return 0;return Math.max(0,Math.min(Math.floor(S.run.shards/SUPPLY_DELETE_COST),S.run.deck.length-1))}
function supplyChooseCount(n){
  n=Math.max(0,Math.min(parseInt(n,10)||0,supplyDeleteMax()));
  if(n<=0){S.supplyDelete=null;nextLayer();return}
  S.supplyDelete=n;save();render()}
function supplyPick(i){
  if(!S.supplyDelete||S.supplyDelete<=0||S.run.shards<SUPPLY_DELETE_COST||i<0||i>=S.run.deck.length||S.run.deck.length<=1)return;
  S.run.shards-=SUPPLY_DELETE_COST;S.run.deck.splice(i,1);S.supplyDelete--;emit(EV.CARD_REMOVED,{});
  if(S.supplyDelete<=0||supplyDeleteMax()<=0){S.supplyDelete=null;nextLayer();return}
  save();render()}
function supplyFinish(){S.supplyDelete=null;nextLayer()}
