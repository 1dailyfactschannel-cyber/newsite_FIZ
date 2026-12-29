import { Controller, Get, Req, Res, Module } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyRequest, FastifyReply } from "fastify";
import { execute } from "./execute";
import * as health from "./health";

@Controller("api")
@ApiTags("Health")
class HealthController {
  @Get("health") @ApiOperation({summary:"Database readiness"})
  health(@Req() req:FastifyRequest,@Res() res:FastifyReply) { return execute(req,res,health.GET); }

}
@Module({controllers:[HealthController]})
export class HealthModule {}
