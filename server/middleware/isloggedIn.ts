import { Request,Response, NextFunction } from "express";
import jwt,{JwtPayload} from "jsonwebtoken";

interface AuthPayload extends JwtPayload{
    userId:string
}

export default function isloggedIn(req:Request,res:Response,next:NextFunction){
    try{
        const token=req.cookies.accessToken
        if(!token){
           return res.status(401).json({message:"Unauthorized User"})
        }

        const verifytoken=jwt.verify(token,process.env.ACCESS_SECRET_KEY) as AuthPayload
        if(!verifytoken){
            return res.status(401).json({message:"Unauthorized User"})
        }

        req.userId=verifytoken.userId
        next()
    }catch(err){
        console.log(err)
        return res.status(401).json({message:"Unauthorized User"})
    }
}