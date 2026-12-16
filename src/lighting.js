import * as T from 'three'

// 从深度图恢复表面位置，给相邻方块接缝和脚下补一层接触阴影。
export function lobbyLight(){
  const target=new T.WebGLRenderTarget(1,1,{
    samples:4,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    colorSpace:T.SRGBColorSpace
  })
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const material=new T.ShaderMaterial({
    uniforms:{
      sceneColor:{value:target.texture},depth:{value:target.depthTexture},
      lens:{value:new T.Vector4()},texel:{value:new T.Vector2()}
    },
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coords;
      void main(){
        coords=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coords;
      uniform sampler2D sceneColor, depth;
      uniform vec4 lens;
      uniform vec2 texel;
      vec3 positionAt(vec2 uv){
        float z=texture2D(depth,uv).x;
        float dist=lens.x*lens.y / (lens.y-z*(lens.y-lens.x));
        return vec3((uv*2.-1.)*lens.zw,-1.)*dist;
      }
      float contact(vec3 p,vec3 normal){
        float range=.26;
        float radius=range/(2.*lens.w*max(4.,-p.z));
        float occ=0.;
        for(int i=0;i<16;i++){
          float angle=float(i)*2.4;
          vec2 dir=vec2(cos(angle)*lens.w/lens.z,sin(angle));
          float stepSize=(.07+.93*pow((float(i)+.5)/16.,1.56))*radius;
          vec3 delta=positionAt(coords+dir*stepSize)-p;
          float len=max(.002,length(delta));
          float facing=max(dot(normal,delta)/len-.045,0.);
          occ+=facing*(1.-smoothstep(.0,range,len));
        }
        return clamp(occ/16.*1.92,0.,.54);
      }
      void main(){
        vec3 color=texture2D(sceneColor,coords).rgb;
        vec3 p=positionAt(coords);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        float occlusion=0.;
        if(-p.z<13.)occlusion=contact(p,normal)*(1.-smoothstep(8.,13.,-p.z));
        color*=1.-occlusion;
        vec3 bloom=vec3(0.);
        for(int i=0;i<10;i++) {
          float theta=float(i)*2.4;
          vec2 shift=vec2(cos(theta),sin(theta))*texel*(1.55+float(i)*.87);
          vec3 glow=texture2D(sceneColor,coords+shift).rgb;
          bloom+=glow*smoothstep(.73,1.,glow.r+glow.g*.11);
        }
        color+=bloom*.019;
        float lum=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(lum),color,1.085);
        vec2 light=coords-vec2(.31,1.17);
        float halo=exp(-dot(light,light)*6.75);
        float ray=atan(light.y,light.x);
        float streak=.52+.24*sin(ray*17.)+.18*sin(ray*43.)+.06*sin(ray*178.);
        color+=vec3(1.,.82,.43)*halo*(.038+.104*streak)*smoothstep(6.,23.,-p.z);
        color=pow(max(color,vec3(.0)),vec3(.976,1.,1.025));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  const size=new T.Vector2()
  return {
    draw(renderer,source) {
      const c=source.camera
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      const a=Math.tan(c.fov*Math.PI/360)
      material.uniforms.lens.value.set(c.near,c.far,a*c.aspect,a)
      material.uniforms.texel.value.set(1/size.x,1/size.y)
      renderer.setRenderTarget(target)
      renderer.render(source.scene,c)
      renderer.setRenderTarget(null)
      renderer.render(scene,camera)
    },
    release(){target.dispose()}
  }
}
