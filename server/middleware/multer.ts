import multer from "multer"

const upload=multer({
    storage:multer.memoryStorage(),
    limits:{
        fileSize:5242880 
    }
})

export default upload