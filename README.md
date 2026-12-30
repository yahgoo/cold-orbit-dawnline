# Cold Orbit Dawnline

Run an orbital data centre for three minutes. Every compute job earns money and makes heat. In a vacuum, your radiators have to shed that heat as infrared light. How much work can you finish before the orbit ends?

Cold Orbit Dawnline was built for YC and OpenAI’s **12 Days of Astra**.

[Demo video](https://youtu.be/EmjntI4w02w) — 86-second submission demo with gameplay, Kokoro narration and the tech stack card.

## Play on your phone

<a href="https://cold-orbit-dawnline.sandy-candy-8630.chatgpt.site/"><img src="docs/qr-play.png" width="235" height="235" alt="Scan to play Cold Orbit Dawnline"></a>

<https://cold-orbit-dawnline.sandy-candy-8630.chatgpt.site/>

<p align="center">
  <img src="docs/shot-play.png" width="32%" alt="The coolant droplet curtain bends mid-turn above Earth">
  <img src="docs/shot-event.png" width="32%" alt="Radiators glow orange during a solar flare at 55.8°C">
  <img src="docs/shot-score.png" width="32%" alt="Orbit complete with $2,985 earned, a 58.2°C peak and Would rank #1">
</p>

## The game

Run an orbital data centre for 180 seconds in vacuum. Turn the radiator wheel to shed heat by radiation, accept or decline compute jobs for cash, and keep the core between 0°C and 60°C.

## How I made it

I built Cold Orbit Dawnline with GPT-6.3 Astra in Codex around a single-node thermal model stepped at 60 ticks/s. Each tick sums compute (14 kW for 45 s, then 19 kW, plus jobs), Earth IR (237 W/m², 0.25 view factor), and sunlight (1361 W/m², 0.32 absorptance), subtracts εσAT⁴ (ε=0.90, kelvin), and divides by 27 kJ/K capacity. Radiator angle (0°–90°) scales sunlight by sin(angle), eclipse zeroes it, and a coolant leak cuts area from 100 to 76.67 m² and capacity to 22.95 kJ/K. After 7 s notice, all four events act through those terms: eclipse, a 12 s 1.7× flare, a 21 s +6 kW surge with three 1.5× jobs, and a 22 s leak. Each UTC day seeds a 32-bit LCG from YYYYMMDD for one 13-job schedule. A Cloudflare Worker replays logged inputs before saving top-10 scores to D1. Portrait-first Three.js batches meshes, draws up to 3,120 ballistic droplets and Earth in single calls, lazy-loads ~698 KiB of maps, and degrades detail under load; 180 s iPhone 15 Pro Simulator Safari runs measured 59.9–60.0 FPS avg, 22.0–23.1 ms worst-1% mean, zero dips below 30 FPS, and 27.0–32.0 ms longest. Twenty-eight Node tests cover physics, droplets, orbit, and replay. Playtesting drove fixed solar arrays, first-play labels, wheel cues, lower opening loads, and non-autofocusing end cards.

### The physics

The radiator emits $Q_{\mathrm{emit}}$, where $A$ is active area in m², $T$ is temperature in kelvin, $\varepsilon = 0.90$ and $\sigma \approx 5.6704 \times 10^{-8}\ \mathrm{W/(m^2\cdot K^4)}$.

$$
Q_{\mathrm{emit}} = \varepsilon \sigma A T_n^4
$$

- **Compute** adds 14 kW for the first 45 s, then 19 kW, plus active job loads.
- **Sunlight** contributes $1361\ \mathrm{W/m^2} \times 0.32\ \text{absorptance} \times A\sin(\theta)$ in full sun, with radiator angle $\theta$ measured from edge-on.
- **Earth IR** contributes $237\ \mathrm{W/m^2} \times 0.25\ \text{view factor} \times \varepsilon A$.

The solver sums these inputs as $P_{\mathrm{in}}$ and advances at 60 ticks/s with a fixed step of $\Delta t = 1/60\ \mathrm{s}$. Each tick changes temperature by $\Delta T$ with nominal heat capacity $C = 27\ \mathrm{kJ/K}$.

$$
T_{n+1} = T_n + \frac{\Delta t}{C_n}
\left(P_{\mathrm{compute}} + P_{\mathrm{Sun}} + P_{\mathrm{Earth}} - Q_{\mathrm{emit}}\right)
$$

- Eclipse blocks direct sunlight, a flare multiplies solar flux by 1.7, a traffic surge adds 6 kW of compute load, and a coolant leak reduces active area and heat capacity.
- The Cloudflare Worker replays logged inputs and verifies the tick count, finish reason and score before saving the result to D1.

[Thermal model, daily schedule and replay verification](docs/THERMAL-MODEL.md)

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
