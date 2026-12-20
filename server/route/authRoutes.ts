import express from "express"
import { SignUp , SignIn , VerifyOtp, googleSuccess, googleFailure , githubSuccess , githubFailure , SignOut , RefreshAccessToken } from "../controller/authController.js"
import passport from "../config/Passport.js" 

const router=express.Router()

router.post("/signup",SignUp)
router.post("/signin",SignIn)
router.post("/verifyotp",VerifyOtp)
router.post("/signout",SignOut)
router.post("/refreshaccesstoken",RefreshAccessToken)

router.get("/google",passport.authenticate("google",{scope:["profile","email"],session:false}))
router.get("/google/callback",passport.authenticate("google", {failureRedirect: "/api/auth/google/failure",session:false}),googleSuccess);
router.get("/google/failure",googleFailure)

router.get("/github",passport.authenticate("github",{scope:["read:user", "user:email", "repo"],session:false}))
router.get("/github/callback",passport.authenticate("github",{failureRedirect:"/api/auth/github/failure",session:false}),githubSuccess)
router.get("/github/failure",githubFailure)

export default router