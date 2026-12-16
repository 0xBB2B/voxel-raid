import * as T from 'three'
import { random } from './util.js'

// 顶点顺序为左下、右下、右上、左上。各块共用材质，按场景区域合并绘制。
const faces = [
  [[1,0,0], [0,0,-1], [0,1,0]],
  [[-1,0,0], [0,0,1], [0,1,0]],
  [[0,1,0], [1,0,0], [0,0,-1]],
  [[0,-1,0], [1,0,0], [0,0,1]],
  [[0,0,1], [1,0,0], [0,1,0]],
  [[0,0,-1], [-1,0,0], [0,1,0]]
]
const corner = [[-1,-1], [1,-1], [1,1], [-1,1]]
const colors = new Map()
function color(c) {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)
}
export const tint = (c, level) => color(c).clone().multiplyScalar(level).getHex()

function blockMaterial() {
  const material = new T.MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile = shader => {
    shader.vertexShader = `
      attribute float grain;
      varying vec4 vPixel;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPixel = vec4(position * grain, grain);
    `)
    shader.fragmentShader = `
      varying vec4 vPixel;
      float cellNoise(vec3 p) {
        p = fract(p * .1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (vPixel.w > 0.0) {
        vec3 cell = floor(vPixel.xyz + 0.007);
        float a = cellNoise(cell);
        float b = cellNoise(floor(cell * .5));
        float c = cellNoise(floor(cell * .25));
        diffuseColor.rgb *= 1. + (a-.5)*.16 + (b-.5)*.17 + (c-.5)*.14
                           + step(.959, a)*.12 - step(.966,b)*.17;
      }
    `).replace('#include <opaque_fragment>', `
      if (vPixel.w < 0.0) outgoingLight = diffuseColor.rgb * -vPixel.w;
      #include <opaque_fragment>
    `)
  }
  return material
}
const solidMaterial = blockMaterial()

export class Blocks {
  constructor(grain = 0) {
    this.grain = grain
    this.p = []
    this.n = []
    this.c = []
    this.g = []
    this.i = []
    this.transform = null
  }
  at(x, y, z, yaw, pitch, roll, fn) {
    const prev = this.transform
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
    m.setPosition(x,y,z)
    this.transform = prev ? m.premultiply(prev) : m
    fn(this)
    this.transform = prev
  }
  // 以方块底面中心定位。grain 为每单位像素数，负值表示发光面。
  box(x,y,z,w,h,d,c,grain=this.grain,mask=63) {
    const X = w / 2, Y = h / 2, Z = d / 2
    const mat = this.transform?.elements
    for(let f=0; f<6; f++){
      if (!(mask & (1<<f))) continue
      const [normal,u,v] = faces[f]
      const [nx,ny,nz] = normal
      const first = this.g.length
      const rgb = color(Array.isArray(c) ? c[f] : c)
      for (const [s,t] of corner) {
        const a = x + (nx + u[0]*s + v[0]*t) * X
        const b = y + Y + (ny + u[1]*s + v[1]*t) * Y
        const q = z + (nz + u[2]*s + v[2]*t) * Z
        if (mat) {
          this.p.push(a*mat[0]+b*mat[4]+q*mat[8]+mat[12],
            a*mat[1]+b*mat[5]+q*mat[9]+mat[13], a*mat[2]+b*mat[6]+q*mat[10]+mat[14])
          this.n.push(nx*mat[0]+ny*mat[4]+nz*mat[8],nx*mat[1]+ny*mat[5]+nz*mat[9],nx*mat[2]+ny*mat[6]+nz*mat[10])
        } else {
          this.p.push(a,b,q)
          this.n.push(nx,ny,nz)
        }
        const light = grain < 0 || ny !== 0 || t > 0 ? 1 : 0.83
        this.c.push(rgb.r*light,rgb.g*light,rgb.b*light)
        this.g.push(grain)
      }
      this.i.push(first,first+1,first+2,first,first+2,first+3)
    }
    return this
  }
  beam(a,b,width,c,grain=0) {
    const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2]
    this.at(...a, Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy),0,
      p=>p.box(0,0,0,width,Math.hypot(dx,dy,dz),width,c,grain))
  }
  mesh(parent,cast=true,receive=true,material=solidMaterial) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    geo.setAttribute('grain',new T.Float32BufferAttribute(this.g,1))
    geo.setIndex(this.i)
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo,material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    parent.add(mesh)
    return mesh
  }
}

export function group(parent, x=0, y=0, z=0) {
  const obj = new T.Group()
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}

export function canvasTexture(w,h,draw) {
  const canvas = document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.magFilter=T.NearestFilter
  return tex
}
let smudge
function radial() {
  return smudge ||= canvasTexture(128,128,ctx=>{
    const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'#fff')
    gradient.addColorStop(.35,'#ffffffa8')
    gradient.addColorStop(.7,'#ffffff35')
    gradient.addColorStop(1,'#ffffff00')
    ctx.fillStyle=gradient; ctx.fillRect(0,0,128,128)
  })
}
export function shade(parent,x,y,z,w,d,opacity=.62) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    map:radial(),color:0x0c1723,transparent:true,opacity,depthWrite:false
  }))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(x,y+.007,z)
  parent.add(mesh)
  return mesh
}
export function glow(parent,x,y,z,size,c,alpha) {
  const p = new T.Sprite(new T.SpriteMaterial({map:radial(),color:c,opacity:alpha,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}))
  p.scale.setScalar(size)
  p.position.set(x,y,z); parent.add(p)
  return p
}

export function atmosphere(scene,{winter=false,lobby=false}={}) {
  const fog = winter ? 0xc6d7f4 : 0xb6def2
  scene.fog = new T.FogExp2(fog, lobby ? .021 : winter ? .0086 : .0072)
  scene.background = new T.Color(fog)
  const sky = new T.Mesh(new T.SphereGeometry(190,32,18), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{
      horizon:{value:new T.Color(winter ? 0xffd3b9 : 0xd3f1ff)},
      zenith:{value:new T.Color(winter ? 0x455e9f : 0x176fbe)},
      skySlope:{value:lobby?3.7:1.78},
      sun:{value:new T.Vector3(-.48,.16,-1).normalize()}
    },
    vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform vec3 horizon, zenith, sun;
      uniform float skySlope;
      varying vec3 vDir;
      void main(){
        vec3 v = normalize(vDir);
        float amount = 1. - pow(1. - clamp(v.y*skySlope,0.,1.),1.37);
        vec3 shade = mix(horizon,zenith,amount);
        float light = max(0.,dot(sun,v));
        shade += vec3(1.,.85,.53) * (.25*pow(light,16.) + .58*pow(light,210.));
        gl_FragColor = vec4(shade,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  sky.renderOrder = -100
  scene.add(sky)
  const hemi = new T.HemisphereLight(winter ? 0xd7ebff : 0xe1f0ff, winter ? 0xc2c4ee : 0xacaec7, 2.0)
  const sun = new T.DirectionalLight(winter ? 0xffd9b0 : 0xffefc0, 3.05)
  sun.position.set(-9,13,5)
  sun.castShadow=true
  const r=lobby ? 5.2 : 28
  Object.assign(sun.shadow.camera,{near:.2,far:lobby ? 48 : 125, left:-r, right:r, top:r, bottom:-r})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=lobby ? .007 : .028
  sun.shadow.bias=lobby ? -.00018 : -.00025
  sun.shadow.radius=2
  const rim = new T.DirectionalLight(winter ? 0xffc4b9 : 0xffe6ac, 1.4)
  rim.position.set(3,5,-5)
  scene.add(hemi,sun,sun.target,rim)
  return {sun,sky,hemi,rim}
}

export function clouds(scene, seed, count, radius, winter) {
  const rand = random(seed), b = new Blocks()
  for(let i=0;i<count;i++) {
    const x = (rand()-.5)*radius*2
    const y = (6 + rand()*20) * (radius>100?2.27:1)
    const z = (i%3===0 ? 1 : -1)*radius*(.54+rand()*.48)
    const u = rand()*1.1+.75
    for(let j=0;j<7;j++) {
      const dx=(rand()-.5)*16*u
      const h=(.4+rand()*(4-Math.abs(dx/u)*.45))*u
      b.box(x+dx,y,z+rand()*5, (3+rand()*5)*u,h,(4+rand()*4)*u,winter ? 0xffddd8 : 0xfffdf2)
    }
  }
  const mat = new T.MeshLambertMaterial({vertexColors:true,fog:false})
  mat.emissive.set(winter ? 0x867fa4 : 0x9fbbcf)
  return b.mesh(scene,false,false,mat)
}

export function disposeTree(root) {
  const geometries = new Set(), materials = new Set()
  root.traverse(o=>{
    if(o.geometry) geometries.add(o.geometry)
    if(o.material && o.material!==solidMaterial) materials.add(o.material)
  })
  for(const g of geometries) g.dispose()
  for(const m of materials) {
    if(m.map && m.map!==smudge) m.map.dispose()
    m.dispose()
  }
  root.clear()
}
