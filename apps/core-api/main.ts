import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { HealthModule } from "./presentation/http/health.controller";
import { WorkspaceModule } from "./presentation/http/workspace.controller";
import { IdentityModule } from "./presentation/http/identity.controller";
import { MediaModule } from "./presentation/http/media.controller";

@Module({ imports: [HealthModule, WorkspaceModule, IdentityModule, MediaModule] })
class CoreModule {}

export async function createCoreApp() {
  const adapter = new FastifyAdapter({bodyLimit: 6*1024*1024});
  const server = adapter.getInstance();
  // One bounded raw parser; Web Request handles JSON, URL-encoded and multipart data.
  server.removeAllContentTypeParsers();
  server.addContentTypeParser("*",{parseAs:"buffer"},(_request,body,done)=>done(null,body));
  const app = await NestFactory.create<NestFastifyApplication>(CoreModule,adapter,{bodyParser:false,logger:["error","warn","log"]});
  const document = SwaggerModule.createDocument(app,new DocumentBuilder().setTitle("POSCORE API").setVersion("1").build());
  server.get("/api/openapi.json", (_request,reply)=>reply.send(document));
  app.enableShutdownHooks();
  return app;
}
