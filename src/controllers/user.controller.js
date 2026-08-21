import apiError from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {User} from "../models/user.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { apiResponse } from "../utils/apiResponse.js";


const registerUser = asyncHandler(async (req, res) => {

    const { fullName, username, email, password } = req.body

    
    if ([fullName, username, email, password].some((feild) => feild?.trim  === "")) {
        throw new apiError(400, "All feilds are required")
    }
    const userExists = await User.findOne({
        $or:[
            {email},
            {username}
        ]
    })

    if(userExists){
        throw new apiError(409,"user already exits");
    }

    const avatarlocalpath = req.files?.avatar[0]?.path
    let  coverImageLocalPath 
    if (req.files?.coverImage && req.files?.coverImage[0]?.path) {
        coverImageLocalPath = req.files?.coverImage[0]?.path;
    }
    

    if(!avatarlocalpath){
        throw new apiError(400,"Avatar is required");
    }

    const avatar= await uploadOnCloudinary(avatarlocalpath);
    
    const coverImage = await uploadOnCloudinary(coverImageLocalPath);

    if(!avatar){
          throw new apiError(400,"Avatar is required");     
    }

    const user = await User.create({
        fullName,
        username: username.toLowerCase(),
        email,
        password,
        avatar: avatar.url,
        coverImage: coverImage?.url || ""
    })
    const userCreated = await User.findById(user._id).select("-password -refreshToken")

    if(!userCreated){
        throw new apiError(500,"something went wrong while registering user");

    }

   return  res.status(201).json(
        new apiResponse(200,"user registered successfully",userCreated),

    )

})
    

export {
    registerUser,
};