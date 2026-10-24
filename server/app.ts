import express from "express"
import dotenv from "dotenv"
dotenv.config()
import connectDB from "./config/connectDB.js"
import cookieParser from "cookie-parser"
import authRoutes from "./route/authRoutes.js"

const app=express()

connectDB()

app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(cookieParser())

app.use("/api/auth",authRoutes)

app.listen(5000,()=>{
    console.log("Working Server")
})