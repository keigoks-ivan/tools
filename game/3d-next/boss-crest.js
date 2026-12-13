// A broken aureole behind the guardian's shoulders. Each chapter has a different silhouette.
const CRESTS = {
  night:   { gems: 7, span: 1.95, length: .50, bend: .17, color: 0xbb83ff },
  ember:   { gems: 9, span: 1.55, length: .74, bend: .32, color: 0xff592a },
  rift:    { gems: 6, span: 2.68, length: .46, bend: .48, color: 0x37ffd6 },
  frost:   { gems: 11, span: 1.98, length: .66, bend: .02, color: 0x92ddff },
  citadel: { gems: 13, span: 2.18, length: .78, bend: .10, color: 0xffba37 },
};

export function createBossCrest(T, chapter) {
  const { gems, span, length, bend, color } = CRESTS[chapter];
  const gem = new T.Color(color), shade = gem.clone().multiplyScalar(.17);
  const gilt = new T.Color(0xffd282), bronze = new T.Color(0x975432), white = new T.Color(0xfff7d6);
  const positions = [], colors = [];
  const point = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z];
  function facet(a, b, c, tint, end = tint) {
    positions.push(...a, ...b, ...c);
    colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b, end.r, end.g, end.b);
  }
  const step = span * 2 / (gems - 1);
  for (let i = 0; i < gems; i++) {
    const a = -span + step * i, curl = chapter === 'rift' ? bend : Math.sign(a) * bend;
    const r = 1.12, size = length * (i % 2 ? .65 : 1);
    const base = point(a, r - .16, 0), ridge = point(a, r + .08, .14);
    const tip = point(a + curl * .5, r + size, -.16);
    const left = point(a - .10, r + .06, .03), right = point(a + .10, r + .06, .03);
    facet(base, left, ridge, bronze, white); facet(base, ridge, right, gilt, bronze);
    facet(ridge, left, tip, shade, gem); facet(ridge, right, tip, gem, white);
    facet(ridge, point(a + .02, r + .08, .145), tip, white, gem);
    for (const [radius, width, tint] of [[.91,.022,gilt],[1.02,.045,gem]]) {
      const from = a - step * .43;
      for (let j = 0; j < 6; j++) {
        const u = from + j * step * .86 / 6, v = u + step * .86 / 6;
        const p = point(u, radius, 0), q = point(v, radius + width, 0);
        facet(p, point(u, radius + width, 0), q, tint);
        facet(q, point(v, radius, 0), p, tint);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false });
  const crest = new T.Mesh(geometry, material);
  crest.position.set(0, 1.52, -.52);
  return crest;
}
