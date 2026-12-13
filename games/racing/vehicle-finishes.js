// These details live in part space, so they move with the panel or wheel and
// work on the merged geometry without another texture atlas or draw call.
const lacquer = `
  vec3 eye = normalize(vViewPosition);
  vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
  float facing = clamp(dot(normal, eye), 0., 1.);
  float fresnel = pow(1. - facing, 4.);
  float sky = smoothstep(-.14, .42, ray.y);
  float horizon = smoothstep(.025, .075, ray.y) * (1. - smoothstep(.08, .28, ray.y));
  // Cool skylight above the horizon, dark asphalt below the belt line.
  outgoingLight *= mix(vec3(.52,.55,.59),vec3(1.08,1.05,1.02),sky);
  outgoingLight += vec3(.82,.92,1.) * (.045 + .19*fresnel) * horizon;
  outgoingLight += vec3(.77,.89,1.) * fresnel * sky * .09;
  // Small beads on the clear coat in rain. Filter them out at chase distance.
  vec2 p = vec2(dot(partPosition,vec3(.72,.41,.84)),dot(partPosition,vec3(-.43,1.,.56))) * 82.;
  float footprint = max(fwidth(p.x),fwidth(p.y));
  if(rain > 0. && footprint < .85){
    vec2 cell = floor(p);
    vec3 rnd = fract(vec3(cell.xyx) * vec3(.1031,.1030,.0973));
    rnd += dot(rnd, rnd.yzx + 33.33);
    rnd = fract((rnd.xxy + rnd.yzz) * rnd.zyx);
    vec2 bead = fract(p) - .5 + (rnd.xy-.5)*.65;
    float coverage = step(rnd.z,rain) * (1.-smoothstep(.12,.85,footprint));
    outgoingLight *= 1. - .36 * coverage * (1.-smoothstep(.09,.18,length(bead)));
    outgoingLight += .40 * coverage * (1.-smoothstep(.01,.11,length(bead-vec2(.04,.07))));
  }
`;

const intake = `
  vec2 p = vec2(partPosition.x + partPosition.z, partPosition.y) * 59.;
  vec2 period = vec2(1.,1.73205);
  vec2 a = mod(p,period) - period*.5, b = mod(p+period*.5,period) - period*.5;
  vec2 q = dot(a,a) < dot(b,b) ? a : b;
  float cell = max(abs(q.x), dot(abs(q),vec2(.5,.866025)));
  float grid = smoothstep(.385,.48,cell);
  float coverage = 1. - smoothstep(.3,1.,max(fwidth(p.x),fwidth(p.y)));
  outgoingLight *= mix(.55,.12 + grid * (q.y > 0. ? 2.3 : .95),coverage);
`;

const carbon = `
  vec2 weave = vec2(partPosition.x+partPosition.z,partPosition.y-partPosition.z)*275.;
  float pattern = sin(weave.x)*sin(weave.y);
  outgoingLight *= .63 + .18*pattern*(1.-smoothstep(.3,2.,length(fwidth(weave))));
`;

const rotor = `
  float radius = length(disc);
  float angle = atan(disc.x,disc.y);
  float row = radius*52.;
  vec2 vents = vec2((angle*3.81972 + floor(row)*.21),row);
  vec2 hole = fract(vents)-.5;
  float drilled = (1.-smoothstep(.08,.17,length(hole*vec2(1.9,1.))))*smoothstep(.098,.12,radius);
  float steel = .62 + .08*sin(radius*1200.) + .11*cos(angle*2.);
  outgoingLight *= mix(.16,steel,smoothstep(.083,.09,radius))*(1.-.95*drilled);
`;

const rubber = `
  float radius = length(wheel.yz);
  float angle = atan(wheel.y,wheel.z);
  float side = smoothstep(.48,.91,abs(wheelNormal.x));
  float rib = smoothstep(.65,.95,cos(radius*310.));
  float grooves = smoothstep(.65,.91,cos(wheel.x*130.));
  float cut = smoothstep(.82,.99,cos(angle*56.+abs(wheel.x)*48.));
  float tread = 1.-.78*max(grooves,cut);
  float wall = .78 + .21*rib + .06*sin(angle*192.);
  outgoingLight *= mix(tread,wall,side);
`;

function detail(material, key, fragment, rain) {
  material.onBeforeCompile = shader => {
    shader.uniforms.rain = rain;
    shader.vertexShader = 'varying vec3 partPosition, partNormal;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\npartPosition=position; partNormal=normal;');
    shader.fragmentShader = 'varying vec3 partPosition, partNormal; uniform float rain;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', fragment + '\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'apex-finish-' + key;
}

export function finishVehicle(car) {
  const rain = { value: 0 }, materials = new Set();
  car.group.traverse(node => {
    if (node.isMesh) for (const mat of [].concat(node.material)) materials.add(mat);
  });
  for (const mat of materials) {
    switch (mat.name) {
      case 'body-paint':
        car.signaturePaint = '#' + mat.color.getHexString();
        detail(mat, 'lacquer', lacquer, rain);
        break;
      case 'coupe-exterior-glass':
      case 'coupe-rear-privacy-glass':
      case 'privacy-glass':
      case 'windscreen':
        mat.color.set('#14202a');
        mat.clearcoat = .36;
        mat.roughness = .055;
        mat.ior = 1.52;
        break;
      case 'brake-disc':
      case 'ventilated-brake-steel':
        detail(mat, 'rotor', 'vec2 disc=partPosition.xz;' + rotor, rain);
        break;
      case '458-brake-steel':
        detail(mat, 'rotor-458', 'vec2 disc=partPosition.yz;' + rotor, rain);
        break;
      case 'tyre-rubber':
        detail(mat, 'lathe', 'vec3 wheel=partPosition.yxz,wheelNormal=partNormal.yxz;' + rubber, rain);
        break;
      case 'tyre':
        detail(mat, 'axle', 'vec3 wheel=partPosition,wheelNormal=partNormal;' + rubber, rain);
        break;
      case 'cooling-mesh':
      case 'recessed-air-intake':
        detail(mat, 'mesh', intake, rain);
        break;
      case 'carbon-aero':
        detail(mat, 'carbon', carbon, rain);
        break;
    }
  }
  car.setWetness = wet => { rain.value = Math.min(1, Math.max(0, wet * 1.6)); };
  return car;
}
