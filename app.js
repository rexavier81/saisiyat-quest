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
const defaultRecordings = { A: 'assets/bell-bamboo.mp3', B: 'assets/bell-metal.mp3' };
const huntQuestions = [
  { title: '找鏡子', photo: 'full', prompt: '你能發現鏡子在哪裡嗎？', region: 'mirror',
    hint: '看看紅白花紋中間，找找一個有反光的圓形。', success: '找到了！紅白織紋中間有一面圓鏡。' },
  { title: '找雷女紋', photo: 'thunder', prompt: '你能找到像閃電一樣轉彎的雷女紋嗎？', region: 'thunder',
    hint: '看看竹管上方的紅布，找一格格轉彎的白色線條。', success: '找到了！賽夏族把像閃電的圖案織在布上，紀念故事中的雷女。' },
  { title: '找懸掛處', photo: 'parts', prompt: '掛著竹管的珠串，是從哪裡垂下來的？', region: 'hangers',
    hint: '沿著珠串往上看，找紅白布帶的下緣。', success: '找到了！珠串從紅白布帶的下緣垂下來。' },
  { title: '找發聲位置', photo: 'parts', prompt: '想想剛才搖臀鈴的聲音。晃動時，哪裡會碰在一起發出聲音？', region: 'tubes',
    hint: '再看看照片的下方，哪幾根管子離得最近？', success: '找到了！相鄰的竹管晃動時會碰在一起，發出聲音。' },
];
const photos = {
  full: ['bell-bamboo.jpg', 800, 1092],
  parts: ['bell-bamboo-parts.jpg', 900, 690],
  thunder: ['bell-thunder-pattern.jpg', 1000, 1000],
};
const photoRegions = {
  full: [{ key: 'mirror', label: '紅白織紋中間的圓鏡', bounds: [41, 19, 20, 14], shape: 'round' }],
  thunder: [{ key: 'thunder', label: '紅布上重複排列的白色轉角圖案', bounds: [7, 0, 55.4, 67.4], shape: 'thunder-pattern' }],
  parts: [
    { key: 'hangers', label: '紅白布帶下緣與垂下的珠串', bounds: [19, 12, 67, 16],
      answerBounds: [8, 3, 85, 65], shape: 'strand' },
    { key: 'tubes', label: '下方相鄰的竹管', bounds: [4, 57, 94, 41] },
  ],
};
const celebration = new Audio('assets/sound-clear.mp3');
const correctSound = new Audio('assets/answer-correct.mp3');
const giftMusic = new Audio('assets/gift-fanfare.mp3');
for (const audio of [celebration, correctSound, giftMusic]) audio.preload = 'none';
const recording = new Audio();
recording.loop = true;
const audioData = { A: null, B: null };
let recordingPlay = null;

let stage = 0;
let soundStep = 0;
let soundAnswer = '';
let readyForSound = false;
let huntStep = 0;
let huntSolved = false;
let tapPoint = null;
let recordingStarted = false;
let recordingFailed = false;
let cultureChoice = '';
let opened = false;
let options = { mode: 'recorded', skipVideo: false, mute: false, effects: true };

try {
  const stored = JSON.parse(localStorage.getItem('saisiyat-options') || '{}');
  options = { mode: stored?.mode === 'demo' ? 'demo' : 'recorded',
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
    stage > 3 || huntStep + Number(huntSolved) === huntQuestions.length, cultureChoice === 'festival' || stage === 5];
  badges.querySelectorAll('[data-badge]').forEach((badge, index) => {
    badge.classList.toggle('earned', earned[index]);
    badge.querySelector('.badge-status').textContent = earned[index] ? '已取得' : '未取得';
  });
}

function render(focus = '', { keepRecording = false } = {}) {
  if (!keepRecording) stopMedia();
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
  return options.mode === 'recorded' && !options.mute && !recordingFailed;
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
    <p class="lead">${recorded ? '仔細聽！剛剛響的是竹管，還是金屬管？' : '請關主搖一下教具。剛才聽到的是哪一種？'}</p>
    ${recorded && !correct ? `<div class="sound-play">${btn('▶ 播放聲音', 'playCurrent', 'secondary')}<span id="recordingStatus" class="muted" role="status"></span></div>` : ''}
    ${recordingFailed ? '<p class="hint">這題的錄音無法播放，請關主現場搖奏。</p>' : ''}
    <div class="grid2">${choice('bamboo')}${choice('metal')}</div>
    ${correct ? `<div class="hint result success" role="status">${sparks()}
      ${last ? '答對了！聲音偵探過關！' : '答對了！找到第一個聲音。'}</div>
      <div class="actions">${last ? btn('🔎 前往臀鈴尋寶 →', 'toHunt') : btn('前往第二題 →', 'nextSound')}</div>`
    : soundAnswer ? `<div class="hint result error" role="status">${recorded ? '再仔細聽聽，選另一種試試看！' : '請關主再搖一次，聽完再選。'}</div>` : ''}`);
  if (recorded && !correct) updateRecordingControls();
}

function answerSound(material) {
  if (soundAnswer === soundQuestions[soundStep].answer) return;
  soundAnswer = material;
  const correct = material === soundQuestions[soundStep].answer;
  render(correct ? (soundStep ? '[data-action="toHunt"]' : '[data-action="nextSound"]') : `[data-material="${material}"]`,
    { keepRecording: !correct });
  if (correct) celebrate('.answer-tile.correct', soundStep === 1);
}

function photo(key, alt = '') {
  const [file, width, height] = photos[key];
  return `<img class="bell-photo" src="assets/${file}" width="${width}" height="${height}" alt="${alt}">`;
}

function photoBoard(photoKey, question) {
  const targets = photoRegions[photoKey].map(({ key, label, bounds, answerBounds, shape }) => {
    const isAnswer = question?.region === key;
    const expanded = isAnswer && answerBounds;
    const [x, y, width, height] = expanded || bounds;
    const highlight = !question || (huntSolved && isAnswer);
    const attributes = `class="photo-target${shape ? ' ' + shape : ''}${expanded ? ' expanded' : ''}${highlight ? ' correct-region' : ''}"
      data-region="${key}" style="left:${x}%;top:${y}%;width:${width}%;height:${height}%"`;
    return question
      ? `<button type="button" ${attributes} data-action="chooseRegion" aria-label="${label}" ${huntSolved ? 'disabled' : ''}></button>`
      : `<span ${attributes} aria-hidden="true"></span>`;
  }).join('');
  return `<div class="photo-board photo-board-${photoKey}" ${question ? 'data-hunt-photo role="group" aria-label="臀鈴實拍照片，可點選部位"' : 'aria-hidden="true"'}>
    ${photo(photoKey)}${targets}
    ${question && tapPoint ? `<span aria-hidden="true" class="tap-ripple" style="--tap-x:${tapPoint.x}%;--tap-y:${tapPoint.y}%"></span>` : ''}
  </div>`;
}

function chooseRegion(key, event, button) {
  const question = huntQuestions[huntStep];
  if (huntSolved || !question) return;
  const bounds = screen.querySelector('[data-hunt-photo]').getBoundingClientRect();
  const center = button?.getBoundingClientRect() || bounds;
  const x = event.detail ? event.clientX : center.left + center.width / 2;
  const y = event.detail ? event.clientY : center.top + center.height / 2;
  tapPoint = { x: (x - bounds.left) / bounds.width * 100, y: (y - bounds.top) / bounds.height * 100 };
  huntSolved = key === question.region;
  render(huntSolved ? '[data-action="nextHunt"]' : '.hunt-prompt');
  if (huntSolved) celebrate('.correct-region');
}

function huntRecap() {
  panel(`<div class="eyebrow">🔎 臀鈴尋寶</div>
    <div class="question-heading"><h2>四個線索都找到了！</h2><span class="clue-count">找到 4／4 個線索</span></div>
    <div class="hunt-recap-photos">
      <figure>${photoBoard('full')}<figcaption>圓鏡</figcaption></figure>
      <figure>${photoBoard('thunder')}<figcaption>雷女紋</figcaption></figure>
      <figure>${photoBoard('parts')}<figcaption>懸掛處與竹管</figcaption></figure>
    </div>
    <p class="hint hunt-recap-text">有些臀鈴用圓鏡來裝飾，有些還織上雷女紋。珠串吊起竹管，竹管一晃就會碰出聲音，讓族人跟著同一個節奏舞動。</p>
    <p class="fine muted">雷女紋照片由 Benson KC Fang 拍攝，已縮小尺寸。
      <a href="https://commons.wikimedia.org/wiki/File:Saisiyat_pattern_of_the_Goddess_of_Thunder.jpg">原圖</a>
      · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>
    <div class="actions">${btn('前往文化解謎 →', 'toCulture')}</div>`);
}

function hunt() {
  const question = huntQuestions[huntStep];
  if (!question) return huntRecap();
  const count = huntStep + Number(huntSolved);
  const last = huntStep === huntQuestions.length - 1;
  panel(`<div class="eyebrow">🔎 臀鈴尋寶</div>
    <div class="question-heading"><h2>${question.title}</h2><span class="clue-count">找到 ${count}／${huntQuestions.length} 個線索</span></div>
    <div class="grid2 hunt-layout">
      <div class="hunt-copy">
        <p class="lead hunt-prompt">${question.prompt}<span>請點照片上的位置。</span></p>
        ${tapPoint ? `<div class="hint result ${huntSolved ? 'success' : 'error'}" role="status">
          ${huntSolved ? sparks() + question.success : question.hint}</div>` : ''}
        ${huntSolved ? `<div class="actions">${btn(last ? '回顧四個線索 →' : '找下一個線索 →', 'nextHunt')}</div>` : ''}
      </div>
      ${photoBoard(question.photo, question)}
    </div>
    ${huntSolved && question.region === 'thunder' ? `<details class="thunder-guide">
      <summary>看臀鈴圖解</summary>
      <img src="assets/bell-thunder-guide.png" width="637" height="450"
        alt="臀鈴構造圖。箭頭指出圓鏡上方的黑白雷女紋，以及圓鏡下方織帶上重複的雷女紋。">
    </details>` : ''}`);
}

function culture() {
  const correct = cultureChoice === 'festival';
  panel(`<div class="eyebrow">✨ 文化解謎</div><h2>解開臀鈴的文化祕密</h2>
    <p class="lead">在哪個活動中，族人會讓臀鈴隨著舞步發聲，跟著聲音的節奏舞動？</p>
    <div class="grid2 culture-choices">
      <button type="button" data-action="chooseFestival" class="scene-card${correct ? ' good' : ''}" ${correct ? 'disabled' : ''}>
        <img class="scene-photo" src="assets/pastay-bells.jpg" width="2048" height="1365" alt="身穿紅色傳統服飾的賽夏族人，背著有竹管或金屬管的臀鈴">
        <span class="scene-label"><strong>賽夏族巴斯達隘（矮靈祭）</strong></span>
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
      <summary>運動會照片來源與授權</summary>
      <ul>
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
  recordingPlay = null;
  for (const audio of [recording, celebration, correctSound, giftMusic]) {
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
  tapPoint = null;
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
    playRecording();
  },
  playCurrent: () => {
    if (recording.paused) {
      playRecording();
    } else {
      recordingPlay = null;
      recording.pause();
      updateRecordingControls();
    }
  },
  answerSound: button => answerSound(button.dataset.material),
  nextSound: () => {
    soundStep = 1;
    soundAnswer = '';
    recordingStarted = false;
    recordingFailed = false;
    go(2);
    playRecording();
  },
  toHunt: () => go(3),
  chooseRegion: (button, event) => chooseRegion(button.dataset.region, event, button),
  nextHunt: () => {
    huntStep++;
    huntSolved = false;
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
  openGift: () => {
    opened = true;
    render('.gift-open');
    if (!options.mute && options.effects) giftMusic.play().catch(() => {});
  },
  reset,
};

screen.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button) {
    if (!button.disabled) actions[button.dataset.action]?.(button, event);
  } else if (event.target.closest('[data-hunt-photo]')) {
    chooseRegion('', event);
  }
});

function updateRecordingControls(message) {
  const status = $('recordingStatus');
  if (!status) return;
  const playing = !recording.paused;
  screen.querySelector('[data-action="playCurrent"]').textContent = playing
    ? '暫停聲音' : recordingStarted ? '▶ 繼續播放' : '▶ 播放聲音';
  status.textContent = message ?? (playing ? (recordingStarted ? '循環播放中' : '正在載入聲音…')
    : recordingStarted ? '已暫停' : '');
  screen.querySelectorAll('[data-action="answerSound"]').forEach(button => {
    button.disabled = !recordingStarted;
  });
}

function playRecording() {
  if (!$('recordingStatus') || !canPlayRecordings()) return;
  const { key } = soundQuestions[soundStep];
  const source = audioData[key] || defaultRecordings[key];
  if (recording.getAttribute('src') !== source) recording.src = source;
  const attempt = recording.play();
  recordingPlay = attempt;
  updateRecordingControls();
  attempt.then(() => {
    if (recordingPlay !== attempt) return;
    recordingStarted = true;
    updateRecordingControls();
  }).catch(error => {
    if (recordingPlay !== attempt) return;
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
      updateRecordingControls('請點「播放聲音」開始。');
    } else {
      recordingUnavailable();
    }
  });
}

function recordingUnavailable() {
  if (!$('recordingStatus')) return;
  recordingFailed = true;
  render();
}

recording.addEventListener('error', () => {
  if (recordingPlay && recording.error) recordingUnavailable();
});

$('restartBtn').addEventListener('click', () => {
  if (stage === 0 || confirm('要清除目前這組的闖關進度並重新開始嗎？')) reset();
});

function audioStatus() {
  $('audioState').textContent = $('audioMode').value === 'demo' ? '由關主現場搖奏。'
    : `第一題使用${audioData.A ? '匯入的' : '內建'}竹管錄音，第二題使用${audioData.B ? '匯入的' : '內建'}金屬管錄音。`;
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
  recordingStarted = false;
  recordingFailed = false;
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
  if (stage === 2) playRecording();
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
