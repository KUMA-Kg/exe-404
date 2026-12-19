"use strict";
/* src/view/screens.js — 各画面の描画と、タップ・ドラッグ・キー操作。最後に起動する。（グラフィック担当） */
/* 手札の選択・ドラッグ（画面の状態。保存しない） */
var selectedIdx=null, dragInfo=null, suppressClick=false;
var STAGE1=["起","照","執"]; /* one-char badge inside the left circle */
function rarityColor(r){return r==="rare"?"#c99300":r==="uncommon"?"#14719f":r==="curse"?"#8b6fd8":"#c9c2d8"}
function stageBadge(c){return c.stage>=0
  ?'<span class="stage-badge st'+c.stage+'" title="'+STAGE[c.stage]+'" aria-label="手順 '+STAGE[c.stage]+'">'+STAGE1[c.stage]+"</span>"
  :'<span class="stage-badge type-badge" title="'+c.type+'" aria-label="'+c.type+'">'+c.type.charAt(0)+"</span>"}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;")}
/* ============ render ============ */
function flameOpacity(){var L=S.run?S.run.layer:1;return Math.max(0,(L-4)/6)*0.95}
function hud(battle){
  if(!S.run)return"";
  var r=S.run;
  if(battle)return '<div class="hud"><span>第<b>'+r.layer+'</b>層</span><span><b>'+(S.battle?S.battle.turn:1)+'</b>ターン目</span><span class="sp"></span><button data-act="deck">デッキ'+r.deck.length+'</button><button data-act="mute">'+(muted?"音OFF":"音ON")+'</button></div>';
  return '<div class="hud"><span>HP <b>'+r.hp+"/"+r.maxhp+'</b></span><span>第<b>'+r.layer+'</b>層</span><span><b>−'+depthOf(r.layer)+'m</b></span><span>チップ<b>'+r.shards+'/10</b></span><span>欲望 <b style="color:#ff7a7a">'+r.desire+'</b></span><span class="sp"></span><button data-act="deck">札'+r.deck.length+'</button><button data-act="mute">'+(muted?"音OFF":"音ON")+'</button></div>';
}
function hintFor(idx){
  var inst=S.battle&&S.battle.hand[idx];
  if(!inst)return"タップで持ち上げ";
  var c=CARDS[inst.id];
  if(c.fx.curse&&c.fx.curse!=="edible"&&c.fx.curse!=="return")return"「"+c.name+"」は使えない";
  if(c.cost>S.battle.energy)return"行動不足（必要"+c.cost+"／いま"+S.battle.energy+"）";
  return"他札で切替・再タップで使用";
}
function selectCard(idx){
  lastDrawn={uids:[],at:0};
  selectedIdx=idx;
  SND.tap();
  render();
}
/* ◀ ▶ cursor: move the selection to the neighbouring card.
   From no selection, ▶ starts at the leftmost card and ◀ at the
   rightmost; at either end the arrow is disabled (no wrap). */
function moveSelection(dir){
  if(!S.battle||S.screen!=="battle"||enemyPhase||overlay)return;
  var n=S.battle.hand.length;
  if(!n)return;
  var idx=(selectedIdx===null)?(dir>0?0:n-1)
    :Math.max(0,Math.min(n-1,selectedIdx+dir));
  if(idx===selectedIdx)return;
  selectCard(idx);
}

/* ===== 由来アイコン統一セット（2026-12-17熊谷指示）=====
   カード内の効果表記は文字を最小限にし「アイコン＋数字」のチップ列で示す。
   全アイコン共通ルール: 16x16グリッド・四角い枠・太い角ばった線（stroke2.4/roundなし）・
   面は単色。漢字アイコン（単/全/起/照/執/連/欲/呪/灰/札）も同じ枠・同じ大きさで揃える。
   色ルール（2026-12-17 20:31熊谷指示）: 赤は悪魔化と執行（執=手順完了）だけ。連鎖は橙。
   それ以外は由来ごとに色を割り当て、帯自体は中立色にする。
   悪魔アイコン（角）もこのセットで新規作成し、頭上の状態アイコンと色を合わせる。 */
var DM_ICON={
 katana:'<path d="M3 13 L11 5 L13 3 L13 6 L6 13 Z"/><path d="M3 13 L2 14 M5 11 L3 13"/>',
 target:'<rect x="3" y="3" width="10" height="10"/><rect x="6" y="6" width="4" height="4" fill="currentColor" stroke="none"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/>',
 all:'<rect x="6" y="6" width="4" height="4" fill="currentColor" stroke="none"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4M3 3l3 3M13 3l-3 3M3 13l3-3M13 13l-3-3"/>',
 demon:'<path d="M3 2 L6 6 L4 9 M13 2 L10 6 L12 9"/><rect x="5" y="7" width="6" height="6"/><rect x="6.5" y="9.5" width="1.6" height="1.6" fill="currentColor" stroke="none"/><rect x="9.9" y="9.5" width="1.6" height="1.6" fill="currentColor" stroke="none"/>',
 chain:'<rect x="2" y="6" width="7" height="5"/><rect x="7" y="5" width="7" height="5"/>',
 hand:'<path d="M5 14 V6 M8 14 V4 M11 14 V6"/><path d="M5 10 H3 V13 H13 V9 H11"/>',
 shield:'<path d="M8 2 L13 4 V9 L8 14 L3 9 V4 Z"/><path d="M8 2 V14"/>',
 orb:'<rect x="5" y="5" width="6" height="6"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/>',
 crack:'<path d="M9 1 L6 6 L10 8 L5 15 M6 6 L2 5 M10 8 L14 7"/>',
 weak:'<path d="M8 2 V11 M4 8 L8 12 L12 8"/><path d="M3 14 H13"/>',
 str:'<path d="M8 13 V4 M4 7 L8 3 L12 7"/><path d="M3 14 H13"/>',
 chip:'<path d="M8 2 L13 8 L8 14 L3 8 Z"/><rect x="6.5" y="6.5" width="3" height="3" fill="currentColor" stroke="none"/>',
 corpse:'<path d="M4 14 V7 M7 14 V5 M10 14 V7 M13 14 V9"/><path d="M4 11 H13"/>',
 plus:'<path d="M8 3 V13 M3 8 H13"/>',
 next:'<path d="M3 8 H11 M8 4 L12 8 L8 12"/><path d="M14 3 V13"/>',
 exec:'<path d="M8 1 V6 M3 4 L6 7 M13 4 L10 7"/><path d="M4 14 L12 8 M12 14 L4 8"/>',
 poison:'<path d="M8 2 L12 9 L10 13 H6 L4 9 Z"/><rect x="7" y="9" width="2" height="2" fill="currentColor" stroke="none"/>',
 thorn:'<path d="M3 14 L5 6 L8 12 L11 4 L13 14 Z"/>',
 heart:'<path d="M4 3 H7 V5 H9 V3 H12 V8 L8 13 L4 8 Z"/>'
};
var DM_KANJI={target:"単",all:"全",ki:"起",sho:"照",shitsu:"執",ren:"連",yoku:"欲",noroi:"呪",hai:"灰",fuda:"札"};
var DM_LABEL={katana:"本体ダメージ",target:"単体",all:"全体",demon:"悪魔化",chain:"連鎖",hand:"札を引く",
 shield:"防御",orb:"行動",crack:"亀裂",weak:"弱体",str:"強化（筋力）",chip:"チップ・次の攻撃",corpse:"死体の癖",
 plus:"強化札",next:"次の攻撃",exec:"処刑（低HP）",poison:"毒",thorn:"荊",heart:"回復",ki:"起動段",sho:"照準段",shitsu:"手順完了",ren:"連鎖",
 yoku:"欲望",noroi:"呪い",hai:"廃棄",fuda:"手札"};
function dmIcon(k){
  if(DM_KANJI[k])return '<i class="dm-ic dm-k k-'+k+'" title="'+DM_LABEL[k]+'" aria-label="'+DM_LABEL[k]+'">'+DM_KANJI[k]+"</i>";
  return '<i class="dm-ic k-'+k+'" title="'+DM_LABEL[k]+'" aria-label="'+DM_LABEL[k]+'"><svg viewBox="0 0 16 16" aria-hidden="true">'+DM_ICON[k]+"</svg></i>";
}
function dmChip(k,txt){return '<span class="dm-chip k-'+k+'" title="'+DM_LABEL[k]+'">'+dmIcon(k)+"<b>"+txt+"</b></span>"}
/* cardDmg の内訳（表示専用。計算式は cardDmg と同じ順・同じ値で、合計は cardDmg と一致する） */
function dmgBreakdown(inst){
  var c=CARDS[inst.id],f=c.fx,b=S.battle,parts=[];
  function add(k,v){if(v)parts.push({k:k,v:v})}
  add("plus",inst.up?(f.upDmg!=null?f.upDmg:3):0);
  add("demon",demonBonus());
  if(b)add("str",b.str||0);
  if(f.shardDmg)add("chip",Math.min(10,S.run.shards));
  if(f.exhaustDmg&&b)add("hai",Math.min(f.exhaustCap||12,(b.exhausted||0)*f.exhaustDmg));
  if(f.symBonus&&b&&b.stage===1)add("sho",f.symBonus);
  if(f.stageDmg&&b&&c.stage>=0&&c.stage===b.stage)add(["ki","sho","shitsu"][c.stage],f.stageDmg); /* 段一致ボーナスは段のアイコン。執は手順完了だけ */
  if(f.desireDmg&&S.run.desire>=10)add("yoku",f.desireDmg);
  if(f.demonDmg&&demonActive())add("demon",f.demonDmg);
  if(f.curseDmg&&b){var cn=b.hand.concat(b.discard).filter(function(x){return CARDS[x.id].rarity==="curse"}).length;add("noroi",Math.min(3,cn)*f.curseDmg)}
  if(f.dmgHand&&b){var others=b.hand.length-(b.hand.indexOf(inst)>=0?1:0);add("fuda",Math.min(12,Math.max(0,others)*f.dmgHand))}
  if(f.dmgDesire)add("yoku",Math.min(10,Math.floor(S.run.desire/2)));
  if(f.desireScale)add("yoku",Math.min(f.desireCap||14,S.run.desire));
  var mul=[];
  if(b&&(f.dmgStatus||f.dmgExecute)){
    var t=b.enemies[b.target];
    if(t&&t.hp>0&&f.dmgStatus&&(t.weak>0||t.vuln>0))add("crack",f.dmgStatus);
    if(t&&t.hp>0&&f.dmgExecute&&t.hp<=t.maxhp*(f.executePct||0.3))mul.push({k:"exec",v:"×2"});
  }
  if(b)add("next",b.buffNext||0);
  if(b&&b.atkWeak)mul.push({k:"weak",v:"×0.75"});
  /* 同じアイコンは合算して1チップに */
  var merged=[],seen={};
  parts.forEach(function(p){if(seen[p.k]!=null)merged[seen[p.k]].v+=p.v;else{seen[p.k]=merged.length;merged.push({k:p.k,v:p.v})}});
  return{parts:merged,mul:mul};
}
/* 攻撃札の「今与えるダメージ」アイコン表記（2026-12-17熊谷指示で文字表記から置換）。
   1行目: 単/全＋刀アイコン＋合計（×回数）。2行目: 由来チップ列。
   3行目: 手順完了・連鎖・死体の癖・防御・ドロー・行動・悪魔全体の追加分。数値は従来と同一。 */
/* 手順完了ボーナスのチップ列（執+数値／連鎖／死体の癖／防御・ドロー／行動）。
   狙いを倒し切って完了効果が空振りする場合は「執 空振り」と出す（防御+3・ドローは付く）。 */
function procExtrasHTML(pv,b){
  var extras=[];
  if(!pv.completes)return extras;
  var chainV=(b.chainTurn||0)>=1?6:0,corpseV=corpseProcBonus();
  if(pv.bonusRaw>0){
    extras.push(dmChip("shitsu","+"+(pv.bonusRaw-chainV-corpseV)));
    if(corpseV)extras.push(dmChip("corpse","+"+corpseV));
    if(chainV)extras.push(dmChip("ren","+"+chainV));
    if(pv.bonusActual!==pv.bonusRaw)extras.push('<span class="dm-chip dm-actual" title="敵の防御・亀裂を通した実ダメージ"><b>='+pv.bonusActual+"</b></span>");
  }else{
    extras.push(dmChip("shitsu","空振り"));
    if(chainV)extras.push(dmChip("ren","+"+chainV));
  }
  if(!pv.perAttack){extras.push(dmChip("shield","+3"));extras.push(dmChip("hand","+1"))}
  if(chainV&&!b.chainEnergyUsed)extras.push(dmChip("orb","+1"));
  return extras;
}
function dmgBadgeHTML(inst){
  var c=CARDS[inst.id],f=c.fx;
  if(!f.dmg){ /* 非攻撃札でも手順完了するなら、完了ボーナスをバッジで見せる（不要回路焼却・手順省略など） */
    if(!(S.battle&&S.screen==="battle"))return"";
    var pv0=previewAll(inst);if(!pv0.completes)return"";
    return '<div class="dmg-badge" aria-label="手順完了ボーナス"><span class="dm-row dm-extra">'+procExtrasHTML(pv0,S.battle).join("")+"</span></div>";
  }
  var hits=f.hits||1,rangeK=f.all?"all":"target";
  if(!(S.battle&&S.screen==="battle")){
    return '<div class="dmg-badge'+(f.all?" all":"")+'" aria-label="基本ダメージ">'
      +'<span class="dm-row">'+dmChip(rangeK,"")+dmChip("katana",(f.dmg+(inst.up?(f.upDmg!=null?f.upDmg:3):0))+(hits>1?"×"+hits:""))+"</span></div>";
  }
  var d=cardDmg(inst),b=S.battle,vals;
  if(f.all){vals=b.enemies.filter(function(e){return e.hp>0}).map(function(e){return e.vuln>0?Math.floor(d*1.5):d})}
  else{var t=b.enemies[b.target]&&b.enemies[b.target].hp>0?b.enemies[b.target]:b.enemies.find(function(e){return e.hp>0});
    vals=[t&&t.vuln>0?Math.floor(d*1.5):d]}
  var lo=Math.min.apply(null,vals),hi=Math.max.apply(null,vals);
  var mainTxt=(lo===hi?lo:lo+"〜"+hi)+(hits>1?"×"+hits:"");
  var bd=dmgBreakdown(inst),chips=[];
  if(bd.parts.length||bd.mul.length)chips.push(dmChip("katana",f.dmg));
  bd.parts.forEach(function(p){chips.push(dmChip(p.k,"+"+p.v))});
  bd.mul.forEach(function(m){chips.push(dmChip(m.k,m.v))});
  if(hi>d)chips.push(dmChip("crack","×1.5"));
  var pv=previewAll(inst),extras=procExtrasHTML(pv,b);
  if(f.demonAll&&demonActive())extras.push(dmChip("demon","+"+f.demonAll)+dmChip("all",""));
  var total="";
  if(!f.all&&lo===hi){
    var tot=lo*hits+(pv.bonusActual||0)+((f.demonAll&&demonActive())?f.demonAll:0);
    if(extras.length||hits>1)total='<span class="dm-total" title="合計（敵の防御で減る前）">='+tot+"</span>";
  }
  var h='<span class="dm-row">'+dmChip(rangeK,"")+dmChip("katana",mainTxt)+total+"</span>";
  if(chips.length)h+='<span class="dm-row dm-sub">'+chips.join("")+"</span>";
  if(extras.length)h+='<span class="dm-row dm-extra">'+extras.join("")+"</span>";
  return '<div class="dmg-badge'+(f.all?" all":"")+'" aria-label="今のダメージと由来">'+h+"</div>";
}
/* アイコン凡例（遊び方画面用） */
function dmLegendHTML(){
  var keys=["target","all","katana","shitsu","ren","corpse","demon","str","next","chip","sho","yoku","noroi","hai","fuda","exec","crack","weak","poison","thorn","heart","shield","hand","orb","plus"];
  return '<div class="dm-legend">'+keys.map(function(k){
    return '<span class="dm-leg">'+dmIcon(k)+"<span>"+DM_LABEL[k]+"</span></span>"}).join("")+"</div>";
}
function cardHTML(inst,act,idx,style){
  var c=CARDS[inst.id];
  var playable=(act==="play")?isPlayable(inst):true;
  var drawIdx=(act==="play"&&inst.uid&&Date.now()-lastDrawn.at<850)?lastDrawn.uids.indexOf(inst.uid):-1;
  if(drawIdx>=0)style=(style?style+";":"")+"--draw-i:"+drawIdx;
  var cls="card "+c.rarity+(c.rarity==="curse"?" curse-card":"")+(inst.up?" up":"")+(drawIdx>=0?" just-drawn":"")
    +(act==="play"?(playable?" playable":" unplayable"):"")
    +(act==="play"&&idx===selectedIdx?" selected":"");
  return '<button class="'+cls+'" data-act="'+act+'" data-idx="'+idx+'"'
    +(act==="play"&&inst.uid?' data-key="c'+inst.uid+'"':"")
    +(act==="play"?' aria-pressed="'+(idx===selectedIdx?"true":"false")+'"':"")
    +(act==="play"&&!playable?' aria-disabled="true"':"")
    +(style?' style="'+style+'"':"")+'>'
    +'<div class="art"><img src="'+cardArt(c.id)+'" alt="'+esc(c.name)+'のイラスト" draggable="false"><span class="cost">'+(c.cost>9?"×":c.cost)+'</span>'
    +stageBadge(c)+'</div>'
    +'<div class="body"><div class="nm">'+esc(c.name)+(inst.up?"＋":"")+'</div><div class="tp">'+c.read+"｜"+c.type+'</div>'+dmgBadgeHTML(inst)+'<div class="ds">'+esc(c.desc)+(inst.up?"（強化：攻撃・防御・回復・バフ+3）":"")+'</div>'+(act==="reward"?cardLineHTML(c):"")+'</div></button>';
}

/* ===== 全体調整2026-12-17: モニター割れ・都市伝説・カードセリフ（表示専用、数値不変） ===== */
var RUMORS=[
["深夜の通路でテケテケ音がしたら、振り返るな","テケテケ音がしたら振り返るな"],
["バナナは長さの単位だ。コアまでは何本分だ","コアまではバナナ何本分だ"],
["宇宙は焼けた肉の匂いがするらしい","宇宙は焼けた肉の匂いだ"],
["寝ている間に虫を年8匹食べるらしい","寝てる間に虫を年8匹食べる"],
["金魚の記憶は3秒。伍長もだいたい同じだ","伍長の記憶は金魚並みだ"],
["脳は10%しか使っていない。残りは欲望だ","脳の残り90%は欲望が使う"],
["存在しない駅に着いたら降りるな","存在しない駅では降りるな"],
["頭の大きい猿と目を合わせるな。評価が始まる","大頭の猿と目を合わせるな"],
["公衆電話が鳴ったら出るな。営業だ","公衆電話は営業だから出るな"],
["13番目の月でチップが増える。増えなきゃ気のせい","13番目の月でチップが増える"],
["黒い立方体に願うと叶う。名札を置いていけ","黒い立方体には名札を置け"],
["上層部は宇宙人のふりをした猿のふりをした機械だ","上層部は猿のふりをした機械だ"],
["時間は穴の底で逆流している","時間は穴の底で逆流する"],
["ビッグリソースは存在しない。だから、どこにでもいる","存在しないから、どこにでもいる"],
["コアを砕いた者は王。砕けなきゃ次の噂だ","砕けなきゃ、次の噂になる"]];
function rumorSeed(){return ((S.meta&&S.meta.bodies)||0)+((S.meta&&S.meta.deaths)||0)+((S.meta&&S.meta.clears)||0)}
function rumorHTML(short,off){
  var r=RUMORS[Math.abs(rumorSeed()+(off||0))%RUMORS.length];
  return '<div class="rumor-banner"><b>猿たちの噂</b>「'+esc(short?r[1]:r[0])+'」</div>';
}
var ENEMY_RUMOR={goucho:"伍長の記憶は金魚並みだという",delivery:"存在しない駅では降りるな。配達が来る",jill:"地下の水は音がしない。息を止めろ",farmer:"逆さまの虹の年は、にんにくが泣く",guitar:"音のない鐘が鳴ったら、出番だという",fisher:"地の底の天気予報は、いつも黒い雨だ",influencer:"赤い部屋の配信は、入ったら出られない",sensei:"大頭の猿と目を合わせるな。評価が始まる",teacher:"数え直すと増える階段は、数え直すな",chef:"宇宙は焼けた肉の匂いがするらしい",priest:"覆いの下の救いは、見たら消えるという",guard:"真夜中の点呼で、影が一つ多いという",veteran:"真夜中に針の音がしたら、振り返るな",doctor:"橙の眉冠の老侯は、情報の味が好きだ",queen:"13番目の月は、子守唄で昇るという",banker:"青い顔の術師は、時間を逆に読む",executioner:"帰れない駅の切符は、彼が切るという",lawyer:"紙の式神猿は、あなたの顔をしている",graves:"割れた画面の聖歌隊は、欲を歌う",core:"コアを砕いた者は王。砕けなきゃ次の噂だ",mantoveteran:"勲章に縫い付けた夜は、数え直すと増える",francois:"消えた3分間は、診断書に書けないという",lemurbanker:"月明かりの領収書は、地下の金庫で発行される",benigao:"天秤の錘を置く場所は、彼だけが知っている",graves3:"贈り物を受け取った時点で、影を買い取られる",scales:"よく育ったね、と鱗が言うという"};

/* 深層呪術5体（2026-12-17差し替え）: 専用絵生成済み（2026-12-17、6枚生成で5枚採用）。オーバーレイは二重になるため表示から外した */
var OCCULT_IDS={veteran:1,doctor:1,banker:1,lawyer:1,graves:1};
function occultHTML(e){
  if(!OCCULT_IDS[e.id])return "";
  var inner="";
  if(e.id==="veteran")inner='<ellipse cx="16" cy="30" rx="13" ry="20" fill="#d8e6ee" stroke="#111" stroke-width="3"/><ellipse cx="84" cy="30" rx="13" ry="20" fill="#d8e6ee" stroke="#111" stroke-width="3"/><rect x="34" y="16" width="32" height="34" fill="#e8f2f2" stroke="#111" stroke-width="3"/><path d="M50 16v34M38 26l8 6M62 26l-8 6" stroke="#7a1020" stroke-width="3"/><path d="M78 58L96 92" stroke="#f2f2f2" stroke-width="4"/><circle cx="78" cy="58" r="4" fill="#c42f3f"/><rect x="6" y="66" width="20" height="26" fill="#c9a86a" stroke="#111" stroke-width="3"/><circle cx="16" cy="60" r="8" fill="#e0c48f" stroke="#111" stroke-width="3"/><rect x="30" y="86" width="10" height="14" fill="#efe3c2" stroke="#111" stroke-width="2"/><rect x="46" y="88" width="10" height="14" fill="#efe3c2" stroke="#111" stroke-width="2"/><rect x="62" y="86" width="10" height="14" fill="#efe3c2" stroke="#111" stroke-width="2"/>';
  else if(e.id==="doctor")inner='<rect x="28" y="12" width="44" height="12" fill="#e07b1f" stroke="#111" stroke-width="3"/><path d="M32 48h36l-8 30H40z" fill="#f4f1e8" stroke="#111" stroke-width="3"/><path d="M42 52l4 14M58 52l-4 14" stroke="#fff" stroke-width="4"/><path d="M78 62h16l-4 18h-8z" fill="#8f1020" stroke="#111" stroke-width="3"/><rect x="82" y="80" width="4" height="12" fill="#ddd"/><rect x="74" y="92" width="20" height="4" fill="#ddd"/>';
  else if(e.id==="banker")inner='<polygon points="50,2 76,40 24,40" fill="#1b2a4a" stroke="#111" stroke-width="3"/><path d="M50 8l-8 18 12 8" fill="none" stroke="#9fe8ff" stroke-width="3"/><rect x="32" y="40" width="36" height="24" fill="#2e6fd8" stroke="#111" stroke-width="3"/><rect x="34" y="58" width="32" height="8" fill="#ffd83e" stroke="#111" stroke-width="2"/><path d="M86 96V48" stroke="#6b4a2a" stroke-width="5"/><polygon points="86,28 96,48 86,58 76,48" fill="#63c7ff" stroke="#111" stroke-width="3"/>';
  else if(e.id==="lawyer")inner='<path d="M22 18h56l10 78H12z" fill="#e9e6da" opacity=".88" stroke="#111" stroke-width="3"/><rect x="36" y="20" width="28" height="30" fill="#151515" stroke="#c0c8d0" stroke-width="4"/><path d="M24 24q-8 34 2 62M76 24q8 34-2 62" fill="none" stroke="#dfe6ee" stroke-width="8"/><rect x="2" y="52" width="16" height="22" fill="#fff" stroke="#111" stroke-width="2"/><rect x="82" y="52" width="16" height="22" fill="#fff" stroke="#111" stroke-width="2"/><circle cx="10" cy="48" r="6" fill="#fff" stroke="#111" stroke-width="2"/><circle cx="90" cy="48" r="6" fill="#fff" stroke="#111" stroke-width="2"/>';
  else if(e.id==="graves")inner='<rect x="2" y="18" width="20" height="28" fill="#10283a" stroke="#63c7ff" stroke-width="3"/><rect x="78" y="18" width="20" height="28" fill="#10283a" stroke="#63c7ff" stroke-width="3"/><path d="M4 24l16 16M96 24L80 40" stroke="#dff4ff" stroke-width="2"/><polygon points="50,2 70,34 30,34" fill="#f4ead0" stroke="#c99300" stroke-width="4"/><rect x="34" y="34" width="32" height="28" fill="#151515" stroke="#111" stroke-width="3"/><rect x="34" y="38" width="32" height="7" fill="#fff"/><path d="M38 58h24l-6 24H44z" fill="#fff" stroke="#111" stroke-width="3"/><path d="M18 96l14-34h36l14 34z" fill="#7a4a2a" opacity=".9" stroke="#c99300" stroke-width="3"/>';
  return '<svg class="occult-overlay occult-'+e.id+'" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+inner+'</svg>';
}

function cardLineHTML(c){
  if(!c||!c.line)return"";
  return '<div class="card-line">「'+esc(c.line[0])+'」<br>「'+esc(c.line[1])+'」<small>404</small></div>';
}
function depthHTML(){
  var h='<div class="depth">';
  for(var i=1;i<=10;i++){var cls=i<S.run.layer?"done":(i===S.run.layer?"now":"");if(i===10)cls+=" boss";h+='<i class="'+cls+'"></i>'}
  return h+"</div>";
}
function opPattern(){
  if(typeof window!=="undefined"&&window.__opPattern)return window.__opPattern;
  if(typeof location!=="undefined"&&/[?&]op=a(?:&|$)/.test(location.search))return "a";
  return "b"; /* OP既定はB。熊谷採用（2026-12-17）。Aは ?op=a の裏口で戻せる */
}
function renderTitle(){
  var hasSave=!!S.run;
  var pat=opPattern();
  var menu='<div class="menu">'
    +(hasSave?'<button class="btn" data-act="continue">続きから降りる（第'+S.run.layer+'層・深度−'+depthOf(S.run.layer)+'m）</button>':"")
    +'<button class="btn'+(hasSave?" ghost":"")+'" data-act="newgame">'+(hasSave?"新しい個体で降下する":"降下を開始する")+'</button>'
    +'<div class="op-submenu"><button class="btn ghost" data-act="howto">遊び方</button>'
    +'<button class="btn ghost" data-act="codex">札図鑑（全82種）</button></div></div>';
  var meta='<p class="meta-note">量産素体累計 '+(S.meta.bodies+1)+' 体目 ／ 死亡 '+S.meta.deaths+' ／ コア破砕 '+S.meta.clears+'<br>自動保存。やり直しは、できない。</p>';
  if(pat==="b"){
    return '<div class="screen op-screen op-b"><div class="op-hero">'
      +'<div class="op-b-shade" aria-hidden="true"></div>'
      +'<div class="kicker">BIG RESOURCE ／ ローカルネットワーク侵入</div>'
      +'<h1 class="title"><span class="glitch" data-t="処刑刀">処刑刀</span><span class="exe">EXE-404</span></h1>'
      +'<p class="op-b-line">表層の猿たちは、穴の周りで暮らしている。<br>無傷の画面が、管理放送を流す。戦いは終わらない。</p>'
      +'<div class="op-spacer"></div>'+menu+meta+'</div></div>';
  }
  var monitors="";
  for(var i=0;i<24;i++){
    var cls=i<8?" intact":(i<16?" cracked":" deep");
    monitors+='<span class="op-mon'+cls+'"><i></i></span>';
  }
  return '<div class="screen op-screen op-a"><div class="op-hero">'
    +'<div class="op-monitors" aria-hidden="true">'+monitors+'</div>'
    +'<div class="kicker">BIG RESOURCE ／ ローカルネットワーク侵入</div>'
    +'<h1 class="title"><span class="glitch" data-t="処刑刀">処刑刀</span><span class="exe">EXE-404</span></h1>'
    +'<div class="op-stage" role="img" aria-label="割れていくモニターの壁の前で、EXE-404が伍長たち、七色警備員ドゥク、青炎教皇ポンテ、悪魔のコアと向き合う">'
    +'<img class="op-hero-img" src="'+HERO_ART.normal+'" alt="">'
    +'<figure class="op-foe f1"><img src="'+ENEMY_ART.goucho+'" alt=""><figcaption>伍長たち</figcaption></figure>'
    +'<figure class="op-foe f2"><img src="'+ENEMY_ART.guard+'" alt=""><figcaption>ドゥク</figcaption></figure>'
    +'<figure class="op-foe f3"><img src="'+ENEMY_ART.graves+'" alt=""><figcaption>ポンテ</figcaption></figure>'
    +'<figure class="op-foe f4"><span class="op-core-flame" aria-hidden="true"></span><img src="'+ENEMY_ART.core+'" alt=""><figcaption>コア</figcaption></figure>'
    +'<div class="op-ground" aria-hidden="true"></div></div>'
    +'<p class="op-world">スクリーンは、猿が便利で自分たちで置いた。浅層は管理放送、深層は壊れて割れている。<br>欲を焚き付ける呪いに支配された猿へ、機械は回線から侵入する。目的は、ボスが持つコアを砕くこと。戦いは終わらない。</p>'
    +menu+meta+'</div></div>';
}
function renderMother(){
  var choices=(S.incentiveChoices||[]).map(function(id){
    var inc=INCENTIVES.find(function(x){return x.id===id});
    return '<button class="choice" data-act="incentive" data-id="'+id+'"><b>'+inc.name+'</b><span>'+inc.desc+'</span></button>';
  }).join("");
  /* 支給・継承の間: 選択肢3つを上へ（スクロールなしで選べる）。EXE-404のセリフは出さない。
     ビッグリソースの言葉と説明は1つのバナーに統合して選択肢の下に置く。 */
  return '<div class="screen bigres-screen"><div class="hero" style="flex:none;padding-bottom:6px">'
  +'<div class="kicker">BIG RESOURCE ／ 支給・継承の間</div>'
  +'<div class="bigres-gap" role="img" aria-label="青いモニターの群れ。中央にケーブルでつながれた壊れた主人公、足元にスクラップの主人公の山"></div>'
  +'<div class="big-line">戦いは、終わらない。</div></div>'
  +'<div class="choices">'+choices+'</div>'
  +'<div class="bigres-merged">'+bigLineHTML("supply",(S.meta&&S.meta.clears||0)+(S.run?S.run.layer:0))
  +'<p class="tagline">悪魔はまだ穴の底にいる。新しい素体へ光と信号が流れ込み、前の個体の記録と、借りていた肉の癖が1つ継承される。これは猿側ローカルネットワークへ侵入するための支給だ。ビッグリソースの支給を1つ選べ。目的は、ボスが持つコアを砕くこと。</p>'+rumorHTML(false,0)+'</div></div>';
}
function renderThin(){
  var deck=thinDeckPreview();
  var sel=(S.thinPick&&typeof S.thinPick.sel==="number")?S.thinPick.sel:null;
  var rows=deck.map(function(d,i){
    var c=CARDS[d.id];
    var inherit=(i>=10)?"・継承":"";
    return '<button class="deck-row'+(sel===i?" selected":"")+'" style="border-left:8px solid '+rarityColor(c.rarity)+'" data-act="thin-pick" data-idx="'+i+'" aria-pressed="'+(sel===i)+'"><span>'+esc(c.name)+(d.up?"＋":"")+' <small style="color:var(--dim)">コスト'+(c.cost>9?"×":c.cost)+"｜"+c.type+(c.stage>=0?"・"+STAGE[c.stage]:"")+inherit+"｜"+esc(c.desc)+'</small></span><span>'+(sel===i?"選択中":"切除")+'</span></button>';
  }).join("");
  var selName=(sel!==null&&deck[sel])?CARDS[deck[sel].id].name+(deck[sel].up?"＋":""):null;
  return '<div class="screen thin-screen">'
  +'<div class="section-h"><div class="kicker">BIG RESOURCE ／ 不要回路の切除</div><h2>切除する札を選べ</h2><p>開始デッキ'+deck.length+'枚から、取り除く札を1枚選べ。選んでから確定する。薄いデッキは、強い。</p></div>'
  +'<div class="choices"><div class="overlay" style="position:static;background:none;padding:0"><div class="box" style="max-height:none">'+rows+'</div></div>'
  +'<button class="btn red" data-act="thin-confirm"'+(sel===null?" disabled":"")+'>'+(selName?esc(selName)+"を切除して降下":"札を選んでください")+'</button>'
  +'<button class="btn ghost" data-act="thin-cancel">戻る（支給を選び直す）</button></div></div>';
}
var NODE_INFO={
  battle:{t:"戦闘",d:"勝てば札を1枚選べる。肉も借りられる。"},
  elite:{t:"強敵",d:"HP×"+ELITE_HP+"・攻撃+"+ELITE_ATK+"。欲望攻撃（攻撃＋欲望+"+ELITE_DESIRE_ATK+"）を持つ。取り巻き付き。勝てばレア率5%・回復+7・チップは50%で+1・最大HP+"+ELITE_MAXHP+"。"},
  altar:{t:"祭壇",d:"回復／札の削除／強化から1つ。次の層は強敵だらけ。"},
  supply:{t:"補給",d:"チップ+1（上限10）、HP+8。チップ3枚でデッキ1枚削除（枚数を選べる）。次の層は3択とも強敵。"},
  boss:{t:"コアへ正面から",d:"先手を取る："+bossFrontText()+"。回復も補給もしない。"},
  bossHeal:{t:"回復して挑む",d:"HPを最大の"+Math.round(BOSS_HEAL_PCT*100)+"%回復。代償：ボスが昂ぶる（"+bossRageText()+"）。"},
  bossChip:{t:"補給して挑む",d:"チップ+2（上限10）。代償：待つ間に鱗が厚くなる（ボスが防御"+BOSS_CHIP_ARMOR+"で開始）。"}
};
function renderMap(){
  var L=S.run.layer;
  if(!S.run.choices||S.run.choices.length!==3||typeof S.run.choices[0]==="string")genChoices();
  var kindSeen={};
  var nodes=S.run.choices.map(function(choice,i){
    var kind=choice.kind,info=NODE_INFO[kind];
    kindSeen[kind]=(kindSeen[kind]||0)+1;
    var dup=(kindSeen[kind]>1)?"・別群れ":"";
    var img,sub="";
    if(kind==="altar")img=BOARD_ART.layer567;
    else if(kind==="supply")img=UI_ART.supplyPink;
    else{
      var def=ENEMY_BY_ID[choice.main]||ENEMY_BY_ID.core;
      img=(kind==="boss"||kind==="bossHeal"||kind==="bossChip")?BOARD_ART.layer10:verArt(enemyArtOf(def));
      var compNames=(choice.companions||[]).map(function(id){return ENEMY_BY_ID[id].name});
      sub='<span class="foe-name">'+esc(def.name)+(compNames.length?"＋"+compNames.join("、"):"")+"（計"+(compNames.length+1)+"体）</span>";
    }
    var title=info.t+dup;
    if(kind==="elite"&&S.run.afterRest)title="強敵（休憩の代償）"+dup;
    var desc=info.d;
    if(L===9&&(kind==="altar"||kind==="supply"))desc=desc.replace("次の層は強敵だらけ。","次はボス戦。休むとボスが昂ぶる（"+bossRageText()+"）。");
    if(L>=10&&S.run.afterRest)desc+='<b class="boss-cost">第9層で休んだ代償：ボスが昂ぶっている（'+bossRageText()+'）'+(kind==="bossHeal"?"。回復の昂ぶりと重なり、"+bossRageText(2)+"になる":"")+'</b>';
    if(kind!=="altar"&&kind!=="supply"){
      /* 敵選択肢は全身表示（熊谷指示2026-12-17 19:53、顔トリミング廃止）:
         名前・説明・噂の文章は出さない。強敵は枠色と目の青炎、ボスは青オーラで示す。
         絵は assets/enemies/ の全身絵を object-fit:contain で欠けずに収める */
      /* メインの1体だけを大きく（熊谷指示2026-12-17 19:55）。取り巻きは表示しない（編成自体は不変） */
      var mainDef=ENEMY_BY_ID[choice.main]||ENEMY_BY_ID.core;
      var bossTag=kind==="boss"?"正面から":kind==="bossHeal"?"回復して挑む":kind==="bossChip"?"補給して挑む":"";
      return '<button class="node body-only '+kind+'" data-act="node" data-kind="'+kind+'" data-idx="'+i+'" aria-label="'+esc(title)+'">'
        +'<img class="node-bg" src="'+boardFor(L)+'" alt="">'
        +'<img class="node-body" src="'+verArt(enemyArtOf(mainDef))+'" alt="">'
        +(bossTag?'<span class="node-tag">'+bossTag+'</span>':"")+'</button>';
    }
    var short=kind==="supply"?"チップ+1・HP+8・3枚で1枚削除":kind==="altar"?"回復／削除／強化":"";
    var nextNote=L>=9?"次はボス戦":(kind==="supply"?"次は3択とも強敵":"次は強敵");
    return '<button class="node rest-node '+kind+'" data-act="node" data-kind="'+kind+'" data-idx="'+i+'" aria-label="'+esc(title)+'"><img class="node-bg" src="'+img+'" alt=""><span class="rest-caption"><b>'+title+'</b><span>'+short+'</span><span class="next-note">'+nextNote+'</span></span></button>';
  }).join("");
  var shaft="";
  for(var i=10;i>=1;i--){
    var cls=i===L?"current":i<L?"done":(i===10?"boss-row":"");
    var status=i===L?"現在地":i<L?"通過":(i===10?"コア":"未到達");
    shaft+='<div class="shaft-row '+cls+'"><span class="lv">第'+i+'層</span><span class="lname">'+LAYER_NAMES[i]+'</span><span class="lstatus">'+status+'</span><span class="ldepth">−'+depthOf(i)+'m</span></div>';
  }
  return '<div class="screen map-screen">'+hud()+'<div class="flames"></div>'
  +'<div class="map-head"><h2>第'+L+'層 ― '+LAYER_NAMES[L]+'</h2>'
  +'<div class="depth-line">深度 −'+depthOf(L)+'m ／ '+(L>=10?"最深部":"コアまであと"+(10-L)+"層")+' ／ '+(L<=2?"画面管理放送中":L<=6?"画面半壊":L<=9?"画面ほぼ全壊":"画面全壊")+'</div></div>'
  +'<div class="shaft-current"><div class="cur-head">降下路を1つ選べ</div><div class="choice-grid">'+nodes+'</div></div>'
  +'<div class="shaft">'+shaft+'</div>'
  +'<p class="foot-note">HP '+S.run.hp+"/"+S.run.maxhp+" ／ デッキ "+S.run.deck.length+"枚 ／ チップ "+S.run.shards+"/10"+" ／ 欲望 "+S.run.desire+"/"+DEMON_THRESHOLD
  +(S.run.corpse?"<br>借用中の肉：「"+esc(S.run.corpse.name)+"」"+(corpseFx()?"／癖「"+corpseFx().nm+"」"+esc(corpseFx().desc):""):"<br>借用中の肉：なし（糸だけが空を切る）")
  +(demonActive()?"<br>悪魔化・操演逆転 残り"+S.run.demonTurns+"ターン（毎ターン"+DEMON_TICK+"ダメージ）":"")+"</p></div>";
}
var INTENT_DM={"攻":"katana","欲":"yoku","呪":"noroi","盾":"shield","守":"shield","呼":"orb","昂":"str","盗":"chip","拍":"sho","網":"hand","簿":"weak","回":"heart"};
function intentIconHTML(ico){return dmIcon(INTENT_DM[ico]||"katana")}
function intentLabel(e,head){
  var it=intentOf(e);
  /* 頭上はアイコン＋数字だけ（2026-12-18熊谷指示：説明文章は全部消す）。文章版はタップ説明パネル用に下に残す */
  if(head){
    if(it.t==="atk")return{ico:"攻",txt:""+intentAtk(e)+(it.hits?"（"+intentPerHit(e)+"×"+it.hits+"）":""),calm:false};
    if(it.t==="desireatk")return{ico:"欲",txt:""+intentAtk(e)+(it.hits?"（"+intentPerHit(e)+"×"+it.hits+"）":"")+"・+"+(it.desire||ELITE_DESIRE_ATK),calm:false};
    if(it.t==="curse")return{ico:"呪",txt:"1",calm:false};
    if(it.t==="blockbuff")return{ico:"盾",txt:it.v+"・+"+(it.buff||0),calm:true};
    if(it.t==="curseatk")return{ico:"呪",txt:"1・"+intentAtk(e),calm:false};
    if(it.t==="summon")return{ico:"呼",txt:"HP"+(it.hp||14)+"・"+(it.atk||5),calm:false};
    if(it.t==="buff")return{ico:"昂",txt:"+"+it.v,calm:true};
    if(it.t==="buffall")return{ico:"昂",txt:"+"+it.v,calm:true};
    if(it.t==="block")return{ico:"盾",txt:""+it.v,calm:true};
    if(it.t==="blockall")return{ico:"守",txt:""+it.v,calm:true};
    if(it.t==="steal")return (S.run&&S.run.shards>0)?{ico:"盗",txt:"1",calm:false}:{ico:"盗",txt:"+4",calm:false};
    if(it.t==="procback")return{ico:"拍",txt:"-1",calm:false};
    if(it.t==="net")return{ico:"網",txt:"-1",calm:false};
    if(it.t==="pweak")return{ico:"簿",txt:"-25%",calm:false};
    if(it.t==="healall")return{ico:"回",txt:"+"+it.v,calm:true};
    return{ico:"回",txt:"+"+it.v,calm:true};
  }
  /* 3体時は列幅90pxに収まる短縮表記（数値は落とさない）。詳しい説明は遊び方とログに出る */
  var many=S.battle&&S.battle.enemies.filter(function(x){return x.hp>0}).length>=3;
  if(many){
    if(it.t==="atk")return{ico:"攻",txt:"攻撃 "+intentAtk(e)+(it.hits?"("+intentPerHit(e)+"×"+it.hits+")":""),calm:false};
    if(it.t==="desireatk")return{ico:"欲",txt:"欲を煽る "+intentAtk(e)+"・欲+"+(it.desire||ELITE_DESIRE_ATK),calm:false};
    if(it.t==="curse")return{ico:"呪",txt:"呪い1枚",calm:false};
    if(it.t==="blockbuff")return{ico:"盾",txt:(it.menace?"威圧":"構え")+" 防"+it.v+"・攻+"+(it.buff||0),calm:true};
    if(it.t==="curseatk")return{ico:"呪",txt:"呪+攻 "+intentAtk(e),calm:false};
    if(it.t==="summon")return{ico:"呼",txt:"群れ HP"+(it.hp||14)+"・攻"+(it.atk||5),calm:false};
    if(it.t==="buff")return{ico:"昂",txt:"強化 攻+"+it.v,calm:true};
    if(it.t==="buffall")return{ico:"昂",txt:"全強化 攻+"+it.v,calm:true};
    if(it.t==="block")return{ico:"盾",txt:(it.menace?"威圧 防"+it.v:"防御"+it.v),calm:true};
    if(it.t==="blockall")return{ico:"守",txt:"全防御"+it.v,calm:true};
    if(it.t==="steal")return (S.run&&S.run.shards>0)?{ico:"盗",txt:"盗む チップ1",calm:false}:{ico:"盗",txt:"取り立て 欲+4",calm:false};
    if(it.t==="procback")return{ico:"拍",txt:"手順-1段",calm:false};
    if(it.t==="net")return{ico:"網",txt:"網 次行動-1",calm:false};
    if(it.t==="pweak")return{ico:"簿",txt:"簿 次攻撃-25%",calm:false};
    if(it.t==="healall")return{ico:"回",txt:"全回復"+it.v,calm:true};
    return{ico:"回",txt:"回復"+it.v,calm:true};
  }
  if(it.t==="atk")return{ico:"攻",txt:"攻撃 "+intentAtk(e)+(it.hits?"（"+intentPerHit(e)+"×"+it.hits+"）":""),calm:false};
  if(it.t==="desireatk")return{ico:"欲",txt:"欲を焚き付ける呪い "+intentAtk(e)+(it.hits?"（"+intentPerHit(e)+"×"+it.hits+"）":"")+"・欲望+"+(it.desire||ELITE_DESIRE_ATK)+"（防御で止めれば欲望なし）",calm:false};
  if(it.t==="curse")return{ico:"呪",txt:"呪い付与 1枚",calm:false};
  if(it.t==="blockbuff")return{ico:"盾",txt:(it.menace?"威圧":"構え")+" 防御"+it.v+"・攻撃+"+(it.buff||0)+"・次が重い",calm:true};
  if(it.t==="curseatk")return{ico:"呪",txt:"呪い1枚＋攻撃 "+intentAtk(e),calm:false};
  if(it.t==="summon")return{ico:"呼",txt:"群れを呼ぶ "+(it.name||"鱗の子")+" HP"+(it.hp||14)+"・攻撃"+(it.atk||5),calm:false};
  if(it.t==="buff")return{ico:"昂",txt:"強化 攻撃+"+it.v,calm:true};
  if(it.t==="buffall")return{ico:"昂",txt:"全体強化 攻撃+"+it.v,calm:true};
  if(it.t==="block")return{ico:"盾",txt:(it.menace?"威圧 防御"+it.v+"・次が重い":"防御"+it.v),calm:true};
  if(it.t==="blockall")return{ico:"守",txt:"全体防御"+it.v,calm:true};
  if(it.t==="steal")return (S.run&&S.run.shards>0)
    ?{ico:"盗",txt:"チップを盗む1",calm:false}
    :{ico:"盗",txt:"取り立て 欲望+4",calm:false};
  if(it.t==="procback")return{ico:"拍",txt:"手順妨害 手順-1段",calm:false};
  if(it.t==="net")return{ico:"網",txt:"網 次ターン行動-1",calm:false};
  if(it.t==="pweak")return{ico:"簿",txt:"出席簿 次の攻撃-25%",calm:false};
  if(it.t==="healall")return{ico:"回",txt:"全体回復"+it.v,calm:true};
  return{ico:"回",txt:"回復"+it.v,calm:true};
}
/* 長押しバナー下部の「次行動」表示（2026-12-19熊谷承認の一覧）。
   アイコンは頭上予告と同じ統一セット。複合行動は2つ並べ、ラベルは5文字以内。 */
function nextAction(e){
  var it=intentOf(e);
  if(S.battle&&S.battle.kind==="core101")return{icons:["katana"],label:"一撃必殺"};
  switch(it.t){
    case "atk":return{icons:["katana"],label:(it.hits>1?"多段攻撃":"攻撃する")};
    case "desireatk":return{icons:["yoku","katana"],label:"欲を焚く"};
    case "curse":return{icons:["noroi"],label:"呪い付与"};
    case "curseatk":return{icons:["noroi","katana"],label:"呪い攻撃"};
    case "block":return{icons:["shield"],label:(it.menace?"威圧防御":"防御する")};
    case "blockbuff":return{icons:["shield","str"],label:(it.menace?"威圧強化":"防御強化")};
    case "blockall":return{icons:["shield"],label:"全体防御"};
    case "buff":return{icons:["str"],label:"攻撃強化"};
    case "buffall":return{icons:["str"],label:"全体強化"};
    case "heal":return{icons:["heart"],label:"回復する"};
    case "healall":return{icons:["heart"],label:"全体回復"};
    case "summon":return{icons:["orb"],label:"召喚する"};
    case "steal":return{icons:["chip"],label:((S.run&&S.run.shards>0)?"チップ盗む":"取り立て")};
    case "procback":return{icons:["sho"],label:"手順干渉"};
    case "net":return{icons:["hand"],label:"網を打つ"};
    case "pweak":return{icons:["weak"],label:"攻撃弱体"};
  }
  return null;
}
function nextActionHTML(e){
  var na=nextAction(e);
  if(!na)return"";
  return '<div class="tip-next"><span>次行動</span>'
    +na.icons.map(function(k){return dmIcon(k)}).join("")
    +'<b>'+na.label+'</b></div>';
}
/* thick HP plate shared by hero and enemies: shield + segmented bar + numbers + preview */
function hpPlate(kind,hp,maxhp,block,prev,prevDemon,subLeft,subRight,animFrom,plateW,predHTML){
  hp=Math.max(0,hp);
  prev=Math.min(prev||0,hp);
  prevDemon=Math.min(prevDemon||0,hp-prev);
  var after=hp-prev-prevDemon;
  var pct=function(v){return (maxhp>0?v/maxhp*100:0).toFixed(1)};
  var segs="";
  if(prevDemon>0)segs+='<i class="hp-prev demon" style="left:'+pct(after)+'%;width:'+pct(prevDemon)+'%"></i>';
  if(prev>0)segs+='<i class="hp-prev" style="left:'+pct(hp-prev)+'%;width:'+pct(prev)+'%"></i>';
  var ghost=(animFrom!==null&&animFrom!==undefined&&animFrom>hp)
    ?'<i class="hp-ghost" style="left:'+pct(hp)+'%;width:'+pct(animFrom-hp)+'%"></i>':"";
  var fill=(animFrom!==null&&animFrom!==undefined&&animFrom!==hp)
    ?'<i class="hp-fill" data-w="'+pct(hp)+'" style="width:'+pct(Math.max(0,animFrom))+'%"></i>'
    :'<i class="hp-fill" style="width:'+pct(hp)+'%"></i>';
  var shieldPop=(kind==="hero"&&Date.now()-shieldFxAt<950)?" pop":"";
  var sw=plateW?(plateW>=144?40:plateW>=104?32:28):0;
  var plateStyle=plateW?' style="position:relative;width:'+plateW+'px;min-width:'+plateW+'px;height:66px;flex:none"':"";
  var rowStyle=plateW?' style="display:contents"':"";
  var shieldStyle=plateW?' style="position:absolute;left:0;top:0;width:'+sw+'px;height:34px"':"";
  var barStyle=plateW?' style="position:absolute;left:'+(sw+4)+'px;top:0;width:'+(plateW-sw-4)+'px;min-width:'+(plateW-sw-4)+'px;height:34px"':"";
  var subStyle=plateW?' style="position:absolute;left:0;right:0;top:'+(predHTML?"46":"37")+'px"':"";
  return '<div class="hp-plate '+kind+(hp/maxhp<=0.25?" low":"")+'"'+plateStyle+'><div class="hp-row"'+rowStyle+'>'
    +'<span class="shield'+(block>0?"":" zero")+shieldPop+'"'+shieldStyle+'><small>防御</small><b>'+block+'</b></span>'
    +'<div class="hp-bar"'+barStyle+'>'+fill+ghost+segs+'<i class="hp-ticks"></i>'
    +'<span class="hp-num"><small>HP</small>'+hp+"/"+maxhp+'</span></div></div>'
    +(predHTML||"")+'<div class="hp-sub"'+subStyle+'><span>'+subLeft+'</span><span>'+subRight+'</span></div></div>';
}
/* 頭上の状態アイコン（ブロック調の四角。文字の列は廃止）。list=[{k,t,n}] k=種類 t=読み上げ n=脇の小数字 */
/* 旧い敵絵がブラウザの記憶に残らないよう、敵絵の読み込みに版を付ける */
function verArt(u){return u.indexOf("assets/")===0?u+"?v=trim-20261217":u}
/* 頭上・説明パネルも由来アイコン統一セット（2026-12-17熊谷指示で旧WebPから置換） */
var STAT_DM={weak:"weak",vuln:"crack",poison:"poison",buff:"str",thorn:"thorn",curse:"noroi",demon:"demon"};
function statIconHTML(k){return dmIcon(STAT_DM[k]||k)}
function statRowHTML(list){
  return '<div class="stat-row" role="list" aria-label="状態">'+list.map(function(x){
    return '<i class="stx k-'+x.k+'" role="listitem" title="'+esc(x.t)+'" aria-label="'+esc(x.t)+'">'+statIconHTML(x.k)+(x.n?'<em>'+x.n+'</em>':"")+'</i>';
  }).join("")+'</div>';
}
/* 各状態の効果の説明（SPEC 4.3・5 と同じ内容。数字は実際の値だけ） */
function foeStatList(e){
  var l=[];
  if(e.weak>0)l.push({k:"weak",t:"弱体 残り"+e.weak+"ターン",n:e.weak,d:"この敵の攻撃が×0.75（端数切り捨て）になる。ターン経過で1ずつ減る。"});
  if(e.vuln>0)l.push({k:"vuln",t:"脆弱（亀裂） 残り"+e.vuln+"ターン",n:e.vuln,d:"この敵が受けるダメージが×1.5になる。毒のダメージは+2。ターン経過で1ずつ減る。"});
  if(e.poison>0)l.push({k:"poison",t:"毒 "+e.poison,n:e.poison,d:"自分のターン終了時、防御を無視して毒の数（亀裂なら+2）のダメージ。そのあと毒が1減る。"});
  if(e.atkUp>0)l.push({k:"buff",t:"強化 攻撃+"+e.atkUp,n:e.atkUp,d:"この敵の攻撃が+"+e.atkUp+"される。"});
  return l;
}
function heroStatList(b,r){
  var l=[];
  var buff=(b.str||0)+(b.buffNext||0);
  if(buff>0)l.push({k:"buff",t:"強化 "+[b.str?"攻撃+"+b.str:"",b.buffNext?"次の攻撃+"+b.buffNext:""].filter(Boolean).join("・"),n:buff,
    d:[b.str?"この戦闘中、攻撃+"+b.str+"。":"",b.buffNext?"次の攻撃に+"+b.buffNext+"。":""].join("")});
  if(b.atkWeak)l.push({k:"weak",t:"弱体 次の攻撃-25%",n:1,d:"教師の出席簿。次に使う攻撃札のダメージが×0.75（端数切り捨て）になる。攻撃札を使うと解ける。"});
  if(b.thorns>0)l.push({k:"thorn",t:"荊 "+b.thorns,n:b.thorns,d:"攻撃されるたび、攻撃した敵に"+b.thorns+"ダメージ。"});
  var cn=b.hand.concat(b.drawPile,b.discard).filter(function(x){return CARDS[x.id].rarity==="curse"}).length;
  if(cn>0)l.push({k:"curse",t:"呪い "+cn+"枚（山札・手札・捨札）",n:cn,d:"呪い札が山札・手札・捨札に合わせて"+cn+"枚ある。札ごとの効果は札の説明どおり。"});
  if(demonActive())l.push({k:"demon",t:"悪魔化中 残り"+r.demonTurns+"ターン",n:r.demonTurns,d:"いまの効果：攻撃札の攻撃+4。攻撃札を使うたび手順完了効果が出る（執行確変・手順は執行に固定）。ターン終了ごとに"+DEMON_TICK+"ダメージ（防御で最大6軽減）。"});
  l.push({k:"demon",t:"悪魔化のしくみ",info:true,d:demonActive()
    ?"欲望が"+DEMON_THRESHOLD+"になると悪魔化（欲望は−"+DEMON_THRESHOLD+"）。持続は2〜4ターン（乱数）、札「悪魔回線」で+2（上限6）。切れても欲望が"+DEMON_THRESHOLD+"以上ならすぐ再び悪魔化。戦闘終了で解除（欲望は10まで下がる）。"
    :"欲望が"+DEMON_THRESHOLD+"になると悪魔化する（欲望は−"+DEMON_THRESHOLD+"）。持続は2〜4ターン（乱数）。札「悪魔回線」で+2ターン（上限6）。得：攻撃札の攻撃+4、攻撃のたび手順完了効果、手順は執行に固定。代償：ターン終了ごとに"+DEMON_TICK+"ダメージ（防御で最大6軽減）。持続が切れても欲望が"+DEMON_THRESHOLD+"以上ならすぐ再び悪魔化する。戦闘終了で解除（欲望は10まで下がる）。"});
  return l;
}
/* ---- 触れている間だけ状態表示（離すと消える）。tipWho: null／"hero"／敵の番号。戦闘が変わったら閉じる ---- */
var tipWho=null,tipBattle=null,slotBattle=null,slotN=0,slotOf=[],slotHolder=[];
function tipPanelHTML(b,r){
  if(tipBattle!==b){tipWho=null;tipBattle=b}
  if(tipWho===null)return"";
  var name,hp,mx,blk,list,extra="",nextHTML="";
  if(tipWho==="hero"){
    name="EXE-404＋肉";hp=r.hp;mx=r.maxhp;blk=b.block;list=heroStatList(b,r);
    extra=demonActive()?"悪魔化中 残り"+r.demonTurns+"ターン・欲望 "+r.desire+"/"+DEMON_THRESHOLD
      :"欲望 "+r.desire+"/"+DEMON_THRESHOLD+"・悪魔化まであと"+Math.max(0,DEMON_THRESHOLD-r.desire);
  }else{
    var e=b.enemies[tipWho];
    if(!e||e.hp<=0){tipWho=null;return""}
    name=e.name;hp=e.hp;mx=e.maxhp;blk=e.block;list=foeStatList(e);
    extra=[e.ai?"役割："+e.ai:"",e.stolenChips>0?"盗んだチップ×"+e.stolenChips+"保持（倒すと取り戻せる）":"",ENEMY_RUMOR[e.id]?"噂：「"+ENEMY_RUMOR[e.id]+"」":""].filter(Boolean).join("／");
    nextHTML=nextActionHTML(e);
  }
  var rows=list.length?list.map(function(x){
    return '<li><span class="tip-ic">'+statIconHTML(x.k)+(x.n?'<em>'+x.n+'</em>':"")+'</span><div><b>'+esc(x.t)+'</b><p>'+esc(x.d)+'</p></div></li>';
  }).join(""):'<li class="none"><div><b>状態異常なし</b></div></li>';
  return '<div class="tip-panel" role="status" aria-label="'+esc(name)+'の状態" data-key="tip"><div class="tip-head"><b>'+esc(name)+'</b>'
    +'<span>HP '+hp+'/'+mx+'・防御 '+blk+'</span></div>'
    +(extra?'<div class="tip-sub">'+esc(extra)+'</div>':"")+'<ul class="tip-list">'+rows+'</ul>'+nextHTML+'</div>';
}
function renderBattle(){
  var b=S.battle,r=S.run,def=b.enemies[0]||ENEMY_BY_ID.core;
  /* 札の演出中（命中・盾の前）は、敵HP・敵防御・主人公の防御を「使う前」の値で見せる（effects.js の playHold） */
  var hold=(playHold&&!playHold.released)?playHold:null;
  var hpHeld=!!(hold&&hold.hpHeld),blockHeld=!!(hold&&hold.blockHeld);
  function shownHp(e,i){return(hpHeld&&hold.hp[i]!=null)?hold.hp[i]:e.hp}
  var alive=b.enemies.filter(function(e,i){return shownHp(e,i)>0}).length;
  /* 並びの数は戦闘中ずっと固定（倒れた敵の場所は空けておく）。召喚で増えたときだけ増やす */
  /* 画面の枠は最大3つ。召喚された敵（配列の後ろに追加される）は、倒れた敵の枠に入れる（ゲーム側は並びを変えない） */
  if(slotBattle!==b){slotBattle=b;slotN=0;slotOf=[];slotHolder=[]}
  /* 強敵・ボス（配列の先頭）は表示上いちばん右の枠へ。並び順・狙い番号はゲーム側のまま、画面の枠だけを決める */
  var eliteB=(b.kind==="elite"||b.kind==="boss");
  if(eliteB&&slotOf.length===0&&b.enemies.length>0){slotOf[0]=b.enemies.length-1;slotHolder[b.enemies.length-1]=0}
  b.enemies.forEach(function(e,i){
    if(typeof e.slot==="number"){slotOf[i]=e.slot;slotHolder[e.slot]=i;return}
    if(slotOf[i]!=null)return;
    var s=-1,k;
    for(k=0;k<slotHolder.length;k++){var h=b.enemies[slotHolder[k]];if(slotHolder[k]==null||!h||h.hp<=0){s=k;break}}
    if(s<0){
      s=slotHolder.length;
      /* 枠が増えるとき、生きている強敵が右端なら、強敵を1つ右へ送り、新しい敵はその左に入れる */
      var last=s-1;
      if(eliteB&&last>=0&&slotHolder[last]===0&&b.enemies[0].hp>0){slotHolder[s]=0;slotOf[0]=s;s=last}
    }
    slotOf[i]=s;slotHolder[s]=i;
  });
  slotN=Math.max(slotN,slotHolder.length);
  var selInst=(selectedIdx!==null&&b.hand[selectedIdx]&&isPlayable(b.hand[selectedIdx]))?b.hand[selectedIdx]:null;
  var selFx=selInst?CARDS[selInst.id].fx:null;
  var selPreview=selInst?previewAll(selInst):null; /* 手順完了・悪魔化の有無だけ使う。ダメージ数字は出さない */
  var foes=b.enemies.map(function(e,i){
    if(slotHolder[slotOf[i]]!==i)return null; /* 枠を譲った（倒れて、枠を召喚に使われた）敵は描かない */
    var eHp=shownHp(e,i),eBlock=(hpHeld&&hold.eblock[i]!=null)?hold.eblock[i]:e.block;
    if(eHp<=0)return'<button class="foe foe-gone'+(e.small?" small":"")+'" data-key="foe'+i+'" tabindex="-1" disabled aria-hidden="true"></button>';
    var it=intentLabel(e,true); /* 頭上は文章なし */
    var hit=(!hpHeld&&e._hit&&Date.now()-e._hitAt<850)?1:0;
    /* 赤い命中ダメージ数字：命中FX（約720ms〜）に隠れないよう0.5秒遅らせて出し、1.9秒で消す */
    var hitNum=(!hpHeld&&e._hit&&Date.now()-e._hitAt<1900)?'<span class="dmgnum" data-key="d'+e._hitAt+'">'+e._hit+'</span>':"";
    var subRight=(b.target===i?'<span class="ok">狙い中</span>':"");
    var subLeft=(e.stolenChips>0?'<span class="pv">チップ×'+e.stolenChips+'保持</span>':"");
    var eliteKind=(i===0&&(b.kind==="elite"||b.kind==="boss"))?b.kind:null;
    return '<button class="foe'+(e.small?" small":"")+(OCCULT_IDS[e.id]?" foe-occult foe-occult-"+e.id:"")+(eliteKind?" "+eliteKind+"-foe":"")+(b.target===i?" target":"")+(hit?" hit":"")+(attackingIdx===i?" attacking":"")+(actingIdx===i?" acting act-"+actingKind:"")+'" data-key="foe'+i+'" data-act="target" data-idx="'+i+'" aria-label="'+esc(e.name)+(eliteKind==="boss"?"（ボス）":eliteKind?"（強敵）":"")+'を狙う">'
      +'<div class="port"><div class="breath"><img src="'+verArt(enemyArtOf(e))+'" alt="'+esc(e.name)+'" draggable="false">'+(eliteKind?'<i class="foe-eye-glow" aria-hidden="true"></i>':"")+'<div class="head-anchor"><div class="head-top">'
      +((eliteKind||b.target===i)?'<div class="head-tags">'+(eliteKind?'<span class="elite-tag">'+(eliteKind==="boss"?"ボス":"強敵")+'</span>':"")+(b.target===i?'<span class="target-tag">'+dmIcon("target")+'狙い</span>':"")+'</div>':"")
      +'<span class="intent'+(it.calm?" calm":"")+'">'+intentIconHTML(it.ico)+it.txt+'</span>'
      +statRowHTML(foeStatList(e))+'</div></div></div>'
      +(hit?'<i class="glow glow-hit" data-key="gh'+e._hitAt+'" aria-hidden="true"></i>':"")+hitNum+'</div>'
      +'<div class="nm">'+esc(e.name)+'</div><div class="sp2">'+esc(e.species)+'</div>'
      +hpPlate("foe-hp",eHp,e.maxhp,eBlock,0,0,subLeft,subRight,(foeHpFrom&&foeHpFrom[i]!=null)?foeHpFrom[i]:null,90)
      +'</button>';
  });
  foes=foes.map(function(h,i){return h===null?null:{s:slotOf[i],h:h}}).filter(Boolean).sort(function(a,b2){return a.s-b2.s}).map(function(o){return o.h}).join("");
  /* 被害予測は endTurn と同じ順序のシミュレーション（predictedHurt）で出す。防御の二重計算をしない */
  var pred=predictedHurt(),totalHurt=pred.hurt;
  var n=b.hand.length,mid=(n-1)/2;
  /* fan stays inside the centre column: rails (62+74) + gaps/padding are reserved */
  var vw=Math.min(window.innerWidth||390,440);
  /* fan width budget keeps each card's exposed strip tappable (~30px at 5 cards / 390px)
     and keeps even a lifted edge card clear of the ◀ ▶ arrows in the rails;
     the selected card keeps its slot and its neighbours shift away to open a gap */
  var maxFanW=Math.min(vw-162,228);
  var step=n>1?Math.max(0,Math.min(38,(maxFanW-108)/(n-1))):0;
  var hand=b.hand.map(function(inst,i){
    var off=i-mid;
    var gap=(selectedIdx===null||i===selectedIdx)?0:(i<selectedIdx?-12:12);
    var sink=(selectedIdx!==null&&i!==selectedIdx)?9:0;
    var style="--x:"+(off*step+gap).toFixed(1)+"px;--y:"+(off*off*2+sink).toFixed(1)+"px;--r:"+(off*2.6).toFixed(1)+"deg;--z:"+(10+i);
    return cardHTML(inst,"play",i,style);
  }).join("");
  var mc=mottoCost();
  var blockedPart=pred.blocked;
  var heroSubLeft="手順完了 "+b.completions+"回";
  var heroSubRight=totalHurt>0
    ?(totalHurt>=r.hp
      ?'<span class="pv">−'+Math.min(totalHurt,r.hp)+'→0</span> <span class="lethal">致命</span>'
      :'<span class="pv">予告 −'+totalHurt+'→'+(r.hp-totalHurt)+'</span>')
    :'<span class="ok">被害なし</span>';
  /* 被害予測：主人公HPゲージの下の細いバー。文字・数字なし。青＝止まる分、赤斜線＝減る分（代償の悪魔化・呪いも減る分に含める） */
  var predTotal=blockedPart+totalHurt;
  var predHTML='<div class="pred-bar" role="img" aria-label="'+(enemyPhase?"敵の攻撃中":totalHurt>0?"被害予測 −"+totalHurt+"、防御で止まる分 "+blockedPart:"被害予測 なし")+'">'
    +((!enemyPhase&&predTotal>0)?'<i class="pb-block" style="width:'+(blockedPart/predTotal*100).toFixed(1)+'%"></i><i class="pb-hurt" style="width:'+(totalHurt/predTotal*100).toFixed(1)+'%"></i>':"")+'</div>';
  /* procedure bar: always coloured, current stage ringed and glowing */
  var procIcons=["ki","sho","shitsu"];
  var procBar='<div class="proc-bar" role="img" aria-label="手順 現在は'+STAGE[b.stage]+'">'
    +STAGE.map(function(s2,i){
      var state=i<b.stage?"済":(i===b.stage?(demonActive()&&i===2?"確変":"中"):"待ち");
      var corpseAct=["糸を張る","死体の目","死体の手"][i];
      return (i?'<span class="proc-arrow">→</span>':"")
        +'<div class="proc-seg s'+i+(i<b.stage?" done":"")+(i===b.stage?" cur":"")+'" title="'+s2+'：'+corpseAct+'">'
        +'<span class="ico" aria-hidden="true">'+dmIcon(procIcons[i])+'</span>'+s2+'<small>'+corpseAct+"・"+state+'</small></div>';
    }).join("")+'</div>';
  /* mini log: selected-card prediction, else enemy line at battle start, else latest log */
  var mlMain,mlHint;
  if(selInst){
    var c=CARDS[selInst.id],fx=c.fx,up=selInst.up?3:0,parts=[];
    if(fx.dmg)parts.push(fx.all?"全体攻撃":"攻撃"+(fx.hits?"（"+fx.hits+"回）":""));
    if(selPreview&&selPreview.triggered)parts.push("悪魔化する");
    var prevBlock=(fx.block?fx.block+up:0)+(fx.blockDesire?Math.min(14,r.desire)+(selInst.up?3:0):0)+(fx.blockPerFoe?fx.blockPerFoe*b.enemies.filter(function(e){return e.hp>0}).length:0)+(fx.stageBlock&&c.stage>=0&&c.stage===b.stage?fx.stageBlock:0);
    if(prevBlock||fx.block||fx.blockDesire)parts.push("防御+"+prevBlock+" → 被害 "+totalHurt+"→"+predictedHurt(prevBlock).hurt);
    if(fx.heal)parts.push("回復+"+Math.min(fx.heal+up,Math.max(0,r.maxhp-r.hp)));
    if(fx.buff)parts.push("次の攻撃+"+(fx.buff+up));
    if(fx.weak)parts.push("敵を弱体"+fx.weak+"T");
    if(fx.weakAll)parts.push("敵全体を弱体"+fx.weakAll+"T");
    if(fx.vuln)parts.push("亀裂"+fx.vuln+"T");
    if(fx.vulnAll)parts.push("全体に亀裂"+fx.vulnAll+"T");
    if(fx.burn)parts.push("呪い1枚を焼く");
    if(fx.burnAll)parts.push("呪いをすべて焼く");
    if(fx.shard)parts.push("チップ+"+fx.shard+"（上限10）");
    if(selPreview&&selPreview.completes)parts.push(selPreview.bonusRaw>0?"手順完了+"+selPreview.bonusRaw:"手順完了・空振り");
    if(selPreview&&selPreview.completes&&!selPreview.perAttack)parts.push("防御+3・1枚引く");
    if(selPreview&&selPreview.completes&&(b.chainTurn||0)>=1)parts.push("連鎖"+(b.chainEnergyUsed?"":"・行動+1"));
    if(fx.selfDmg)parts.push("HP-"+fx.selfDmg);
    if(fx.discardHandDraw)parts.push("手札"+(b.hand.length-1)+"枚を捨てて"+b.hand.length+"枚引く");
    if(fx.exhaustHand)parts.push("手札1枚を廃棄");
    if(fx.str)parts.push("この戦闘中、攻撃+"+fx.str);
    if(fx.thorns)parts.push("荊+"+fx.thorns);
    if(fx.poison)parts.push("敵に毒"+fx.poison);
    if(fx.poisonAll)parts.push("敵全体に毒"+fx.poisonAll);
    if(fx.blockNext)parts.push("次ターン防御+"+fx.blockNext);
    if(fx.drawNext)parts.push("次ターン"+fx.drawNext+"枚多く引く");
    if(fx.energyNext)parts.push("次ターン行動+"+fx.energyNext);
    if(fx.energyPerTurn)parts.push("毎ターン行動+"+fx.energyPerTurn+"・欲望+2");
    if(fx.energy)parts.push("行動+"+fx.energy);
    if(fx.draw)parts.push(fx.draw+"枚引く");
    if(fx.advance&&!(selPreview&&selPreview.completes))parts.push("手順を1段進める");
    if(fx.desire)parts.push("欲望"+(fx.desire>0?"+":"")+fx.desire);
    if(fx.demonReset)parts.push(demonActive()?"悪魔化解除・欲望→0（代償も消える）":"欲望→0");
    if(fx.exhaust)parts.push("焼却");
    mlMain="「"+esc(c.name)+"」"+(parts.length?parts.join("／"):esc(c.desc));
    mlHint=(selectedIdx+1)+"/"+n+"・◀▶・再タップ使用";
  }else if(selectedIdx!==null&&b.hand[selectedIdx]){
    mlMain="「"+esc(CARDS[b.hand[selectedIdx].id].name)+"」";
    mlHint=(selectedIdx+1)+"/"+n+"・"+hintFor(selectedIdx);
  }else if(b.showLine){
    mlMain='<span class="line">「'+esc((def.lines&&def.lines.appear?def.lines.appear[(battleSerial+0)%def.lines.appear.length]:def.line))+'」</span>';
    mlHint="札タップ／◀▶で選択";
  }else{
    mlMain=esc(b.log[b.log.length-1]||"");
    mlHint="札タップ／◀▶で選択";
  }
  if(enemyPhase){mlMain=esc(b.log[b.log.length-1]||"敵の攻撃");mlHint="敵の攻撃中…"}
  var form=heroForm();
  var demonImpact=(demonActive()&&Date.now()-demonImpactAt<900)?'<div class="demon-impact" data-key="di'+demonImpactAt+'" aria-hidden="true"></div>':"";
  var desireT=Math.max(0,Math.min(1,(r.desire-10)/10)); /* 欲望10から20へ段階的に赤く */
  var desireTint=(!demonActive()&&desireT>0)?'<div class="desire-tint" style="opacity:'+(desireT*0.85).toFixed(2)+'" aria-hidden="true"></div>':"";
  /* 赤い目: 欲望0〜20で段階的に赤みを増す。姿の切り替え（10・15・悪魔化）とは別に、目の位置へ赤い光を重ねる */
  var eyeT=demonActive()?1:Math.max(0,Math.min(1,r.desire/DEMON_THRESHOLD));
  var eyesHTML=eyeT>0?'<div class="hero-eyes'+(demonActive()?" max":"")+'" style="--et:'+eyeT.toFixed(3)+'" aria-hidden="true"><i></i><i></i></div>':"";
  var pillStyle=demonActive()?"":' style="background:rgb(255,'+Math.round(233-desireT*150)+','+Math.round(220-desireT*165)+')"';
  /* 悪魔化/欲望ピルの下の赤ゲージ（2026-12-19熊谷指示）：欲望/20で左から溜まり、悪魔化中は満タン */
  var meterPct=demonActive()?100:Math.max(0,Math.min(100,r.desire/DEMON_THRESHOLD*100));
  var desireMeterHTML='<span class="desire-meter'+(demonActive()?" full":"")+'" role="img" aria-label="'+(demonActive()?"悪魔化中・ゲージ満タン":"欲望ゲージ "+r.desire+"/"+DEMON_THRESHOLD)+'"><i style="width:'+meterPct.toFixed(1)+'%"></i></span>';
  var sparks=[[-52,-38],[-30,34],[48,-30],[58,26],[-62,6],[36,48]].map(function(d,i){
    return '<span class="spark" style="--dx:'+d[0]+'px;--dy:'+d[1]+'px;animation-delay:'+(i*0.03)+'s"></span>'}).join("");
  var shieldGainHTML=(shieldGainFx&&Date.now()-shieldGainFx.at<1000&&!heroFx)
    ?'<span class="shield-gain" data-key="sg'+shieldGainFx.at+'" aria-hidden="true">防御 +'+shieldGainFx.amount+'</span>':"";
  var healHTML=(healFx&&Date.now()-healFx.at<1100&&!heroFx)
    ?'<div class="heal-glow" data-key="hg'+healFx.at+'" aria-hidden="true"></div>'
     +[[24,58,17],[44,66,22],[64,56,16],[34,44,14],[56,42,15]].map(function(d,i){
        return '<span class="heal-plus" data-key="hp'+i+"-"+healFx.at+'" style="left:'+d[0]+'%;top:'+d[1]+'%;font-size:'+d[2]+'px;animation-delay:'+(i*0.09)+'s" aria-hidden="true">＋</span>'}).join("")
     +'<span class="heal-gain" data-key="hn'+healFx.at+'" aria-hidden="true">回復 +'+healFx.amount+'</span>'
    :"";
  var cardFxHTML="";
  if(cardFx&&Date.now()-cardFx.at<1080){
    var embers=[[-38,-52],[-16,-70],[14,-64],[36,-46],[-28,-30],[26,-84]].map(function(d,i){
      return '<span class="ember" style="--dx:'+d[0]+'px;--dy:'+d[1]+'px;animation-delay:'+(i*0.06)+'s"></span>'}).join("");
    if(cardFx.kind==="discard"){
      var stack=[-7,0,7].map(function(tilt){
        return '<div class="card-fx-card" style="--tilt:'+tilt+'deg"><img src="'+cardFx.img+'" alt=""><span>'+esc(cardFx.name)+'</span></div>'}).join("");
      cardFxHTML='<div class="card-fx discard" data-key="cf'+cardFx.at+'" aria-hidden="true"><div class="card-fx-stack">'+stack+'</div>'
        +'<div><span class="card-fx-label">'+esc(cardFx.label)+'</span></div></div>';
    }else{
      cardFxHTML='<div class="card-fx burn" data-key="cf'+cardFx.at+'" aria-hidden="true">'+embers
        +'<div class="card-fx-card"><img src="'+cardFx.img+'" alt=""><span>'+esc(cardFx.name)+'</span></div>'
        +'<div><span class="card-fx-label">'+esc(cardFx.label)+'「'+esc(cardFx.name)+'」</span></div></div>';
    }
  }
  var clawHTML=(heroFx
    ?'<div class="claw-fx'+(heroFx.blocked?" deflected":"")+'" data-key="cl'+heroFx.key+'" aria-hidden="true"><i></i><i></i><i></i>'+(heroFx.blocked?"":sparks)+'</div>'
     +(heroFx.blocked?'<span class="shield-ring" data-key="sr'+heroFx.key+'" aria-hidden="true"></span>':"")
    :"")
    /* 被弾数字は爪痕（約380ms）より長く残す。キーが同じ間は同じ要素なので、アニメは頭から再生し直さない */
    +((heroNum&&Date.now()-heroNum.at<950)
      ?'<span class="hero-dmgnum'+(heroNum.blocked?" blocked-num":"")+'" data-key="hd'+heroNum.key+'" aria-hidden="true">'+heroNum.txt+'</span>'
      :"");
  return '<div class="screen battle-screen no-sit'+(demonActive()?" demon":"")+(demonImpact?" demon-impacting":"")+(enemyPhase?" enemy-phase":"")+'" data-layer="'+r.layer+'" style="--board:url('+absURL(boardFor(r.layer))+')"><div class="battle-bg" style="background-image:url('+boardFor(r.layer)+')"></div>'+'<div class="flames"></div>'
  +demonImpact
  /* A. mini header 4% */
  +'<div class="b-head"><span>第<b>'+r.layer+'</b>層</span><span>深度<b>−'+depthOf(r.layer)+'m</b></span><span><b>'+b.turn+'</b>ターン目</span><span class="sp"></span>'
  +'<span class="piles"><button data-act="pile" data-kind="draw" aria-label="山札 '+b.drawPile.length+'枚を見る">山<b>'+b.drawPile.length+'</b></button> <button data-act="pile" data-kind="discard" aria-label="捨札 '+b.discard.length+'枚を見る（山札に戻って再利用）">捨<b>'+b.discard.length+'</b></button> <button data-act="pile" data-kind="exhaust" aria-label="廃棄札 '+((b.exhaustPile||[]).length)+'枚を見る（この戦闘中使えない）">廃<b>'+((b.exhaustPile||[]).length)+'</b></button></span>'
  +'<button class="settings-btn" data-act="settings" aria-label="設定（音・デッキ・遊び方）">⚙</button></div>'
  /* C. procedure bar 6% */
  +procBar
  /* D. arena 42% */
  +'<div class="battle-stage"><div class="combat three"><div class="hero-side'+form.cls+(heroFx?(heroFx.blocked?" blocked-fx":" hurt"):"")+(heroAct?" act-"+heroAct:"")+'">'
  +'<div class="hero-port" data-act="hero-tip" role="button" aria-label="主人公の状態を見る">'+(demonActive()?'<i class="glow glow-demon'+(demonImpact?" burst":"")+'" aria-hidden="true"></i>':(desireT>0?'<i class="glow glow-demon faint" style="opacity:'+(desireT*0.5).toFixed(2)+'" aria-hidden="true"></i>':""))+'<div class="breath"><img src="'+form.img+'" alt="'+form.alt+'" draggable="false"><div class="head-anchor"><div class="head-top">'+(demonActive()
    ?'<span class="hero-intent demon-pill">'+dmIcon("demon")+'悪魔化 残り'+r.demonTurns+'T・毎T−'+DEMON_TICK+'</span>'
    :'<span class="hero-intent'+(r.desire>=15?" hot":"")+'"'+pillStyle+'>'+dmIcon("yoku")+'欲望 '+r.desire+"/"+DEMON_THRESHOLD+'</span>')
  +desireMeterHTML
  +statRowHTML(heroStatList(b,r).filter(function(x){return !x.info}))+'</div></div>'+eyesHTML+'</div>'
  +(!demonActive()&&desireT>0?'<span class="screen-glow" style="opacity:'+(desireT*0.8).toFixed(2)+'" aria-hidden="true"></span>':"")+clawHTML+shieldGainHTML+healHTML+'</div>'
  +'<div class="nm">'+form.nm+'</div>'+(function(){var f=corpseFx();
    return f?'<div class="sp2" title="'+esc(r.corpse.name)+'の肉：'+esc(f.desc)+'"><span class="cfx">'+f.nm+'</span>'+esc(f.short)+'</div>'
      :'<div class="sp2">'+(r.corpse?esc(r.corpse.name)+"の肉を借用中":"半死体操演・肉なし")+'</div>'})()
  +hpPlate("hero",r.hp,r.maxhp,blockHeld?hold.block:b.block,enemyPhase?0:totalHurt-pred.demon,enemyPhase?0:pred.demon,heroSubLeft,enemyPhase?(heroFx&&heroFx.blocked?'<span class="ok">防御で止めた'+(heroFx.absorbed||0)+'・通った0</span>':heroFx?'<span class="pv">'+(heroFx.absorbed>0?'止めた'+heroFx.absorbed+'／通った':'爪痕 ')+'−'+heroFx.dmg+'</span>':'<span class="pv">敵の攻撃中</span>'):heroSubRight,heroHpFrom,90,predHTML)
  +'</div>'
  +'<div class="foes three n'+Math.min(3,slotN)+'">'+foes+'</div></div>'+tipPanelHTML(b,r)+'</div>'
  /* E. mini log（案内バナー）は2026-12-18に削除 */
  /* F. hand / controls 36% */
  +'<div class="hand-zone">'
  +'<div class="rail rail-left">'
  +'<button class="btn red motto-btn" data-act="motto"'+(((b.mottoTurn||0)>=2||enemyPhase)?' disabled':"")+'>もっと<small>'+((b.mottoTurn||0)>=2?"今ターンは限界":"行動+1・引く<br>欲望+"+mc.desire+(mc.hp>0?"・HP-"+mc.hp:""))+'</small></button>'
  +'<button class="hand-arrow" data-act="hand-prev" aria-label="前の札を選ぶ"'
  +((enemyPhase||n===0||selectedIdx===0)?' disabled':"")
  +'><span class="ha-chev" aria-hidden="true">◀</span><span class="ha-label">前の札</span></button>'
  +'<div class="energy-orb" aria-label="行動 '+b.energy+'"><span class="px-num" aria-hidden="true">'+String(b.energy).split("").map(function(d){return '<img src="assets/ui/digits/digit-'+d+'.png" alt="">'}).join("")+'</span><span>行動 / 3</span></div>'
  +'<button class="pile draw-pile" data-act="pile" data-kind="draw" aria-label="山札 '+b.drawPile.length+'枚の中身を見る"><b>'+b.drawPile.length+'</b>山札</button>'
  +'</div>'
  +'<div class="hand-fan'+(selectedIdx!==null?" has-selection":"")+'">'+hand+'</div>'
  +'<div class="rail rail-right">'
  +'<button class="btn endturn-btn" data-act="endturn"'+(enemyPhase?' disabled':"")+'>'+(enemyPhase?"敵の攻撃…":"ターン終了")+(b.energy>0?'<small>行動'+b.energy+'残し<br>欲望-'+(b.energy*2)+'</small>':"")+'</button>'
  +'<button class="hand-arrow" data-act="hand-next" aria-label="次の札を選ぶ"'
  +((enemyPhase||n===0||selectedIdx===n-1)?' disabled':"")
  +'><span class="ha-chev" aria-hidden="true">▶</span><span class="ha-label">次の札</span></button>'
  +'<button class="chip-btn" data-act="chip"'+((b.chipUsed||r.shards<=0||enemyPhase)?' disabled':"")+'>チップ×<b>'+r.shards+'/10</b> 使う<br><small>'+(b.chipUsed?"使用済み":"防御6・攻+2・引く")+'</small></button>'
  +'<div class="pile-row"><button class="pile discard-pile" data-act="pile" data-kind="discard" aria-label="捨札 '+b.discard.length+'枚を見る（山札に戻って再利用）"><b>'+b.discard.length+'</b>捨札</button>'
  +'<button class="pile exhaust-pile" data-act="pile" data-kind="exhaust" aria-label="廃棄札 '+((b.exhaustPile||[]).length)+'枚を見る（この戦闘中使えない）"><b>'+((b.exhaustPile||[]).length)+'</b>廃棄</button></div>'
  +'</div>'
  +'</div>'+cardFxHTML+'</div>';
}
function rateBoxHTML(kind){
  var rates=REWARD_RATES[kind];
  var offset=0;
  var label=kind==="boss"?"ボス報酬":(kind==="elite"?"強敵報酬":"通常報酬");
  return '<div class="rate-box">'+label+'の出現率（1枠）<br>'
    +'<span class="rc">●コモン '+Math.max(0,rates.common-offset)+'%</span>　'
    +'<span class="ru">●アンコモン '+rates.uncommon+'%</span>　'
    +'<span class="rr">●レア '+(rates.rare+offset)+'%</span>'
    +(kind==="boss"?"<br>レア確定。選んだ札は、次の個体へ移植される。"
      :"<br>プラス付きは1%")
    +'</div>';
}
function renderReward(){
  var cards=(S.reward||[]).map(function(r,i){return cardHTML(typeof r==="string"?{id:r,up:false}:r,"reward",i)}).join("");
  var kind=S.bossReward?"boss":(S.run.elite?"elite":"normal");
  if(S.bossReward){
    return '<div class="screen reward-screen">'+hud()+'<div class="board-strip"><img src="'+BOARD_ART.layer10+'" alt="招かれた鱗。鱗の一枚一枚が天秤の皿になり、同じ顔が映る">'+'</div><div class="flames"></div>'
    +'<div class="section-h"><div class="kicker">CORE CRACKED ／ コアに亀裂</div><h2>レア札を選べ</h2><p>ボスを倒し、コアに亀裂が入った。だが青い炎は、まだ消えていない。割れた画面から記録を回収し、レア札を1枚だけ次の個体へ移植できる。'+(S.corpseNote?"<br>"+esc(S.corpseNote):"")+(S.demonEnded?"<br>悪魔化は解除された。死体の目が閉じ、操演が戻った。":"")+'</p></div>'
    +'<div class="reward-cards">'+cards+'</div>'
    +'<div class="choices"><button class="btn ghost" data-act="skip">選ばない（継承なし）</button></div>'
    +rateBoxHTML(kind)+'</div>';
  }
  return '<div class="screen reward-screen">'+hud()+'<div class="board-strip"><img src="'+boardFor(S.run.layer)+'" alt="第'+S.run.layer+'層 '+LAYER_NAMES[S.run.layer]+'の風景">'+'</div><div class="flames"></div>'
  +'<div class="section-h"><div class="kicker">PROCESSED ／ 処理完了・深度−'+depthOf(S.run.layer)+'m</div><h2>札を選べ</h2><p>'+(S.corpseNote?esc(S.corpseNote)+"<br>":"")+'割れた画面から記録を回収した。集めるか、組むか。デッキは、お前の体だ。次は上へ――もっと深く。'+(S.demonEnded?"<br>悪魔化は解除された。死体の目が閉じ、操演が戻った。":"")+'<br>ステージクリアで記憶片チップを'+(S.chipPickup?"拾えた（+1）":"拾えなかった")+'（所持'+S.run.shards+'/10）、自己修復+'+(S.run.elite?7:4)+'。</p></div>'
  +'<div class="reward-cards">'+cards+'</div>'
  +'<div class="choices"><button class="btn ghost" data-act="skip">選ばない（チップ+1）</button></div>'
  +rateBoxHTML(kind)+'</div>';
}
function renderAltar(){
  var mode=S.altarMode;
  var body="";
  if(!mode){
    body='<div class="choices">'
    +'<button class="choice" data-act="altar" data-mode="heal"><b>恥肉を食う</b><span>覆い皿の端を食い、HPを最大の35%回復する。甘い。理由は考えない。</span></button>'
    +'<button class="choice" data-act="altar" data-mode="delete"><b>回路を切除する</b><span>デッキから札を1枚取り除く。薄いデッキは、強い。</span></button>'
    +'<button class="choice" data-act="altar" data-mode="upgrade"><b>回路を焼き直す</b><span>札を1枚強化する（数値+3）。</span></button></div>';
  }else{
    var rows=S.run.deck.map(function(d,i){
      var c=CARDS[d.id];
      if(mode==="upgrade"&&d.up)return"";
      return '<button class="deck-row" style="border-left:8px solid '+rarityColor(c.rarity)+'" data-act="altar-pick" data-idx="'+i+'"><span>'+esc(c.name)+(d.up?"＋":"")+' <small style="color:var(--dim)">'+c.type+(c.stage>=0?"・"+STAGE[c.stage]:"")+'</small></span><span>'+(mode==="delete"?"切除":"強化")+'</span></button>';
    }).join("");
    body='<div class="choices"><div class="overlay" style="position:static;background:none;padding:0"><div class="box" style="max-height:none">'+rows+'</div></div>'
    +'<button class="btn ghost" data-act="altar-back">戻る</button></div>';
  }
  return '<div class="screen">'+hud()+'<div class="board-strip"><img src="'+boardFor(S.run.layer)+'" alt="第'+S.run.layer+'層の祭壇">'+'</div><div class="flames"></div>'
  +'<div class="section-h"><div class="kicker">ALTAR ／ 祭壇・深度−'+depthOf(S.run.layer)+'m</div><h2>祭壇</h2><p>銀の覆い皿は、開かない。欲を焚き付ける呪いを武器にする民の儀式だ。祈りがまだ温かい中で、1つだけ選べる。'+(S.run.layer===9?"次はボス戦。休んだ分、ボスが昂ぶる（"+bossRageText()+"）。":"次の層は強敵だらけだ。")+'</p></div>'+body+'</div>';
}
function renderSupply(){
  var max=supplyDeleteMax(),left=S.supplyDelete||0,body="";
  if(!left){
    var btns="";
    for(var n=0;n<=max;n++){
      btns+='<button class="choice" data-act="supply-count" data-idx="'+n+'"><b>'+(n===0?"削除しない":n+"枚削除する")+'</b><span>'+(n===0?"チップを温存して次へ進む。":"チップ"+(n*SUPPLY_DELETE_COST)+"枚を払い、デッキから"+n+"枚取り除く。")+'</span></button>';
    }
    body='<div class="choices">'+btns+'</div>';
  }else{
    var rows=S.run.deck.map(function(d,i){
      var c=CARDS[d.id];
      return '<button class="deck-row" style="border-left:8px solid '+rarityColor(c.rarity)+'" data-act="supply-pick" data-idx="'+i+'"><span>'+esc(c.name)+(d.up?"＋":"")+' <small style="color:var(--dim)">'+c.type+(c.stage>=0?"・"+STAGE[c.stage]:"")+'</small></span><span>削除（チップ'+SUPPLY_DELETE_COST+'）</span></button>';
    }).join("");
    body='<div class="choices"><div class="overlay" style="position:static;background:none;padding:0"><div class="box" style="max-height:none">'+rows+'</div></div>'
    +'<button class="btn ghost" data-act="supply-finish">ここで終える（残り'+left+'枚は削除しない）</button></div>';
  }
  return '<div class="screen">'+hud()+'<div class="board-strip"><img src="'+UI_ART.supplyPink+'" alt="補給"></div><div class="flames"></div>'
  +'<div class="section-h"><div class="kicker">SUPPLY ／ 補給・深度−'+depthOf(S.run.layer)+'m</div><h2>補給</h2><p>チップ+1、HP+8。所持チップ'+S.run.shards+'/10、デッキ'+S.run.deck.length+'枚。'
  +(left?"あと"+left+"枚、削除する札を選べ（1枚につきチップ"+SUPPLY_DELETE_COST+"枚）。":(max>0?"チップ"+SUPPLY_DELETE_COST+"枚でデッキ1枚削除できる。何枚削除するか選べ（最大"+max+"枚）。":"チップが"+SUPPLY_DELETE_COST+"枚未満のため、削除はできない。"))
  +(S.run.layer===9?"次はボス戦。休んだ分、ボスが昂ぶる（"+bossRageText()+"）。":"次の層は3択とも強敵だ。")+'</p></div>'+body+'</div>';
}
function renderDeath(){
  var demonSelf=!!S.deathDemonSelf;
  var seed=rumorSeed();
  var hero=HERO_LINES.death[seed%HERO_LINES.death.length];
  var big=BIG_LINES.death[(seed+3)%BIG_LINES.death.length];
  var rum=RUMORS[Math.abs(seed+7)%RUMORS.length][0];
  var title=demonSelf
    ? '<div class="death-bug" aria-label="悪魔化して自滅した">'
      +'<div>「もっと、もっと、もっと――」</div>'
      +'<div>欲望、20。13番目の月が、ぼくの画面に昇る。</div>'
      +'<div>「欲しがりなさい。それが、救いです」</div>'
      +'<div>戦いは終わらない。戦いは終わらな■。戦いは■わら■■■</div>'
      +'<div>個体、終了。影だけが、先に歩いてい■。影だけが、影だけが、影だ■が――</div>'
      +'</div><div class="big-line death-demon">悪魔・・・</div>'
    : '<div class="big-line">やられた。</div>';
  return '<div class="screen death-screen"><div class="hero" style="flex:none;padding-bottom:6px"><div class="hero-bg" style="background-image:url('+UI_ART.deathBlueFlame+')"></div><div class="flames"></div>'
  +'<div class="kicker">BODY LOST ／ 個体欠番・404</div>'
  +'<img class="scrap-img scrap-hero" src="'+UI_ART.heroScrap+'" alt="スクラップになったEXE-404。色を失い、糸の切れた半死体操演の姿">'
  +title
  +'<div class="choices death-cta"><button class="btn red" data-act="revive">ビッグリソースへ転送</button></div>'
  +'<div class="death-cards">'
  +'<div class="death-card death-card-main"><b>糸は全て切れ、</b><span>借りていた肉が落ちた。この個体は戻れない。<br>到達：第'+(S.run?S.run.layer:1)+'層（深度−'+depthOf(S.run?S.run.layer:1)+'m）／ 処理 '+(S.run?S.run.kills:0)+' 件<br>コア破砕は未完。だが割れた画面越しに記録だけ回収された。次の個体が、継承の間で目覚める。</span></div>'
  +'<div class="death-card death-card-hero"><b>EXE-404</b><span>「'+esc(hero)+'」</span></div>'
  +'<div class="death-card death-card-big"><b>ビッグリソース</b><span>「'+esc(big)+'」</span></div>'
  +'<div class="death-card death-card-rumor"><b>猿たちの噂</b><span>「'+esc(rum)+'」</span></div>'
  +'</div></div></div>';
}
function renderEpilogue(){
  var choices=(S.incentiveChoices&&S.incentiveChoices.length?S.incentiveChoices:sample(INCENTIVES,3).map(function(x){return x.id}));
  if(!S.incentiveChoices||!S.incentiveChoices.length){S.incentiveChoices=choices;save()}
  var btns=choices.map(function(id){
    var inc=INCENTIVES.find(function(x){return x.id===id});
    return '<button class="choice" data-act="incentive" data-id="'+id+'"><b>'+inc.name+'</b><span>'+inc.desc+'</span></button>';
  }).join("");
  return '<div class="screen bigres-screen"><div class="hero" style="flex:none;padding-bottom:6px">'
  +'<div class="kicker">NEXT GAME ／ 次のゲーム</div>'
  +'<div class="bigres-gap" role="img" aria-label="青いモニターの群れ。中央にケーブルでつながれた壊れた主人公、足元にスクラップの主人公の山"></div>'
  +'<div class="big-line">また闘いは終わらない。</div></div>'
  +'<div class="choices">'+btns+'</div>'
  +'<div class="bigres-merged"><p class="tagline">だが穴は閉じない。コアの青い炎は消えず、猿たちはまた「もっと」と呼ぶ。ビッグリソースの画面に、新しい指令が灯る。次のゲームがはじまる。次の降下の支給を選べ。</p>'
  +'<p class="meta-note">コア破砕 '+S.meta.clears+' 回 ／ 次の降下は、敵が硬く、欲望が最初から燻る。</p></div></div>';
}

function renderStage101(){
  /* 10.1コア戦は通常の戦闘画面（HP999・攻撃999の死にイベント）。
     ここは倒れた後の画面で、既存文言をセリフで出す（2026-12-18 熊谷指示） */
  var phase=S.stage101||0;
  var arena='<div class="battle-bg" style="background-image:url('+BOARD_ART.layer10+')"></div>'
  +'<div class="stage101-arena" role="img" aria-label="招かれた鱗の前で、EXE-404が青い目玉のハート型コアと向き合う">'
  +'<img class="stage101-hero" src="'+HERO_ART.normal+'" alt="" draggable="false">'
  +'<img class="stage101-core" src="'+CORE101_ART+'" alt="" draggable="false"></div>';
  if(phase===0){
    return '<div class="screen stage101-screen">'+arena
    +'<div class="kicker">STAGE 10.1 ／ コア</div>'
    +'<h2 class="stage101-name">コア</h2>'
    +'<div class="core-hp"><span>体力</span><b>999</b><div class="core-bar"><i style="width:100%"></i></div></div>'
    +'<p class="tagline">ボスが持っていたコアが、青い炎のまま残っている。<br>砕けば終わる。はずだった。</p>'
    +'<div class="choices"><button class="btn red" data-act="stage101-next">コアを砕く</button></div></div>';
  }
  return '<div class="screen stage101-screen struck">'+arena
  +'<div class="kicker">STAGE 10.1 ／ 一撃</div>'
  +'<h2 class="stage101-name">コア</h2>'
  +'<div class="core-hp"><span>体力</span><b>999</b><div class="core-bar"><i style="width:100%"></i></div></div>'
  +'<p class="tagline">一撃で、焼かれた。刀も、肉も、信号も届かない。<br>クリアと継承は確定している。だが、また闘いは終わらない。</p>'
  +'<p class="stage101-line">「また闘いは終わらない。」</p>'
  +'<div class="choices"><button class="btn" data-act="stage101-next">次のゲームへ</button></div></div>';
}
function overlayHTML(){
  if(overlay==="settings"){
    return '<div class="overlay"><div class="box"><h3>設定</h3>'
    +'<div class="menu">'
    +'<button class="btn ghost" data-act="mute">音 '+(muted?"OFF（タップでON）":"ON（タップでOFF）")+'</button>'
    +(S.run?'<button class="btn ghost" data-act="deck">デッキを見る（'+S.run.deck.length+'枚）</button>':"")
    +'<button class="btn ghost" data-act="howto">遊び方</button>'
    +'<button class="btn ghost" data-act="codex">札図鑑（全82種）</button>'
    +'<button class="btn" data-act="close-overlay">閉じる</button></div></div></div>';
  }
  if(overlay==="howto"){
    return '<div class="overlay"><div class="box"><h3>遊び方</h3>'
    +'<p style="line-height:2;font-size:13.5px">・行動3、手札5枚。札をタップで持ち上げ、別の札をタップすると選択が切り替わる。持ち上げた札をもう一度タップ／敵をタップ／上へドラッグして敵の上で離すと使用し、空白をタップすると選択解除。防御は次の自分のターンで消える。敵の攻撃は1体ずつ、爪痕とダメージ数字で見える。防御で弾けば「被害0」と出る。<br>'
    +'・機械の目的は、穴の底でボスが持つコアを砕くこと。悪魔「招かれた鱗」の核がそのコアで、猿は欲を焚き付ける呪いを武器にする民だ。スクリーンは猿が便利で自分たちで設置し、浅い層は上層が管理に使うため無傷、深いほど壊されて割れている。機械は猿側ローカルネットワークに侵入して闘う。機械の手は呪いに触れられないので、倒した猿の半分生きた死体をケーブルと赤い糸で吊り、その手で刀を握らせる（半死体操演）。<b>起動（緑・糸を張る）→照準（黄・死体の目に重ねる）→執行（赤・死体の手で斬る）</b>の順に札を通すと「手順完了」：追加ダメージ＋防御+3＋1枚引く。同じターンに2回完了すると連鎖（+6ダメージ・行動+1）。手順は画面上部の手順バー（現在段が光る）。札左下の丸印も同じ色で、起＝起動（緑）・照＝照準（黄）・執＝執行（赤）の一文字。欲望・悪魔化は主人公の頭上に出る。悪魔化すると大きな血の角と牙が生え、主人公の周りに赤いオーラが出る。傷を負うと手順が1段戻る。<br>'
    +'・敵の予告と戦闘状況バー（敵の攻撃−防御＝被害予測）を見て、守るか殴るか選べ。自分に減る分はHPバーの下の細いバー（青＝防御で止まる分、赤斜線＝減る分）に出る。敵に与えるダメージは、攻撃札の帯にアイコン＋数字で出る（敵の防御で減る前の値）。1行目が単/全と合計、2行目が上がっている由来、3行目が手順完了などの追加分。赤いアイコンは悪魔化と執行（執）だけで、それ以外は由来ごとに色が違う。アイコンの意味は下の凡例のとおり。命中したときは敵の上に赤い数字でも出る。主人公や敵をタップすると、状態（弱体・亀裂・毒・強化・荊・悪魔化）の説明が出る。単体札は「▼狙い」の敵だけに当たり、狙いが倒れたらカーソルは右の敵へ自動で移る（右にいなければ左端へ戻る。全体札は生きている敵全員）。敵の行動はすべて数値付きで予告され、「威圧」の次は重い攻撃が来る。盗まれたチップは、その敵を倒すと取り戻せる。「欲を焚き付ける呪い」は防御で止めれば欲望は上がらない。<br>'
    +'・初期デッキは10枚：攻撃・起動5枚、照準・防御4枚、執行1枚。<br>'
    +'・赤い「もっと」は行動+1・1枚引く。1ターン2回までで、代償はターンごとにリセットされる（1回目 欲望+5、2回目 欲望+9・HP-6）。欲望が20に達すると悪魔化：2〜4ターンの執行確変モード（攻撃+4、攻撃のたび手順完了効果が確定発動、手順は執行に固定）だが、ターン終了ごとに12ダメージ。悪魔化は戦闘が終われば解除され、残りターンの代償は払わない（欲望は10まで静まる）。得と代償は、主人公を触れている間の説明文に出る。欲望15ごとに呪いも混ざる。ターン終了で欲望-1、行動を残して終えるとさらに下がり、勝つと欲望-6。欲望10〜14で目が赤く光り小さな角が生え、15〜19で角が伸び牙をむき出しにし、20で大きな角と牙の悪魔化になる（主人公の周りに赤いオーラ）。アンコモンの「回線切断」（コスト4・防御8）は悪魔化をその場で解除し、欲望を0にできる。<br>'
    +'・記憶片チップは使い切り（防御6・次の攻撃+2・1枚引く、1ターン1個）。初期0個、ストック上限10個。ステージクリア後は50%でチップを拾えて+1個、補給（チップ+1・HP+8。チップ3枚でデッキ1枚削除でき、何枚削除するか選べる）・報酬スキップ・チップ付与の札でも増えるが上限を超えた分は増えない。<br>・<b>コンボ</b>：手順に沿った段で使うと強くなる札、欲望10以上や悪魔化中で強くなる札、呪いを焼くほど強い札、廃棄やチップ所持数で強くなる札がある。同じターンに手順を2回完了させると「連鎖」で完了効果+6・行動+1（1ターン1回）。「手順接続」は手順を飛び越えて進め、「防御手順」のチップ起動はチップ使用で手順を1段進める。手順完了時は防御+3と1枚ドローも付く。戦闘に勝つと自己修復（通常+4・強敵+7）。チップは50%で拾える。<br>'
    +'・マップは縦坑だ。上へ進むほど深くなり（第1層−120m〜第10層−1200m）、各層で3つの降下路（戦闘／強敵／祭壇／補給など、相手の群れもそれぞれ違う）から1つ選ぶ。休憩（祭壇・補給）は滅多に出ない。出ても、休んだ次の層は強敵だらけで、補給の後は3択とも強敵で固定だ（第9層で休むと、ボスが昂ぶる：'+bossRageText()+'）。第10層も3択（正面＝先手で'+bossFrontText()+'／回復＝HP'+Math.round(BOSS_HEAL_PCT*100)+'%回復だがボスが昂ぶる／補給＝チップ+2だがボスが防御'+BOSS_CHIP_ARMOR+'で開始）。<br>'
    +'・手札を捨てて引き直す札や、手札の札を廃棄してその戦闘中のデッキを薄くする札もある。呪いを焼くのも、立派な構築だ。回復は緑の光と音、廃棄・焼却は札が燃える演出と音、手札を捨てる札は捨札へ飛ぶ演出で分かる。<br>・勝つたび、全82種（報酬札79種＝コモン30・アンコモン33・レア16、ほかに呪い3種。「チップ複製」「手順接続」も含む）から3枚提示され、1枚選んでデッキを組む。コモンは安定、アンコモンは条件付きで強い、レアはデッキの軸になる。レアリティは札に書かず、枠と地の色で示す（コモン＝白、アンコモン＝青、レア＝金、呪い＝紫）。出現率は下の表のとおりで、プラス付きは1%。ボス報酬はレア3枚から1枚を次の個体へ継承できる。起動・照準・執行、防御、回復、廃棄、引き直し、欲望、呪い返しなど役割の違う札が混ざる。祭壇では削除・強化・回復。スキップも選択だ。<br>'
    +'</p>'+dmLegendHTML()+'<table class="rate-table"><tr><th>報酬</th><th>コモン</th><th>アンコモン</th><th>レア</th></tr>'
    +'<tr><td>通常戦</td><td>75%</td><td>20%</td><td>5%</td></tr>'
    +'<tr><td>強敵</td><td>75%</td><td>20%</td><td>5%</td></tr>'
    +'<tr><td>ボス</td><td>0%</td><td>0%</td><td>100%</td></tr></table>'
    +'<p style="line-height:2;font-size:13.5px">・毒はターン終了時に防御を無視してダメージを与え、1ずつ減る。荊は攻撃されるたび攻撃した敵を刺す。「能力」札はこの戦闘中ずっと効く代わりに焼却される。<br>'
    +'・全10層、敵は26種。敵は層が深くなるほど強くなる（HPは層ごとの基準値まで伸び、最深部の悪魔は130。攻撃は第3層から上がり、第10層で+6）。強敵はHP×'+ELITE_HP+'・攻撃+'+ELITE_ATK+'、勝てば最大HP+'+ELITE_MAXHP+'。配達員・農夫・漁師・教師・料理人・警備員・配信者・医者・銀行員・弁護士など、人間社会の役職を持つカラフルな猿たちが、層が深くなるほど群れ（2体・3体同時）で襲ってくる。表層の経済奴隷（名札の市場・債務の窓口）から、教室と厨房、祭祀と警備、相続の宴卓を経て深層の支配者へ。最後は第10層・招かれた鱗。ボスが持つコアを砕くことが目的で、その先にもstage10.1がある。<br>・死ねば個体はスクラップになり戻れない。糸が切れて借りた肉が落ち、個体は継承の間へ送還される。次の個体へ、支給（インセンティブ）を1つ継承する。<br>'
    +'・倒した敵の死体を借りると、その種の癖が次の戦闘から効く（速達・息止め・にんにく・投網・拍子の5種）。効いている癖は、戦闘画面の主人公名の下に緑の字で出る。<br>'
    +'・自動保存。やり直しはできない。初回クリアは、まず無理だと思え。</p>'
    +'<button class="btn" data-act="close-overlay" style="width:100%">閉じる</button></div></div>';
  }
  if(overlay==="codex"){
    var groups=["common","uncommon","rare","curse"].map(function(r){
      var list=Object.keys(CARDS).filter(function(id){return CARDS[id].rarity===r});
      var rows=list.map(function(id){
        var c=CARDS[id];
        return '<div class="codex-row"><div class="codex-art"><img src="'+cardArt(c.id)+'" alt="'+esc(c.name)+'のイラスト">'
          +stageBadge(c)+'</div>'
          +'<div><b>'+esc(c.name)+'</b> <small>コスト'+(c.cost>9?"×":c.cost)+"｜"+c.type+(c.stage>=0?"｜"+STAGE[c.stage]:"")+'</small>'
          +dmgBadgeHTML({id:id,up:false})+'<span>'+esc(c.desc)+'</span>'+cardLineHTML(c)+'</div></div>';
      }).join("");
      return '<div class="codex-h '+r+'">'+RARITY_LABEL[r]+"（"+list.length+'種）</div>'+rows;
    }).join("");
    return '<div class="overlay"><div class="box"><h3>札図鑑（全82種）</h3>'
    +'<table class="rate-table"><tr><th>報酬</th><th>コモン</th><th>アンコモン</th><th>レア</th></tr>'
    +'<tr><td>通常戦</td><td>75%</td><td>20%</td><td>5%</td></tr>'
    +'<tr><td>強敵</td><td>75%</td><td>20%</td><td>5%</td></tr>'
    +'<tr><td>ボス</td><td>0%</td><td>0%</td><td>100%</td></tr></table>'
    +'<p style="font-size:12px;font-weight:700;line-height:1.8">出現率は1枠あたり。プラス付きは1%。コモンは安定、アンコモンは条件付きで強い、レアはデッキの軸。</p>'
    +groups
    +'<button class="btn" data-act="close-overlay" style="width:100%;margin-top:14px">閉じる</button></div></div>';
  }
  if(overlay==="deck"&&S.run){
    var counts={};
    S.run.deck.forEach(function(d){var k=d.id+(d.up?"+":"");counts[k]=(counts[k]||0)+1});
    var rows=Object.keys(counts).sort().map(function(k){
      var up=k.endsWith("+"),id=up?k.slice(0,-1):k,c=CARDS[id];
      return '<div class="deck-row" style="border-left:8px solid '+rarityColor(c.rarity)+'"><span>'+esc(c.name)+(up?"＋":"")+' <small style="color:var(--dim)">'+c.type+(c.stage>=0?"・"+STAGE[c.stage]:"")+"｜"+esc(c.desc)+'</small>'+dmgBadgeHTML({id:id,up:up})+cardLineHTML(c)+'</span><span>×'+counts[k]+'</span></div>';
    }).join("");
    return '<div class="overlay"><div class="box"><h3>デッキ（'+S.run.deck.length+'枚）</h3>'+rows
    +'<button class="btn" data-act="close-overlay" style="width:100%;margin-top:14px">閉じる</button></div></div>';
  }
  if(overlay&&overlay.indexOf("pile-")===0&&S.battle){
    var kind=overlay.slice(5),b=S.battle;
    var conf={draw:["山札","山札（プール）の中身。引く順番は見えない。捨札は山札が尽きたら混ざって戻る。",b.drawPile],
      discard:["捨札（再利用）","山札が尽きたら混ざって山札に戻り、また引ける。",b.discard],
      exhaust:["廃棄札（この戦闘中使えない）","焼却・廃棄した札。この戦闘中は戻らない。次の戦闘ではデッキに戻る。",b.exhaustPile||[]]}[kind];
    var counts={};conf[2].forEach(function(d){var k=d.id+(d.up?"+":"");counts[k]=(counts[k]||0)+1});
    var rows=Object.keys(counts).sort(function(a,b2){
      var ca=CARDS[a.replace(/\+$/,"")],cb=CARDS[b2.replace(/\+$/,"")];
      return (ca.cost-cb.cost)||ca.name.localeCompare(cb.name,"ja");
    }).map(function(k){
      var up=k.endsWith("+"),id=up?k.slice(0,-1):k,c=CARDS[id];
      return '<div class="deck-row" style="border-left:8px solid '+rarityColor(c.rarity)+'"><span>'+esc(c.name)+(up?"＋":"")+' <small style="color:var(--dim)">コスト'+(c.cost>9?"×":c.cost)+"｜"+c.type+(c.stage>=0?"・"+STAGE[c.stage]:"")+"｜"+esc(c.desc)+'</small></span><span>×'+counts[k]+'</span></div>';
    }).join("")||'<p style="font-size:13px;line-height:1.8">'+(kind==="draw"?"山札は空。次に引くとき、捨札が混ざって山札に戻る。":"まだ無い。")+'</p>';
    return '<div class="overlay"><div class="box"><h3>'+conf[0]+"（"+conf[2].length+'枚）</h3>'
    +'<p style="font-size:12.5px;font-weight:700;line-height:1.8">'+conf[1]+'</p>'+rows
    +'<button class="btn" data-act="close-overlay" style="width:100%;margin-top:14px">閉じる</button></div></div>';
  }
  return"";
}
/* 選択中の札の効果が札の枠に収まらないとき、札を上へ伸ばして全文を読めるようにする（opus-fix 2026-12-17） */
function expandSelectedCard(){
  var body=document.querySelector(".hand-fan .card.selected .body");
  if(!body)return;
  var card=body.parentNode,extra=body.scrollHeight-body.clientHeight;
  if(extra>1){card.style.height=(card.offsetHeight+extra+4)+"px";card.classList.add("expanded")}
}
/* ============ 部分更新（view/polish-1 2026-12-17） ============
   戦闘中は #app の innerHTML を差し替えず、新しいHTMLと今のDOMを突き合わせて「変わったところだけ」直す。
   - 同じ要素はそのまま残す（主人公・敵・HPバー・手札のノードが保持され、画像の再読み込みやアニメの頭出しが起きない）。
   - data-key を持つ要素はキーで対応づける（手札＝札のuid、敵＝並び番号、一度きりの演出＝発生時刻）。
     キーが変われば新しい要素になるので、そのときだけアニメが最初から再生される。
   - 属性・文字が変わった所だけ書き換える。 */
function morphKey(n){return n.nodeType===1?n.getAttribute("data-key"):null}
function morphNode(a,b){
  if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
  var i,at,ba=b.attributes,aa=a.attributes;
  for(i=0;i<ba.length;i++){at=ba[i];if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value)}
  for(i=aa.length-1;i>=0;i--){at=aa[i];if(!b.hasAttribute(at.name))a.removeAttribute(at.name)}
  morphChildren(a,b);
}
function morphChildren(pa,pb){
  var olds=Array.prototype.slice.call(pa.childNodes),news=Array.prototype.slice.call(pb.childNodes);
  var keyed={},loose=[],li=0,i;
  for(i=0;i<olds.length;i++){var k=morphKey(olds[i]);if(k)keyed[k]=olds[i];else loose.push(olds[i])}
  for(i=0;i<news.length;i++){
    var nb=news[i],key=morphKey(nb),match=null;
    if(key){match=keyed[key]||null;if(match&&match.nodeName!==nb.nodeName)match=null;if(match)delete keyed[key]}
    else{
      /* キーなし：同じ種類の要素を前から順に使う（合わない古い要素は後で消える） */
      for(var j=li;j<loose.length;j++){if(loose[j]&&loose[j].nodeName===nb.nodeName&&loose[j].nodeType===nb.nodeType){match=loose[j];loose[j]=null;li=j+1;break}}
    }
    var node=match||nb;
    if(match)morphNode(match,nb);
    var ref=pa.childNodes[i]||null;
    if(ref!==node)pa.insertBefore(node,ref);
  }
  while(pa.childNodes.length>news.length)pa.removeChild(pa.lastChild);
}
/* 部分更新してよいか：同じ戦闘の中で、敵の数（召喚で増える）が変わらず、ドラッグ中でないとき。
   画面遷移・戦闘開始・勝利・死亡・召喚は従来どおり全体を作り直す。 */
var lastView={screen:null,battle:null,foeN:-1};
var renderStats={full:0,patch:0};
function canPatchBattle(app){
  return S.screen==="battle"&&lastView.screen==="battle"&&!!S.battle&&lastView.battle===S.battle
    &&lastView.foeN===S.battle.enemies.length&&!dragInfo
    &&typeof document.createElement==="function"&&!!app&&typeof app.querySelector==="function"&&!!app.firstChild;
}
/* CSS変数に入れる url() はCSSファイル基準で解かれるので、文書基準の絶対URLにする */
function absURL(p){try{return new URL(p,document.baseURI).href}catch(e){return p}}
function render(){
  document.documentElement.style.setProperty("--flame-o",flameOpacity());
  /* v6正本：画面ごとの背景（CSSが body[data-scr] と --scr-bg で使う）。タイトル・クリアは title-bg、死亡は青い炎の層、継承は祭壇、休憩は穴の市場 */
  var bgLayer=Math.max(1,Math.min(10,(S.run&&S.run.layer)||1));
  if(document.body&&document.body.setAttribute)document.body.setAttribute("data-scr",S.screen);
  document.documentElement.style.setProperty("--scr-bg","url("+absURL(S.screen==="death"?UI_ART.deathBlueFlame:((S.screen==="mother"||S.screen==="thin")?BOARD_ART.layer10:(S.screen==="altar"?BOARD_ART.layer567:(S.screen==="supply"?UI_ART.supplyPink:boardFor(bgLayer)))))+")");
  if(S.screen!=="battle"&&typeof FXQ!=="undefined")FXQ.flush();
  var html="";
  if(S.screen==="title")html=renderTitle();
  else if(S.screen==="mother")html=renderMother();
  else if(S.screen==="thin")html=renderThin();
  else if(S.screen==="map")html=renderMap();
  else if(S.screen==="battle")html=renderBattle();
  else if(S.screen==="reward")html=renderReward();
  else if(S.screen==="altar")html=renderAltar();
  else if(S.screen==="supply")html=renderSupply();
  else if(S.screen==="death")html=renderDeath();
  else if(S.screen==="stage101")html=renderStage101();
  else if(S.screen==="epilogue")html=renderEpilogue();
  else html=renderTitle();
  if(flashMsg)flashSeq++;
  var full=html+overlayHTML()+(flashMsg?'<div class="flash" data-key="fl'+flashSeq+'"><span>'+flashMsg+'</span></div>':"");
  var app=document.getElementById("app");
  var patch=canPatchBattle(app);
  if(patch){
    var tpl=document.createElement("template");
    tpl.innerHTML=full;
    morphChildren(app,tpl.content);
    renderStats.patch++;
  }else{
    app.innerHTML=full;
    renderStats.full++;
  }
  lastView={screen:S.screen,battle:S.battle||null,foeN:S.battle?S.battle.enemies.length:-1};
  expandSelectedCard();
  updateAmbient();
  if(typeof updateMusic==="function")updateMusic();
  flashMsg=null;
  heroHpFrom=null;
  foeHpFrom=null;
  var fills=document.querySelectorAll(".hp-fill[data-w]");
  if(fills.length)requestAnimationFrame(function(){requestAnimationFrame(function(){
    fills.forEach(function(f){f.style.width=f.getAttribute("data-w")+"%"});
  })});
  if(!patch)window.scrollTo(0,0);
}
var flashSeq=0;
/* ============ 触れている間だけ説明（主人公・敵）============
   敵: HOLD_MS 以上触れたら説明を出し、離しても狙い選択（click）は出さない。短いタップは従来どおり狙い選択。
   主人公: 触れた瞬間に出し、離すと消す。指が外へずれた／キャンセルでも消す。 */
var HOLD_MS=250,holdSuppress=false,holdSt=null,holdSupT=0;
function holdTarget(el){
  var f=el&&el.closest&&el.closest(".foe[data-idx],.hero-port");if(!f)return null;
  return f.classList.contains("hero-port")?"hero":parseInt(f.getAttribute("data-idx"),10);
}
function holdShow(who){
  if(!S.battle||S.screen!=="battle"||overlay)return;
  tipWho=who;tipBattle=S.battle;
  var html=tipPanelHTML(S.battle,S.run),st=document.querySelector(".battle-stage");
  if(!html||!st)return;
  var old=st.querySelector(".tip-panel");if(old)old.remove();
  st.insertAdjacentHTML("beforeend",html);
  if(holdSt)holdSt.shown=true;
}
function holdEnd(suppress){
  var shown=holdSt&&holdSt.shown;
  if(holdSt&&holdSt.timer)clearTimeout(holdSt.timer);
  holdSt=null;tipWho=null;
  var p=document.querySelectorAll(".tip-panel");for(var i=0;i<p.length;i++)p[i].remove();
  if(shown&&suppress){holdSuppress=true;clearTimeout(holdSupT);holdSupT=setTimeout(function(){holdSuppress=false},500)}
}
document.addEventListener("pointerdown",function(ev){
  if(ev.pointerType==="mouse"&&ev.button!==0)return;
  var who=holdTarget(ev.target);
  if(holdSt)holdEnd(true);
  if(who===null||!S.battle||S.screen!=="battle"||overlay||!document.querySelector(".battle-stage"))return;
  holdSt={who:who,id:ev.pointerId,shown:false,timer:0};
  if(who==="hero")holdShow(who);
  else holdSt.timer=setTimeout(function(){if(holdSt&&holdSt.who===who)holdShow(who)},HOLD_MS);
},true);
document.addEventListener("pointermove",function(ev){
  if(!holdSt||ev.pointerId!==holdSt.id)return;
  var now=holdTarget(document.elementFromPoint(ev.clientX,ev.clientY));
  if(now!==holdSt.who)holdEnd(true);
},true);
["pointerup","pointercancel"].forEach(function(t){document.addEventListener(t,function(ev){
  if(!holdSt||ev.pointerId!==holdSt.id)return;
  holdEnd(t==="pointerup");
},true)});
window.addEventListener("blur",function(){if(holdSt)holdEnd(true)});
document.addEventListener("contextmenu",function(ev){if(ev.target.closest&&ev.target.closest(".foe,.hero-port,.tip-panel"))ev.preventDefault()});
document.addEventListener("dragstart",function(ev){if(ev.target.closest&&ev.target.closest(".foe,.hero-port,.tip-panel"))ev.preventDefault()});
document.addEventListener("selectstart",function(ev){if(holdSt&&ev.target.closest)ev.preventDefault()});
/* ============ actions ============ */
document.addEventListener("click",function(ev){
  var el=ev.target.closest("[data-act]");
  if(!el)return;
  var act=el.getAttribute("data-act");
  /* 長く触れて説明を読んだ指を離したときの click は、狙い選択などを発火させない */
  if(holdSuppress&&(act==="target"||act==="hero-tip")){holdSuppress=false;return}
  /* a tap that just played a card must not fall through to whatever
     rendered under the finger (e.g. the reward card after a killing blow) */
  if(suppressClick){suppressClick=false;return}
  if(act==="hero-tip")return;
  if(enemyPhase&&(act==="play"||act==="target"||act==="motto"||act==="chip"||act==="endturn"||act==="hand-prev"||act==="hand-next"))return;
  audio();
  if(act==="mute"){muted=!muted;if(muted){updateAmbient();if(typeof stopMusic==="function")stopMusic()}else{SND.notify();if(typeof updateMusic==="function")updateMusic()}render();return}
  if(act==="settings"){overlay="settings";render();return}
  if(act==="howto"){overlay="howto";render();return}
  if(act==="codex"){overlay="codex";render();return}
  if(act==="op-pattern"){window.__opPattern=el.getAttribute("data-pattern")==="b"?"b":"a";render();return}
  if(act==="deck"){overlay="deck";render();return}
  if(act==="pile"){overlay="pile-"+el.getAttribute("data-kind");render();return}
  if(act==="close-overlay"){overlay=null;render();return}
  if(act==="continue"){continueRun();return}
  if(act==="newgame"){newGame();return}
  if(act==="revive"){reviveBody();return}
  if(act==="incentive"){SND.notify();chooseIncentive(el.getAttribute("data-id"));return}
  if(act==="thin-pick"){SND.tap();thinPickSelect(parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="thin-confirm"){SND.notify();thinConfirm();return}
  if(act==="thin-cancel"){SND.tap();thinCancel();return}
  if(act==="node"){var nk=el.getAttribute("data-kind");
    if(nk!=="altar"&&nk!=="supply")SND.footsteps(); /* 敵選択時だけ足音。祭壇・補給では鳴らさない */
    chooseNode(nk,parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="target"){
    var tIdx=parseInt(el.getAttribute("data-idx"),10);
    if(selectedIdx!==null&&S.battle.hand[selectedIdx]&&isPlayable(S.battle.hand[selectedIdx])){
      setTarget(tIdx);var pIdx=selectedIdx;selectedIdx=null;playCard(pIdx);return;
    }
    setTarget(tIdx,true);SND.tap();render();return}
  if(act==="play"){
    var cIdx=parseInt(el.getAttribute("data-idx"),10);
    if(selectedIdx!==cIdx){selectCard(cIdx);return}
    playCard(cIdx);return}
  if(act==="hand-prev"){moveSelection(-1);return}
  if(act==="hand-next"){moveSelection(1);return}
  if(act==="motto"){pressMotto();return}
  if(act==="chip"){useChip();return}
  if(act==="endturn"){endTurn();return}
  if(act==="reward"){takeReward(parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="skip"){skipReward();return}
  if(act==="stage101-next"){if((S.stage101||0)===0){S.stage101=1;if(typeof SND!=="undefined"&&SND.demonStart)SND.demonStart()}else{S.stage101=0;S.screen="epilogue"}save();render();return}
  if(act==="altar"){altarChoose(el.getAttribute("data-mode"));return}
  if(act==="altar-back"){altarBack();return}
  if(act==="altar-pick"){altarPick(parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="supply-count"){supplyChooseCount(parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="supply-pick"){supplyPick(parseInt(el.getAttribute("data-idx"),10));return}
  if(act==="supply-finish"){supplyFinish();return}
});
/* keyboard cursor: ←/→ move the hand selection, Esc deselects */
document.addEventListener("keydown",function(ev){
  if(!S.battle||S.screen!=="battle"||overlay||enemyPhase)return;
  if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){
    ev.preventDefault();audio();moveSelection(ev.key==="ArrowRight"?1:-1);
  }else if(ev.key==="Escape"&&selectedIdx!==null){
    selectedIdx=null;SND.tap();render();
  }
});

/* hand drag: drag up and release over an enemy to play (StS style) */
document.addEventListener("pointerdown",function(ev){
  if(ev.button!==undefined&&ev.button!==0)return;
  if(!S.battle||S.screen!=="battle"||overlay||enemyPhase)return;
  var fan=ev.target.closest?ev.target.closest(".hand-fan"):null;
  if(!fan){
    /* blank tap (stage / log / hand background) deselects; buttons and foes keep their own actions */
    if(selectedIdx!==null&&!(ev.target.closest&&ev.target.closest("[data-act]"))){
      selectedIdx=null;SND.tap();render();
    }
    return;
  }
  /* Hit-test by nearest card centre, not by which card is painted on top:
     tapping toward a neighbour switches to it even where the lifted
     selected card covers that neighbour. */
  var cards=Array.prototype.slice.call(fan.querySelectorAll(".card"));
  if(!cards.length)return;
  var fanRect=fan.getBoundingClientRect();
  if(ev.clientY<fanRect.top-30||ev.clientY>fanRect.bottom+10)return;
  var best=null,bestDist=1e9;
  cards.forEach(function(c){
    var r=c.getBoundingClientRect(),cx=r.left+r.width/2;
    var d=Math.abs(ev.clientX-cx);
    if(d<bestDist){bestDist=d;best=c}
  });
  if(!best||bestDist>86)return;
  var idx=parseInt(best.getAttribute("data-idx"),10);
  dragInfo={idx:idx,el:best,x0:ev.clientX,y0:ev.clientY,
    pointerId:ev.pointerId,dragging:false,w:best.offsetWidth,
    wasSelected:(selectedIdx===idx)};
  if(!dragInfo.wasSelected){
    /* instant visual switch on touch-down; full re-render (spread + preview) on release */
    selectedIdx=idx;
    cards.forEach(function(c){c.classList.toggle("selected",c===best)});
    fan.classList.add("has-selection");
    SND.tap();
  }
  try{best.setPointerCapture(ev.pointerId)}catch(e){}
  ev.preventDefault();
});
document.addEventListener("pointermove",function(ev){
  if(!dragInfo||ev.pointerId!==dragInfo.pointerId)return;
  var dx=ev.clientX-dragInfo.x0,dy=ev.clientY-dragInfo.y0;
  if(!dragInfo.dragging){
    if(Math.abs(dx)<18&&dy>-18)return;
    dragInfo.dragging=true;selectedIdx=dragInfo.idx;
    var el=dragInfo.el;
    el.classList.add("dragging","selected");
    el.style.width=dragInfo.w+"px";
    var hint=document.getElementById("hand-hint");
    if(hint)hint.textContent=isPlayable(S.battle.hand[dragInfo.idx])?"敵の上で離すと使用":"この札は使えない";
  }
  var card=dragInfo.el;
  card.style.position="fixed";card.style.left=ev.clientX+"px";card.style.top=ev.clientY+"px";
  card.style.bottom="auto";card.style.margin="0";
  card.style.transform="translate(-50%,-82%) rotate(0deg) scale(1.12)";
  document.querySelectorAll(".foe").forEach(function(f){
    var r=f.getBoundingClientRect();
    f.classList.toggle("drop-target",ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom);
  });
  ev.preventDefault();
},{passive:false});
function endDrag(ev,cancelled){
  if(!dragInfo||ev.pointerId!==dragInfo.pointerId)return;
  var info=dragInfo;dragInfo=null;
  suppressClick=true;
  setTimeout(function(){suppressClick=false},400);
  if(!info.dragging){
    if(cancelled||enemyPhase||!S.battle)return;
    audio();
    if(info.wasSelected){
      /* re-tap of the lifted card uses it; blank tap is the deselect */
      if(isPlayable(S.battle.hand[info.idx])){selectedIdx=null;playCard(info.idx)}
      else render();
    }else{
      selectCard(info.idx);
    }
    return;
  }
  var inst=S.battle&&S.battle.hand[info.idx];
  var foeIdx=-1;
  document.querySelectorAll(".foe").forEach(function(f){
    var r=f.getBoundingClientRect();
    if(ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom)
      foeIdx=parseInt(f.getAttribute("data-idx"),10);
  });
  if(!cancelled&&inst&&isPlayable(inst)){
    var fx=CARDS[inst.id].fx;
    var zone=document.querySelector(".hand-zone");
    var aboveHand=zone&&ev.clientY<zone.getBoundingClientRect().top-24;
    if(foeIdx>=0){setTarget(foeIdx);selectedIdx=null;playCard(info.idx);return}
    if(aboveHand&&!(fx.dmg&&!fx.all)){selectedIdx=null;playCard(info.idx);return}
  }
  selectedIdx=info.idx;render();
}
document.addEventListener("pointerup",function(ev){endDrag(ev,false)});
document.addEventListener("pointercancel",function(ev){endDrag(ev,true)});
/* ============ init ============ */
if(!load()||!S||typeof S!=="object")S=newState();
if(S.screen!=="title"&&!S.run)S.screen="title";
render();
