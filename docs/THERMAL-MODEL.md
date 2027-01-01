# Cold Orbit Dawnline thermal model

At launch the core warms at **0.484 °C/s**. Turn the radiator from 64° to 0° at the same temperature and the core cools at **0.966 °C/s**. The wheel changes how much sunlight the radiator intercepts. Its infrared emission depends on temperature and active area.

## Energy balance per tick

The [thermal solver](../src/physics.js) treats the computers, coolant and radiators as a single thermal mass. The [browser](../src/game.js) and [Cloudflare Worker](../worker/board.js) advance it at 60 ticks per simulated second, independent of the display refresh rate. A complete 180 s run takes 10,800 ticks.

At tick $n$, the solver evaluates all powers in watts at the current temperature and applies a forward Euler step.

$$
T_{n+1} = T_n + \frac{\Delta t}{C_n}
\left(P_{\mathrm{compute}} + P_{\mathrm{Sun}} + P_{\mathrm{Earth}} - Q_{\mathrm{emit}}\right)
$$

Here $\Delta t = 1/60\ \mathrm{s}$ and the nominal heat capacity is $C = 27{,}000\ \mathrm{J/K}$ (27 kJ/K). Net power times the step gives energy in joules. Dividing by heat capacity gives the temperature change in kelvin, numerically identical to the change in °C.

### Infrared emission

$$
Q_{\mathrm{emit}} = \varepsilon \sigma A T_n^4
$$

The Stefan–Boltzmann law uses **absolute temperature** $T_n = T_{\mathrm{°C}} + 273.15$ in kelvin. Emissivity $\varepsilon = 0.90$ and $\sigma \approx 5.6704 \times 10^{-8}\ \mathrm{W/(m^2\,K^4)}$. The solver retains $5.670374419 \times 10^{-8}$ for $\sigma$.

The nominal emitting area $A$ is 100 m². Solid fins supply 30 m² and the droplet curtain supplies 70 m². The solver uses that effective area regardless of how many droplets the device draws. Radiation is the only external heat loss in this vacuum model.

### Heat inputs

| Source | Power added to the core |
| --- | --- |
| Compute | 14 kW for the first 45 s, then 19 kW, plus the loads of all active jobs and any traffic surge. Each accepted job adds heat immediately and pays only on completion. |
| Direct sunlight | $P_{\mathrm{Sun}} = \alpha S A \sin(\theta)\,f\,m$ |
| Earth infrared | $P_{\mathrm{Earth}} = \varepsilon F I A$ |

Solar absorptance $\alpha = 0.32$ and incident flux $S = 1361\ \mathrm{W/m^2}$. The wheel measures $\theta$ from edge-on (0°, no direct absorption) to face-on (90°, maximum absorption). The [orbit model](../src/orbit.js) supplies the visible sunlight fraction $f$ from 0 to 1. The flare multiplier $m$ is normally 1.

Earth supplies $I = 237\ \mathrm{W/m^2}$ with a fixed view factor $F = 0.25$. The model uses the radiator's infrared emissivity as its infrared absorptance. At full area this adds 5,332.5 W, including during eclipse.

### Opening tick

At 34 °C (307.15 K), in full sunlight with no jobs, the radiator emits 45.421 kW. Holding that state fixed isolates the effect of the wheel.

| Wheel angle | Solar input | Net power | Temperature rate |
| --- | ---: | ---: | ---: |
| 64° at launch | 39.144 kW | +13.056 kW | +0.484 °C/s |
| 0° edge-on | 0 kW | −26.088 kW | −0.966 °C/s |

The first tick at 64° adds about 0.00806 °C. The solver checks the unrounded temperature after each step. Reaching 0 °C or 60 °C ends the run.

## How events change the balance

Each warning appears 7 s ahead. Events change the terms in the equation without applying a temperature jump.

| Event | Change to the model | Consequence for the player |
| --- | --- | --- |
| Eclipse, about 47.1–68.9 s into the run | The sunlight fraction fades through penumbra and reaches zero in full shadow. Earth IR continues. | In full shadow the wheel has no solar heating effect. A job can prevent freezing. |
| Solar flare, 12 s | The solar multiplier rises from 1 to 1.7. | Turning edge-on removes the extra solar load. |
| Traffic surge, 21 s | Compute rises by 6 kW even if every offer is declined. Three jobs offered 9 s apart pay 1.5× their usual rewards. | Overlapping jobs add their loads while they run, even after the surge ends. |
| Coolant leak, 22 s | One third of the liquid circuit goes offline. Active area falls to $30 + 70(2/3) \approx 76.67$ m² and heat capacity falls by 15% to 22.95 kJ/K. | Emission and both absorbed radiation terms shrink. The same net power changes temperature faster. |

## Fixed schedule and replay verification

The [scheduler](../src/daily.js) uses the fixed seed 20261231 to preserve the December 31, 2026 UTC schedule. A 32-bit linear congruential generator advances once per draw.

$$
x_{k+1} = (1664525\,x_k + 1013904223) \bmod 2^{32}
$$

The first three draws set the start times of the flare, surge and leak. Orbital geometry sets eclipse timing. Subsequent draws select jobs for the 13-offer schedule. Restarting on any date reproduces the schedule regardless of player choices.

The browser logs each changed wheel angle or decision as `[tick, angle in tenths of a degree, choice]`. The [Worker](../worker/board.js) rebuilds the fixed schedule, applies each input before its recorded tick and runs the same solver. It rejects invalid input order, out-of-range angles and decisions without an open offer.

A submission must consume the entire input log and reproduce the claimed tick count, finish reason and score. The Worker derives peak temperature from the replay, stores verified entries in D1 and returns the all-time top ten, including verified scores from earlier schedules. Tied runs share a rank. Replay checks that a run is possible under the game rules. The [replay tests](../test/daily.test.js) cover valid finishes and altered claims.

## Grounding

[Cold Orbit: Three Physically Grounded Visions](design-visions.pdf) is the design research behind Dawnline. Its *Terminator Spine* concept (pp. 6–8) inspired the rotating radiator and eclipse trade-off. The game compresses an orbit into 180 s, fixes Earth's view factor and models the speculative droplet curtain as an effective radiating area. The thermal limits and event magnitudes are gameplay parameters.
