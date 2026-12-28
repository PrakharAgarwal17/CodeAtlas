import prisma from "../config/prisma.js"
import axios from "axios"
import redis from "../config/Redis.js"
import { Request,Response } from "express"

export async function fetchRepoContent(req:Request,res:Response){
    try{
        const userId=req.userId

        if(!userId){
            return res.status(401).json({msg:"Unauthorized User"})
        }

        const {owner,repo,path=""}=req.query


        if (!owner || !repo) {
            return res.status(400).json({ msg: "Missing required fields" });
        }

        const getUserDetails=await prisma.githubAccount.findUnique({
            where:{
                userId
            },
            select:{
                AccessToken:true
            }
        })

        if(!getUserDetails?.AccessToken){
            return res.status(401).json({msg:"Requires login with Github Account"})
        }

        if(redis){
            const findInRedis=await redis?.get(`RepoContent:userId:${userId}-owner:${owner}-repo:${repo}-path:${path}`)
            
            if(findInRedis){
                return res.status(200).json({msg:"Success" , repoContent:JSON.parse(findInRedis)})
            }
        }

        const repoContent=await axios.get(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`,{
            headers:{
                Authorization:`Bearer ${getUserDetails.AccessToken}`
            }
        })

        if(repoContent.data.length===0){
            return res.status(200).json({repoData: [],msg: "No repositories found"})
        }

        if(redis){
            await redis?.set(`RepoContent:userId:${userId}-owner:${owner}-repo:${repo}-path:${path}`,JSON.stringify(repoContent.data),"EX",5*60)
        }

        return res.status(200).json({msg:"Success" , repoContent:repoContent})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export async function fetchFileContent(req:Request,res:Response){
    try{
        const userId=req.userId
        if(!userId){
            return res.status(401).json({msg:"Unauthorized User"})
        }

        const {owner,repo,path="",ref="main"}=req.query

        if (!owner || !repo || !path) {
            return res.status(400).json({ msg: "Missing required fields" });
        }

        const githubAuth=await prisma.githubAccount.findUnique({
            where:{
                userId
            },
            select:{
                AccessToken:true
            }
        })

        if(!githubAuth?.AccessToken){
            return res.status(401).json({msg:"Requires login with Github Account"})
        }

        if(redis){
            const RedisfileData=await redis?.get(`FileContent:userId:${userId}-owner:${owner}-repo:${repo}-path:${path}-ref:${ref}`)
            if(RedisfileData){
                return res.status(200).json({msg:"Success" , content:JSON.parse(RedisfileData)})
            }
        }

        const fileContent=await axios.get(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`,{
            headers:{
                Authorization:`Bearer ${githubAuth?.AccessToken}`
            },
            params: { ref },
            timeout: 15000
        })

        if(fileContent.data.type!=="file"){
            return res.status(400).json({msg:"Requested path is not a file"})
        }

        if(redis){
            await redis?.set(`FileContent:userId:${userId}-owner:${owner}-repo:${repo}-path:${path}-ref:${ref}`,JSON.stringify(fileContent.data),"EX",5*60)
        }

        const decodedContent=Buffer.from(
            fileContent.data.content,"base64"
        ).toString("utf-8")

        return res.status(200).json({msg:"Success",content:decodedContent})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}

export async function getAllRepo(req:Request,res:Response){
    try{
        const userId=req.userId

        const page=Math.max(1,Number(req.query.page)||1)

        const getUserInfo=await prisma.githubAccount.findUnique({
            where:{
                userId
            },
            select:{
                AccessToken:true
            }
        })

        if(!getUserInfo?.AccessToken){
            return res.status(401).json({msg:"Requires login with Github Account"})
        }

        if(redis){
            const allRepo=await redis?.get(`AllRepo:userId:${userId}-page:${page}`)
            if(allRepo){
                return res.status(200).json({msg:"Success" ,repoData:JSON.parse(allRepo)})
            }
        }

        const getRepo=await axios.get(`https://api.github.com/user/repos`,{
            headers:{
                Authorization: `Bearer ${getUserInfo.AccessToken}`
            },
            params:{
                type:"all",
                sort: "updated",
                per_page: 20,
                page: page
            }
        })

        if(getRepo.data.length===0){
            return res.status(404).json({msg:"Didnt find any repo"})
        }

        if(redis){
            await redis?.set(`AllRepo:userId:${userId}-page:${page}`,JSON.stringify(getRepo.data),"EX",5*60)
        }

        return res.status(200).json({repoData:getRepo.data})

    }catch(err){
        console.log(err)
        return res.status(500).json({msg:"Something went wrong"})
    }
}
