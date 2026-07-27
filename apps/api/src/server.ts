import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import { getTodayDailyPlayPacket } from "./dailyPuzzleApi";

const port = Number(process.env.PORT ?? 8787);

const server = createServer((request, response) => {
  if (request.url === "/api/daily-puzzle/today") {
    sendJson(response, getTodayDailyPlayPacket());
    return;
  }

  sendJson(response, { error: "Not found" }, 404);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Geoapp API listening on http://127.0.0.1:${port}`);
});

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(body));
}
