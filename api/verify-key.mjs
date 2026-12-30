import { handler } from "../netlify/functions/verify-key.mjs";
import { toVercelHandler } from "./_adapter.mjs";

export default toVercelHandler(handler);
