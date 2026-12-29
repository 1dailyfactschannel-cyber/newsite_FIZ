import ServicePortal from "./index";
import { mountPortal } from "../../packages/api-client/portal-entry";
mountPortal("service", () => <ServicePortal/>);
