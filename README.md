# Cold Orbit Dawnline

Run an orbital data centre for three minutes. Every compute job earns money and makes heat. In a vacuum, your radiators have to shed that heat as infrared light. How much work can you finish before the orbit ends?

Cold Orbit Dawnline was built for YC and OpenAI’s **12 Days of Astra**.

[Demo video](https://youtu.be/EmjntI4w02w) — 86-second submission demo with gameplay, Kokoro narration and the tech stack card.

[X post](https://x.com/kmsum/status/2138254346290905280) — launch post with a 13-second gameplay clip.

## Play on your phone

<a href="https://cold-orbit-dawnline.sandy-candy-8630.chatgpt.site/"><img src="docs/qr-play.png" width="235" height="235" alt="Scan to play Cold Orbit Dawnline"></a>

<https://cold-orbit-dawnline.sandy-candy-8630.chatgpt.site/>

## Screenshots

<p align="center">
  <img src="docs/shot-play.png" width="32%" alt="The coolant droplet curtain bends mid-turn above Earth">
  <img src="docs/shot-event.png" width="32%" alt="Radiators glow orange during a solar flare at 55.8°C">
  <img src="docs/shot-score.png" width="32%" alt="Orbit complete with $2,985 earned, a 58.2°C peak and Would rank #1">
</p>

## How I made it

I built Cold Orbit Dawnline with GPT-6.3 Astra in Codex around a single-node thermal model stepped at 60 ticks/s. A 32-bit LCG with the fixed seed 20261231 reproduces the same 13-job schedule on every run. A Cloudflare Worker replays logged inputs, checks the tick count, finish reason and score, then saves the verified score to D1 and returns the all-time top ten.

Portrait-first Three.js batches meshes, draws up to 3,120 ballistic droplets and Earth in single calls, lazy-loads ~698 KiB of maps, and degrades detail under load; 180 s iPhone 15 Pro Simulator Safari runs measured 59.9–60.0 FPS avg, 22.0–24.3 ms worst-1% mean, at most two frames below 30 FPS, and 27.0–35.0 ms longest. Twenty-nine Node tests cover physics, droplets, orbit, and replay. Playtesting drove fixed solar arrays, first-play labels, wheel cues, lower opening loads, and non-autofocusing end cards.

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

- Each event is announced 7 s ahead and acts only through those terms: an eclipse blocks direct sunlight, a 12 s flare multiplies solar flux by 1.7, a 21 s traffic surge adds 6 kW of compute load with three jobs paying 1.5×, and a 22 s coolant leak reduces active area and heat capacity.

[Thermal model, fixed schedule and replay verification](docs/THERMAL-MODEL.md)

## How to play

- Keep the core above **0°C** and below **60°C**. Drag the wheel left to reduce solar heating or right to warm up.
- **Accept** adds heat immediately and pays when the job finishes. **Decline** costs nothing.
- Watch for eclipse, solar flares, traffic surges and coolant leaks. In eclipse the wheel can’t catch sunlight, so a job can help keep the coolant liquid.
- The all-time leaderboard shows the score to beat. Press **Play** to start, even if scores are unavailable. Every run uses the same jobs and event timing. Restart to try a different strategy.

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

The browser and Cloudflare Worker run the same simulation. The model treats the station as one thermal mass and compresses an orbit into three minutes.

Wrangler runs the Worker and database locally. esbuild bundles the game.

## Credits and license

The original code is [MIT licensed](LICENSE). See [Earth imagery credits](src/maps/credits.txt) for NASA sources and processing notes. Third-party imagery, fonts and libraries retain their own terms.
