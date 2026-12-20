import express from "express"
import { fetchFileContent , fetchRepoContent , getAllRepo } from "../controller/repository.js"
import isloggedIn from "../middleware/isloggedIn.js"

const router=express.Router()

router.get("/fetchFileContent",isloggedIn,fetchFileContent)
router.get("/fetchRepoContent",isloggedIn,fetchRepoContent)
router.get("/getAllRepo",isloggedIn,getAllRepo)

export default router