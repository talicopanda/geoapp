# Travle

A daily trip across borders. Travel from one country to another by land, naming each country on the way, then its flag and its capital.

Play it at [travle.scopinho.com](https://travle.scopinho.com). On a phone, choose **Add to Home Screen** to open it like an app.

There are three quick games for practice, each on its own page: [Flags](https://travle.scopinho.com/flags), [Capitals](https://travle.scopinho.com/capitals) and [Countries](https://travle.scopinho.com/countries). Each one can go on a home screen as its own app.

It's a static site with no server, accounts or tracking. Every route is built in, the device's date picks today's, and progress stays in the browser. GitHub Pages hosts the site, and logs visitors' IP addresses for security.

## Run it

Needs Node 22.12 or later.

```sh
npm install
npm run dev
```

If `npm install` fails with `Cannot read properties of null (reading 'edgesOut')`, that's a bug in npm 11.4. Use `npx npm@latest install`.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run preview` | Builds the site and serves the result |
| `npm run routes` | Shows the next 14 daily routes. [Also changes them](docs/routes.md) |
| `npm run data` | Rebuilds the country, map and flag files |

## Deploy

Merging to `main` tests, builds and publishes the site to GitHub Pages.

To move it to another address, change `base` in `vite.config.ts` if it will be in a subfolder, then change the custom domain in the repo's Pages settings, the DNS `CNAME` record, and `.env`.

## Learn more

- [docs/routes.md](docs/routes.md): change daily routes, add weeks, or correct a country
- [AGENTS.md](AGENTS.md): how the code fits together, and what to watch out for
- [CONTEXT.md](CONTEXT.md): what the game's terms mean
- [docs/adr](docs/adr): why things are the way they are

Map data is from Natural Earth, country data from [mledoze/countries](https://github.com/mledoze/countries) (ODbL), and flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
