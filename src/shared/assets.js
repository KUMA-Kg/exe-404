"use strict";
/* src/shared/assets.js — ゲームと画面の約束事その2：ID と画像の対応表。
   変更（行の追加・削除、IDや画像パスの変更）はベガパンク承認制。
   - 敵ID・札IDはゲーム側（src/game/enemies.js・cards.js）で決まる。ここは「そのIDをどの絵で見せるか」だけ。
   - 絵がまだ無いIDは、表に無くても仮画像（ASSET_PLACEHOLDER）で表示される。ファイルが読めないときも仮画像になる。
   - パスは index.html からの相対。 */
var ASSET_PLACEHOLDER="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 160'%3E%3Crect width='120' height='160' fill='%23161d12'/%3E%3Crect x='4' y='4' width='112' height='152' fill='none' stroke='%235f8f1f' stroke-width='3' stroke-dasharray='8 6'/%3E%3Ctext x='60' y='92' font-size='40' text-anchor='middle' fill='%23b8ff3d' font-family='sans-serif'%3E%3F%3C/text%3E%3C/svg%3E";
/* 札ID → 絵（82種、新規4種は近似絵を流用） */
var CARD_ART={
  issei:"assets/gpt-cards/issei.webp",
  heirei:"assets/gpt-cards/heirei.webp",
  kaisen:"assets/gpt-cards/kaisen.webp",
  zentan:"assets/gpt-cards/zentan.webp",
  kyousei:"assets/gpt-cards/kyousei.webp",
  nafuda:"assets/gpt-cards/nafuda.webp",
  saidan:"assets/gpt-cards/saidan.webp",
  kumotsu:"assets/gpt-cards/kumotsu.webp",
  motto:"assets/gpt-cards/motto.webp",
  mottomotto:"assets/gpt-cards/mottomotto.webp",
  hasaki:"assets/gpt-cards/hasaki.webp",
  tejyun:"assets/gpt-cards/tejyun.webp",
  haisha:"assets/gpt-cards/haisha.webp",
  oya:"assets/gpt-cards/oya.webp",
  tabenokoshi:"assets/gpt-cards/tabenokoshi.webp",
  shojun:"assets/gpt-cards/shojun.webp",
  reikyaku:"assets/gpt-cards/reikyaku.webp",
  ryosan:"assets/gpt-cards/ryosan.webp",
  tsuchi:"assets/gpt-cards/tsuchi.webp",
  shinsou:"assets/gpt-cards/shinsou.webp",
  chinmoku:"assets/gpt-cards/chinmoku.webp",
  taisho:"assets/gpt-cards/taisho.webp",
  aoi:"assets/gpt-cards/aoi.webp",
  taiko:"assets/gpt-cards/taiko.webp",
  mure:"assets/gpt-cards/mure.webp",
  kioku:"assets/gpt-cards/kioku.webp",
  saikido:"assets/gpt-cards/saikido.webp",
  yuyo:"assets/gpt-cards/yuyo.webp",
  akuma:"assets/gpt-cards/akuma.webp",
  tanaoroshi:"assets/gpt-cards/tanaoroshi.webp",
  fuyou:"assets/gpt-cards/fuyou.webp",
  saishu:"assets/gpt-cards/saishu.webp",
  pulse:"assets/gpt-cards/pulse.webp",
  fan:"assets/gpt-cards/fan.webp",
  asshuku:"assets/gpt-cards/asshuku.webp",
  fukusei:"assets/gpt-cards/fukusei.webp",
  genkai:"assets/gpt-cards/genkai.webp",
  lens:"assets/gpt-cards/lens.webp",
  kyoyu:"assets/gpt-cards/kyoyu.webp",
  protocol:"assets/gpt-cards/protocol.webp",
  kuyo:"assets/gpt-cards/kuyo.webp",
  irekae:"assets/gpt-cards/irekae.webp",
  chinatsu:"assets/gpt-cards/chinatsu.webp",
  code404:"assets/gpt-cards/code404.webp",
  rendan:"assets/gpt-cards/rendan.webp",
  kubi:"assets/gpt-cards/kubi.webp",
  hensou:"assets/gpt-cards/hensou.webp",
  hoshii:"assets/gpt-cards/hoshii.webp",
  kanzume:"assets/gpt-cards/kanzume.webp",
  shufuku:"assets/gpt-cards/shufuku.webp",
  kankin:"assets/gpt-cards/kankin.webp",
  maegari:"assets/gpt-cards/maegari.webp",
  junkai:"assets/gpt-cards/junkai.webp",
  shadan:"assets/gpt-cards/shadan.webp",
  kyouseishadan:"assets/gpt-cards/kyouseishadan.webp",
  chisana:"assets/gpt-cards/chisana.webp",
  sousha:"assets/gpt-cards/sousha.webp",
  oukyu:"assets/gpt-cards/oukyu.webp",
  kagami:"assets/gpt-cards/kagami.webp",
  dokuso:"assets/gpt-cards/dokuso.webp",
  rensa:"assets/gpt-cards/rensa.webp",
  seidenki:"assets/gpt-cards/seidenki.webp",
  chikuden:"assets/gpt-cards/chikuden.webp",
  shutsuryoku:"assets/gpt-cards/shutsuryoku.webp",
  ibara:"assets/gpt-cards/ibara.webp",
  moudoku:"assets/gpt-cards/moudoku.webp",
  omosa:"assets/gpt-cards/omosa.webp",
  yokubouyaiba:"assets/gpt-cards/yokubouyaiba.webp",
  houi:"assets/gpt-cards/houi.webp",
  tsugi:"assets/gpt-cards/tsugi.webp",
  kajuuden:"assets/gpt-cards/kajuuden.webp",
  chidaishou:"assets/gpt-cards/chidaishou.webp",
  jakusha:"assets/gpt-cards/jakusha.webp",
  yokonagashi:"assets/gpt-cards/yokonagashi.webp",
  hansha:"assets/gpt-cards/hansha.webp",
  kakusei:"assets/gpt-cards/kakusei.webp",
  shokei:"assets/gpt-cards/shokei.webp",
  yokuboukikan:"assets/gpt-cards/yokuboukikan.webp",
  kurodoku:"assets/gpt-cards/dokuso.webp",
  fushoku:"assets/gpt-cards/moudoku.webp",
  gyakutoge:"assets/gpt-cards/kagami.webp",
  chipkaishu:"assets/gpt-cards/fukusei.webp"
};
/* 敵ID → 絵（26種）。召喚された子は親の絵を使う */
var ENEMY_ART={
  goucho:"assets/enemies/goucho.webp",
  delivery:"assets/enemies/delivery.webp",
  jill:"assets/enemies/jill.webp",
  farmer:"assets/enemies/farmer.webp",
  guitar:"assets/enemies/guitar.webp",
  fisher:"assets/enemies/fisher.webp",
  influencer:"assets/enemies/influencer.webp",
  sensei:"assets/enemies/sensei.webp",
  teacher:"assets/enemies/teacher.webp",
  chef:"assets/enemies/chef.webp",
  priest:"assets/enemies/priest.webp",
  guard:"assets/enemies/guard.webp",
  veteran:"assets/enemies/veteran.webp",
  doctor:"assets/enemies/doctor.webp",
  queen:"assets/enemies/queen.webp",
  banker:"assets/enemies/banker.webp",
  executioner:"assets/enemies/executioner.webp",
  lawyer:"assets/enemies/lawyer.webp",
  graves:"assets/enemies/graves.webp",
  core:"assets/enemies/core.webp",
  scales:"assets/enemies/scales.webp",
  mantoveteran:"assets/enemies/mantoveteran.webp",
  francois:"assets/enemies/francois.webp",
  lemurbanker:"assets/enemies/lemurbanker.webp",
  benigao:"assets/enemies/benigao.webp",
  graves3:"assets/enemies/graves3.webp"
};
/* 主人公（右向き）と悪魔化3段階 */
var HERO_ART={
  normal:"assets/boards-v2/hero-right-facing.webp?v=trim-20261217",
  desire1:"assets/boards-v2/hero-desire-stage1.webp?v=trim-20261217",
  desire2:"assets/boards-v2/hero-desire-stage2.webp?v=trim-20261217",
  demon:"assets/boards-v2/hero-demon.webp?v=trim-20261217"
};
/* 層の背景 */
/* 2026-12-18 熊谷指示で全背景を作り直し: 区切り12/34/567/89/10、全て960x640 WebP、
   地面ラインは画像高さの80%に統一（キャラ接地位置に合わせる）。1・2/3・4/5・6・7は左右反転済み */
var BOARD_ART={
  layer12:"assets/boards/layer01-02.webp",
  layer34:"assets/boards/layer05-07.webp", /* 3・4と5・6・7の背景を入れ替え（2026-12-18 熊谷指示）。曲は背景区切り連動のまま */
  layer567:"assets/boards/layer03-04.webp",
  layer89:"assets/boards/layer08-09.webp",
  layer10:"assets/boards/layer10.webp"
};
var CORE101_ART="assets/enemies/core101.webp"; /* 10.1: 青い目玉のハート型コア（左向きキャラ） */
/* タイトル・継承の間などの一枚絵（CSSの背景 bg-pixel*.png は src/view/motion.css から直接参照） */
var UI_ART={
  heroTitle:"assets/ui/hero-title.webp",
  supplyPink:"assets/ui/title-bg.webp", /* 補給ノード：前使っていたピンク色の背景（2026-12-18 熊谷指示） */
  deathBlueFlame:"assets/boards/death-blueflame.webp", /* 死亡画面：青の炎に包まれた背景（2026-12-18 熊谷指示） */
  revival:"assets/ui/revival.webp",
  heroScrap:"assets/ui/hero-scrap.webp",          /* 死亡の間：倒れた素体（blocky 2026-12-17） */
  heroRevival:"assets/ui/hero-revival-sprite.webp", /* 継承の間：復活する素体（blocky 2026-12-17） */
  bgPixel:"assets/boards/layer01-02.webp",
  bgPixelDeep:"assets/boards/layer08-09.webp"
};
function cardArt(id){return CARD_ART[id]||ASSET_PLACEHOLDER}
/* 敵（定義でも戦闘中の個体でもよい）の絵。召喚の子は art に親のIDを持つ。
   古い保存データ（分割前）は個体に img を直接持っているので、それを使う */
function enemyArtOf(e){return ENEMY_ART[e.art||e.id]||e.img||ASSET_PLACEHOLDER}
function boardFor(L){return L>=10?BOARD_ART.layer10:L>=8?BOARD_ART.layer89:L>=5?BOARD_ART.layer567:L>=3?BOARD_ART.layer34:BOARD_ART.layer12}
