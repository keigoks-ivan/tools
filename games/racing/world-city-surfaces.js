// Standard-lit architectural glazing: actual environment reflections remain
// view-dependent; original procedural room interiors sit behind the panes.
export function configureCityGlazing(material) {
  material.userData.urbanGlazing = true;
  material.roughness = .19; material.metalness = 0;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanPaneUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nurbanPaneUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanPaneUv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 eye = normalize(vViewPosition);
        vec3 worldEye = inverseTransformDirection(eye,viewMatrix);
        vec3 wall = inverseTransformDirection(normalize(vNormal),viewMatrix);
        vec3 worldPane = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
        vec2 roomId = floor(vec2(dot(worldPane.xz,wall.zx*vec2(1.,-1.)) / 3.4,worldPane.y / 3.5));
        float interior = fract(sin(dot(roomId,vec2(73.4,211.2))) * 1772.17);
        vec2 drift = vec2(dot(worldEye.xz,wall.zx*vec2(-1.,1.)),-worldEye.y);
        vec2 room = urbanPaneUv + drift * (.13 + .1*interior);
        vec2 insetRoom = (room - .5) * .74 + .5;
        float roomSide = smoothstep(.04,.15,insetRoom.x) * (1. - smoothstep(.85,.96,insetRoom.x));
        float roomCeiling = smoothstep(.67,.91,insetRoom.y);
        float roomFloor = 1. - smoothstep(.12,.34,insetRoom.y);
        vec3 roomColor = mix(vec3(.065,.078,.080), vec3(.28,.25,.19), roomCeiling * .48 + roomFloor * .28);
        roomColor *= .57 + roomSide * .43;
        float interiorShelf = (1. - smoothstep(.015,.033,abs(room.y - .28))) * step(.16,room.x) * step(room.x,.72);
        roomColor = mix(roomColor, vec3(.28,.25,.19), interiorShelf * .55);
        float depth = smoothstep(.0,.16,min(min(room.x,room.y),min(1.-room.x,1.-room.y)));
        float ceilingLight = (1.-smoothstep(.008,.044,abs(room.y-.81))) * step(.16,room.x)*step(room.x,.81);
        roomColor += vec3(1.,.72,.41) * step(.73,interior) * (.15 + .7*ceilingLight);
        diffuseColor.rgb = mix(diffuseColor.rgb, roomColor, .63)*(.53+.47*depth);
        diffuseColor.rgb += vec3(.12,.18,.23) * pow(1.-abs(dot(eye,normalize(vNormal))),3.);
      `);
  };
  material.customProgramCacheKey = () => 'urban-glazing-2';
}

export function configureCurtainWall(material, variant = 0) {
  material.userData.urbanGlazing = true;
  material.roughness = .25; material.metalness = 0;
  material.onBeforeCompile = shader => {
    shader.uniforms.urbanFacadeVariant = { value: variant };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanFacadeUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nurbanFacadeUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 urbanFacadeUv;
      uniform float urbanFacadeVariant;
      float urbanHash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)) + urbanFacadeVariant * 17.) * 43758.5453); }
    `).replace('#include <map_fragment>', `#include <map_fragment>
      vec2 grid = urbanFacadeUv * vec2(8.,7.);
      vec2 pane = fract(grid), aa = max(fwidth(grid),vec2(.002));
      float glassMask = smoothstep(.035-aa.x,.035+aa.x,pane.x) * (1.-smoothstep(.965-aa.x,.965+aa.x,pane.x));
      glassMask *= smoothstep(.10-aa.y,.10+aa.y,pane.y) * (1.-smoothstep(.90-aa.y,.90+aa.y,pane.y));
      vec3 paneWorld = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
      float roomSeed = urbanHash(floor(grid) + floor(paneWorld.xz / 35.));
      vec3 glassTone = mix(vec3(.16,.23,.25),vec3(.24,.31,.33),roomSeed);
      glassTone *= .78 + smoothstep(.12,.85,pane.y) * .24;
      float blinds = step(.77,roomSeed) * step(.63,pane.y);
      glassTone = mix(glassTone,vec3(.53,.53,.45),blinds*.56);
      float daylight = smoothstep(4.,54.,paneWorld.y);
      vec3 eye = normalize(vViewPosition);
      vec3 reflectedSky = inverseTransformDirection(reflect(-eye,normalize(vNormal)),viewMatrix);
      float cloud = smoothstep(-.1,.38,reflectedSky.y + .018*roomSeed);
      glassTone *= (.44 + .36*daylight) * (.78 + .32*roomSeed);
      glassTone += vec3(.15,.23,.31)*cloud;
      glassTone += vec3(.4,.27,.09)*step(.965,roomSeed)*(1.-blinds);
      diffuseColor.rgb = mix(vec3(.23,.26,.27),glassTone,glassMask);
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(.67,.16 + roomSeed * .12,glassMask);
    `);
  };
  material.customProgramCacheKey = () => `urban-curtain-wall-2-${variant}`;
}
