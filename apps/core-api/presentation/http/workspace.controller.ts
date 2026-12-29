import { Controller, Get, Post, Req, Res, Module } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyRequest, FastifyReply } from "fastify";
import { execute } from "./execute";
import * as core from "./core";

@Controller("api")
@ApiTags("Workspace")
class WorkspaceController {
  @Get("core") @ApiOperation({summary:"Authorized workspace or public catalog"})
  workspace(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,core.GET); }
  @Post("core") @ApiOperation({summary:"Validated business command"})
  command(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,core.POST); }

}
@Module({controllers:[WorkspaceController]})
export class WorkspaceModule {}
