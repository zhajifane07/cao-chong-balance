'use strict';

const places = [...document.querySelectorAll('.drop')];
const scale = document.querySelector('.scale');
const narrator = document.querySelector('.narrator');
const relation = document.querySelector('#relation');
const message = document.querySelector('#message');
const gesture = document.querySelector('#gesture');
const sound = document.querySelector('#sound');
const leftWeight = document.querySelector('#leftWeight');
const rightWeight = document.querySelector('#rightWeight');
const instructions = {
  empty: ['✦', '先选一个水果试试！'],
  left: ['↙', '左盘更重，沉下去了。'],
  right: ['↘', '右盘更重，沉下去了。'],
  even: ['★', '一样重！天平平衡啦。'],
};

const fruits = [
  ['西瓜', 'watermelon', 8, 'basket-left'],
  ['菠萝', 'pineapple', 4, 'basket-left'],
  ['菠萝', 'pineapple', 4, 'basket-left'],
  ...Array.from({ length: 4 }, () => ['桃子', 'peach', 2, 'basket-right']),
].map(([name, image, weight, home], index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'fruit';
  button.setAttribute('aria-label', name + '，' + weight + '千克');
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = '<img alt="" draggable="false" src="assets/' + image + '.webp"><span>' + name + '</span><b>' + weight + ' 千克</b>';
  return { index, weight, home, place: home, button };
});

let selected = null;
let drag = null;
let muted = false;
let audio;
let current = reading(0, 0);

function play(notes) {
  if (muted) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ||= new Audio();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    notes.forEach((frequency, index) => {
      const voice = audio.createOscillator();
      const volume = audio.createGain();
      const start = audio.currentTime + index * .105;
      voice.type = 'sine';
      voice.frequency.value = frequency;
      volume.gain.setValueAtTime(.001, start);
      volume.gain.exponentialRampToValueAtTime(.19, start + .018);
      volume.gain.exponentialRampToValueAtTime(.001, start + .19);
      voice.connect(volume).connect(audio.destination);
      voice.start(start);
      voice.stop(start + .2);
    });
  } catch {
    // The interaction still works when browser audio is unavailable.
  }
}

function select(fruit) {
  selected = fruit;
  fruits.forEach(item => item.button.setAttribute('aria-pressed', String(item === fruit)));
  places.forEach(place => place.classList.toggle('ready', Boolean(fruit && place.dataset.place !== fruit.place)));
}

function setAngle() {
  const radians = current.angle * Math.PI / 180;
  const halfBeam = scale.clientWidth * .43;
  scale.style.setProperty('--angle', current.angle + 'deg');
  scale.style.setProperty('--rise', halfBeam * Math.sin(radians) + 'px');
  scale.style.setProperty('--inset', halfBeam * (1 - Math.cos(radians)) + 'px');
}

function render() {
  let left = 0;
  let right = 0;
  for (const fruit of fruits) {
    if (fruit.place === 'left') left += fruit.weight;
    if (fruit.place === 'right') right += fruit.weight;
    const list = places.find(place => place.dataset.place === fruit.place).querySelector('.fruit-list');
    if (fruit.button.parentElement !== list) list.append(fruit.button);
  }
  current = reading(left, right);
  leftWeight.textContent = left;
  rightWeight.textContent = right;
  relation.textContent = left > right ? '＞' : left < right ? '＜' : '＝';
  narrator.dataset.state = current.state;
  [gesture.textContent, message.textContent] = instructions[current.state];
  setAngle();
}

function move(fruit, destination, keyboard = false) {
  const changed = fruit.place !== destination;
  select(null);
  if (changed) {
    fruit.place = destination;
    render();
    play(current.state === 'even' ? [523, 659, 784] : [destination.startsWith('basket') ? 392 : 494]);
  }
  if (keyboard) fruit.button.focus();
}

function dropAt(event) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('.drop');
}

function follow(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
  if (!drag.ghost) {
    drag.ghost = drag.fruit.button.cloneNode(true);
    drag.ghost.tabIndex = -1;
    drag.ghost.setAttribute('aria-hidden', 'true');
    drag.ghost.classList.add('ghost');
    document.body.append(drag.ghost);
    drag.fruit.button.classList.add('dragging');
    select(drag.fruit);
  }
  drag.ghost.style.left = event.clientX + 'px';
  drag.ghost.style.top = event.clientY + 'px';
  const target = dropAt(event);
  places.forEach(place => place.classList.toggle('over', place === target));
}

function endDrag(event, accepted) {
  if (!drag || (event && event.pointerId !== drag.id)) return;
  const { fruit, ghost } = drag;
  drag = null;
  if (!ghost) return;
  ghost.remove();
  fruit.button.classList.remove('dragging');
  places.forEach(place => place.classList.remove('over'));
  const target = accepted && dropAt(event);
  if (target) move(fruit, target.dataset.place);
  else select(null);
}

for (const fruit of fruits) {
  const { button } = fruit;
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    drag = { fruit, id: event.pointerId, x: event.clientX, y: event.clientY, ghost: null };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', follow);
  button.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dragged = Boolean(drag.ghost);
    endDrag(event, true);
    if (dragged) return;
    select(selected === fruit ? null : fruit);
    if (selected) play([660]);
  });
  button.addEventListener('pointercancel', event => endDrag(event, false));
  button.addEventListener('lostpointercapture', event => endDrag(event, false));
  button.addEventListener('click', event => {
    if (event.detail === 0) {
      select(selected === fruit ? null : fruit);
      if (selected) play([660]);
    }
  });
}

places.forEach(place => {
  const button = place.querySelector('.place');
  button.addEventListener('click', event => {
    if (selected) move(selected, place.dataset.place, event.detail === 0);
  });
});

sound.addEventListener('click', () => {
  muted = !muted;
  sound.setAttribute('aria-pressed', String(!muted));
  sound.textContent = muted ? '♪ 音效关' : '♪ 音效开';
  if (!muted) play([587]);
});

document.querySelector('#reset').addEventListener('click', () => {
  endDrag(null, false);
  select(null);
  fruits.forEach(fruit => { fruit.place = fruit.home; });
  render();
  play([440, 349]);
});

window.addEventListener('blur', () => endDrag(null, false));
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  endDrag(null, false);
  select(null);
});
new ResizeObserver(setAngle).observe(scale);
render();
