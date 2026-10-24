import express from "express"
import { SignUp , SignIn , VerifyOtp } from "../controller/authController.js"

const router=express.Router()

router.post("/signup",SignUp)
router.post("/signin",SignIn)
router.post("/verifyotp",VerifyOtp)

export default router