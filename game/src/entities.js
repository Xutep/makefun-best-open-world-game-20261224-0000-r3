(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Config = Farline.Config;
  var Entities = {};
  var PLAYER_RADIUS = 13;
  var SLED_RADIUS = 20;
  var ENEMY_RADIUS = 15;
  var WORLD_MARGIN = 28;

  function makeEntity(x, y) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      dir: 0,
      face: 0,
      walkPhase: 0,
      hp: 3,
      maxHp: 3,
      pulseCd: 0,
      invuln: 0,
      mounted: false,
      speed: 0,
      stamina: 1,
      aimAngle: 0
    };
  }

  function createPlayer(x, y) {
    return makeEntity(x, y);
  }

  function createSled(x, y) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 0
    };
  }

  function distanceSquared(ax, ay, bx, by) {
    return Farline.dist2(ax, ay, bx, by);
  }

  function worldFactor(state, x, y, mounted) {
    if (Farline.World && Farline.World.groundSpeedFactor) {
      return Farline.World.groundSpeedFactor(state.world, x, y, mounted);
    }
    return 1;
  }

  function clampToWorld(entity, radius) {
    entity.x = Farline.clamp(
      entity.x,
      WORLD_MARGIN + radius,
      Config.WORLD_W - WORLD_MARGIN - radius
    );
    entity.y = Farline.clamp(
      entity.y,
      WORLD_MARGIN + radius,
      Config.WORLD_H - WORLD_MARGIN - radius
    );
  }

  function approachZero(value, amount) {
    if (value > 0) {
      return Math.max(0, value - amount);
    }
    return Math.min(0, value + amount);
  }

  function setMessage(state, message, duration) {
    state.message = message;
    state.messageT = duration || 1.8;
  }

  function createShardbacks(world) {
    var rng = Farline.makeRng((world.seed + 77) >>> 0);
    var enemies = [];
    var attempts = 0;
    var startX = world.landmarks[0].x;
    var startY = world.landmarks[0].y;

    while (enemies.length < 16 && attempts < 3000) {
      attempts += 1;
      var x = 260 + rng() * (Config.WORLD_W - 520);
      var y = 190 + rng() * (Config.WORLD_H - 380);
      var biome = Farline.World.biomeAt(world, x, y);
      var startDistance = Farline.dist(x, y, startX, startY);

      if (startDistance < 510 || biome === 'water' || biome === 'salt' ||
          biome === 'flats' || Farline.World.distanceToRoad(world, x, y) < 80) {
        continue;
      }

      enemies.push({
        x: x,
        y: y,
        vx: 0,
        vy: 0,
        hp: 2,
        phase: rng() * Farline.TAU,
        homeX: x,
        homeY: y,
        state: 'wander',
        hitT: 0,
        attackCd: rng() * 0.7,
        wanderAngle: rng() * Farline.TAU,
        wanderT: 0.5 + rng() * 2.4,
        respawnT: 0,
        radius: ENEMY_RADIUS
      });
    }

    return enemies;
  }

  function getPlayerTarget(state) {
    return state.player.mounted ? state.sled : state.player;
  }

  function updatePlayer(state, dt) {
    var player = state.player;
    var input = state.input || {};
    var keys = input.keys || {};
    var axisX = Farline.clamp(Number(input.mx) || 0, -1, 1);
    var axisY = Farline.clamp(Number(input.my) || 0, -1, 1);
    var magnitude = Math.sqrt(axisX * axisX + axisY * axisY);

    if (magnitude > 1) {
      axisX /= magnitude;
      axisY /= magnitude;
      magnitude = 1;
    }

    player.pulseCd = Math.max(0, player.pulseCd - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    if (player.mounted) {
      player.x = state.sled.x;
      player.y = state.sled.y;
      player.vx = state.sled.vx;
      player.vy = state.sled.vy;
      player.speed = state.sled.speed;
      if (state.sled.speed > 8) {
        player.dir = state.sled.angle;
        player.face = state.sled.angle;
      } else if (player.aimAngle !== undefined) {
        player.face = player.aimAngle;
      }
      player.walkPhase += dt * Math.min(8, state.sled.speed / 65);
      player.stamina = Math.min(1, player.stamina + dt * 0.18);
      return;
    }

    var sprinting = !!(keys.ShiftLeft || keys.ShiftRight || keys.shift);
    var hasStamina = player.stamina > 0.04;
    var sprint = sprinting && hasStamina && magnitude > 0.05;
    var maxSpeed = sprint ? 320 : 215;
    var accel = sprint ? 1030 : 780;
    var factor = worldFactor(state, player.x, player.y, false);

    if (magnitude > 0.05) {
      var desiredX = axisX / magnitude * maxSpeed * factor;
      var desiredY = axisY / magnitude * maxSpeed * factor;
      player.vx += (desiredX - player.vx) * Math.min(1, accel * dt / maxSpeed);
      player.vy += (desiredY - player.vy) * Math.min(1, accel * dt / maxSpeed);
    } else {
      var friction = Math.min(1, 7.5 * dt);
      player.vx *= 1 - friction;
      player.vy *= 1 - friction;
      if (Math.abs(player.vx) < 2) player.vx = 0;
      if (Math.abs(player.vy) < 2) player.vy = 0;
    }

    var velocity = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    var velocityLimit = maxSpeed * Math.max(0.45, factor);
    if (velocity > velocityLimit) {
      player.vx = player.vx / velocity * velocityLimit;
      player.vy = player.vy / velocity * velocityLimit;
      velocity = velocityLimit;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToWorld(player, PLAYER_RADIUS);

    if (velocity > 8) {
      player.dir = Math.atan2(player.vy, player.vx);
      if (!Number.isFinite(player.aimAngle)) player.face = player.dir;
      player.walkPhase += dt * Math.min(12, velocity / 24);
    } else {
      player.walkPhase += dt * 1.4;
    }

    if (Number.isFinite(player.aimAngle)) {
      player.face = player.aimAngle;
    }

    player.speed = velocity;
    if (sprint) {
      player.stamina = Math.max(0, player.stamina - dt * 0.28);
    } else {
      player.stamina = Math.min(1, player.stamina + dt * 0.2);
    }
  }

  function updateSled(state, dt) {
    var sled = state.sled;
    var player = state.player;
    if (!player.mounted) {
      sled.speed = Math.sqrt(sled.vx * sled.vx + sled.vy * sled.vy);
      if (sled.speed > 3) {
        sled.angle = Math.atan2(sled.vy, sled.vx);
        sled.vx *= Math.max(0, 1 - dt * 0.48);
        sled.vy *= Math.max(0, 1 - dt * 0.48);
        sled.x += sled.vx * dt;
        sled.y += sled.vy * dt;
        clampToWorld(sled, SLED_RADIUS);
      }
      sled.speed = Math.sqrt(sled.vx * sled.vx + sled.vy * sled.vy);
      return;
    }

    var input = state.input || {};
    var axisX = Farline.clamp(Number(input.mx) || 0, -1, 1);
    var axisY = Farline.clamp(Number(input.my) || 0, -1, 1);
    var magnitude = Math.sqrt(axisX * axisX + axisY * axisY);
    if (magnitude > 1) {
      axisX /= magnitude;
      axisY /= magnitude;
      magnitude = 1;
    }

    var factor = worldFactor(state, sled.x, sled.y, true);
    var maxSpeed = 470 * factor;
    var speed = Math.sqrt(sled.vx * sled.vx + sled.vy * sled.vy);

    if (magnitude > 0.05) {
      var desiredAngle = Math.atan2(axisY, axisX);
      var turnRate = 2.9 / (1 + speed / 250);
      var difference = Math.atan2(
        Math.sin(desiredAngle - sled.angle),
        Math.cos(desiredAngle - sled.angle)
      );
      sled.angle += Farline.clamp(difference, -turnRate * dt, turnRate * dt);

      var acceleration = 410 * factor * magnitude;
      sled.vx += Math.cos(sled.angle) * acceleration * dt;
      sled.vy += Math.sin(sled.angle) * acceleration * dt;
    } else {
      sled.vx *= Math.max(0, 1 - dt * 0.72);
      sled.vy *= Math.max(0, 1 - dt * 0.72);
    }

    speed = Math.sqrt(sled.vx * sled.vx + sled.vy * sled.vy);
    if (speed > maxSpeed) {
      sled.vx = sled.vx / speed * maxSpeed;
      sled.vy = sled.vy / speed * maxSpeed;
      speed = maxSpeed;
    }

    sled.x += sled.vx * dt;
    sled.y += sled.vy * dt;
    clampToWorld(sled, SLED_RADIUS);
    sled.speed = Math.sqrt(sled.vx * sled.vx + sled.vy * sled.vy);

    if (sled.speed > 5) {
      sled.angle = Math.atan2(sled.vy, sled.vx);
    }
    player.x = sled.x;
    player.y = sled.y;
    player.vx = sled.vx;
    player.vy = sled.vy;
    player.dir = sled.angle;
    player.face = Number.isFinite(player.aimAngle) ? player.aimAngle : sled.angle;
    player.speed = sled.speed;
  }

  function spawnParticles(state, x, y, color, count, speed) {
    if (!state.particles) state.particles = [];
    var particles = state.particles;
    var rng = Farline.makeRng(
      ((Math.floor(x * 31) ^ Math.floor(y * 17) ^
        Math.floor((state.time || 0) * 1000)) >>> 0) + particles.length
    );
    var total = Math.max(0, count | 0);
    var velocity = Math.max(0, Number(speed) || 0);

    for (var i = 0; i < total; i += 1) {
      var angle = rng() * Farline.TAU;
      var magnitude = velocity * (0.38 + rng() * 0.82);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * magnitude,
        vy: Math.sin(angle) * magnitude,
        life: 0.28 + rng() * 0.58,
        maxLife: 0.86,
        size: 2 + rng() * 4,
        color: color || '#f3e9ce',
        gravity: 35 + rng() * 75,
        drag: 1.4 + rng() * 2.4
      });
    }

    if (particles.length > 420) {
      particles.splice(0, particles.length - 420);
    }
  }

  function addFloater(state, x, y, text, color) {
    if (!state.floaters) state.floaters = [];
    state.floaters.push({
      x: x,
      y: y,
      text: String(text),
      color: color || '#f3e9ce',
      life: 1.1,
      maxLife: 1.1,
      vy: -32
    });
    if (state.floaters.length > 48) {
      state.floaters.splice(0, state.floaters.length - 48);
    }
  }

  function firePulse(state) {
    var player = state.player;
    if (player.pulseCd > 0 || player.hp <= 0) {
      return false;
    }

    player.pulseCd = 0.55;
    var angle = Number.isFinite(player.aimAngle) ? player.aimAngle : player.face;
    var hitCount = 0;
    var rangeSquared = 150 * 150;
    var halfCone = Math.cos(0.78);

    (state.enemies || []).forEach(function (enemy) {
      if (enemy.hp <= 0 || enemy.respawnT > 0) return;
      var dx = enemy.x - player.x;
      var dy = enemy.y - player.y;
      var distanceSquaredValue = distanceSquared(player.x, player.y, enemy.x, enemy.y);
      if (distanceSquaredValue > rangeSquared || distanceSquaredValue < 0.001) return;

      var distance = Math.sqrt(distanceSquaredValue);
      var dot = (dx * Math.cos(angle) + dy * Math.sin(angle)) / distance;
      if (dot < halfCone) return;

      enemy.hp -= 1;
      enemy.hitT = 0.2;
      enemy.state = 'stunned';
      var knockback = 225 / Math.max(0.6, distance / 100);
      enemy.vx += Math.cos(angle) * knockback;
      enemy.vy += Math.sin(angle) * knockback;
      spawnParticles(state, enemy.x, enemy.y, '#f0b64e', 9, 105);
      addFloater(state, enemy.x, enemy.y - 18, enemy.hp > 0 ? 'stagger' : 'scattered', '#f0b64e');
      hitCount += 1;
    });

    spawnParticles(
      state,
      player.x + Math.cos(angle) * 38,
      player.y + Math.sin(angle) * 38,
      '#f3e9ce',
      12,
      150
    );
    state.pulseFlashT = 0.16;
    return true;
  }

  function hurtPlayer(state, amount, fromX, fromY) {
    var player = state.player;
    if (player.invuln > 0 || player.hp <= 0) return false;

    var damage = Math.max(1, amount | 0);
    player.hp = Math.max(0, player.hp - damage);
    player.invuln = 1;
    state.hurtT = 0.35;

    var dx = player.x - fromX;
    var dy = player.y - fromY;
    var length = Math.sqrt(dx * dx + dy * dy) || 1;
    player.vx += dx / length * 245;
    player.vy += dy / length * 245;

    if (player.mounted) {
      state.sled.vx += dx / length * 170;
      state.sled.vy += dy / length * 170;
    }

    spawnParticles(state, player.x, player.y, '#d86a58', 10, 130);
    if (player.hp <= 0) {
      respawnPlayer(state);
    } else {
      setMessage(state, 'A shardback clips you. Keep moving!', 1.5);
    }
    return true;
  }

  function respawnPlayer(state) {
    var world = state.world;
    var target = null;

    (world.landmarks || []).forEach(function (landmark) {
      if (landmark.lit && (!target || Farline.dist(
        state.player.x,
        state.player.y,
        landmark.x,
        landmark.y
      ) < Farline.dist(state.player.x, state.player.y, target.x, target.y))) {
        target = landmark;
      }
    });

    if (!target) {
      target = Farline.World.landmarkById(world, 'tinwake') || world.landmarks[0];
    }

    var player = state.player;
    player.x = target.x + 42;
    player.y = target.y + 24;
    player.vx = 0;
    player.vy = 0;
    player.hp = player.maxHp;
    player.invuln = 1.6;
    player.mounted = false;
    player.speed = 0;

    if (state.sled) {
      state.sled.x = player.x + 48;
      state.sled.y = player.y + 8;
      state.sled.vx = 0;
      state.sled.vy = 0;
      state.sled.speed = 0;
    }

    setMessage(state, 'Back at ' + target.name + '. Your signal parts are safe.', 3);
  }

  function updateEnemies(state, dt) {
    var player = getPlayerTarget(state);
    (state.enemies || []).forEach(function (enemy) {
      enemy.hitT = Math.max(0, enemy.hitT - dt);
      enemy.attackCd = Math.max(0, (enemy.attackCd || 0) - dt);

      if (enemy.hp <= 0) {
        if (enemy.respawnT > 0) {
          enemy.respawnT -= dt;
          if (enemy.respawnT <= 0) {
            enemy.x = enemy.homeX;
            enemy.y = enemy.homeY;
            if (Farline.dist(enemy.x, enemy.y, player.x, player.y) < 320) {
              enemy.respawnT = 5;
            } else {
              enemy.hp = 2;
              enemy.state = 'wander';
              enemy.vx = 0;
              enemy.vy = 0;
              enemy.respawnT = 0;
            }
          }
        } else {
          enemy.respawnT = 10 + (enemy.phase % 5);
          enemy.hp = -1;
          if (Farline.makeRng((Math.floor(enemy.phase * 1000) ^ Math.floor(state.time * 7)) >>> 0)() < 0.28) {
            state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
            addFloater(state, enemy.x, enemy.y - 20, 'small tonic +1', '#a7c37c');
          }
        }
        return;
      }

      var dx = player.x - enemy.x;
      var dy = player.y - enemy.y;
      var distance = Math.sqrt(dx * dx + dy * dy);
      var desiredX = 0;
      var desiredY = 0;

      if (enemy.hitT > 0) {
        enemy.state = 'stunned';
      } else if (distance < 260) {
        enemy.state = 'chase';
        desiredX = dx / (distance || 1) * 112;
        desiredY = dy / (distance || 1) * 112;
      } else {
        enemy.state = 'wander';
        enemy.wanderT -= dt;
        if (enemy.wanderT <= 0) {
          enemy.wanderT = 0.8 + (enemy.phase % 1.8);
          enemy.wanderAngle += (Math.random() - 0.5) * 2.3;
        }
        var homeDistance = Farline.dist(enemy.x, enemy.y, enemy.homeX, enemy.homeY);
        if (homeDistance > 115) {
          enemy.wanderAngle = Math.atan2(enemy.homeY - enemy.y, enemy.homeX - enemy.x);
        }
        desiredX = Math.cos(enemy.wanderAngle) * 37;
        desiredY = Math.sin(enemy.wanderAngle) * 37;
      }

      var steering = Math.min(1, dt * (enemy.state === 'chase' ? 3.4 : 2));
      enemy.vx += (desiredX - enemy.vx) * steering;
      enemy.vy += (desiredY - enemy.vy) * steering;

      if (enemy.hitT <= 0 && enemy.state !== 'chase') {
        enemy.vx *= Math.max(0, 1 - dt * 2.5);
        enemy.vy *= Math.max(0, 1 - dt * 2.5);
      }

      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.x = Farline.clamp(enemy.x, 30, Config.WORLD_W - 30);
      enemy.y = Farline.clamp(enemy.y, 30, Config.WORLD_H - 30);
      enemy.phase += dt * (enemy.state === 'chase' ? 3.2 : 1.1);

      if (distance < PLAYER_RADIUS + ENEMY_RADIUS + 2 && enemy.attackCd <= 0) {
        enemy.attackCd = 1.15;
        hurtPlayer(state, 1, enemy.x, enemy.y);
      }
    });
  }

  function tryMountToggle(state) {
    var player = state.player;
    var sled = state.sled;

    if (player.mounted) {
      player.mounted = false;
      player.x = sled.x + Math.cos(sled.angle + Math.PI / 2) * 34;
      player.y = sled.y + Math.sin(sled.angle + Math.PI / 2) * 34;
      player.vx = sled.vx * 0.35;
      player.vy = sled.vy * 0.35;
      player.speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
      setMessage(state, 'Dismounted the wind-sled.', 1.4);
      return 'Dismounted the wind-sled.';
    }

    if (Farline.dist(player.x, player.y, sled.x, sled.y) > 95) {
      setMessage(state, 'Move closer to the wind-sled.', 1.3);
      return null;
    }

    player.mounted = true;
    player.x = sled.x;
    player.y = sled.y;
    player.vx = sled.vx;
    player.vy = sled.vy;
    player.speed = sled.speed;
    player.dir = sled.angle;
    player.face = sled.angle;
    setMessage(state, 'Mounted the wind-sled.', 1.4);
    return 'Mounted the wind-sled.';
  }

  function nearestInteractable(state) {
    var player = state.player;
    var world = state.world;
    var candidates = [];

    (world.landmarks || []).forEach(function (landmark) {
      var distance = Farline.dist(player.x, player.y, landmark.x, landmark.y);
      if (distance <= 120) {
        candidates.push({
          kind: 'landmark',
          ref: landmark,
          x: landmark.x,
          y: landmark.y,
          label: landmark.name,
          dist: distance
        });
      }
    });

    (world.caches || []).forEach(function (cache) {
      if (cache.taken) return;
      var distance = Farline.dist(player.x, player.y, cache.x, cache.y);
      if (distance <= 70) {
        candidates.push({
          kind: 'cache',
          ref: cache,
          x: cache.x,
          y: cache.y,
          label: 'Open signal cache',
          dist: distance
        });
      }
    });

    (world.npcs || []).forEach(function (npc) {
      var distance = Farline.dist(player.x, player.y, npc.x, npc.y);
      if (distance <= 85) {
        candidates.push({
          kind: 'npc',
          ref: npc,
          x: npc.x,
          y: npc.y,
          label: 'Talk to ' + npc.name,
          dist: distance
        });
      }
    });

    if (!player.mounted && state.sled) {
      var sledDistance = Farline.dist(player.x, player.y, state.sled.x, state.sled.y);
      if (sledDistance <= 95) {
        candidates.push({
          kind: 'sled',
          ref: state.sled,
          x: state.sled.x,
          y: state.sled.y,
          label: 'Ride the wind-sled',
          dist: sledDistance
        });
      }
    }

    if (!candidates.length) return null;
    candidates.sort(function (a, b) {
      return a.dist - b.dist;
    });
    return candidates[0];
  }

  function updateParticles(state, dt) {
    var particles = state.particles || [];
    for (var i = particles.length - 1; i >= 0; i -= 1) {
      var particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.vy += (particle.gravity || 0) * dt;
      var drag = Math.max(0, 1 - (particle.drag || 0) * dt);
      particle.vx *= drag;
      particle.vy *= drag;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }

    var floaters = state.floaters || [];
    for (var j = floaters.length - 1; j >= 0; j -= 1) {
      var floater = floaters[j];
      floater.life -= dt;
      if (floater.life <= 0) {
        floaters.splice(j, 1);
        continue;
      }
      floater.y += floater.vy * dt;
      floater.vy *= Math.max(0, 1 - dt * 1.5);
    }
  }

  Entities.createPlayer = createPlayer;
  Entities.createSled = createSled;
  Entities.createShardbacks = createShardbacks;
  Entities.updatePlayer = updatePlayer;
  Entities.updateSled = updateSled;
  Entities.updateEnemies = updateEnemies;
  Entities.tryMountToggle = tryMountToggle;
  Entities.firePulse = firePulse;
  Entities.hurtPlayer = hurtPlayer;
  Entities.respawnPlayer = respawnPlayer;
  Entities.nearestInteractable = nearestInteractable;
  Entities.spawnParticles = spawnParticles;
  Entities.updateParticles = updateParticles;
  Entities.addFloater = addFloater;

  Farline.Entities = Entities;
}());
