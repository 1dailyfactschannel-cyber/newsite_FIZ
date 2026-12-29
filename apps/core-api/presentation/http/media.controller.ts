import { Controller, Get, Post, Param, Req, Res, Module } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { FastifyRequest, FastifyReply } from "fastify";
import { execute } from "./execute";
import * as upload from "./media-upload";
import * as download from "./media-read";

@Controller("api")
@ApiTags("Media")
class MediaController {
  @Post("media")
  upload(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,upload.POST); }
  @Get("media/:id")
  download(@Req() req:FastifyRequest,@Res() res:FastifyReply,@Param("id") id:string) { return execute(req,res,r=>download.GET(r,id)); }
}
@Module({controllers:[MediaController]})
export class MediaModule {}
