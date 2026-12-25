(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Config = Farline.Config;
  var Render = {};
  var W = Config.VIEW_W;
  var H = Config.VIEW_H;
  var HORIZON = Config.HORIZON_H;
  var TAU = Farline.TAU;
  var palette = Config.palette;

  var BIOME_COLORS = {
    flats: '#91aa76',
    glasswash: '#c6bb8f',
    copperwood: '#a86b4e',
    ridge: '#938273',
    salt: '#e8dfc9',
    water: '#4b9692'
  };

  var SKY_SETS = [
    {
      top: '#172f43',
      mid: '#4e777d',
      low: '#c39c7c',
      sun: '#f1c17c',
      tint: 'rgba(238, 156, 113, 0.08)'
    },
    {
      top: palette.skyTop,
      mid: palette.skyMid,
      low: palette.skyBottom,
      sun: '#f5e5ae',
      tint: 'rgba(240, 226, 176, 0.015)'
    },
    {
      top: '#382f4b',
      mid: '#976e72',
      low: '#e2ae7e',
      sun: '#f6bd76',
      tint: 'rgba(190, 105, 104, 0.085)'
    },
    {
      top: '#102437',
      mid: '#314c61',
      low: '#78828a',
      sun: '#e3e2d1',
      tint: 'rgba(102, 134, 160, 0.12)'
    }
  ];

  function clamp(value, min, max) {
    return Farline.clamp(value, min, max);
  }

  function lerp(a, b, t) {
    return Farline.lerp(a, b, t);
  }

  function smooth(a, b, value) {
    return Farline.smoothstep(a, b, value);
  }

  function distance(a, b) {
    return Farline.dist(a.x, a.y, b.x, b.y);
  }

  function hash(x, y, salt) {
    return Farline.hash2(
      (x | 0) + ((salt || 0) * 1013),
      (y | 0) - ((salt || 0) * 271)
    );
  }

  function alphaColor(hex, alpha) {
    var value = String(hex || '#000000').replace('#', '');
    if (value.length === 3) {
      value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
    }
    var number = parseInt(value, 16);
    if (!Number.isFinite(number)) return 'rgba(0,0,0,' + alpha + ')';
    return 'rgba(' + ((number >> 16) & 255) + ',' +
      ((number >> 8) & 255) + ',' + (number & 255) + ',' + alpha + ')';
  }

  function roundRect(ctx, x, y, width, height, radius) {
    var r = Math.min(radius || 0, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function path(ctx, points) {
    if (!points || !points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  }

  function visible(point, margin) {
    var padding = margin || 80;
    return point.x > -padding && point.x < W + padding &&
      point.y > HORIZON - padding && point.y < H + padding;
  }

  function worldToScreen(state, x, y) {
    var zoom = 1.22;
    return {
      x: W / 2 + (x - state.camera.x) * zoom,
      y: HORIZON + (H - HORIZON) / 2 +
        (y - state.camera.y) * Config.Y_SQUASH * zoom
    };
  }

  function screenToWorld(state, sx, sy) {
    var zoom = 1.22;
    return {
      x: state.camera.x + (sx - W / 2) / zoom,
      y: state.camera.y +
        (sy - HORIZON - (H - HORIZON) / 2) /
        (Config.Y_SQUASH * zoom)
    };
  }

  function updateCamera(state, dt) {
    if (!state.camera || !state.player) return;
    var player = state.player;
    var lookX = player.vx || 0;
    var lookY = player.vy || 0;
    var speed = Math.sqrt(lookX * lookX + lookY * lookY);
    var lookAmount = Math.min(110, speed * 0.22);

    if (Number.isFinite(player.aimAngle) && !player.mounted) {
      lookX = Math.cos(player.aimAngle) * lookAmount * 0.26;
      lookY = Math.sin(player.aimAngle) * lookAmount * 0.26;
    } else if (speed > 1) {
      lookX = lookX / speed * lookAmount;
      lookY = lookY / speed * lookAmount;
    }

    var desiredX = player.x + lookX;
    var desiredY = player.y + lookY;
    var visibleWorldW = W;
    var visibleWorldH = (H - HORIZON) / Config.Y_SQUASH;
    var halfW = visibleWorldW * 0.5;
    var halfH = visibleWorldH * 0.5;

    desiredX = Config.WORLD_W < visibleWorldW
      ? Config.WORLD_W * 0.5
      : clamp(desiredX, halfW, Config.WORLD_W - halfW);
    desiredY = Config.WORLD_H < visibleWorldH
      ? Config.WORLD_H * 0.5
      : clamp(desiredY, halfH, Config.WORLD_H - halfH);

    var follow = 1 - Math.exp(-Math.max(0.01, dt) * 3.7);
    state.camera.x = lerp(state.camera.x || desiredX, desiredX, follow);
    state.camera.y = lerp(state.camera.y || desiredY, desiredY, follow);
  }

  function drawSky(ctx, state) {
    var t = ((state.dayT || 0) % 1 + 1) % 1;
    var top;
    var middle;
    var horizon;
    var sunColor;
    var night = false;

    if (t < 0.14) {
      var dawnT = smooth(0, 0.14, t);
      top = Farline.mixColor('#172b43', '#41677d', dawnT);
      middle = Farline.mixColor('#48536e', '#91aeb0', dawnT);
      horizon = Farline.mixColor('#b87975', '#f0c58c', dawnT);
      sunColor = '#ffd094';
      night = t < 0.035;
    } else if (t < 0.68) {
      var morningT = smooth(0.14, 0.3, t);
      top = Farline.mixColor('#41677d', '#4d9db3', morningT);
      middle = Farline.mixColor('#91aeb0', '#9ed0cb', morningT);
      horizon = Farline.mixColor('#f0c58c', '#f2d7a4', morningT);
      sunColor = '#fff0ba';
    } else if (t < 0.84) {
      var duskT = smooth(0.68, 0.84, t);
      top = Farline.mixColor('#4d9db3', '#574466', duskT);
      middle = Farline.mixColor('#9ed0cb', '#bd858b', duskT);
      horizon = Farline.mixColor('#f2d7a4', '#f0a978', duskT);
      sunColor = '#ffc47d';
    } else {
      var nightT = smooth(0.84, 1, t);
      top = Farline.mixColor('#574466', '#172b43', nightT);
      middle = Farline.mixColor('#bd858b', '#48536e', nightT);
      horizon = Farline.mixColor('#f0a978', '#b87975', nightT);
      sunColor = '#ddd9ce';
      night = t > 0.96;
    }

    var sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 45);
    sky.addColorStop(0, top);
    sky.addColorStop(0.58, middle);
    sky.addColorStop(1, horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON + 47);

    var arc = t * TAU - Math.PI * 0.5;
    var sunX = W * 0.5 + Math.cos(arc) * W * 0.39;
    var sunY = 65 + Math.sin(arc) * 39;
    var radius = night ? 8 : 15;

    var halo = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 82);
    halo.addColorStop(0, alphaColor(sunColor, night ? 0.23 : 0.3));
    halo.addColorStop(0.35, alphaColor(sunColor, night ? 0.1 : 0.12));
    halo.addColorStop(1, alphaColor(sunColor, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 82, sunY - 82, 164, 164);

    ctx.save();
    ctx.fillStyle = sunColor;
    ctx.shadowColor = sunColor;
    ctx.shadowBlur = night ? 14 : 25;
    ctx.beginPath();
    ctx.arc(sunX, sunY, radius, 0, TAU);
    ctx.fill();
    ctx.restore();

    for (var i = 0; i < 7; i += 1) {
      var seed = hash(i * 73 + 11, 29, state.world.seed);
      var speed = 4 + seed * 8;
      var cloudX = ((seed * (W + 260) + (state.time || 0) * speed) % (W + 300)) - 150;
      var cloudY = 15 + hash(i, 44, state.world.seed) * 47;
      var scale = 0.45 + hash(i * 17, 3, state.world.seed) * 0.58;
      ctx.save();
      ctx.globalAlpha = night ? 0.08 : 0.18;
      ctx.fillStyle = '#fff4da';
      ctx.beginPath();
      ctx.ellipse(cloudX, cloudY, 42 * scale, 8 * scale, 0, 0, TAU);
      ctx.ellipse(cloudX + 24 * scale, cloudY - 5 * scale, 26 * scale, 11 * scale, 0, 0, TAU);
      ctx.ellipse(cloudX - 22 * scale, cloudY - 2 * scale, 23 * scale, 8 * scale, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    var layers = [
      { factor: 0.12, color: night ? '#263d49' : '#547579', alpha: 0.47, baseline: HORIZON + 12 },
      { factor: 0.25, color: night ? '#233b42' : '#365e5d', alpha: 0.75, baseline: HORIZON + 22 }
    ];
    layers.forEach(function (layer, layerIndex) {
      var points = [{ x: -30, y: layer.baseline }];
      for (var index = -1; index <= 13; index += 1) {
        var ridgeIndex = Math.floor(
          (state.camera.x * layer.factor + index * 116) / 116
        );
        var ridgeX = index * 116 -
          ((state.camera.x * layer.factor) % 116);
        var peak = 23 + hash(ridgeIndex, layerIndex * 31, 7) *
          (layerIndex === 0 ? 44 : 30);
        points.push({
          x: ridgeX,
          y: HORIZON - peak + layerIndex * 8
        });
      }
      points.push({ x: W + 30, y: layer.baseline });
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = layer.color;
      path(ctx, points);
      ctx.lineTo(W + 30, HORIZON + 46);
      ctx.lineTo(-30, HORIZON + 46);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    state.world.landmarks.forEach(function (landmark) {
      var relX = landmark.x - state.camera.x;
      if (Math.abs(relX) > W * 1.55) return;
      var x = W / 2 + relX * 0.38;
      var y = HORIZON + 7 - clamp(
        (landmark.y - state.camera.y) * 0.012,
        -12,
        15
      );
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.67;
      ctx.fillStyle = landmark.lit ? '#eac47e' : '#29494a';
      ctx.strokeStyle = ctx.fillStyle;

      if (landmark.kind === 'spire') {
        ctx.beginPath();
        ctx.moveTo(-15, 4);
        ctx.lineTo(-7, -43);
        ctx.lineTo(0, -68);
        ctx.lineTo(8, -42);
        ctx.lineTo(16, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-4, -74, 8, 8);
      } else if (landmark.kind === 'windmill') {
        ctx.fillRect(-4, -29, 8, 32);
        ctx.save();
        ctx.translate(0, -29);
        ctx.rotate((state.time || 0) * 0.22);
        for (var blade = 0; blade < 4; blade += 1) {
          ctx.rotate(Math.PI / 2);
          ctx.fillRect(-2, -18, 4, 18);
        }
        ctx.restore();
      } else if (landmark.kind === 'observatory') {
        ctx.fillRect(-24, -18, 48, 21);
        ctx.beginPath();
        ctx.arc(0, -18, 25, Math.PI, TAU);
        ctx.fill();
      } else if (landmark.kind === 'arch') {
        ctx.fillRect(-21, -34, 9, 37);
        ctx.fillRect(12, -34, 9, 37);
        ctx.fillRect(-21, -39, 42, 9);
      } else {
        ctx.fillRect(-20, -20, 40, 23);
        ctx.beginPath();
        ctx.moveTo(-24, -20);
        ctx.lineTo(0, -35);
        ctx.lineTo(24, -20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    for (var bird = 0; bird < 4; bird += 1) {
      var birdPhase = (state.time || 0) * 0.035 + bird * 1.7;
      var birdX = (bird * 273 + birdPhase * 29 + 120) % (W + 80) - 35;
      var birdY = 24 + (bird % 3) * 15 + Math.sin(birdPhase) * 3;
      ctx.strokeStyle = 'rgba(35, 53, 53, 0.58)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(birdX - 5, birdY);
      ctx.quadraticCurveTo(birdX - 2, birdY - 4, birdX, birdY);
      ctx.quadraticCurveTo(birdX + 3, birdY - 4, birdX + 6, birdY);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(24, 47, 47, 0.15)';
    ctx.fillRect(0, HORIZON - 2, W, 4);
  }

  function drawClouds(ctx, state) {
    var time = state.time || 0;
    for (var i = 0; i < 9; i += 1) {
      var seed = hash(i * 73 + 11, 29, state.world.seed);
      var speed = 5 + seed * 11;
      var x = ((seed * (W + 260) + time * speed) % (W + 300)) - 150;
      var y = 14 + hash(i, 44, state.world.seed) * 56;
      var scale = 0.42 + hash(i * 17, 3, state.world.seed) * 0.7;
      ctx.save();
      ctx.globalAlpha = 0.1 + seed * 0.09;
      ctx.fillStyle = '#fbf0d7';
      ctx.beginPath();
      ctx.ellipse(x, y, 42 * scale, 9 * scale, 0, 0, TAU);
      ctx.ellipse(x + 24 * scale, y - 5 * scale, 27 * scale, 12 * scale, 0, 0, TAU);
      ctx.ellipse(x - 23 * scale, y - 2 * scale, 23 * scale, 8 * scale, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function mountainPoint(index, layer, cameraX) {
    var worldIndex = Math.floor((cameraX * layer + index * 116) / 116);
    var x = index * 116 - ((cameraX * layer) % 116);
    var noise = hash(worldIndex, layer * 31, 7);
    var peak = 20 + noise * (layer === 1 ? 48 : 32);
    return { x: x, y: HORIZON - peak };
  }

  function drawMountainLayers(ctx, state) {
    var layers = [
      { factor: 0.13, color: '#405c5e', alpha: 0.48, baseline: HORIZON + 12 },
      { factor: 0.26, color: '#29484a', alpha: 0.72, baseline: HORIZON + 21 }
    ];

    layers.forEach(function (layer, layerIndex) {
      var points = [{ x: -40, y: layer.baseline }];
      for (var i = -1; i <= 13; i += 1) {
        var point = mountainPoint(i, layerIndex + 1, state.camera.x);
        point.y += layerIndex * 8;
        points.push(point);
      }
      points.push({ x: W + 50, y: layer.baseline });
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = layer.color;
      path(ctx, points);
      ctx.lineTo(W + 50, HORIZON + 48);
      ctx.lineTo(-40, HORIZON + 48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawHorizonLandmarks(ctx, state) {
    var world = state.world;
    var horizonY = HORIZON + 8;
    var centerWorldX = state.camera.x;
    var span = W * 1.6;

    world.landmarks.forEach(function (landmark) {
      var rel = landmark.x - centerWorldX;
      if (Math.abs(rel) > span) return;
      var x = W / 2 + rel * 0.38;
      var depthY = horizonY - clamp((landmark.y - state.camera.y) * 0.012, -12, 17);
      var scale = clamp(0.58 + (1400 - landmark.y) / 4200, 0.45, 0.85);
      ctx.save();
      ctx.translate(x, depthY);
      ctx.scale(scale, scale);
      ctx.globalAlpha = 0.65;
      drawSilhouette(ctx, landmark, state.time || 0);
      ctx.restore();
    });
  }

  function drawSilhouette(ctx, landmark, time) {
    ctx.fillStyle = landmark.lit ? '#e2bd77' : '#203a3c';
    ctx.strokeStyle = landmark.lit ? '#f0c872' : '#203a3c';
    ctx.lineWidth = 4;
    if (landmark.kind === 'spire') {
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(-7, -48);
      ctx.lineTo(0, -74);
      ctx.lineTo(9, -47);
      ctx.lineTo(18, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-5, -79, 10, 8);
    } else if (landmark.kind === 'windmill') {
      ctx.fillRect(-5, -31, 10, 35);
      drawMillBlades(ctx, 0, -31, 18, time * 0.22);
    } else if (landmark.kind === 'observatory') {
      ctx.fillRect(-26, -19, 52, 22);
      ctx.beginPath();
      ctx.arc(0, -19, 27, Math.PI, TAU);
      ctx.fill();
    } else if (landmark.kind === 'arch') {
      ctx.fillRect(-23, -35, 10, 38);
      ctx.fillRect(13, -35, 10, 38);
      ctx.fillRect(-23, -40, 46, 10);
    } else {
      ctx.fillRect(-22, -22, 44, 25);
      ctx.beginPath();
      ctx.moveTo(-26, -22);
      ctx.lineTo(0, -38);
      ctx.lineTo(26, -22);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBirds(ctx, state) {
    for (var i = 0; i < 5; i += 1) {
      var phase = (state.time || 0) * 0.035 + i * 1.7;
      var x = (i * 271 + phase * 31 + 120) % (W + 100) - 40;
      var y = 24 + (i % 3) * 17 + Math.sin(phase) * 3;
      ctx.strokeStyle = 'rgba(30, 53, 54, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.quadraticCurveTo(x - 2, y - 4, x, y);
      ctx.quadraticCurveTo(x + 3, y - 4, x + 6, y);
      ctx.stroke();
    }
  }

  function drawTerrain(ctx, state) {
    var top = HORIZON;
    var groundHeight = H - top;
    var baseBiome = Farline.World.biomeAt(state.world, state.camera.x, state.camera.y);
    var baseColor = BIOME_COLORS[baseBiome] || palette.grass;

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, top, W, groundHeight);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, W, groundHeight);
    ctx.clip();

    var cell = 22;
    for (var screenY = top; screenY < H; screenY += cell) {
      for (var screenX = 0; screenX < W; screenX += cell) {
        var centerX = screenX + cell * 0.5;
        var centerY = screenY + cell * 0.5;
        var worldPoint = screenToWorld(state, centerX, centerY);
        var biome = Farline.World.biomeAt(state.world, worldPoint.x, worldPoint.y);
        var color = BIOME_COLORS[biome] || baseColor;
        var cellX = Math.floor(worldPoint.x / 22);
        var cellY = Math.floor(worldPoint.y / 22);
        var variation = hash(cellX, cellY, state.world.seed + 313);
        var shade = hash(cellX, cellY, state.world.seed + 719);
        color = Farline.mixColor(color, baseColor, 0.08 + variation * 0.1);
        color = Farline.mixColor(
          color,
          shade > 0.5 ? '#fff8e5' : '#263a36',
          Math.abs(shade - 0.5) * 0.045
        );

        ctx.fillStyle = color;
        ctx.fillRect(screenX, screenY, cell + 1, cell + 1);
      }
    }

    var light = ctx.createLinearGradient(0, top, 0, H);
    light.addColorStop(0, 'rgba(255, 242, 208, 0.055)');
    light.addColorStop(0.52, 'rgba(255, 242, 208, 0)');
    light.addColorStop(1, 'rgba(24, 39, 34, 0.14)');
    ctx.fillStyle = light;
    ctx.fillRect(0, top, W, groundHeight);
    ctx.restore();

    drawTerrainTexture(ctx, state);
    drawWorldBounds(ctx, state);
  }

  function drawWorldBounds(ctx, state) {
    var corners = [
      worldToScreen(state, 0, 0),
      worldToScreen(state, Config.WORLD_W, 0),
      worldToScreen(state, Config.WORLD_W, Config.WORLD_H),
      worldToScreen(state, 0, Config.WORLD_H)
    ];
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 47, 43, 0.23)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 13]);
    path(ctx, corners);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function drawTerrainTexture(ctx, state) {
    var world = state.world;
    var zoom = 1.22;
    var halfW = W / (2 * zoom);
    var halfH = (H - HORIZON) / (2 * Config.Y_SQUASH * zoom);
    var minX = state.camera.x - halfW - 30;
    var maxX = state.camera.x + halfW + 30;
    var minY = state.camera.y - halfH - 30;
    var maxY = state.camera.y + halfH + 30;
    var spacing = 36;
    var startX = Math.floor(minX / spacing) * spacing;
    var startY = Math.floor(minY / spacing) * spacing;

    for (var wx = startX; wx <= maxX; wx += spacing) {
      for (var wy = startY; wy <= maxY; wy += spacing) {
        if (wx < 0 || wy < 0 ||
            wx >= Config.WORLD_W || wy >= Config.WORLD_H) continue;

        var cellX = Math.floor(wx / spacing);
        var cellY = Math.floor(wy / spacing);
        var value = hash(cellX, cellY, world.seed);
        if (value < 0.36) continue;

        var jitterX = (hash(cellX, cellY, 17) - 0.5) * 22;
        var jitterY = (hash(cellX, cellY, 29) - 0.5) * 22;
        var point = worldToScreen(state, wx + jitterX, wy + jitterY);
        if (!visible(point, 12)) continue;

        var biome = Farline.World.biomeAt(world, wx + 18, wy + 18);
        var mark = hash(cellX, cellY, 41);
        ctx.save();
        ctx.lineCap = 'round';

        if (biome === 'salt') {
          ctx.strokeStyle = mark > 0.72
            ? 'rgba(119, 111, 92, 0.24)'
            : 'rgba(255, 250, 231, 0.32)';
          ctx.lineWidth = 1;
          if (mark > 0.72) {
            ctx.beginPath();
            ctx.moveTo(point.x - 4, point.y);
            ctx.lineTo(point.x - 1, point.y - 2);
            ctx.lineTo(point.x + 2, point.y + 1);
            ctx.lineTo(point.x + 5, point.y - 1);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(point.x - 3, point.y + 1);
            ctx.lineTo(point.x + 3, point.y - 1);
            ctx.stroke();
          }
        } else if (biome === 'glasswash') {
          ctx.strokeStyle = 'rgba(116, 97, 65, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(point.x - 5, point.y);
          ctx.quadraticCurveTo(point.x, point.y - 2, point.x + 5, point.y);
          ctx.stroke();
        } else if (biome === 'ridge') {
          ctx.strokeStyle = 'rgba(63, 56, 48, 0.24)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(point.x - 4, point.y + 2);
          ctx.lineTo(point.x + 3, point.y - 2);
          ctx.stroke();
        } else if (biome === 'copperwood' && mark > 0.68) {
          ctx.fillStyle = 'rgba(226, 160, 101, 0.45)';
          ctx.beginPath();
          ctx.arc(point.x, point.y, 1.4, 0, TAU);
          ctx.fill();
        } else if (biome === 'flats' || biome === 'copperwood') {
          var strokeColor = biome === 'copperwood'
            ? 'rgba(61, 74, 49, 0.36)'
            : 'rgba(54, 82, 54, 0.37)';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.2;
          var sway = (hash(cellX, cellY, 53) - 0.5) * 3;
          ctx.beginPath();
          ctx.moveTo(point.x - 3, point.y + 2);
          ctx.quadraticCurveTo(point.x + sway, point.y - 3, point.x + 4, point.y - 1);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    (world.rocks || []).forEach(function (rock) {
      var point = worldToScreen(state, rock.x, rock.y);
      if (!visible(point, rock.r + 10)) return;
      drawRock(ctx, point, rock);
    });
  }

  function drawBiomeMarks(ctx, state) {
    var cell = 32;
    var zoom = 1.22;
    var halfW = W / (2 * zoom);
    var halfH = (H - HORIZON) / (2 * Config.Y_SQUASH * zoom);
    var minX = state.camera.x - halfW - cell;
    var maxX = state.camera.x + halfW + cell;
    var minY = state.camera.y - halfH - cell;
    var maxY = state.camera.y + halfH + cell;

    for (var wx = Math.floor(minX / cell) * cell; wx <= maxX; wx += cell) {
      for (var wy = Math.floor(minY / cell) * cell; wy <= maxY; wy += cell) {
        var cellX = Math.floor(wx / cell);
        var cellY = Math.floor(wy / cell);
        var value = hash(cellX, cellY, state.world.seed + 61);
        if (value < 0.48) continue;

        var x = wx + hash(cellX, cellY, 83) * cell;
        var y = wy + hash(cellX, cellY, 97) * cell;
        var point = worldToScreen(state, x, y);
        if (!visible(point, 14)) continue;

        var biome = Farline.World.biomeAt(state.world, x, y);
        var detail = hash(cellX, cellY, 127);
        ctx.save();
        ctx.lineCap = 'round';

        if (biome === 'salt') {
          if (value > 0.76) {
            ctx.strokeStyle = detail > 0.5
              ? 'rgba(126, 116, 95, 0.22)'
              : 'rgba(255, 250, 234, 0.3)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(point.x - 4, point.y + 1);
            ctx.lineTo(point.x - 1, point.y - 1);
            ctx.lineTo(point.x + 1, point.y + 1);
            ctx.lineTo(point.x + 4, point.y - 2);
            ctx.stroke();
          }
        } else if (biome === 'ridge') {
          ctx.strokeStyle = 'rgba(62, 54, 47, 0.23)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(point.x - 4, point.y + 2);
          ctx.lineTo(point.x + 2, point.y - 2);
          if (detail > 0.58) {
            ctx.moveTo(point.x, point.y + 4);
            ctx.lineTo(point.x + 5, point.y);
          }
          ctx.stroke();
        } else if (biome === 'copperwood') {
          if (value > 0.79) {
            ctx.fillStyle = detail > 0.5
              ? 'rgba(155, 74, 50, 0.36)'
              : 'rgba(205, 132, 72, 0.4)';
            ctx.beginPath();
            ctx.ellipse(point.x, point.y, 2, 1.2, detail * TAU, 0, TAU);
            ctx.fill();
          }
        } else if (biome === 'glasswash') {
          ctx.strokeStyle = 'rgba(102, 88, 61, 0.22)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(point.x, point.y, 4 + detail * 4, 3.7, 5.7);
          ctx.stroke();
        }

        ctx.restore();
      }
    }
  }

  function drawRock(ctx, point, rock) {
    var r = rock.r * 0.72;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.fillStyle = 'rgba(30, 40, 36, 0.2)';
    ctx.beginPath();
    ctx.ellipse(2, 5, r * 1.15, r * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#716b5d';
    ctx.strokeStyle = 'rgba(43, 52, 46, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r, 2);
    ctx.lineTo(-r * 0.72, -r * 0.62);
    ctx.lineTo(-r * 0.12, -r);
    ctx.lineTo(r * 0.72, -r * 0.64);
    ctx.lineTo(r, r * 0.25);
    ctx.lineTo(r * 0.35, r * 0.7);
    ctx.lineTo(-r * 0.66, r * 0.57);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(235, 218, 177, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.48);
    ctx.lineTo(r * 0.2, -r * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  function drawRivers(ctx, state) {
    var world = state.world;

    world.rivers.forEach(function (river, riverIndex) {
      var screenPoints = river.points.map(function (point) {
        return worldToScreen(state, point.x, point.y);
      });

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.strokeStyle = 'rgba(151, 126, 87, 0.55)';
      ctx.lineWidth = (river.width + 15) * Config.Y_SQUASH;
      path(ctx, screenPoints);
      ctx.stroke();

      ctx.strokeStyle = palette.waterDeep;
      ctx.lineWidth = river.width * Config.Y_SQUASH;
      path(ctx, screenPoints);
      ctx.stroke();

      ctx.strokeStyle = palette.water;
      ctx.lineWidth = river.width * Config.Y_SQUASH * 0.72;
      path(ctx, screenPoints);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(194, 226, 203, 0.56)';
      ctx.lineWidth = 2;
      ctx.setLineDash([24, 35]);
      ctx.lineDashOffset = -(state.time || 0) * (riverIndex ? 15 : 24);
      path(ctx, screenPoints);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(239, 226, 187, 0.34)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 30]);
      ctx.lineDashOffset = (state.time || 0) * 11;
      path(ctx, screenPoints);
      ctx.stroke();

      ctx.restore();
    });

    drawFordStones(ctx, state);
    drawStreamCrossings(ctx, state);
  }

  function drawFordStones(ctx, state) {
    var ford = Farline.World.landmarkById(state.world, 'bellwater');
    if (!ford) return;

    for (var i = -3; i <= 3; i += 1) {
      var x = ford.x + i * 27;
      var y = ford.y + Math.sin(i * 0.7) * 16;
      var point = worldToScreen(state, x, y);
      if (!visible(point, 20)) continue;
      ctx.save();
      ctx.fillStyle = '#d6c6a2';
      ctx.strokeStyle = 'rgba(47, 73, 69, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 14, 7, 0.08 * i, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawStreamCrossings(ctx, state) {
    var road = state.world.road || [];
    for (var i = 1; i < road.length; i += 1) {
      var a = road[i - 1];
      var b = road[i];
      var stream = state.world.rivers[1];
      if (!stream) break;
      var da = Farline.World.isWater(state.world, a.x, a.y);
      var db = Farline.World.isWater(state.world, b.x, b.y);
      if (!da && !db) continue;
      var mid = worldToScreen(state, (a.x + b.x) / 2, (a.y + b.y) / 2);
      if (!visible(mid, 50)) continue;
      ctx.save();
      ctx.translate(mid.x, mid.y);
      ctx.rotate(Math.atan2((b.y - a.y) * Config.Y_SQUASH, b.x - a.x));
      for (var plank = -2; plank <= 2; plank += 1) {
        ctx.fillStyle = plank % 2 ? '#b89561' : '#c9a875';
        ctx.fillRect(-32, plank * 7 - 3, 64, 5);
      }
      ctx.strokeStyle = '#725d43';
      ctx.lineWidth = 2;
      ctx.strokeRect(-33, -18, 66, 36);
      ctx.restore();
    }
  }

  function drawRoutes(ctx, state) {
    var world = state.world;

    world.trails.forEach(function (trail, index) {
      var points = trail.map(function (point) {
        return worldToScreen(state, point.x, point.y);
      });
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = index === 1 ? 'rgba(87, 76, 59, 0.38)' : 'rgba(73, 68, 54, 0.31)';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 9]);
      path(ctx, points);
      ctx.stroke();
      ctx.restore();
    });

    var road = world.road.map(function (point) {
      return worldToScreen(state, point.x, point.y);
    });
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(58, 48, 37, 0.36)';
    ctx.lineWidth = 18;
    path(ctx, road);
    ctx.stroke();
    ctx.strokeStyle = palette.road;
    ctx.lineWidth = 14;
    path(ctx, road);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246, 230, 189, 0.74)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -(state.time || 0) * 8;
    path(ctx, road);
    ctx.stroke();
    ctx.restore();

    drawQuestRoute(ctx, state);
    drawWaypoint(ctx, state);
  }

  function drawQuestRoute(ctx, state) {
    var objective = Farline.Quests.objectivePoint(state);
    if (!objective) return;

    var route = Farline.World.routePoints(
      state.world,
      state.player.x,
      state.player.y,
      objective.x,
      objective.y
    );
    var points = route.map(function (point) {
      return worldToScreen(state, point.x, point.y);
    });

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(53, 41, 24, 0.72)';
    ctx.lineWidth = 8;
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -(state.time || 0) * 20;
    path(ctx, points);
    ctx.stroke();

    ctx.strokeStyle = palette.amber;
    ctx.lineWidth = 4;
    path(ctx, points);
    ctx.stroke();

    drawRouteArrows(ctx, points, state.time || 0);
    ctx.restore();
    drawObjectiveMarker(ctx, state, objective);
  }

  function drawRouteArrows(ctx, points, time) {
    if (points.length < 2) return;
    var stride = 84;
    var offset = (time * 22) % stride;

    for (var i = 1; i < points.length; i += 1) {
      var a = points[i - 1];
      var b = points[i];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var length = Math.sqrt(dx * dx + dy * dy);
      if (length < 28) continue;

      for (var d = offset; d < length; d += stride) {
        var t = d / length;
        var x = lerp(a.x, b.x, t);
        var y = lerp(a.y, b.y, t);
        var angle = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = '#fff0bf';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawObjectiveMarker(ctx, state, objective) {
    var point = worldToScreen(state, objective.x, objective.y);
    if (!visible(point, 100)) return;

    var pulse = 1 + Math.sin((state.time || 0) * 4.2) * 0.14;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.strokeStyle = 'rgba(255, 217, 125, 0.82)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -5, 30 * pulse, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 245, 204, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -5, 39 * pulse, 0, TAU);
    ctx.stroke();

    var bounce = Math.sin((state.time || 0) * 3.8) * 4;
    ctx.fillStyle = palette.amber;
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -56 + bounce);
    ctx.lineTo(9, -44 + bounce);
    ctx.lineTo(0, -34 + bounce);
    ctx.lineTo(-9, -44 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawOutlinedText(ctx, objective.label, point.x, point.y - 66, {
      font: '700 14px system-ui, sans-serif',
      fill: '#ffe5a1',
      align: 'center',
      lineWidth: 4
    });
  }

  function drawWaypoint(ctx, state) {
    if (!state.waypoint) return;
    var point = worldToScreen(state, state.waypoint.x, state.waypoint.y);
    if (!visible(point, 50)) return;

    ctx.save();
    ctx.strokeStyle = '#e7f0d3';
    ctx.fillStyle = 'rgba(31, 68, 65, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 15, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(point.x - 7, point.y);
    ctx.lineTo(point.x + 7, point.y);
    ctx.moveTo(point.x, point.y - 7);
    ctx.lineTo(point.x, point.y + 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawEntities(ctx, state) {
    var items = [];
    var world = state.world;

    (world.lamps || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'lamp', ref: entity });
    });
    (world.houses || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'house', ref: entity });
    });
    (world.caches || []).forEach(function (entity) {
      if (!entity.taken) items.push({ y: entity.y, kind: 'cache', ref: entity });
    });
    (world.trees || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'tree', ref: entity });
    });
    (world.rocks || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'rock', ref: entity });
    });
    (world.landmarks || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'landmark', ref: entity });
    });
    (world.npcs || []).forEach(function (entity) {
      items.push({ y: entity.y, kind: 'npc', ref: entity });
    });
    (state.enemies || []).forEach(function (entity) {
      if (entity.hp > 0) items.push({ y: entity.y, kind: 'enemy', ref: entity });
    });
    if (state.sled) items.push({ y: state.sled.y, kind: 'sled', ref: state.sled });
    if (state.player && !state.player.mounted) {
      items.push({ y: state.player.y, kind: 'player', ref: state.player });
    }
    if (state.player && state.player.mounted) {
      items.push({ y: state.player.y, kind: 'rider', ref: state.player });
    }

    items.sort(function (a, b) {
      return a.y - b.y;
    });

    items.forEach(function (item) {
      var point = worldToScreen(state, item.ref.x, item.ref.y);
      if (!visible(point, 110)) return;
      switch (item.kind) {
        case 'lamp': drawLamp(ctx, point, item.ref, state); break;
        case 'house': drawHouse(ctx, point, item.ref); break;
        case 'cache': drawCache(ctx, point, item.ref, state); break;
        case 'tree': drawTree(ctx, point, item.ref, state); break;
        case 'rock': drawRock(ctx, point, item.ref); break;
        case 'landmark': drawLandmark(ctx, state, item.ref, point); break;
        case 'npc': drawNpc(ctx, point, item.ref, state); break;
        case 'enemy': drawEnemy(ctx, point, item.ref, state); break;
        case 'sled': drawSled(ctx, point, item.ref, state); break;
        case 'player': drawPlayer(ctx, point, item.ref, state, false); break;
        case 'rider': drawPlayer(ctx, point, item.ref, state, true); break;
        default: break;
      }
    });
  }

  function drawShadow(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(27, 39, 34, ' + (alpha || 0.25) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawLamp(ctx, point, lamp, state) {
    var pulse = 0.7 + Math.sin((state.time || 0) * 2 + lamp.phase) * 0.12;
    drawShadow(ctx, point.x, point.y + 3, 9, 4, 0.2);
    ctx.save();
    ctx.strokeStyle = '#584d3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x, point.y - 18);
    ctx.stroke();
    ctx.fillStyle = '#796b50';
    ctx.fillRect(point.x - 4, point.y - 21, 8, 5);
    ctx.fillStyle = '#f0b64e';
    ctx.shadowColor = '#f0b64e';
    ctx.shadowBlur = 11 * pulse;
    ctx.beginPath();
    ctx.arc(point.x, point.y - 23, lamp.lit ? 4 : 2.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawHouse(ctx, point, house) {
    var x = point.x;
    var y = point.y;
    var w = house.w || 30;
    var h = house.h || 24;
    var roofColor = house.roof === 'rust' ? '#a9533e' : '#d7c19a';

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(house.angle || 0);
    drawShadow(ctx, 2, 4, w * 0.72, h * 0.4, 0.22);

    ctx.fillStyle = '#b9a77f';
    ctx.strokeStyle = '#4c4b3d';
    ctx.lineWidth = 2;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.strokeRect(-w / 2, -h, w, h);

    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 5, -h);
    ctx.lineTo(0, -h - h * 0.52);
    ctx.lineTo(w / 2 + 5, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#634638';
    ctx.fillRect(-4, -12, 9, 12);
    ctx.fillStyle = '#f5d17d';
    ctx.fillRect(w * 0.22, -h * 0.68, 5, 5);
    ctx.restore();
  }

  function drawCache(ctx, point, cache, state) {
    var pulse = 0.6 + Math.sin((state.time || 0) * 3 + point.x) * 0.18;
    drawShadow(ctx, point.x, point.y + 3, 17, 6, 0.25);
    ctx.save();
    ctx.fillStyle = '#704b35';
    ctx.strokeStyle = '#392f28';
    ctx.lineWidth = 2;
    roundRect(ctx, point.x - 13, point.y - 15, 26, 17, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b66b42';
    ctx.fillRect(point.x - 13, point.y - 16, 26, 7);
    ctx.strokeRect(point.x - 13, point.y - 16, 26, 7);
    ctx.fillStyle = '#f0b64e';
    ctx.fillRect(point.x - 2, point.y - 12, 4, 6);
    ctx.shadowColor = '#f0b64e';
    ctx.shadowBlur = 9 * pulse;
    ctx.fillStyle = 'rgba(255, 217, 125, ' + (0.42 * pulse) + ')';
    ctx.beginPath();
    ctx.arc(point.x, point.y - 23, 7 + pulse * 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTree(ctx, point, tree, state) {
    var scale = tree.r / 18;
    var sway = Math.sin((state.time || 0) * 0.75 + tree.phase) * 1.6;
    var crown = tree.kind === 'copper' ? '#a8513b' :
      tree.kind === 'pine' ? '#3d6656' : '#70815b';
    var light = tree.kind === 'copper' ? '#cc7750' :
      tree.kind === 'pine' ? '#60816a' : '#95a274';

    drawShadow(ctx, point.x + 2, point.y + 5, 18 * scale, 8 * scale, 0.27);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.fillStyle = '#65513d';
    ctx.fillRect(-3 * scale, -13 * scale, 6 * scale, 18 * scale);

    if (tree.kind === 'pine') {
      ctx.fillStyle = crown;
      ctx.strokeStyle = alphaColor('#273d38', 0.64);
      ctx.lineWidth = 1.7;
      for (var i = 0; i < 3; i += 1) {
        var baseY = -9 * scale - i * 9 * scale;
        ctx.beginPath();
        ctx.moveTo(sway * 0.3, baseY - 18 * scale);
        ctx.lineTo(-16 * scale + i * 2 * scale, baseY + 7 * scale);
        ctx.lineTo(16 * scale - i * 2 * scale, baseY + 7 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = crown;
      ctx.strokeStyle = alphaColor('#273d38', 0.64);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sway, -21 * scale, 17 * scale, 0, TAU);
      ctx.arc(-10 * scale, -15 * scale, 11 * scale, 0, TAU);
      ctx.arc(10 * scale, -14 * scale, 12 * scale, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = alphaColor(light, 0.75);
      ctx.beginPath();
      ctx.arc(-5 * scale, -26 * scale, 7 * scale, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLandmark(ctx, state, landmark, point) {
    var time = state.time || 0;
    var scale = landmark.kind === 'spire' ? 1.35 : 1;
    var glow = landmark.lit ? 0.8 : 0.25;

    drawShadow(ctx, point.x, point.y + 7, 52 * scale, 15 * scale, 0.26);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.scale(scale, scale);

    if (landmark.lit) {
      ctx.save();
      ctx.globalAlpha = 0.11 + Math.sin(time * 1.6 + landmark.x) * 0.025;
      ctx.fillStyle = '#ffd56f';
      ctx.beginPath();
      ctx.moveTo(-34, -4);
      ctx.lineTo(-17, -165);
      ctx.lineTo(21, -165);
      ctx.lineTo(38, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    switch (landmark.kind) {
      case 'camp': drawCamp(ctx, landmark, state); break;
      case 'arch': drawArch(ctx, landmark); break;
      case 'ford': drawLandmarkFord(ctx, landmark, state); break;
      case 'observatory': drawObservatory(ctx, landmark, state); break;
      case 'windmill': drawWindmill(ctx, landmark, time); break;
      case 'spire': drawSpire(ctx, landmark, state); break;
      default: drawCamp(ctx, landmark, state); break;
    }

    if (landmark.lit) {
      ctx.fillStyle = '#ffe39a';
      ctx.shadowColor = '#ffcb62';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, -42, 7 + Math.sin(time * 4) * 1.5, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();

    var near = distance(state.player, landmark) < 700;
    if (near || landmark.discovered) {
      drawLandmarkLabel(ctx, landmark, point, state);
    }
  }

  function drawCamp(ctx, landmark, state) {
    ctx.save();
    ctx.fillStyle = '#785a41';
    ctx.fillRect(-5, -43, 10, 45);
    ctx.fillStyle = '#d8bd86';
    ctx.beginPath();
    ctx.moveTo(-15, -43);
    ctx.lineTo(0, -62);
    ctx.lineTo(15, -43);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#443e35';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawTent(ctx, -43, -2, '#b96143', '#e4c894');
    drawTent(ctx, 38, -1, '#668477', '#d4c29a');

    ctx.strokeStyle = '#f0b64e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.lineTo(0, -85);
    ctx.stroke();
    ctx.fillStyle = '#f0b64e';
    ctx.beginPath();
    ctx.moveTo(0, -83);
    ctx.lineTo(18, -78);
    ctx.lineTo(0, -72);
    ctx.closePath();
    ctx.fill();

    if (!landmark.lit) {
      ctx.fillStyle = 'rgba(240, 182, 78, 0.7)';
      ctx.beginPath();
      ctx.ellipse(0, -5, 16, 7, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTent(ctx, x, y, color, trim) {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#433b31';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 20, y);
    ctx.lineTo(x, y - 31);
    ctx.lineTo(x + 22, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function drawArch(ctx, landmark) {
    ctx.fillStyle = '#806e59';
    ctx.strokeStyle = '#514b3d';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-49, 0);
    ctx.lineTo(-43, -74);
    ctx.lineTo(-27, -88);
    ctx.lineTo(-13, -75);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(11, -75);
    ctx.lineTo(26, -91);
    ctx.lineTo(44, -72);
    ctx.lineTo(49, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#968268';
    ctx.beginPath();
    ctx.moveTo(-39, -72);
    ctx.quadraticCurveTo(0, -112, 39, -72);
    ctx.lineTo(34, -59);
    ctx.quadraticCurveTo(0, -91, -34, -58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0b64e';
    ctx.globalAlpha = landmark.lit ? 0.9 : 0.55;
    ctx.beginPath();
    ctx.arc(0, -80, 6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawLandmarkFord(ctx, landmark, state) {
    ctx.fillStyle = '#715d45';
    ctx.fillRect(-54, -8, 108, 8);
    ctx.strokeStyle = '#4b4335';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-49, -1);
    ctx.lineTo(-49, -51);
    ctx.moveTo(49, -1);
    ctx.lineTo(49, -51);
    ctx.stroke();

    ctx.strokeStyle = '#d0b879';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-49, -44);
    ctx.quadraticCurveTo(0, -30, 49, -44);
    ctx.stroke();

    ctx.fillStyle = '#cbb988';
    for (var i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * 22, -5 + (i % 2) * 4, 12, 5, 0, 0, TAU);
      ctx.fill();
    }

    ctx.fillStyle = landmark.lit ? '#f0b64e' : '#8a7961';
    ctx.fillRect(-4, -70, 8, 68);
    ctx.beginPath();
    ctx.arc(0, -71, 10, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#524535';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7df9e';
    ctx.beginPath();
    ctx.arc(0, -71, 3, 0, TAU);
    ctx.fill();

    if (landmark.lit) {
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin((state.time || 0) * 3) * 0.08;
      ctx.fillStyle = '#f0b64e';
      ctx.beginPath();
      ctx.ellipse(0, -72, 20, 26, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawObservatory(ctx, landmark, state) {
    ctx.fillStyle = '#83715d';
    ctx.strokeStyle = '#473f37';
    ctx.lineWidth = 3;
    ctx.fillRect(-49, -42, 98, 43);
    ctx.strokeRect(-49, -42, 98, 43);

    ctx.fillStyle = '#aa6249';
    ctx.beginPath();
    ctx.moveTo(-55, -40);
    ctx.lineTo(-48, -75);
    ctx.lineTo(48, -75);
    ctx.lineTo(55, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d2bb91';
    ctx.beginPath();
    ctx.arc(0, -74, 40, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4b5d5b';
    ctx.beginPath();
    ctx.moveTo(-19, -74);
    ctx.quadraticCurveTo(-8, -112, 19, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#242f30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-7, -79);
    ctx.lineTo(16, -104);
    ctx.stroke();
    ctx.fillStyle = landmark.lit ? '#f0b64e' : '#657876';
    ctx.beginPath();
    ctx.arc(16, -104, 5, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#d4b67d';
    ctx.fillRect(-8, -26, 16, 26);
    if (landmark.lit) {
      ctx.fillStyle = 'rgba(255, 214, 120, 0.48)';
      ctx.fillRect(-6, -25, 12, 20);
    }
  }

  function drawWindmill(ctx, landmark, time) {
    ctx.fillStyle = '#9d8869';
    ctx.strokeStyle = '#463e34';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.lineTo(-11, -66);
    ctx.lineTo(11, -66);
    ctx.lineTo(19, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c4a77a';
    ctx.fillRect(-6, -20, 12, 20);
    drawMillBlades(ctx, 0, -65, 43, time * (landmark.lit ? 1.1 : 0.55) + landmark.x * 0.01);

    if (landmark.lit) {
      ctx.fillStyle = '#f0b64e';
      ctx.beginPath();
      ctx.arc(0, -65, 5, 0, TAU);
      ctx.fill();
    }
  }

  function drawMillBlades(ctx, x, y, length, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#d2c09c';
    ctx.strokeStyle = '#4d463c';
    ctx.lineWidth = 2;
    for (var i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate(i * Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.lineTo(-6, -length * 0.86);
      ctx.lineTo(0, -length);
      ctx.lineTo(7, -length * 0.83);
      ctx.lineTo(3, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#f0b64e';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSpire(ctx, landmark, state) {
    ctx.fillStyle = '#3e5553';
    ctx.strokeStyle = '#223836';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-41, 0);
    ctx.lineTo(-25, -64);
    ctx.lineTo(-15, -135);
    ctx.lineTo(-5, -171);
    ctx.lineTo(5, -171);
    ctx.lineTo(16, -133);
    ctx.lineTo(25, -63);
    ctx.lineTo(42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#67817a';
    ctx.beginPath();
    ctx.moveTo(-16, -134);
    ctx.lineTo(-4, -166);
    ctx.lineTo(0, -86);
    ctx.lineTo(-12, -57);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#c17b4f';
    ctx.fillRect(-23, -63, 46, 8);
    ctx.fillRect(-32, -25, 64, 8);
    ctx.fillStyle = '#b49b73';
    ctx.fillRect(-8, -45, 16, 45);

    ctx.save();
    ctx.shadowColor = landmark.lit ? '#ffe18b' : '#86d5cf';
    ctx.shadowBlur = landmark.lit ? 26 : 10;
    ctx.fillStyle = landmark.lit ? '#ffe28b' : '#84cbc1';
    ctx.beginPath();
    ctx.moveTo(0, -194);
    ctx.lineTo(10, -173);
    ctx.lineTo(0, -156);
    ctx.lineTo(-10, -173);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (landmark.lit) {
      var beamAlpha = 0.11 + Math.sin((state.time || 0) * 2.2) * 0.035;
      ctx.save();
      ctx.globalAlpha = beamAlpha;
      ctx.fillStyle = '#ffe59b';
      ctx.beginPath();
      ctx.moveTo(-5, -183);
      ctx.lineTo(-85, -350);
      ctx.lineTo(83, -350);
      ctx.lineTo(5, -183);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawLandmarkLabel(ctx, landmark, point, state) {
    var y = point.y - (landmark.kind === 'spire' ? 215 : 118);
    var alpha = landmark.discovered ? 0.96 : 0.65;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawOutlinedText(ctx, landmark.name, point.x, y, {
      font: '700 12px system-ui, sans-serif',
      fill: landmark.lit ? '#ffe1a0' : '#fff2d2',
      align: 'center',
      lineWidth: 4
    });
    ctx.restore();
  }

  function drawNpc(ctx, point, npc, state) {
    var bob = Math.sin((state.time || 0) * 1.5 + npc.phase) * 1.4;
    drawShadow(ctx, point.x, point.y + 3, 10, 5, 0.24);
    ctx.save();
    ctx.translate(point.x, point.y + bob);
    ctx.fillStyle = '#40382e';
    ctx.beginPath();
    ctx.ellipse(0, -10, 7, 11, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = npc.color || '#d98a59';
    ctx.beginPath();
    ctx.moveTo(-9, -7);
    ctx.lineTo(0, -19);
    ctx.lineTo(9, -7);
    ctx.lineTo(7, 1);
    ctx.lineTo(-7, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0b992';
    ctx.beginPath();
    ctx.arc(0, -22, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#473d32';
    ctx.beginPath();
    ctx.arc(0, -24, 7, Math.PI, TAU);
    ctx.fill();
    ctx.restore();
    drawOutlinedText(ctx, npc.name, point.x, point.y - 32 + bob, {
      font: '700 11px system-ui, sans-serif',
      fill: '#f3e9ce',
      align: 'center',
      lineWidth: 3
    });
  }

  function drawEnemy(ctx, point, enemy, state) {
    var hit = enemy.hitT > 0;
    var bob = Math.sin(enemy.phase * 2) * 2;
    var glow = enemy.state === 'chase' ? 0.75 : 0.32;
    drawShadow(ctx, point.x, point.y + 4, 18, 7, 0.27);
    ctx.save();
    ctx.translate(point.x, point.y + bob);
    ctx.rotate(Math.atan2(enemy.vy || 0, enemy.vx || 1) * 0.15);

    ctx.fillStyle = hit ? '#fff0c2' : '#6c574a';
    ctx.strokeStyle = hit ? '#f0b64e' : '#332f2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -4);
    ctx.lineTo(-12, -14);
    ctx.lineTo(-4, -10);
    ctx.lineTo(2, -18);
    ctx.lineTo(8, -11);
    ctx.lineTo(16, -12);
    ctx.lineTo(20, -3);
    ctx.lineTo(14, 5);
    ctx.lineTo(-11, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (var i = 0; i < 4; i += 1) {
      var spikeX = -9 + i * 6;
      ctx.fillStyle = hit ? '#fff0c2' : '#a78461';
      ctx.beginPath();
      ctx.moveTo(spikeX - 3, -8);
      ctx.lineTo(spikeX, -18 - (i % 2) * 3);
      ctx.lineTo(spikeX + 4, -8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#d98455';
    ctx.shadowColor = '#ef8151';
    ctx.shadowBlur = 8 * glow;
    ctx.beginPath();
    ctx.arc(10, -4, 2.2, 0, TAU);
    ctx.arc(15, -4, 2.2, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = '#332f2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, 3);
    ctx.lineTo(-11, 10);
    ctx.moveTo(8, 3);
    ctx.lineTo(10, 10);
    ctx.stroke();
    ctx.restore();
  }

  function drawSled(ctx, point, sled, state) {
    var speed = sled.speed || 0;
    var moving = speed > 65;

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(sled.angle || 0);

    drawShadow(ctx, 0, 8, 59, 13, 0.34);

    if (moving) {
      var wakeAlpha = clamp(speed / 470, 0.2, 0.85);
      ctx.strokeStyle = 'rgba(228, 234, 209, ' + wakeAlpha * 0.55 + ')';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (var streak = 0; streak < 4; streak += 1) {
        var streakY = -11 + streak * 7;
        var drift = (state.time || 0) * (34 + streak * 5) % 38;
        ctx.beginPath();
        ctx.moveTo(-48 - drift, streakY);
        ctx.lineTo(-77 - drift, streakY + (streak % 2 ? 2 : -2));
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(203, 230, 221, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-37, 13);
      ctx.quadraticCurveTo(-62, 19, -88, 12);
      ctx.moveTo(-32, 17);
      ctx.quadraticCurveTo(-54, 24, -72, 18);
      ctx.stroke();
    }

    ctx.strokeStyle = '#44362e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-49, 10);
    ctx.quadraticCurveTo(-4, 19, 50, 9);
    ctx.moveTo(-47, 2);
    ctx.quadraticCurveTo(0, 10, 48, 1);
    ctx.stroke();

    ctx.strokeStyle = '#43807b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-44, 4);
    ctx.quadraticCurveTo(0, 11, 44, 3);
    ctx.stroke();

    ctx.fillStyle = '#a75a3e';
    ctx.strokeStyle = '#352e29';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-53, -5);
    ctx.lineTo(-43, -17);
    ctx.lineTo(36, -17);
    ctx.lineTo(55, -7);
    ctx.lineTo(48, 7);
    ctx.lineTo(-43, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cf9862';
    ctx.beginPath();
    ctx.moveTo(-44, -12);
    ctx.lineTo(34, -12);
    ctx.lineTo(45, -6);
    ctx.lineTo(-47, -6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#d3b77f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-33, 0);
    ctx.lineTo(37, 0);
    ctx.stroke();

    ctx.strokeStyle = '#45352c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-7, -67);
    ctx.stroke();

    ctx.fillStyle = '#eee1bd';
    ctx.strokeStyle = '#534638';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -62);
    ctx.lineTo(33, -49);
    ctx.lineTo(1, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b45c43';
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.lineTo(24, -51);
    ctx.lineTo(2, -30);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6d4e34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -13);
    ctx.lineTo(17, -13);
    ctx.stroke();

    ctx.fillStyle = '#f0b64e';
    ctx.shadowColor = '#ffc85e';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(-43, -4, 5, 0, TAU);
    ctx.fill();

    if (state.player.mounted) {
      ctx.fillStyle = '#a94f3d';
      ctx.strokeStyle = '#332b28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -17);
      ctx.quadraticCurveTo(3, -31, 14, -20);
      ctx.lineTo(15, -11);
      ctx.lineTo(-5, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9b993';
      ctx.beginPath();
      ctx.arc(8, -27, 6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#6f3b32';
      ctx.beginPath();
      ctx.arc(8, -29, 6, Math.PI, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPlayer(ctx, point, player, state, mounted) {
    var walk = Math.sin(player.walkPhase || 0);
    var flutter = Math.sin((state.time || 0) * 7 + (player.walkPhase || 0)) * 3;
    var lanternPulse = 0.78 + Math.sin((state.time || 0) * 4) * 0.18;
    var alpha = player.invuln > 0 &&
      Math.floor((state.time || 0) * 12) % 2 === 0 ? 0.56 : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    drawShadow(ctx, point.x, point.y + 5, mounted ? 18 : 14, 7, 0.32);

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Number.isFinite(player.face) ? player.face : 0);

    if (!mounted) {
      ctx.strokeStyle = '#382f29';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -11);
      ctx.lineTo(-7 + walk * 3, 1);
      ctx.lineTo(-9 + walk * 4, 8);
      ctx.moveTo(5, -11);
      ctx.lineTo(7 - walk * 3, 1);
      ctx.lineTo(9 - walk * 4, 8);
      ctx.stroke();

      ctx.fillStyle = '#40332a';
      roundRect(ctx, -15 + walk * 4, 4, 12, 5, 2);
      ctx.fill();
      roundRect(ctx, 3 - walk * 4, 4, 12, 5, 2);
      ctx.fill();
    }

    ctx.fillStyle = '#813e34';
    ctx.strokeStyle = '#332b28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-12, -35);
    ctx.quadraticCurveTo(-10, -47, 0, -49);
    ctx.quadraticCurveTo(11, -46, 13, -35);
    ctx.lineTo(15, -8);
    ctx.lineTo(10, -3);
    ctx.lineTo(-10, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b85b43';
    ctx.beginPath();
    ctx.moveTo(-12, -33);
    ctx.quadraticCurveTo(-5, -39, 2, -39);
    ctx.lineTo(8, -14);
    ctx.lineTo(1, -8);
    ctx.lineTo(-9, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d9b993';
    ctx.strokeStyle = '#544238';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1, -43, 8, 9, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6f3b32';
    ctx.beginPath();
    ctx.moveTo(-11, -44);
    ctx.quadraticCurveTo(-8, -59, 3, -57);
    ctx.quadraticCurveTo(13, -54, 10, -42);
    ctx.lineTo(4, -47);
    ctx.lineTo(-7, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#492f2b';
    ctx.beginPath();
    ctx.arc(3, -44, 1.4, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = '#e2c77e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -24);
    ctx.quadraticCurveTo(-17, -22 + flutter, -20, -15 + flutter);
    ctx.stroke();
    ctx.fillStyle = '#f0d99d';
    ctx.beginPath();
    ctx.moveTo(-20, -15 + flutter);
    ctx.lineTo(-30, -13 + flutter * 1.3);
    ctx.lineTo(-23, -20 + flutter);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#54372e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -28);
    ctx.lineTo(15, -22);
    ctx.lineTo(21, -17);
    ctx.stroke();

    ctx.save();
    ctx.translate(22, -16);
    ctx.fillStyle = '#75563a';
    roundRect(ctx, -4, -3, 8, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#f0b64e';
    ctx.shadowColor = '#ffc45e';
    ctx.shadowBlur = 18 * lanternPulse;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 206, 0.85)';
    ctx.beginPath();
    ctx.arc(-1, -1, 2, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (state.pulseFlashT > 0) {
      var pulseRadius = 27 + (0.16 - state.pulseFlashT) * 450;
      ctx.strokeStyle = 'rgba(255, 235, 178, ' +
        clamp(state.pulseFlashT / 0.16, 0, 1) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -30, pulseRadius, -0.72, 0.72);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    (state.particles || []).forEach(function (particle) {
      var point = worldToScreen(state, particle.x, particle.y);
      if (!visible(point, 20)) return;
      var alpha = clamp(particle.life / (particle.maxLife || 0.86), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, particle.size || 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    });

    (state.floaters || []).forEach(function (floater) {
      var point = worldToScreen(state, floater.x, floater.y);
      if (!visible(point, 30)) return;
      var alpha = clamp(floater.life / (floater.maxLife || 1), 0, 1);
      drawOutlinedText(ctx, floater.text, point.x, point.y, {
        font: '800 12px system-ui, sans-serif',
        fill: floater.color || '#fff1c8',
        align: 'center',
        lineWidth: 3,
        alpha: alpha
      });
    });
  }

  function drawAtmosphere(ctx, state) {
    var seed = state.world.seed;
    for (var i = 0; i < 38; i += 1) {
      var x = hash(i * 29, 13, seed) * W;
      var y = HORIZON + hash(i * 17, 77, seed) * (H - HORIZON);
      var drift = (state.time || 0) * (3 + hash(i, 91, seed) * 8);
      x = (x + drift) % W;
      var point = { x: x, y: y + Math.sin((state.time || 0) + i) * 2 };
      var night = state.dayT < 0.18 || state.dayT > 0.78;
      ctx.save();
      ctx.globalAlpha = night ? 0.27 : 0.12;
      ctx.fillStyle = night ? '#f2d999' : '#fff5d9';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1 + hash(i, 4, seed) * 1.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (state.windT > 0 || Math.sin((state.time || 0) * 0.13) > 0.94) {
      for (var streak = 0; streak < 7; streak += 1) {
        var sx = (streak * 201 + (state.time || 0) * 75) % (W + 130) - 65;
        var sy = HORIZON + 70 + streak * 76;
        ctx.strokeStyle = 'rgba(240, 232, 201, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 36, sy - 4);
        ctx.stroke();
      }
    }

    var tint = SKY_SETS[1].tint;
    if (state.dayT < 0.25 || state.dayT > 0.72) tint = SKY_SETS[0].tint;
    ctx.fillStyle = tint;
    ctx.fillRect(0, HORIZON, W, H - HORIZON);

    var vignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.26,
      W / 2,
      H / 2,
      Math.max(W, H) * 0.72
    );
    vignette.addColorStop(0, 'rgba(14, 28, 27, 0)');
    vignette.addColorStop(1, 'rgba(14, 28, 27, 0.27)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    if (state.hurtT > 0) {
      var hurtAlpha = clamp(state.hurtT / 0.35, 0, 1) * 0.24;
      ctx.fillStyle = 'rgba(181, 49, 39, ' + hurtAlpha + ')';
      ctx.fillRect(0, HORIZON, W, H - HORIZON);
      var edge = ctx.createRadialGradient(
        W / 2,
        H / 2,
        150,
        W / 2,
        H / 2,
        650
      );
      edge.addColorStop(0, 'rgba(176, 48, 37, 0)');
      edge.addColorStop(1, 'rgba(176, 48, 37, ' + hurtAlpha + ')');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawOutlinedText(ctx, text, x, y, options) {
    var opts = options || {};
    ctx.save();
    ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
    ctx.font = opts.font || '700 14px system-ui, sans-serif';
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = opts.baseline || 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.lineWidth || 4;
    ctx.strokeStyle = opts.stroke || 'rgba(26, 39, 37, 0.9)';
    ctx.fillStyle = opts.fill || '#f3e9ce';
    ctx.strokeText(String(text), x, y);
    ctx.fillText(String(text), x, y);
    ctx.restore();
  }

  function panel(ctx, x, y, width, height, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 39, 38, ' + (alpha || 0.9) + ')';
    ctx.strokeStyle = 'rgba(241, 224, 185, 0.62)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, width, height, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var words = String(text || '').split(/\s+/);
    var line = '';
    var lines = [];
    var limit = maxLines || 4;

    words.forEach(function (word) {
      var candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    });
    if (line) lines.push(line);
    if (lines.length > limit) {
      lines = lines.slice(0, limit);
      var last = lines[limit - 1];
      while (ctx.measureText(last + '…').width > maxWidth && last.length > 2) {
        last = last.slice(0, -1);
      }
      lines[limit - 1] = last + '…';
    }
    lines.forEach(function (value, index) {
      ctx.fillText(value, x, y + index * lineHeight);
    });
    return lines.length;
  }

  function drawHUD(ctx, state) {
    drawMinimap(ctx, state, 18, 18, 248, 184, false);
    drawQuestCard(ctx, state);
    drawVitals(ctx, state);
    drawStatus(ctx, state);
    drawContextPrompt(ctx, state);
    drawMessage(ctx, state);
    drawBanner(ctx, state);
    drawDialogue(ctx, state);
  }

  function drawMinimap(ctx, state, x, y, width, height, large) {
    panel(ctx, x, y, width, height, 0.94);
    var pad = large ? 22 : 12;
    var top = y + (large ? 45 : 29);
    var mapX = x + pad;
    var mapY = top;
    var mapW = width - pad * 2;
    var mapH = height - (large ? 92 : 42);
    var scale = Math.min(mapW / Config.WORLD_W, mapH / Config.WORLD_H);
    var drawW = Config.WORLD_W * scale;
    var drawH = Config.WORLD_H * scale;
    var offsetX = mapX + (mapW - drawW) / 2;
    var offsetY = mapY + (mapH - drawH) / 2;

    ctx.save();
    ctx.fillStyle = '#b7aa83';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.fillStyle = '#d4c28f';
    ctx.fillRect(offsetX, offsetY, drawW, drawH);

    var cell = large ? 135 : 210;
    for (var wx = 0; wx < Config.WORLD_W; wx += cell) {
      for (var wy = 0; wy < Config.WORLD_H; wy += cell) {
        var biome = Farline.World.biomeAt(state.world, wx + cell / 2, wy + cell / 2);
        var color = BIOME_COLORS[biome] || palette.grass;
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = color;
        ctx.fillRect(
          offsetX + wx * scale,
          offsetY + wy * scale,
          cell * scale + 1,
          cell * scale + 1
        );
      }
    }
    ctx.globalAlpha = 1;

    state.world.rivers.forEach(function (river) {
      ctx.strokeStyle = '#4a9291';
      ctx.lineWidth = Math.max(2, river.width * scale * 0.72);
      ctx.lineCap = 'round';
      path(ctx, river.points.map(function (point) {
        return {
          x: offsetX + point.x * scale,
          y: offsetY + point.y * scale
        };
      }));
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(56, 48, 36, 0.75)';
    ctx.lineWidth = large ? 4 : 2.4;
    ctx.lineCap = 'round';
    path(ctx, state.world.road.map(function (point) {
      return { x: offsetX + point.x * scale, y: offsetY + point.y * scale };
    }));
    ctx.stroke();

    state.world.trails.forEach(function (trail) {
      ctx.strokeStyle = 'rgba(234, 217, 173, 0.82)';
      ctx.lineWidth = large ? 2 : 1;
      ctx.setLineDash([3, 3]);
      path(ctx, trail.map(function (point) {
        return { x: offsetX + point.x * scale, y: offsetY + point.y * scale };
      }));
      ctx.stroke();
    });
    ctx.setLineDash([]);

    drawMapRoute(ctx, state, offsetX, offsetY, scale, large);

    state.world.landmarks.forEach(function (landmark) {
      var lx = offsetX + landmark.x * scale;
      var ly = offsetY + landmark.y * scale;
      var radius = large ? 5 : 3.2;
      ctx.fillStyle = landmark.lit ? '#ffe0a0' : '#263d3a';
      ctx.strokeStyle = '#f3e9ce';
      ctx.lineWidth = large ? 1.7 : 1;
      ctx.beginPath();
      ctx.arc(lx, ly, radius + (landmark.lit ? 1 : 0), 0, TAU);
      ctx.fill();
      ctx.stroke();

      if (large) {
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(25, 39, 37, 0.86)';
        ctx.fillStyle = landmark.lit ? '#ffe1a0' : '#fff3d4';
        var label = landmark.discovered ? landmark.name : landmark.name;
        ctx.strokeText(label, lx + 9, ly);
        ctx.fillText(label, lx + 9, ly);
      } else if (landmark.lit) {
        ctx.fillStyle = '#ffe4a5';
        ctx.font = '700 8px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(landmark.name.charAt(0), lx, ly - 8);
      }
    });

    if (state.waypoint) {
      var waypointX = offsetX + state.waypoint.x * scale;
      var waypointY = offsetY + state.waypoint.y * scale;
      ctx.strokeStyle = '#eff1d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(waypointX, waypointY, large ? 7 : 5, 0, TAU);
      ctx.stroke();
    }

    var playerX = offsetX + state.player.x * scale;
    var playerY = offsetY + state.player.y * scale;
    ctx.fillStyle = '#f0b64e';
    ctx.strokeStyle = '#162b2a';
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(playerX, playerY);
    ctx.rotate(state.player.dir || 0);
    ctx.beginPath();
    ctx.moveTo(large ? 10 : 7, 0);
    ctx.lineTo(large ? -6 : -4, large ? -6 : -4);
    ctx.lineTo(large ? -6 : -4, large ? 6 : 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (state.sled) {
      ctx.fillStyle = state.player.mounted ? '#fff1bd' : '#b86043';
      ctx.beginPath();
      ctx.arc(
        offsetX + state.sled.x * scale,
        offsetY + state.sled.y * scale,
        large ? 4 : 2.5,
        0,
        TAU
      );
      ctx.fill();
    }

    drawCompass(ctx, x + width - 22, y + 22, large ? 1.2 : 0.72);
    ctx.strokeStyle = 'rgba(242, 228, 193, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(offsetX, offsetY, drawW, drawH);
    ctx.restore();

    if (large) {
      drawOutlinedText(ctx, 'N', x + width - 34, y + 53, {
        font: '800 12px system-ui, sans-serif',
        fill: '#f3e9ce',
        align: 'center',
        lineWidth: 3
      });
      drawMapLegend(ctx, x + 24, y + height - 31, state);
    } else {
      drawOutlinedText(ctx, 'FARLINE VALE', x + 12, y + 14, {
        font: '800 11px system-ui, sans-serif',
        fill: '#f3e9ce',
        lineWidth: 3
      });
      drawOutlinedText(ctx, 'N', x + width - 23, y + 14, {
        font: '800 9px system-ui, sans-serif',
        fill: '#f3e9ce',
        align: 'center',
        lineWidth: 2
      });
    }
  }

  function drawMapRoute(ctx, state, offsetX, offsetY, scale, large) {
    var objective = Farline.Quests.objectivePoint(state);
    if (!objective) return;
    var route = Farline.World.routePoints(
      state.world,
      state.player.x,
      state.player.y,
      objective.x,
      objective.y
    );
    ctx.strokeStyle = '#f0b64e';
    ctx.lineWidth = large ? 4 : 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(large ? [8, 5] : [4, 3]);
    path(ctx, route.map(function (point) {
      return {
        x: offsetX + point.x * scale,
        y: offsetY + point.y * scale
      };
    }));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffe59c';
    ctx.beginPath();
    ctx.arc(
      offsetX + objective.x * scale,
      offsetY + objective.y * scale,
      large ? 5 : 3.5,
      0,
      TAU
    );
    ctx.fill();
  }

  function drawCompass(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(22, 39, 37, 0.74)';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2d99d';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4, 3);
    ctx.lineTo(0, 1);
    ctx.lineTo(-4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMapLegend(ctx, x, y, state) {
    ctx.save();
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    var entries = [
      { color: palette.road, label: 'ROAD' },
      { color: palette.amber, label: 'ROUTE' },
      { color: '#f0b64e', label: 'YOU' },
      { color: '#b86043', label: 'SLED' },
      { color: '#ffe59c', label: 'OBJECTIVE' }
    ];
    entries.forEach(function (entry, index) {
      var px = x + index * 126;
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.arc(px, y, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f3e9ce';
      ctx.fillText(entry.label, px + 10, y);
    });
    ctx.restore();
  }

  function drawQuestCard(ctx, state) {
    var x = W - 378;
    var y = 18;
    var width = 360;
    var height = 142;
    panel(ctx, x, y, width, height, 0.92);

    var step = Farline.Quests.currentStep(state);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.amber;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText(
      'ACTIVE SIGNAL   ' + (step ? Math.min(6, state.quest.stepIndex + 1) : 6) + ' / 6',
      x + 17,
      y + 13
    );

    ctx.fillStyle = '#fff0cd';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(step ? step.title : 'The Farline Answers', x + 17, y + 34);

    ctx.fillStyle = '#efe4c7';
    ctx.font = '600 13px system-ui, sans-serif';
    var objective = Farline.Quests.objectiveText(state);
    wrapText(ctx, objective, x + 17, y + 63, width - 34, 17, 2);

    ctx.fillStyle = 'rgba(231, 222, 192, 0.73)';
    ctx.font = '500 11px system-ui, sans-serif';
    var hint = step ? step.hint : 'A clear signal reaches every settlement.';
    wrapText(ctx, hint, x + 17, y + 101, width - 34, 14, 2);

    var pipY = y + height - 13;
    for (var i = 0; i < 6; i += 1) {
      var pipX = x + 18 + i * 17;
      ctx.fillStyle = i < state.quest.stepIndex ? palette.amber :
        (i === state.quest.stepIndex ? '#fff1bd' : 'rgba(232, 225, 201, 0.22)');
      ctx.beginPath();
      ctx.arc(pipX, pipY, i === state.quest.stepIndex ? 4.2 : 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVitals(ctx, state) {
    var x = 18;
    var y = H - 86;
    panel(ctx, x, y, 248, 68, 0.91);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillStyle = '#f3e9ce';
    ctx.fillText('HEALTH', x + 14, y + 17);

    for (var i = 0; i < state.player.maxHp; i += 1) {
      var hx = x + 72 + i * 24;
      drawHeart(ctx, hx, y + 17, i < state.player.hp ? '#e77a5e' : '#564943');
    }

    ctx.fillStyle = '#f3e9ce';
    ctx.fillText('STAMINA', x + 14, y + 41);
    ctx.fillStyle = 'rgba(5, 19, 20, 0.6)';
    roundRect(ctx, x + 72, y + 34, 104, 13, 6);
    ctx.fill();
    ctx.fillStyle = '#a8bd7e';
    roundRect(ctx, x + 74, y + 36, 100 * clamp(state.player.stamina || 0, 0, 1), 9, 4);
    ctx.fill();

    ctx.fillStyle = '#f3e9ce';
    drawScrapIcon(ctx, x + 191, y + 41);
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(String(state.scraps || 0), x + 209, y + 42);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(243, 233, 206, 0.72)';
    ctx.fillText('SCRAPS', x + 184, y + 58);

    ctx.restore();
  }

  function drawHeart(ctx, x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.76, 0.76);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#362f2a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-14, 0, -10, -10, -3, -8);
    ctx.bezierCurveTo(0, -7, 0, -4, 0, -4);
    ctx.bezierCurveTo(4, -11, 14, -7, 10, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawScrapIcon(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3);
    ctx.fillStyle = '#d7c58f';
    ctx.strokeStyle = '#493f33';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-6, -8, 12, 16);
    ctx.strokeRect(-6, -8, 12, 16);
    ctx.fillStyle = '#f0b64e';
    ctx.fillRect(-3, -3, 6, 2);
    ctx.restore();
  }

  function drawStatus(ctx, state) {
    var width = 370;
    var height = 76;
    var x = W - width - 18;
    var y = H - height - 18;
    panel(ctx, x, y, width, height, 0.91);

    var player = state.player;
    var speed = player.mounted ? state.sled.speed : player.speed;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = player.mounted ? palette.amber : '#d9ceb0';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText(player.mounted ? 'ON SLED' : 'ON FOOT', x + 15, y + 16);

    ctx.fillStyle = '#fff0cf';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(String(Math.round(speed || 0)), x + 15, y + 46);
    ctx.fillStyle = 'rgba(243, 233, 206, 0.74)';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText('PX / S', x + 72, y + 48);

    ctx.strokeStyle = 'rgba(243, 233, 206, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 103, y + 12);
    ctx.lineTo(x + 103, y + height - 12);
    ctx.stroke();

    ctx.fillStyle = '#f3e9ce';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('WASD move   ·   E interact   ·   R sled', x + 117, y + 26);
    ctx.fillText('Space pulse   ·   Shift sprint   ·   M map', x + 117, y + 49);
    ctx.restore();
  }

  function drawContextPrompt(ctx, state) {
    var prompt = state.promptText;
    if (!prompt && Farline.Entities) {
      var interactable = Farline.Entities.nearestInteractable(state);
      if (interactable) prompt = 'E  ·  ' + interactable.label;
    }
    if (!prompt) return;

    ctx.save();
    ctx.font = '800 14px system-ui, sans-serif';
    var width = Math.min(410, ctx.measureText(prompt).width + 42);
    var x = (W - width) / 2;
    var y = H - 128;
    panel(ctx, x, y, width, 38, 0.94);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff0c9';
    ctx.fillText(prompt, W / 2, y + 19);
    ctx.restore();
  }

  function drawMessage(ctx, state) {
    if (!state.message || (state.messageT !== undefined && state.messageT <= 0)) return;
    ctx.save();
    ctx.font = '600 13px system-ui, sans-serif';
    var width = Math.min(610, ctx.measureText(state.message).width + 44);
    var x = (W - width) / 2;
    var y = H - 177;
    ctx.fillStyle = 'rgba(21, 39, 37, 0.82)';
    roundRect(ctx, x, y, width, 30, 9);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eee2c3';
    ctx.fillText(state.message, W / 2, y + 15);
    ctx.restore();
  }

  function drawBanner(ctx, state) {
    if (!state.banner || (state.bannerT !== undefined && state.bannerT <= 0)) return;
    var alpha = state.bannerT < 0.45 ? clamp(state.bannerT / 0.45, 0, 1) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 19px Georgia, "Times New Roman", serif';
    var width = Math.min(710, ctx.measureText(state.banner).width + 74);
    var x = (W - width) / 2;
    var y = 181;
    ctx.fillStyle = 'rgba(21, 39, 37, 0.88)';
    ctx.strokeStyle = 'rgba(240, 182, 78, 0.7)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, width, 47, 11);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4d18a';
    ctx.shadowColor = 'rgba(240, 182, 78, 0.38)';
    ctx.shadowBlur = 10;
    ctx.fillText(state.banner, W / 2, y + 24);
    ctx.restore();
  }

  function drawDialogue(ctx, state) {
    if (!state.dialogue) return;
    var x = 300;
    var y = H - 225;
    var width = 680;
    var height = 78;
    panel(ctx, x, y, width, height, 0.95);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.amber;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(state.dialogue.name, x + 18, y + 12);
    ctx.fillStyle = '#f3e9ce';
    ctx.font = '600 15px system-ui, sans-serif';
    wrapText(ctx, state.dialogue.line, x + 18, y + 36, width - 36, 18, 2);
    ctx.restore();
  }

  function drawMapOverlay(ctx, state) {
    ctx.fillStyle = 'rgba(9, 22, 23, 0.7)';
    ctx.fillRect(0, 0, W, H);
    var x = (W - 900) / 2;
    var y = (H - 586) / 2;
    panel(ctx, x, y, 900, 586, 0.98);
    drawOutlinedText(ctx, 'ROUTE ATLAS', x + 27, y + 24, {
      font: '800 22px Georgia, "Times New Roman", serif',
      fill: '#f3e9ce',
      lineWidth: 4
    });
    drawOutlinedText(ctx, 'Choose a place to set a waypoint', x + 27, y + 48, {
      font: '600 12px system-ui, sans-serif',
      fill: 'rgba(243, 233, 206, 0.75)',
      lineWidth: 3
    });
    drawMinimap(ctx, state, x + 18, y + 69, 864, 462, true);
    drawOutlinedText(ctx, 'M / ESC TO CLOSE', x + 450, y + 563, {
      font: '700 11px system-ui, sans-serif',
      fill: 'rgba(243, 233, 206, 0.72)',
      align: 'center',
      lineWidth: 3
    });
  }

  function drawTitleOverlay(ctx, state) {
    ctx.fillStyle = 'rgba(11, 25, 25, 0.36)';
    ctx.fillRect(0, 0, W, H);

    var left = 94;
    var top = 138;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 39, 38, 0.88)';
    ctx.strokeStyle = 'rgba(239, 215, 164, 0.64)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, left, top, 574, 426, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f0b64e';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('A FRONTIER SIGNAL JOURNEY', left + 31, top + 27);

    ctx.fillStyle = '#f4e8ca';
    ctx.font = '800 48px Georgia, "Times New Roman", serif';
    ctx.fillText('THE FARLINE', left + 29, top + 62);
    ctx.fillText('SIGNAL', left + 29, top + 112);

    ctx.fillStyle = '#e3d6b7';
    ctx.font = '600 16px system-ui, sans-serif';
    wrapText(
      ctx,
      'Ride the long road, wake the old beacons, and bring a scattered frontier back into contact.',
      left + 32,
      top + 183,
      500,
      23,
      3
    );

    ctx.fillStyle = '#f0b64e';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', left + 32, top + 267);

    ctx.fillStyle = 'rgba(234, 224, 199, 0.78)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('WASD MOVE     SHIFT SPRINT     E INTERACT     SPACE PULSE', left + 32, top + 310);
    ctx.fillText('R MOUNT SLED     M ROUTE MAP     ESC PAUSE     N MUTE', left + 32, top + 334);

    ctx.fillStyle = '#d2c39e';
    ctx.font = '600 13px system-ui, sans-serif';
    wrapText(
      ctx,
      'Six beacons. Three windmills. One quiet signal waiting at the end of the road.',
      left + 32,
      top + 374,
      500,
      18,
      2
    );
    ctx.restore();

    drawTitleCharacter(ctx, 939, 427, state.time || 0);
  }

  function drawTitleCharacter(ctx, x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2.5, 2.5);
    drawShadow(ctx, 0, 6, 20, 8, 0.3);
    ctx.fillStyle = '#a94f3d';
    ctx.strokeStyle = '#302c29';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-9, -26);
    ctx.quadraticCurveTo(0, -39, 9, -26);
    ctx.lineTo(13, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d7b48d';
    ctx.beginPath();
    ctx.arc(1, -29, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#49382c';
    ctx.beginPath();
    ctx.arc(1, -32, 8, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#f0b64e';
    ctx.shadowColor = '#f0b64e';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(15, -14, 5 + Math.sin(time * 3) * 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPauseOverlay(ctx, state) {
    ctx.fillStyle = 'rgba(9, 22, 23, 0.68)';
    ctx.fillRect(0, 0, W, H);
    var x = 380;
    var y = 126;
    panel(ctx, x, y, 520, 470, 0.98);

    drawOutlinedText(ctx, 'JOURNEY PAUSED', W / 2, y + 54, {
      font: '800 34px Georgia, "Times New Roman", serif',
      fill: '#f3e9ce',
      align: 'center',
      lineWidth: 5
    });
    drawOutlinedText(ctx, 'ESC TO RESUME', W / 2, y + 114, {
      font: '800 16px system-ui, sans-serif',
      fill: '#f0b64e',
      align: 'center',
      lineWidth: 4
    });

    var controls = [
      ['W A S D', 'Travel through the frontier'],
      ['SHIFT', 'Sprint on foot'],
      ['E', 'Talk, explore, and light beacons'],
      ['SPACE / CLICK', 'Send a pulse toward your aim'],
      ['R', 'Mount or leave the wind-sled'],
      ['M', 'Open the route atlas'],
      ['N', 'Toggle procedural sound']
    ];
    controls.forEach(function (entry, index) {
      var rowY = y + 165 + index * 34;
      drawOutlinedText(ctx, entry[0], x + 54, rowY, {
        font: '800 12px system-ui, sans-serif',
        fill: '#f0b64e',
        lineWidth: 3
      });
      drawOutlinedText(ctx, entry[1], x + 203, rowY, {
        font: '600 13px system-ui, sans-serif',
        fill: '#eee4c9',
        lineWidth: 3
      });
    });

    drawOutlinedText(ctx, 'R RESTART JOURNEY', W / 2, y + 431, {
      font: '700 12px system-ui, sans-serif',
      fill: 'rgba(243, 233, 206, 0.75)',
      align: 'center',
      lineWidth: 3
    });
  }

  function drawWinOverlay(ctx, state) {
    var pulse = 0.5 + Math.sin((state.time || 0) * 2) * 0.08;
    ctx.fillStyle = 'rgba(9, 22, 23, 0.46)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#f0b64e';
    for (var i = 0; i < 12; i += 1) {
      var angle = i * TAU / 12;
      ctx.beginPath();
      ctx.moveTo(W / 2, 65);
      ctx.lineTo(W / 2 + Math.cos(angle) * 520, 65 + Math.sin(angle) * 520);
      ctx.lineTo(W / 2 + Math.cos(angle + 0.06) * 520, 65 + Math.sin(angle + 0.06) * 520);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    var x = 315;
    var y = 150;
    panel(ctx, x, y, 650, 428, 0.96);
    drawOutlinedText(ctx, 'SIGNAL RESTORED', W / 2, y + 58, {
      font: '800 15px system-ui, sans-serif',
      fill: '#f0b64e',
      align: 'center',
      lineWidth: 4
    });
    drawOutlinedText(ctx, 'THE FARLINE ANSWERS', W / 2, y + 111, {
      font: '800 37px Georgia, "Times New Roman", serif',
      fill: '#f5e8c8',
      align: 'center',
      lineWidth: 5
    });
    drawOutlinedText(ctx, 'Every settlement sees the light.', W / 2, y + 158, {
      font: '600 17px system-ui, sans-serif',
      fill: '#e4d6b5',
      align: 'center',
      lineWidth: 4
    });

    var stats = [
      { label: 'SIGNAL SCRAPS', value: String(state.scraps || 0) },
      { label: 'PLACES FOUND', value: String(state.discoveredCount || 0) + ' / 8' },
      { label: 'JOURNEY TIME', value: formatTime(state.time || 0) }
    ];
    stats.forEach(function (stat, index) {
      var sx = x + 67 + index * 173;
      ctx.fillStyle = 'rgba(239, 226, 192, 0.12)';
      roundRect(ctx, sx, y + 211, 150, 75, 9);
      ctx.fill();
      drawOutlinedText(ctx, stat.value, sx + 75, y + 234, {
        font: '800 22px system-ui, sans-serif',
        fill: '#f4dfad',
        align: 'center',
        lineWidth: 4
      });
      drawOutlinedText(ctx, stat.label, sx + 75, y + 264, {
        font: '700 9px system-ui, sans-serif',
        fill: 'rgba(243, 233, 206, 0.72)',
        align: 'center',
        lineWidth: 3
      });
    });

    drawOutlinedText(ctx, 'PRESS ENTER OR R TO JOURNEY AGAIN', W / 2, y + 337, {
      font: '800 14px system-ui, sans-serif',
      fill: '#f0b64e',
      align: 'center',
      lineWidth: 4
    });
  }

  function formatTime(seconds) {
    var whole = Math.max(0, Math.floor(seconds));
    var minutes = Math.floor(whole / 60);
    var remainder = whole % 60;
    return minutes + ':' + (remainder < 10 ? '0' : '') + remainder;
  }

  function drawGame(ctx, state) {
    if (!ctx || !state || !state.world || !state.camera || !state.player) return;

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    drawSky(ctx, state);
    drawTerrain(ctx, state);
    drawRivers(ctx, state);
    drawRoutes(ctx, state);
    drawEntities(ctx, state);
    drawParticles(ctx, state);
    drawAtmosphere(ctx, state);
    drawHUD(ctx, state);

    if (state.mapOpen) {
      drawMapOverlay(ctx, state);
    }

    if (state.mode === 'title') {
      drawTitleOverlay(ctx, state);
    } else if (state.mode === 'pause') {
      drawPauseOverlay(ctx, state);
    } else if (state.mode === 'win') {
      drawWinOverlay(ctx, state);
    }

    ctx.restore();
  }

  Render.drawGame = drawGame;
  Render.worldToScreen = worldToScreen;
  Render.screenToWorld = screenToWorld;
  Render.updateCamera = updateCamera;

  Farline.Render = Render;
}());
