import Router from "express";
import { LoginUser, LogOutUser, registerUser,RefreshAccessToken } from "../controllers/user.controller.js";
import upload from "../middlewares/multer.middleware.js";
import { verifyJWT } from "../middlewares/Auth.middleware.js";
const router= Router();

router.route("/register").post(
   upload.fields([
       {name:"avatar",maxCount:1},
       {name:"coverImage",maxCount:1}
    ]),
    registerUser
);

router.route("/login").post(LoginUser)

router.route("/logout").post(verifyJWT,LogOutUser)

router.route("/refresh-token").post(RefreshAccessToken);


export default router;