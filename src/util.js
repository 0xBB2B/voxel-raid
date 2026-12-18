export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const mix = (a, b, f) => a + (b - a) * f
export const ease = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a))
export const TAU = Math.PI * 2
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const fmt = n => Math.floor(n).toLocaleString('en-US')
export const clockText = seconds => {
  const n = Math.max(0, Math.ceil(seconds))
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}
export function random(seed) {
  return () => {
    let x = seed = (seed + 0x6D2B79F5) | 0
    x = Math.imul(x ^ x >>> 15, 1 | x)
    x ^= x + Math.imul(x ^ x >>> 7, 61 | x)
    return ((x ^ x >>> 14) >>> 0) / 4294967296
  }
}
export const pick = (rng, set) => set[Math.floor(rng() * set.length)]

export function inside(x,z,s,pad=0) {
  return Math.abs(x-s.x)<s.w*.5+pad && Math.abs(z-s.z)<s.d*.5+pad
}
