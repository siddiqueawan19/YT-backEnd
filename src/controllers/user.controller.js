import apiError from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { apiResponse } from "../utils/apiResponse.js";
import jwt from "jasonwebtoken"

const generateAccessAndRefeshToken = async (userId) => {
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;

        await user.save({ validateBeforeSave: false });
        return { accessToken, refreshToken }
    } catch (error) {
        console.log(error);
        throw new apiError(500, "something went wrong while generating access and refersh token");
    }


}

const registerUser = asyncHandler(async (req, res) => {

    const { fullName, username, email, password } = req.body


    if ([fullName, username, email, password].some((feild) => feild?.trim === "")) {
        throw new apiError(400, "All feilds are required")
    }
    const userExists = await User.findOne({
        $or: [
            { email },
            { username }
        ]
    })

    if (userExists) {
        throw new apiError(409, "user already exits");
    }

    const avatarlocalpath = req.files?.avatar[0]?.path
    let coverImageLocalPath
    if (req.files?.coverImage && req.files?.coverImage[0]?.path) {
        coverImageLocalPath = req.files?.coverImage[0]?.path;
    }


    if (!avatarlocalpath) {
        throw new apiError(400, "Avatar is required");
    }

    const avatar = await uploadOnCloudinary(avatarlocalpath);

    const coverImage = await uploadOnCloudinary(coverImageLocalPath);

    if (!avatar) {
        throw new apiError(400, "Avatar is required");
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

    if (!userCreated) {
        throw new apiError(500, "something went wrong while registering user");

    }

    return res.status(201).json(
        new apiResponse(200, "user registered successfully", userCreated),

    )

})

const LoginUser = asyncHandler(async (req, res) => {

    const { username, email, password } = req.body;

    if (!(email || username)) {
        throw new apiError(400, "email or username is required");
    }
    const user = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (!user) {
        throw new apiError(404, "user does not exist")
    }

    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
        throw new apiError(401, "invalid user credentials");
    }

    const { accessToken, refreshToken } = await generateAccessAndRefeshToken(user._id);
    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");

    const options = {
        httpOnly: true,
        secure: true,
    }

    return res.status(200)
        .cookie("refreshToken", refreshToken, options)
        .cookie("accessToken", accessToken, options)
        .json(
            new apiResponse(
                200,
                {
                    accessToken, refreshToken,
                    user: loggedInUser,

                },
                "user logged in successfully"
            )
        )
})


const LogOutUser = asyncHandler(async (req, res) => {

    await User.findByIdAndUpdate(
        req.user._id,
        {
            refreshToken: undefined,

        }


    )
    const options = {
        httpOnly: true,
        secure: true,
    }

    return res.status(200)
        .clearCookie("refreshToken", options)
        .clearCookie("accessToken", options)
        .json(
            new apiResponse(
                200,
                {},
                "user logged out successfully"
            )
        )

})


const RefreshAccessToken = asyncHandler(async (req, res) => {

    const IncomingToken = req.cookies?.refreshToken || req.body?.refreshToken

    if (!IncomingToken) {

        throw new apiError(401, "Unauthorized request - refresh token is required");
    }

    const decodedToken = jwt.verify(IncomingToken, process.env.REFRESH_TOKEN_SECRET);
    const user = await User.findById(decodedToken?._id);
    try {
        if (decodedToken !== user.refreshToken) {
            throw new apiError(401, "Unauthorized request - invalid refresh token");

        }

        const options = {
            httpOnly: true,
            secure: true,
        }

        const { accessToken, newrefreshToken } = await generateAccessAndRefeshToken(user._id);



        res.status(200)
            .cookie("refreshToken", newrefreshToken, options)
            .cookie("accessToken", accessToken, options)
            .json(
                new apiResponse(
                    200,
                    {
                        accessToken,
                        refreshToken: newrefreshToken,

                    }
                )
            )
    } catch (error) {
        throw new apiError(401, "unauthorized reques ", error.message);

    }



})


const ChangePassword = asyncHandler (async (req,res)=>{

   const  {oldPassword,newPassword} = req.body;

   const user = await User.findById(req.user?._id);

   const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

   if(!isPasswordCorrect){
    throw new apiError(401,"Incorrect password");

   }

   user.password= newPassword;
   await user.save({validateBeforeSave:false});

   return res.status(200)
   .json(
       new apiResponse(
           200,
           {},
           "password changed successfully"
       )
   )
   


})

const getCurrentUser = asyncHandler(async (req,res)=>{

  return res.status(200)
  .json(
    200,
    req.user
    ,"current user fetched successfully"
  )

    
})


const updateAccountDetails = asyncHandler(async(req,res)=>{
    const {fullName,email} = req.body;
    if(!fullName || ! email ){
        throw new apiError(400,"All feilds are required"); 
    }
        const user= User.findByIdAndUpdate(
            req.user?._id,
            {
                $set:{
                    fullName,
                    email  
                }
                },
            {new:true}
        ).select("-password")

        return res.status(200)
        .json(
            new apiResponse(
            200,
            user,
            "Accounts details updated successfully"
            )
        )
    })

    const updateUserAvatar = asyncHandler(async (req,res)=>{

        const avatarlocalpath =  req.file?.path;

        if (!avatarlocalpath){
            throw new apiError(
                401,
                "Avatar is missing"
            )
        }

        const avatar = await uploadOnCloudinary(avatarlocalpath)

        if (!avatar.url) {
            throw new apiError(401,
                "Error accured while uploading avatar on cloudinary"
            )
        }

      const user=  await User.findByIdAndUpdate(
            req.user._id,
            {
                $set:{
                    avatar:avatar.url
                }
            },
            {new:true}
        ).select("-password -refreshToken");

         return res.status(200)
            .json(
                new apiResponse(200,user,"avatar updated successfuly")
            )

    })


        const updateUserCoverImage = asyncHandler(async (req,res)=>{

        const CoverImagelocalpath =  req.file?.path;

        if (!CoverImagelocalpath){
            throw new apiError(
                401,
                "cover image is missing"
            )
        }

        const CoverImage = await uploadOnCloudinary(CoverImagelocalpath)

        if (!CoverImage.url) {
            throw new apiError(401,
                "Error accured while uploading cover image on cloudinary"
            )
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            {
                $set:{
                    coverImage:CoverImage.url
                }
            },
            {new:true}
        ).select("-password -refreshToken");

            return res.status(200)
            .json(
                new apiResponse(200,user,"cover image updated successfuly")
            )

    })


export {
    registerUser,
    LoginUser,
    LogOutUser,
    RefreshAccessToken,
    ChangePassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage

};