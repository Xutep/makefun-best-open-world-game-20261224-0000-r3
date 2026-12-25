(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Audio = {};
  var context = null;
  var master = null;
  var ambientGain = null;
  var engineGain = null;
  var engineOscillator = null;
  var muted = false;
  var noiseBuffer = null;
  var ambientNodes = [];

  function createNoiseBuffer(ctx) {
    var length = Math.max(1, Math.floor(ctx.sampleRate * 0.35));
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    var seed = 0x31415927;

    for (var i = 0; i < length; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = ((seed / 4294967296) * 2 - 1) * (1 - i / length * 0.35);
    }
    return buffer;
  }

  function safeSet(param, value, time) {
    if (!param || !context) return;
    try {
      param.setTargetAtTime(value, context.currentTime, time || 0.025);
    } catch (error) {
      try {
        param.value = value;
      } catch (ignored) {
        return;
      }
    }
  }

  function connectOutput(node) {
    if (node && master) node.connect(master);
  }

  function tone(frequency, duration, type, volume, slide) {
    if (!context || !master) return;

    try {
      var now = context.currentTime;
      var oscillator = context.createOscillator();
      var gain = context.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slide) {
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(30, frequency * slide),
          now + duration
        );
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.035);
      oscillator.onended = function () {
        try {
          oscillator.disconnect();
          gain.disconnect();
        } catch (error) {
          return;
        }
      };
    } catch (error) {
      return;
    }
  }

  function noise(duration, volume, filterFrequency, playbackRate) {
    if (!context || !master || !noiseBuffer) return;

    try {
      var now = context.currentTime;
      var source = context.createBufferSource();
      var filter = context.createBiquadFilter();
      var gain = context.createGain();

      source.buffer = noiseBuffer;
      source.playbackRate.value = playbackRate || 1;
      filter.type = 'lowpass';
      filter.frequency.value = filterFrequency || 1400;
      gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
      source.stop(now + duration + 0.02);
      source.onended = function () {
        try {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch (error) {
          return;
        }
      };
    } catch (error) {
      return;
    }
  }

  function startAmbient() {
    if (!context || ambientNodes.length) return;

    try {
      var filter = context.createBiquadFilter();
      var gain = context.createGain();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      gain.gain.value = 0.0001;
      filter.connect(gain);
      gain.connect(master);

      var notes = [110, 164.81];
      notes.forEach(function (frequency, index) {
        var oscillator = context.createOscillator();
        oscillator.type = index === 0 ? 'sine' : 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index === 0 ? -3 : 4;
        oscillator.connect(filter);
        oscillator.start();
        ambientNodes.push(oscillator);
      });

      ambientNodes.push(filter, gain);
      ambientGain = gain.gain;
      safeSet(ambientGain, 0.018, 1.2);
    } catch (error) {
      ambientNodes = [];
    }
  }

  function ensure() {
    if (context) {
      try {
        if (context.state === 'suspended') context.resume();
      } catch (error) {
        return false;
      }
      return true;
    }

    try {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.38;
      master.connect(context.destination);
      noiseBuffer = createNoiseBuffer(context);

      engineOscillator = context.createOscillator();
      engineGain = context.createGain();
      engineOscillator.type = 'sawtooth';
      engineOscillator.frequency.value = 58;
      engineGain.gain.value = 0.0001;
      engineOscillator.connect(engineGain);
      engineGain.connect(master);
      engineOscillator.start();

      startAmbient();
      if (context.state === 'suspended') context.resume();
      return true;
    } catch (error) {
      context = null;
      master = null;
      return false;
    }
  }

  function cue(name) {
    if (!ensure()) return;

    switch (name) {
      case 'step':
        tone(155, 0.045, 'triangle', 0.035, 0.72);
        break;
      case 'mount':
        tone(190, 0.12, 'triangle', 0.08, 1.55);
        tone(290, 0.18, 'sine', 0.045, 1.2);
        break;
      case 'dismount':
        tone(260, 0.12, 'triangle', 0.055, 0.68);
        break;
      case 'pulse':
        tone(520, 0.28, 'sine', 0.13, 0.38);
        tone(170, 0.2, 'triangle', 0.055, 1.8);
        noise(0.11, 0.035, 2400, 1.4);
        break;
      case 'hit':
        tone(220, 0.12, 'square', 0.065, 0.58);
        break;
      case 'hurt':
        tone(145, 0.25, 'sawtooth', 0.08, 0.45);
        noise(0.15, 0.035, 900, 0.8);
        break;
      case 'pickup':
        tone(570, 0.1, 'sine', 0.07, 1.35);
        tone(820, 0.18, 'sine', 0.05, 1.08);
        break;
      case 'quest':
        tone(392, 0.2, 'triangle', 0.07, 1.18);
        tone(523.25, 0.25, 'triangle', 0.065, 1.12);
        break;
      case 'beacon':
        tone(261.63, 0.42, 'sine', 0.09, 1.5);
        tone(392, 0.5, 'triangle', 0.055, 1.25);
        break;
      case 'win':
        tone(261.63, 0.6, 'sine', 0.1, 1.5);
        tone(329.63, 0.68, 'sine', 0.09, 1.45);
        tone(523.25, 0.85, 'triangle', 0.075, 1.18);
        break;
      case 'click':
        tone(410, 0.055, 'triangle', 0.04, 0.92);
        break;
      case 'discover':
        tone(440, 0.18, 'sine', 0.055, 1.28);
        tone(660, 0.22, 'sine', 0.045, 1.12);
        break;
      case 'splash':
        noise(0.24, 0.07, 1100, 0.72);
        tone(170, 0.16, 'sine', 0.035, 0.55);
        break;
      default:
        break;
    }
  }

  function setEngine(speed01, mounted) {
    if (!ensure() || !engineGain || !engineOscillator) return;
    var speed = Math.max(0, Math.min(1, Number(speed01) || 0));
    var targetGain = mounted ? 0.012 + speed * 0.055 : 0.0001;
    var frequency = 48 + speed * 92;
    safeSet(engineGain.gain, targetGain, 0.08);
    safeSet(engineOscillator.frequency, frequency, 0.07);
  }

  function toggleMute() {
    muted = !muted;
    if (context && master) {
      safeSet(master.gain, muted ? 0 : 0.38, 0.04);
    }
    return muted;
  }

  Object.defineProperty(Audio, 'muted', {
    enumerable: true,
    get: function () {
      return muted;
    }
  });

  Audio.ensure = ensure;
  Audio.cue = cue;
  Audio.setEngine = setEngine;
  Audio.toggleMute = toggleMute;

  Farline.Audio = Audio;
}());
