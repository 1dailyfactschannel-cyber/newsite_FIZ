import Admin from "./index";
import { mountPortal } from "../../packages/api-client/portal-entry";
mountPortal("admin", () => <Admin/>);
