// Standard-lit architectural glazing: actual environment reflections remain
// view-dependent; original procedural room interiors sit behind the panes.
export function configureCityGlazing(material) {
  material.userData.urbanGlazing = true;
  material.roughness = .19; material.metalness = 0;
  material.onBeforeCompile = shader => {
    // Per-pane seeding keeps the same room behind the entire pane, even
    // when it straddles a grid boundary at a street corner.
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanPaneUv;\nvarying float urbanRoom;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        urbanPaneUv = uv;
        vec3 roomTint = vec3(1.);
        #ifdef USE_COLOR
          roomTint = color.rgb / mix(.73,1.16,uv.y);
        #endif
        urbanRoom = fract(dot(roomTint,vec3(1.371,2.833,1.763)));
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanPaneUv;\nvarying float urbanRoom;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 eye = normalize(vViewPosition);
        vec3 worldEye = inverseTransformDirection(eye,viewMatrix);
        vec3 wall = inverseTransformDirection(normalize(vNormal),viewMatrix);
        float interior = urbanRoom;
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
        float edge = min(urbanPaneUv.x,1.-urbanPaneUv.x);
        float curtains = (1.-smoothstep(.05,.16,edge)) * step(.38,interior);
        float folds = cos(urbanPaneUv.x*138.) * (1.-smoothstep(.008,.03,fwidth(urbanPaneUv.x)));
        roomColor = mix(roomColor,vec3(.34,.32,.27) * (.85+.15*folds),curtains);
        float lintel = smoothstep(.02,.32,1.-urbanPaneUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb,roomColor,.61)*(.49+.51*depth)*(.45+.55*lintel);
        diffuseColor.rgb += vec3(.12,.18,.23) * pow(1.-abs(dot(eye,normalize(vNormal))),3.);
      `);
  };
  material.customProgramCacheKey = () => 'urban-glazing-3';
}

export function configureCurtainWall(material, variant = 0, city) {
  // Match the painted floor heights, spandrels and balcony slabs. The previous
  // fixed grid hid all the different local elevations underneath the glass.
  const balcony = city === 'goldcoast' || city === 'vancouver';
  const klFins = city === 'kualalumpur' && variant % 3 === 1;
  const bays = balcony ? 4 : klFins ? 6 : city === 'taipei' ? 8 :
    city === 'bangkok' ? [6,8,10][variant % 3] : [7,10,5][variant % 3];
  material.userData.urbanGlazing = true;
  material.roughness = .25; material.metalness = 0;
  material.onBeforeCompile = shader => {
    shader.uniforms.urbanFacadeVariant = { value: variant };
    shader.uniforms.urbanFacadeLayout = { value: [bays, klFins ? 7 : 8, balcony ? .37 : klFins ? .22 : .13, balcony ? .10 : .047] };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 urbanFacadeUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nurbanFacadeUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 urbanFacadeUv;
      uniform float urbanFacadeVariant;
      uniform vec4 urbanFacadeLayout;
      float urbanHash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)) + urbanFacadeVariant * 17.) * 43758.5453); }
    `).replace('#include <map_fragment>', `#include <map_fragment>
      vec2 grid = urbanFacadeUv * urbanFacadeLayout.xy;
      vec2 pane = fract(grid), aa = max(fwidth(grid) * .65,vec2(.002));
      vec2 edge = min(pane,1.-pane);
      float mask = smoothstep(.044-aa.x,.044+aa.x,edge.x);
      mask *= smoothstep(urbanFacadeLayout.z-aa.y,urbanFacadeLayout.z+aa.y,pane.y);
      mask *= smoothstep(urbanFacadeLayout.w-aa.y,urbanFacadeLayout.w+aa.y,1.-pane.y);
      float glassMask = mix(mask,.66,smoothstep(.37,.86,max(aa.x,aa.y)));
      vec3 paneWorld = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
      float roomSeed = urbanHash(floor(grid));
      float daylight = smoothstep(4.,68.,paneWorld.y);
      vec3 eye = normalize(vViewPosition);
      vec3 reflectedSky = inverseTransformDirection(reflect(-eye,normalize(vNormal)),viewMatrix);
      float cloud = smoothstep(-.08,.43,reflectedSky.y + .038*roomSeed);
      vec3 tone = diffuseColor.rgb * (.36+.34*roomSeed+.17*daylight);
      float lintel = smoothstep(.05,.31,1.-pane.y);
      tone *= .63+.37*lintel;
      tone += vec3(.10,.15,.21)*cloud*(.77+.23*roomSeed);
      tone += vec3(.29,.18,.075)*step(.955,roomSeed)*lintel;
      float aluminium = 1.-smoothstep(.0,.029+aa.x,edge.x);
      vec3 frame = diffuseColor.rgb * (.67+.31*aluminium);
      diffuseColor.rgb = mix(frame,tone,glassMask);
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(.67,.16 + roomSeed * .12,glassMask);
    `);
  };
  material.customProgramCacheKey = () => `urban-curtain-wall-3-${variant}`;
}
