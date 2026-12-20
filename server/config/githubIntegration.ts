import passport from "passport";
import { Strategy as GithubStrategy , type Profile} from "passport-github2";
import type { VerifyCallback } from "passport-oauth2";
import dotenv from "dotenv"
import prisma from "./prisma.js";
import { Request } from "express";

dotenv.config()

passport.use("github",new GithubStrategy({
    clientID:process.env.GITHUB_CLIENT_ID!,
    clientSecret:process.env.GITHUB_CLIENT_SECRET!,
    callbackURL:process.env.GITHUB_CALLBACK_URL!,
    scope: ["read:user", "user:email", "repo"],
    passReqToCallback:true
},async (req:Request,accessToken:string,refreshToken:string,profile:Profile,done:VerifyCallback)=>{
    try{

        const userId = req.userId;

        let user=await prisma.user.findUnique({
            where:{
                id:userId
            },
        })

        if(!user){
            return done(null,false)
        }

        const updateGithub=await prisma.githubAccount.upsert({
            where:{
                userId:user.id
            },
            update:{
                userName: profile.username,
                userAvatar: profile.photos?.[0]?.value,
                githubUrl: profile.profileUrl,
                AccessToken: accessToken,
                RefreshToken: refreshToken || null,  
            },
            create:{
                userId: user.id,
                userName: profile.username,
                userAvatar: profile.photos?.[0]?.value,
                githubUrl: profile.profileUrl,
                AccessToken: accessToken,
                RefreshToken: refreshToken || null,
            }
        })

        return done(null,user)

    }catch(err){
        return done(err as Error,false)
    }
}))

export default passport