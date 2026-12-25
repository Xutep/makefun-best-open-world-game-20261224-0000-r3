(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Quests = {};

  var QUEST_STEPS = [
    {
      id: 'camp-beacon',
      title: 'Light the Camp Beacon',
      objective: 'Light the beacon at Tinwake Camp.',
      landmarkId: 'tinwake',
      hint: 'Begin at Tinwake, where the first beacon waits.'
    },
    {
      id: 'relay-coil',
      title: 'Recover the Relay Coil',
      objective: 'Find the relay coil at The Split Arch.',
      landmarkId: 'splitarch',
      hint: 'Follow the road northeast to the Split Arch.'
    },
    {
      id: 'bellwater',
      title: 'Cross Bellwater',
      objective: 'Activate the relay at Bellwater Ford.',
      landmarkId: 'bellwater',
      hint: 'Turn southeast from the arch for the shallow ford.'
    },
    {
      id: 'observatory-lens',
      title: 'Find the Observatory Lens',
      objective: 'Wake the signal at Cinder Observatory.',
      landmarkId: 'observatory',
      hint: 'Take the northbound trail to Cinder’s copper dome.'
    },
    {
      id: 'windmills',
      title: 'Wake the Windmills',
      objective: 'Light all three windmills.',
      landmarkIds: ['windmills', 'windmill2', 'windmill3'],
      hint: 'Head east to the ridge and wake each turning mill.'
    },
    {
      id: 'farline-spire',
      title: 'Reach the Farline Spire',
      objective: 'Carry the signal to the Farline Spire.',
      landmarkId: 'spire',
      hint: 'Ride northeast across the salt to the Farline Spire.'
    }
  ];

  function landmark(world, id) {
    return Farline.World.landmarkById(world, id);
  }

  function createQuestState() {
    return {
      stepIndex: 0,
      windmillsLit: {},
      completed: [],
      startedAt: 0
    };
  }

  function currentStep(state) {
    if (!state || !state.quest) return null;
    return QUEST_STEPS[state.quest.stepIndex] || null;
  }

  function nearestWindmillTarget(state) {
    var step = currentStep(state);
    if (!step || !step.landmarkIds) return null;

    var player = state.player;
    var best = null;
    var bestDistance = Infinity;

    step.landmarkIds.forEach(function (id) {
      if (state.quest.windmillsLit[id]) return;
      var target = landmark(state.world, id);
      if (!target) return;
      var distance = Farline.dist(player.x, player.y, target.x, target.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = target;
      }
    });

    return best;
  }

  function objectivePoint(state) {
    var step = currentStep(state);
    if (!step) return null;

    var target = step.landmarkIds
      ? nearestWindmillTarget(state)
      : landmark(state.world, step.landmarkId);

    if (!target) return null;
    return {
      x: target.x,
      y: target.y,
      label: target.name
    };
  }

  function objectiveText(state) {
    var step = currentStep(state);
    if (!step) return 'The Farline is lit. Journey complete.';

    if (step.id === 'windmills') {
      var litCount = step.landmarkIds.reduce(function (count, id) {
        return count + (state.quest.windmillsLit[id] ? 1 : 0);
      }, 0);
      return 'Wake the Windmills · ' + litCount + '/3 lit';
    }

    return step.objective;
  }

  function setBanner(state, text, duration) {
    state.banner = text;
    state.bannerT = duration || 3.2;
  }

  function cue(name) {
    if (Farline.Audio && Farline.Audio.cue) {
      Farline.Audio.cue(name);
    }
  }

  function effectsAt(state, target, color) {
    if (Farline.Entities) {
      Farline.Entities.spawnParticles(
        state,
        target.x,
        target.y,
        color || '#f0b64e',
        22,
        125
      );
      Farline.Entities.addFloater(
        state,
        target.x,
        target.y - 35,
        'SIGNAL LIT',
        color || '#f0b64e'
      );
    }
  }

  function completeStep(state, target) {
    var quest = state.quest;
    var step = currentStep(state);
    if (!step) return false;

    target.lit = true;
    target.discovered = true;
    quest.completed.push(step.id);
    quest.stepIndex += 1;

    setBanner(state, 'Beacon restored: ' + target.name, 3.4);
    state.message = 'A new signal answers from the horizon.';
    state.messageT = 2.4;
    effectsAt(state, target, '#f0b64e');
    cue(step.id === 'farline-spire' ? 'win' : 'beacon');

    if (step.id === 'bellwater' || step.id === 'windmills') {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      if (Farline.Entities) {
        Farline.Entities.addFloater(
          state,
          state.player.x,
          state.player.y - 28,
          'Health restored',
          '#a7c37c'
        );
      }
    }

    if (step.id === 'farline-spire') {
      state.mode = 'win';
      state.banner = 'THE FARLINE ANSWERS';
      state.bannerT = 999;
      state.message = 'Across the frontier, the lights come on.';
      state.messageT = 999;
      return true;
    }

    var next = currentStep(state);
    if (next) {
      state.message = next.hint;
      state.messageT = 3.2;
      cue('quest');
    }
    return true;
  }

  function targetForInteraction(state, step) {
    if (step.landmarkIds) {
      return nearestWindmillTarget(state);
    }
    return landmark(state.world, step.landmarkId);
  }

  function tryCache(state) {
    var player = state.player;
    var cache = null;
    var bestDistance = 80;

    (state.world.caches || []).forEach(function (candidate) {
      if (candidate.taken) return;
      var distance = Farline.dist(player.x, player.y, candidate.x, candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        cache = candidate;
      }
    });

    if (!cache) return false;
    cache.taken = true;
    state.scraps = (state.scraps || 0) + 1;
    state.message = 'Found a signal scrap: ' + cache.label + '.';
    state.messageT = 2.6;
    if (Farline.Entities) {
      Farline.Entities.spawnParticles(state, cache.x, cache.y, '#f0b64e', 12, 95);
      Farline.Entities.addFloater(state, cache.x, cache.y - 18, '+1 SIGNAL SCRAP', '#f0b64e');
    }
    cue('pickup');
    return true;
  }

  function tryNpc(state) {
    var player = state.player;
    var npc = null;
    var bestDistance = 95;

    (state.world.npcs || []).forEach(function (candidate) {
      var distance = Farline.dist(player.x, player.y, candidate.x, candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        npc = candidate;
      }
    });

    if (!npc) return false;
    state.dialogue = {
      name: npc.name,
      line: npc.line,
      t: 4
    };
    cue('click');
    return true;
  }

  function trySled(state) {
    if (!state.sled || state.player.mounted) return false;
    if (Farline.dist(state.player.x, state.player.y, state.sled.x, state.sled.y) > 95) {
      return false;
    }
    Farline.Entities.tryMountToggle(state);
    return true;
  }

  function tryInteract(state) {
    if (!state || !state.world || !state.player || !state.quest) return false;

    var step = currentStep(state);
    if (step) {
      var target = targetForInteraction(state, step);
      if (target && Farline.dist(state.player.x, state.player.y, target.x, target.y) <= 140) {
        if (step.landmarkIds) {
          state.quest.windmillsLit[target.id] = true;
          target.lit = true;
          target.discovered = true;
          effectsAt(state, target, '#f0b64e');
          cue('beacon');

          var litCount = step.landmarkIds.reduce(function (count, id) {
            return count + (state.quest.windmillsLit[id] ? 1 : 0);
          }, 0);

          if (litCount >= 3) {
            state.quest.completed.push(step.id);
            state.quest.stepIndex += 1;
            setBanner(state, 'All three windmills are turning', 3.5);
            state.message = currentStep(state).hint;
            state.messageT = 3.2;
            state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
            cue('quest');
          } else {
            setBanner(state, target.name + ' is turning · ' + litCount + '/3', 2.8);
            state.message = 'Find the next unlit windmill.';
            state.messageT = 2.4;
          }
          return true;
        }

        return completeStep(state, target);
      }
    }

    if (tryCache(state)) return true;
    if (tryNpc(state)) return true;
    if (trySled(state)) return true;
    return false;
  }

  function updateQuests(state, dt) {
    if (!state || !state.world || !state.player) return;

    var player = state.player;
    (state.world.landmarks || []).forEach(function (place) {
      if (place.discovered) return;
      if (Farline.dist(player.x, player.y, place.x, place.y) <= 260) {
        place.discovered = true;
        state.discoveredCount = (state.discoveredCount || 0) + 1;
        setBanner(state, 'Discovered: ' + place.name, 2.8);
        cue('discover');
      }
    });

    if (state.dialogue) {
      state.dialogue.t -= dt;
      if (state.dialogue.t <= 0) state.dialogue = null;
    }
  }

  function setStepForShot(state, n) {
    var index = Farline.clamp(Math.floor(Number(n) || 0), 0, QUEST_STEPS.length - 1);
    state.quest.stepIndex = index;
    state.quest.windmillsLit = {};
    state.quest.completed = QUEST_STEPS.slice(0, index).map(function (step) {
      return step.id;
    });

    for (var i = 0; i < index; i += 1) {
      var priorStep = QUEST_STEPS[i];
      if (priorStep.landmarkId) {
        var priorLandmark = landmark(state.world, priorStep.landmarkId);
        if (priorLandmark) {
          priorLandmark.lit = true;
          priorLandmark.discovered = true;
        }
      }
      if (priorStep.landmarkIds) {
        priorStep.landmarkIds.forEach(function (id) {
          state.quest.windmillsLit[id] = true;
          var priorMill = landmark(state.world, id);
          if (priorMill) {
            priorMill.lit = true;
            priorMill.discovered = true;
          }
        });
      }
    }

    var active = currentStep(state);
    if (active && active.landmarkIds) {
      state.quest.windmillsLit = {};
      active.landmarkIds.forEach(function (id) {
        var mill = landmark(state.world, id);
        if (mill) {
          mill.lit = false;
          mill.discovered = true;
        }
      });
    }

    state.discoveredCount = (state.world.landmarks || []).filter(function (place) {
      return place.discovered;
    }).length;
  }

  Quests.QUEST_STEPS = QUEST_STEPS;
  Quests.createQuestState = createQuestState;
  Quests.currentStep = currentStep;
  Quests.objectivePoint = objectivePoint;
  Quests.objectiveText = objectiveText;
  Quests.tryInteract = tryInteract;
  Quests.updateQuests = updateQuests;
  Quests.setStepForShot = setStepForShot;

  Farline.Quests = Quests;
}());
