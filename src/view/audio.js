"use strict";
/* src/view/audio.js — 効果音と、欲望・悪魔化の環境音。（グラフィック担当） */
var muted=false; /* 音OFF */
/* ============ audio ============ */
var AC=null;
var MASTER=null;
function master(ac){if(!MASTER||MASTER.ctx!==ac){var c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=4;var g=ac.createGain();g.gain.value=.85;c.connect(g);g.connect(ac.destination);MASTER={ctx:ac,node:c}}return MASTER.node}
function audio(){if(muted)return null;try{if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();watchAC(AC)}if(AC.state!=="running"){var p=AC.resume();if(p&&p.then)p.then(function(){flushQ();if(typeof updateMusic==="function")updateMusic()},function(){})}return AC}catch(e){return null}}
/* 解錠前の音は捨てず、running になってから鳴らす（古すぎるものだけ捨てる） */
var PENDING=[];
function flushQ(){
  if(!AC||AC.state!=="running"||!PENDING.length)return;
  var q=PENDING;PENDING=[];var now=Date.now();
  q.forEach(function(it){if(!muted&&now-it.at<1500){try{it.fn(AC)}catch(e){}}});
}
function play(fn){
  var ac=audio();if(!ac)return;
  if(ac.state==="running"){fn(ac);return}
  if(PENDING.length<24)PENDING.push({fn:fn,at:Date.now()});
}
var unlocked=false;
function unlock(){
  if(muted)return;var ac=audio();if(!ac)return;
  if(!unlocked){try{var b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start(0);unlocked=true}catch(e){}}
  flushQ();
  if(typeof updateMusic==="function"){if(ac.state==="running")updateMusic();else{var pr=ac.resume();if(pr&&pr.then)pr.then(function(){flushQ();updateMusic()},function(){})}}
}
["pointerdown","touchend","click","keydown"].forEach(function(n){document.addEventListener(n,unlock,{capture:true,passive:true})});
/* iOS復帰対策（2026-12-17熊谷報告「デモから音が鳴らなくなった」）:
   pagehideで止めた音楽を、bfcache復帰（pageshow）でも再開する。
   AudioContextがinterrupted/suspendedからrunningに戻ったら、待ち音とBGMを再開する。 */
window.addEventListener("pageshow",function(){if(AC&&!muted){var p=AC.resume();if(p&&p.then)p.then(function(){flushQ();updateAmbient();updateMusic()},function(){})} });
function watchAC(ac){if(!ac||ac.__watched)return;ac.__watched=true;
  ac.addEventListener("statechange",function(){if(ac.state==="running"&&!muted){flushQ();updateAmbient();updateMusic()}})}
function tone(f0,f1,dur,type,gain,delay){
  play(function(ac){var t=ac.currentTime+(delay||0);
  var o=ac.createOscillator(),g=ac.createGain();o.type=type||"sine";
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(gain||0.12,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(master(ac));o.onended=function(){try{g.disconnect()}catch(_){}};o.start(t);o.stop(t+dur+0.05);
  });}
function noiseBurst(dur,gain,freq,delay){
  play(function(ac){var n=Math.floor(ac.sampleRate*dur),buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  var src=ac.createBufferSource();src.buffer=buf;var f=ac.createBiquadFilter();f.type="lowpass";f.frequency.value=freq||400;
  var g=ac.createGain();g.gain.value=gain||0.2;src.connect(f);f.connect(g);g.connect(master(ac));src.onended=function(){try{f.disconnect();g.disconnect()}catch(_){}};src.start(ac.currentTime+(delay||0));
  });}
function noiseSwell(dur,gain,f0,f1){
  play(function(ac){var n=Math.floor(ac.sampleRate*dur),buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*(i/n);
  var src=ac.createBufferSource();src.buffer=buf;
  var f=ac.createBiquadFilter();f.type="bandpass";f.Q.value=2.5;
  var t=ac.currentTime;f.frequency.setValueAtTime(f0,t);
  f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  var g=ac.createGain();g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(gain,t+dur*0.92);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f);f.connect(g);g.connect(master(ac));src.onended=function(){try{f.disconnect();g.disconnect()}catch(_){}};src.start(t);
  });}
var SND={
  tap:function(){tone(880,660,0.08,"square",0.03)},
  /* 敵選択時の足音「ザッ、ザッ、ザッ、」（2026-12-19熊谷指示）。
     既存作品の音源は使わず、短い低めの擦過ノイズ＋土を踏む低音を3回、等間隔で合成する。全体約0.7秒 */
  footsteps:function(){
    [0,0.26,0.52].forEach(function(d,i){
      noiseBurst(0.18,0.17,1100,d);
      noiseBurst(0.1,0.07,2600,d+0.02);
      tone(95-i*6,52,0.13,"sine",0.1,d);
    });
  },
  notify:function(){tone(1560,1560,0.09,"sine",0.05);tone(2090,2090,0.12,"sine",0.04,0.09)},
  /* 札入手＝インストール完了（8bit調）：矩形波のデータ転送ピコピコ→上昇アルペジオ→完了の2音 */
  install:function(){
    [988,1319,988,1568,1319,2093].forEach(function(f,i){tone(f,f,0.055,"square",0.035,i*0.055)});
    [523,659,784,1047].forEach(function(f,i){tone(f,f,0.11,"square",0.045,0.34+i*0.085)});
    tone(1319,1319,0.16,"square",0.05,0.7);tone(2093,2093,0.3,"square",0.045,0.82);
    tone(1047,1047,0.3,"triangle",0.04,0.82);
  },
  waan:function(){tone(98,92,1.4,"sine",0.16);tone(147,139,1.4,"sine",0.07);tone(196,185,1.2,"triangle",0.05)},
  dogon:function(){tone(72,34,0.55,"sine",0.32);noiseBurst(0.35,0.22,300)},
  slash:function(){noiseBurst(0.18,0.16,3200);tone(1200,240,0.16,"sawtooth",0.04)},
  drum:function(){tone(120,55,0.28,"sine",0.24);tone(90,48,0.3,"sine",0.2,0.22)},
  chant:function(){[220,261,329].forEach(function(f,i){tone(f,f*0.99,0.9,"triangle",0.05,i*0.14)})},
  flame:function(){tone(523,784,1.1,"sine",0.045);tone(784,1046,1.0,"sine",0.03,0.25)},
  curse:function(){tone(311,233,0.8,"triangle",0.1);tone(233,155,1.0,"triangle",0.08,0.2)},
  claw:function(){noiseBurst(0.22,0.2,4200);tone(1800,300,0.18,"sawtooth",0.05);tone(90,45,0.3,"sine",0.2,0.05)},
  /* 金属の「カチャッ」：非整数倍音の短い共鳴＋高域の短いノイズ。clink(基音, 強さ, 遅れ秒) */
  clink:function(f,k,d){tone(f,f*0.985,0.07,"sine",0.05*k,d);tone(f*1.58,f*1.55,0.05,"sine",0.035*k,d);tone(f*2.47,f*2.43,0.035,"sine",0.025*k,d);noiseBurst(0.025,0.05*k,9000,d)},
  /* 止めた時：硬い単発「カチャッ！」＋衝撃の低音 */
  blockHit:function(){tone(1850,1800,0.14,"sine",0.075);tone(2930,2860,0.1,"sine",0.055);tone(4570,4480,0.07,"sine",0.04);tone(6800,6700,0.04,"sine",0.025);tone(1400,900,0.035,"square",0.04);noiseBurst(0.05,0.13,9000);tone(110,50,0.14,"sine",0.15)},
  /* 付与時：軽い二連「カチャ・チャッ」（装着） */
  shield:function(){SND.clink(2140,1,0);SND.clink(2480,1.25,0.075)},
  /* 攻撃側の音色（既存の生成音を短く薄く重ねる。新規素材なし） */
  swingAll:function(){SND.slash();tone(72,34,0.4,"sine",0.12);noiseBurst(0.22,0.08,300)},
  slashExec:function(){SND.slash();tone(72,34,0.45,"sine",0.14);noiseBurst(0.25,0.09,300)},
  slashFlame:function(){SND.slash();tone(523,784,0.3,"sine",0.04);tone(784,1046,0.25,"sine",0.025,0.06)},
  slashDemon:function(){SND.slash();tone(72,30,0.35,"sine",0.16);noiseBurst(0.2,0.1,260)},
  slashRitual:function(){SND.slash();[220,261,329].forEach(function(f,i){tone(f,f*0.99,0.3,"triangle",0.04,i*0.05)})},
  heal:function(){[523,659,784,1046].forEach(function(f,i){tone(f,f*1.01,0.42,"sine",0.055,i*0.09)});tone(1568,1568,0.5,"sine",0.03,0.38);tone(262,262,0.6,"triangle",0.05)},
  burn:function(){noiseBurst(0.55,0.13,900);noiseBurst(0.3,0.07,2600,0.08);tone(340,68,0.55,"sawtooth",0.045);tone(120,45,0.4,"sine",0.12,0.05)},
  discardFx:function(){noiseBurst(0.3,0.09,2400);tone(660,1180,0.24,"triangle",0.045)},
  /* enemy actions: each intent has its own sound */
  windup:function(){noiseSwell(0.28,0.05,500,2400)},
  foeBlock:function(){tone(330,220,0.22,"square",0.055);tone(495,330,0.26,"triangle",0.05,0.03);noiseBurst(0.14,0.09,700)},
  foeBlockAll:function(){[262,330,392].forEach(function(f,i){tone(f,f*0.82,0.4,"square",0.045,i*0.06)});noiseBurst(0.25,0.1,600)},
  foeHeal:function(){noiseBurst(0.16,0.1,500);noiseBurst(0.14,0.09,420,0.18);tone(300,170,0.42,"sine",0.09,0.05);tone(210,140,0.4,"triangle",0.06,0.22)},
  foeHealAll:function(){[196,247,294].forEach(function(f,i){tone(f,f*0.98,0.9,"triangle",0.055,i*0.13)});noiseBurst(0.4,0.05,500,0.1)},
  foeBuff:function(){tone(85,165,0.5,"sawtooth",0.07);tone(128,248,0.5,"sawtooth",0.04,0.05);noiseBurst(0.35,0.06,350)},
  foeBuffAll:function(){[98,131,165,196].forEach(function(f,i){tone(f,f*1.7,0.55,"sawtooth",0.045,i*0.09)});noiseBurst(0.45,0.07,400)},
  foeSteal:function(){tone(2093,2093,0.09,"square",0.04);tone(2637,2637,0.1,"square",0.035,0.07);tone(1568,1046,0.22,"triangle",0.05,0.15)},
  foeSummon:function(){tone(520,980,0.22,"square",0.045);tone(780,1240,0.2,"square",0.04,0.12);noiseBurst(0.12,0.05,1800,0.05)},
  drawCards:function(){noiseSwell(0.2,0.045,800,2800);tone(740,1180,0.14,"triangle",0.025)},
  heartThump:function(level){var g=0.1+0.16*Math.min(1,level||0);
    tone(58,38,0.22,"sine",g);tone(52,34,0.18,"sine",g*0.75,0.24)},
  demonStart:function(){guitarChug();tone(72,30,0.9,"sine",0.36);noiseBurst(0.5,0.24,260);
    noiseSwell(1.15,0.13,240,5200);
    tone(110,220,1.1,"sawtooth",0.045);tone(116,233,1.1,"sawtooth",0.045,0.06);
    tone(466,932,0.9,"triangle",0.03,0.25)},
  demonEnd:function(){stopAmbient();tone(220,98,1.1,"triangle",0.08);tone(233,104,1.1,"triangle",0.06,0.05);
    noiseSwell(0.7,0.04,3200,300);tone(392,523,0.7,"sine",0.035,0.5)}
};
/* ---- desire / demon ambient: dissonant low resonance + heartbeat ----
   Level 0 below desire 10, rises in stages to desire 20, full while demon.
   Turn-end desire-1 lowers it a step; demon release calms it. */
var amb=null;
function ambientLevel(){
  if(!S||!S.run)return 0;
  /* battle only: victory / defeat / any screen change silences the drone.
     Desire 10 or below is silent, so demon release (desire capped at 10)
     always turns it fully off. */
  if(S.screen!=="battle")return 0;
  if(demonActive())return 1;
  if(S.run.desire>10)return Math.min(1,(S.run.desire-10)/10);
  return 0;
}
var ambToken=0;
function stopAmbient(){
  if(!amb)return;
  var old=amb;amb=null;ambToken++;
  try{
    var t=AC.currentTime;
    old.gain.gain.cancelScheduledValues(t);
    old.gain.gain.setTargetAtTime(0.0001,t,0.12);
    if(old.lfoGain)old.lfoGain.gain.setTargetAtTime(0,t,0.12);
  }catch(e){}
  setTimeout(function(){
    try{old.o1.stop();old.o2.stop();old.lfo.stop()}catch(e){}
    try{old.gain.disconnect()}catch(e){}
  },700);
}
function updateAmbient(){
  var lv=muted?0:ambientLevel();
  if(!AC){return}
  if(lv<=0){stopAmbient();return}
  if(!amb){
    try{
      var gain=AC.createGain();gain.gain.value=0.0001;
      /* pulse stage carries the heartbeat LFO; the master gain has no LFO
         input, so ramping it to zero really silences the drone */
      var pulse=AC.createGain();pulse.gain.value=0.78;
      var filter=AC.createBiquadFilter();filter.type="lowpass";filter.frequency.value=320;
      var o1=AC.createOscillator();o1.type="triangle";o1.frequency.value=52;
      var o2=AC.createOscillator();o2.type="sawtooth";o2.frequency.value=55.5;
      var o2g=AC.createGain();o2g.gain.value=0.35;
      var lfo=AC.createOscillator();lfo.type="sine";lfo.frequency.value=1.1;
      var lfoGain=AC.createGain();lfoGain.gain.value=0;
      lfo.connect(lfoGain);lfoGain.connect(pulse.gain);
      o1.connect(filter);o2.connect(o2g);o2g.connect(filter);
      filter.connect(pulse);pulse.connect(gain);gain.connect(master(AC));
      o1.start();o2.start();lfo.start();
      amb={gain:gain,pulse:pulse,filter:filter,o1:o1,o2:o2,lfo:lfo,lfoGain:lfoGain};
    }catch(e){amb=null;return}
  }
  var t=AC.currentTime;
  var base=49+lv*17;
  amb.o1.frequency.setTargetAtTime(base,t,0.4);
  amb.o2.frequency.setTargetAtTime(base*1.059+lv*3,t,0.4); /* minor-second dissonance, widening */
  amb.filter.frequency.setTargetAtTime(240+lv*420,t,0.4);
  amb.lfo.frequency.setTargetAtTime(0.85+lv*1.15,t,0.4); /* heartbeat quickens */
  amb.lfoGain.gain.setTargetAtTime(lv*0.22,t,0.4); /* calms as desire falls */
  amb.gain.gain.setTargetAtTime(0.012+lv*0.052,t,0.45);
}
document.addEventListener("visibilitychange",function(){
  if(document.hidden){stopAmbient();stopMusic()}else{if(AC&&!muted){var p=AC.resume();if(p&&p.then)p.then(function(){flushQ();updateAmbient();updateMusic()},function(){})}updateAmbient();updateMusic()}
});
window.addEventListener("pagehide",function(){stopAmbient();stopMusic()});

/* ============ BGM: original procedural loops (no existing songs) ============
   Start / battle: big-beat (heavy breakbeat, distorted bassline, acid synth
   riff, siren/noise stabs), BPM 175*2/3 = 116.7 (熊谷指示2026-12-17).
   2 bars at 116.7 last exactly as long as 3 bars at 175, so the kick phrase
   lines up with the demon DnB when switching (see pending switch in bgmTick).
   Demon: DnB BPM 170 with star-like invincibility arp (adopted others unchanged). Death: quiet sparse loop BPM 72. */
/* Layer BPMs (熊谷指示2026-12-17): normal 116.7, layers 8-9 minus 5,
   layer 10 / stage10.1 minus 5 more and one semitone lower in key. */
var BGM_BPM={title:175*2/3,battle:175*2/3,mid34:175*2/3,mid567:175*2/3-2.5,deep:175*2/3-5,boss:175*2/3-10,demon:170,death:72};
/* 層と背景に連動（熊谷指示2026-12-18）: 1-2=battle(現行), 3-4=mid34(同BPM・似た曲調の新曲),
   5-7=mid567(mid34とdeepの間。暗闇に金がきらめく), 8-9=deep(現行), 10=boss(現行), 10.1=無音。
   全て波形合成・32小節ループ（末尾はmid34=決め, mid567=外し）。 */
var BGM_SEMITONE=Math.pow(2,-1/12); /* boss key = deep key one semitone down */
/* 熊谷指示2026-12-17: every BGM mode is a 32-bar loop (8 bars x 4 sections:
   intro -> main -> break/variation -> climax), not a 4-bar repeat.
   Bar 32 (index 31) carries an ending: "kime" = unison hits + kick fill
   dropping back to bar 1; "hazushi" = kick/bass drop out, swell/noise
   sucking back to bar 1. Battle/demon/title = kime, deep/boss/death = hazushi. */
var BGM_BARS=32, BGM_STEPS=BGM_BARS*16; /* 512 sixteenth steps */
var BGM_ENDING={title:"kime",battle:"kime",mid34:"kime",mid567:"hazushi",deep:"hazushi",boss:"hazushi",demon:"kime",death:"hazushi"};
/* chord roots per section (4 bars each, repeated twice per 8-bar section) */
var BGM_ROOTS_SEC=[[110,87.31,130.81,98],[110,110,87.31,98],
                   [87.31,110,146.83,82.41],[110,87.31,98,82.41]]; /* Am F C G / Am Am F G / F Am Dm E / Am F G E */
var bgm={mode:null,bpm:0,step:0,next:0,timer:null,gain:null,echo:null,noiseBuf:null,notes:0};
var BGM_GAIN=0.35; /* BGM音量: 旧0.5の3割減（熊谷指示2026-12-19）。SEはmaster直結のまま不変 */
function bgmMode(){
  if(muted||typeof S==="undefined"||!S)return null;
  if(S.screen==="death")return "death";
  if(S.screen==="stage101")return null; /* 10.1は無音（熊谷指示2026-12-18） */
  if(S.screen==="battle"&&S.battle&&S.battle.kind==="core101")return null; /* コア戦も無音 */
  if(S.screen==="battle"&&typeof demonActive==="function"&&demonActive())return "demon"; /* 悪魔化170が各層で優先 */
  if(S.screen==="battle"||S.screen==="map"||S.screen==="reward"||S.screen==="altar"){
    var L=(S.run&&S.run.layer)||1;
    return L>=10?"boss":(L>=8?"deep":(L>=5?"mid567":(L>=3?"mid34":"battle")));
  }
  return "title"; /* title / mother / epilogue */
}
function bgmBus(ac){
  /* cache hit check must use .context (AudioNode has no .ctx): with .ctx this
     never matched and every BGM note built a new gain + feedback delay +
     1-second noise buffer, accumulating thousands of live delay lines until
     the audio graph crackled after a few minutes (熊谷報告2026-12-17). */
  if(bgm.gain&&bgm.gain.context===ac)return bgm.gain;
  var g=ac.createGain();g.gain.value=BGM_GAIN;g.connect(master(ac));
  var delay=ac.createDelay(1);delay.delayTime.value=60/(175*2/3)*0.75; /* dotted-8th cave echo */
  var fb=ac.createGain();fb.gain.value=0.34;
  var df=ac.createBiquadFilter();df.type="lowpass";df.frequency.value=2600;
  var wet=ac.createGain();wet.gain.value=0.5;
  delay.connect(df);df.connect(fb);fb.connect(delay);df.connect(wet);wet.connect(g);
  var n=ac.sampleRate,buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=Math.random()*2-1;
  bgm.gain=g;bgm.echo=delay;bgm.noiseBuf=buf;
  return g;
}
/* Shared synth kick: same pitch envelope / click / distortion in the
   big-beat (116.7) and demon DnB (170) modes, so the kick timbre does not
   change across the switch and the groove connects. */
function bKick(ac,t,g){var o=ac.createOscillator(),e=ac.createGain();o.type="sine";
  o.frequency.setValueAtTime(158,t);o.frequency.exponentialRampToValueAtTime(44,t+0.12);
  e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(0.0001,t+0.19);
  var sh=ac.createWaveShaper(),curve=new Float32Array(128);
  for(var i=0;i<128;i++){var x=i/64-1;curve[i]=Math.tanh(2.4*x)}
  sh.curve=curve;o.connect(e);e.connect(sh);sh.connect(bgmBus(ac));o.onended=function(){try{e.disconnect();sh.disconnect()}catch(_){}};o.start(t);o.stop(t+0.22);
  bNoise(ac,t,0.025,g*0.35,"highpass",3200)} /* click transient */
function bNoise(ac,t,dur,g,type,freq){var src=ac.createBufferSource();src.buffer=bgm.noiseBuf;src.loop=true;
  var f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;
  var e=ac.createGain();e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f);f.connect(e);e.connect(bgmBus(ac));src.onended=function(){try{f.disconnect();e.disconnect()}catch(_){}};src.start(t,Math.random());src.stop(t+dur+0.02)}
function bTone(ac,t,f,dur,g,type,echo,slideTo){var o=ac.createOscillator(),e=ac.createGain();o.type=type||"triangle";
  o.frequency.setValueAtTime(f,t);if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,t+dur);
  e.gain.setValueAtTime(0.0001,t);e.gain.exponentialRampToValueAtTime(g,t+0.012);
  e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(e);e.connect(bgmBus(ac));if(echo)e.connect(bgm.echo);o.onended=function(){try{e.disconnect()}catch(_){}};o.start(t);o.stop(t+dur+0.05)}
function bBass(ac,t,f,dur,g,rough){var o=ac.createOscillator(),sub=ac.createOscillator(),e=ac.createGain(),fl=ac.createBiquadFilter();
  o.type="sawtooth";o.frequency.value=f;sub.type="sine";sub.frequency.value=f;
  fl.type="lowpass";fl.Q.value=rough?7:3;
  fl.frequency.setValueAtTime(rough?1400:750,t);fl.frequency.exponentialRampToValueAtTime(180,t+dur);
  e.gain.setValueAtTime(0.0001,t);e.gain.exponentialRampToValueAtTime(g,t+0.015);
  e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  var sg=ac.createGain();sg.gain.value=0.8;
  o.connect(fl);sub.connect(sg);sg.connect(fl);fl.connect(e);e.connect(bgmBus(ac));
  sub.onended=function(){try{fl.disconnect();e.disconnect();sg.disconnect()}catch(_){}};o.start(t);sub.start(t);o.stop(t+dur+0.05);sub.stop(t+dur+0.05)}
/* reverse-swell noise: gain rises then cuts (hazushi ending suck-back) */
function bSwell(ac,t,dur,g,freq){var src=ac.createBufferSource();src.buffer=bgm.noiseBuf;src.loop=true;
  var f=ac.createBiquadFilter();f.type="bandpass";f.Q.value=1.2;
  f.frequency.setValueAtTime(freq*0.5,t);f.frequency.exponentialRampToValueAtTime(freq*2.2,t+dur);
  var e=ac.createGain();e.gain.setValueAtTime(0.0001,t);
  e.gain.exponentialRampToValueAtTime(g,t+dur*0.92);e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f);f.connect(e);e.connect(bgmBus(ac));src.onended=function(){try{f.disconnect();e.disconnect()}catch(_){}};src.start(t,Math.random());src.stop(t+dur+0.02)}
/* unison stab for kime ending: shared kick + snare noise + bass + minor chord */
function bStab(ac,t,root,g){bKick(ac,t,g);
  bNoise(ac,t,0.16,g*0.62,"bandpass",1750);bNoise(ac,t,0.09,g*0.36,"highpass",4200);
  bBass(ac,t,root/2,0.30,g*0.66,true);
  bTone(ac,t,root*4,0.28,g*0.13,"sawtooth",true);
  bTone(ac,t,root*4*1.1892,0.28,g*0.10,"sawtooth",true);
  bTone(ac,t,root*4*1.4983,0.28,g*0.09,"sawtooth",true)}
/* distorted guitar chug for the demon-transformation effect */
function guitarChug(){
  play(function(ac){
    var t0=ac.currentTime+0.02;
    var shaper=ac.createWaveShaper();var curve=new Float32Array(256);
    for(var i=0;i<256;i++){var x=i/128-1;curve[i]=Math.tanh(3.2*x)}
    shaper.curve=curve;
    var fl=ac.createBiquadFilter();fl.type="lowpass";fl.frequency.value=3200;
    var out=ac.createGain();out.gain.value=0.9;
    shaper.connect(fl);fl.connect(out);out.connect(master(ac));
    function chord(t,dur,f0,bend){
      [1,1.5,2].forEach(function(m){ /* power chord A2 E3 A3 */
        var o=ac.createOscillator();o.type="sawtooth";o.frequency.setValueAtTime(f0*m,t);
        if(bend)o.frequency.exponentialRampToValueAtTime(f0*m*1.122,t+dur); /* whole-tone bend up */
        var e=ac.createGain();e.gain.setValueAtTime(0.0001,t);
        e.gain.exponentialRampToValueAtTime(0.11,t+0.008);
        e.gain.exponentialRampToValueAtTime(0.0001,t+dur);
        o.connect(e);e.connect(shaper);o.start(t);o.stop(t+dur+0.05);
      });
      var n=ac.createBufferSource();var nb=ac.createBuffer(1,ac.sampleRate*0.05,ac.sampleRate),nd=nb.getChannelData(0);
      for(var j=0;j<nd.length;j++)nd[j]=(Math.random()*2-1)*(1-j/nd.length);
      n.buffer=nb;var nf=ac.createBiquadFilter();nf.type="bandpass";nf.frequency.value=2400;
      var ne=ac.createGain();ne.gain.value=0.16;n.connect(nf);nf.connect(ne);ne.connect(master(ac));n.start(t);
    }
    chord(t0,0.13,110,false);chord(t0+0.15,0.13,110,false);chord(t0+0.30,0.13,98,false);
    chord(t0+0.45,0.65,110,true); /* long bent chord into the transformation */
  });
}
/* chord roots per bar (2-bar loop x2): Am F C G, catchy and bright */
var BGM_ROOTS=[110,87.31,130.81,98];
var BGM_MEL={0:880,3:659.25,6:783.99,8:659.25,11:587.33,14:523.25,
             16:698.46,19:659.25,22:587.33,24:523.25,27:587.33,30:659.25};
var BGM_MEL_BATTLE={0:880,2:1046.5,3:659.25,6:783.99,8:659.25,10:880,11:587.33,14:523.25,
             16:698.46,18:880,19:659.25,22:587.33,24:523.25,26:659.25,27:587.33,30:783.99};
function bgmStep(ac,mode,step,t){
  var bar32=Math.floor(step/16)%BGM_BARS; /* 0..31 */
  var sec=Math.floor(bar32/8);            /* 0 intro,1 main,2 break,3 climax */
  var bar=bar32%4, s=step%16, pos=step%32;
  var root=BGM_ROOTS_SEC[sec][bar];
  var last=(bar32===BGM_BARS-1), preLast=(bar32===BGM_BARS-2);
  var ending=BGM_ENDING[mode];
  bgm.notes++;
  if(mode==="death"){ /* BPM72 quiet loop, 32 bars, hazushi ending */
    if(last){ /* hazushi: pad/melody drop out, swell + one droplet, then silence */
      if(s===0)bSwell(ac,t,2.6,0.045,700);
      if(s===12)bTone(ac,t,1567.98,0.4,0.016,"sine",true);
      return;
    }
    if(s===0){bTone(ac,t,root*2,1.6,sec===2?0.035:0.05,"triangle",true);
      if(sec!==2)bTone(ac,t,root*3,1.6,0.022,"sine",true);
      if(sec===3)bTone(ac,t,root*2*1.1892,1.8,0.020,"triangle",true)}
    var dm={0:659.25,8:523.25,16:587.33,24:440};
    var dMul=[1,1,0.8909,1.1892][sec]; /* section melody variation */
    if(dm[pos]&&(sec!==2||pos===0))bTone(ac,t,dm[pos]*dMul,0.9,0.055,"triangle",true);
    if(sec>=1&&(pos===4||pos===20))bTone(ac,t,root*4*1.4983,0.7,0.024,"sine",true);
    if(pos===12||pos===28)bTone(ac,t,1567.98,0.35,0.018,"sine",true); /* cave droplet */
    return;
  }
  if(mode==="demon"){ /* BPM170 DnB + star-like invincibility top (熊谷指示2026-12-17 19:58):
       bright galloping square-wave arpeggio, major-key lift, sparkle highs over
       the shared-kick DnB skeleton. Original notes, element transplant only. */
    if(last){ /* kime: rising arp run into unison hits, last 16th silent */
      var run=[523.25,659.25,783.99,1046.5,1318.5,1568,2093,2637,3136,2637,2093,1568,2093,2637];
      if(s<14)bTone(ac,t,run[s],0.10,0.055,"square",true);
      if(s===0||s===6||s===10||s===14)bStab(ac,t,130.81,0.54);
      if(s===12||s===13)bKick(ac,t,0.46);
      if(s<14)bNoise(ac,t,0.03,s%2?0.04:0.08,"highpass",7500);
      return;
    }
    var brk=(sec===2);
    if(s===0||s===10||(sec===3&&s===7))bKick(ac,t,0.5); /* shared kick, head-aligned */
    if(bgm.pending&&step%48>=44&&(s===12||s===14))bKick(ac,t,0.42); /* fill back to big-beat */
    if((s===4||s===12)&&!(brk&&s===12)){bNoise(ac,t,0.14,0.30,"bandpass",1900);bTone(ac,t,196,0.09,0.16,"triangle")}
    if(!brk||s%2===0)bNoise(ac,t,s%4===2?0.05:0.03,s%2?0.05:0.10,"highpass",7500);
    if(sec===3&&s%2===1)bNoise(ac,t,0.04,0.07,"highpass",9000);
    /* major progression I-V-vi-IV (C G Am F), section lifts */
    var starRoots=[130.81,98,110,87.31];
    var sRoot=starRoots[bar]*[1,1,0.8909,1.1892][sec];
    var bassSteps=brk?[0,8]:[0,3,6,8,11,14]; /* gallop bass */
    if(bassSteps.indexOf(s)>=0)bBass(ac,t,sRoot/2,brk?0.5:0.20,0.30,true);
    /* star arp: chord tones climbing every 16th, gallop accents, 2-bar arc */
    var chord=[1,1.2599,1.4983,2,2.5198,2.9966,4,2.9966,2.5198,2,1.4983,1.2599];
    var arc=[0,1,2,3,4,5,6,5,4,3,2,1,2,3,4,5, 6,5,4,3,2,3,4,5,6,5,4,3,4,5,6,5];
    var gallop=(s===0||s===3||s===6||s===8||s===11||s===14);
    if(!brk||gallop){
      var af=sRoot*4*chord[arc[pos]%chord.length];
      bTone(ac,t,af,0.11,gallop?0.062:0.036,"square",true);
      if(gallop)bTone(ac,t,af*2,0.09,0.020,"sine",true); /* sparkle octave */
    }
    if(sec===3&&bar===3&&s===0)bTone(ac,t,1046.5,0.7,0.04,"square",true,2093); /* climax rise */
    return;
  }
  if(mode==="deep"||mode==="boss"){
    /* Layers 8-9: BPM111.7 A-minor eerie. Layer 10/10.1: BPM106.7, semitone
       lower. 32 bars, hazushi ending. Sparse shared kick, drone, bells. */
    var r2=root*(mode==="boss"?BGM_SEMITONE:1);
    var barDur=60/BGM_BPM[mode]*4;
    if(last){ /* hazushi: kick/bass/snare all drop out, swell sucks back to bar 1 */
      if(s===0){bTone(ac,t,r2*2,2.2,0.026,"triangle",true);bSwell(ac,t,barDur*0.94,0.10,520)}
      if(s===8)bTone(ac,t,r2*4*1.4142,1.0,0.034,"sine",true,r2*4*1.4142*0.96);
      return;
    }
    var fillD=bgm.pending&&(pos>=28);
    var thin=(sec===2)||preLast; /* break section + bar 31 thin out before hazushi */
    if(s===0||(s===10&&!thin))bKick(ac,t,s===0?0.50:0.44);
    if(fillD&&(pos===28||pos===30||pos===31))bKick(ac,t,0.40);
    if(s===8&&!thin){bNoise(ac,t,0.30,0.20,"bandpass",1400);bTone(ac,t,174.61*(mode==="boss"?BGM_SEMITONE:1),0.16,0.14,"triangle")}
    if(s%8===6&&sec>=1)bNoise(ac,t,0.05,0.06,"highpass",7000);
    if(s===0){ /* low drone + minor pad, voicing widens by section */
      bBass(ac,t,r2/2,2.2,thin?0.22:0.30,true);
      bTone(ac,t,r2*2,2.0,0.030,"triangle",true);
      if(sec!==0)bTone(ac,t,r2*2*1.1892,2.0,0.024,"triangle",true);
      if(sec>=2)bTone(ac,t,r2*2*1.4983,2.0,0.020,"triangle",true);
      if(sec===3)bTone(ac,t,r2*4*1.0595,1.6,0.014,"sine",true); /* minor-2nd shimmer */
    }
    if((s===6||s===14)&&!thin)bBass(ac,t,r2/2*(s===14?1.0595:1),0.5,0.22,true); /* semitone creep */
    var bell={3:1.4142,11:1.0595,19:1.4142,27:2.3784}; /* tritone / minor 2nd bells */
    var bellMul=[1,1.1892,0.8909,1.4142][sec];
    if(bell[pos]&&(sec!==0||pos===3))bTone(ac,t,r2*4*bell[pos]*bellMul,0.9,0.040,"sine",true,r2*4*bell[pos]*bellMul*0.97);
    if(sec===3&&(pos===7||pos===23))bTone(ac,t,r2*8*1.0595,0.6,0.022,"sine",true); /* climax high bells */
    if(pos===24)bNoise(ac,t,0.7,0.07,"bandpass",600); /* reverse-swell-ish noise */
    return;
  }
  if(mode==="mid34"){
    /* Layers 3-4: same BPM 116.7 and big-beat skeleton as layers 1-2, but a
       new original riff/bassline (darker, wood-and-paper market at dusk).
       32 bars, kime ending. All waveform synthesis, no existing songs. */
    if(last){ /* kime: unison hits + kick fill + falling riff, silent last 16th */
      if(s===0||s===6||s===10||s===14)bStab(ac,t,98,0.56);
      if(s===12||s===13)bKick(ac,t,0.44);
      if(s===14)bTone(ac,t,1046.5,0.5,0.042,"sawtooth",true,523.25);
      if(s<14)bNoise(ac,t,0.028,s%2?0.035:0.065,"highpass",8000);
      return;
    }
    var fill34=bgm.pending&&(pos>=28);
    var brk34=(sec===2), intro34=(sec===0);
    if(s===0||s===7||s===10||(s===14&&!brk34))bKick(ac,t,s===0?0.50:0.44);
    if(fill34&&(pos===28||pos===30||pos===31))bKick(ac,t,0.40);
    if((s===4||s===12)&&!(brk34&&s===12)){
      bNoise(ac,t,0.16,0.32,"bandpass",1650);bNoise(ac,t,0.09,0.18,"highpass",4000);
      bTone(ac,t,174.61,0.10,0.18,"triangle")}
    if(!brk34)bNoise(ac,t,0.028,s%2?0.04:0.07,"highpass",8000);
    else if(s%4===2)bNoise(ac,t,0.05,0.085,"highpass",7600);
    if(sec===3&&s%2===1)bNoise(ac,t,0.04,0.055,"highpass",9000);
    if(s===3||s===11)bNoise(ac,t,0.06,0.11,"highpass",6200); /* open hat, shifted vs 1-2 */
    var bass34=brk34?{0:1,10:1.1892}:(sec===3?{0:1,3:1.1892,6:1,8:1,10:1.4983,14:1.1892}:{0:1,3:1.1892,6:1,8:1,11:1.4983,14:1.1892});
    if(bass34[s])bBass(ac,t,root/2*bass34[s],brk34?0.55:0.25,0.32,true);
    var riff34={0:392,3:440,6:523.25,8:440,11:659.25,14:587.33,
                16:349.23,19:440,22:523.25,24:659.25,27:587.33,30:440};
    var m34=[0.5,1,0.8909,1.1892][sec];
    if(riff34[pos]&&!brk34&&(!intro34||pos%8===0))
      bTone(ac,t,riff34[pos]*m34,0.18,intro34?0.045:0.066,"sawtooth",true,riff34[pos]*m34*0.94);
    if(brk34&&s===0)bTone(ac,t,root*2*1.1892,1.4,0.032,"triangle",true);
    if(bar===1&&s===0&&sec>=1)bTone(ac,t,523.25,0.8,0.04,"sawtooth",true,1046.5); /* siren rise, other bar */
    if(bar===3&&s===12&&sec!==2)bNoise(ac,t,0.38,0.09,"bandpass",850);
    if(s===0)bTone(ac,t,root*4*1.1892,0.9,0.014,"triangle",false);
    return;
  }
  if(mode==="mid567"){
    /* Layers 5-7: between mid34 and deep. BPM 114.2, sparse kick/snare and
       dark drone/pad (deep side) with gold-sparkle high sine arpeggio over
       the darkness (classroom/kitchen, ritual, gold glinting in the dark).
       32 bars, hazushi ending. All waveform synthesis. */
    var barDur5=60/BGM_BPM[mode]*4;
    if(last){ /* hazushi: drums/bass drop out, swell + last gold sparkle */
      if(s===0){bTone(ac,t,root*2,2.2,0.024,"triangle",true);bSwell(ac,t,barDur5*0.94,0.09,640)}
      if(s===8)bTone(ac,t,2637,0.9,0.030,"sine",true,2093);
      if(s===12)bTone(ac,t,3136,0.5,0.018,"sine",true);
      return;
    }
    var fill5=bgm.pending&&(pos>=28);
    var thin5=(sec===2)||preLast;
    if(s===0||(s===10&&!thin5)||(sec===3&&s===7))bKick(ac,t,s===0?0.50:0.43);
    if(fill5&&(pos===28||pos===30||pos===31))bKick(ac,t,0.40);
    if(s===8&&!thin5){bNoise(ac,t,0.26,0.24,"bandpass",1500);bNoise(ac,t,0.08,0.12,"highpass",4200);
      bTone(ac,t,185,0.12,0.15,"triangle")}
    if(!thin5&&s%4===2)bNoise(ac,t,0.04,0.06,"highpass",8200); /* sparse gold-dust hats */
    if(sec===3&&s%2===1)bNoise(ac,t,0.03,0.04,"highpass",9500);
    if(s===0){ /* dark drone + minor pad */
      bBass(ac,t,root/2,2.0,thin5?0.22:0.29,true);
      bTone(ac,t,root*2,1.9,0.028,"triangle",true);
      if(sec>=1)bTone(ac,t,root*2*1.1892,1.9,0.022,"triangle",true);
      if(sec>=2)bTone(ac,t,root*2*1.4983,1.9,0.018,"triangle",true);
    }
    if((s===6||s===14)&&!thin5)bBass(ac,t,root/2*(s===14?1.1892:1),0.45,0.21,true);
    /* gold sparkle: deterministic high pentatonic glints, denser by section */
    var gold={2:1568,5:2093,9:1760,13:2637,18:2093,21:1568,25:3136,29:1760};
    var goldMul=[1,1,0.8909,1.1892][sec];
    if(gold[pos]&&(sec>=1||pos===9||pos===25)&&!(thin5&&pos%2===1)){
      bTone(ac,t,gold[pos]*goldMul,0.55,sec===3?0.040:0.032,"sine",true);
      bTone(ac,t,gold[pos]*goldMul*2,0.35,0.012,"sine",true); /* glint octave */
    }
    if(sec===3&&(pos===7||pos===23))bTone(ac,t,3520,0.5,0.018,"sine",true);
    if(pos===24&&sec>=1)bNoise(ac,t,0.6,0.05,"bandpass",700);
    return;
  }
  /* big-beat BPM116.7 (=175*2/3), 32 bars, kime ending. Kick accents on
     steps 0 and 10 shared with demon DnB; 32 steps here = 48 steps at 175. */
  var battle=(mode==="battle");
  if(last){ /* kime: unison hits + kick fill + siren drop, silent last 16th */
    if(s===0||s===6||s===10||s===14)bStab(ac,t,110,0.58);
    if(s===12||s===13)bKick(ac,t,0.46);
    if(s===14)bTone(ac,t,1174.66,0.5,0.045,"sawtooth",true,587.33); /* siren fall into bar 1 */
    if(s<14&&battle)bNoise(ac,t,0.028,s%2?0.04:0.07,"highpass",8200);
    return;
  }
  var fill=bgm.pending&&(pos>=28); /* bridge fill into the mode switch */
  var brkB=(sec===2), intro=(sec===0);
  if(s===0||s===7||s===10||(battle&&s===14&&!brkB))bKick(ac,t,s===0?0.52:0.46);
  if(fill&&(pos===28||pos===30||pos===31))bKick(ac,t,0.40);
  if((s===4||s===12)&&!(brkB&&s===12)){ /* heavy snare: noise + body tone */
    bNoise(ac,t,0.17,0.34,"bandpass",1750);bNoise(ac,t,0.10,0.20,"highpass",4200);
    bTone(ac,t,185,0.10,0.20,"triangle")}
  if(battle&&!brkB)bNoise(ac,t,0.028,s%2?0.045:0.075,"highpass",8200); /* shaker 16ths */
  else if(s%4===2)bNoise(ac,t,0.05,0.09,"highpass",7800);
  if(sec===3&&s%2===1)bNoise(ac,t,0.04,0.06,"highpass",9200); /* climax extra hats */
  if(s===2||s===6||s===14)bNoise(ac,t,0.06,0.13,"highpass",6500); /* open hat offbeats */
  /* distorted bassline: syncopated root, pattern varies by section */
  var bassMap=brkB?{0:1,8:1,11:1.5}:(sec===3?{0:1,3:1,6:2,8:1,10:1.5,11:1.5,14:2}:{0:1,3:1,6:2,8:1,11:1.5,14:2});
  if(bassMap[s])bBass(ac,t,root/2*bassMap[s],brkB?0.55:0.26,battle?0.34:0.28,true);
  /* acid synth riff: saw with slides, transposed/varied by section */
  var acid={0:440,2:440,5:523.25,7:440,10:659.25,12:587.33,14:523.25,
            16:440,18:440,21:392,23:440,26:783.99,28:659.25,30:587.33};
  var aMul=[0.5,1,0.8909,1.1892][sec];
  if(acid[pos]&&!brkB&&(battle||pos%4===0)&&(!intro||pos%8===0))
    bTone(ac,t,acid[pos]*aMul,0.17,intro?0.05:0.070,"sawtooth",true,acid[pos]*aMul*0.94);
  if(brkB&&s===0)bTone(ac,t,root*2,1.4,0.035,"triangle",true); /* break pad */
  if(bar===2&&s===0&&sec>=1)bTone(ac,t,587.33,0.85,0.045,"sawtooth",true,1174.66); /* siren rise */
  if(bar===3&&s===12&&sec!==2)bNoise(ac,t,0.4,0.10,"bandpass",900); /* noise stab */
  if(s===0)bTone(ac,t,root*4,0.9,0.016,"triangle",false);
}
function bgmTick(){
  if(!AC||AC.state!=="running"||!bgm.mode)return;
  /* big-beat <-> demon switch waits for the next 2-bar phrase head (not the
     32-bar loop head) so switching never waits more than 2 bars (demon side
     3 bars): 32 steps at 116.7 = 48 steps at 175, same duration, heads align. */
  if(bgm.pending){
    var boundary=(bgm.mode==="demon")?48:32;
    if(bgm.step%boundary===0&&bgm.step!==bgm.pendingFrom){
      bgm.mode=bgm.pending;bgm.bpm=BGM_BPM[bgm.mode];bgm.step=0;bgm.pending=null;
      if(bgm.echo)bgm.echo.delayTime.setTargetAtTime(60/bgm.bpm*0.75,AC.currentTime,0.1);
    }
  }
  var spb=60/bgm.bpm/4;
  if(bgm.next<AC.currentTime-0.25)bgm.next=AC.currentTime+0.06; /* tab was asleep */
  while(bgm.next<AC.currentTime+0.14){
    try{bgmStep(AC,bgm.mode,bgm.step,bgm.next)}catch(e){}
    bgm.step=(bgm.step+1)%BGM_STEPS; /* 32-bar loop */bgm.next+=spb;
  }
}
function stopMusic(){
  if(bgm.timer){clearInterval(bgm.timer);bgm.timer=null}
  bgm.mode=null;bgm.bpm=0;bgm.pending=null;
  /* 先行スケジュール済み（最大0.14秒）の音とエコーも切る。10.1無音のため */
  if(bgm.gain&&AC)bgm.gain.gain.setTargetAtTime(0,AC.currentTime,0.02);
}
function updateMusic(){
  var mode=bgmMode();
  if(!mode||!AC||AC.state!=="running"){if(!mode)stopMusic();return}
  if(mode!==bgm.mode){
    var bigbeat=function(m){return m==="title"||m==="battle"||m==="mid34"||m==="mid567"||m==="deep"||m==="boss"};
    if((bigbeat(bgm.mode)&&mode==="demon")||(bgm.mode==="demon"&&bigbeat(mode))){
      /* queue the switch at the next phrase head; kick fill bridges it */
      if(bgm.pending!==mode){bgm.pending=mode;bgm.pendingFrom=bgm.step}
    }else{
      bgm.pending=null;
      var keepStep=(bgm.bpm===BGM_BPM[mode]); /* title<->battle both 116.7: keep the groove */
      bgm.mode=mode;bgm.bpm=BGM_BPM[mode];
      if(!keepStep)bgm.step=0;
      bgm.next=AC.currentTime+0.06;
      if(bgm.echo)bgm.echo.delayTime.setTargetAtTime(60/bgm.bpm*0.75,AC.currentTime,0.1);
    }
  }else bgm.pending=null;
  if(bgm.gain)bgm.gain.gain.setTargetAtTime(BGM_GAIN,AC.currentTime,0.05);
  if(!bgm.timer)bgm.timer=setInterval(bgmTick,27);
  bgmTick();
}
