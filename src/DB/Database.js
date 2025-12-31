import mongoose from 'mongoose';

export const ConnectDB = async()=>{
      try {
         if(!process.env.MONGODB_URI){
            throw new Error("MONGODB_URI is not defined in environment variables");
         }
         await mongoose.connect(`${process.env.MONGODB_URI}live-attendance-db`)
         console.log("Connected to DB");
      } catch (error) {
        console.log("Error connecting to DB", error);
        throw error;
      }
}