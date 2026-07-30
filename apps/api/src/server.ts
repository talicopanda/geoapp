import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import { devicePushRegistrationEndpoint } from "@geoapp/contracts";
import { getTodayDailyPlayPacket } from "./dailyPuzzleApi";
import { InMemoryDevicePushRegistrationRepository, registerDevicePushToken } from "./pushRegistrationApi";

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "0.0.0.0";
const pushRegistrationRepository = new InMemoryDevicePushRegistrationRepository();

const server = createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    sendJson(response, {});
    return;
  }

  if (request.url === "/api/daily-puzzle/today") {
    try {
      sendJson(response, getTodayDailyPlayPacket());
    } catch (error) {
      sendJson(response, { error: error instanceof Error ? error.message : "Unable to load today's Daily Puzzle." }, 503);
    }
    return;
  }

  if (request.url === devicePushRegistrationEndpoint && request.method === "POST") {
    try {
      const payload = await readJsonBody(request);
      sendJson(
        response,
        await registerDevicePushToken({
          payload,
          repository: pushRegistrationRepository
        }),
        201
      );
    } catch (error) {
      sendJson(response, { error: error instanceof Error ? error.message : "Unable to register device." }, 400);
    }
    return;
  }

  sendJson(response, { error: "Not found" }, 404);
});

server.listen(port, host, () => {
  console.log(`Geoapp API listening on http://${host}:${port}`);
});

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request: NodeJS.ReadableStream): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks).toString("utf8");
  if (body.trim().length === 0) return {};
  return JSON.parse(body);
}
