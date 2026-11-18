const orbitHero = document.querySelector('.glass-hero');
const orbitStage = document.querySelector('.orbit-stage');
const moon = document.querySelector('.glass-moon');
const sparks = document.querySelector('.glass-sparks');
const notes = document.querySelector('.glass-notes');
const flash = document.querySelector('.glass-flash');
const gameClip = document.querySelector('.glass-game video');
const soundButton = document.querySelector('.glass-sound');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const artSteps = ['dance', 'music', 'photo', 'game'];
const artButtons = [...document.querySelectorAll('[data-art-step]')];
const sparkColors = [
  'var(--spark-warm, #fff3cd)',
  'var(--spark-accent, #ffcadf)',
  'var(--spark-moon, #ead7ff)',
  'var(--spark-white, #fffaf3)',
];
const noteGlyphs = ['♪', '♫', '♩', '♬'];
let activeStep = 0;
let orbitFramePending = false;
let noteTimer;
let effectsInView = false;
let gamePlaying = false;
let shutterContext;
let shutterBuffer;
let soundEnabled = false;

function between(min, max) {
  return min + Math.random() * (max - min);
}

for (let index = 0; index < 38; index++) {
  const isStar = index % 3 === 0;
  const angle = (index / 38) * Math.PI * 2 + between(-.08, .08);
  const radius = isStar ? between(35, 50) : between(29, 52);
  const x = 50 + Math.cos(angle) * radius;
  const y = 49 + Math.sin(angle) * radius;
  // Keep the face clear in both the arabesque illustration and the pirouette.
  if (x >= 26 && x <= 60 && y >= 5 && y <= 35) continue;
  const star = document.createElement('span');
  star.className = isStar ? 'glass-spark is-star' : 'glass-spark';
  star.style.setProperty('--x', `${x}%`);
  star.style.setProperty('--y', `${y}%`);
  star.style.setProperty('--size', `${isStar ? between(11, 23) : between(3, 6)}px`);
  star.style.setProperty('--delay', `${between(-4, 0)}s`);
  star.style.setProperty('--duration', `${between(1.3, 3.8)}s`);
  star.style.setProperty('--spark-color', sparkColors[index % sparkColors.length]);
  sparks.append(star);
}

function popNote() {
  const note = document.createElement('span');
  const leftSide = Math.random() < .5;
  note.className = 'glass-note';
  note.textContent = noteGlyphs[Math.floor(Math.random() * noteGlyphs.length)];
  note.style.setProperty('--x', `${leftSide ? between(14, 31) : between(69, 86)}%`);
  note.style.setProperty('--y', `${between(28, 76)}%`);
  note.style.setProperty('--duration', `${between(1.45, 2.25)}s`);
  note.style.setProperty('--tilt', `${between(-24, 24)}deg`);
  note.style.setProperty('--spark-color', sparkColors[Math.floor(Math.random() * sparkColors.length)]);
  note.addEventListener('animationend', () => note.remove(), { once: true });
  notes.append(note);
}

function scheduleNote() {
  popNote();
  noteTimer = setTimeout(scheduleNote, between(310, 660));
}

function startExposure() {
  moon.classList.remove('is-exposing');
  if (!effectsInView) return;
  if (reducedMotion.matches) {
    playShutter();
    return;
  }
  void moon.offsetWidth; // Restart the focus animation when re-entering photography.
  moon.classList.add('is-exposing');
}

function createShutterBuffer(context) {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * .13), context.sampleRate);
  const waveform = buffer.getChannelData(0);
  let lowPass = 0;
  for (let index = 0; index < waveform.length; index++) {
    const time = index / context.sampleRate;
    const noise = between(-1, 1);
    lowPass += .32 * (noise - lowPass);
    const close = time >= .043 ? Math.exp(-(time - .043) * 82) : 0;
    const open = Math.exp(-time * 172);
    waveform[index] = (noise * .24 + lowPass * .76) * (open * .54 + close * .46);
  }
  return buffer;
}

soundButton.addEventListener('click', async () => {
  if (soundEnabled) {
    soundEnabled = false;
  } else {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    shutterContext ??= new AudioEngine();
    try {
      await shutterContext.resume();
    } catch {
      return;
    }
    shutterBuffer ??= createShutterBuffer(shutterContext);
    soundEnabled = true;
    if (activeStep === 2) startExposure();
  }
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.textContent = soundEnabled ? 'Sound on' : 'Sound off';
});

function playShutter() {
  if (!soundEnabled || !effectsInView) return;
  const click = shutterContext.createBufferSource();
  click.buffer = shutterBuffer;
  click.connect(shutterContext.destination);
  click.start();
}

flash.addEventListener('animationstart', (event) => {
  if (event.animationName === 'shutter-flash') playShutter();
});

function activateArt(step) {
  if (step === activeStep) return;
  activeStep = step;
  orbitHero.dataset.art = artSteps[step];
  artButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === step)));
  if (step === 2) startExposure();
  else moon.classList.remove('is-exposing');
}

function syncEffects() {
  const shouldPop = activeStep === 1 && effectsInView && !reducedMotion.matches;
  if (shouldPop && noteTimer === undefined) {
    popNote();
    scheduleNote();
  } else if (!shouldPop && noteTimer !== undefined) {
    clearTimeout(noteTimer);
    noteTimer = undefined;
    notes.replaceChildren();
  }

  const shouldPlay = activeStep === 3 && effectsInView && !reducedMotion.matches;
  if (shouldPlay === gamePlaying) return;
  gamePlaying = shouldPlay;
  if (shouldPlay) gameClip.play().catch(() => {});
  else gameClip.pause();
}

function updateOrbit() {
  orbitFramePending = false;
  const bounds = orbitHero.getBoundingClientRect();
  const wasInView = effectsInView;
  effectsInView = !document.hidden && bounds.bottom > innerHeight * .2 && bounds.top < innerHeight;
  orbitHero.classList.toggle('is-in-view', effectsInView);
  const previousStep = activeStep;

  if (reducedMotion.matches) {
    orbitHero.style.removeProperty('--glass-rise');
    orbitHero.style.removeProperty('--dust-opacity');
    moon.classList.remove('is-exposing');
  } else {
    const travel = Math.max(1, orbitHero.offsetHeight - orbitStage.offsetHeight);
    const progress = Math.min(1, Math.max(0, -bounds.top / travel));
    const rise = Math.min(1, Math.max(0, (progress - .1) / .32));
    orbitHero.style.setProperty('--glass-rise', `${(8 - 6.3 * rise).toFixed(2)}vh`);
    orbitHero.style.setProperty('--dust-opacity', String(Math.max(0, 1 - progress / .24)));
    activateArt(Math.min(3, Math.floor(progress * 4)));
    if (!effectsInView) moon.classList.remove('is-exposing');
    if (!wasInView && effectsInView && activeStep === 2 && previousStep === 2) startExposure();
  }
  syncEffects();
}

function requestOrbitFrame() {
  if (orbitFramePending) return;
  orbitFramePending = true;
  requestAnimationFrame(updateOrbit);
}

for (const [step, button] of artButtons.entries()) {
  button.addEventListener('click', () => {
    if (reducedMotion.matches) {
      if (step === 2 && activeStep === 2) startExposure();
      else activateArt(step);
    } else {
      const travel = orbitHero.offsetHeight - orbitStage.offsetHeight;
      const target = step === 0 ? 0 : step * .25 + .08;
      scrollTo({ top: orbitHero.offsetTop + travel * target, behavior: 'instant' });
      if (step === 2 && activeStep === 2) startExposure();
    }
    requestOrbitFrame();
  });
}

addEventListener('scroll', requestOrbitFrame, { passive: true });
addEventListener('resize', requestOrbitFrame);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) updateOrbit();
  else requestOrbitFrame();
});
reducedMotion.addEventListener('change', requestOrbitFrame);
requestOrbitFrame();

const reel = document.querySelector('.orbit-reel');
const reelButtons = [...document.querySelectorAll('[data-reel-step]')];
function syncReelButtons() {
  reelButtons[0].disabled = reel.scrollLeft < 2;
  reelButtons[1].disabled = reel.scrollLeft >= reel.scrollWidth - reel.clientWidth - 2;
}

for (const button of reelButtons) {
  button.addEventListener('click', () => {
    const [first, second] = reel.children;
    reel.scrollBy({
      left: (second.offsetLeft - first.offsetLeft) * Number(button.dataset.reelStep),
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  });
}

reel.addEventListener('scroll', syncReelButtons, { passive: true });
new ResizeObserver(syncReelButtons).observe(reel);
syncReelButtons();

const clips = [...reel.querySelectorAll('video')];
for (const clip of clips) {
  clip.addEventListener('play', () => {
    for (const other of clips) {
      if (other !== clip) other.pause();
    }
  });
}
