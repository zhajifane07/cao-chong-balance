'use strict';

function reading(left, right) {
  const difference = right - left;
  const angle = difference === 0 ? 0 : Math.sign(difference) * 15 * (1 - Math.exp(-Math.abs(difference) / 6));
  const state = difference > 0 ? 'right' : difference < 0 ? 'left' : left ? 'even' : 'empty';
  return { left, right, angle, state };
}

if (typeof module !== 'undefined') module.exports = { reading };
