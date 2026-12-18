import process from 'node:process'
import { dirname, join } from 'node:path'
import { gameServer } from './app.js'

const port=Number(process.env.PORT||2567)
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT 应在 1 至 65535 之间')
const database=process.env.DATABASE_PATH||'db/voxel-raid.sqlite'
const logDir=process.env.LOG_DIR||join(dirname(dirname(database)),'log')
const server=gameServer({database,logDir,maxRooms:Number(process.env.MAX_ROOMS||32)})
await server.listen(port,process.env.HOST||'0.0.0.0')
console.log('方块突围 · 联机服务已启动，端口 '+port)

const stop=()=>server.close()
process.once('SIGTERM',stop)
process.once('SIGINT',stop)
