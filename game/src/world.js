(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Config = Farline.Config;
  var World = {};

  var LANDMARK_SPECS = [
    {
      id: 'tinwake',
      name: 'Tinwake Camp',
      kind: 'camp',
      x: 420,
      y: 1500,
      r: 96,
      blurb: 'A warm camp at the edge of the long road.'
    },
    {
      id: 'splitarch',
      name: 'The Split Arch',
      kind: 'arch',
      x: 1050,
      y: 1050,
      r: 90,
      blurb: 'An old stone arch points toward the high country.'
    },
    {
      id: 'bellwater',
      name: 'Bellwater Ford',
      kind: 'ford',
      x: 1650,
      y: 1550,
      r: 104,
      blurb: 'A shallow crossing where the Glasswash narrows.'
    },
    {
      id: 'observatory',
      name: 'Cinder Observatory',
      kind: 'observatory',
      x: 2250,
      y: 820,
      r: 96,
      blurb: 'A copper roof watches the changing sky.'
    },
    {
      id: 'windmills',
      name: 'Three Windmills',
      kind: 'windmill',
      x: 2850,
      y: 1450,
      r: 100,
      blurb: 'Three patient mills turn above the ridge road.'
    },
    {
      id: 'windmill2',
      name: 'Northwind Mill',
      kind: 'windmill',
      x: 2650,
      y: 1050,
      r: 82,
      blurb: 'A lone mill marks the north ridge trail.'
    },
    {
      id: 'windmill3',
      name: 'Southwind Mill',
      kind: 'windmill',
      x: 3050,
      y: 1750,
      r: 82,
      blurb: 'A ridge-top mill looks down over the salt.'
    },
    {
      id: 'spire',
      name: 'Farline Spire',
      kind: 'spire',
      x: 3320,
      y: 950,
      r: 112,
      blurb: 'The silent spire waits for its signal to return.'
    }
  ];

  var ROAD_ANCHORS = [
    { x: 330, y: 1540 },
    { x: 500, y: 1450 },
    { x: 720, y: 1300 },
    { x: 900, y: 1160 },
    { x: 1050, y: 1050 },
    { x: 1190, y: 1120 },
    { x: 1360, y: 1260 },
    { x: 1510, y: 1430 },
    { x: 1650, y: 1550 },
    { x: 1780, y: 1490 },
    { x: 1920, y: 1320 },
    { x: 2070, y: 1100 },
    { x: 2250, y: 820 },
    { x: 2390, y: 900 },
    { x: 2520, y: 1080 },
    { x: 2680, y: 1280 },
    { x: 2850, y: 1450 },
    { x: 2980, y: 1380 },
    { x: 3100, y: 1250 },
    { x: 3200, y: 1100 },
    { x: 3320, y: 950 }
  ];

  var TRAIL_ANCHORS = [
    [
      { x: 780, y: 1250 },
      { x: 940, y: 930 },
      { x: 1190, y: 760 },
      { x: 1480, y: 850 },
      { x: 1660, y: 1120 },
      { x: 1650, y: 1550 }
    ],
    [
      { x: 1500, y: 1430 },
      { x: 1640, y: 1190 },
      { x: 1830, y: 960 },
      { x: 2070, y: 900 },
      { x: 2250, y: 820 },
      { x: 2480, y: 860 }
    ],
    [
      { x: 2380, y: 980 },
      { x: 2600, y: 1160 },
      { x: 2740, y: 1370 },
      { x: 2850, y: 1450 },
      { x: 3000, y: 1630 },
      { x: 3160, y: 1700 },
      { x: 3200, y: 1370 },
      { x: 3320, y: 950 }
    ]
  ];

  var RIVER_SPECS = [
    {
      width: 112,
      points: [
        { x: 1500, y: 0 },
        { x: 1555, y: 280 },
        { x: 1510, y: 560 },
        { x: 1580, y: 820 },
        { x: 1530, y: 1080 },
        { x: 1590, y: 1320 },
        { x: 1650, y: 1550 },
        { x: 1690, y: 1790 },
        { x: 1640, y: 2050 },
        { x: 1710, y: 2400 }
      ]
    },
    {
      width: 66,
      points: [
        { x: 2370, y: 0 },
        { x: 2310, y: 250 },
        { x: 2350, y: 500 },
        { x: 2300, y: 760 },
        { x: 2350, y: 1000 },
        { x: 2310, y: 1260 },
        { x: 2360, y: 1530 },
        { x: 2320, y: 1810 },
        { x: 2380, y: 2100 },
        { x: 2340, y: 2400 }
      ]
    }
  ];

  function copyPoint(point) {
    return { x: point.x, y: point.y };
  }

  function copyLandmarks() {
    return LANDMARK_SPECS.map(function (spec) {
      return {
        id: spec.id,
        name: spec.name,
        kind: spec.kind,
        x: spec.x,
        y: spec.y,
        r: spec.r,
        blurb: spec.blurb,
        discovered: false,
        lit: false
      };
    });
  }

  function pointSegmentDistanceSquared(px, py, a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var lengthSquared = dx * dx + dy * dy;
    var t = lengthSquared === 0
      ? 0
      : ((px - a.x) * dx + (py - a.y) * dy) / lengthSquared;

    t = Farline.clamp(t, 0, 1);
    var nearestX = a.x + dx * t;
    var nearestY = a.y + dy * t;
    return Farline.dist2(px, py, nearestX, nearestY);
  }

  function distanceToPolyline(points, x, y) {
    if (!points || points.length === 0) {
      return Infinity;
    }
    if (points.length === 1) {
      return Farline.dist(x, y, points[0].x, points[0].y);
    }

    var bestSquared = Infinity;
    for (var i = 0; i < points.length - 1; i += 1) {
      bestSquared = Math.min(
        bestSquared,
        pointSegmentDistanceSquared(x, y, points[i], points[i + 1])
      );
    }
    return Math.sqrt(bestSquared);
  }

  function catmullRom(a, b, c, d, t) {
    var t2 = t * t;
    var t3 = t2 * t;
    return 0.5 * (
      2 * b +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3
    );
  }

  function sampleCurve(anchors, perSegment, rng, jitter) {
    var result = [];
    if (!anchors || anchors.length < 2) {
      return (anchors || []).map(copyPoint);
    }

    for (var i = 0; i < anchors.length - 1; i += 1) {
      var p0 = anchors[Math.max(0, i - 1)];
      var p1 = anchors[i];
      var p2 = anchors[i + 1];
      var p3 = anchors[Math.min(anchors.length - 1, i + 2)];

      for (var step = 0; step < perSegment; step += 1) {
        var t = step / perSegment;
        var x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
        var y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
        if (jitter > 0 && step !== 0) {
          x += (rng() - 0.5) * jitter;
          y += (rng() - 0.5) * jitter;
        }
        result.push({
          x: Farline.clamp(x, 20, Config.WORLD_W - 20),
          y: Farline.clamp(y, 20, Config.WORLD_H - 20)
        });
      }
    }

    result.push(copyPoint(anchors[anchors.length - 1]));
    return result;
  }

  function copyRivers() {
    return RIVER_SPECS.map(function (river) {
      return {
        width: river.width,
        points: river.points.map(copyPoint)
      };
    });
  }

  function nearestLandmarkDistance(world, x, y, kind) {
    var best = Infinity;
    world.landmarks.forEach(function (landmark) {
      if (!kind || landmark.kind === kind) {
        best = Math.min(best, Farline.dist(x, y, landmark.x, landmark.y));
      }
    });
    return best;
  }

  function regionNoise(seed, x, y, scale) {
    var gridX = Math.floor(x / scale);
    var gridY = Math.floor(y / scale);
    var localX = (x / scale) - gridX;
    var localY = (y / scale) - gridY;
    localX = localX * localX * (3 - 2 * localX);
    localY = localY * localY * (3 - 2 * localY);

    function sample(ix, iy) {
      return Farline.hash2(ix + seed, iy - seed);
    }

    var top = Farline.lerp(
      sample(gridX, gridY),
      sample(gridX + 1, gridY),
      localX
    );
    var bottom = Farline.lerp(
      sample(gridX, gridY + 1),
      sample(gridX + 1, gridY + 1),
      localX
    );
    return Farline.lerp(top, bottom, localY);
  }

  function createDecorations(world, seed) {
    var rng = Farline.makeRng((seed ^ 0x48d3a2b1) >>> 0);
    var trees = [];
    var rocks = [];
    var tufts = [];
    var attempts = 0;

    while (trees.length < 420 && attempts < 16000) {
      attempts += 1;
      var treeX = 24 + rng() * (Config.WORLD_W - 48);
      var treeY = 24 + rng() * (Config.WORLD_H - 48);
      if (isWater(world, treeX, treeY)) {
        continue;
      }
      if (distanceToPolyline(world.road, treeX, treeY) < 46) {
        continue;
      }
      if (nearestLandmarkDistance(world, treeX, treeY) < 76) {
        continue;
      }

      var treeBiome = biomeAt(world, treeX, treeY);
      var treeKind = treeBiome === 'copperwood'
        ? (rng() < 0.66 ? 'copper' : 'round')
        : (rng() < 0.64 ? 'pine' : 'round');
      trees.push({
        x: treeX,
        y: treeY,
        r: 10 + rng() * 12,
        kind: treeKind,
        phase: rng() * Farline.TAU
      });
    }

    attempts = 0;
    while (rocks.length < 160 && attempts < 10000) {
      attempts += 1;
      var rockX = 20 + rng() * (Config.WORLD_W - 40);
      var rockY = 20 + rng() * (Config.WORLD_H - 40);
      if (isWater(world, rockX, rockY)) {
        continue;
      }
      if (distanceToPolyline(world.road, rockX, rockY) < 26) {
        continue;
      }
      rocks.push({
        x: rockX,
        y: rockY,
        r: 5 + rng() * 11,
        shape: Math.floor(rng() * 3),
        phase: rng() * Farline.TAU
      });
    }

    attempts = 0;
    while (tufts.length < 700 && attempts < 14000) {
      attempts += 1;
      var tuftX = 8 + rng() * (Config.WORLD_W - 16);
      var tuftY = 8 + rng() * (Config.WORLD_H - 16);
      if (isWater(world, tuftX, tuftY)) {
        continue;
      }
      if (distanceToPolyline(world.road, tuftX, tuftY) < 15) {
        continue;
      }
      tufts.push({
        x: tuftX,
        y: tuftY,
        size: 2 + rng() * 5,
        angle: rng() * Farline.TAU,
        phase: rng() * Farline.TAU
      });
    }

    world.trees = trees;
    world.rocks = rocks;
    world.tufts = tufts;
  }

  function createHouses(world, seed) {
    var rng = Farline.makeRng((seed ^ 0x9747b28c) >>> 0);
    var clusters = [
      { x: 420, y: 1500, count: 6, radius: 190 },
      { x: 1650, y: 1550, count: 4, radius: 170 },
      { x: 2850, y: 1450, count: 4, radius: 200 }
    ];
    var houses = [];

    clusters.forEach(function (cluster) {
      var built = 0;
      var attempts = 0;
      while (built < cluster.count && attempts < 1000) {
        attempts += 1;
        var angle = rng() * Farline.TAU;
        var radius = 75 + rng() * (cluster.radius - 75);
        var x = cluster.x + Math.cos(angle) * radius;
        var y = cluster.y + Math.sin(angle) * radius;

        if (x < 35 || x > Config.WORLD_W - 35 ||
            y < 35 || y > Config.WORLD_H - 35) {
          continue;
        }
        if (isWater(world, x, y) || distanceToPolyline(world.road, x, y) < 36) {
          continue;
        }
        if (houses.some(function (house) {
          return Farline.dist(x, y, house.x, house.y) < 46;
        })) {
          continue;
        }

        houses.push({
          x: x,
          y: y,
          w: 25 + rng() * 13,
          h: 20 + rng() * 12,
          roof: rng() < 0.5 ? 'rust' : 'cream',
          angle: (rng() - 0.5) * 0.2,
          kind: built === 0 ? 'hall' : 'house'
        });
        built += 1;
      }
    });

    return houses;
  }

  function createCaches(world, seed) {
    var spots = [
      { x: 780, y: 920, label: 'Arch overlook' },
      { x: 1160, y: 700, label: 'North ridge cairn' },
      { x: 1330, y: 1180, label: 'Glasswash bank' },
      { x: 1830, y: 1010, label: 'Willow shelf' },
      { x: 2060, y: 640, label: 'Cinder lookout' },
      { x: 2460, y: 760, label: 'Copper bluff' },
      { x: 2600, y: 950, label: 'Northwind path' },
      { x: 2730, y: 1740, label: 'South ridge cairn' },
      { x: 3150, y: 1880, label: 'Salt basin edge' },
      { x: 3410, y: 1210, label: 'Spire approach' }
    ];
    var rng = Farline.makeRng((seed ^ 0x6c8e9cf5) >>> 0);

    return spots.map(function (spot, index) {
      var x = spot.x + (rng() - 0.5) * 70;
      var y = spot.y + (rng() - 0.5) * 70;
      if (isWater(world, x, y)) {
        x += 100;
      }
      return {
        id: 'cache-' + (index + 1),
        x: x,
        y: y,
        taken: false,
        label: spot.label
      };
    });
  }

  function createNpcs() {
    return [
      {
        name: 'Mara',
        x: 420,
        y: 1430,
        line: 'The beacon can still carry a voice beyond the flats.',
        color: '#d98a59',
        phase: 0.2
      },
      {
        name: 'Orrin',
        x: 510,
        y: 1540,
        line: 'Keep the road in sight when the Glasswash starts to shimmer.',
        color: '#75a5a0',
        phase: 1.4
      },
      {
        name: 'Tavi',
        x: 1620,
        y: 1460,
        line: 'The ford is kinder where the old bells are set in stone.',
        color: '#ddb86b',
        phase: 2.3
      },
      {
        name: 'Sela',
        x: 2220,
        y: 900,
        line: 'Cinder’s lens points toward the Farline, if you can wake it.',
        color: '#c77b61',
        phase: 0.8
      },
      {
        name: 'Bran',
        x: 2820,
        y: 1370,
        line: 'A good wind turns these mills. A steady hand turns the rest.',
        color: '#82a077',
        phase: 2.8
      },
      {
        name: 'Iven',
        x: 2910,
        y: 1510,
        line: 'The Spire is closer than it looks from the ridge.',
        color: '#91a9ae',
        phase: 4.1
      }
    ];
  }

  function createLamps(world) {
    var lamps = [];
    var spacing = 132;
    for (var distance = 54; distance < world.road.length * 27; distance += spacing) {
      var index = Math.floor(distance / 27);
      var t = (distance / 27) - index;
      var first = world.road[Math.min(index, world.road.length - 1)];
      var second = world.road[Math.min(index + 1, world.road.length - 1)];
      if (!first || !second) {
        continue;
      }
      lamps.push({
        x: Farline.lerp(first.x, second.x, t),
        y: Farline.lerp(first.y, second.y, t),
        lit: false,
        phase: (lamps.length * 0.73) % Farline.TAU
      });
    }
    return lamps.slice(0, 26);
  }

  function generateWorld(seed) {
    var actualSeed = Number.isFinite(seed) ? (seed >>> 0) : Config.DEFAULT_SEED;
    var rng = Farline.makeRng(actualSeed);
    var road = sampleCurve(ROAD_ANCHORS, 3, rng, 10);
    var trails = TRAIL_ANCHORS.map(function (anchors, index) {
      var trailRng = Farline.makeRng((actualSeed + 0x9e3779b9 * (index + 1)) >>> 0);
      return sampleCurve(anchors, 4, trailRng, 8);
    });

    var world = {
      seed: actualSeed,
      landmarks: copyLandmarks(),
      road: road,
      trails: trails,
      rivers: copyRivers(),
      trees: [],
      rocks: [],
      tufts: [],
      houses: [],
      caches: [],
      npcs: createNpcs(),
      lamps: []
    };

    world.houses = createHouses(world, actualSeed);
    world.caches = createCaches(world, actualSeed);
    world.lamps = createLamps(world);
    createDecorations(world, actualSeed);
    return world;
  }

  function biomeAt(world, x, y) {
    var noise = regionNoise(world.seed, x, y, 390);
    var glassDistance = Math.abs(x - (1570 + Math.sin(y / 270) * 45));
    var streamDistance = Math.abs(x - (2340 + Math.sin(y / 310) * 28));

    if (isWater(world, x, y)) {
      return 'water';
    }

    if (glassDistance < 235 + (noise - 0.5) * 95 ||
        streamDistance < 92 + (noise - 0.5) * 48) {
      return 'glasswash';
    }

    var copperWeight = Farline.smoothstep(0.68, 0.93, noise) *
      Farline.smoothstep(940, 1650, x) *
      (1 - Farline.smoothstep(1250, 1950, x)) *
      (0.58 + 0.42 * (1 - Farline.smoothstep(1450, 2150, y)));
    var observatoryPull = 1 - Farline.smoothstep(
      410,
      860,
      Farline.dist(x, y, 2250, 820)
    );

    if (x > 1880 && x < 2540 && y < 1280 &&
        (copperWeight > 0.12 || observatoryPull > 0.42)) {
      return 'copperwood';
    }

    var ridgeNoise = regionNoise(world.seed ^ 0x13a5ba1d, x, y, 520);
    var ridgeBand = x > 2450 && x < 3240 &&
      y > 780 && y < 1890 &&
      ridgeNoise > 0.27 + Math.abs(y - 1370) / 3600;

    if (ridgeBand || nearestLandmarkDistance(world, x, y, 'windmill') < 250) {
      return 'ridge';
    }

    if (x > 3050 || (x > 2750 && y < 840) ||
        regionNoise(world.seed ^ 0x6ac690c5, x, y, 710) > 0.74 && x > 2600) {
      return 'salt';
    }

    if (x < 900 && y > 820 && y < 2050) {
      return 'flats';
    }

    if (x < 1750 && noise < 0.68) {
      return 'flats';
    }

    if (x > 1840 && x < 2550 && y > 940 && y < 2020 &&
        noise > 0.56) {
      return 'copperwood';
    }

    return 'flats';
  }

  function riverDistance(world, x, y, river) {
    return distanceToPolyline(river.points, x, y);
  }

  function isWater(world, x, y) {
    var ford = world.landmarks.find(function (landmark) {
      return landmark.id === 'bellwater';
    });

    if (ford && Farline.dist(x, y, ford.x, ford.y) < 126) {
      return false;
    }

    for (var i = 0; i < world.rivers.length; i += 1) {
      var river = world.rivers[i];
      var distance = riverDistance(world, x, y, river);
      var width = river.width / 2;

      if (distance < width) {
        return true;
      }
      if (distance < width + 12 &&
          Farline.hash2(Math.floor(x / 18), Math.floor(y / 18)) > 0.72) {
        return true;
      }
    }
    return false;
  }

  function nearestRoadPoint(world, x, y) {
    var bestPoint = null;
    var bestDistanceSquared = Infinity;

    for (var i = 0; i < world.road.length - 1; i += 1) {
      var a = world.road[i];
      var b = world.road[i + 1];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var lengthSquared = dx * dx + dy * dy;
      var t = lengthSquared === 0
        ? 0
        : ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared;
      t = Farline.clamp(t, 0, 1);

      var point = {
        x: a.x + dx * t,
        y: a.y + dy * t,
        index: i,
        t: t
      };
      var distanceSquared = Farline.dist2(x, y, point.x, point.y);
      if (distanceSquared < bestDistanceSquared) {
        bestDistanceSquared = distanceSquared;
        bestPoint = point;
      }
    }

    if (!bestPoint && world.road.length) {
      bestPoint = {
        x: world.road[0].x,
        y: world.road[0].y,
        index: 0,
        t: 0
      };
    }
    return bestPoint;
  }

  function distanceToRoad(world, x, y) {
    var point = nearestRoadPoint(world, x, y);
    return point ? Farline.dist(x, y, point.x, point.y) : Infinity;
  }

  function routePoints(world, fromX, fromY, toX, toY) {
    if (!world.road.length) {
      return [
        { x: fromX, y: fromY },
        { x: toX, y: toY }
      ];
    }

    var from = nearestRoadPoint(world, fromX, fromY);
    var to = nearestRoadPoint(world, toX, toY);
    var result = [{ x: fromX, y: fromY }];

    if (!from || !to) {
      result.push({ x: toX, y: toY });
      return result;
    }

    var fromIndex = from.index + (from.t >= 0.5 ? 1 : 0);
    var toIndex = to.index + (to.t >= 0.5 ? 1 : 0);
    fromIndex = Farline.clamp(fromIndex, 0, world.road.length - 1);
    toIndex = Farline.clamp(toIndex, 0, world.road.length - 1);

    if (fromIndex <= toIndex) {
      for (var forward = fromIndex; forward <= toIndex; forward += 1) {
        var forwardPoint = world.road[forward];
        result.push({ x: forwardPoint.x, y: forwardPoint.y });
      }
    } else {
      for (var backward = fromIndex; backward >= toIndex; backward -= 1) {
        var backwardPoint = world.road[backward];
        result.push({ x: backwardPoint.x, y: backwardPoint.y });
      }
    }

    result.push({ x: toX, y: toY });
    return result;
  }

  function groundSpeedFactor(world, x, y, mounted) {
    if (isWater(world, x, y)) {
      return 0.45;
    }

    var biome = biomeAt(world, x, y);
    var roadDistance = distanceToRoad(world, x, y);

    if (roadDistance < 44) {
      return mounted ? 1.25 : 1.1;
    }
    if (biome === 'copperwood') {
      return mounted ? 0.8 : 0.95;
    }
    if (biome === 'ridge') {
      return 0.75;
    }
    if (biome === 'salt') {
      return 0.9;
    }
    return 1;
  }

  function landmarkById(world, id) {
    for (var i = 0; i < world.landmarks.length; i += 1) {
      if (world.landmarks[i].id === id) {
        return world.landmarks[i];
      }
    }
    return null;
  }

  World.generateWorld = generateWorld;
  World.biomeAt = biomeAt;
  World.isWater = isWater;
  World.groundSpeedFactor = groundSpeedFactor;
  World.nearestRoadPoint = nearestRoadPoint;
  World.routePoints = routePoints;
  World.landmarkById = landmarkById;
  World.distanceToRoad = distanceToRoad;

  Farline.World = World;
}());
