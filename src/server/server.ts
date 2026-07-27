import { createServer } from "node:http";
import { getTodayDailyPuzzlePayload } from "./dailyPuzzleApi";

const port = Number(process.env.PORT ?? 8787);

const server = createServer((request, response) => {
  if (request.url === "/api/daily-puzzle/today" && request.method === "GET") {
    response.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    });
    response.end(JSON.stringify(getTodayDailyPuzzlePayload()));
    return;
  }

  response.writeHead(404, {
    "content-type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify({ error: "not_found" }));
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Geoapp API listening on http://127.0.0.1:${port}`);
});
