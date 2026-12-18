import test from 'node:test'
import assert from 'node:assert/strict'
import { invitationURL, readInvitation, serverAddress, socketAddress } from '../src/team-address.js'

test('公网联机支持 HTTPS、端口和反向代理路径，安全页面拒绝明文连接',()=>{
  assert.equal(serverAddress('  raid.example:8443/game/ '),'https://raid.example:8443/game')
  assert.equal(serverAddress('wss://raid.example/game/ws/'),'https://raid.example/game')
  assert.equal(socketAddress(serverAddress('ws://127.0.0.1:2567/ws')),'ws://127.0.0.1:2567/ws')
  assert.equal(socketAddress(serverAddress('raid.example')),'wss://raid.example/ws')
  for(const input of ['','file:///tmp/save','http://example.org','ws://example.org','https://a:b@example.org','https://example.org?q=a','https://example.org#token']){
    assert.equal(serverAddress(input,true),'')
  }
})
test('分享链接只包含地址和房间号，打开本地文件时链接指向服务器提供的游戏页',()=>{
  const address='https://game.example:2567',code='132567'
  const shared=invitationURL('https://play.example/raid/?x=1#token=old',address,code)
  assert.equal(new URL(shared).search,'')
  assert.deepEqual(readInvitation(shared),{address,code})
  assert.deepEqual([...new URLSearchParams(new URL(shared).hash.slice(1)).keys()],['room','server'])
  assert.equal(invitationURL('file:///path/index.html',address,code),invitationURL(address+'/',address,code))
  assert.equal(readInvitation(shared.replace(code,'abc123')),undefined)
  assert.equal(readInvitation(invitationURL('https://play.example','http://insecure.example',code)),undefined)
})
