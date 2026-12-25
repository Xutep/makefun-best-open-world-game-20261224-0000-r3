(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Main = {};
  var STEP = 1 / 60;
  var accumulator = 0;
  var lastFrame = 0;
  var canvas = null;
  var context = null;
  var stagedShot = 0;
  var footstepTimer = 0;
  var wasInWater = false;

  function queryValue(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (error) {
      return null;
    }
  }

  function numberQuery(name, fallback) {
    var value = Number(queryValue(name));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  function createState(seed) {
    var actualSeed = Number.isFinite(seed) ? (seed >>> 0) : Farline.Config.DEFAULT_SEED;
    var world = Farline.World.generateWorld(actualSeed);
    var player = Farline.Entities.createPlayer(470, 1540);
    var sled = Farline.Entities.createSled(545, 1585);

    var state = {
      mode: 'title',
      seed: actualSeed,
      world: world,
      player: player,
      sled: sled,
      enemies: Farline.Entities.createShardbacks(world),
      quest: Farline.Quests.createQuestState(),
      camera: { x: player.x, y: player.y },
      input: Farline.Input.createInput(),
      time: 0,
      dayT: 0.32,
      message: '',
      messageT: 0,
      scraps: 0,
      mapOpen: false,
      shot: 0,
      waypoint: null,
      discoveredCount: 0,
      banner: '',
      bannerT: 0,
      particles: [],
      floaters: [],
      dialogue: null,
      hurtT: 0,
      pulseFlashT: 0,
      windT: 0,
      promptText: '',
      startTime: null,
      elapsed: 0,
      clickedAt: null
    };

    world.landmarks.forEach(function (landmark) {
      if (Farline.dist(player.x, player.y, landmark.x, landmark.y) < 260) {
        landmark.discovered = true;
        state.discoveredCount += 1;
      }
    });
    return state;
  }

  function startGame(state) {
    if (state.mode === 'win') return;
    state.mode = 'play';
    state.startTime = state.startTime === null ? state.time : state.startTime;
    var step = Farline.Quests.currentStep(state);
    state.banner = step ? 'QUEST 1 · ' + step.title : 'THE FARLINE SIGNAL';
    state.bannerT = 3;
    state.message = 'The road begins at Tinwake Camp.';
    state.messageT = 2.5;
    Farline.Audio.ensure();
    Farline.Audio.cue('quest');
  }

  function restartGame(state) {
    var fresh = createState(state.seed);
    fresh.mode = 'play';
    fresh.startTime = 0;
    fresh.banner = 'THE ROAD OPENS';
    fresh.bannerT = 2.4;
    fresh.message = 'Find the first beacon at Tinwake Camp.';
    fresh.messageT = 2.8;
    window.__farlineState = fresh;
    footstepTimer = 0;
    wasInWater = false;
    Farline.Audio.ensure();
    Farline.Audio.cue('quest');
    return fresh;
  }

  function revealLandmark(world, id) {
    var place = Farline.World.landmarkById(world, id);
    if (place) {
      place.discovered = true;
      place.lit = false;
    }
  }

  function stageShot(state, number) {
    var n = Farline.clamp(Math.floor(Number(number) || 1), 1, 4);
    state.shot = n;
    state.mode = 'play';
    state.player.hp = state.player.maxHp;
    state.player.invuln = 0;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.mounted = false;
    state.sled.vx = 0;
    state.sled.vy = 0;
    state.sled.speed = 0;
    state.mapOpen = false;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.dialogue = null;
    state.waypoint = null;
    state.messageT = 99;
    state.bannerT = 99;
    state.startTime = 0;
    state.elapsed = 0;

    if (n === 1) {
      Farline.Quests.setStepForShot(state, 1);
      state.player.x = 600;
      state.player.y = 1360;
      state.player.face = 0;
      state.player.dir = 0;
      state.sled.x = 692;
      state.sled.y = 1412;
      state.camera.x = 762;
      state.camera.y = 1246;
      state.dayT = 0.36;
      state.scraps = 2;
      revealLandmark(state.world, 'tinwake');
      revealLandmark(state.world, 'splitarch');
      state.message = 'Ride east — the Split Arch holds the relay coil.';
      state.banner = 'QUEST 2 · Recover the Relay Coil';
      Farline.Entities.spawnParticles(state, 604, 1395, '#f0b64e', 8, 55);
    } else if (n === 2) {
      Farline.Quests.setStepForShot(state, 2);
      state.player.x = 1580;
      state.player.y = 1500;
      state.player.face = 0;
      state.player.dir = 0;
      state.sled.x = 1500;
      state.sled.y = 1560;
      state.camera.x = state.player.x;
      state.camera.y = state.player.y;
      state.dayT = 0.45;
      state.scraps = 4;
      state.mapOpen = true;
      state.waypoint = { x: 2250, y: 820 };
      state.message = 'Choose a crossing, then follow the ridge route.';
      state.banner = 'BELLWATER ROUTE · TWO WAYS EAST';
      revealLandmark(state.world, 'tinwake');
      revealLandmark(state.world, 'splitarch');
      revealLandmark(state.world, 'bellwater');
      revealLandmark(state.world, 'observatory');
    } else if (n === 3) {
      Farline.Quests.setStepForShot(state, 2);
      state.player.x = 1650;
      state.player.y = 1540;
      state.player.mounted = true;
      state.player.face = 0;
      state.player.dir = 0;
      state.player.aimAngle = 0;
      state.player.vx = 330;
      state.player.vy = 0;
      state.player.speed = 330;
      state.sled.x = state.player.x;
      state.sled.y = state.player.y;
      state.sled.vx = 330;
      state.sled.vy = 0;
      state.sled.speed = 330;
      state.sled.angle = 0;
      state.camera.x = 1740;
      state.camera.y = 1530;
      state.dayT = 0.52;
      state.scraps = 4;
      state.message = 'Crossing Bellwater on the wind-sled.';
      state.banner = 'GLASSWASH CROSSING';
      revealLandmark(state.world, 'tinwake');
      revealLandmark(state.world, 'splitarch');
      revealLandmark(state.world, 'bellwater');
      Farline.Entities.spawnParticles(state, 1595, 1580, '#d5eeee', 18, 85);
    } else {
      Farline.Quests.setStepForShot(state, 5);
      state.player.x = 3260;
      state.player.y = 1010;
      state.player.face = 0;
      state.player.dir = 0;
      state.sled.x = 3190;
      state.sled.y = 1080;
      state.camera.x = 3195;
      state.camera.y = 1020;
      state.dayT = 0.78;
      state.scraps = 8;
      state.message = 'Light the Farline Spire.';
      state.banner = 'QUEST 6 · Reach the Farline Spire';
      state.world.landmarks.forEach(function (landmark) {
        landmark.discovered = true;
      });
      state.discoveredCount = state.world.landmarks.length;
      Farline.Entities.spawnParticles(state, 3310, 950, '#f0b64e', 14, 65);
    }

    window.__farlineState = state;
    stagedShot = n;
    return state;
  }

  function updatePrompt(state) {
    var step = Farline.Quests.currentStep(state);
    var target = Farline.Quests.objectivePoint(state);
    if (target && Farline.dist(state.player.x, state.player.y, target.x, target.y) <= 140) {
      state.promptText = 'E  ·  ' + (step ? step.title : target.label);
      return;
    }

    var nearby = Farline.Entities.nearestInteractable(state);
    state.promptText = nearby ? 'E  ·  ' + nearby.label : '';
  }

  function updateTimers(state, dt) {
    state.messageT = Math.max(0, state.messageT - dt);
    state.bannerT = Math.max(0, state.bannerT - dt);
    state.hurtT = Math.max(0, state.hurtT - dt);
    state.pulseFlashT = Math.max(0, (state.pulseFlashT || 0) - dt);
    state.windT = Math.max(0, (state.windT || 0) - dt);
    if (state.dialogue) {
      state.dialogue.t -= dt;
      if (state.dialogue.t <= 0) state.dialogue = null;
    }
  }

  function handleMapClick(state, point) {
    var panelX = (1280 - 900) / 2;
    var panelY = (720 - 586) / 2;
    var innerX = panelX + 18 + 12;
    var innerY = panelY + 69 + 45;
    var innerW = 864 - 24;
    var innerH = 462 - 92;
    var scale = Math.min(innerW / Farline.Config.WORLD_W, innerH / Farline.Config.WORLD_H);
    var drawW = Farline.Config.WORLD_W * scale;
    var drawH = Farline.Config.WORLD_H * scale;
    var offsetX = innerX + (innerW - drawW) / 2;
    var offsetY = innerY + (innerH - drawH) / 2;

    if (point.x >= offsetX && point.x <= offsetX + drawW &&
        point.y >= offsetY && point.y <= offsetY + drawH) {
      state.waypoint = {
        x: (point.x - offsetX) / scale,
        y: (point.y - offsetY) / scale
      };
      state.message = 'Waypoint set on the route atlas.';
      state.messageT = 2;
      state.mapOpen = false;
    }
  }

  function handleClick(state) {
    var input = state.input;
    if (!input.mouseClicked) return;
    input.mouseClicked = false;
    var point = state.clickedAt || { x: input.mouseX, y: input.mouseY };
    state.clickedAt = null;

    if (state.mode === 'title') {
      startGame(state);
      return;
    }
    if (state.mode === 'win') {
      return;
    }
    if (state.mapOpen) {
      handleMapClick(state, point);
      return;
    }
    if (state.mode === 'play') {
      aimAtMouse(state);
      if (Farline.Entities.firePulse(state)) Farline.Audio.cue('pulse');
    }
  }

  function aimAtMouse(state) {
    var target = Farline.Render.screenToWorld(
      state,
      state.input.mouseX,
      state.input.mouseY
    );
    state.player.aimAngle = Farline.angleTo(
      state.player.x,
      state.player.y,
      target.x,
      target.y
    );
    state.player.face = state.player.aimAngle;
  }

  function handleKeys(state) {
    var input = state.input;
    var consume = Farline.Input.consumePressed;

    if (consume(state, 'Enter')) {
      if (state.mode === 'title') startGame(state);
      else if (state.mode === 'win') return restartGame(state);
    }

    if (consume(state, 'Escape')) {
      if (state.mapOpen) {
        state.mapOpen = false;
      } else if (state.mode === 'play') {
        state.mode = 'pause';
      } else if (state.mode === 'pause') {
        state.mode = 'play';
      }
    }

    if (consume(state, 'KeyP')) {
      if (state.mode === 'play') state.mode = 'pause';
      else if (state.mode === 'pause') state.mode = 'play';
    }

    if (consume(state, 'KeyM') && state.mode === 'play') {
      state.mapOpen = !state.mapOpen;
      state.input.mouseClicked = false;
      state.clickedAt = null;
    }

    if (consume(state, 'KeyN')) {
      var isMuted = Farline.Audio.toggleMute();
      state.message = isMuted ? 'Sound muted.' : 'Sound on.';
      state.messageT = 1.5;
    }

    if (consume(state, 'KeyQ') && state.mode === 'play') {
      state.waypoint = null;
      state.message = 'Waypoint cleared.';
      state.messageT = 1.4;
    }

    if (consume(state, 'KeyR')) {
      if (state.mode === 'pause' || state.mode === 'win') {
        return restartGame(state);
      }
      if (state.mode === 'play') Farline.Entities.tryMountToggle(state);
    }

    if (consume(state, 'KeyE') && state.mode === 'play' && !state.mapOpen) {
      Farline.Quests.tryInteract(state);
    }

    if (consume(state, 'Space') && state.mode === 'play' && !state.mapOpen) {
      aimAtMouse(state);
      if (Farline.Entities.firePulse(state)) Farline.Audio.cue('pulse');
    }

    return state;
  }

  function updatePlay(state, dt) {
    if (state.mapOpen) {
      Farline.Entities.updateParticles(state, dt);
      updateTimers(state, dt);
      Farline.Render.updateCamera(state, dt);
      return;
    }

    Farline.Input.readAxes(state);
    aimAtMouse(state);

    var oldWater = Farline.World.isWater(state.world, state.player.x, state.player.y);
    Farline.Entities.updatePlayer(state, dt);
    Farline.Entities.updateSled(state, dt);
    Farline.Entities.updateEnemies(state, dt);
    Farline.Entities.updateParticles(state, dt);
    Farline.Quests.updateQuests(state, dt);
    Farline.Render.updateCamera(state, dt);
    updateTimers(state, dt);

    state.elapsed += dt;
    state.dayT = (state.dayT + dt / 360) % 1;
    if (state.startTime === null) state.startTime = state.time;
    updatePrompt(state);

    var newWater = Farline.World.isWater(state.world, state.player.x, state.player.y);
    if (newWater !== oldWater && newWater) Farline.Audio.cue('splash');
    wasInWater = newWater;

    if (!state.player.mounted && state.player.speed > 35) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        footstepTimer = state.player.speed > 230 ? 0.23 : 0.36;
        Farline.Audio.cue('step');
      }
    } else {
      footstepTimer = 0;
    }

    Farline.Audio.setEngine(
      clamp01((state.sled.speed || 0) / 470),
      state.player.mounted
    );
  }

  function clamp01(value) {
    return Math.max(0, Math.min(1, value));
  }

  function update(state, dt) {
    state.time += dt;

    var changed = handleKeys(state);
    if (changed !== state) state = changed;
    handleClick(state);

    if (state.shot) {
      state.time += 0.004;
      return state;
    }

    if (state.mode === 'title') {
      state.dayT = (state.dayT + dt / 540) % 1;
      var road = state.world.road;
      var index = Math.floor((state.time * 0.7) % Math.max(1, road.length - 1));
      var point = road[index];
      var next = road[Math.min(index + 1, road.length - 1)];
      state.camera.x = Farline.lerp(state.camera.x, point.x, dt * 0.11);
      state.camera.y = Farline.lerp(state.camera.y, point.y - 120, dt * 0.11);
      if (next) {
        state.camera.x += Math.sin(state.time * 0.18) * 0.2;
      }
      return state;
    }

    if (state.mode === 'play') {
      updatePlay(state, dt);
    } else if (state.mode === 'pause') {
      Farline.Entities.updateParticles(state, dt * 0.35);
      state.time += dt * 0.2;
    } else if (state.mode === 'win') {
      state.time += dt * 0.4;
      Farline.Entities.updateParticles(state, dt);
    }

    return state;
  }

  function frame(timestamp) {
    if (!context || !canvas) return;
    if (!lastFrame) lastFrame = timestamp;
    var elapsed = Math.min(0.05, Math.max(0, (timestamp - lastFrame) / 1000));
    lastFrame = timestamp;

    var state = window.__farlineState;
    if (!state) return;

    if (state.shot) {
      state.time += 1 / 60;
      Farline.Render.drawGame(context, state);
      window.requestAnimationFrame(frame);
      return;
    }

    accumulator += elapsed;
    while (accumulator >= STEP) {
      state = update(state, STEP);
      window.__farlineState = state;
      accumulator -= STEP;
    }

    Farline.Render.drawGame(context, state);
    window.requestAnimationFrame(frame);
  }

  function boot() {
    canvas = document.getElementById('game');
    if (!canvas) return;
    context = canvas.getContext('2d');
    if (!context) return;

    var seed = numberQuery('seed', Farline.Config.DEFAULT_SEED) >>> 0;
    var state = createState(seed);
    var shot = Number(queryValue('shot')) || 0;
    if (shot >= 1 && shot <= 4) stageShot(state, shot);
    window.__farlineState = state;
    Farline.Input.bindInput(state, canvas);
    window.requestAnimationFrame(frame);
  }

  Main.createState = createState;
  Main.startGame = startGame;
  Main.restartGame = restartGame;
  Main.stageShot = stageShot;
  Main.update = update;

  Farline.Main = Main;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}());
