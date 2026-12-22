import type { State } from "../game";
import { startRain } from "./rain";

// HoliznaCC0, Ease into Night. The MP3 contains 48 bars plus a repeated
// second at each end. Loop inside the recording to skip codec padding.
const rate = 24000;
const period = Math.round((48 * 4 * 60 * rate) / 79) / rate;
// Join in the quiet decay before the downbeat, clear of decoder padding.
const loopStart = 0.86;
const levels = { off: 0, soft: 0.025, full: 0.055 };

async function soundtrack() {
  const res = await fetch(
    import.meta.env.BASE_URL + "detailed/ease-into-night.mp3",
  );
  if (!res.ok) throw Error("Missing music");
  // Decode at the file's native rate, keeping the stereo loop under 29 MB.
  const decoder = new OfflineAudioContext(2, 1, rate);
  const buffer = await decoder.decodeAudioData(await res.arrayBuffer());
  if (buffer.duration < loopStart + period) throw Error("Incomplete music");
  return buffer;
}

export function ambience() {
  let rain: ReturnType<typeof startRain> | undefined;
  let track: Promise<AudioBuffer> | undefined;
  let playback:
    | { source: AudioBufferSourceNode; gain: GainNode; started: number }
    | undefined;
  let level: State["music"] = "off",
    offset = 0;

  function pause() {
    level = "off";
    if (!playback) return;
    const { source, gain, started } = playback;
    const now = source.context.currentTime;
    offset = (offset + now - started) % period;
    gain.gain.setTargetAtTime(0, now, 0.008);
    source.onended = () => gain.disconnect();
    source.stop(now + 0.05);
    playback = undefined;
  }

  function stop() {
    rain?.stop();
    rain = undefined;
    pause();
  }

  return {
    stop,
    update(
      audio: AudioContext | undefined,
      s: Pick<State, "music" | "mute" | "shelf">,
      notify: (msg: string) => void,
    ) {
      if (!audio || s.mute) return stop();
      rain ??= startRain(audio);
      rain.perspective(s.shelf);
      if (level === s.music) return;
      if (s.music === "off") return pause();
      level = s.music;
      if (playback) {
        playback.gain.gain.setTargetAtTime(
          levels[level],
          audio.currentTime,
          0.15,
        );
        return;
      }
      track ??= soundtrack();
      track
        .then((buffer) => {
          if (level === "off" || playback) return;
          const source = audio.createBufferSource();
          const gain = audio.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.loopStart = loopStart;
          source.loopEnd = source.loopStart + period;
          gain.gain.value = 0;
          source.connect(gain).connect(audio.destination);
          const started = audio.currentTime;
          source.start(started, source.loopStart + offset);
          gain.gain.setTargetAtTime(levels[level], started, 0.38);
          playback = { source, gain, started };
        })
        .catch(() => {
          track = undefined;
          if (level !== "off")
            notify(
              "Music couldn’t load. Reconnect and switch music off and on to retry.",
            );
        });
    },
  };
}
