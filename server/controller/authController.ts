import { Request,Response } from "express"
import {z} from "zod"
import prisma from "../config/prisma.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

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

type SignUpData=z.infer<typeof SignUpSchema>

export async function SignUp(req:Request,res:Response){
    try{
        const result=SignUpSchema.safeParse(req.body)

        if(!result.success){
            return res.status(400).json({msg:"Invalid Data entered"})
        }

        const {email,password}:SignUpData=result.data

        const searchUser=await prisma.user.findUnique({
            where:{
                email
            }
        })

        if(searchUser){
            return res.status(409).json({msg:"Email already exists"})
        }

        const hashedPassword=await bcrypt.hash(password,10)

        const createrUser= await prisma.user.create({
            data:{
                email,
                password:hashedPassword
            }
        })

        if(!createrUser){
            return res.status(400).json({msg:"Cant create User"})
        }

        return res.status(201).json({msg:"User created successfully"})
    }catch(err){
        console.log(err)
        res.status(500).json({msg:"Something went wrong"})
    }
}