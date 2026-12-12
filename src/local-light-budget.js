// Three r180 unrolls the full direct BRDF even for lights set to black.
// Keep the fixed lamp slots (no shader recompiles when crossing a doorway).
// The colour check is uniform across a draw. The second check uses Three's
// own range and cone attenuation, including lights with unlimited range.
export function guardLocalLights(T){
  const chunks=T.ShaderChunk;
  let code=chunks.lights_fragment_begin;
  if(code.includes('pointLight.color != vec3( 0.0 )'))return;
  for(const type of ['Point','Spot']){
    const light=type.toLowerCase()+'Light';
    const start=code.indexOf('get'+type+'LightInfo( '+light+',');
    const end=code.indexOf('#pragma unroll_loop_end',start);
    if(start<0||end<0)continue;
    const direct=code.indexOf('RE_Direct( directLight,',start);
    const stop=code.indexOf(';',direct)+1;
    if(direct<start||stop<=direct||stop>end)continue;
    // Keep mapped lights on the stock path (implicit texture derivatives).
    const call=code.slice(start,stop);
    const guarded='if ( '+light+'.color != vec3( 0.0 ) ) {\n'+code.slice(start,direct)+
      'if ( directLight.visible ) { '+code.slice(direct,stop)+' }\n}';
    const plain=type==='Spot'?'NUM_SPOT_LIGHT_SHADOWS == 0 && NUM_SPOT_LIGHT_MAPS == 0':'NUM_POINT_LIGHT_SHADOWS == 0';
    code=code.slice(0,start)+'\n#if '+plain+'\n'+guarded+'\n#else\n'+call+'\n#endif\n'+code.slice(stop);
  }
  chunks.lights_fragment_begin=code;
}
