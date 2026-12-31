import handler from "../../api/admin-config.js";
import { adapt } from "../../server/netlify.js";
export default adapt(handler);
export const config = { path: "/api/admin-config" };
