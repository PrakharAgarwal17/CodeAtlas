import { Request,Response } from "express"
import {z} from "zod"
import prisma from "../config/prisma.js"
import bcrypt from "bcrypt"
import jwt , {JwtPayload}  from "jsonwebtoken"
import nodemailer from "nodemailer"

const SigningSchema=z.object({
    email:z.email(),
    password:z.string().min(8,"Password must be of minimum 8 characters").max(50,"Password should be less than 50 characters")
    .regex(/[a-z]/, "At least one lowercase letter required")
    .regex(/[A-Z]/, "At least one uppercase letter required")
    .regex(/[0-9]/, "At least one digit required")
    .regex(/[^a-zA-Z0-9]/, "At least one special character required"),
})

const SignUpSchema=SigningSchema.extend({
    confirmPassword:SigningSchema.shape.password
}).refine((data)=>data.password===data.confirmPassword , {
    message:"Password doesnt match",
    path:["confirmPassword"]
})

const VerifyOTPSchema=z.object({
    email:z.email(),
    otp:z.string().length(6).regex(/^\d+$/)
})

type SignUpData=z.infer<typeof SignUpSchema>
type SignInData=z.infer<typeof SigningSchema>
type VerifyOTPData=z.infer<typeof VerifyOTPSchema>

interface AuthPayload extends JwtPayload{
    userId:string
}

const OtpStorage=new Map()

export async function SignUp(req:Request<{},{},SignUpData>,res:Response):Promise<Response>{
    try{
        const result=SignUpSchema.safeParse(req.body)

        if(!result.success){
            return res.status(400).json({msg:"Invalid data entered"})
        }

        const {email,password}:SignUpData=result.data

        const searchUser=await prisma.user.findUnique({
            where:{
                email
            },
            select:{
                id:true,
                email:true,
                password:true
            }
        })

        if(searchUser){
            return res.status(409).json({msg:"Email already exists"})
        }

        const otp:string=String(Math.floor(100000 + Math.random() * 900000))

        const transporter=nodemailer.createTransport({
            service:"gmail",
            auth:{
                user:process.env.EMAIL,
                pass:process.env.PASSWORD
            }
        })

        await transporter.sendMail({
            from:process.env.EMAIL,
            to:email,
            subject:"Your OTP to signin to CodeAtlas",
            html: `
                <div style="
                font-family: Arial, sans-serif;
                background-color: #f4f6f8;
                padding: 20px;
                ">
                <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                    <td align="center">
                        <table width="400" cellpadding="0" cellspacing="0" style="
                        background: #ffffff;
                        border-radius: 8px;
                        padding: 20px;
                        ">
                        <tr>
                            <td style="text-align: center;">

                            <h2 style="
                                color: #333333;
                                margin-bottom: 10px;
                            ">
                                CodeAtlas
                            </h2>

                            <p style="
                                color: #555555;
                                font-size: 14px;
                            ">
                                Verify your email address using the OTP below.
                            </p>

                            <div style="
                                font-size: 28px;
                                font-weight: bold;
                                letter-spacing: 6px;
                                background: #f0f4ff;
                                padding: 12px 20px;
                                border-radius: 6px;
                                color: #1a73e8;
                                display: inline-block;
                                margin: 10px 0;
                            ">
                                ${otp}
                            </div>

                            <p style="
                                margin-top: 20px;
                                color: #777777;
                                font-size: 12px;
                            ">
                                This OTP is valid for 5 minutes.
                            </p>

                            <p style="
                                margin-top: 10px;
                                color: #999999;
                                font-size: 11px;
                            ">
                                For your security, please do not share this OTP with anyone.
                            </p>

                            <hr style="
                                border: none;
                                border-top: 1px solid #eeeeee;
                                margin: 20px 0;
                            " />

                            <p style="
                                color: #aaaaaa;
                                font-size: 11px;
                                margin-bottom: 0;
                            ">
                                If you didn't request this code, please ignore this email.
                            </p>

                            </td>
                        </tr>
                        </table>
                    </td>
                    </tr>
                </table>
                </div> `
        })

        const hashedPassword:string=await bcrypt.hash(password,10)

        OtpStorage.set(email,{
            email,
            otp,
            password:hashedPassword,
            expiresAt:Date.now()+5*60*1000
        })
        return res.status(201).json({msg:"Next Up Verify OTP"})
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export async function SignIn(req:Request<{},{},SignInData>,res:Response):Promise<Response> {
    try{
        const result=SigningSchema.safeParse(req.body)

        if(!result.success){
            return res.status(400).json({msg:"Invalid data entered"})
        }

        const {email,password}:SignInData=result.data

        const checkUser=await prisma.user.findUnique({
            where:{
                email
            }
        })

        if(!checkUser?.email || !checkUser.password){
            return res.status(409).json({msg:"There might be something wrong in either email or password"})
        }

        const checkPass= await bcrypt.compare(password,checkUser.password)

        if(!checkPass){
            return res.status(409).json({msg:"There might be something wrong in either email or password"})
        }

        const accessSecret=process.env.ACCESS_SECRET_KEY
        const refreshSecret=process.env.REFRESH_SECRET_KEY

        if(!accessSecret || !refreshSecret){
            throw new Error("Jwt Errors are missing")
        }

        const accessToken=jwt.sign({userId:checkUser.id},accessSecret,{expiresIn:"15m"})
        const refreshToken=jwt.sign({userId:checkUser.id},refreshSecret,{expiresIn:"7d"})

        res.cookie("accessToken",accessToken,{
            maxAge:15*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        res.cookie("refreshToken",refreshToken,{
            maxAge:7*24*60*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        return res.status(200).json({msg:"Successfully Authorized"})
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export async function VerifyOtp(req:Request<{},{},VerifyOTPData>,res:Response):Promise<Response>{
    try{
        const result=VerifyOTPSchema.safeParse(req.body)

        if(!result.success){
            return res.status(400).json({msg:"Invalid Data Inputs"})
        }

        const {email,otp}:VerifyOTPData=result.data

        const getData=OtpStorage.get(email)

        if(!getData){
            return res.status(400).json({msg:"Incorrect Email"})
        }

        if (Date.now() > getData.expiresAt) {
            OtpStorage.delete(email)
            return res.status(400).json({msg: "OTP expired"})
        }

        if(getData.otp!==otp){
            return res.status(400).json({msg:"Incorrect OTP"})
        }

        
        const createrUser= await prisma.user.create({
            data:{
                email:getData.email,
                password:getData.password
            }
        })
        
        if(!createrUser){
            return res.status(400).json({msg:"Cant create User"})
        }
        
        const accessSecret=process.env.ACCESS_SECRET_KEY
        const refreshSecret=process.env.REFRESH_SECRET_KEY
        
        if (!accessSecret || !refreshSecret) {
            throw new Error("JWT secrets are missing")
        }
        
        const accesstoken=jwt.sign({userId:createrUser.id},accessSecret,{expiresIn:"15m"})
        const refreshtoken=jwt.sign({userId:createrUser.id},refreshSecret,{expiresIn:"7d"})
        
        res.cookie("accessToken",accesstoken,{
            maxAge: 15*60*1000,
            sameSite:"lax",
            httpOnly:true
        })
        
        res.cookie("refreshToken",refreshtoken,{
            maxAge:7*24*60*60*1000,
            sameSite:"lax",
            httpOnly:true
        })
        
        OtpStorage.delete(email)

        return res.status(201).json({msg:"Account created Successfully"})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export function googleSuccess(req:Request,res:Response){
    try{
        const user=req.user
        if (!user) {
            return res.status(401).json({ msg: "User not found" });
        }

        const accessSecret=process.env.ACCESS_SECRET_KEY
        const refreshSecret=process.env.REFRESH_SECRET_KEY

        if(!accessSecret || !refreshSecret){
            throw new Error("There is a problem in loading keys")
        }
        const accessToken=jwt.sign({userId:user.id},accessSecret,{expiresIn:"15m"})
        const refreshToken=jwt.sign({userId:user.id},refreshSecret,{expiresIn:"7d"})

        res.cookie("accessToken",accessToken,{
            maxAge:15*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        res.cookie("refreshToken",refreshToken,{
            maxAge:7*24*60*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        return res.redirect(`${process.env.FRONTEND_URL}/githubOauth`)
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export async function googleFailure(req:Request,res:Response){
    try{

        return res.status(401).json({msg:"Google Authentication Failed"})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export function githubSuccess(req:Request,res:Response):Response{
    try{
        const user=req.user
        if(!user){
            return res.status(401).json({msg:"User not found"})
        }

        const accessSecret=process.env.ACCESS_SECRET_KEY
        const refreshSecret=process.env.REFRESH_SECRET_KEY

        if(!accessSecret || !refreshSecret){
            throw new Error("There is a problem in loading keys")
        }

        const accessToken=jwt.sign({userId:user.id},accessSecret,{expiresIn:"15m"})
        const refreshToken=jwt.sign({userId:user.id},refreshSecret,{expiresIn:"7d"})

        res.cookie("accessToken",accessToken,{
            maxAge:15*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        res.cookie("refreshToken",refreshToken,{
            maxAge:7*24*60*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        return res.status(200).json({msg:"Github Authentication Successful"})
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export function githubFailure(req:Request,res:Response):Response{
    try{

        return res.status(401).json({msg:"Github Authentication Failed"})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export function SignOut(req:Request,res:Response):Response{
    try{
        res.clearCookie("accessToken")

        res.clearCookie("refreshToken")

        return res.status(200).json({msg:"SignOut Successful"})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export function RefreshAccessToken(req:Request,res:Response):Response{
    try{
        const refreshSecret=process.env.REFRESH_SECRET_KEY
        const accessSecret=process.env.ACCESS_SECRET_KEY

        if(!accessSecret || !refreshSecret){
            throw new Error("Cant load JWT keys")
        }

        const token=req.cookies.refreshToken
        if(!token){
            return res.status(401).json({msg:"Kindly SignIn Again"})
        }

        const refreshToken=jwt.verify(token,refreshSecret) as AuthPayload

        const accessToken=jwt.sign({userId:refreshToken.userId},accessSecret,{expiresIn:"15m"})

        res.cookie("accessToken",accessToken,{
            maxAge:15*60*1000,
            sameSite:"lax",
            httpOnly:true
        })

        return res.status(200).json({msg:"Access token refreshed"})
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"There was a error in signing new accessToken"})
    }
}