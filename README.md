# Twinwake

![Twinwake title screen](preview/title.jpg)

Two brothers wake as koi on the night the moon shatters. A thread of golden silk stretches between them. Take one end each, swim upriver and bring the six pieces home.

**[Download the standalone game](https://github.com/bmanzzs/twinwake/releases/latest/download/Twinwake.html)** · [Private releases](https://github.com/bmanzzs/twinwake/releases)

## Play together from different places

1. Save `Twinwake.html` and share that file with your partner. You can send it directly even if only one of you has access to this repository.
2. Both players open their copy in desktop Chrome or Edge. Use the same version. Open the actual file from disk, outside any archive or chat preview.
3. Player one selects **Host online** and shares the six-character room code. Player two selects **Join with code**. The dash in the code is optional.
4. The host selects a new voyage or a checkpoint. **Standard** starts you with six hearts. **Gentle** gives you more hearts, slower enemies and shorter guardian battles.

Allow about an hour for a first run. There are 18 crossings and six guardian fights. Automated pairs took about 45–47 minutes of active play. Reading, discussing upgrades and retrying crossings add time.

## The golden thread

- **Cut.** Move to opposite sides of a spirit. The thread damages everything it crosses. Each koi fires at nearby enemies automatically.
- **Deflect.** Sweep the thread through round pink pearls. Dodge pointed thorns. Dash within 0.36 seconds of each other to widen the thread and reflect thorns for a moment. The linked dash recharges in 4.2 seconds.
- **Reunite.** Charge the Twin Tide by fighting and finishing objectives. Swim together at 100% to heal and clear the water. Swim close to a fallen koi for about a second to revive them.
- **Pass.** In the flame relay, the named koi picks up the flame. Meet to hand it off, then bring it to the matching gate with the other koi.
- **Adapt.** Each koi chooses a blessing after a successful stage. Some gifts strengthen both ends of the thread. When a guardian raises its shield, cut its core with the thread or dash through it.

![A linked pair fights Admiral Claw](preview/guardian.jpg)

## Controls

| Mode | Movement | Dash | Blessings |
| --- | --- | --- | --- |
| Online or solo | WASD or arrows | Space or Enter | 1–3 or click |
| Couch, Ember | WASD | Space | 1–3 or click |
| Couch, Mist | Arrows | Enter | 7–9 or click |
| Controller | Left stick or D-pad | A / bottom face button | D-pad and A |

Press **Esc** or **Start** to pause. Either online player can pause and resume. In couch mode a single controller steers Mist alongside an Ember keyboard player. Two controllers also work. Solo mode supplies a companion. Couch and solo play work offline.

## Saving and reconnecting

The host's browser keeps one checkpoint at the start of each crossing or guardian fight. If you both fall, retry the stage with an extra heart each, up to three. You keep previous blessings. Finish choosing your gifts and wait for the next stage screen before closing the game.

Use the same browser profile and file location to continue. Private browsing, clearing site data or moving the file can make a local save unavailable. The last checkpoint remains available after the ending for a rematch.

Keep the host window open during an interruption. The game pauses and tries to reconnect. A guest who has closed the game can reopen it and rejoin with the same code. If the host closes the game, host a new room and choose **Continue**.

Online play uses public matchmaking services and a direct WebRTC connection when possible. If the routers block that, the game tries a public MQTT relay with room-code encryption. The relay can be slower. Share codes privately. Availability depends on those services and both networks. No account or server installation is needed to play.

## Build and test

Use Node.js 24. The build has no package dependencies. The template in `src` needs the build step. The output includes the renderer, art, score and networking in one HTML file.

```sh
node tools/build.mjs
node --test test/team.cjs
node test/campaign.cjs 122 delayed
node test/campaign.cjs 150 calm
```

The browser checks use separate temporary Chrome profiles. They default to Chrome's Windows install location. Set `CHROME` for another executable and `TWIN_SHOTS` for a screenshot directory. Online tests contact live matchmaking services.

```sh
node test/browser.mjs
node test/browser.mjs online
node test/browser.mjs online relay
node test/finish.mjs
```

The first three smoke tests exercise the UI and advance selected win and loss states to check transitions. The last one runs both koi through every objective in accelerated time in the actual HTML build.

## Production notes

The simulation runs at 60 fixed steps per second. The host resolves combat, objectives and rewards. The guest predicts movement and reconciles it against received poses. The connection layer was adapted from Hushabye Hollow. The browser test driver was adapted from the Zombies 'R' Us development tools.

The [art directory](art/prompts.md) documents the original Imagegen illustrations. Six original instrumental cues generated with Sound are embedded as MP3s. The game mixes them with short synthesized water, impact and interface effects.
