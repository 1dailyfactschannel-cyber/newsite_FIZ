import { Controller, Get, Post, Req, Res, Module } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { FastifyRequest, FastifyReply } from "fastify";
import { execute } from "./execute";
import * as login from "./login";
import * as logout from "./logout";
import * as identity from "./identity";
import * as change from "./change-password";
import * as password from "./password";

@Controller("api")
@ApiTags("Identity")
class IdentityController {
  @Post("auth/login")
  login(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,login.POST); }
  @Post("auth/logout")
  logout(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,logout.POST); }
  @Get("auth/session")
  identity(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,identity.GET); }
  @Post("auth/change")
  change(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,change.POST); }
  @Get("password")
  passwordState(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,password.GET); }
  @Post("password")
  passwordCommand(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,password.POST); }

}
@Module({controllers:[IdentityController]})
export class IdentityModule {}
