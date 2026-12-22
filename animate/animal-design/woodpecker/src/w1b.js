// ---------- shader helpers ----------
const GLSL_NOISE = `
float hash13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=.5; } return s; }
vec4 worley(vec3 p){ vec3 i=floor(p),f=fract(p); float d1=9.,d2=9.; vec3 id=vec3(0);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=hash33(i+g); vec3 r=g+o-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }
  return vec4(sqrt(d1),sqrt(d2),hash13(id),hash13(id+7.1)); }
float sst(float a,float b,float x){ float k=clamp((x-a)/(b-a),0.,1.); return k*k*(3.-2.*k); }
vec3 bumpN(vec3 pos, vec3 n, float h, float sc){ vec3 dpx=dFdx(pos), dpy=dFdy(pos); float dhx=dFdx(h)*sc, dhy=dFdy(h)*sc; vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n - g); }
`;
// patch a standard material: frag code sets col (diffuse), bh (bump height), bs (bump scale), rough, emit
function patchMat(m, key, uniforms, frag, opts = {}) {
  m.userData.u = uniforms;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.type || (typeof v.value === 'number' ? 'float' : v.value.isVector4 ? 'vec4' : v.value.isVector3 ? 'vec3' : v.value.isColor ? 'vec3' : 'vec2')} ${k};`).join('\n');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${decl}\n${opts.attr ? 'attribute vec4 aRest;' : ''}\nvarying vec4 vRest; varying vec3 vWorld;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opts.attr ? 'vRest = aRest;' : 'vRest = vec4(position, 1.0);'}\n${opts.vtx || ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed,1.0)).xyz;`);
    if (!sh.vertexShader.includes('vWorld = (')) sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `vWorld = (modelMatrix * vec4(transformed,1.0)).xyz;\n#include <fog_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${decl}\nvarying vec4 vRest; varying vec3 vWorld;\n${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 col = diffuseColor.rgb; float bh = 0.0, bs = 0.0, rough = roughness, alpha = 1.0; vec3 emit = vec3(0.);\n${frag}\ndiffuseColor.rgb = col; diffuseColor.a *= alpha;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (bs > 0.0) normal = bumpN(-vViewPosition, normal, bh, bs);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emit;');
  };
  return m;
}
const U = v => ({ value: v });
