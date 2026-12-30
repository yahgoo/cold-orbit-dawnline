# Cold Orbit Dawnline

Run an orbital data centre for three minutes. Every compute job earns money and makes heat. In a vacuum, your radiators have to shed that heat as infrared light. How much work can you finish before the orbit ends?

Cold Orbit Dawnline was built for YC and OpenAI’s **12 Days of Astra**.

## How to play

- Keep the core above **0°C** and below **60°C**. Drag the wheel left to reduce solar heating or right to warm up.
- **Accept** adds heat immediately and pays when the job finishes. **Decline** costs nothing.
- Watch for eclipse, solar flares, traffic surges and coolant leaks. In eclipse the wheel can’t catch sunlight, so a job can help keep the coolant liquid.
- Everyone gets the same schedule each UTC day. Restart to try a different strategy.

## Run locally

Use Node.js 24 or later, npm and a WebGL 2 browser.

```sh
npm ci
npm test
npm run build
npm run db:local
npm start
```

Confirm the local migration when prompted, then open [the game](http://127.0.0.1:4178/). The leaderboard starts empty. Local play needs no Cloudflare account.

## How it works

JavaScript, Three.js and GLSL render the station and Earth. Turn sharply and watch the cyan curtain bend. Droplets already in flight keep their launch velocity while the nozzles rotate. Web Audio turns temperature into pitch.

The browser and Cloudflare Worker run the same simulation at 60 ticks per second. Compute, absorbed sunlight and Earth’s infrared radiation warm the core. The radiators emit **P = εσAT⁴**, with temperature in kelvin. The model treats the station as one thermal mass and compresses an orbit into three minutes.

The Worker replays submitted inputs before saving a score to D1. Wrangler runs the Worker and database locally. esbuild bundles the game.

## Credits and license

The original code is [MIT licensed](LICENSE). See [Earth imagery credits](src/maps/credits.txt) for NASA sources and processing notes. Third-party imagery, fonts and libraries retain their own terms.
