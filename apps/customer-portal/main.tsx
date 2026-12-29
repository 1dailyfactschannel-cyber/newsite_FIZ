import CustomerPortal from "./index";
import { mountPortal } from "../../packages/api-client/portal-entry";
mountPortal("customer", user => <CustomerPortal initialCustomer={user.email} initialOrder={new URLSearchParams(location.search).get("order") || undefined}/>);
