import { handler } from "../netlify/functions/generate-quiz.mjs";
import { toVercelHandler } from "./_adapter.mjs";

export default toVercelHandler(handler);
