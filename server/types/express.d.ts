declare namespace Express {
    interface Request {
        userId: string;
    }
    
    interface User {
        id: string;
        email: string;
        isVerified: boolean;
        isOnBoarded: boolean;
    }
}