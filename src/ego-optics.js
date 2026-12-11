// A thin, blue-green edge reflection. The illuminated mark stays on the
// camera axis and clips naturally to the aperture when the pose changes.
export function lens(T,root,[x,y,z],type='aug'){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{aim:{value:0}},
    vertexShader:`
      varying vec2 local;
      varying vec4 clip;
      void main(){
        local=uv*2.-1.;
        clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip;
      }`,
    defines:{HOLO:type==='rifle'?1:0,ETCH:type==='bow'?1:0},
    fragmentShader:`
      uniform float aim;
      varying vec2 local;
      varying vec4 clip;
      void main(){
        vec2 screen=clip.xy/clip.w;
        vec2 px=screen/max(fwidth(screen),vec2(.00001));
        float r=length(local);
        #if HOLO == 1
          r=max(abs(local.y),abs(local.x));
        #endif
        float edge=smoothstep(.71,1.,r);
        float gleam=pow(max(0.,dot(local,vec2(-.52,.85))),5.);
        float band=1.-smoothstep(.0,.32,abs(local.y-.48*local.x-.61));
        vec3 glass=mix(vec3(.016,.11,.14),vec3(.11,.54,.60),gleam+band*.21);
        float a=.052+.52*edge+.37*gleam+.08*band;
        float d=length(px)/max(1.7,.0053/fwidth(screen.y));
        float dotAlpha=(1.-smoothstep(.48,1.08,d)+.65*exp(-d*.82))*smoothstep(.85,.96,aim);
        vec3 red=vec3(1.,.025,.006)+vec3(.0,.26,.06)*(1.-smoothstep(.0,.55,d));
        #if HOLO == 1
          float ring=abs(d-5.0);
          float angular=abs(px.x*px.y)/max(1.,dot(px,px));
          dotAlpha=max(dotAlpha,(1.-smoothstep(.10,.51,ring))*smoothstep(.065,.14,angular)*smoothstep(.89,.97,aim)*.87);
          red=vec3(1.,.165,.012);
          glass=vec3(.11,.18,.16)+vec3(.60,.28,.08)*(gleam+.22*band);
        #elif ETCH == 1
          vec2 b=abs(local);
          float hair=(1.-smoothstep(.012,.042,min(b.x,b.y)))*smoothstep(.12,.22,r);
          glass=mix(glass,vec3(.009),hair);
          a=max(a,hair*.90);dotAlpha=0.;
        #endif
        gl_FragColor=vec4(mix(glass,red,min(1.,dotAlpha)),max(a,min(1.,dotAlpha)));
        #include <colorspace_fragment>
      }`
  });
  const glass=new T.Mesh(type==='rifle'?new T.PlaneGeometry(.088,.077):new T.CircleGeometry(type==='bow'?.032:.043,64),material);
  glass.position.set(x,y,z);glass.renderOrder=2;root.add(glass);
  return material.uniforms.aim;
}

