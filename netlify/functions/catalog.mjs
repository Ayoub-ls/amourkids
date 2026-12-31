import handler from "../../api/catalog.js";
import { adapt } from "../../server/netlify.js";
export default adapt(handler);
export const config = { path: "/api/catalog" };
