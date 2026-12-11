import {Redis} from 'ioredis'

let redis:Redis | null=null

const redisUrl=process.env.REDIS_URL

if(redisUrl){
    redis=new Redis(redisUrl)

    redis.on("connect",()=>{
        console.log("Redis connected successfully")
    })

    redis.on("error",(err)=>{
        console.log("Redis failed to connect : ",err)
    })
}else{
    console.log("Missing redis Url ")
}

export default redis