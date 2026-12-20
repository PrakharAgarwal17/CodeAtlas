import express from "express"
import dotenv from "dotenv"
dotenv.config()

import connectDB from "./config/connectDB.js"
import cookieParser from "cookie-parser"
import authRoutes from "./route/authRoutes.js"
import repoRoutes from "./route/repoRoutes.js"

const app=express()

connectDB()

app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(cookieParser())

app.use("/api/auth",authRoutes)
app.use("/api/repo",repoRoutes)

app.listen(3000,()=>{
    console.log("Working Server")
})