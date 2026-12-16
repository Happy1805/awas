// Builds openapi.json (served at /docs) from the routes in src/index.ts. Run again after you add routes: npm run docs
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../src/index.ts"), "utf8"), paths = {};
const re = /app\.(get|post|patch|put|delete)\("([^"]+)"\s*,\s*(auth\(([^)]*)\))?/g; let m;
while ((m = re.exec(src))) { const [, verb, route, authCall, roles] = m, p = route.replace(/:(\w+)/g, "{$1}"), r = (roles || "").replace(/["\s]/g, "");
  const op = { summary: `${verb.toUpperCase()} ${route}`, tags: [route.split("/")[1] || "root"], description: authCall ? `Allowed roles: ${r || "any logged-in user"}` : "Public", responses: { 200: { description: "OK" }, 400: { description: "Invalid input" }, 401: { description: "Login required" }, 403: { description: "Not allowed" }, 402: { description: "Society subscription ended" } } };
  if (authCall) op.security = [{ bearer: [] }]; const params = [...route.matchAll(/:(\w+)/g)].map(x => ({ name: x[1], in: "path", required: true, schema: { type: "string" } })); if (params.length) op.parameters = params;
  if (["post", "patch", "put"].includes(verb)) op.requestBody = { content: { "application/json": { schema: { type: "object" } } } };
  (paths[p] ||= {})[verb] = op; }
const doc = { openapi: "3.0.3", info: { title: "AwasConnect API", version: "1.0.0", description: "One REST API for the web portals and the mobile app. Log in at POST /auth/login, then click Authorize and paste the token. Request bodies are listed in src/index.ts (zod schemas)." },
  components: { securitySchemes: { bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } }, paths };
fs.writeFileSync(path.join(__dirname, "../openapi.json"), JSON.stringify(doc, null, 1)); console.log(Object.keys(paths).length, "paths written to openapi.json");
