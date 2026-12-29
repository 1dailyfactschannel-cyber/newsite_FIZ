import { boundedRequest, secureResponse } from "./request-security";
import handler from "vinext/server/fetch-handler";
import { runQueueTick } from "../apps/core-api/application/queue-tick";
import { readWorkspace, trySaveWorkspace } from "../apps/core-api/infrastructure/repository";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const worker = {
  async scheduled(event: ScheduledController) {
    // Cloudflare invokes this entry point independently of browser traffic.
    const result = await runQueueTick({ read: readWorkspace, compareAndSave: trySaveWorkspace });
    console.info("poscore.queue.tick", { scheduledAt: new Date(event.scheduledTime).toISOString(), ...result });
  },
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const bounded = await boundedRequest(request);
    const response =
      bounded instanceof Response
        ? bounded
        : await runWithConnectorBinding(binding, () => handler.fetch(bounded, env, ctx));
    return secureResponse(response, request);
  },
};

export default worker;
