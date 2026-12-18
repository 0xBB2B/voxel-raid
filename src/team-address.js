// 游戏页与对战服务可位于不同站点，邀请里只包含服务地址和房间号。
export function serverAddress(input,secure=false){
  if(typeof input!=='string'||!input.trim()||input.length>512)return ''
  const value=input.trim()
  try{
    const url=new URL(value.includes('://')?value:'https://'+value)
    if(!['http:','https:','ws:','wss:'].includes(url.protocol)||url.username||url.password||url.hash||url.search)return ''
    const tls=url.protocol==='https:'||url.protocol==='wss:'
    if(secure&&!tls)return ''
    const base=url.pathname.replace(/\/+$|\/ws\/?$/g,'')
    return (tls?'https://':'http://')+url.host+base
  }catch{return ''}
}
export function socketAddress(address){
  return address.replace(/^http/,'ws')+'/ws'
}
export function invitationURL(page,address,code){
  const url=new URL(page)
  if(url.protocol==='file:')return invitationURL(address+'/',address,code)
  url.search=''
  url.hash=new URLSearchParams({room:code,server:address}).toString()
  return url.href
}
export function readInvitation(page){
  const url=new URL(page)
  const params=new URLSearchParams(url.hash.slice(1))
  const code=params.get('room')
  const address=serverAddress(params.get('server'),url.protocol==='https:')
  if(address&&/^\d{6}$/.test(code))return {address,code}
}
