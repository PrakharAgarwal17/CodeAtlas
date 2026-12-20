import dotenv from "dotenv"
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import prisma from "./prisma.js";
import z from "zod"
import "./githubIntegration.js";  

dotenv.config()

const EmailEntered=z.email()

passport.use("google",new GoogleStrategy({
    clientID:process.env.CLIENT_ID!,
    clientSecret:process.env.CLIENT_SECRET!,
    callbackURL: process.env.CALLBACKURL,
}, async (accessToken,refreshToken,profile,done) => {
    try{

        const result=EmailEntered.safeParse(profile.emails?.[0]?.value)

        if(!result.success){
            throw new Error("Email type was Incorrect")
        }

        const email=result.data

        const existingOAuthAccount = await prisma.oAuthAccount.findUnique({
            where: {
                provider_providerUserId: {
                    provider: "google",
                    providerUserId: profile.id,
                },
            },
            include: {
                user: true,
            }
        });

        if (existingOAuthAccount) {
            return done(null, existingOAuthAccount.user);
        }

        let user = await prisma.user.findUnique({
            where:{
                email:email
            }
        })
        
        if(user){
            return done(new Error("An account with this email already exists. Sign in using your existing method first."),false)
        }
        
            user=await prisma.user.create({
              data:{
                email:email,
                isVerified:true,
                Oauthaccount:{
                    create:{
                        provider:"google",
                        providerUserId: profile.id,
                    }
                }
              },
              include:{
                Oauthaccount:true
              }
            })
        
        return done(null, user);

    }catch(err){
        return done(err as Error,false)
    }
}))

export default passport