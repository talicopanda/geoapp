import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import { getTodayDailyPlayPacket } from "./dailyPuzzleApi";

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "0.0.0.0";

const server = createServer((request, response) => {
  if (request.url === "/api/daily-puzzle/today") {
    try {
      sendJson(response, getTodayDailyPlayPacket());
    } catch (error) {
      sendJson(response, { error: error instanceof Error ? error.message : "Unable to load today's Daily Puzzle." }, 503);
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
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(body));
}
