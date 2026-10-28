import express from "express"
import { SignUp , SignIn , VerifyOtp, googleSuccess, googleFailure } from "../controller/authController.js"
import passport from "../config/Passport.js"

const router=express.Router()

router.post("/signup",SignUp)
router.post("/signin",SignIn)
router.post("/verifyotp",VerifyOtp)

router.get("/google",passport.authenticate("google",{scope:["profile","email"],session:false}))

router.get("/google/callback",passport.authenticate("google", {failureRedirect: "/api/auth/google/failure",session:false}),googleSuccess);

router.get("/google/failure",googleFailure)

export default router