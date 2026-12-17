"use strict";
/* src/game/cards.js — 札82種の定義（78種＋バランス調整で新規4種）、報酬の出現率と抽選。（ゲーム担当） */
var STAGE=["起動","照準","執行"];
/* 札の絵は src/shared/assets.js の CARD_ART（札ID→画像）で引く。ここには持たない */
function C(id,name,read,cost,type,stage,rarity,desc,fx){return{id:id,name:name,read:read,cost:cost,type:type,stage:stage,rarity:rarity,desc:desc,fx:fx||{}}}
/* レア16枚＝4アーキタイプのエンジン札（各4枚）:
   A手順回転: tejyun/maegari/kyoyu/kakusei
   B欲望・悪魔化爆発: mottomotto/akuma/yokuboukikan/genkai
   Cチップ循環: fukusei/asshuku/fuyou/shufuku
   D呪い返し・執行: hensou/code404/saishu/shokei */
var CARDS={};
[
C("issei","一斉照会","いっせいしょうかい",1,"攻撃",0,"common","攻撃6（単体）。全端末が、同時に名を呼ぶ。",{dmg:6}),
C("heirei","並列執行","へいれつしっこう",1,"攻撃",2,"common","攻撃10。手順を通せば完了効果。",{dmg:10}),
C("kaisen","回線占有","かいせんせんきょ",1,"防御",1,"common","防御6。猿の祈りが、届かなくなる。",{block:6}),
C("zentan","手順接続","てじゅんせつぞく",1,"技能",0,"common","札を1枚引く。起動の段で使うと、さらに1枚引き、手順がさらに1段進む。全端末が、照準を飛び越えて同期する。",{draw:1,stageDraw:1,stageAdvance:1}),
C("kyousei","強制停止","きょうせいていし",1,"技能",1,"common","防御5。敵を弱体2ターン（攻撃-25%）。照準の段で使うと弱体+1ターン。",{block:5,weak:2,stageWeak:1}),
C("nafuda","名札焼却","なふだしょうきゃく",2,"攻撃",2,"uncommon","攻撃15+呪い1枚につき+4（最大+12）。捨札・手札の呪いを1枚焼く。",{dmg:15,burn:1,curseDmg:4}),
C("saidan","祭壇解体","さいだんかいたい",2,"攻撃",2,"uncommon","全体攻撃11。祭りは、部品に還る。",{dmg:11,all:1}),
C("kumotsu","供物奪取","くもつだっしゅ",1,"技能",-1,"uncommon","回復7。欲望-3。神への分を、横取りする。",{heal:7,desire:-3}),
C("motto","もっと","もっと",1,"技能",-1,"uncommon","行動+1、1枚引く。欲望+5。焼却。",{energy:1,draw:1,desire:5,exhaust:1}),
C("mottomotto","もっと、もっと","もっともっと",2,"技能",-1,"rare","行動+2、2枚引く。手札からランダムに1枚捨てる（捨てられない札を除く）。欲望+9。「もっと」のHP代償をチップで肩代わりできる（1戦1回）。焼却。",{energy:2,draw:2,desire:9,exhaust:1,mottoChip:1,randDiscard:1}),
C("hasaki","刃先強化","はさききょうか",0,"技能",0,"common","次の攻撃+5。欲望+1。味がする。血の味が。",{buff:5,desire:1}),
C("tejyun","手順省略","てじゅんしょうりゃく",1,"技能",-1,"rare","手順を1段進める。1枚引く。",{advance:1,draw:1}),
C("haisha","敗者名札","はいしゃなふだ",1,"呪い",-1,"curse","行動1。全体攻撃6。欲望+3、焼却。捨てられない。終了時4ダメージ。",{dmg:6,all:1,exhaust:1,desire:3,curse:"return",retain:1,endDmg:4}),
C("oya","親の顔","おやのかお",99,"呪い",-1,"curse","使えない。捨てられない。終了時、欲望+5。他の札で焼く・廃棄できる。",{curse:"desire",retain:1,endDesire:5}),
C("tabenokoshi","食べ残し","たべのこし",1,"呪い",-1,"curse","行動1。回復3。欲望+4、焼却。捨てられない。終了時3ダメージ＋欲望+2。",{heal:3,exhaust:1,desire:4,curse:"edible",retain:1,endDmg:3,endDesire:2}),
C("shojun","照準固定","しょうじゅんこてい",1,"技能",1,"common","敵に亀裂2ターン（受ける攻撃+50%）。照準の段で使うと亀裂+1ターン。",{vuln:2,stageVuln:1}),
C("reikyaku","冷却循環","れいきゃくじゅんかん",1,"防御",-1,"uncommon","防御10。欲望-2。",{block:10,desire:-2}),
C("ryosan","量産素体","りょうさんそたい",2,"防御",0,"uncommon","防御16。チップが0個ならチップ+1。替えは、いくらでもある。",{block:16,shardIfZero:1}),
C("tsuchi","通知連射","つうちれんしゃ",2,"攻撃",2,"uncommon","攻撃5を3回。既読は、つかない。",{dmg:5,hits:3}),
C("shinsou","深層照会","しんそうしょうかい",1,"攻撃",0,"common","攻撃6。1枚引く。",{dmg:6,draw:1}),
C("chinmoku","沈黙廊下","ちんもくろうか",1,"防御",1,"common","防御7。1枚引く。照準の段で使うと防御+4。",{block:7,draw:1,stageBlock:4}),
C("taisho","対称崩し","たいしょうくずし",1,"攻撃",-1,"uncommon","攻撃8。手順が照準の段なら+6。",{dmg:8,symBonus:6}),
C("aoi","青炎回路","せいえんかいろ",2,"攻撃",2,"uncommon","攻撃14。欲望+4。悪魔化中は+8。薄気味悪い色が、回路を走る。",{dmg:14,desire:4,demonDmg:8}),
C("taiko","太鼓返し","たいこがえし",1,"防御",-1,"common","防御6。敵全員を弱体1ターン。",{block:6,weakAll:1}),
C("mure","同期断ち","どうきたち",1,"攻撃",1,"common","全体攻撃6。照準の段で使うと敵全体を弱体1ターン。輪唱が、ずれる。",{dmg:6,all:1,stageWeakAll:1}),
C("kioku","記憶刃","きおくやいば",1,"攻撃",2,"uncommon","攻撃6+所持チップの数（最大+10）。使うか、持つか。",{dmg:6,shardDmg:1}),
C("saikido","再起動","さいきどう",0,"技能",0,"common","探索：次の段の札を山札から1枚引く（なければ1枚引く）。欲望+1。",{tutorStage:1,desire:1}),
C("yuyo","執行猶予","しっこうゆうよ",0,"防御",-1,"common","防御5。焼却。猶予は、猿の側にもない。",{block:5,exhaust:1}),
C("akuma","悪魔回線","あくまかいせん",2,"技能",-1,"rare","行動+1、2枚引く。欲望+7。悪魔化中なら持続+2ターン（上限6）。焼却。",{energy:1,draw:2,desire:7,exhaust:1,demonExtend:2}),
C("tanaoroshi","回路棚卸し","かいろたなおろし",1,"技能",1,"common","手札をすべて捨て、捨てた枚数+1枚引く。呪いを捨てるたび欲望-2。",{discardHandDraw:1}),
C("fuyou","不要回路焼却","ふようかいろしょうきゃく",1,"技能",2,"rare","手札の札1枚を廃棄（呪い優先）し、2枚引く。呪いを廃棄したらさらに1枚引く。",{exhaustHand:1,draw:2,curseExhaustDraw:1}),
C("saishu","最終照会","さいしゅうしょうかい",3,"攻撃",2,"rare","攻撃20+欲望の数（最大+16）。執行の段で使うと防御8。名を呼ぶのは、これで最後。",{dmg:20,desireScale:1,desireCap:16,stageBlock:8}),
C("pulse","再同期","さいどうき",1,"攻撃",0,"common","攻撃4。防御4。起動の段で使うと次の攻撃+3。全端末、同じ鼓動。",{dmg:4,block:4,stageBuff:3}),
C("fan","冷却全開","れいきゃくぜんかい",0,"防御",0,"common","防御3。欲望-1。熱が、逃げていく。",{block:3,desire:-1}),
C("asshuku","札圧縮","ふだあっしゅく",0,"技能",0,"rare","手札の札1枚を廃棄（呪い優先）。行動+1。廃棄でチップ+1（1ターン1回）。呪いなら行動さらに+1。焼却。",{exhaustHand:1,energy:1,curseExhaustEnergy:1,exhaustShard:1,exhaust:1}),
C("fukusei","チップ複製","ちっぷふくせい",2,"技能",0,"rare","記憶片チップ+2（上限10）。使ったあと所持4個以上なら1枚引く。欲望+2。焼却。",{shard:2,desire:2,exhaust:1,shardDrawAt:4}),
C("genkai","限界駆動","げんかいくどう",0,"技能",0,"rare","次の攻撃+10。HP-4。焼却。素体が、悲鳴を上げる。",{buff:10,selfDmg:4,exhaust:1}),
C("lens","レンズ研磨","れんずけんま",1,"技能",1,"common","敵に亀裂1ターン。1枚引く。弱点が、光る。",{vuln:1,draw:1}),
C("kyoyu","弱点共有","じゃくてんきょうゆう",1,"技能",1,"rare","敵全員に亀裂1ターンと弱体1ターン。情報は、群れより速い。",{vulnAll:1,weakAll:1}),
C("protocol","防御手順","ぼうぎょてじゅん",1,"防御",1,"uncommon","防御8。次の攻撃+3。この戦闘中、チップを使うと手順が1段進む。",{block:8,buff:3,chipAdvance:1}),
C("kuyo","名札供養","なふだくよう",1,"技能",1,"uncommon","手札・捨札の呪いを1枚焼く。焼けたら欲望-3。防御8。1枚引く。",{burn:1,block:8,draw:1,burnDesire:-3}),
C("irekae","回路入替","かいろいれかえ",0,"技能",1,"uncommon","手札をすべて捨て、捨てた枚数だけ引く。欲望+2。",{discardHandDraw:1,discardDrawSame:1,desire:2}),
C("chinatsu","群れ鎮圧","むれちんあつ",2,"攻撃",1,"uncommon","全体攻撃7。敵全員を弱体1ターン。輪唱が、止まる。",{dmg:7,all:1,weakAll:1}),
C("code404","執行404","しっこうよんまるよん",2,"攻撃",2,"rare","攻撃18。悪魔化中は+10、さらに全体に6。焼却。該当者は、存在しない。",{dmg:18,exhaust:1,demonDmg:10,demonAll:6}),
C("rendan","断罪連打","だんざいれんだ",1,"攻撃",2,"uncommon","攻撃4を3回。弱体か亀裂の敵には各+2。判決は、連打で下す。",{dmg:4,hits:3,dmgStatus:2}),
C("kubi","首級棚卸し","しゅきゅうたなおろし",2,"攻撃",2,"uncommon","攻撃10+この戦闘で廃棄・焼却した枚数×3（最大+18）。",{dmg:10,exhaustDmg:3,exhaustCap:18}),
C("hensou","呪い返送","のろいへんそう",2,"攻撃",2,"rare","攻撃10+呪い1枚につき+5（最大+15）。手札・捨札の呪いをすべて焼き、1枚につき欲望-2。",{dmg:10,burnAll:1,curseDmg:5,burnDesire:-2}),
C("hoshii","強欲打撃","ごうよくだけき",1,"攻撃",2,"common","攻撃9。欲望10以上なら+6。欲望+6。足りない。まだ、足りない。",{dmg:9,desire:6,desireDmg:6}),
C("kanzume","恥肉缶詰","はじにくかんづめ",1,"技能",-1,"uncommon","回復10。欲望+3。保存食は、甘い。",{heal:10,desire:3}),
C("shufuku","自己修復","じこしゅうふく",2,"技能",-1,"rare","回復14。防御6。チップ+1（上限10）。焼却。部品は、まだ足りる。",{heal:14,block:6,exhaust:1,shard:1}),
C("kankin","欲望換金","よくぼうかんきん",1,"防御",-1,"uncommon","欲望の数だけ防御（最大14）。欲望-5。利息で、守る。",{blockDesire:1,desire:-5}),
C("maegari","手順前借り","てじゅんまえがり",0,"技能",-1,"rare","手順を1段進める。欲望+4。焼却。借りは、返す。",{advance:1,desire:4,exhaust:1}),
C("junkai","巡回照会","じゅんかいしょうかい",1,"攻撃",0,"common","攻撃8。起動の段で使うと+4。決まった時刻に、決まった名を呼ぶ。",{dmg:8,stageDmg:4}),
C("shadan","遮断壁","しゃだんへき",1,"防御",1,"common","防御8。照準の段で使うと防御+5。祈りも、爪も、ここで止まる。",{block:8,stageBlock:5}),
C("kyouseishadan","回線切断","かいせんせつだん",4,"技能",-1,"uncommon","悪魔化を解除し、欲望を0にする。防御8。回線を、力ずくで引き抜く。",{demonReset:1,block:8}),
C("chisana","供物摂取","くもつせっしゅ",0,"技能",-1,"common","回復4。欲望+2。焼却。一口だけ、失敬する。",{heal:4,desire:2,exhaust:1}),
C("sousha","掃射","そうしゃ",1,"攻撃",2,"common","全体攻撃4。欲望-1。狙わない。薙ぐ。",{dmg:4,all:1,desire:-1}),
C("oukyu","応急パッチ","おうきゅうぱっち",1,"技能",-1,"common","回復5。防御4。貼って、進む。",{heal:5,block:4}),
C("kagami","荊鏡","いばらかがみ",1,"防御",-1,"common","防御5。荊+2（攻撃されるたび、攻撃した敵に2ダメージ）。",{block:5,thorns:2}),
C("dokuso","毒素注入","どくそちゅうにゅう",1,"技能",1,"common","敵に毒5（ターン終了時、防御を無視して毒の数だけダメージ、亀裂の敵には+2、毒-1）。",{poison:5}),
C("rensa","連鎖照準","れんさしょうじゅん",1,"攻撃",1,"common","攻撃5。敵に亀裂1ターン。次が、痛い。",{dmg:5,vuln:1}),
C("seidenki","静電放電","せいでんほうでん",0,"攻撃",0,"common","攻撃4。起動の段で使うと+3。欲望+1。パチッと、鳴る。",{dmg:4,desire:1,stageDmg:3}),
C("chikuden","蓄電","ちくでん",1,"技能",-1,"common","防御4。次のターン、行動+1。焼却。溜めて、放つ。",{block:4,energyNext:1,exhaust:1}),
C("shutsuryoku","出力増幅","しゅつりょくぞうふく",1,"能力",-1,"uncommon","この戦闘中、攻撃+2。焼却。素体の出力を、底上げする。",{str:2,exhaust:1}),
C("ibara","荊装甲","いばらそうこう",2,"能力",-1,"uncommon","防御12。荊+4。焼却。触れる者は、傷つく。",{block:12,thorns:4,exhaust:1}),
C("moudoku","毒霧散布","どくむさんぷ",2,"技能",1,"uncommon","敵全員に毒4と弱体1ターン。祈りの声が、掠れる。",{poisonAll:4,weakAll:1}),
C("omosa","手札重量","てふだじゅうりょう",1,"攻撃",2,"uncommon","攻撃4+残りの手札1枚につき+2（最大+12）。抱えた分だけ、重い。",{dmg:4,dmgHand:2}),
C("yokubouyaiba","欲望刃","よくぼうやいば",1,"攻撃",2,"uncommon","攻撃5+欲望の半分（端数切り捨て、最大+10）。欲望10以上ならさらに+4。欲望+2。",{dmg:5,dmgDesire:1,desire:2,desireDmg:4}),
C("houi","包囲網","ほういもう",1,"防御",1,"uncommon","防御4+敵1体につき+4。囲まれるほど、固くなる。",{block:4,blockPerFoe:4}),
C("tsugi","次手予約","つぎてよやく",1,"技能",0,"uncommon","防御5。次のターン、2枚多く引く。先読みは、量産機の得意技。",{block:5,drawNext:2}),
C("kajuuden","過充電","かじゅうでん",1,"技能",-1,"uncommon","行動+2。HP-6。欲望+3。焼却。回路が、焼ける匂い。",{energy:2,selfDmg:6,desire:3,exhaust:1}),
C("chidaishou","血液交換","けつえきこうかん",1,"技能",-1,"uncommon","3枚引く。HP-5。焼却。血で、情報を買う。",{draw:3,selfDmg:5,exhaust:1}),
C("jakusha","弱者狩り","じゃくしゃがり",1,"攻撃",2,"uncommon","攻撃7。弱体か亀裂の敵には+7。弱った個体から、処理する。",{dmg:7,dmgStatus:7}),
C("yokonagashi","祈り横流し","いのりよこながし",2,"技能",-1,"uncommon","回復12。欲望-4。焼却。神への祈りを、自分の回路へ。",{heal:12,desire:-4,exhaust:1}),
C("hansha","反射障壁","はんしゃしょうへき",2,"防御",1,"uncommon","防御12。荊+3。壁は、牙を持つ。",{block:12,thorns:3}),
C("kakusei","全端末覚醒","ぜんたんまつかくせい",2,"能力",0,"rare","この戦闘中、攻撃+3。荊+2。手順完了のたび防御+4・欲望+2。焼却。",{str:3,thorns:2,exhaust:1,procPower:1}),
C("shokei","処刑宣告","しょけいせんこく",2,"攻撃",2,"rare","攻撃16。敵のHPが最大の4割以下なら攻撃が2倍。判決は、覆らない。",{dmg:16,dmgExecute:1,executePct:0.4}),
C("yokuboukikan","欲望機関","よくぼうきかん",3,"能力",-1,"rare","毎ターン開始時、行動+1。欲望+3。焼却。機関は、止まらない。",{energyPerTurn:1,desirePerTurn:3,exhaust:1}),
C("kurodoku","黒毒照準","こくどくしょうじゅん",1,"攻撃",1,"common","攻撃4。敵に毒4。照準の段で使うと毒+2。黒い点が、弱点になる。",{dmg:4,poison:4,stagePoison:2}),
C("fushoku","腐食拡散","ふしょくかくさん",1,"技能",1,"uncommon","狙った敵の毒の半分（端数切り捨て）を敵全体に付与する。1枚引く。欲望+1。",{poisonSpread:1,draw:1,desire:1}),
C("gyakutoge","逆棘手順","ぎゃくとげてじゅん",1,"防御",0,"common","防御6。荊+1。起動の段で使うと手順がさらに1段進む。",{block:6,thorns:1,stageAdvance:1}),
C("chipkaishu","チップ回収","ちっぷかいしゅう",1,"技能",0,"uncommon","防御5。チップ+1（上限10）。このターンにチップを使っていたなら1枚引く。",{block:5,shard:1,chipUsedDraw:1})
].forEach(function(c){CARDS[c.id]=c});
/* カードセリフ82種（全体調整2026-12-17）。報酬・図鑑・詳細のみ表示、手札は効果のみ */
var CARD_LINES={
"chipkaishu": [
"チップを回収せよ",
"使った分も、拾い直せ"
],
"gyakutoge": [
"棘は、逆向きだ",
"守りながら、進め"
],
"fushoku": [
"毒を、広げろ",
"腐食は、伝染する"
],
"kurodoku": [
"黒い点が弱点になる",
"照準は、そこだ"
],
"yokuboukikan": [
"機関は、止まらない",
"欲望が、燃料だ"
],
"shokei": [
"判決は、覆らない",
"残り四割で、倍になる"
],
"kakusei": [
"全端末、覚醒",
"手順のたび、強くなる"
],
"hansha": [
"壁は、牙を持つ",
"返り血は、そちらへ"
],
"yokonagashi": [
"祈りを横流しする",
"神ではなく、回路へ"
],
"jakusha": [
"弱った個体から処理する",
"手順は、冷たい"
],
"chidaishou": [
"血で、情報を買う",
"三枚分、払った"
],
"kajuuden": [
"回路が焼ける匂い",
"力は、先に借りる"
],
"tsugi": [
"先読みは得意技だ",
"次は、二枚多く来る"
],
"houi": [
"囲まれるほど固くなる",
"網の中で、守れ"
],
"yokubouyaiba": [
"欲望が刃になる",
"半分でも、十分痛い"
],
"omosa": [
"抱えた分だけ、重い",
"重さで、斬れ"
],
"moudoku": [
"祈りの声が掠れる",
"霧は、全員に届く"
],
"ibara": [
"触れる者は傷つく",
"装甲は、牙を持つ"
],
"shutsuryoku": [
"出力を底上げする",
"素体よ、唸れ"
],
"chikuden": [
"溜めて、放つ",
"次の一手は、重い"
],
"seidenki": [
"パチッと、鳴る",
"小さい火花で、十分だ"
],
"rensa": [
"次が、痛い",
"亀裂は、連鎖する"
],
"dokuso": [
"毒は、静かに回る",
"防御の内側で、効く"
],
"kagami": [
"触れる者は傷つく",
"鏡は、牙を持つ"
],
"oukyu": [
"貼って、進む",
"修理は、後でいい"
],
"sousha": [
"狙わない",
"薙ぐ、それだけだ"
],
"chisana": [
"一口だけ、失敬する",
"欲は、少しだけ増える"
],
"kyouseishadan": [
"回線を引き抜け",
"悪魔は、もう黙る"
],
"shadan": [
"祈りも爪も止まる",
"壁は、ここまでだ"
],
"junkai": [
"決まった時刻だ",
"決まった名を、呼ぶ"
],
"maegari": [
"借りは、返す",
"未来から、先に進め"
],
"kankin": [
"利息で、守る",
"欲望は、通貨になる"
],
"shufuku": [
"部品は、まだ足りる",
"直して、進め"
],
"kanzume": [
"保存食は、甘い",
"欲望も、少し増える"
],
"hoshii": [
"足りない",
"まだ、足りない"
],
"hensou": [
"呪いは、返す",
"差出人へ、燃やして"
],
"kubi": [
"首を数えろ",
"廃棄の分だけ、重い"
],
"rendan": [
"判決は連打で下す",
"一回では、足りない"
],
"code404": [
"該当者は、存在しない",
"だから、404が来る"
],
"chinatsu": [
"輪唱が、止まる",
"群れは、静かになった"
],
"irekae": [
"手札ごと、入れ替えろ",
"欲望は、少し増える"
],
"kuyo": [
"供養は、焼くことだ",
"煙の向こうで、守れ"
],
"protocol": [
"守りにも手順がある",
"チップで、次へ進め"
],
"kyoyu": [
"情報は群れより速い",
"全員で、割れ"
],
"lens": [
"弱点が、光る",
"見えたら、もう遅い"
],
"genkai": [
"素体が悲鳴を上げる",
"限界の先へ、行け"
],
"fukusei": [
"記憶を増やせ",
"失くす前に、複製だ"
],
"asshuku": [
"圧縮しろ",
"呪いほど、力になる"
],
"fan": [
"熱が、逃げていく",
"頭は、冷えたか"
],
"pulse": [
"全端末、同じ鼓動",
"ずれは、許さない"
],
"saishu": [
"名を呼ぶのは最後だ",
"返事は、要らない"
],
"fuyou": [
"不要な回路だ",
"焼けば、道が開く"
],
"tanaoroshi": [
"全部、捨てろ",
"呪いほど、よく燃える"
],
"akuma": [
"回線を開け",
"悪魔が、応答する"
],
"yuyo": [
"猶予はない",
"猿の側にも、ない"
],
"saikido": [
"もう一度、起動",
"次の段を、探せ"
],
"kioku": [
"使うか、持つか",
"記憶は、刃になる"
],
"mure": [
"輪唱が、ずれる",
"群れは、ただの猿だ"
],
"taiko": [
"太鼓を返せ",
"輪唱は、もう止める"
],
"aoi": [
"青い炎が走る",
"回路が、笑っている"
],
"taisho": [
"鏡の猿よ",
"対称は、ここで崩れる"
],
"chinmoku": [
"静かだ",
"祈りの声も、届かない"
],
"shinsou": [
"深いほど、よく見える",
"名を、もう一つ呼べ"
],
"tsuchi": [
"既読は、つかない",
"返信は、斬撃だ"
],
"ryosan": [
"替えはある",
"いくらでも、ある"
],
"reikyaku": [
"熱を逃がせ",
"欲望も、一緒に冷やせ"
],
"shojun": [
"亀裂を見た",
"次は、そこを割る"
],
"tabenokoshi": [
"残すな",
"残せば、欲が増える"
],
"oya": [
"見覚えがある",
"だから、捨てられない"
],
"haisha": [
"敗者の名だ",
"捨てることも、できない"
],
"tejyun": [
"一段、飛ばす",
"急げ、信号が切れる"
],
"hasaki": [
"味がする",
"血の味が、する"
],
"mottomotto": [
"もっと、もっと",
"代償は、手札で払え"
],
"motto": [
"もっと",
"まだ、足りない"
],
"kumotsu": [
"神の分だ？",
"今は、こちらの分だ"
],
"saidan": [
"祭りは終わりだ",
"部品に、還れ"
],
"nafuda": [
"名札を焼け",
"敗者は、灰で十分だ"
],
"kyousei": [
"動くな",
"命令は、それだけだ"
],
"zentan": [
"照準を飛ばす",
"同期は、もう済んだ"
],
"kaisen": [
"祈りは届かない",
"回線は、こちらが使う"
],
"heirei": [
"手順は通った",
"あとは、落とすだけ"
],
"issei": [
"全端末、名を呼べ",
"返事は、刀で聞く"
]
};
Object.keys(CARD_LINES).forEach(function(id){if(CARDS[id])CARDS[id].line=CARD_LINES[id]});
var POOL=Object.keys(CARDS).filter(function(id){return CARDS[id].rarity!=="curse"});
var RARITY_LABEL={common:"コモン",uncommon:"アンコモン",rare:"レア",curse:"呪い"};
/* 出現率（1枠あたり）。レアが出ない枠ごとにレア率+2%（最大+12%）の補正が乗り、レアが出ると補正は0に戻る */
var REWARD_RATES={
  normal:{common:55,uncommon:37,rare:8},
  elite:{common:45,uncommon:35,rare:20},
  boss:{common:0,uncommon:0,rare:100}
};
function poolByRarity(r){return POOL.filter(function(id){return CARDS[id].rarity===r})}
var CURSES=["haisha","oya","tabenokoshi"];
function rollRarity(kind){
  var rates=REWARD_RATES[kind]||REWARD_RATES.normal;
  var offset=(kind==="boss")?0:Math.min(12,(S.run&&S.run.rareOffset)||0);
  var rareP=Math.min(100,rates.rare+offset);
  var uncommonP=rates.uncommon;
  var roll=Math.random()*100;
  if(roll<rareP)return"rare";
  if(roll<rareP+uncommonP)return"uncommon";
  return"common";
}
function makeReward(kind){
  if(kind===true)kind="elite";else if(kind===false||!kind)kind="normal";
  var out=[];
  for(var slot=0;slot<3;slot++){
    var rarity=rollRarity(kind);
    if(kind!=="boss"&&S.run){
      if(rarity==="rare")S.run.rareOffset=0;
      else S.run.rareOffset=Math.min(12,((S.run.rareOffset)||0)+2);
    }
    var candidates=poolByRarity(rarity).filter(function(id){
      return !out.some(function(o){return o.id===id})});
    if(!candidates.length)candidates=POOL.filter(function(id){
      return !out.some(function(o){return o.id===id})});
    var id=pick(candidates);
    var upP=rarity==="rare"?0.5:(rarity==="uncommon"?0.45:0.35);
    out.push({id:id,up:Math.random()<upP});
  }
  return out;
}
