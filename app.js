'use strict';

const $ = id => document.getElementById(id);
const screen = $('screen');
const progress = $('progress');
const badges = document.querySelector('.quest-badges');
const materials = { bamboo: '竹管', metal: '金屬管' };
const soundQuestions = [
  { title: '第一題', key: 'A', answer: 'bamboo' },
  { title: '第二題', key: 'B', answer: 'metal' },
];
const huntQuestions = [
  { title: '找材質' },
  { title: '找構造', prompt: '掛著竹管的珠串是從哪裡垂下來的？請點一下接在布帶上的位置。', region: 'hangers',
    hint: '沿著珠串往上看，找紅白布帶的下緣。', success: '找到了！珠串從紅白布帶的下緣垂下來。' },
  { title: '找發聲位置', prompt: '晃動時，圖上哪裡會互相碰到、發出聲音？請點一下。', region: 'tubes',
    hint: '再看看，哪幾根管子離得最近？', success: '答對了！找到發聲線索！圖中的管子晃動時會互相碰到。' },
  { title: '找裝飾' },
];
const photos = {
  full: ['bell-bamboo.jpg', 800, 1092],
  parts: ['bell-bamboo-parts.jpg', 900, 690],
  metal: ['bell-metal.jpg', 900, 690],
  detail: ['bell-decoration.jpg', 780, 720],
};
const parts = [
  { key: 'band', label: '上方的紅白織紋布帶', bounds: [20, 1, 65, 11] },
  { key: 'hangers', label: '紅白布帶下緣與珠串的交接處', bounds: [19, 12, 67, 16] },
  { key: 'beads', label: '中段的珠串', bounds: [18, 28, 68, 28] },
  { key: 'tubes', label: '下方相鄰的竹管', bounds: [4, 57, 94, 41] },
];
const decorations = [
  { key: 'mirror', label: '小鏡子', words: ['亮亮的', '有弧形'], bounds: [42, 1, 20, 21] },
  { key: 'beads', label: '彩色珠飾', words: ['好多顏色', '排成一串'], bounds: [14, 22, 66, 48] },
  { key: 'pattern', label: '布上的織紋', words: ['形狀重複', '有好幾種顏色'], bounds: [16, 72, 67, 27] },
];
const celebration = new Audio('assets/sound-clear.mp3');
const correctSound = new Audio('assets/answer-correct.mp3');
for (const audio of [celebration, correctSound]) audio.preload = 'none';
const recording = new Audio();
const audioData = { A: null, B: null };
const matchedMaterials = new Set();

let stage = 0;
let soundStep = 0;
let soundAnswer = '';
let readyForSound = false;
let huntStep = 0;
let huntSolved = false;
let huntFeedback = '';
let huntWrong = false;
let tapPoint = null;
let decorationChoice = '';
let observation = '';
let recordingStarted = false;
let recordingFailed = false;
let cultureChoice = '';
let opened = false;
let options = { mode: 'live', skipVideo: false, mute: false, effects: true };

try {
  const stored = JSON.parse(localStorage.getItem('saisiyat-options') || '{}');
  options = { mode: stored?.mode === 'recorded' ? 'recorded' : 'live',
    skipVideo: stored?.skipVideo === true, mute: stored?.mute === true, effects: stored?.effects !== false };
} catch {}

function btn(label, action, kind = 'primary') {
  return `<button type="button" class="${kind}" data-action="${action}">${label}</button>`;
}

function panel(content, hero = false) {
  screen.innerHTML = `<div class="screen-content"><article class="panel${hero ? ' hero' : ''}">${content}</article></div>`;
}

function updateProgress() {
  progress.setAttribute('aria-valuenow', String(stage));
  progress.firstElementChild.style.width = `${stage * 20}%`;
  $('footStep').textContent = ['歡迎參加', '文化故事', '聲音偵探', '臀鈴尋寶', '文化解謎', '過關獎勵'][stage];
  badges.hidden = stage === 0;
  const earned = [stage > 2 || (soundStep === 1 && soundAnswer === 'metal'),
    stage > 3 || (huntStep === huntQuestions.length - 1 && huntSolved), cultureChoice === 'festival' || stage === 5];
  badges.querySelectorAll('[data-badge]').forEach((badge, index) => {
    badge.classList.toggle('earned', earned[index]);
    badge.querySelector('.badge-status').textContent = earned[index] ? '已取得' : '未取得';
  });
}

function render(focus = '') {
  stopMedia();
  updateProgress();
  [home, intro, sound, hunt, culture, reward][stage]();
  if (focus) {
    const target = screen.querySelector(focus);
    if (target && !target.matches('button')) target.setAttribute('tabindex', '-1');
    target?.focus({ preventScroll: true });
    if (focus !== 'h1, h2') target?.scrollIntoView({ block: 'nearest' });
  }
}

function go(next) {
  stage = next;
  render('h1, h2');
  window.scrollTo(0, 0);
}

function home() {
  panel(`<span class="eyebrow">文化探險</span>
    <h1>叮叮噹！<br>賽夏族聲音探險家</h1>
    <p class="lead">一起認識臀鈴，動手試一試，再用耳朵猜聲音、在照片上找線索。</p>
    <div class="line"><span class="pill">👂 聽聲音</span><span class="pill">🔎 找線索</span><span class="pill">✨ 解祕密</span></div>
    <div class="actions">${btn('▶ 開始探險', 'start')}</div>`, true);
}

function intro(showCard = options.skipVideo) {
  if (showCard) {
    panel(`<p class="eyebrow">文化故事</p><h2>賽夏族與臀鈴</h2>
      <div class="grid2 culture-story">${photo('full', '有圓鏡、紅白織紋、珠串和竹管的臀鈴')}
      <div><p class="lead"><strong>臀鈴</strong>（katapa:ngasan）是賽夏族<strong>巴斯達隘（矮靈祭）</strong>使用的重要器物。祭典時，族人用雙肩背起臀鈴，再用繩子固定在腰間。</p>
      <p>以前會用藤皮串起竹管和薏苡果實，後來也有人用銅管等金屬管。仔細看，布面上還可以有小鏡子、珠飾和織紋。</p>
      <p>舞步一動，管子碰在一起就會發出聲音，幫族人跟著節奏舞動，也寄託祈求平安的心願。</p></div></div>
      <div class="actions">${btn('我準備好了 →', 'toSound')}</div>`);
    return;
  }

  panel(`<span class="eyebrow">文化影片｜約 1 分鐘</span>
    <h2>先認識賽夏族和臀鈴</h2>
    <div class="video-wrap"><video id="introVideo" controls playsinline preload="metadata" ${options.mute ? 'muted' : ''}></video></div>
    <p id="videoNote" class="muted fine">${options.mute ? '目前為靜音模式，可以跟著影片字幕看。' : '影片結束後會自動進入下一關。'}</p>
    <div class="actions">${btn('閱讀文化圖卡', 'showCultureCard', 'secondary')}
      ${btn('略過影片，開始聲音挑戰 →', 'toSound', 'secondary')}</div>`);

  const video = $('introVideo');
  video.addEventListener('ended', () => {
    if (stage === 1) go(2);
  }, { once: true });
  video.addEventListener('error', () => {
    $('videoNote').textContent = '影片目前無法播放，可改讀文化圖卡後繼續闖關。';
  }, { once: true });
  if (options.mute) {
    video.addEventListener('volumechange', () => {
      if (!video.muted) video.muted = true;
    });
  }
  video.src = 'assets/intro.mp4';
  video.play().catch(() => {});
}

function canPlayRecordings() {
  return options.mode === 'recorded' && !options.mute && audioData.A && audioData.B && !recordingFailed;
}

function sparks() {
  return '<span class="sparks" aria-hidden="true"><span>✦</span><span>★</span><span>✦</span></span>';
}

function celebrate(target, full = false) {
  screen.querySelector(target)?.classList.add('answer-pop');
  screen.insertAdjacentHTML('beforeend', `<div class="answer-celebration" aria-hidden="true">
    <div class="celebration-card"><span class="celebration-stars"><span>✦</span><span>★</span><span>✦</span></span>
      <strong>${full ? '聲音偵探過關！' : '答對了！'}</strong></div></div>`);
  if (!options.mute && options.effects) {
    (full ? celebration : correctSound).play().catch(() => {});
  }
}

function sound() {
  if (!readyForSound) {
    panel(`<div class="eyebrow">👂 聲音偵探</div><h2>先試搖臀鈴</h2>
      <p class="lead">跟著關主輪流輕搖教學用臀鈴，每人試一次。聽聽看，哪裡發出了聲音？</p>
      <div class="actions">${btn('我試過了，開始答題 →', 'beginSound')}</div>`);
    return;
  }
  const question = soundQuestions[soundStep];
  const correct = soundAnswer === question.answer;
  const last = soundStep === 1;
  const recorded = canPlayRecordings();
  const choice = material => `<button type="button" data-action="answerSound" data-material="${material}"
    class="tile answer-tile${soundAnswer === material ? (correct ? ' correct' : ' wrong') : ''}"
    ${correct || (recorded && !recordingStarted) ? 'disabled' : ''}><span class="tube-sample ${material}" aria-hidden="true"></span><strong>${materials[material]}</strong></button>`;
  panel(`<div class="eyebrow">👂 聲音偵探</div>
    <div class="question-heading"><h2>${question.title}</h2>
      <span class="sound-stars" aria-label="答對 ${soundStep + Number(correct)} 題"><span aria-hidden="true">${last || correct ? '★' : '☆'} ${last && correct ? '★' : '☆'}</span></span></div>
    <p class="lead">${recorded ? '按「播放聲音」，聽完再選材質。' : '請關主搖一下教具。剛才聽到的是哪一種？'}</p>
    ${recorded && !correct ? `<div class="sound-play">${btn('▶ 播放聲音', 'playCurrent', 'secondary')}<span id="recordingStatus" class="muted" role="status"></span></div>` : ''}
    ${recordingFailed ? '<p class="hint">這題的錄音無法播放，請關主現場搖奏。</p>' : ''}
    <div class="grid2">${choice('bamboo')}${choice('metal')}</div>
    ${correct ? `<div class="hint result success" role="status">${sparks()}
      ${last ? '答對了！聲音偵探過關！' : '答對了！找到第一個聲音。'}</div>
      <div class="actions">${last ? btn('🔎 前往臀鈴尋寶 →', 'toHunt') : btn('前往第二題 →', 'nextSound')}</div>`
    : soundAnswer ? `<div class="hint result error" role="status">${recorded ? '再播放一次，聽完再選。' : '請關主再搖一次，聽完再選。'}</div>` : ''}`);
}

function answerSound(material) {
  if (soundAnswer === soundQuestions[soundStep].answer) return;
  soundAnswer = material;
  const correct = material === soundQuestions[soundStep].answer;
  render(correct ? (soundStep ? '[data-action="toHunt"]' : '[data-action="nextSound"]') : `[data-material="${material}"]`);
  if (correct) celebrate('.answer-tile.correct', soundStep === 1);
}

function photo(key, alt = '') {
  const [file, width, height] = photos[key];
  return `<img class="bell-photo" src="assets/${file}" width="${width}" height="${height}" alt="${alt}">`;
}

function photoBoard(key, regions, action, selected = '') {
  const targets = regions.map(({ key, label, bounds: [x, y, width, height] }) => `
    <button type="button" class="photo-target${selected === key ? ' correct-region' : ''}" data-action="${action}"
      data-region="${key}" aria-label="${label}"
      style="left:${x}%;top:${y}%;width:${width}%;height:${height}%"
      ${huntSolved ? 'disabled' : ''}></button>`).join('');
  return `<div class="photo-board${key === 'detail' ? ' photo-board-detail' : ''}" role="group" aria-label="臀鈴實拍照片，可點選部位">
    ${photo(key)}${targets}
    ${tapPoint ? `<span aria-hidden="true" class="tap-ripple" style="--tap-x:${tapPoint.x}%;--tap-y:${tapPoint.y}%"></span>` : ''}
  </div>`;
}

function nextMaterial() {
  return matchedMaterials.has('bamboo') ? 'metal' : 'bamboo';
}

function materialMatch() {
  const pictures = ['metal', 'bamboo'].map(key => {
    const matched = matchedMaterials.has(key);
    const description = key === 'bamboo' ? '淺棕、有節紋的管子' : '銀灰、有光澤的管子';
    return `<button type="button" class="material-picture${matched ? ' matched' : ''}" data-action="matchPicture" data-material="${key}"
      aria-label="${matched ? `${materials[key]}，已配對` : description}" ${huntSolved ? 'disabled' : ''}>
      ${photo(key === 'bamboo' ? 'parts' : 'metal')}${matched ? `<span class="material-sticker">${materials[key]} <span aria-hidden="true">✓</span></span>` : ''}</button>`;
  }).join('');
  return `
    <div class="material-prompt">${huntSolved ? '兩種材質都配好了！' : `哪張圖是<strong>${materials[nextMaterial()]}</strong>？`}</div>
    <div class="grid2 material-grid" role="group" aria-label="兩張臀鈴實拍照片">${pictures}</div>
    <p class="fine muted">看看下面一排管子的顏色和表面。</p>`;
}

function matchPicture(material) {
  if (huntSolved) return;
  const picture = `[data-action="matchPicture"][data-material="${material}"]`;
  huntWrong = nextMaterial() !== material;
  if (!huntWrong) {
    matchedMaterials.add(material);
    huntSolved = matchedMaterials.size === 2;
    huntFeedback = huntSolved ? '找到材質線索！' : '竹管找到了！接著找金屬管。';
    render(huntSolved ? '[data-action="nextHunt"]' : '.material-prompt');
    celebrate(picture);
    return;
  }
  huntFeedback = nextMaterial() === 'bamboo'
    ? '再試一次！找找管子上棕色的竹節紋。'
    : '再試一次！找找銀灰色、表面亮亮的管子。';
  render(picture);
}

function chooseRegion(button, event) {
  if (huntSolved) return;
  const bounds = screen.querySelector('.photo-board').getBoundingClientRect();
  const buttonBounds = button.getBoundingClientRect();
  const x = event.detail ? event.clientX : buttonBounds.left + buttonBounds.width / 2;
  const y = event.detail ? event.clientY : buttonBounds.top + buttonBounds.height / 2;
  tapPoint = { x: (x - bounds.left) / bounds.width * 100, y: (y - bounds.top) / bounds.height * 100 };
  const question = huntQuestions[huntStep];
  huntSolved = button.dataset.region === question.region;
  huntWrong = !huntSolved;
  huntFeedback = huntSolved ? question.success : question.hint;
  render(huntSolved ? '[data-action="nextHunt"]'
    : `[data-region="${button.dataset.region}"]`);
  if (huntSolved) celebrate('.correct-region');
}

function artHunt() {
  const detail = decorations.find(item => item.key === decorationChoice);
  return `<div class="grid2 art-layout">
    ${photoBoard('detail', decorations, 'chooseDecoration', decorationChoice)}
    <div><p class="lead">${detail ? `你選了<strong>${detail.label}</strong>。你注意到什麼？` : '在照片上點一處你想仔細看的裝飾。'}</p>
    <div class="art-choices">${detail ? detail.words.map(word => `<button type="button" class="secondary" data-action="describeDecoration"
      data-word="${word}" aria-pressed="${observation === word}" ${huntSolved ? 'disabled' : ''}>${word}</button>`).join('') : ''}</div>
    ${huntSolved ? `<p class="hint result success" role="status">你發現了${detail.label}的特色：${observation}！四個線索都找到了。</p>` : ''}
    </div></div>`;
}

function hunt() {
  const question = huntQuestions[huntStep];
  const count = huntStep + Number(huntSolved);
  panel(`<div class="eyebrow">🔎 臀鈴尋寶</div>
    <div class="question-heading"><h2>${question.title}</h2><span class="clue-count">找到 ${count}／${huntQuestions.length} 個線索</span></div>
    ${huntStep === 0 ? materialMatch() : huntStep === huntQuestions.length - 1 ? artHunt()
      : `<p class="lead">${question.prompt}</p>${photoBoard('parts', parts, 'chooseRegion', huntSolved ? question.region : '')}`}
    ${huntFeedback ? `<div class="hint result ${huntWrong ? 'error' : 'success'}" role="status">
      ${huntWrong ? '' : sparks()}${huntFeedback}</div>` : ''}
    ${huntSolved ? `<div class="actions">${huntStep === huntQuestions.length - 1 ? btn('前往文化解謎 →', 'toCulture') : btn('找下一個線索 →', 'nextHunt')}</div>` : ''}`);
}

function culture() {
  const correct = cultureChoice === 'festival';
  panel(`<div class="eyebrow">✨ 文化解謎</div><h2>解開臀鈴的文化祕密</h2>
    <p class="lead">在哪個活動中，族人會讓臀鈴隨著舞步發聲，跟著聲音的節奏舞動？</p>
    <div class="grid2 culture-choices">
      <button type="button" data-action="chooseFestival" class="scene-card${correct ? ' good' : ''}" ${correct ? 'disabled' : ''}>
        <img class="scene-photo festival-photo" src="assets/pastay-ceremony.jpg" width="804" height="546" alt="身穿傳統服飾、背著臀鈴的賽夏族人">
        <span class="scene-label"><strong>賽夏族巴斯達隘（矮靈祭）</strong><small>苗栗祭典現場，2002 年</small></span>
      </button>
      <button type="button" data-action="chooseSports" class="scene-card${cultureChoice === 'sports' ? ' bad' : ''}" ${correct ? 'disabled' : ''}>
        <img class="scene-photo sports-photo" src="assets/school-sports-relay.jpg" width="960" height="641" alt="學生在跑道上等候接棒">
        <span class="scene-label"><strong>學校運動會</strong><small>苗栗海口國小接力賽，2014 年</small></span>
      </button>
    </div>
    ${cultureChoice ? `<div class="hint result ${correct ? 'success' : 'error'}" role="status">${correct
      ? sparks() + '答對了！在巴斯達隘，臀鈴隨舞步發出聲響，讓族人跟著同一個節奏舞動。'
      : '再試一次！想想賽夏族的重要傳統祭典。'}</div>` : ''}
    ${correct ? `<div class="actions">${btn('🎁 解鎖過關獎勵 →', 'toReward')}</div>` : ''}
    <div class="note">祭儀歌舞與器物使用須尊重賽夏族文化規範。</div>
    <details class="photo-credits">
      <summary>照片來源與授權</summary>
      <ul>
        <li><a href="https://media.taiwan.net.tw/zh-tw/portal/media/collection/37095_ph_20030110">賽夏族矮靈祭活動</a>，冠群攝影公司拍攝、交通部觀光署製作，2002 年。依<a href="https://data.gov.tw/license">政府資料開放授權條款第 1 版</a>釋出，轉為適合網頁使用的 JPEG。</li>
        <li><a href="https://commons.wikimedia.org/wiki/File:2014-11-15_Relay_race_on_the_Sports_day_of_Haikou_Elementary_School_(Zhunan).jpg">海口國小運動會接力賽</a>，曾成訓攝，2014 年。<a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>，已縮小尺寸。</li>
      </ul>
    </details>`);
}

function reward() {
  const box = '<span class="gift-art" aria-hidden="true"><span class="gift-base"></span><span class="gift-lid"></span></span>';
  panel(`<div class="reward-panel"><h1>恭喜闖關成功！</h1>
    <p class="reward-text">你已成為賽夏族聲音探險家！</p>
    ${opened ? `<div class="gift gift-open" role="status" tabindex="-1">${box}<span class="confetti" aria-hidden="true">
      <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></span>
      <strong>請關主蓋章，每人領取一份獎勵品！</strong></div>`
    : `<button type="button" class="gift" data-action="openGift">${box}<strong>打開禮物盒</strong></button>`}
    <div class="actions">${btn('↻ 下一組重新開始', 'reset', 'secondary')}</div></div>`);
}

function stopMedia() {
  for (const audio of [recording, celebration, correctSound]) {
    audio.pause();
    if (audio.currentTime) audio.currentTime = 0;
  }
  $('introVideo')?.pause();
}

function reset() {
  readyForSound = false;
  soundStep = 0;
  soundAnswer = '';
  recordingStarted = false;
  recordingFailed = false;
  huntStep = 0;
  huntSolved = false;
  huntFeedback = '';
  huntWrong = false;
  tapPoint = null;
  decorationChoice = '';
  observation = '';
  matchedMaterials.clear();
  cultureChoice = '';
  opened = false;
  go(0);
}

const actions = {
  start: () => go(1),
  showCultureCard: () => {
    stopMedia();
    intro(true);
    const heading = screen.querySelector('h2');
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  },
  toSound: () => go(2),
  beginSound: () => {
    readyForSound = true;
    go(2);
  },
  playCurrent: () => {
    if (!canPlayRecordings()) return;
    stopMedia();
    recordingStarted = false;
    setRecordingStatus('播放中…', false);
    recording.src = audioData[soundQuestions[soundStep].key];
    recording.play().catch(error => {
      if (error.name !== 'AbortError') recordingUnavailable();
    });
  },
  answerSound: button => answerSound(button.dataset.material),
  nextSound: () => {
    soundStep = 1;
    soundAnswer = '';
    recordingStarted = false;
    recordingFailed = false;
    go(2);
  },
  toHunt: () => go(3),
  matchPicture: button => matchPicture(button.dataset.material),
  chooseRegion,
  chooseDecoration: button => {
    decorationChoice = button.dataset.region;
    render('.art-choices button');
  },
  describeDecoration: button => {
    observation = button.dataset.word;
    huntSolved = true;
    render('[data-action="toCulture"]');
  },
  nextHunt: () => {
    huntStep++;
    huntSolved = false;
    huntFeedback = '';
    huntWrong = false;
    tapPoint = null;
    go(3);
  },
  toCulture: () => go(4),
  chooseFestival: () => {
    cultureChoice = 'festival';
    render('[data-action="toReward"]');
    celebrate('.scene-card.good');
  },
  chooseSports: () => { cultureChoice = 'sports'; render('[data-action="chooseSports"]'); },
  toReward: () => go(5),
  openGift: () => { opened = true; render('.gift-open'); },
  reset,
};

screen.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button && !button.disabled) actions[button.dataset.action]?.(button, event);
});

function setRecordingStatus(text, ready) {
  const status = $('recordingStatus');
  if (!status) return;
  status.textContent = text;
  screen.querySelectorAll('[data-action="answerSound"]').forEach(button => {
    button.disabled = !ready;
  });
}

function recordingUnavailable() {
  if (!$('recordingStatus')) return;
  recordingFailed = true;
  render();
}

recording.addEventListener('ended', () => {
  if (!$('recordingStatus')) return;
  recordingStarted = true;
  setRecordingStatus('聽完了！請選材質，也可以再聽一次。', true);
});
recording.addEventListener('error', recordingUnavailable);

$('restartBtn').addEventListener('click', () => {
  if (stage === 0 || confirm('要清除目前這組的闖關進度並重新開始嗎？')) reset();
});

function audioStatus() {
  const state = `錄音：第一題 ${audioData.A ? '已匯入' : '未匯入'}、第二題 ${audioData.B ? '已匯入' : '未匯入'}。`;
  $('audioState').textContent = state + ($('audioMode').value === 'live'
    ? ' 關主現場搖奏。' : ' 錄音模式需要兩段音檔，並關閉靜音。');
}

$('settingsBtn').onclick = () => {
  $('audioMode').value = options.mode;
  $('openingMode').value = options.skipVideo ? 'card' : 'video';
  $('muteAudio').checked = options.mute;
  $('soundEffects').checked = options.effects;
  $('advancedSettings').open = false;
  audioStatus();
  $('settingsDialog').showModal();
};
$('audioMode').onchange = audioStatus;

for (const key of ['A', 'B']) {
  $('audioFile' + key).addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    if (audioData[key]) URL.revokeObjectURL(audioData[key]);
    audioData[key] = URL.createObjectURL(file);
    recordingStarted = false;
    recordingFailed = false;
    audioStatus();
    if (stage === 2) render();
  });
}

$('clearAudio').onclick = () => {
  for (const key of ['A', 'B']) {
    if (audioData[key]) URL.revokeObjectURL(audioData[key]);
    audioData[key] = null;
    $('audioFile' + key).value = '';
  }
  audioStatus();
  if (stage === 2) render();
};

$('saveSettings').addEventListener('click', () => {
  options = { mode: $('audioMode').value, skipVideo: $('openingMode').value === 'card',
    mute: $('muteAudio').checked, effects: $('soundEffects').checked };
  recordingStarted = false;
  recordingFailed = false;
  try { localStorage.setItem('saisiyat-options', JSON.stringify(options)); } catch {}
  render();
});

if ('serviceWorker' in navigator && window.isSecureContext && location.protocol.startsWith('http')) {
  const release = new URL(document.currentScript.src).searchParams.get('v');
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'quest-release' && event.data.version !== release) {
      $('updateNotice').hidden = false;
    }
  });
  $('reloadQuest').onclick = () => location.reload();
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
    });
  }).catch(error => {
    console.warn('離線快取設定失敗', error);
  });
}
render();
