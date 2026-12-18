import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { readProfile, settle } from '../src/progress.js'

export function playerId(secret){
  if(typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret))return
  return createHash('sha256').update(secret).digest('hex')
}

const normalize=value=>readProfile(JSON.stringify(value))

export function playerStore(file){
  if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS players(
      id TEXT PRIMARY KEY, revision INTEGER NOT NULL, profile TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS results(
      player TEXT NOT NULL, round TEXT NOT NULL, summary TEXT NOT NULL,
      finished_at INTEGER NOT NULL, PRIMARY KEY(player,round)
    );
  `)
  const load=db.prepare('SELECT profile,revision FROM players WHERE id=?')
  const save=db.prepare(`INSERT INTO players(id,revision,profile,updated_at) VALUES(?,?,?,unixepoch())
    ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,profile=excluded.profile,updated_at=excluded.updated_at`)
  const result=db.prepare('INSERT OR IGNORE INTO results(player,round,summary,finished_at) VALUES(?,?,?,unixepoch())')
  function write(account,profile){
    const revision=account.revision+1
    save.run(account.id,revision,JSON.stringify(profile))
    account.profile=profile
    account.revision=revision
  }
  return {
    // 离线游戏保存在浏览器。重新连接时，只有版本一致才接收离线进度。
    open(id,progress,revision){
      const row=load.get(id)
      const account={id,revision:row?.revision||0,profile:readProfile(row?.profile)}
      if(!row||revision===row.revision){
        const profile=normalize(progress)
        if(!row||row.profile!==JSON.stringify(profile))write(account,profile)
      }
      return account
    },
    update(account,progress){
      write(account,normalize(progress))
    },
    finish(seat,round){
      const account=seat.member.account
      const profile=structuredClone(account.profile)
      const summary=settle(profile,seat.raid,round)
      db.exec('BEGIN IMMEDIATE')
      try{
        if(result.run(account.id,round,JSON.stringify(summary)).changes)write(account,profile)
        db.exec('COMMIT')
      }catch(error){
        db.exec('ROLLBACK')
        throw error
      }
      return summary
    },
    close(){db.close()}
  }
}
