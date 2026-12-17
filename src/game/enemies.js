"use strict";
/* src/game/enemies.js — 敵26種の定義、層ごとの強さ、遭遇の組み方、借りた肉の癖。（ゲーム担当） */
var NO_CORPSE={goucho:1,influencer:1,queen:1,core:1,scales:1};
/* 借りた死体の癖：最後に借りた肉の種で、次の戦闘から小さな効果が付く（まず5種、opus-fix 2026-12-17）。
   伍長たち(goucho)は子どもの役職で白布＝借用しないため対象外。 */
var CORPSE_FX={
  delivery:{nm:"速達",short:"1ターン目 1枚多く引く",desc:"配達員の手は早い。1ターン目に1枚多く引く。"},
  jill:{nm:"息止め",short:"開始時 防御+5",desc:"潜水男の肺。戦闘開始時に防御+5。"},
  farmer:{nm:"にんにく",short:"開始時 敵全員に毒2",desc:"土と、にんにくの匂い。戦闘開始時、敵全員に毒2。"},
  fisher:{nm:"投網",short:"開始時 先頭の敵を弱体1",desc:"網を打つ癖。戦闘開始時、先頭の敵を弱体1ターン。"},
  guitar:{nm:"拍子",short:"手順完了+3",desc:"指がまだ拍子を刻む。手順完了のダメージ+3。"}
};
function corpseFx(){var c=S.run&&S.run.corpse;return c&&c.id&&CORPSE_FX[c.id]?CORPSE_FX[c.id]:null}
function corpseProcBonus(){var f=corpseFx();return f&&S.run.corpse.id==="guitar"?3:0} /* 子どもの役職と悪魔は操演素材にしない（白布） */
/* 敵の絵は src/shared/assets.js の ENEMY_ART（敵ID→画像）で引く。ここには持たない */
var ENEMIES=[
{id:"goucho",tier:1,name:"伍長たち",species:"ゲラダヒヒ",role:"少年兵・経済奴隷",ai:"基本兵（攻撃・構え・強化）",line:"名前で呼ばれた。ぼくは隊の一員なんだ。",lines:{"appear":["名前で呼ばれた。ぼくは隊の一員なんだ。","真夜中の点呼で、影が一つ多かったんだ。"],"attack":["影踏みの掟だよ。踏んだら、帰れないんだ。","黒い立方体が言った。進め、って。"],"hurt":["いたい。名前を、返してよ。","白い布の約束、まだ守ってるのに。"],"death":["隊長、ぼくの影だけ、先に行くね。","13番目の月、見えた気がした。"]},hp:34,pattern:[{t:"atk",v:7},{t:"blockbuff",v:6,buff:1},{t:"atk",v:10}]},
{id:"delivery",tier:1,name:"赤鼻配達員ドロ",species:"マンドリル",role:"配達員",ai:"多段攻撃（荊・弱体が有効）",line:"星が一つ減った。おれの顔の青が薄くなった。",lines:{"appear":["星が一つ減った。おれの顔の青が薄くなった。","月の裏の郵便局から、手紙が届いてる。"],"attack":["配達だ。開けてはいけない覆い、中身はおまえ宛てだ。","消えた3分間を、荷物にして届けてやる。"],"hurt":["荷物が、影より重い。","宛名が、おれの名前になってる。"],"death":["配達完了。帰れない駅で、待ってる。","影の名簿に、おれの名前を書いてくれ。"]},hp:36,pattern:[{t:"atk",v:3,hits:2},{t:"buff",v:1},{t:"atk",v:4,hits:2}]},
{id:"jill",tier:2,name:"息止めジル",species:"ワオキツネザル",role:"潜水男・荷運び",ai:"威圧→大攻撃（予告で守る）",line:"深いところには全部ある。ぼくは浮かび方を忘れただけだ。",lines:{"appear":["深いところには全部ある。ぼくは浮かび方を忘れただけだ。","地下7階の水は、音がしないんだ。"],"attack":["黒い雨を、肺いっぱいに吸ってやる。","影だけが先に泳ぐ。ついて来れるか。"],"hurt":["息が、名前と一緒に漏れる。","鏡の向こうの会議で、ぼくは欠席だった。"],"death":["浮かぶ。やっと、浮かぶ。","13番目の月の下で、待ってる。"]},hp:44,pattern:[{t:"block",v:6,menace:1},{t:"atk",v:17},{t:"atk",v:10}]},
{id:"farmer",tier:2,name:"にんにく農夫ゲン",species:"ニホンザル",role:"農夫",ai:"召喚特化（全体・毒が有効）",line:"この土は母の母が耕した。わしで終わる。",lines:{"appear":["この土は母の母が耕した。わしで終わる。","逆さまの虹が出た年は、にんにくが泣く。"],"attack":["影を売るなと、婆さんが言っとった。","数え直すと増える畝に、足を取られるなよ。"],"hurt":["土が、名前を覚えとる。","黒い立方体は、畑の真ん中に埋まっとる。"],"death":["わしの影は、畑に置いていく。","来年のにんにくは、誰が掘る。"]},hp:46,pattern:[{t:"summon",name:"かかし猿",hp:12,atk:5},{t:"atk",v:9},{t:"block",v:8}]},
{id:"guitar",tier:3,name:"金たてがみのギター弾き",species:"ゴールデンライオンタマリン",role:"祭りの楽士",ai:"呪い・手順妨害（呪い対策）",line:"あたしの声は誰にも買えない。だから誰も払わない。",lines:{"appear":["あたしの声は誰にも買えない。だから誰も払わない。","音のない鐘が鳴ったら、あたしの出番さ。"],"attack":["名前を呼ぶ放送に、合わせて歌ってやる。","影の名簿の歌、聞いたら帰れないよ。"],"hurt":["弦が切れた。消えた3分間みたいに。","客席に、誰もいないはずなのに。"],"death":["最後の放送は、あたしの歌で閉じて。","13番目の月まで、声が届いたかい。"]},hp:50,pattern:[{t:"curse"},{t:"atk",v:10},{t:"procback"},{t:"atk",v:14}]},
{id:"fisher",tier:3,name:"網打ち漁師カニ爺",species:"カニクイザル",role:"漁師",ai:"防御・網妨害（毒・亀裂が有効）",line:"網の重さで今日の価値が決まる。今日のおれは軽い。",lines:{"appear":["網の重さで今日の価値が決まる。今日のおれは軽い。","地の底の天気予報は、いつも黒い雨だ。"],"attack":["影だけが先に歩く魚を、網にかけてやる。","見えない線路の上を、船が通るんだ。"],"hurt":["網が、名前まで掬っちまった。","星が一つ減るたび、潮が引く。"],"death":["おれの影は、海に返してくれ。","帰れない駅の港で、待っとる。"]},hp:52,pattern:[{t:"block",v:12},{t:"net"},{t:"atk",v:6,hits:2},{t:"atk",v:11}]},
{id:"influencer",tier:3,name:"配信者マーモ",species:"ピグミーマーモセット",role:"インフルエンサー",ai:"欲を焚き付ける呪い・全体強化（先に処理）",line:"見て見て！いまのわたし、いちばんかわいかった？",lines:{"appear":["見て見て！いまのわたし、いちばんかわいかった？","赤い部屋から生配信中！入ったら出られないよ？"],"attack":["影の名簿に、みんなの名前書いちゃう！","消えた3分間、切り抜きで拡散しちゃう！"],"hurt":["コメント欄が、名前を呼んでる。","鏡の向こうのわたしが、笑ってる。"],"death":["最後の放送、見てくれてありがとう。","13番目の月、映ってた？"]},hp:42,small:true,pattern:[{t:"desireatk",v:4,desire:3},{t:"buffall",v:1},{t:"atk",v:6,hits:2}]},
{id:"sensei",tier:4,name:"鼻高先生",species:"テングザル",role:"政治家",ai:"全体強化・威圧→大攻撃",line:"わたしの鼻を見なさい。これが民意の大きさだ。",lines:{"appear":["わたしの鼻を見なさい。これが民意の大きさだ。","影の議会は、わたしの鼻の先で開かれる。"],"attack":["見張り塔の目は、わたしが貸している。","名前を貸すな、と言ったのはわたしだ。"],"hurt":["民意が、影より軽いとは。","黒い立方体に、演説を聞かせたい。"],"death":["最後の放送で、わたしの名前を呼んでくれ。","13番目の月は、わたしの選挙区だ。"]},hp:62,pattern:[{t:"buffall",v:1},{t:"atk",v:11},{t:"block",v:8,menace:1},{t:"atk",v:6,hits:2}]},
{id:"teacher",tier:4,name:"金毛教師キンシ",species:"キンシコウ",role:"教師",ai:"全体防御・弱体（支援役）",line:"わたしの言うことを書き写しなさい。わたしが正解です。",lines:{"appear":["わたしの言うことを書き写しなさい。わたしが正解です。","数え直すと増える階段は、数え直してはいけません。"],"attack":["影の名簿に、欠席と書きます。","帰れない駅の時刻表を、暗記しなさい。"],"hurt":["正解が、消えた3分間にありました。","鏡の向こうの教室が、騒がしい。"],"death":["授業を終わります。影だけ、残して。","13番目の月を、宿題にします。"]},hp:58,pattern:[{t:"blockall",v:6},{t:"pweak"},{t:"atk",v:10}]},
{id:"chef",tier:4,name:"赤毛料理人パタス",species:"パタスモンキー",role:"料理人",ai:"自己回復・多段（荊・毒）",line:"わたしの料理は見られるものだ。星が足りない。",lines:{"appear":["わたしの料理は見られるものだ。星が足りない。","開けてはいけない覆いの下に、今夜の主菜がある。"],"attack":["影を売るな。影は、煮込むものだ。","黒い雨で、スープを仕込んである。"],"hurt":["味が、名前の味がする。","月明かりの領収書を、切ってくれ。"],"death":["最後の晩餐は、わたしが作りたかった。","13番目の月の下で、店を開く。"]},hp:60,pattern:[{t:"atk",v:7,hits:2},{t:"heal",v:10},{t:"atk",v:5,hits:2},{t:"buff",v:1}]},
{id:"priest",tier:5,name:"白面の司祭",species:"シロガオサキ",role:"祭司",ai:"呪い→大攻撃",line:"覆いを上げてはいけない。救いは、そこにある。",lines:{"appear":["覆いを上げてはいけない。救いは、そこにある。","音のない鐘が、地下7階で鳴っている。"],"attack":["白い布の約束を、影で縫い直す。","名前を呼ぶ放送は、祈りの声だ。"],"hurt":["救いが、影より薄い。","黒い立方体は、祭壇の下にある。"],"death":["覆いの下で、待っている。","13番目の月が、わたしの顔になる。"]},hp:68,pattern:[{t:"curse"},{t:"atk",v:5,hits:2},{t:"blockbuff",v:8,buff:1,menace:1},{t:"atk",v:5,hits:2}]},
{id:"guard",tier:5,name:"七色警備員ドゥク",species:"アカアシドゥクラングール",role:"警備員",ai:"守護役（全体防御）",line:"止まれ。盗りそうな顔をしている。",lines:{"appear":["止まれ。盗りそうな顔をしている。","見張り塔の目は、全部わたしが数えた。"],"attack":["影踏みの掟を破った者は、帰れない駅行きだ。","真夜中の点呼で、影が合わない。"],"hurt":["鍵束が、名前を鳴らしている。","消えた3分間の巡回記録がない。"],"death":["巡回、終了。影だけ、残る。","13番目の月の夜も、見張っていたかった。"]},hp:72,pattern:[{t:"blockall",v:10},{t:"atk",v:5,hits:2},{t:"block",v:14},{t:"atk",v:4,hits:2}]},
{id:"veteran",tier:6,name:"針人形師 ヌイバ",species:"アイアイ",role:"呪術師・針人形師",ai:"呪い・手順妨害・針連打（呪い対策）",line:"あんたの死体、よく縫えるねえ。",lines:{"appear":["あんたの死体、よく縫えるねえ。","真夜中に針の音がしたら、振り返るな。"],"attack":["名札を縫うよ。帰る場所ごとね。","人形が笑ったら、あんたの番だよ。"],"hurt":["縫い目が、ほどけちまう。","耳が大きいのは、死者の声を聞くためさ。"],"death":["人形だけ、置いていくよ。","13番目の月で、縫い直しておくれ。"]},hp:80,pattern:[{t:"curse"},{t:"atk",v:5,hits:2},{t:"procback"},{t:"atk",v:5,hits:2}]},
{id:"doctor",tier:6,name:"血啜り老侯 ヴェイン",species:"ブラッザグエノン",role:"血啜りの老侯",ai:"吸血回復支援・欲を焚き付ける呪い（先に処理）",line:"機械の血は、情報の味がする。",lines:{"appear":["機械の血は、情報の味がする。","橙の眉冠は、古い王家の印だという。"],"attack":["一口だけ。記憶の端を、啜らせろ。","グラスにチップを浮かべるのが作法だ。"],"hurt":["白い顎髭が、赤く染まる。","若返る前に、終わらせる気か。"],"death":["最後の一口は、影の味がした。","13番目の月の酒蔵で、待っている。"]},hp:78,pattern:[{t:"healall",v:11},{t:"desireatk",v:6,hits:2,desire:2},{t:"block",v:10}]},
{id:"queen",tier:7,name:"七色の母后",species:"ドゥクラングール",role:"女王",ai:"召喚・欲を焚き付ける呪い・全体強化",line:"この子はわたくしの続き。名前はわたくしが付けます。",lines:{"appear":["この子はわたくしの続き。名前はわたくしが付けます。","13番目の月は、わたくしの子守唄で昇ります。"],"attack":["影の名簿は、わたくしの家系図です。","名前を貸すなと、母が言いました。だから奪います。"],"hurt":["宝石が、影の色に曇ります。","鏡の向こうの会議に、呼ばれていません。"],"death":["子らは、影だけでも残ります。","月の裏の郵便局へ、手紙を出してください。"]},hp:92,pattern:[{t:"summon",name:"近衛猿",hp:16,atk:6},{t:"desireatk",v:7,desire:2},{t:"buffall",v:1},{t:"atk",v:6,hits:2},{t:"blockall",v:6}]},
{id:"banker",tier:7,name:"逆唱術師 カラマ",species:"ムスタッシュドグエノン",role:"逆唱の術師",ai:"チップを盗む・手順妨害・威圧→大攻撃（倒すと取り戻せる）",line:"コアは砕けない。砕けないはコア。",lines:{"appear":["コアは砕けない。砕けないはコア。","青い顔の術師は、時間を逆に読む。"],"attack":["チップを預かる。預かるをチップ。","黄色い口髭が、呪文を逆に結ぶ。"],"hurt":["割れた帽子の中で、放送が逆流する。","名前を逆から呼ぶな。"],"death":["終わりは始まり。始まりは終わり。","13番目の月が、逆に昇る。"]},hp:88,pattern:[{t:"steal"},{t:"block",v:12,menace:1},{t:"atk",v:6,hits:2},{t:"procback"}]},
{id:"executioner",tier:8,name:"黒手袋の執行官",species:"ゴリラ",role:"執行者",ai:"処刑型大攻撃（予告）",line:"おれは決めてない。おれは叩くだけだ。",lines:{"appear":["おれは決めてない。おれは叩くだけだ。","影の議会の判子が、押されてる。"],"attack":["真夜中の点呼で、名前が呼ばれた。おまえだ。","帰れない駅への切符は、おれが切る。"],"hurt":["手袋の中で、影が震える。","名前を貸した覚えは、ない。"],"death":["執行、終了。影だけ、残る。","13番目の月も、叩けと言った。"]},hp:96,pattern:[{t:"atk",v:10,hits:2},{t:"block",v:14},{t:"blockbuff",v:8,buff:2,menace:1},{t:"atk",v:7,hits:2}]},
{id:"lawyer",tier:8,name:"猿面堂",species:"ハヌマンラングール",role:"陰陽師",ai:"式神召喚・全体防御・呪い（全体攻撃が有効）",line:"式は整いました。あとは、あなたが崩れるだけ。",lines:{"appear":["式は整いました。あとは、あなたが崩れるだけ。","黒い顔と銀の毛は、陰と陽の境です。"],"attack":["式神よ、紙の猿よ、名を奪いなさい。","結界の内側では、影が二つに割れます。"],"hurt":["面の下で、もう一つの顔が笑います。","式が乱れる。都市伝説のせいです。"],"death":["式は解けました。影だけ、残ります。","13番目の月の方角へ、帰ります。"]},hp:98,pattern:[{t:"summon",name:"式神猿",hp:16,atk:7},{t:"curse"},{t:"atk",v:10,hits:2},{t:"blockall",v:8}]},
{id:"graves",tier:9,name:"青炎教皇 ポンテ",species:"ディアナモンキー",role:"青炎の教皇",ai:"呪い・欲を焚き付ける呪い・威圧→大攻撃（準ボス）",line:"欲しがりなさい。それが、救いです。",lines:{"appear":["欲しがりなさい。それが、救いです。","割れた画面の聖歌隊が、歌い始めます。"],"attack":["祝福です。呪い札を、受け取りなさい。","白い眉と顎髭は、聖なる印です。"],"hurt":["法冠の画面に、あなたの顔が映ります。","聖歌が、逆再生になっています。"],"death":["救いは、青い炎の中に残ります。","13番目の月へ、祈りが届きますように。"]},hp:114,pattern:[{t:"atk",v:6,hits:2},{t:"curse"},{t:"desireatk",v:12,desire:3},{t:"blockbuff",v:8,buff:1,menace:1},{t:"atk",v:6,hits:2}]},
{id:"mantoveteran",tier:6,name:"マント老兵",species:"マントヒヒ",role:"退役兵",ai:"強化する多段攻撃",line:"この勲章に、わしの夜を全部縫い付けてある。",lines:{"appear":["この勲章に、わしの夜を全部縫い付けてある。","影の議会は、わしらを置いて逃げた。"],"attack":["見えない線路の上を、戦車が通ったんだ。","黒い雨の日は、影が先に倒れる。"],"hurt":["勲章が、名前を呼ぶ。","帰れない駅で、部隊が待っとる。"],"death":["わしの影は、勲章と一緒に埋めてくれ。","13番目の月は、戦場の月だ。"]},hp:80,pattern:[{t:"atk",v:8,hits:2},{t:"atk",v:6,hits:2},{t:"blockbuff",v:8,buff:2}]},
{id:"francois",tier:6,name:"白衣の医者フランソワ",species:"フランソワラングール",role:"医者",ai:"回復支援・呪い（先に処理）",line:"次。きみの病気は、わたしの予約枠に収まるかな。",lines:{"appear":["次。きみの病気は、わたしの予約枠に収まるかな。","消えた3分間は、診断書に書けない。"],"attack":["影の名簿に、病名を書いておく。","鏡の向こうの患者が、きみを待っている。"],"hurt":["脈が、名前のリズムで打つ。","黒い立方体の影が、レントゲンに映る。"],"death":["カルテを閉じる。影だけ、退院だ。","13番目の月の夜に、再診しよう。"]},hp:78,pattern:[{t:"healall",v:10},{t:"atk",v:5,hits:2},{t:"curse"},{t:"block",v:10}]},
{id:"lemurbanker",tier:7,name:"黒白銀行員レムール",species:"クロシロエリマキキツネザル",role:"銀行員",ai:"チップ妨害・防御",line:"あなたの明日は、すでに当行がお預かりしています。",lines:{"appear":["あなたの明日は、すでに当行がお預かりしています。","月明かりの領収書は、当行で発行します。"],"attack":["影を担保に、消えた3分間を貸し付けます。","地下7階の金庫に、あなたの名前があります。"],"hurt":["残高が、影より減っていく。","黒い立方体の評価額が、算定できません。"],"death":["口座を閉じます。影だけ、お返しします。","13番目の月の金利は、誰も払えません。"]},hp:88,pattern:[{t:"steal"},{t:"block",v:14},{t:"atk",v:6,hits:2}]},
{id:"benigao",tier:8,name:"赤顔弁護士ベニガオ",species:"ベニガオザル",role:"弁護士",ai:"呪い・防御・多段",line:"天秤は公平です。錘の置き場所を決めるのは、わたしですが。",lines:{"appear":["天秤は公平です。錘の置き場所を決めるのは、わたしですが。","影の名簿は、証拠として採用されません。"],"attack":["消えた3分間は、わたしの弁論で埋めます。","鏡の向こうの会議の議事録を、提出します。"],"hurt":["異議あり。影が、先に歩いています。","黒い立方体の所有権を、争いましょう。"],"death":["判決を、受け入れます。影だけ、控訴します。","13番目の月の法廷で、会いましょう。"]},hp:98,pattern:[{t:"curse"},{t:"atk",v:6,hits:2},{t:"block",v:16},{t:"atk",v:7,hits:3}]},
{id:"graves3",tier:9,name:"グレイヴス三世",species:"オランウータン",role:"財閥三世",ai:"総合型（準ボス）",line:"贈り物だ。受け取った時点で、きみは私のものだ。",lines:{"appear":["贈り物だ。受け取った時点で、きみは私のものだ。","影の議会は、私の家の食卓で開かれる。"],"attack":["地下7階の金庫には、文明の残り全部が入っている。","名前を貸した者から、影を買い取る。"],"hurt":["銀の覆いの下で、何かが笑った。","月明かりの領収書に、私の名前がない。"],"death":["贈り物は、返品できない。影だけ、置いていく。","13番目の月は、私の家の紋章だ。"]},hp:114,pattern:[{t:"atk",v:16},{t:"curse"},{t:"atk",v:10,hits:2},{t:"heal",v:12},{t:"atk",v:5,hits:2}]},
{id:"scales",tier:10,name:"招かれた鱗",species:"レプティリアン悪魔",role:"ラスボス",ai:"呪い・欲を焚き付ける呪い・召喚・脱皮（総合ボス）",line:"よく育ったね、この穴も、きみも。",lines:{"appear":["よく育ったね、この穴も、きみも。","猿たちの念が裏返り、鱗になった。"],"attack":["影の名簿の、最後の名前を呼ぶ。","帰れない駅は、わたしの口の中にある。"],"hurt":["鱗が剥がれる。文明の残骸が、剥がれる。","脱いだ皮は、防御として残る。"],"death":["招かれた鱗は、招いた者の影に帰る。","戦いは終わらない。名前だけが、残る。"]},hp:130,pattern:[{t:"atk",v:14},{t:"blockbuff",v:18,buff:1,menace:1},{t:"curseatk",v:9},{t:"desireatk",v:7,hits:3,desire:2}]},
{id:"core",tier:10,name:"悪魔のコア",species:"招かれた鱗",role:"闇堕ちの果て",ai:"呪い・欲を焚き付ける呪い・召喚（総合ボス）",line:"おまえが呼んだ。だから、おまえの声で話す。",lines:{"appear":["おまえが呼んだ。だから、おまえの声で話す。","13番目の月は、わたしの目だ。"],"attack":["影の名簿の、最後の名前を呼ぶ。","帰れない駅は、わたしの口の中にある。"],"hurt":["鱗が剥がれる。文明の残骸が、剥がれる。","黒い立方体は、わたしの心臓だった。"],"death":["招かれた鱗は、招いた者の影に帰る。","戦いは終わらない。名前だけが、残る。"]},hp:130,pattern:[{t:"atk",v:14},{t:"blockbuff",v:18,buff:1,menace:1},{t:"curseatk",v:9},{t:"desireatk",v:7,hits:3,desire:2}]}
];
var ENEMY_BY_ID={};ENEMIES.forEach(function(e){ENEMY_BY_ID[e.id]=e});
var HP_CURVE=[0,55,72,80,85,95,111,119,128,143,130]; /* opus-fix 2026-12-17: 第6〜9層を約+5%（HP二重掛けの撤去で軽くなりすぎた分）。ボスは130のまま */ /* 通常戦を長く（+15%）、ボス130 */ /* 層ごとの主敵HP目安。終盤の伸びを抑える */
function foeCountFor(L){
  var r=Math.random();
  if(L<=1)return r<0.2?2:1;
  if(L===2)return r<0.45?2:1;
  if(L===3)return r<0.1?3:(r<0.7?2:1);
  if(L===4)return r<0.15?3:(r<0.75?2:1);
  if(L===5)return r<0.20?3:(r<0.8?2:1);
  if(L===6)return r<0.30?3:(r<0.85?2:1);
  return r<0.35?3:2; /* 深層は群れで来る */
}
function makeEncounter(excludeMains){
  var L=S.run.layer;
  if(L>=10)return{main:"scales",companions:[]};
  if(!S.run.seen)S.run.seen=[];
  var seen=S.run.seen;
  function freshFirst(list){
    return shuffle(list.slice()).sort(function(a,b){
      return (seen.indexOf(a.id)>=0?1:0)-(seen.indexOf(b.id)>=0?1:0)});
  }
  var mains=freshFirst(ENEMIES.filter(function(e){
    return e.tier>=L-1&&e.tier<=L+1&&e.id!=="core"&&e.id!=="scales"&&(!excludeMains||excludeMains.indexOf(e.id)<0)}));
  if(!mains.length)mains=freshFirst(ENEMIES.filter(function(e){return e.id!=="core"&&e.id!=="scales"}));
  var main=mains[0];
  var n=foeCountFor(L),companions=[];
  var pool=freshFirst(ENEMIES.filter(function(e){return e.id!==main.id&&e.tier<=L+1&&e.id!=="core"&&e.id!=="scales"}));
  for(var i=0;i<pool.length&&companions.length<n-1;i++)companions.push(pool[i].id);
  [main.id].concat(companions).forEach(function(id){if(seen.indexOf(id)<0)seen.push(id)});
  return{main:main.id,companions:companions};
}
/* 強敵：主敵HP×1.25・攻撃+1（連撃も1発+1、2026-12-18バランス調整）。取り巻きは通常戦と同じ強さ（以前は強敵の取り巻きだけ弱く、通常戦とほぼ同じだった）。
   報酬：レア5%＋勝利時の回復+7（通常+4）＋チップは50%で+1＋最大HP+2（opus-fix 2026-12-17、自動プレイで釣り合いを確認） */
var ELITE_HP=1.25,ELITE_ATK=1,ELITE_ATK_HIT=1,ELITE_CHIP=1,ELITE_MAXHP=2;
var LAYER_ATK_STEP=1.5; /* 敵の攻撃は floor((層-1)/1.5)：第1-2層+0 … 第9層+5、第10層+6（2026-12-18：弱攻撃2回パターン化とあわせクリア率約3%へ） */
/* ボス前の3択（opus-fix 2026-12-17）：正面=先手（1ターン目 行動+1・1枚多く引く）、回復=悪魔が昂ぶる、補給=鱗が厚くなる。
   第9層で休んだ代償（悪魔が昂ぶる）は3択の画面に明示し、回復の昂ぶりと重なる */
var BOSS_RAGE_ATK=3,BOSS_RAGE_HP=0.15,BOSS_CHIP_ARMOR=8,BOSS_HEAL_PCT=0.25,BOSS_FRONT_ENERGY=1,BOSS_FRONT_DRAW=0;
function bossFrontText(){return"1ターン目 行動+"+BOSS_FRONT_ENERGY+(BOSS_FRONT_DRAW?"・"+BOSS_FRONT_DRAW+"枚多く引く":"")}
function bossRageText(n){n=n||1;return"攻撃+"+(BOSS_RAGE_ATK*n)+"・HP+"+Math.round(BOSS_RAGE_HP*100*n)+"%"}
var ELITE_DESIRE_ATK=3; /* 強敵の欲望攻撃: 1回ごとに欲望+3（予告・役割説明にも出す） */
function makeEnemy(def,elite,scale,opts){
  opts=opts||{};
  var hp=Math.round(def.hp*scale*(opts.hpMul||1)); /* 強敵のHP倍率は startBattle の hpMul に1回だけ入れる */
  var atkAdj=opts.atkAdj||0,atkMul=opts.atkMul||1,supMul=opts.supMul||1;
  /* 強敵の欲望攻撃は1種だけ。固有ローテーションに欲望攻撃がある敵（配信者・母后・ポンテ・コア）はそちらを使い、二重化しない */
  var desireAtkDone=def.pattern.some(function(it){return it.t==="desireatk"}),desireConverted=false;
  var pattern=def.pattern.map(function(it){
    var o=Object.assign({},it);
    if(o.t==="atk"||o.t==="desireatk"||o.t==="curseatk"){
      if(elite&&o.t==="atk"&&!desireAtkDone){o.t="desireatk";o.desire=ELITE_DESIRE_ATK;desireAtkDone=true;desireConverted=true}
      o.v=Math.max(3,Math.round((o.v+atkAdj)*atkMul));
      if(elite)o.v+=o.hits?ELITE_ATK_HIT:ELITE_ATK;
    }else if(o.v&&(o.t==="block"||o.t==="blockall"||o.t==="heal"||o.t==="healall"||o.t==="blockbuff")){
      o.v=Math.max(3,Math.round(o.v*supMul));
    }
    return o;
  });
  return{id:def.id,name:def.name,species:def.species||"",role:def.role||"",ai:(def.ai||"")+(desireConverted?"／強敵：欲を焚き付ける呪い（攻撃＋欲望+"+ELITE_DESIRE_ATK+"、防御で止めれば欲望なし）":""),line:def.line||"",art:def.art||def.id,hp:hp,maxhp:hp,block:0,atkUp:0,weak:0,vuln:0,poison:0,stolenChips:0,idx:0,pattern:pattern,small:!!(def.small||opts.small)};
}
function intentOf(e){return e.pattern[e.idx%e.pattern.length]}
function intentPerHit(e){
  var it=intentOf(e);if(it.t!=="atk"&&it.t!=="curseatk"&&it.t!=="desireatk")return 0;
  var v=it.v+e.atkUp;
  if(e.weak>0)v=Math.floor(v*0.75);
  return v;
}
function intentAtk(e){
  var it=intentOf(e);if(it.t!=="atk"&&it.t!=="curseatk"&&it.t!=="desireatk")return 0;
  return intentPerHit(e)*(it.hits||1);
}
