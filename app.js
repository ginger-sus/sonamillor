import './banc.js';
import { translate } from './textos.js';
import { paisatges, triaPaisatge } from './paisatges.js';
import { preses } from './estudi/magatzem.js';
import { approved, usableSample, read, write, reset, defaults, takes } from './dades.js';

const worker = (() => { try { return navigator.serviceWorker; } catch { return undefined; } })();
const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const stateKeys = ['lang','help','first','path','theme','ipa','hidden','rewards','motion','reminders'];
let state = read();
let catalogue, activeLesson, attempt, attemptURL, saved, recorder, timer, tick, installEvent;
let requestVersion = 0;
let asking = false;
let shortTake = false;
let startedAt = 0;
let questionIndex = 0;
let givenAnswer = null;
let heard = new Set();
let offlineStatus = '';
let lastPlayedSource = '';
let livePlayer = null;
const t = key => escape(translate(key, state.lang));
const ui = field => escape(field?.[state.lang] ?? field?.va ?? field);
const help = field => escape(field?.[state.help] ?? field?.va ?? field);
const language = {va:'ca-valencia',es:'es',en:'en'};
const paths = ['solo','class','oral'];
const portada = triaPaisatge();
const current = () => window.location.hash.slice(1).split('/');
const dateDue = days => Date.now() + days * 86400000;
let noticeTimer;
const say = key => {
  clearTimeout(noticeTimer);
  $('#notice').textContent = translate(key, state.lang);
  noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 5000);
};
const persist = () => {
  try { write(state); } catch { say('storage'); }
};
const button = (label, action, attrs = '', kind = '') =>
  `<button type="button" class="${kind}" data-action="${action}" ${attrs}>${t(label)}</button>`;
const nav = (label, target = label, kind = '') =>
  `<a class="${kind}" href="#${target}">${t(label)}</a>`;
const firstOptions = {'':'unspecified', va:'català/valencià', es:'castellano', en:'English', other:'other'};
const langOptions = {va:'català/valencià', es:'castellano', en:'English'};
const select = (label, field, choices) => `<label class="control">${t(label)}
  <select name="${field}" id="field-${field}">${Object.entries(choices).map(([v,label]) =>
    `<option value="${v}" ${state[field] === v ? 'selected' : ''}>${t(label)}</option>`).join('')}</select>
  </label>`;
const checkbox = (label, field) => `<label class="check"><input id="field-${field}" name="${field}" type="checkbox" ${state[field] ? 'checked' : ''}> ${t(label)}</label>`;
const pathControl = () => select('itinerary','path',Object.fromEntries(paths.map(key => [key,t(key)])));
const lessonLink = lesson => `practice/${encodeURIComponent(lesson.id)}`;
const packFiles = lesson => approved(lesson) ? lesson.samples.map(sample => sample.file) : [];

function render() {
  const [page, id] = current();
  const focus = document.activeElement?.id;
  stopAudio();
  $('#take')?.pause();
  document.documentElement.lang = language[state.lang];
  document.documentElement.dataset.theme = 'studio';
  document.documentElement.dataset.motion = String(state.motion);
  document.title = translate('title', state.lang);
  $('#skip').textContent = translate('skip', state.lang);
  const section = {'':'home', home:'home', reptes:'reptes', diagnose:'reptes', practice:'practice', mod:'practice', sheet:'practice', perfil:'perfil', discover:'home'}[page] ;
  document.body.dataset.page = page && page !== 'home' ? (id && page === 'practice' || page === 'reptes' ? 'run' : page === 'mod' ? 'practice' : page) : 'home';
  $('#nav').setAttribute('aria-label', translate('mainNav', state.lang));
  $('#nav').innerHTML = [['home','home'],['reptes','challenges'],['practice','path'],['perfil','profile']].map(([key,label]) =>
    `<a href="#${key}" id="nav-${key}" ${section === key ? 'aria-current="page"' : ''}>${icon(key)}<span>${t(label)}</span></a>`).join('');
  const selected = catalogue?.lessons.find(lesson => lesson.id === id);
  const screens = {
    practice: () => selected ? exercise() : modules(),
    mod: () => family(id),
    sheet: () => selected ? practice(selected) : modules(),
    reptes: exercise,
    progress,
    perfil: settings,
    diagnose,
    discover,
    home
  };
  $('#main').innerHTML = catalogue ? (screens[page] ?? home)() : `<p>${t('noCatalog')}</p>`;
  if(selected?.bank) $('sound-bank')?.setup(selected.bank,state.lang,state.help);
  drawWaves();
  if (focus) document.getElementById(focus)?.focus({preventScroll:true});
  if (timer) displayTimer();
}
const shortcutIcons = {
  pronounce: '<path d="M5 14V11a7 7 0 0 1 14 0v3M5 13h3v7H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm14 0h-3v7h3a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2Z"/>',
  journey: '<path d="M8 3h8v8a4 4 0 0 1-8 0V3ZM8 5H4v3a3 3 0 0 0 3 3h1m8-6h4v3a3 3 0 0 1-3 3h-1m-4 4v5m-4 1h8"/>',
  viewProgress: '<path d="M4 13h4v8H4zm6-5h4v13h-4zm6-5h4v18h-4z"/>',
  discover: '<path d="M12 14s5-5 5-8a5 5 0 0 0-10 0c0 3 5 8 5 8Z"/><circle cx="12" cy="6" r="1.5"/><path d="m3 20 4-5 5 3 5-3 4 5H3Z"/>',
  soundChallenge: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'
};
function home() {
  const next = nextLesson();
  const shortcuts = [
    ['pronounce', lessonLink(next)],
    ['journey', 'practice'],
    ['viewProgress', 'progress'],
    ['discover', 'discover'],
    ['soundChallenge', 'reptes']
  ];
  return `${portrait(next)}<section class="hero">
    <div class="hero-stage">
      <img class="scene-landscape" src="./imatges/${portada.id}.webp" width="1200" height="800" alt="" fetchpriority="high">
      <img class="scene-cast" src="./imatges/personatges.webp" width="850" height="850" alt="">
      <div class="hero-title">
        <h1 class="visually-hidden">SonaMillor · ${t('heroListen')} ${t('heroSpeak')}</h1>
        <img src="./imatges/logotip.webp" width="960" height="640" alt="">
      </div>
      <a class="hero-start" href="#${lessonLink(next)}"><span aria-hidden="true"></span>${t('start')}</a>
    </div>
    <nav class="hero-shortcuts" aria-label="${t('homeActions')}">
      ${shortcuts.map(([label,route]) => `<a href="#${route}" class="shortcut shortcut-${label}">
        <svg viewBox="0 0 24 24" aria-hidden="true">${shortcutIcons[label]}</svg><span>${t(label)}</span>
      </a>`).join('')}
    </nav>
    <p class="hero-caption"><strong>${t('cast')}</strong> · ${t('illustration')} <strong lang="ca-valencia">${portada.nom}</strong> <span lang="ca-valencia">· ${portada.comarca}</span></p>
  </section>`;
}
function discover() {
  return `<div class="practice-head"><h1>${t('discover')}</h1><p class="intro">${t('discoverIntro')}</p></div>
    <div class="landscapes">${paisatges.map(place => `
      <article class="scene-card">
        <img src="./imatges/${place.id}.webp" width="1200" height="800" alt="" loading="lazy">
        <div><h2 lang="ca-valencia">${place.nom}</h2><p class="muted" lang="ca-valencia">${place.comarca}</p>
        <p>${ui(place.descripcio)}</p>
        <a href="${place.font}" target="_blank" rel="noopener noreferrer">${t('placeSource')} <span lang="ca-valencia">· ${place.nom}</span></a></div>
      </article>`).join('')}</div>
    <div class="actions">${nav('practice','mod/mod-parla','secondary')}${nav('home','home','secondary')}</div>`;
}
function diagnose() {
  const playable = catalogue.lessons.find(lesson => approved(lesson) && lesson.questions.some(q => q.diagnostic));
  return `<section class="panel narrow"><h1>${t('diagnose')}</h1>
    ${select('firstLang','first',firstOptions)}${select('helpLang','help',langOptions)}
    <p>${t('selfCheck')}</p>
    <div class="actions">${catalogue.lessons.map(lesson =>
      `<button type="button" data-action="prefer" data-value="${escape(lesson.id)}">${ui(lesson.title)}</button>`).join('')}</div>
    ${playable ? `<a class="primary" href="?diagnostic#sheet/${encodeURIComponent(playable.id)}">${t('audio')}</a>` : `<p class="muted">${t('diagPending')}</p>`}
  </section>`;
}
const icons = {
  home: '<path d="M13 2.500 2 12h3v9.500h5.500V15h5v6.500H21V12h3z"/>',
  reptes: '<path d="M7 2.500h12v6.500a6 6 0 0 1-12 0zM7 4.500H2.500q0 6 5.300 7M19 4.500h4.500q0 6-5.300 7M13 15v3M8.500 21.500q0-3.500 4.500-3.500t4.500 3.500z"/>',
  practice: '<path d="M13 5.500Q9 2 2 3v16q7-1 11 2.500 4-3.500 11-2.500V3q-7-1-11 2.500zM13 5.500v16M17 8.500l3.500-.6M17 12.500l3.500-.6"/>',
  perfil: '<circle cx="13" cy="7.500" r="5"/><path d="M4 21.500q0-7 9-7t9 7z"/>',
  back: '<path d="M21 12H5M12 4.500 4.500 12l7.500 7.500"/>',
  forward: '<path d="M4 12h17M14 4.500l7.500 7.500-7.500 7.500"/>',
  play: '<path class="fill" d="M8 4.500v15q0 1.600 1.400.8l12-7.500q1.300-.8 0-1.600l-12-7.500Q8 2.900 8 4.500z"/>',
  stop: '<rect class="fill" x="6" y="5" width="14" height="14" rx="3"/>',
  speaker: '<path class="fill" d="M3 9v6h4.500l6 5V4l-6 5z"/><path d="M17 8.500q2.500 3.500 0 7M20 6q4.500 6 0 12"/>',
  mic: '<rect class="fill" x="9" y="1.500" width="8" height="13" rx="4"/><path d="M5.500 10.500a7.500 7.500 0 0 0 15 0M13 18v4M9 22h8"/>',
  phones: '<path d="M4 15v-2a9 9 0 0 1 18 0v2"/><rect class="phone" x="2.500" y="13" width="5" height="8.500" rx="2"/><rect class="phone" x="18.500" y="13" width="5" height="8.500" rx="2"/>',
  list: '<path d="M8.500 4H4v17.500h18V4h-4.500M8.500 2.500h9v4h-9zM8.500 13.500l3.200 3.300 5.800-6.300"/>',
  star: '<path class="star-fill" d="M13 1.800l3.100 6.500 7.100.9-5.200 5 1.300 7.100-6.300-3.400-6.300 3.400L8 14.200l-5.200-5 7.100-.9z"/>',
  bars: '<path d="M3 12.500h4.500v9H3zM11 7.500h4.500v14H11zM19 2.500h4.500v19H19z"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 26 24" aria-hidden="true">${icons[name]}</svg>`;
const lessonById = id => catalogue.lessons.find(lesson => lesson.id === id);
const familyOf = lesson => catalogue.families.find(entry => entry.lessons.includes(lesson.id));
const artOf = lesson => familyOf(lesson)?.art ?? 'boca';
/* L’itinerari ordena les lliçons segons la llengua de partida. */
const profileKey = () => state.first === 'va' ? 'va' : ['en','other'].includes(state.first) ? 'other' : 'es';
const orderedLessons = () => catalogue.itineraries[profileKey()].map(lessonById).filter(Boolean);
const finished = lesson => stars(lesson).every(Boolean);
function nextLesson() {
  const order = orderedLessons();
  const pending = [state.last,state.preferred].map(id => order.find(lesson => lesson.id === id)).find(lesson => lesson && !finished(lesson));
  return pending ?? order.find(lesson => !finished(lesson)) ?? order[0];
}

/* Les estrelles compten activitats fetes. No puntuen la pronunciació. */
const stars = lesson => [
  Boolean(lesson.bank?.length) && lesson.bank.every(q => state.solved[q.id]),
  Boolean(state.voice[lesson.id] || state.self[lesson.id]),
  Boolean(state.completed[lesson.id])
];
const starPath = 'M12 1.800l3.100 6.300 7 1-5 4.900 1.200 6.900L12 17.600l-6.300 3.300 1.200-6.900-5-4.900 7-1z';
const starCount = lessons => Math.floor(lessons.reduce((sum,lesson) => sum + stars(lesson).filter(Boolean).length, 0) / lessons.length);
function starRow(...lessons) {
  const count = starCount(lessons);
  return `<span class="stars"><span class="visually-hidden">${count} ${t('starsOf')}</span>${[0,1,2].map(i =>
    `<svg viewBox="0 0 24 23" aria-hidden="true" class="${i < count ? 'on' : ''}"><path d="${starPath}"/></svg>`).join('')}</span>`;
}

function portrait(next) {
  return `<section class="portrait scene-${portada.id}">
    <img class="portrait-scene" src="./imatges/${portada.id}.webp" alt="">
    <h1 class="portrait-logo"><img src="./imatges/logotip.webp" alt="SonaMillor. Sent el valencià. Fes-lo sonar."></h1>
    <div class="portrait-actions">
      <a class="go" href="#${lessonLink(next)}"><span class="disc">${icon('play')}</span><span>${t('start')}</span></a>
      <a class="option" href="#practice">${icon('list')}<span>${t('yourPath')}</span></a>
      <a class="option" href="#reptes">${icon('star')}<span>${t('challenges')}</span></a>
      <a class="option" href="#progress">${icon('bars')}<span>${t('progress')}</span></a>
    </div>
    <a class="place" href="#discover" lang="ca-valencia"><strong>${portada.nom}</strong> · ${portada.comarca}</a>
  </section>`;
}
const pathHead = title => `<div class="path-head"><img src="./imatges/mapa.webp" alt=""><h1>${title}</h1></div>`;
function modules() {
  const next = nextLesson();
  return `${pathHead(t('pathTitle1') + '<br>' + t('pathTitle2'))}
  <ol class="path">${catalogue.families.map((entry,i) => `<li class="module m${i + 1}"><a href="#mod/${entry.id}">
    <span class="number" aria-hidden="true">${i + 1}</span>
    <span class="module-text"><strong>${ui(entry.title)}</strong>${entry.subtitle ? `<small>${ui(entry.subtitle)}</small>` : ''}${starRow(...entry.lessons.map(lessonById))}</span>
    <img src="./imatges/${entry.art}.webp" alt=""></a></li>`).join('')}</ol>
  <section class="route"><h2 id="route-title">${t('profileTitle')}</h2>
    <div class="profiles" role="group" aria-labelledby="route-title">${['es','other','va'].map(key =>
      `<button type="button" id="profile-${key}" data-action="profile" data-value="${key}" aria-pressed="${profileKey() === key}">${t('profile-' + key)}</button>`).join('')}</div>
    <p>${t('why-' + profileKey())}</p>
    <a class="next-up" href="#${lessonLink(next)}"><span>${t('nextUp')}</span><strong>${ui(next.title)}</strong>${icon('forward')}</a>
    <details><summary>${t('fullOrder')}</summary><ol class="order">${orderedLessons().map(lesson =>
      `<li><a href="#${lessonLink(lesson)}">${ui(lesson.title)}</a>${finished(lesson) ? ` <span class="done">${t('doneShort')}</span>` : ''}</li>`).join('')}</ol></details>
  </section>
  <p class="small">${t('starsHelp')}</p>`;
}
function family(id) {
  const index = catalogue.families.findIndex(entry => entry.id === id);
  const entry = catalogue.families[index];
  if (!entry) return modules();
  return `<div class="run-head"><a class="back" href="#practice" aria-label="${t('back')}">${icon('back')}</a><h1>${ui(entry.title)}</h1></div>
  <ol class="path lessons">${entry.lessons.map(lessonById).map((lesson,i) => `<li class="module m${index + 1}"><a href="#${lessonLink(lesson)}">
    <span class="number" aria-hidden="true">${i + 1}</span>
    <span class="module-text"><strong>${ui(lesson.title)}</strong><small>${ui(lesson.objective)}</small>${starRow(lesson)}</span></a></li>`).join('')}</ol>
  <img class="family-art" src="./imatges/${entry.art}.webp" alt="">`;
}

/* Les veus de l’estudi sonen només en este dispositiu, abans de la revisió. */
const playable = (lesson,sample) => sample.local || lesson.review.status === 'approved';
const trialKey = 'sonamillor-veus-prova';
let trialVoice = null;
async function loadTrialVoice() {
  try {
    const voice = localStorage.getItem(trialKey);
    if (!voice) return;
    const files = new Map((await preses(voice)).map(entry => [entry.id,URL.createObjectURL(entry.blob)]));
    if (!files.size) return;
    trialVoice = voice;
    for (const lesson of catalogue.lessons) {
      const local = [
        ...lesson.bank.flatMap(q => q.takes.map(take => ({id:'local-' + take.id,file:files.get(take.id),role:'quiz',bank:take.id,transcript:take.text}))),
        ...lesson.reference.map((entry,i) => ({id:'local-ref-' + lesson.id + i,file:files.get(entry.id),role:'reference',transcript:entry.text}))
      ].filter(sample => sample.file).map(sample => ({...sample,local:true}));
      lesson.samples = [...local,...lesson.samples];
    }
  } catch { /* Sense veus locals, l’app continua igual. */ }
}

/* Un recorregut és una seqüència de preguntes i pràctiques en veu alta. */
let run = null;
function startRun(page) {
  run = null;
  if (!catalogue) return;
  if (page === 'reptes') {
    const all = catalogue.lessons.flatMap(lesson => (lesson.bank ?? []).map(q => ({kind:'question',q,lesson})));
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i],all[j]] = [all[j],all[i]];
    }
    run = {challenge:true, steps:all.slice(0,5)};
  } else if (page === 'practice' && activeLesson) {
    const lesson = activeLesson;
    run = {steps:[
      ...(lesson.bank ?? []).map(q => ({kind:'question',q,lesson})),
      {kind:'voice',lesson,text:lesson.practiceWord ?? lesson.words[0],image:lesson.practiceImage},
      {kind:'voice',lesson,text:lesson.phrases[0],phrase:true}
    ]};
  } else return;
  run.i = 0;
  run.picked = null;
  /* Quan hi haja preses aprovades amb bank «<id>-A» i «<id>-B», la pregunta passa a ser d’escolta. */
  for (const step of run.steps) {
    if (step.kind !== 'question') continue;
    step.order = Math.random() < .5 ? [0,1] : [1,0];
    const clips = ['A','B'].map(side => step.lesson.samples.find(sample =>
      sample.bank === step.q.id + '-' + side && usableSample(sample) && playable(step.lesson,sample)));
    /* «contrast»: es pregunta què ha sonat. «model»: s’escolta la forma bona després de respondre. */
    const listening = step.q.audio === 'contrast' && clips.every(Boolean);
    step.answer = listening ? Math.floor(Math.random() * 2) : step.q.answer;
    if (listening) step.sound = clips[step.answer];
    else if (step.q.audio === 'model') step.models = clips.filter(Boolean);
  }
}
const idleWave = kind => `<svg class="wave ${kind}" viewBox="0 0 124 36" aria-hidden="true">${Array.from({length:18},(_,i) =>
  `<rect x="${i * 7}" y="16" width="4" height="4" rx="2"/>`).join('')}</svg>`;
function exercise() {
  if (!run) return modules();
  const step = run.steps[run.i];
  const title = step.kind === 'voice' ? t('practiseCompare') : ui(step.lesson.title);
  const total = run.steps.length;
  return `<div class="run">
    <div class="run-head"><a class="back" id="run-back" href="#${run.challenge ? 'home' : 'mod/' + familyOf(activeLesson).id}" aria-label="${t('back')}">${icon('back')}</a><h1>${title}</h1></div>
    <div class="steps"><progress max="${total}" value="${run.i + 1}" aria-label="${t('step')} ${run.i + 1}/${total}"></progress><span aria-hidden="true">${run.i + 1}/${total}</span></div>
    ${step.kind === 'voice' ? voiceStep(step) : questionStep(step)}
  </div>`;
}
const nextButton = (enabled = true) => button(run.i + 1 < run.steps.length ? 'continue' : 'finish','next-step',`id="next-step" ${enabled ? '' : 'disabled'}`,'next')
  .replace('</button>', icon('forward') + '</button>');
function theory(id) {
  const entry = catalogue.theory?.find(item => item.questions.includes(id));
  if (!entry) return '';
  return `<details class="theory"><summary>${t('theory')}</summary><div lang="${language[state.help]}"><p>${help(entry.rule)}</p>
    <p><strong>${t('theoryHow')}</strong> ${help(entry.how)}</p>
    <p><strong>${t('theoryMore')}</strong> <span lang="ca-valencia">${escape(entry.examples)}</span></p></div></details>`;
}
function questionStep(step) {
  const {q,sound,answer} = step;
  const picked = run.picked;
  const answered = picked !== null;
  const right = picked === answer;
  const tip = answered ? q.hint : step.lesson.hint;
  const models = step.models?.length ? step.models : null;
  const label = sound ? null : models ? answered ? 'hearModel' : 'modelAfter' : 'pendingAudio';
  return `<div class="ask">${icon('phones')}<h2>${sound ? t('listenPick') : ui(q.prompt)}</h2></div>
    <div class="listen">
      <button type="button" class="speaker" id="speaker" data-action="play-item" aria-label="${t(label ?? 'audio')}" ${sound || models && answered ? '' : 'disabled'}>${icon('speaker')}</button>
      ${idleWave('blue')}${label ? `<span class="soon">${t(label)}</span>` : ''}
    </div>
    <div class="choices">${step.order.map((i,place) => {
      const [word,ipa,context] = q.items[i];
      const reveal = answered || sound;
      const mark = !answered ? '' : i === answer && right ? 'right' : i === picked ? 'wrong' : '';
      return `<button type="button" id="choice-${place}" data-action="choose" data-value="${i}" class="choice c${place} ${mark} ${context.length > 6 ? 'long' : ''}" ${answered ? 'disabled' : ''} lang="ca-valencia">
        <strong>${escape(context)}</strong>${reveal ? `<span class="ipa">${context === word ? '' : escape(word) + ' '}${escape(ipa)}</span>` : ''}</button>`;
    }).join('')}</div>
    <div class="tip"><img src="./imatges/pista.webp" alt=""><div><h3>${t('tip')}</h3><p id="feedback" tabindex="-1" role="status">${answered ? `<strong>${t(right ? 'check' : 'notYet')}</strong> ` : ''}<span lang="${language[state.help]}">${help(tip)}</span>${answered && q.avl !== undefined ? `<small class="avl">${q.avl ? t('avl-' + q.avl) : ''}${q.avl ? ' · ' : ''}${escape(q.ref).replace('EOV ', t('oralStandard') + ', § ')}</small>` : ''}</p>${answered ? theory(q.id) : ''}</div></div>
    <div class="run-actions">${button('retry','again',`id="again" ${answered && !right ? '' : 'disabled'}`,'outline')}
    ${nextButton(answered)}</div>
    <audio id="player" hidden></audio>`;
}
function voiceStep(step) {
  const {lesson,text,phrase} = step;
  const reference = lesson.samples.find(sample => sample.role !== 'quiz' && usableSample(sample) &&
    playable(lesson,sample) && sample.transcript === text);
  step.sound = reference || null;
  return `<div class="say"><div class="bubble ${phrase ? 'phrase' : ''}"><p>${t(phrase ? 'repeatPhrase' : 'repeatWord')}</p><strong lang="ca-valencia">${escape(text)}</strong></div>
      <img src="./imatges/${step.image ?? artOf(lesson)}.webp" alt=""></div>
    <div class="track reference"><button type="button" data-action="play-item" aria-label="${t('audio')}: ${t('reference')}" ${reference ? '' : 'disabled'}>${icon('play')}</button>
      <span>${t('reference')}</span>${idleWave('blue')}${reference ? '' : `<small>${t('pendingShort')}</small>`}</div>
    <div class="track mine"><button type="button" data-action="play-take" aria-label="${t('audio')}: ${t('yourTake')}" ${attemptURL ? '' : 'disabled'}>${icon('play')}</button>
      <span>${t('yourTake')}</span><svg class="wave violet" id="take-wave" viewBox="0 0 124 36" aria-hidden="true"></svg>${attemptURL ? '' : `<small>${t('emptyShort')}</small>`}</div>
    ${attemptURL ? `<audio id="take" src="${escape(attemptURL)}"></audio>` : ''}
    <button type="button" class="mic ${recorder ? 'live' : ''}" id="record-button" data-action="${recorder ? 'stop' : 'record'}" ${asking ? 'disabled' : ''}>${icon(recorder ? 'stop' : 'mic')}<span>${t(recorder ? 'stopShort' : 'record')}</span></button>
    ${reference ? '' : `<p class="small">${t('noReference')}</p>`}
    <div class="run-actions two">
      <button type="button" class="soft" data-action="compare" id="compare" ${reference && attemptURL ? '' : 'disabled'}>${icon('play')}${t('compare')}</button>
      <button type="button" class="outline" data-action="record" id="again" ${attemptURL && !recorder && !asking ? '' : 'disabled'}>${t('retry')}</button>
      ${nextButton(!recorder && !asking)}
    </div>
    <div class="links">${button('aloud','aloud','','link')}${attemptURL ? saved ? button('discard','discard','id="discard"','link') : button('keep','keep','id="keep"','link') : ''}
      <a class="link" href="#sheet/${encodeURIComponent(lesson.id)}">${t('fullSheet')}</a></div>
    <p class="small">${t('privacy')}</p>
    <audio id="player" hidden></audio>`;
}
function choose(index) {
  const step = run?.steps[run.i];
  if (!step || step.kind !== 'question' || run.picked !== null) return;
  if (step.sound && !heard.has(step.sound.id)) { say('listenFirst'); return; }
  run.picked = index;
  if (index === step.answer) { state.solved[step.q.id] = true; persist(); }
  stopAudio();
  render();
  $('#feedback')?.focus({preventScroll:true});
}
async function nextStep() {
  if (!run) return;
  stopAudio();
  if (run.i + 1 < run.steps.length) {
    if (run.steps[run.i].kind === 'voice') setAttempt(null);
    run.i++;
    run.picked = null;
    render();
    $('#main').focus({preventScroll:true});
    window.scrollTo(0,0);
    return;
  }
  const challenge = run.challenge;
  if (!challenge) {
    const lesson = activeLesson;
    state.completed[lesson.id] = {published:approved(lesson),technical:Boolean(lesson.technical)};
    if (!lesson.technical && !(lesson.id in state.due)) state.due[lesson.id] = dateDue(1);
    persist();
  }
  window.location.hash = 'progress';
  if (challenge) setTimeout(() => say('challengeDone'), 100);
}
let waveFor = null;
let wavePeaks = null;
async function drawWaves() {
  const target = $('#take-wave');
  if (!target) return;
  const paint = peaks => {
    target.innerHTML = peaks.map((p,i) => { const h = Math.max(4, p * 34); return `<rect x="${i * 7}" y="${18 - h / 2}" width="4" height="${h}" rx="2"/>`; }).join('');
  };
  if (!attempt) { paint(Array(18).fill(0)); return; }
  if (waveFor === attempt && wavePeaks) { paint(wavePeaks); return; }
  const blob = attempt;
  paint(Array(18).fill(0));
  try {
    const context = new AudioContext();
    const data = (await context.decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
    context.close();
    const size = Math.floor(data.length / 18);
    const levels = Array.from({length:18},(_,i) => {
      let sum = 0;
      for (let k = i * size; k < (i + 1) * size; k++) sum += data[k] * data[k];
      return Math.sqrt(sum / size);
    });
    const top = Math.max(...levels, .001);
    wavePeaks = levels.map(level => level / top);
    waveFor = blob;
    if (blob === attempt && $('#take-wave')) { $('#take-wave').innerHTML = ''; drawWaves(); }
  } catch { /* La gravació es pot escoltar encara que no se’n puga dibuixar l’ona. */ }
}
function sampleButton(lesson, sample, label) {
  return `<button type="button" data-action="reference" data-value="${escape(sample.id)}"${sample.file === lastPlayedSource ? ' aria-pressed="true"' : ''}>${label}</button>`;
}
function listening(lesson) {
  const q = lesson.questions[questionIndex];
  if (!q) return '';
  const position = ['A','B','X'];
  const samples = q.clips.map(id => lesson.samples.find(sample => sample.id === id));
  const mask = state.hidden && !givenAnswer;
  return `<section class="panel"><h2>${t('questions')} · ${q.mode.toUpperCase()}</h2>
    <p>${q.prompt ? ui(q.prompt) : t(q.mode === 'abx' ? 'abx' : 'heard')}</p>
    ${checkbox('hideText','hidden')}
    <div class="actions">${samples.map((sample,i) => sampleButton(lesson,sample, `${t('audio')} ${position[i]}`)).join('')}</div>
    <audio id="quiz-player" controls hidden aria-label="${t('audio')}"></audio>
    ${mask ? '' : `<p lang="ca-valencia">${samples.map((sample,i) => `${position[i]} · ${escape(sample.transcript)} (${escape(sample.locality ?? sample.variety)})`).join(' / ')}</p>`}
    <div class="actions">${q.options.map(option => `<button type="button" data-action="answer" data-value="${escape(option.id)}" ${givenAnswer ? 'disabled' : ''}>${ui(option.label)}</button>`).join('')}</div>
    ${givenAnswer ? `<p class="feedback" id="answer-feedback" tabindex="-1" lang="${language[state.help]}"><strong lang="${language[state.lang]}">${t(givenAnswer.correct ? 'right' : 'retryFeedback')}</strong> ${help(q.explanation)}</p>
      ${button('continue','next-question','id="continue-question"','primary')}` : ''}
  </section>`;
}
function references(lesson) {
  const clips = lesson.samples.filter(sample => sample.role !== 'quiz');
  return `<section class="panel span"><h2>${t('audio')}</h2>
    ${clips.length ? `<ul class="sample-list">${clips.map(sample => `<li>${sampleButton(lesson,sample,t(sample.pace ?? 'audio'))}
      <span lang="ca-valencia">${escape(sample.transcript)} · ${escape(sample.locality ?? sample.variety)}</span></li>`).join('')}</ul>`
      : `<p class="muted">${t('noAudio')}</p>
      ${lesson.id === 'enllac' ? `<div class="actions">${['slow','natural','pauseTake'].map(key => button(key,'unavailable','disabled')).join('')}</div>` : ''}
      ${lesson.kind === 'variants' ? `<p>${t('noLocation')}</p>` : ''}`}
  </section>`;
}
function recording() {
  return `<section class="panel recording"><h2>${t('recordTitle')}</h2>
    <p class="muted">${t('privacy')}</p>
    <div class="actions">${recorder ? button('stop','stop','id="record-button"','primary')
      : button(asking ? 'requesting' : (attempt ? 'retry' : 'record'),'record',`id="record-button" ${asking ? 'disabled' : ''}`,'primary')}</div>
    ${recorder ? `<p role="status">${t('recording')}</p>` : ''}
    ${attemptURL ? `<div><p>${t('attempt')}</p><audio id="take" src="${escape(attemptURL)}" controls aria-label="${t('attempt')}"></audio></div>
       <div class="actions">
       ${activeLesson?.samples.some(s => s.role !== 'quiz' && usableSample(s)) ? button('compare','compare','id="compare"') : ''}
       ${saved ? button('discard','discard','id="discard"') : button('keep','keep','id="keep"')}
       </div>` : ''}
    <details><summary>${t('fallback')}</summary><p>${t('feedbackSource')}</p></details>
    ${button('self','self','id="self"')}
  </section>`;
}
function pathPanel() {
  if (state.path === 'solo') return '';
  return `<section class="panel span"><h2>${t(state.path)}</h2>
    <p>${t(state.path === 'class' ? 'classText' : 'oralText')}</p>${state.path === 'oral' ?
      `<p>${t('oralPrompt')}</p>${button(timer ? 'stopTimer' : 'timer','timer','id="timer-button"')} <span id="countdown" role="timer"></span>` : ''}</section>`;
}
function practice(lesson) {
  const released = approved(lesson);
  const hideMaterial = released && state.hidden && Boolean(lesson.questions[questionIndex]);
  const words = lesson.words.map(word => `<li>${lesson.stress?.[word] === word ? '<strong>' + escape(word) + '</strong>' : escape(word)}</li>`).join('');
  return `<div class="practice-head"><a class="back" href="#${lessonLink(lesson)}" aria-label="${t('back')}">${icon('back')}</a><div class="section-title">
    <p class="eyebrow">${t(released ? lesson.kind : 'draft')} · ${escape(lesson.estimatedMinutes)} min</p>${pathControl()}</div>
    <h1>${ui(lesson.title)}</h1><p class="intro">${ui(lesson.objective)}</p>
    ${lesson.technical ? `<p class="tag">${t('testFlag')}</p>` : released ? '' : `<p class="tag">${t('pending')}</p>`}
  </div>
  ${released ? listening(lesson) : ''}
  <div class="workbench" ${hideMaterial ? 'hidden' : ''}>
    ${pathPanel()}
    <section class="panel"><h2>${t('entries')}</h2><ul class="words" lang="ca-valencia">${words}</ul>
      <h3>${t('sentences')}</h3><ul class="phrases" lang="ca-valencia">${lesson.phrases.map(phrase => `<li>${escape(phrase)}</li>`).join('')}</ul>
      <details ${state.ipa ? 'open' : ''}><summary>${t('hint')}</summary><p lang="${language[state.help]}">${help(lesson.hint)}</p>
      ${state.ipa && (lesson.review.ipa || lesson.focus) ? `<p>${released ? t('ipa') : t('tentative')} · <span class="ipa">${escape(lesson.review.ipa ?? lesson.focus)}</span></p>` : ''}</details>
      ${checkbox('ipa','ipa')}
    </section>
    ${lesson.bank ? '<sound-bank class="panel span"></sound-bank>' : ''}
    ${recording()}
    ${references(released ? lesson : {...lesson,samples:[]})}
    <audio id="player" controls hidden aria-label="${t('audio')}"></audio>
  </div>
  <div class="actions bottom">${button('complete','complete',`id="finish" ${released && questionIndex < lesson.questions.length ? 'disabled' : ''}`,'primary')}
    ${button(released ? 'download' : 'offline','download','id="download"')}
    <span id="offline-state">${offlineStatus ? t(offlineStatus) : ''}</span>
  </div>
  ${lesson.sources.map(id => catalogue.sources[id]).filter(Boolean).map(source =>
    `<p class="muted">${t('source')} · <a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)}</a></p>`).join('')}`;
}
function progress() {
  const completions = Object.values(state.completed);
  const newAnswers = Object.values(state.answers).filter(a => a.novel && !a.technical);
  const views = [
    ['finished',completions.filter(entry => entry.published && !entry.technical).length],
    ['previews',completions.filter(entry => !entry.published).length],
    ['recognised',newAnswers.filter(a => a.correct).length + ' / ' + newAnswers.length],
    ['production',Object.keys(state.self).length]
  ];
  const due = catalogue.lessons.filter(lesson => state.due[lesson.id] && state.due[lesson.id] <= Date.now());
  const total = catalogue.lessons.length * 3;
  const got = catalogue.lessons.reduce((sum,lesson) => sum + stars(lesson).filter(Boolean).length, 0);
  const pct = Math.round(got / total * 100);
  const by = id => catalogue.families.find(entry => entry.id === id).lessons.map(lessonById).every(finished);
  const done = [catalogue.lessons.some(lesson => stars(lesson)[0]), catalogue.lessons.some(lesson => stars(lesson)[1]), by('mod-palatals'), by('mod-parla')];
  return `<div class="progress-head"><img src="./imatges/crono.webp" alt=""><h1>${t('yourProgress')}</h1></div>
  <div class="ring"><svg viewBox="0 0 240 150" aria-hidden="true">
      <g fill="#ffc21a"><path d="M6 34q-6-9 4-11 17 3 27 20 2 6-4 4zM33 14q0-9 8-5 10 9 12 20-1 6-6 2zM9 66q-3-7 5-8 11-1 17 3 4 4-1 6-11 4-21-1zM6 100q-3-9 9-13 13-4 20-3 5 3 1 8-12 12-24 14-5 0-6-6zM32 104q0-7 6-9 5 0 3 6-4 7-9 3z"/>
      <path d="M234 34q6-9-4-11-17 3-27 20-2 6 4 4zM207 8q2-9 10-3 2 5-14 25-7 6-6-3zM231 66q3-7-5-8-11-1-17 3-4 4 1 6 11 4 21-1zM232 100q3-9-9-13-13-4-20-3-5 3-1 8 12 12 24 14 5 0 6-6zM208 112q0-7-6-9-5 0-3 6 4 7 9 3z"/></g>
      <circle cx="120" cy="82" r="58" fill="#fff" stroke="#e9ecf6" stroke-width="17"/>
      <circle class="ring-value" cx="120" cy="82" r="58" fill="none" stroke="url(#g)" stroke-width="17" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(90 120 82)" ${pct ? '' : 'visibility="hidden"'}/>
      <defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="62" y1="82" x2="178" y2="82" gradientTransform="rotate(-90 120 82)"><stop offset="0" stop-color="#12b36a"/><stop offset=".48" stop-color="#1fc977"/><stop offset=".52" stop-color="#ffd338"/><stop offset="1" stop-color="#ffab1a"/></linearGradient></defs>
    </svg><img class="crown" src="./imatges/corona.webp" alt="">
    <p><strong>${pct}%</strong><span>${t('global')}</span></p></div>
  <section class="level"><img src="./imatges/medalla.webp" alt=""><div><h2>${t('level')} ${1 + Math.floor(got / 3)}</h2><p>${t('keepGoing')}</p></div></section>
  ${state.rewards ? `<section class="achievements"><h2>${t('achievements')}</h2><div>${done.map((ok,i) =>
    `<button type="button" data-action="achievement" data-value="${i + 1}" class="${ok ? 'on' : ''}"><img src="./imatges/h${i + 1}.webp" alt="${t(ok ? 'earned' : 'toEarn')}. ${t('ach' + (i + 1))}"></button>`).join('')}</div></section>` : ''}
  <p class="small">${t('globalHelp')}</p>
  <details class="panel"><summary>${t('moreData')}</summary>
  <dl class="data">${views.map(([label,value]) => `<div><dt>${t(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>
  <p class="muted">${t('newStats')}</p><h2>${t('review')}</h2>
  ${state.reminders ? `<p>${t(due.length ? 'due' : 'noDue')}</p>` : ''}
  <div class="actions">${catalogue.lessons.filter(lesson => state.completed[lesson.id] || due.includes(lesson)).map(lesson =>
    `<a class="secondary" href="#${lessonLink(lesson)}">${ui(lesson.title)}</a>`).join('') || `<p>${t('noActivity')}</p>`}</div></details>
  <img class="cat" src="./imatges/gat.webp" alt="">`;
}
function settings() {
  return `<h1>${t('profile')}</h1><div class="actions quick">${nav('yourProgress','progress','secondary')}${nav('diagnose','diagnose','secondary')}${nav('discover','discover','secondary')}${installEvent ? button('install','install') : ''}</div>
    <section class="panel studio"><h2>${t('studioTitle')}</h2><p>${t(trialVoice ? 'studioOn' : 'studioText')}</p><div class="actions"><a class="secondary" href="./estudi/">${t('studioOpen')}</a>${trialVoice ? button('studioOff','trial-off') : ''}</div></section><div class="workbench">
    <section class="panel"><h2>${t('settings')}</h2>
      ${select('uiLang','lang',langOptions)}${select('helpLang','help',langOptions)}${select('firstLang','first',firstOptions)}
      ${pathControl()}${checkbox('ipa','ipa')}${checkbox('rewards','rewards')}${checkbox('motion','motion')}${checkbox('reminders','reminders')}
    </section>
    <section class="panel span"><h2>${t('about')}</h2><p>${t('aboutText')}</p><p>${t('privacy')}</p>${button('clearData','reset','id="reset"')}</section>
  </div>`;
}

function stopAudio() {
  livePlayer?.pause();
  livePlayer = null;
  lastPlayedSource = '';
}
function setAttempt(blob, kept = false) {
  if (attemptURL) URL.revokeObjectURL(attemptURL);
  attempt = blob;
  attemptURL = blob ? URL.createObjectURL(blob) : null;
  saved = kept;
}
function stopTimer() {
  clearInterval(tick);
  timer = null;
}
function displayTimer() {
  const target = $('#countdown');
  if (target && timer) {
    const seconds = Math.max(0, Math.ceil((timer - Date.now()) / 1000));
    target.textContent = Math.floor(seconds/60) + ':' + String(seconds % 60).padStart(2,'0');
    if (!seconds) { stopTimer(); render(); say('timeUp'); }
  }
}
function disposePractice() {
  requestVersion++;
  asking = false;
  if (recorder?.state !== undefined && recorder.state !== 'inactive') recorder.stop();
  recorder?.stream.getTracks().forEach(track => track.stop());
  recorder = undefined;
  stopAudio();
  setAttempt(null);
  stopTimer();
  givenAnswer = null;
  heard = new Set();
  questionIndex = 0;
  offlineStatus = '';
}
async function route(shiftFocus = true) {
  disposePractice();
  $('#notice').textContent = '';
  const [page,id] = current();
  activeLesson = ['practice','sheet'].includes(page) ? catalogue?.lessons.find(lesson => lesson.id === id) : undefined;
  startRun(page);
  if (activeLesson) {
    state.last = id;
    const diagnostic = new URLSearchParams(location.search).has('diagnostic');
    if (diagnostic) history.replaceState(null, '', location.pathname + location.hash);
    const diagnosticIndex = activeLesson.questions.findIndex(question => question.diagnostic);
    questionIndex = diagnostic && diagnosticIndex >= 0 ? diagnosticIndex : (state.checkpoints[id] ?? 0);
    persist();
  }
  render();
  if (shiftFocus) $('#main').focus();
  if (!activeLesson) return;
  const lesson = activeLesson;
  const version = requestVersion;
  try {
    const blob = await takes('readonly', store => store.get(id));
    if (blob && requestVersion === version && !attempt && !asking && !recorder) { setAttempt(blob,true); render(); }
  } catch { /* Storage is optional for an unsaved attempt. */ }
  if (worker?.controller) {
    /* La primera vegada que s’obri una lliçó, se’n guarden les veus per a usar-la sense connexió. */
    const available = await packet('has',id,[]) || (approved(lesson) && await packet('download',id,packFiles(lesson)));
    if (available && requestVersion === version) {
      offlineStatus = 'offlineReady';
      const target = $('#offline-state');
      if (target) target.textContent = translate(offlineStatus,state.lang);
    }
  }
}
async function beginRecording() {
  if (asking || recorder || !activeLesson) return;
  const version = requestVersion;
  asking = true;
  stopAudio();
  render();
  let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('unavailable');
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (version !== requestVersion) return;
    const formats = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'];
    const mimeType = formats.find(type => MediaRecorder.isTypeSupported(type));
    const takeRecorder = new MediaRecorder(stream,mimeType ? {mimeType} : undefined);
    const chunks = [];
    takeRecorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
    takeRecorder.addEventListener('stop', () => {
      stream.getTracks().forEach(track => track.stop());
      if (version !== requestVersion) return;
      recorder = undefined;
      if (chunks.length && !shortTake) {
        setAttempt(new Blob(chunks,{type:takeRecorder.mimeType}));
        state.voice[activeLesson.id] = true;
        persist();
      }
      render();
      if (shortTake) say('tooShort');
      else if (!chunks.length) say('micError');
    }, {once:true});
    shortTake = false;
    startedAt = performance.now();
    takeRecorder.start(250);
    recorder = takeRecorder;
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    if (version === requestVersion) say('micError');
  } finally {
    if (version === requestVersion) { asking = false; render(); }
    else stream?.getTracks().forEach(track => track.stop());
  }
}
async function playReference(sample) {
  if (!sample || !usableSample(sample)) return;
  const player = sample.role === 'quiz' ? ($('#quiz-player') ?? $('#player')) : $('#player');
  if (!player) return;
  const source = sample.file;
  const wasPlaying = livePlayer === player && lastPlayedSource === source && !player.paused;
  stopAudio();
  $('#take')?.pause();
  document.querySelectorAll('[data-action="reference"][aria-pressed]').forEach(control => control.setAttribute('aria-pressed','false'));
  player.hidden = false;
  if (wasPlaying) return;
  lastPlayedSource = source;
  livePlayer = player;
  player.src = source;
  const controls = [...document.querySelectorAll('[data-action="reference"]')].filter(control => control.dataset.value === sample.id);
  const clear = () => controls.forEach(control => control.setAttribute('aria-pressed','false'));
  player.onended = clear;
  player.onpause = clear;
  player.onplay = () => controls.forEach(control => control.setAttribute('aria-pressed','true'));
  try { await player.play(); heard.add(sample.id); }
  catch { if (livePlayer === player) say('playError'); }
}
async function playStep(step) {
  const [first,second] = step.sound ? [step.sound] : step.models ?? [];
  await playReference(first);
  if (second && livePlayer) livePlayer.addEventListener('ended', () => {
    if (run?.steps[run.i] === step) playReference(second);
  }, {once:true});
}
function packet(type,id,files) {
  return new Promise(resolve => {
    const controller = worker?.controller;
    if (!controller) { resolve(false); return; }
    const channel = new MessageChannel();
    const timeout = setTimeout(() => { channel.port1.close(); resolve(false); }, 20000);
    channel.port1.onmessage = event => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data);
    };
    controller.postMessage({type,id,files},[channel.port2]);
  });
}
function submitAnswer(value) {
  const q = activeLesson?.questions[questionIndex];
  if (!q || givenAnswer || !q.options.some(option => option.id === value)) return;
  if (q.clips.some(id => !heard.has(id))) { say('listenFirst'); return; }
  const correct = q.answerIds.includes(value);
  givenAnswer = {correct};
  const technical = Boolean(activeLesson.technical);
  state.answers[activeLesson.id + '/' + q.id] ??= {correct, novel:Boolean(q.novel), technical};
  if (!technical) state.due[activeLesson.id] = correct && state.due[activeLesson.id] > Date.now()
    ? state.due[activeLesson.id] : correct ? dateDue(3) : Date.now();
  persist();
  stopAudio();
  render();
  $('#answer-feedback')?.focus();
}

document.addEventListener('change', event => {
  const field = event.target.name;
  if (!stateKeys.includes(field)) return;
  const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
  state[field] = value;
  if (field === 'path' && value !== 'oral') stopTimer();
  stopAudio();
  persist();
  render();
});
document.addEventListener('click', async event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const {action,value} = control.dataset;
  const lesson = activeLesson;
  try {
    switch (action) {
      case 'achievement': say('ach' + value); break;
      case 'trial-off': localStorage.removeItem(trialKey); window.location.reload(); break;
      case 'profile':
        state.first = value;
        state.last = null;
        state.preferred = null;
        persist();
        render();
        break;
      case 'choose': choose(Number(value)); break;
      case 'again': run.picked = null; render(); $('#choice-0')?.focus(); break;
      case 'next-step': await nextStep(); break;
      case 'aloud':
        state.voice[lesson.id] = true;
        persist();
        say('aloudDone');
        break;
      case 'play-item': await playStep(run.steps[run.i]); break;
      case 'play-take': {
        const player = $('#take');
        if (!player) break;
        if (player.paused) { stopAudio(); await player.play(); } else player.pause();
        break;
      }
      case 'prefer':
        state.preferred = value;
        persist();
        window.location.hash = 'practice/' + encodeURIComponent(value);
        break;
      case 'timer':
        if (timer) stopTimer();
        else {
          timer = Date.now() + 60000;
          tick = setInterval(displayTimer,250);
        }
        render();
        break;
      case 'record': await beginRecording(); break;
      case 'stop':
        if (recorder?.state === 'recording') {
          shortTake = performance.now() - startedAt < 1000;
          recorder.stop();
        }
        break;
      case 'keep':
        if (!attempt) break;
        {
          const blob = attempt;
          await takes('readwrite',store => store.put(blob,lesson.id));
          if (lesson === activeLesson && blob === attempt) { saved = true; render(); say('saved'); }
        }
        break;
      case 'discard':
        await takes('readwrite',store => store.delete(lesson.id));
        if (lesson === activeLesson) { setAttempt(null); render(); $('#record-button')?.focus(); }
        break;
      case 'self':
        state.self[lesson.id] = 'self';
        state.voice[lesson.id] = true;
        persist();
        say('assessed');
        break;
      case 'reference':
        await playReference(lesson.samples.find(sample => sample.id === value));
        break;
      case 'compare': {
        const sample = lesson.samples.find(sample => sample.role !== 'quiz' && usableSample(sample));
        const player = $('#take');
        if (lastPlayedSource === sample?.file && player) {
          stopAudio();
          await player.play();
        } else {
          await playReference(run?.steps[run.i].sound ?? sample);
          $('#player')?.addEventListener('ended', () => { stopAudio(); $('#take')?.play(); }, {once:true});
        }
        break;
      }
      case 'answer': submitAnswer(value); break;
      case 'next-question':
        questionIndex++;
        state.checkpoints[lesson.id] = questionIndex;
        persist();
        givenAnswer = null;
        heard = new Set();
        render();
        ($('#main [data-action="reference"]') ?? $('#record-button'))?.focus();
        break;
      case 'complete':
        state.completed[lesson.id] = {published:approved(lesson) && questionIndex >= lesson.questions.length,technical:Boolean(lesson.technical)};
        delete state.checkpoints[lesson.id];
        if (!lesson.technical && !(lesson.id in state.due)) state.due[lesson.id] = dateDue(1);
        persist();
        window.location.hash = 'progress';
        break;
      case 'download':
        control.disabled = true;
        {
          const ok = await packet('download',lesson.id,packFiles(lesson));
          control.disabled = false;
          if (lesson === activeLesson) {
            offlineStatus = ok ? 'offlineReady' : 'offlineError';
            $('#offline-state').textContent = translate(offlineStatus,state.lang);
            say(offlineStatus);
          }
        }
        break;
      case 'reset':
        if (window.confirm(translate('confirm',state.lang))) {
          await takes('readwrite',store => store.clear());
          reset();
          state = defaults();
          render();
          say('cleared');
        }
        break;
      case 'install':
        await installEvent?.prompt();
        installEvent = null;
        render();
        break;
    }
  } catch { say('recordError'); }
});
document.addEventListener('play', event => {
  if (event.target.id === 'take') livePlayer?.pause();
}, true);
document.addEventListener('error', event => {
  if (event.target.id !== 'take') return;
  setAttempt(null);
  render();
  say('recordError');
}, true);
window.addEventListener('hashchange', () => route());
$('#skip').addEventListener('click', event => {
  event.preventDefault();
  $('#main').focus();
  $('#main').scrollIntoView();
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installEvent = event;
  if (current()[0] === 'perfil') render();
});
window.addEventListener('pagehide', disposePractice);
window.addEventListener('pageshow', event => { if (event.persisted) route(); });

async function init() {
  try {
    const response = await fetch('./contingut/llicons.json');
    if (!response.ok) throw new Error('catalogue');
    catalogue = await response.json();
    await loadTrialVoice();
  } catch {
    render();
    return;
  }
  /* Quan arriba una versió nova, es recarrega només fora dels exercicis. */
  if (worker?.controller) worker.addEventListener('controllerchange', () => {
    if (!activeLesson && !recorder && !asking) window.location.reload();
  }, {once:true});
  worker?.register('./sw.js',{updateViaCache:'none'}).catch(() => {});
  await route(false);
}
init();
