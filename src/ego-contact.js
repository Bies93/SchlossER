// Local ambient occlusion for hands, sleeves and equipment. Reconstruct
// eye-space offsets using the actual first-person projection. Rendering a
// separate normals pass avoids touching palace depth or copying world colour.
export function egoContact(T){
  const normals=new T.MeshNormalMaterial(),size=new T.Vector2();
  const target=new T.WebGLRenderTarget(1,1,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const inverse=new T.Matrix4(),pixel=new T.Vector2();
  const material=new T.ShaderMaterial({
    uniforms:{depthMap:{value:target.depthTexture},normalMap:{value:target.texture},
      inverseProj:{value:inverse},pixel:{value:pixel}},
    transparent:true,depthWrite:false,depthTest:true,depthFunc:T.GreaterDepth,toneMapped:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        // Only shade pixels already occupied by the viewmodel.
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D depthMap,normalMap;
      uniform mat4 inverseProj;
      uniform vec2 pixel;
      varying vec2 coord;
      vec3 eyePoint(vec2 at,float d){
        vec4 v=inverseProj*vec4(at*2.-1.,d*2.-1.,1.);
        return v.xyz/v.w;
      }
      void main(){
        vec2 center=(floor(coord/pixel)+.5)*pixel;
        float z=texture2D(depthMap,center).x;
        if(z>=1.)discard;
        vec3 p=eyePoint(center,z);
        vec3 n=normalize(texture2D(normalMap,center).xyz*2.-1.);
        float shade=0.;
        vec2 dir=vec2(.707,.707);
        vec2 radius=.017/(max(.26,-p.z)*vec2(inverseProj[0].x,inverseProj[1].y));
        for(int i=0;i<16;i++){
          float r=(float(i)+1.)*.0625;
          vec2 offset=dir*radius*(.07+.93*r*r);
          vec2 at=center+floor(offset/pixel+.5)*pixel;
          vec3 delta=eyePoint(at,texture2D(depthMap,at).x)-p;
          float d=max(.00001,length(delta));
          float facing=max(0.,dot(n,delta)/d-.115);
          shade+=facing*(1.-smoothstep(.007,.055,d));
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        gl_FragColor=vec4(.023,.018,.016,min(.41,shade*.077));
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;scene.add(quad);
  function draw(r,stage,eye,quality){
    if(quality==='fast')return;
    r.getDrawingBufferSize(size);
    const scale=Math.min(1,(quality==='high'?1920:1180)/Math.max(size.x,size.y));
    const w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale));
    target.setSize(w,h);pixel.set(1/w,1/h);inverse.copy(eye.projectionMatrixInverse);
    const prev=r.getRenderTarget(),mask=eye.layers.mask,override=stage.overrideMaterial;
    try{
      eye.layers.set(1);stage.overrideMaterial=normals;
      r.setRenderTarget(target);r.clear();r.render(stage,eye);
    }finally{
      r.setRenderTarget(prev);eye.layers.mask=mask;stage.overrideMaterial=override;
    }
    r.render(scene,camera);
  }
  return {draw};
}
