import prisma from "./prisma.js"

const connectDB=async ()=>{
    try{
        await prisma.$connect()
        console.log("DB connected successfully")
    }catch(err){
        console.log(err)
        process.exit(1)
    }
}

export default connectDB