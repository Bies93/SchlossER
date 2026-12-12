// The palace, garden and the rooms at open thresholds share one HDR depth
// buffer. Hands and the HUD are composited after the photographic pass.
const vertex=`
 varying vec2 uv0;
 void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`;
const gather=`
 varying vec2 uv0;
 uniform sampler2D hdr;
 uniform vec2 texel;
 vec3 lightAt(vec2 offset){
   vec3 c=texture2D(hdr,uv0+texel*offset).rgb;
   float peak=max(c.r,max(c.g,c.b));
   return min(c,vec3(6.))*smoothstep(.76,2.1,peak);
 }
 void main(){
   gl_FragColor=vec4((lightAt(vec2(-1.,-1.))+lightAt(vec2(1.,-1.))
     +lightAt(vec2(-1.,1.))+lightAt(vec2(1.,1.)))*.25,1.);
 }`;
const develop=`
 varying vec2 uv0;
 uniform sampler2D hdr,depthField,bright;
 uniform vec2 texel,clipPair;
 uniform float focal,moon,grade;
 // Opposite pairs cancel the slope of a flat surface. Reconstruct differences
 // in metres, so a nearby foreground edge cannot ink the distant background.
 float horizon(vec2 offset,float z,float span){
   float sampleZ=clipPair.x/(clipPair.y-texture2D(depthField,uv0+offset).x);
   float rise=z-sampleZ;
   return rise*inversesqrt(rise*rise+span*span)*(1.-smoothstep(.10,.51,abs(rise)));
 }
 float ridge(vec2 offset,float z,float span){
   vec2 stepUV=offset*texel;
   return max(0.,horizon(stepUV,z,span)+horizon(-stepUV,z,span)-.105);
 }
 float contact(){
   float z=clipPair.x/(clipPair.y-texture2D(depthField,uv0).x);
   if(z>60.)return 0.;
   float metre=z/focal,px=floor(clamp(.19/metre,2.,18.)+.5);
   float occlusion=ridge(vec2(px,0.),z,px*metre)+ridge(vec2(0.,px),z,px*metre);
   float r=max(1.,floor(.34*px+.5));
   occlusion+=ridge(vec2(r,r),z,1.414*r*metre)+ridge(vec2(-r,r),z,1.414*r*metre);
   return min(.32,occlusion*.105)*(1.-smoothstep(24.,60.,z));
 }
 vec3 halo(){
   vec2 s=texel*5.2;
   vec3 light=texture2D(bright,uv0).rgb*4.;
   light+=2.*(texture2D(bright,uv0+vec2(s.x,0.)).rgb+texture2D(bright,uv0-vec2(s.x,0.)).rgb
      +texture2D(bright,uv0+vec2(0.,s.y)).rgb+texture2D(bright,uv0-vec2(0.,s.y)).rgb);
   light+=texture2D(bright,uv0+s).rgb+texture2D(bright,uv0-s).rgb
     +texture2D(bright,uv0+vec2(s.x,-s.y)).rgb+texture2D(bright,uv0+vec2(-s.x,s.y)).rgb;
   return light*(1./16.);
 }
 void main(){
   vec3 base=max(vec3(0.),texture2D(hdr,uv0).rgb);
   vec3 c=base*(1.-contact())+halo()*mix(.083,.136,moon);
   float value=dot(c,vec3(.2126,.7152,.0722));
   vec3 dark=mix(vec3(.948,.993,1.069),vec3(.965,.991,1.028),moon);
   vec3 white=mix(vec3(1.047,1.009,.963),vec3(1.018,1.01,1.),moon);
   c*=mix(vec3(1.),mix(dark,white,smoothstep(.011,.50,value)),grade);
   vec2 edge=uv0-.5;
   c*=1.-grade*.112*smoothstep(.10,.51,dot(edge,edge));
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   // Stable sub-code-value dithering of smooth sky and fog gradients.
   gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;
 }`;

export function worldFinish(T,r){
  const gl=r.getContext();
  const formats=r.extensions.has('EXT_color_buffer_float')&&gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const supported=!!formats&&formats.includes(4)&&r.capabilities.maxSamples>=4;
  const size=new T.Vector2(),texel=new T.Vector2(),clipPair=new T.Vector2();
  const stage=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const triangle=new T.BufferGeometry();
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const options={type:T.HalfFloatType,generateMipmaps:false};
  const frame=new T.WebGLRenderTarget(1,1,{...options,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const light=new T.WebGLRenderTarget(1,1,{...options,depthBuffer:false});
  const uniforms={hdr:{value:frame.texture},depthField:{value:frame.depthTexture},bright:{value:light.texture},
    texel:{value:texel},clipPair:{value:clipPair},focal:{value:1},moon:{value:0},grade:{value:1}};
  const pass=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false});
  const extract=pass(gather),resolve=pass(develop);
  const quad=new T.Mesh(triangle,resolve);quad.frustumCulled=false;stage.add(quad);
  let live=false,failed=false,status='';
  const statusText={
    active:'Aktiv · Kantenglättung 4× und Lichtschein',
    off:'Aus · direkte Bildausgabe',
    fast:'Ab Grafikstufe „Normal“ verfügbar.',
    size:'Bei dieser Auflösung wird direkt gerendert, um Grafikspeicher zu sparen.',
    gpu:'Für die zusätzliche Lichtberechnung fehlt die passende Grafikunterstützung.'
  };
  function release(){
    if(frame.width===1&&frame.height===1)return;
    frame.setSize(1,1);light.setSize(1,1);
  }
  function begin(camera,quality,night,allow){
    r.getDrawingBufferSize(size);
    // Keep hardware antialiasing and the requested pixel ratio. Skip HDR
    // altogether on devices without the matching multisample format.
    const maxPixels=quality==='high'?4250000:2850000;
    status=failed||!supported?'gpu':!allow?'off':quality==='fast'?'fast':size.x*size.y>maxPixels?'size':'active';
    if(status!=='active'){
      release();return;
    }
    const {x:w,y:h}=size,resize=w!==frame.width||h!==frame.height;
    frame.setSize(w,h);light.setSize(Math.ceil(w/4),Math.ceil(h/4));
    texel.set(1/w,1/h);
    clipPair.set(camera.near*camera.far/(camera.far-camera.near),camera.far/(camera.far-camera.near));
    uniforms.focal.value=h*.5*camera.projectionMatrix.elements[5];
    uniforms.moon.value=night?1:0;uniforms.grade.value=quality==='high'?1:.86;
    try{
      r.setRenderTarget(frame);
      if(resize&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('HDR/MSAA');
      live=true;
    }catch(error){
      r.setRenderTarget(null);release();failed=true;status='gpu';
      console.warn('Direkte Grafikausgabe aktiv.',error);
    }
  }
  function present(){
    if(!live)return;
    const pending=r.shadowMap.needsUpdate;
    try{
      r.shadowMap.needsUpdate=false;
      r.setRenderTarget(light);quad.material=extract;r.render(stage,eye);
      r.setRenderTarget(null);quad.material=resolve;r.render(stage,eye);
    }finally{
      r.setRenderTarget(null);live=false;r.shadowMap.needsUpdate=pending;
    }
  }
  return {begin,present,supported,get description(){return statusText[status];},get target(){return !failed&&frame.width>1?frame:null;},reset(){live=failed=false;release();}};
}
