'use strict';

const places = [...document.querySelectorAll('.drop')];
const scale = document.querySelector('.scale');
const narrator = document.querySelector('.narrator');
const message = document.querySelector('#message');
const gesture = document.querySelector('#gesture');
const sound = document.querySelector('#sound');
const instructions = {
  empty: ['✦', '先选一个水果试试！'],
  left: ['↙', '左盘更重，沉下去了。'],
  right: ['↘', '右盘更重，沉下去了。'],
  even: ['★', '一样重！天平平衡啦。'],
};

const fruitTypes = [
  ['西瓜', 'watermelon.webp', 8],
  ['菠萝', 'pineapple.webp', 4],
  ['菠萝', 'pineapple-2.webp', 4],
  ['桃子', 'peach.webp', 2],
  ['桃子', 'peach-2.webp', 2],
  ['桃子', 'peach-3.webp', 2],
  ['桃子', 'peach-4.webp', 2],
];
const fruits = ['basket-left', 'basket-right'].flatMap(home =>
  fruitTypes.map(([name, image, weight]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fruit ' + image.split(/[.-]/)[0];
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<img alt="" draggable="false" src="assets/' + image + '">';
    return { weight, home, place: home, button };
  })
);

const audioClips = new Map([
  ['lift', 'lift.mp3'],
  ['land', 'land.mp3'],
  ['heavy', 'land-heavy.mp3'],
  ['return', 'return.mp3'],
  ['even', 'balanced.mp3'],
].map(([key, asset]) => {
  const clip = new Audio('assets/' + asset);
  clip.preload = 'auto';
  clip.volume = key === 'lift' ? .46 : .67;
  return [key, clip];
}));

let selected = null;
let drag = null;
let muted = false;
let current = reading(0, 0);

function play(key) {
  if (muted) return;
  const clip = audioClips.get(key);
  clip.currentTime = 0;
  clip.play().catch(() => {});
}

function select(fruit) {
  selected = fruit;
  fruits.forEach(item => item.button.setAttribute('aria-pressed', String(item === fruit)));
  places.forEach(place => place.classList.toggle('ready', Boolean(fruit && place.dataset.place !== fruit.place)));
}

function setAngle() {
  const radians = current.angle * Math.PI / 180;
  const halfBeam = scale.clientWidth * .41;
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
    play(destination.startsWith('basket') ? 'return' : fruit.weight === 8 ? 'heavy' : 'land');
    if (current.state === 'even') play('even');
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
    play('lift');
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
    if (selected) play('lift');
  });
  button.addEventListener('pointercancel', event => endDrag(event, false));
  button.addEventListener('lostpointercapture', event => endDrag(event, false));
  button.addEventListener('click', event => {
    if (event.detail === 0) {
      select(selected === fruit ? null : fruit);
      if (selected) play('lift');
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
  if (muted) audioClips.forEach(clip => clip.pause());
  else play('lift');
});

document.querySelector('#reset').addEventListener('click', () => {
  endDrag(null, false);
  select(null);
  fruits.forEach(fruit => { fruit.place = fruit.home; });
  render();
  play('return');
});

window.addEventListener('blur', () => endDrag(null, false));
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  endDrag(null, false);
  select(null);
});
new ResizeObserver(setAngle).observe(scale);
render();
