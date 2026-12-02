'use strict';
const $ = id=>document.getElementById(id);
const screen=$('screen'), progress=$('progress'), foot=$('footStep');
let stage=0, picked=null, clues=new Set(), cultureChoice=null, opened=false;
let options={mode:'live',answerA:'bamboo',answerB:'metal',skipVideo:false,mute:false};
let audioData={A:null,B:null}; const audioEl={A:new Audio(),B:new Audio()};
try{const stored=JSON.parse(localStorage.getItem('saisiyat-options')||'{}');options={...options,...stored};}catch(e){}
// Do not confuse synthetic sounds or unverified recordings with actual Saisiyat ceremonial instruments.
function save(){try{localStorage.setItem('saisiyat-options',JSON.stringify(options));}catch(e){}}
function btn(txt,fun,kind='primary'){return `<button class="${kind}" data-action="${fun}">${txt}</button>`;}
function panel(content,hero=false){screen.innerHTML=`<div class="screen-content"><article class="panel ${hero?'hero':''}">${content}</article></div>`;}
function updateProgress(){progress.setAttribute('aria-valuenow',String(stage));progress.firstElementChild.style.width=`${stage*20}%`;foot.textContent=['歡迎參加','文化故事','任務一：聲音偵探','任務二：實物尋寶','任務三：文化解謎','過關獎勵'][stage];}
function render(){stopAll();updateProgress(); if(stage===0)return home(); if(stage===1)return intro(); if(stage===2)return sound(); if(stage===3)return inspect(); if(stage===4)return culture();return reward();}
function home(){panel(`<span class="eyebrow">3 分鐘文化探險</span><h1>叮叮噹！<br>賽夏族聲音探險家</h1><p class="lead">聽神祕聲音、找出實物線索、解開文化祕密。完成挑戰後，就能<strong>蓋闖關章、領取小禮物！</strong></p><div class="line"><span class="pill">👂 聽聲音</span><span class="pill">🔎 找線索</span><span class="pill">✨ 解祕密</span></div><div class="actions">${btn('▶ 開始探險','start')}<span class="muted">適合國小一至六年級・可由關主協助</span></div>`,true);}
function intro(showCard = options.skipVideo) {
  if (showCard) {
    panel(`<div class="eyebrow">文化故事｜第一步</div><h2>賽夏族與神祕的臀鈴</h2><div class="grid2"><div><div class="illustration" aria-hidden="true"><div class="tube"></div><div class="tube"></div><div class="tube"></div></div><p class="right fine">竹管發聲構造示意（非祭儀原件）</p></div><div><p class="lead">賽夏族有重要的傳統祭典<strong>巴斯達隘（矮靈祭）</strong>。<strong>臀鈴</strong>是祭儀使用的器物，會隨著歌舞動作發出聲響。</p><p>臀鈴可見<strong>竹管</strong>與<strong>金屬管</strong>等材質。接著用耳朵找找看，它們的聲音有什麼不同！</p></div></div><div class="actions">${btn('我準備好了 →','toSound')}</div>`);
    return;
  }

  panel(`<div class="eyebrow">文化影片｜約 40 秒</div>
    <h2>先認識賽夏族和臀鈴</h2>
    <div class="video-wrap"><video id="introVideo" controls playsinline preload="metadata" ${options.mute ? 'muted' : ''}></video></div>
    <p id="videoNote" class="muted fine">${options.mute ? '目前為靜音模式。可點擊播放，或閱讀文化圖卡。' : '影片結束後會自動進入下一關。'}</p>
    <div class="actions">
      ${btn('閱讀文化圖卡', 'showCultureCard', 'secondary')}
      ${btn('略過影片，開始聲音挑戰 →', 'toSound', 'secondary')}
    </div>`);

  const video = $('introVideo');
  const note = $('videoNote');
  video.addEventListener('ended', () => {
    if (stage === 1) go(2);
  }, { once: true });
  video.addEventListener('error', () => {
    note.textContent = '影片目前無法播放，可改讀文化圖卡後繼續闖關。';
  }, { once: true });
  video.src = 'assets/intro.mp4';
  if (!options.mute) video.play().catch(() => {});
}
function sound() {
  const canPlay = options.mode === 'recorded' && !options.mute && audioData.A && audioData.B;
  const listening = canPlay
    ? `<div class="grid2">
        <button class="tile" data-action="playA"><span class="emoji">🔊</span><strong>播放聲音 A</strong></button>
        <button class="tile" data-action="playB"><span class="emoji">🔊</span><strong>播放聲音 B</strong></button>
      </div>`
    : '<div class="hint">🎵 請關主先用兩件教學臀鈴示範聲音 A、B（依關主設定的 A／B 對應）。</div>';
  panel(`<div class="eyebrow">MISSION 01｜約 25 秒</div>
    <h2>👂 聲音偵探：哪個是竹管臀鈴？</h2>
    <p class="lead">先聽聲音 A 和聲音 B，再點選你的猜測。答案將在觀察實物時揭曉！</p>
    ${listening}
    <h3 style="margin-top:20px">哪一個聲音是竹管臀鈴？</h3>
    <div class="grid2">
      <button data-action="guessA" class="tile ${picked === 'A' ? 'selected' : ''}" aria-pressed="${picked === 'A'}"><span class="emoji">🅰️</span><strong>聲音 A</strong></button>
      <button data-action="guessB" class="tile ${picked === 'B' ? 'selected' : ''}" aria-pressed="${picked === 'B'}"><span class="emoji">🅱️</span><strong>聲音 B</strong></button>
    </div>
    ${picked ? `<div class="hint">你的猜測是「聲音 ${picked}」。請到下一關，觀察實物驗證答案。</div>
    <div class="actions">${btn('🔎 前往實物尋寶 →', 'toInspect')}</div>` : ''}
    <div class="note">文化學習重點是聽覺觀察與實物驗證；猜錯也能繼續闖關。</div>`);
}
function inspect(){const items=[['材質','找出哪一件使用竹管、哪一件使用金屬管'],['結構','觀察管子如何懸掛、排列'],['發聲','指出哪些部位相互碰撞會發聲']];const all=clues.size===3;const bamboo=options.answerA==='bamboo'?'A':'B';panel(`<div class="eyebrow">MISSION 02｜約 35 秒</div><h2>🔎 實物尋寶：找出 3 個線索</h2><p class="muted">看一看桌上的竹管與金屬臀鈴，找到線索就點一下。關主可以幫忙確認。</p><div class="track">${items.map((x,i)=>`<span class="${clues.has(i)?'on':''}"></span>`).join('')}</div><div class="grid3">${items.map(([title,desc],i)=>`<button class="check-task ${clues.has(i)?'done':''}" data-action="clue${i}"><span class="tick">${clues.has(i)?'✅':'◯'}</span><span><strong>${title}</strong><small style="display:block;font-weight:500;margin-top:4px">${desc}</small></span></button>`).join('')}</div>${all?`<div class="hint" style="margin-top:14px">🎉 線索找齊了！剛才的聲音 ${bamboo} 是<strong>竹管臀鈴</strong>；另一段是<strong>金屬臀鈴</strong>。${picked===bamboo?'你的猜測正確！':'即使猜錯也沒關係，觀察就是學習！'}</div><div class="actions">${btn('解開最後的文化祕密 →','toCulture')}</div>`:`<div class="note">請以現場實物為準；不同臀鈴的外觀與結構可能不同，請不要強行移動或拆卸器物。</div>`}`);}
function culture(){const correct=cultureChoice==='festival';panel(`<div class="eyebrow">MISSION 03｜約 30 秒</div><h2>✨ 解開臀鈴的文化祕密</h2><p class="lead">臀鈴主要與賽夏族哪一項傳統文化活動有關？</p><div class="grid2"><button data-action="chooseFestival" class="scene-card ${cultureChoice==='festival'?'good':''}"><div class="scene-graphic"><span role="img" aria-label="人物、樂音、文化活動示意">👥 ♪</span></div><strong>賽夏族巴斯達隘（矮靈祭）</strong></button><button data-action="chooseSports" class="scene-card ${cultureChoice==='sports'?'bad':''}"><div class="scene-graphic alt"><span role="img" aria-label="運動會示意">🏃 🏅</span></div><strong>學校運動會</strong></button></div>${cultureChoice?`<div class="hint ${correct?'':'error'}" style="margin-top:15px">${correct?'✅ 答對了！臀鈴是賽夏族巴斯達隘（矮靈祭）的重要祭儀器物，具有文化意義。':'再試一次！想想賽夏族的重要傳統祭典。'}</div>`:''}${correct?`<div class="actions">${btn('🎁 解鎖過關獎勵 →','toReward')}</div>`:''}<div class="note">畫面是一般情境示意，並非正式祭儀影像；祭儀歌舞與器物使用須尊重賽夏族文化規範。</div>`);}
function reward(){panel(`<div class="eyebrow">ALL MISSIONS COMPLETE</div><div class="medals"><div class="medal" title="聲音偵探">👂</div><div class="medal" title="實物尋寶">🔎</div><div class="medal" title="文化解謎">✦</div></div><h1 style="text-align:center;margin:15px 0">恭喜闖關成功！</h1><div class="reward-text">你已成為賽夏族聲音探險家！</div><button class="gift" data-action="openGift" aria-label="開啟獎勵"><span class="emoji">${opened?'🎉':'🎁'}</span><strong style="font-size:clamp(21px,3vw,30px)">${opened?'① 請關主蓋闖關章　② 領取小禮物':'點一下，解鎖闖關獎勵'}</strong><small>${opened?'穿戴教學臀鈴為自願體驗，不影響過關。':'完成三個任務就可以領取獎勵！'}</small></button><div class="actions">${btn('↻ 下一組重新開始','reset','secondary')}</div><p class="muted fine">提醒關主：先蓋章，再發每人一份小禮物。視人潮與教具規範安排彈性穿戴體驗。</p>`);}
function go(n){stage=n;render();window.scrollTo?.(0,0)}
function stopAll(){Object.values(audioEl).forEach(a=>{a.pause();a.currentTime=0});const v=$('introVideo');if(v){v.pause()}}
function reset(){picked=null;clues=new Set();cultureChoice=null;opened=false;go(0)}
function playSound(key) {
  const audio = audioEl[key];
  if (!audioData[key]) return;
  stopAll();
  audio.src = audioData[key];
  audio.play().catch(error => {
    if (error.name !== 'AbortError') {
      alert('音檔無法播放，請檢查檔案格式或改用關主現場示範。');
    }
  });
}
const actions={start:()=>go(1),showCultureCard:()=>{stopAll();intro(true)},toSound:()=>go(2),guessA:()=>{picked='A';render()},guessB:()=>{picked='B';render()},playA:()=>playSound('A'),playB:()=>playSound('B'),toInspect:()=>go(3),toCulture:()=>go(4),chooseFestival:()=>{cultureChoice='festival';render()},chooseSports:()=>{cultureChoice='sports';render()},toReward:()=>go(5),openGift:()=>{opened=true;render()},reset};
for(let i=0;i<3;i++)actions['clue'+i]=()=>{clues.has(i)?clues.delete(i):clues.add(i);render()};
screen.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b&&actions[b.dataset.action])actions[b.dataset.action]()});
$('restartBtn').addEventListener('click',()=>{if(stage===0||confirm('要清除目前這組的闖關進度並重新開始嗎？'))reset()});
function syncForm(){ $('audioMode').value=options.mode; $('answerA').value=options.answerA;$('answerB').value=options.answerB;$('skipVideo').checked=options.skipVideo;$('muteAudio').checked=options.mute;audioStatus()}
function audioStatus() {
  const mode = $('audioMode').value;
  const state = `音檔：A ${audioData.A ? '已匯入' : '未匯入'}、B ${audioData.B ? '已匯入' : '未匯入'}。`;
  $('audioState').textContent = state + (mode === 'live'
    ? '已選擇現場示範。'
    : '錄音播放需要兩段音檔，且須關閉靜音。');
}
$('settingsBtn').onclick=()=>{syncForm();$('settingsDialog').showModal()};
$('answerA').onchange=()=>{ $('answerB').value=$('answerA').value==='bamboo'?'metal':'bamboo'};
$('answerB').onchange=()=>{ $('answerA').value=$('answerB').value==='bamboo'?'metal':'bamboo'};
$('audioMode').onchange=audioStatus;
function refreshAudio() {
  audioStatus();
  if (stage === 2) render();
}
for (const key of ['A', 'B']) {
  $('audioFile' + key).addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    if (audioData[key]) URL.revokeObjectURL(audioData[key]);
    audioData[key] = URL.createObjectURL(file);
    refreshAudio();
  });
}
$('clearAudio').onclick = () => {
  for (const key of ['A', 'B']) {
    if (audioData[key]) URL.revokeObjectURL(audioData[key]);
    audioData[key] = null;
    $('audioFile' + key).value = '';
  }
  refreshAudio();
};
$('saveSettings').addEventListener('click',e=>{const a=$('answerA').value,b=$('answerB').value;if(a===b){e.preventDefault();alert('A 與 B 應對應不同材質。');return}options={mode:$('audioMode').value,answerA:a,answerB:b,skipVideo:$('skipVideo').checked,mute:$('muteAudio').checked};save();render()});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(error => {
    console.warn('離線快取設定失敗', error);
  });
}
render();
