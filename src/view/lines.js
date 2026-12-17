"use strict";
/* src/view/lines.js — 主人公・ビッグリソース・環境のセリフ（blocky 2026-12-17、docs/dialogue-conspiracy-2026-12-17.md より）。表示専用の文字列だけ。 */
var HERO_LINES={
  boot:["受信。影の名簿に、今日の名前が増えた。"],
  aim:["死体の目で見る。帰れない駅の、向こう側まで。"],
  exec:["名前を貸した者から、影を回収する。"],
  hit:["記録。黒い雨の音が、近づいている。"],
  env:["記録。液体、すべて異常。飲用不可。"],
  demon:["欲望、20。13番目の月が、ぼくの画面に昇る。"],
  death:["個体、終了。影だけが、先に歩いていく。"],
  revive:["新しいボディ。戦いは、終わらない。"]
};
var BIG_LINES={
  start:["戦いは終わらない。影の名簿は、まだ閉じていない。"],
  supply:["支給する。地下7階の鍵は、渡さない。","虫は尽きない。だから戦いも終わらない。"],
  death:["個体は消耗品だ。名前は、こちらで預かる。"],
  deep:["奥のリッチな者ほど、影が重い。よく見ろ。"]
};
var ENV_LINES={
  top:["水の味、覚えてるやつが一番に死ぬんだ。","今日の虫は青い。青い日は、影が増える。"],
  mid:["干し虫3匹で、名前を貸してやる。","この汁は発酵してる。飲めば13番目の月が見える。"],
  deep:["銀の覆いの中は、世界で一番綺麗な虫だ。繁殖は、止まらない。","水など要らん。体液で乾杯だ。"]
};
function bigLineHTML(cat,n){var a=BIG_LINES[cat];return '<div class="bigres-line"><b>ビッグリソース</b>「'+esc(a[(n||0)%a.length])+'」</div>'}
function heroLineHTML(cat){return '<div class="bigres-line hero"><b>EXE-404</b>「'+esc(HERO_LINES[cat][0])+'」</div>'}
