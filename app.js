'use strict';

const $ = id => document.getElementById(id);
const screen = $('screen');
const progress = $('progress');
const badges = document.querySelector('.quest-badges');
const release = new URL(document.currentScript.src).searchParams.get('v');
const HUNT_STAGE = 2;
const SOUND_STAGE = 3;
const materials = { bamboo: '竹管', metal: '金屬管' };
const materialPhotos = { bamboo: 'bell-bamboo-parts.jpg', metal: 'bell-metal.jpg' };
const soundQuestions = [
  { title: '第一題', key: 'A', answer: 'bamboo' },
  { title: '第二題', key: 'B', answer: 'metal' },
];
const defaultRecordings = { A: 'assets/bell-bamboo.mp3', B: `assets/bell-metal.mp3?v=${release}` };
const huntQuestions = [
  { title: '找鏡子', photo: 'full', prompt: questLines.mirror, region: 'mirror',
    hint: '看看紅白花紋中間，找找一個有反光的圓形。' },
  { title: '找雷女紋', photo: 'thunder', prompt: questLines.thunder, region: 'thunder',
    hint: '看看圓鏡上方的黑白織帶，或圓鏡下方一格格重複的黑色圖案。' },
  { title: '找懸掛處', photo: 'parts', prompt: questLines.hangers, region: 'hangers',
    hint: '沿著珠串往上看，找紅白布帶的下緣。' },
  { title: '找竹管', photo: 'parts', prompt: questLines.tubes, region: 'tubes',
    hint: '看看照片下方，找找掛在珠串底下的一排長管。' },
];
const photos = {
  full: ['bell-bamboo.jpg', 800, 1092],
  parts: ['bell-bamboo-parts.jpg', 900, 690],
  thunder: ['bell-thunder-guide.png', 637, 450],
};
const photoRegions = {
  full: [{ key: 'mirror', label: '紅白織紋中間的圓鏡', bounds: [41, 19, 20, 14], shape: 'round' }],
  thunder: [
    { key: 'thunder', label: '圓鏡上方的黑白織帶', bounds: [31, 29, 35, 7.5], shape: 'strand' },
    { key: 'thunder', label: '圓鏡下方重複排列的黑色織紋', bounds: [7, 52.2, 85, 10], shape: 'strand' },
  ],
  parts: [
    { key: 'hangers', label: '紅白布帶下緣與垂下的珠串', bounds: [19, 12, 67, 16],
      answerBounds: [8, 3, 85, 65], shape: 'strand' },
    { key: 'tubes', label: '下方相鄰的竹管', bounds: [4, 57, 94, 41] },
  ],
};
const voice = new Audio();
const recording = new Audio();
const rewardMusic = new Audio();
const questMusic = new Audio();
const questMusicTrack = `assets/quest-loop.wav?v=${release}`;
const questMusicButton = $('playQuestMusic');
// Cue times in voice-reward-sequence.mp3, after the congratulatory narration.
const rewardPhrases = [
  { key: 'thanks', text: 'ma’alo’', translation: '謝謝', start: 6.082, end: 7.046 },
  { key: 'farewell', text: 'pil’awan', translation: '再見', start: 7.566, end: 8.483 },
];
const audioData = { A: null, B: null };
let recordingPlay = null;
let readingSoundQuestion = false;
let openingNarration = false;
let questMusicAttempt;
let questMusicBlocked = false;
let heardExplanation = '';
let explanationTimer;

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
let options = { mode: 'recorded', skipVideo: false, mute: false, effects: true };

try {
  const stored = JSON.parse(localStorage.getItem('saisiyat-options') || '{}');
  options = { mode: stored?.mode === 'demo' ? 'demo' : 'recorded',
    skipVideo: stored?.skipVideo === true, mute: stored?.mute === true, effects: stored?.effects !== false };
} catch {}

function btn(label, action, kind = 'primary') {
  return `<button type="button" class="${kind}" data-action="${action}">${label}</button>`;
}

function explanationControls(key, action, label = '') {
  const locked = heardExplanation !== key;
  return `<div class="actions explanation-actions">
    ${label ? `<button type="button" class="primary" data-action="${action}" data-explanation-next ${locked ? 'disabled' : ''}>${label}</button>` : ''}
    <div class="question-reader" data-explanation-reader="${key}" ${label ? '' : `data-advance="${action}"`} ${locked ? '' : 'hidden'}>
      <span class="muted" data-explanation-status role="status">請先聽完解說。</span>
      <button type="button" class="secondary" data-action="retryExplanation" data-explanation="${key}" hidden>▶ 播放解說</button>
    </div>
  </div>`;
}

function panel(content, hero = false) {
  screen.innerHTML = `<div class="screen-content"><article class="panel${hero ? ' hero' : ''}">${content}</article></div>`;
}

function updateProgress() {
  progress.setAttribute('aria-valuenow', String(stage));
  progress.firstElementChild.style.width = `${stage * 20}%`;
  $('footStep').textContent = ['歡迎參加', '文化故事', '臀鈴尋寶', '聲音偵探', '文化解謎', '過關獎勵'][stage];
  badges.hidden = stage === 0;
  const earned = [stage > HUNT_STAGE || huntStep + Number(huntSolved) === huntQuestions.length,
    stage > SOUND_STAGE || (soundStep === 1 && soundAnswer === 'metal'), cultureChoice === 'festival' || stage === 5];
  badges.querySelectorAll('[data-badge]').forEach((badge, index) => {
    badge.classList.toggle('earned', earned[index]);
    badge.querySelector('.badge-status').textContent = earned[index] ? '已取得' : '未取得';
  });
}

function render(focus = '', { keepMedia = false } = {}) {
  if (!keepMedia) stopMedia();
  updateProgress();
  [home, intro, hunt, sound, culture, reward][stage]();
  if (focus) {
    const target = screen.querySelector(focus);
    if (target && !target.matches('button')) target.setAttribute('tabindex', '-1');
    target?.focus({ preventScroll: true });
    if (focus !== 'h1, h2') target?.scrollIntoView({ block: 'nearest' });
  }
  syncQuestMusic();
}

function go(next) {
  stage = next;
  render('h1, h2');
  window.scrollTo(0, 0);
}

function home() {
  panel(`<div class="hero-layout">
    <div>
      <h1><span class="hero-chime">${questLines.homeChime}</span><span>${questLines.homeTitle}</span></h1>
      <p class="lead">${questLines.homeSubtitle}</p>
      <div class="hero-greeting">
        <p><span lang="xsy">${questLines.homeGreeting}</span>
          <span>${questLines.homeGreetingTranslation}</span></p>
        <button type="button" class="phrase-button" data-action="playPhrase" data-phrase="home-greeting"
          aria-label="播放賽夏族語：大家好" ${options.mute ? 'disabled' : ''}><span aria-hidden="true">🔊</span> 聽發音</button>
      </div>
      <div class="actions">${btn('▶ 開始探險', 'start')}</div>
    </div>
    <figure class="hero-bell">${photo('full', '有小圓鏡、紅白織帶、珠串和竹管的臀鈴')}</figure>
  </div>`, true);
}

function intro(showCard = options.skipVideo) {
  if (showCard) {
    panel(`<p class="eyebrow">文化故事</p><h2>賽夏族與臀鈴</h2>
      <div class="grid2 culture-story">${photo('full', '有圓鏡、紅白織紋、珠串和竹管的臀鈴')}
      <div><p class="lead"><strong>臀鈴</strong>（katapa:ngasan）是賽夏族<strong>巴斯達隘（矮靈祭）</strong>使用的重要器物。祭典時，族人用雙肩背起臀鈴，再用繩子固定在腰間。</p>
      <p>早期，族人用藤皮把細竹管和薏苡果實穿在一起，做成臀鈴。後來，細竹管逐漸換成銅管。仔細看，布面上還可以有小鏡子、珠飾和織紋。</p>
      <p>傳說雷女教賽夏族人種田。後人把兩道閃電交織成圖案來紀念她，這就是<strong>雷女紋</strong>。</p>
      <p>舞步一動，管子碰在一起就會發出聲音。族人跟著鈴聲起舞，也有招福避邪的寓意。</p></div></div>
      <div class="actions">${btn('開始臀鈴尋寶 →', 'toHunt')}</div>`);
    return;
  }

  panel(`<span class="eyebrow">文化影片｜1 分鐘</span>
    <h2>先認識賽夏族和臀鈴</h2>
    <div class="video-wrap"><video id="introVideo" controls playsinline preload="metadata" ${options.mute ? 'muted' : ''}></video></div>
    <p id="videoNote" class="muted fine">${options.mute ? '目前為靜音模式，可以跟著影片字幕看。' : '影片結束後會自動進入下一關。'}</p>
    <div class="actions">${btn('閱讀文化圖卡', 'showCultureCard', 'secondary')}
      ${btn('略過影片，開始臀鈴尋寶 →', 'toHunt', 'secondary')}</div>`);

  const video = $('introVideo');
  video.addEventListener('ended', () => {
    if (stage === 1) enterHunt();
  }, { once: true });
  video.addEventListener('error', () => {
    $('videoNote').textContent = '影片目前無法播放，可改讀文化圖卡後繼續闖關。';
  }, { once: true });
  if (options.mute) {
    video.addEventListener('volumechange', () => {
      if (!video.muted) video.muted = true;
    });
  }
  video.src = `assets/intro.mp4?v=${release}`;
  video.play().catch(error => {
    if (error.name === 'NotAllowedError' && video.isConnected) {
      $('videoNote').textContent = '請點影片上的播放鍵。影片結束後會自動進入下一關。';
    }
  });
}

function enterHunt() {
  go(HUNT_STAGE);
  readQuestion();
}

function enterPractice() {
  go(SOUND_STAGE);
  playExplanation('practice');
}

function canPlayRecordings() {
  return options.mode === 'recorded' && !options.mute && !recordingFailed;
}

function sparks() {
  return '<span class="sparks" aria-hidden="true"><span>✦</span><span>★</span><span>✦</span></span>';
}

function celebrate(target, message, headline = questLines.right, player = voice) {
  screen.querySelector(target)?.classList.add('answer-pop');
  screen.insertAdjacentHTML('beforeend', `<div class="answer-celebration" aria-hidden="true">
    <div class="celebration-card"><span class="celebration-stars"><span>✦</span><span>★</span><span>✦</span></span>
      <strong>${headline}</strong></div></div>`);
  if (options.effects && !options.mute) {
    playAudio('assets/answer-correct.mp3', { player, after: () => playExplanation(message) });
  } else {
    playExplanation(message);
  }
}

function readButton() {
  return options.mute ? '' : `<div class="question-reader">
    ${btn('▶ 再聽題目', 'readQuestion', 'secondary')}
    <span id="questionStatus" class="muted" role="status"></span></div>`;
}

function sound() {
  if (!readyForSound) {
    panel(`<div class="eyebrow">👂 聲音偵探</div><h2>${questLines.practiceTitle}</h2>
      <p class="lead">${questLines.practiceLead}</p>
      ${explanationControls('practice', 'beginSound', '我試過了，開始答題 →')}`);
    return;
  }
  const question = soundQuestions[soundStep];
  const correct = soundAnswer === question.answer;
  const last = soundStep === 1;
  const recorded = canPlayRecordings();
  const choice = material => `<button type="button" data-action="answerSound" data-material="${material}"
    class="tile answer-tile${soundAnswer === material ? (correct ? ' correct' : ' wrong') : ''}"
    ${correct || (recorded && !recordingStarted) ? 'disabled' : ''}>
    <img class="tube-sample" src="assets/${materialPhotos[material]}" width="900" height="690" alt=""><strong>${materials[material]}</strong></button>`;
  panel(`<div class="eyebrow">👂 聲音偵探</div>
    <div class="question-heading"><h2>${question.title}</h2>
      <span class="sound-stars" aria-label="答對 ${soundStep + Number(correct)} 題"><span aria-hidden="true">${last || correct ? '★' : '☆'} ${last && correct ? '★' : '☆'}</span></span></div>
    <p class="lead">${recorded ? questLines.material : questLines.demo}</p>
    ${correct ? '' : readButton()}
    ${recorded && !correct ? `<div class="sound-play">${btn('▶ 播放聲音', 'playCurrent', 'secondary')}<span id="recordingStatus" class="muted" role="status"></span></div>` : ''}
    ${recordingFailed ? '<p class="hint">這題的錄音無法播放，請關主現場搖奏。</p>' : ''}
    <div class="grid2">${choice('bamboo')}${choice('metal')}</div>
    ${correct ? `<div class="hint result success" role="status">${sparks()}
      <span>${questLines[`feedback-${question.answer}`]}</span></div>
      ${explanationControls(`feedback-${question.answer}`, last ? 'toCulture' : 'nextSound')}`
    : soundAnswer ? `<div class="hint result error" role="status"><span>${recorded ? '再仔細聽聽，選另一種試試看！' : '請關主再搖一次，聽完再選。'}</span></div>` : ''}`);
  if (recorded && !correct) updateRecordingControls();
}

function answerSound(material) {
  if (soundAnswer === soundQuestions[soundStep].answer) return;
  soundAnswer = material;
  const correct = material === soundQuestions[soundStep].answer;
  render(correct ? '.result.success' : `[data-material="${material}"]`,
    { keepMedia: !correct });
  if (correct) celebrate('.answer-tile.correct', `feedback-${material}`, soundStep === 1 ? '聲音偵探過關！' : questLines.right);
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
  const picture = photoKey === 'thunder' ? `<div class="thunder-crop">${photo(photoKey)}</div>` : photo(photoKey);
  return `<div class="photo-board photo-board-${photoKey}" ${question ? 'data-hunt-photo role="group" aria-label="臀鈴圖片，可點選部位"' : 'aria-hidden="true"'}>
    ${picture}${targets}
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
  render(huntSolved ? '.result.success' : '.hunt-prompt', { keepMedia: !huntSolved });
  if (huntSolved) celebrate('.correct-region', `feedback-${question.region}`,
    huntStep === huntQuestions.length - 1 ? questLines['hunt-clear'] : questLines.right);
}

function huntRecap() {
  panel(`<div class="eyebrow">🔎 臀鈴尋寶</div>
    <div class="question-heading"><h2>四個線索都找到了！</h2><span class="clue-count">找到 4／4 個線索</span></div>
    <div class="hunt-recap-photos">
      <figure>${photoBoard('full')}<figcaption>圓鏡</figcaption></figure>
      <figure>${photoBoard('thunder')}<figcaption>雷女紋</figcaption></figure>
      <figure>${photoBoard('parts')}<figcaption>懸掛處與竹管</figcaption></figure>
    </div>
    <p class="hint hunt-recap-text">${questLines['feedback-recap']}</p>
    <details class="thunder-guide">
      <summary>看臀鈴圖解</summary>
      <ul>
        <li><strong>背帶和繫繩</strong> 從雙肩背起，再把臀鈴固定在腰間。</li>
        <li><strong>小圓鏡和雷女紋</strong> 都在布面上。雷女紋像轉彎的閃電，記著雷女的故事。</li>
        <li><strong>珠串和管子</strong> 珠串把管子吊在下面。臀鈴一晃，竹管或金屬管就會碰出聲音。</li>
      </ul>
      <img src="assets/bell-thunder-guide.png" width="637" height="450"
        alt="臀鈴構造圖。箭頭指出圓鏡上方的黑白雷女紋，以及圓鏡下方織帶上重複的雷女紋。">
    </details>
    ${explanationControls('feedback-recap', 'toSound', '前往試搖臀鈴 →')}`);
}

function hunt() {
  const question = huntQuestions[huntStep];
  if (!question) return huntRecap();
  const count = huntStep + Number(huntSolved);
  panel(`<div class="eyebrow">🔎 臀鈴尋寶</div>
    <div class="question-heading"><h2>${question.title}</h2><span class="clue-count">找到 ${count}／${huntQuestions.length} 個線索</span></div>
    <div class="grid2 hunt-layout">
      <div class="hunt-copy">
        <p class="lead hunt-prompt">${question.prompt}<span>${questLines.point}</span></p>
        ${huntSolved ? '' : readButton()}
        ${tapPoint ? `<div class="hint result ${huntSolved ? 'success' : 'error'}" role="status">
          ${huntSolved ? sparks() : ''}<span>${huntSolved ? questLines[`feedback-${question.region}`] : question.hint}</span></div>` : ''}
        ${huntSolved ? explanationControls(`feedback-${question.region}`, 'nextHunt') : ''}
      </div>
      ${photoBoard(question.photo, question)}
    </div>`);
}

function culture() {
  const correct = cultureChoice === 'festival';
  const [festivalName, festivalAlias] = questLines.festival.split('（');
  panel(`<div class="eyebrow">✨ 文化解謎</div><h2>解開臀鈴的文化祕密</h2>
    <p class="lead">${questLines.culture}</p>
    ${correct ? '' : readButton()}
    <div class="grid2 culture-choices">
      <button type="button" data-action="chooseFestival" class="scene-card${correct ? ' good' : ''}" ${correct ? 'disabled' : ''}>
        <img class="scene-photo" src="assets/pastay-bells.jpg" width="2048" height="1365" alt="身穿紅色傳統服飾的賽夏族人，背著有竹管或金屬管的臀鈴">
        <span class="scene-label"><strong>${festivalName}<span class="festival-alias">（${festivalAlias}</span></strong></span>
      </button>
      <button type="button" data-action="chooseSports" class="scene-card${cultureChoice === 'sports' ? ' bad' : ''}" ${correct ? 'disabled' : ''}>
        <img class="scene-photo sports-photo" src="assets/school-relay-race.jpg" width="1176" height="883" alt="學生手持接力棒跑在運動會跑道上">
        <span class="scene-label"><strong>${questLines.sports}</strong></span>
      </button>
    </div>
    ${cultureChoice ? `<div class="hint result ${correct ? 'success' : 'error'}" role="status">
      ${correct ? sparks() : ''}<span>${correct
      ? questLines['feedback-culture']
      : '再試一次！想想賽夏族的重要傳統祭典。'}</span></div>` : ''}
    ${correct ? explanationControls('feedback-culture', 'toReward') : ''}
    <div class="note">祭儀歌舞與器物使用須尊重賽夏族文化規範。</div>`);
}

function reward() {
  const box = '<span class="gift-art" aria-hidden="true"><span class="gift-base"></span><span class="gift-lid"></span></span>';
  panel(`<div class="reward-panel"><span class="bell-medal" aria-hidden="true"></span><h1>恭喜闖關成功！</h1>
    <p class="reward-text">你已成為賽夏族文化探險家！</p>
    <div class="reward-phrases">
      ${rewardPhrases.map(({ key, text, translation }) => `<button type="button" class="phrase-button"
        data-action="playPhrase" data-phrase="${key}" aria-label="播放賽夏族語：${translation}" disabled>
        <span aria-hidden="true">🔊</span><span lang="xsy">${text}</span><span>（${translation}）</span>
      </button>`).join('')}
    </div>
    <div id="rewardPrize" class="gift gift-open" role="status" hidden>${box}
      <span class="confetti" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
      </span>
      <strong>請找關主蓋章，<span class="prize-reward">每人領取一份獎勵品！</span></strong>
    </div>
    <div class="actions">${btn('↻ 下一組重新開始', 'reset', 'secondary')}</div></div>`);
}

function highlightPhrase(key) {
  screen.querySelectorAll('[data-phrase]').forEach(button => {
    button.classList.toggle('playing', button.dataset.phrase === key);
  });
}

function playPhrase(button) {
  const key = button.dataset.phrase;
  highlightPhrase(key);
  playAudio(`assets/voice-${key}.mp3?v=${release}`, { after: () => highlightPhrase() });
}

function finishRewardSpeech() {
  highlightPhrase();
  $('rewardPrize').hidden = false;
  screen.querySelectorAll('[data-phrase]').forEach(button => { button.disabled = options.mute; });
}

function syncQuestMusic(retry = false) {
  if (openingNarration) return;
  const active = !options.mute && stage >= HUNT_STAGE && stage <= 4;
  const liveListening = stage === SOUND_STAGE && readyForSound && !canPlayRecordings()
    && soundAnswer !== soundQuestions[soundStep].answer;
  if (!active || liveListening || recordingPlay) {
    questMusicAttempt = null;
    if (stage !== 5) questMusicButton.hidden = true;
    questMusic.pause();
    if (!active && questMusic.currentTime) questMusic.currentTime = 0;
    if (!active) questMusicBlocked = false;
    return;
  }
  questMusic.volume = readingSoundQuestion || !voice.paused || !rewardMusic.paused ? .38 : 1;
  if (questMusicAttempt) return;
  if (questMusicBlocked && !retry) {
    questMusicButton.hidden = false;
    return;
  }
  if (questMusic.getAttribute('src') !== questMusicTrack) {
    questMusic.src = questMusicTrack;
    questMusic.loop = true;
  } else if (questMusic.error) {
    questMusic.load();
  } else if (!questMusic.paused) {
    return;
  }
  const attempt = questMusic.play();
  questMusicAttempt = attempt;
  attempt.then(() => {
    if (questMusicAttempt !== attempt) return;
    questMusicAttempt = null;
    questMusicBlocked = false;
    questMusicButton.hidden = true;
  }).catch(() => {
    if (questMusicAttempt !== attempt) return;
    questMusicAttempt = null;
    questMusicBlocked = true;
    questMusicButton.hidden = false;
  });
}

questMusicButton.addEventListener('click', () => {
  if (stage === 5) playRewardMusic();
  else syncQuestMusic(true);
});
questMusic.addEventListener('error', () => {
  if (questMusic.getAttribute('src') !== questMusicTrack) return;
  questMusicBlocked = true;
  syncQuestMusic();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncQuestMusic(true);
});

function playExplanation(key) {
  const reader = screen.querySelector(`[data-explanation-reader="${key}"]`);
  if (!reader || reader.hidden) return;
  const advance = reader.dataset.advance;
  const status = reader.querySelector('[data-explanation-status]');
  const retry = reader.querySelector('[data-action="retryExplanation"]');
  retry.hidden = true;
  function complete() {
    if (!reader.isConnected) return;
    if (advance) {
      actions[advance]();
      return;
    }
    heardExplanation = key;
    screen.querySelector('[data-explanation-next]').disabled = false;
    reader.hidden = true;
  }
  if (options.mute) {
    const text = key === 'practice' ? questLines.practiceTitle + questLines.practiceLead : questLines[key];
    status.textContent = advance ? '閱讀完這段解說後，畫面會自動繼續。' : '請先讀完畫面上的解說。';
    explanationTimer = setTimeout(complete, Math.max(4, Math.ceil(text.length / 3.7)) * 1000);
    return;
  }
  status.textContent = advance ? '解說播放中，播完會自動繼續。' : '解說播放中，聽完就能繼續。';
  playVoice(key, { after: failed => {
    if (!failed) {
      complete();
    } else if (reader.isConnected) {
      status.textContent = '請點「播放解說」，聽完才能繼續。';
      retry.hidden = false;
    }
  } });
}

function stopMedia() {
  clearTimeout(explanationTimer);
  if (openingNarration) stopAudio(questMusic);
  openingNarration = false;
  recordingPlay = null;
  readingSoundQuestion = false;
  stopAudio(recording);
  stopAudio(voice);
  stopAudio(rewardMusic);
  $('introVideo')?.pause();
}

function stopAudio(audio) {
  audio.onended = null;
  audio.onerror = null;
  audio.ontimeupdate = null;
  audio.pause();
  if (audio.currentTime) audio.currentTime = 0;
}

function playVoice(key, playback) {
  playAudio(`assets/voice-${key}.mp3`, playback);
}

function playAudio(source, { player = voice, after, onTimeUpdate, loop = false } = {}) {
  if (options.mute) return;
  stopAudio(player);
  player.loop = loop;
  player.src = source;
  const complete = () => finish(false);
  const fail = () => finish(true);
  const finish = failed => {
    if (player.onended !== complete) return;
    player.onended = null;
    player.onerror = null;
    player.ontimeupdate = null;
    after?.(failed);
    syncQuestMusic();
  };
  player.onended = complete;
  player.onerror = fail;
  if (onTimeUpdate) player.ontimeupdate = () => onTimeUpdate(player.currentTime);
  player.play().catch(fail);
  syncQuestMusic();
}

function playRewardMusic() {
  questMusicButton.hidden = true;
  playAudio('assets/reward-loop.wav', { player: rewardMusic, loop: true, after: failed => {
    if (failed && stage === 5 && !options.mute && options.effects) questMusicButton.hidden = false;
  } });
}

function readQuestion() {
  if (options.mute || !$('questionStatus')) return;
  const soundReading = stage === SOUND_STAGE && canPlayRecordings();
  const key = stage === SOUND_STAGE ? (soundReading ? 'material' : 'demo')
    : stage === HUNT_STAGE ? huntQuestions[huntStep].region : 'culture';
  const player = soundReading ? recording : voice;
  if (soundReading) {
    recordingPlay = null;
    readingSoundQuestion = true;
  }
  $('questionStatus').textContent = '朗讀中';
  playVoice(key, { player, after: () => {
    const status = $('questionStatus');
    if (status) status.textContent = '';
    if (soundReading) {
      readingSoundQuestion = false;
      playRecording();
    }
  } });
  if (soundReading) updateRecordingControls();
}

function reset() {
  heardExplanation = '';
  readyForSound = false;
  soundStep = 0;
  soundAnswer = '';
  recordingStarted = false;
  recordingFailed = false;
  huntStep = 0;
  huntSolved = false;
  tapPoint = null;
  cultureChoice = '';
  go(0);
}

const actions = {
  start: () => {
    if (options.mute) {
      go(1);
      return;
    }
    openingNarration = true;
    stopAudio(voice);
    highlightPhrase();
    screen.querySelector('[data-phrase="home-greeting"]').disabled = true;
    const startButton = screen.querySelector('[data-action="start"]');
    startButton.disabled = true;
    startButton.textContent = '開場朗讀中…';
    questMusic.volume = 1;
    playAudio(`assets/voice-opening-with-greeting.mp3?v=${release}`, {
      player: questMusic,
      after: () => go(1),
    });
  },
  playPhrase,
  showCultureCard: () => {
    stopMedia();
    intro(true);
    const heading = screen.querySelector('h2');
    heading.setAttribute('tabindex', '-1');
    heading.focus();
  },
  toHunt: enterHunt,
  toSound: enterPractice,
  beginSound: () => {
    readyForSound = true;
    go(SOUND_STAGE);
    readQuestion();
  },
  readQuestion,
  retryExplanation: button => playExplanation(button.dataset.explanation),
  playCurrent: () => {
    if (recording.paused) {
      playRecording();
    } else {
      recordingPlay = null;
      recording.pause();
      updateRecordingControls();
      syncQuestMusic();
    }
  },
  answerSound: button => answerSound(button.dataset.material),
  nextSound: () => {
    soundStep = 1;
    soundAnswer = '';
    recordingStarted = false;
    recordingFailed = false;
    go(SOUND_STAGE);
    readQuestion();
  },
  chooseRegion: (button, event) => chooseRegion(button.dataset.region, event, button),
  nextHunt: () => {
    huntStep++;
    huntSolved = false;
    tapPoint = null;
    go(HUNT_STAGE);
    if (huntQuestions[huntStep]) readQuestion();
    else playExplanation('feedback-recap');
  },
  toCulture: () => {
    go(4);
    readQuestion();
  },
  chooseFestival: () => {
    cultureChoice = 'festival';
    render('.result.success');
    // Start the player on the answer tap so it can play celebration music after narration.
    celebrate('.scene-card.good', 'feedback-culture', questLines.right, rewardMusic);
  },
  chooseSports: () => { cultureChoice = 'sports'; render('[data-action="chooseSports"]', { keepMedia: true }); },
  toReward: () => {
    questMusicButton.hidden = true;
    go(5);
    if (options.mute || !options.effects) {
      finishRewardSpeech();
      return;
    }
    playRewardMusic();
    playAudio(`assets/voice-reward-sequence.mp3?v=${release}`, {
      onTimeUpdate: time => highlightPhrase(rewardPhrases.find(({ start, end }) => start <= time && time < end)?.key),
      after: finishRewardSpeech,
    });
  },
  reset,
};

screen.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button) {
    if (!button.disabled) {
      actions[button.dataset.action]?.(button, event);
      if (questMusicBlocked) syncQuestMusic(true);
    }
  } else if (event.target.closest('[data-hunt-photo]')) {
    chooseRegion('', event);
  }
});

function updateRecordingControls(message) {
  const status = $('recordingStatus');
  if (!status) return;
  const playing = !readingSoundQuestion && !recording.paused;
  const button = screen.querySelector('[data-action="playCurrent"]');
  button.disabled = readingSoundQuestion;
  button.textContent = playing ? '暫停聲音' : recordingStarted ? '▶ 繼續播放' : '▶ 播放聲音';
  status.textContent = message ?? (playing ? (recordingStarted ? '循環播放中' : '正在載入聲音…')
    : recordingStarted && !readingSoundQuestion ? '已暫停' : '');
  screen.querySelectorAll('[data-action="answerSound"]').forEach(button => {
    button.disabled = readingSoundQuestion || !recordingStarted;
  });
}

function playRecording() {
  if (!$('recordingStatus') || !canPlayRecordings()) return;
  const { key } = soundQuestions[soundStep];
  const source = audioData[key] || defaultRecordings[key];
  if (recording.getAttribute('src') !== source) recording.src = source;
  recording.loop = true;
  const attempt = recording.play();
  recordingPlay = attempt;
  syncQuestMusic();
  updateRecordingControls();
  attempt.then(() => {
    if (recordingPlay !== attempt) return;
    recordingStarted = true;
    updateRecordingControls();
  }).catch(error => {
    if (recordingPlay !== attempt) return;
    recordingPlay = null;
    syncQuestMusic();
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
    if (stage === SOUND_STAGE && readyForSound && soundAnswer !== soundQuestions[soundStep].answer) render();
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
  if (stage === SOUND_STAGE && readyForSound && soundAnswer !== soundQuestions[soundStep].answer) render();
};

$('saveSettings').addEventListener('click', () => {
  options = { mode: $('audioMode').value, skipVideo: $('openingMode').value === 'card',
    mute: $('muteAudio').checked, effects: $('soundEffects').checked };
  recordingStarted = false;
  recordingFailed = false;
  try { localStorage.setItem('saisiyat-options', JSON.stringify(options)); } catch {}
  if (stage === 5) {
    if (options.mute || !options.effects) questMusicButton.hidden = true;
    if (options.mute) {
      stopMedia();
      finishRewardSpeech();
    } else {
      if (!options.effects) {
        stopAudio(rewardMusic);
        if ($('rewardPrize').hidden) stopAudio(voice);
      } else if (rewardMusic.paused) playRewardMusic();
      if (!options.effects || !$('rewardPrize').hidden) {
        screen.querySelectorAll('[data-phrase]').forEach(button => { button.disabled = false; });
        $('rewardPrize').hidden = false;
        if (voice.paused) highlightPhrase();
      }
    }
    return;
  }
  render();
  const pending = screen.querySelector('[data-explanation-reader]:not([hidden])');
  if (pending) playExplanation(pending.dataset.explanationReader);
  else if (stage === SOUND_STAGE) playRecording();
});

if ('serviceWorker' in navigator && window.isSecureContext && location.protocol.startsWith('http')) {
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
