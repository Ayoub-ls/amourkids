import handler from "../../api/orders.js";
import { adapt } from "../../server/netlify.js";
export default adapt(handler);
export const config = {
  path: "/api/orders",
  rateLimit: {
    action: "rate_limit",
    windowLimit: 15,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
