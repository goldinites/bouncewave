// happy-dom has no Path2D. Browser tests check rasterization and the unit tests inspect the calls.
if (typeof Path2D === 'undefined') {
  Object.defineProperty(globalThis, 'Path2D', {
    configurable: true,
    value: class {
      addPath() {}
      rect() {}
      roundRect() {}
      ellipse() {}
    },
  });
}
