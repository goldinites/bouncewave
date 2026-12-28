/** A small SVG vocabulary for bundled scene assets. Never attach the parsed document to the page. */
type Brush = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
interface Paint {
  fill: string;
  stroke: string;
  width: number;
}
interface Shape extends Paint {
  path: Path2D;
  matrix: DOMMatrix | null;
}
interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function numberOf(node: Element, name: string, fallback?: number): number {
  const value = node.getAttribute(name);
  if (value === null && fallback !== undefined) return fallback;
  if (!value?.trim() || !Number.isFinite(Number(value)))
    throw new Error(`Invalid SVG ${name} on ${node.localName}`);
  return Number(value);
}

function geometry(node: Element): Path2D {
  if (node.localName === 'path') {
    const d = node.getAttribute('d');
    if (!d) throw new Error('Empty SVG path');
    return new Path2D(d);
  }
  const path = new Path2D();
  switch (node.localName) {
    case 'rect': {
      const x = numberOf(node, 'x', 0),
        y = numberOf(node, 'y', 0),
        w = numberOf(node, 'width'),
        h = numberOf(node, 'height');
      const rx = numberOf(node, 'rx', 0);
      if (rx) path.roundRect(x, y, w, h, rx);
      else path.rect(x, y, w, h);
      break;
    }
    case 'circle':
    case 'ellipse': {
      const circle = node.localName === 'circle';
      path.ellipse(
        numberOf(node, 'cx', 0),
        numberOf(node, 'cy', 0),
        numberOf(node, circle ? 'r' : 'rx'),
        numberOf(node, circle ? 'r' : 'ry'),
        0,
        0,
        Math.PI * 2,
      );
      break;
    }
    default:
      throw new Error(`Unsupported SVG element: ${node.localName}`);
  }
  return path;
}

/** Resolve inherited paint and transforms once. No DOM nodes survive compilation. */
function compile(node: Element, parent: DOMMatrix, style: Paint, shapes: Shape[]): void {
  if (node.hasAttribute('style') || node.hasAttribute('filter') || node.hasAttribute('mask')) {
    throw new Error('Use SVG presentation attributes without filters or masks');
  }
  let matrix = parent;
  if (node.hasAttribute('transform')) {
    matrix = DOMMatrix.fromMatrix(parent);
    const list = (node as SVGGraphicsElement).transform.baseVal;
    if (!list.numberOfItems) throw new Error('Invalid SVG transform');
    for (let i = 0; i < list.numberOfItems; i++) matrix.multiplySelf(list.getItem(i).matrix);
  }
  const paint = {
    fill: node.getAttribute('fill') ?? style.fill,
    stroke: node.getAttribute('stroke') ?? style.stroke,
    width: numberOf(node, 'stroke-width', style.width),
  };
  if (node.localName === 'g') {
    for (const child of node.children) compile(child, matrix, paint, shapes);
    return;
  }
  const path = geometry(node);
  // Fixed fills can bake nested transforms into geometry. Strokes and scene gradients
  // still need the local coordinate system for line widths and paint placement.
  if (!matrix.isIdentity && paint.stroke === 'none' && paint.fill !== 'currentColor') {
    const transformed = new Path2D();
    transformed.addPath(path, matrix);
    shapes.push({ ...paint, matrix: null, path: transformed });
  } else shapes.push({ ...paint, matrix: matrix.isIdentity ? null : matrix, path });
}

export class SvgPart {
  constructor(
    private readonly box: ViewBox,
    private readonly shapes: readonly Shape[],
  ) {}

  /** Fit the shared viewBox to a rectangle. A negative extent mirrors the part. */
  fit(ctx: Brush, x: number, y: number, width: number, height = this.box.height): void {
    const sx = width / this.box.width,
      sy = height / this.box.height;
    ctx.save();
    ctx.transform(sx, 0, 0, sy, x - this.box.x * sx, y - this.box.y * sy);
    this.paint(ctx, '#000');
    ctx.restore();
  }

  /** Translate native coordinates, retaining the same origin for independently moving parts. */
  draw(ctx: Brush, x = 0, y = 0, ink: Ink = '#000'): void {
    ctx.save();
    if (x || y) ctx.translate(x, y);
    this.paint(ctx, ink);
    ctx.restore();
  }

  private paint(ctx: Brush, ink: Ink): void {
    for (const { path, matrix, fill, stroke, width: lineWidth } of this.shapes) {
      if (matrix) {
        ctx.save();
        ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
      }
      if (fill !== 'none') {
        ctx.fillStyle = fill === 'currentColor' ? ink : fill;
        ctx.fill(path);
      }
      if (stroke !== 'none') {
        ctx.strokeStyle = stroke === 'currentColor' ? ink : stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke(path);
      }
      if (matrix) ctx.restore();
    }
  }
}

/** Top-level group ids are the scene's handles. All parts share a registration point. */
export class SvgParts {
  private readonly parts = new Map<string, SvgPart>();
  constructor(source: string) {
    const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
    if (!root || root.localName !== 'svg' || root.querySelector('parsererror'))
      throw new Error('Invalid SVG document');
    const values =
      root
        .getAttribute('viewBox')
        ?.trim()
        .split(/[\s,]+/)
        .map(Number) ?? [];
    const [x, y, width, height] = values;
    if (values.length !== 4 || !values.every(Number.isFinite) || width <= 0 || height <= 0)
      throw new Error('Invalid SVG viewBox');
    const style = {
      fill: root.getAttribute('fill') ?? '#000',
      stroke: root.getAttribute('stroke') ?? 'none',
      width: numberOf(root, 'stroke-width', 1),
    };
    for (const group of root.children) {
      if (group.localName !== 'g' || !group.id || this.parts.has(group.id))
        throw new Error('Expected unique named SVG groups');
      const shapes: Shape[] = [];
      compile(group, new DOMMatrix(), style, shapes);
      if (!shapes.length) throw new Error(`Empty SVG part: ${group.id}`);
      this.parts.set(group.id, new SvgPart({ x, y, width, height }, shapes));
    }
  }

  part(id: string): SvgPart {
    const part = this.parts.get(id);
    if (!part) throw new Error(`Unknown SVG part: ${id}`);
    return part;
  }
}
