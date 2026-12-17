"use strict";
/* src/shared/events.js — ゲームと画面の約束事その1：合図の一覧。
   変更（合図の追加・削除・名前や中身の変更）はベガパンク承認制。

   - ゲーム側（src/game/）は「何が起きたか」を emit(EV.名前,{中身}) で知らせるだけ。音・光・揺れ・数字の飛び出しは書かない。
   - 画面側（src/view/）は on(EV.名前,function(中身){...}) で受けて「どう見えるか・どう鳴るか」を決める。
   - 合図はその場で同期して届く（emit が戻る前に画面側の処理が終わる）。
   - 例外として、ゲーム側は画面側の render()（描き直し）と sleepMs(ミリ秒)（演出の待ち）だけは直接呼んでよい。
   - 画面側はゲームの状態（S、CARDS、ENEMIES など）を読んでよいが、書き換えはゲーム側の関数を呼んで行う。 */
var EV={
  /* 進行 */
  NEW_GAME:"newGame",           /* タイトルから新しい個体へ（支給の間へ）           {} */
  RESUME:"resume",              /* 続きから                                         {} */
  REVIVE:"revive",              /* 死亡から継承の間へ                               {} */
  REST:"rest",                  /* 祭壇・補給を選んだ                               {kind:"altar"|"supply"} */
  ALTAR_DONE:"altarDone",       /* 祭壇で選び終えた                                 {mode:"heal"|"delete"|"upgrade"} */
  CARD_REMOVED:"cardRemoved",   /* 祭壇で札を切除した                               {} */
  REWARD_TAKEN:"rewardTaken",   /* 報酬の札を取った                                 {id,boss} */
  /* 戦闘の始まりと終わり */
  BATTLE_START:"battleStart",   /* 戦闘の準備を始めた                               {kind} */
  BATTLE_OPEN:"battleOpen",     /* 戦闘が始まった（敵が並び、手札を引いた後）       {layer} */
  BATTLE_END:"battleEnd",       /* 戦闘が終わった（勝ち・死亡）                     {won} */
  VICTORY:"victory",            /* 勝った                                           {boss} */
  DEATH:"death",                /* 主人公が倒れた                                   {} */
  TURN_END:"turnEnd",           /* ターン終了を押した                               {} */
  TURN_START:"turnStart",       /* 次のターンが始まった                             {turn,layer} */
  /* 主人公の行動 */
  DRAW:"draw",                  /* 札を引いた                                       {uids} */
  CARD_PLAY:"cardPlay",         /* 札を使った（効果の処理の前）                     {id,handIdx} */
  ATTACK:"attack",              /* 攻撃した                                         {id,dmg,hits,all} */
  ENEMY_HIT:"enemyHit",         /* 敵がダメージを受けた                             {enemy,amount} */
  BLOCK:"block",                /* 防御を得た                                       {amount,from:"card"|"chip"|"procedure"|"corpse"} */
  HEAL:"heal",                  /* 回復した                                         {from,amount} */
  SELF_DAMAGE:"selfDamage",     /* 札の代償でHPを失った                             {from,amount} */
  POWER:"power",                /* 戦闘中ずっと効く力が付いた                       {kind:"str"|"engine"|"proc"} */
  POISON:"poison",              /* 敵に毒を入れた                                   {all} */
  CARD_BURN:"cardBurn",         /* 札を焼却・廃棄した                               {id,reason:"burn"|"burnAll"|"exhaustHand"|"exhaust",count} */
  CARD_DISCARD:"cardDiscard",   /* 手札をまとめて捨てた                             {id,reason:"redraw"|"turnEnd",count} */
  CARD_FX_CLEAR:"cardFxClear",  /* 捨札の演出を終える                               {} */
  PROCEDURE_STEP:"procedureStep",/* 手順が次の段へ進んだ（表示専用・照準セリフ用）  {stage:1|2} */
  PROCEDURE_COMPLETE:"procedureComplete", /* 手順（起動→照準→執行）が完了した       {bonus,chain} */
  MOTTO:"motto",                /* 「もっと」を押した                               {count} */
  CHIP_USE:"chipUse",           /* 記憶片チップを使った                             {shards} */
  /* 欲望と悪魔化 */
  DESIRE:"desire",              /* 欲望が変わった                                   {delta,desire} */
  DEMON_START:"demonStart",     /* 悪魔化した                                       {turns} */
  DEMON_END:"demonEnd",         /* 悪魔化が解けた                                   {by:"timeout"|"forceCut"|"battleEnd"} */
  DEMON_TICK:"demonTick",       /* 悪魔化の代償を受けた                             {dmg,blocked} */
  FORCE_CUT:"forceCut",         /* 強制遮断を使った                                 {wasDemon} */
  /* 敵の手番 */
  POISON_TICK:"poisonTick",     /* 毒が回った                                       {} */
  FOE_WINDUP:"foeWindup",       /* 敵が攻撃の構えに入った（連撃は1発ごと）          {idx,hit} */
  HERO_HIT:"heroHit",           /* 主人公が攻撃を受けた（0なら防いだ）              {from,dmg,blocked,absorbed,idx,kind:"claw"|"curse"}  absorbed=防御で止めた量 */
  HERO_HIT_SHOWN:"heroHitShown",/* 被弾を描いた直後（揺れ・音）                     {dmg,kind,absorbed} */
  FOE_ATTACK_END:"foeAttackEnd",/* 敵の攻撃1発が終わった                            {idx} */
  FOE_ACT:"foeAct",             /* 敵が攻撃以外の行動に入った                       {idx,t} */
  FOE_INTENT:"foeIntent",       /* 敵の行動が起きた                                 {t,dmg} */
  FOE_ACT_END:"foeActEnd",      /* 敵の攻撃以外の行動が終わった                     {idx} */
  FOE_PHASE_END:"foePhaseEnd",  /* 敵の手番が終わった                               {} */
  BOSS_PHASE2:"bossPhase2"      /* 悪魔のコアが第2形態になった                      {enemy} */
};
var EV_NAMES={};Object.keys(EV).forEach(function(k){EV_NAMES[EV[k]]=1});
var evHandlers={};
function on(name,fn){if(!EV_NAMES[name])throw new Error("events.js にない合図: "+name);(evHandlers[name]=evHandlers[name]||[]).push(fn)}
function emit(name,p){
  if(!EV_NAMES[name])throw new Error("events.js にない合図: "+name);
  var hs=evHandlers[name];if(!hs)return;
  for(var i=0;i<hs.length;i++)hs[i](p||{});
}
