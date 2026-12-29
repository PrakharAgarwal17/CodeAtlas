import prisma from "../config/prisma.js"
import { Request, Response } from "express"
import z from "zod"
import redis from "../config/Redis.js"
import axios from "axios"
import ignore, { Ignore } from 'ignore'

const RepoInfo=z.object({
    owner:z.string().min(1,"Owner is Required"),
    repo:z.string().min(1,"Repository name is required"),
    branch:z.string().min(1,"Branch is required"),
    commitSha:z.string().optional()
})

type RepoInfoSchema=z.infer<typeof RepoInfo>

interface GitItem{
    path:string,
    mode:string,
    type:"blob" | "tree" | "commit",
    sha:"string"
}

interface GitTreeResponse{
    sha:string,
    url:string,
    tree:GitItem[]
}

const ignoredDirs = ["node_modules/",".git/",".idea/","__pycache__/","coverage/",".next/"]

const supportedExtensions = [".js",".jsx",".ts",".tsx"];

const ig=ignore()

export async function fetchFiles(req:Request<{},{},{},RepoInfoSchema>,res:Response){
    try{
        const userId=req.userId
        if(!userId){
            return res.status(401).json({msg:"Unauthorized User"})
        }

        const githubAuth=await prisma.githubAccount.findUnique({
            where:{
                id:userId
            },
            select:{
                AccessToken:true,
                
            }
        })

        if(!githubAuth?.AccessToken){
            return res.status(401).json({msg:"Kindly complete github oauth again"})
        }

        const result=RepoInfo.safeParse(req.query)
        if(!result.success){
            return res.status(400).json({msg:"Invalid data entered"})
        }

        const {owner,repo,branch,commitSha}:RepoInfoSchema=result.data
        if(redis){
            const cacheKey=await redis.get(`analysis:userId:${userId}-owner:${owner}-repo:${repo}-branch:${branch}-commitSha:${commitSha}`)
            if(cacheKey){
                return res.status(200).json({resp:JSON.parse(cacheKey)})
            }
        }

        const response=await axios.get<GitTreeResponse>(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,{
            headers:{
                Authorization:`Bearer ${githubAuth?.AccessToken}`
            }
        })

        if(!response){
            return res.status(404).json({msg:"There was an error while fetching repo data"})
        }

        const gitignore=response.data.tree.filter((file)=>
            file.type==="blob" && file.path.split('/').pop()===".gitignore"
        )

        const gitignoreContent=await Promise.all(gitignore.map(async (item)=>{
            const resp=await axios.get(`https://api.github.com/repos/${owner}/${repo}/contents/${item.path}`,{
                headers:{
                    Authorization:`Bearer ${githubAuth.AccessToken}`
                },
                params:{
                    ref:branch
                }
            })
            return Buffer.from(resp.data.content, "base64").toString("utf-8")
        }))

        ig.add(gitignoreContent)
        ig.add(ignoredDirs)

        const filteredFiles=[]
        
        for(const file of response.data.tree){
            if(file.type !=="blob") continue
            if(ig.ignores(file.path)) continue

            const isSupported=supportedExtensions.some((item)=> file.path.endsWith(item))

            if(!isSupported) continue

            filteredFiles.push(file)
        }

        response.data.tree.filter((item)=>{
            return item.type==="blob" && !ig.ignores(item.path)
        })

        if(redis){
            await redis.set(`analysis:userId:${userId}-owner:${owner}-repo:${repo}-branch:${branch}-commitSha:${commitSha}`,JSON.stringify(filteredFiles),"EX",2*60*60)
        }

        return res.status(200).json({resp:response})
    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}