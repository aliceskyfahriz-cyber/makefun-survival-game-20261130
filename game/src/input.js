// Emberfall Isle — keyboard and mouse.
// One clear job: remember what the player is pressing, and translate the
// mouse from screen pixels into world coordinates for aiming and building.

const Input = {
  keys: {}, // code -> true while held
  pressed: {}, // code -> true only on the tick it went down
  mouse: { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 },
  canvas: null,

  init(canvas) {
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (!this.keys[e.code]) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      // Keep the page from scrolling on game keys.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.clicked = true;
      }
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  isDown(code) {
    return !!this.keys[code];
  },

  // True once, on the tick the key went down.
  wasPressed(code) {
    return !!this.pressed[code];
  },

  // True once, on the tick the mouse was clicked.
  wasClicked() {
    return this.mouse.clicked;
  },

  // Call at the end of every tick: one-shot flags live for one tick only.
  endTick() {
    this.pressed = {};
    this.mouse.clicked = false;
  },

  // Mouse position in world coordinates, given the camera.
  mouseWorld(G) {
    const cam = G.cam;
    return {
      x: cam.x - CFG.VIEW_W / 2 + this.mouse.x,
      y: cam.y - CFG.VIEW_H / 2 + this.mouse.y,
    };
  },
};
