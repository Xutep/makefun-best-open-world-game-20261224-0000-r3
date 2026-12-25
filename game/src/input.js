(function () {
  'use strict';

  window.Farline = window.Farline || {};

  var Farline = window.Farline;
  var Input = {};

  function createInput() {
    return {
      keys: {},
      pressed: {},
      mx: 0,
      my: 0,
      mouseX: 640,
      mouseY: 360,
      mouseDown: false,
      mouseClicked: false
    };
  }

  function canvasPoint(canvas, event) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = rect.width ? 1280 / rect.width : 1;
    var scaleY = rect.height ? 720 / rect.height : 1;
    return {
      x: Farline.clamp((event.clientX - rect.left) * scaleX, 0, 1280),
      y: Farline.clamp((event.clientY - rect.top) * scaleY, 0, 720)
    };
  }

  function bindInput(state, canvas) {
    var input = state.input;

    window.addEventListener('keydown', function (event) {
      var code = event.code;
      if (code === 'ArrowUp' || code === 'ArrowDown' ||
          code === 'ArrowLeft' || code === 'ArrowRight' ||
          code === 'Space') {
        event.preventDefault();
      }

      if (!input.keys[code] && !event.repeat) {
        input.pressed[code] = true;
      }
      input.keys[code] = true;
    }, { passive: false });

    window.addEventListener('keyup', function (event) {
      input.keys[event.code] = false;
    });

    window.addEventListener('blur', function () {
      Object.keys(input.keys).forEach(function (code) {
        input.keys[code] = false;
      });
      input.mouseDown = false;
    });

    canvas.addEventListener('mousemove', function (event) {
      var point = canvasPoint(canvas, event);
      input.mouseX = point.x;
      input.mouseY = point.y;
    });

    canvas.addEventListener('mousedown', function (event) {
      if (event.button !== 0) return;
      var point = canvasPoint(canvas, event);
      input.mouseX = point.x;
      input.mouseY = point.y;
      input.mouseDown = true;
      input.mouseClicked = true;
      state.clickedAt = { x: point.x, y: point.y };
    });

    canvas.addEventListener('mouseup', function (event) {
      if (event.button === 0) input.mouseDown = false;
    });

    canvas.addEventListener('mouseleave', function () {
      input.mouseDown = false;
    });

    canvas.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });
  }

  function readAxes(state) {
    var keys = state.input.keys;
    var x = 0;
    var y = 0;

    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyW || keys.ArrowUp) y -= 1;
    if (keys.KeyS || keys.ArrowDown) y += 1;

    var length = Math.sqrt(x * x + y * y);
    if (length > 1) {
      x /= length;
      y /= length;
    }

    state.input.mx = x;
    state.input.my = y;
    return { x: x, y: y };
  }

  function consumePressed(state, code) {
    if (!state.input.pressed[code]) return false;
    state.input.pressed[code] = false;
    return true;
  }

  Input.createInput = createInput;
  Input.bindInput = bindInput;
  Input.readAxes = readAxes;
  Input.consumePressed = consumePressed;

  Farline.Input = Input;
}());
