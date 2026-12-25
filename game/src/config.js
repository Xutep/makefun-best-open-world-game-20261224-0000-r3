(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;

  Farline.Config = Object.freeze({
    WORLD_W: 3600,
    WORLD_H: 2400,
    VIEW_W: 1280,
    VIEW_H: 720,
    HORIZON_H: 104,
    Y_SQUASH: 0.78,
    DEFAULT_SEED: 20261224,
    palette: Object.freeze({
      cream: '#f3e9ce',
      sage: '#9eaa7b',
      sageDark: '#697b5d',
      rust: '#b76343',
      teal: '#347b78',
      tealDark: '#205956',
      amber: '#f0b64e',
      ink: '#172c2b',
      skyTop: '#173b45',
      skyMid: '#5a9692',
      skyBottom: '#d3bd91',
      water: '#559a9a',
      waterDeep: '#326f76',
      sand: '#d8bd86',
      ridge: '#8b725e',
      ridgeDark: '#554f48',
      salt: '#e9dfc5',
      copper: '#a9573d',
      copperDark: '#733d35',
      grass: '#809268',
      grassDark: '#526b56',
      road: '#d9c18e',
      trail: '#ad9b72'
    })
  });

  Farline.TAU = Math.PI * 2;

  Farline.clamp = function (value, min, max) {
    return Math.max(min, Math.min(max, value));
  };

  Farline.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  Farline.dist2 = function (ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    return dx * dx + dy * dy;
  };

  Farline.dist = function (ax, ay, bx, by) {
    return Math.sqrt(Farline.dist2(ax, ay, bx, by));
  };

  Farline.angleTo = function (ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  };

  Farline.makeRng = function (seed) {
    var state = seed >>> 0;

    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  };

  Farline.hash2 = function (x, y) {
    var a = Math.imul(x | 0, 0x45d9f3b);
    var b = Math.imul(y | 0, 0x119de1f3);
    var value = (a ^ b ^ 0x27d4eb2d) >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value = (value ^ (value >>> 16)) >>> 0;
    return value / 4294967295;
  };

  Farline.smoothstep = function (a, b, x) {
    if (a === b) {
      return x < a ? 0 : 1;
    }
    var t = Farline.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  Farline.mixColor = function (colorA, colorB, t) {
    function channels(color) {
      var value = String(color || '').trim();
      var match = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (match) {
        var hex = match[1];
        if (hex.length === 3) {
          return [
            parseInt(hex[0] + hex[0], 16),
            parseInt(hex[1] + hex[1], 16),
            parseInt(hex[2] + hex[2], 16)
          ];
        }
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16)
        ];
      }

      match = value.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*[\d.]+)?\s*\)$/i);
      if (match) {
        return [
          Farline.clamp(Number(match[1]), 0, 255),
          Farline.clamp(Number(match[2]), 0, 255),
          Farline.clamp(Number(match[3]), 0, 255)
        ];
      }
      return [0, 0, 0];
    }

    var a = channels(colorA);
    var b = channels(colorB);
    var blend = Farline.clamp(Number(t) || 0, 0, 1);
    return 'rgb(' +
      Math.round(Farline.lerp(a[0], b[0], blend)) + ', ' +
      Math.round(Farline.lerp(a[1], b[1], blend)) + ', ' +
      Math.round(Farline.lerp(a[2], b[2], blend)) + ')';
  };
}());
