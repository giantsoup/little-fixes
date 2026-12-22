// Soft rain heard through glass. Keep the short background loop separate
// from identifiable drips so there is no repeating drip rhythm.
export const rate = 24000;
export const benchLevel = 0.55;

export function drizzle(samples: Float32Array, random = Math.random) {
  let low = 0,
    mid = 0,
    soft = 0;
  const edge = rate * 0.04;
  // Crossfade the end of the noise into the start without a periodic dip.
  for (let i = 0; i < samples.length + edge; i++) {
    const noise = random() * 2 - 1;
    low += 0.06 * (noise - low);
    mid += 0.39 * (noise - mid);
    soft += 0.53 * (mid - low - soft);
    if (i < samples.length) samples[i] = soft * 0.0055;
    else {
      const j = i - samples.length,
        a = ((Math.PI / 2) * j) / edge;
      samples[j] = samples[j] * Math.sin(a) + soft * 0.0055 * Math.cos(a);
    }
  }
  // Small impacts of different lengths on the pane.
  for (let start = 0; start < samples.length;) {
    const decay = (0.004 + random() * 0.013) * rate;
    const level = 0.0006 + random() ** 2 * 0.0022;
    const end = start + Math.ceil(decay * 5);
    let tap = 0;
    for (let i = start; i < end; i++) {
      tap += 0.63 * (random() * 2 - 1 - tap);
      const age = i - start;
      samples[i % samples.length] +=
        tap * level * Math.min(1, age / 28) * Math.exp(-age / decay);
    }
    start += Math.ceil(rate * (0.15 + 0.2 * random()));
  }
}

export function droplet(samples: Float32Array, random = Math.random) {
  // A soft splash followed by the brief rising resonance of a water bubble.
  const pitch = 540 + 720 * random();
  const level = 0.001 + 0.001 * random();
  const decay = 0.014 + random() * 0.014;
  let phase = 0,
    tap = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    phase += ((2 * Math.PI * pitch) / rate) * (1 - 0.36 * Math.exp(-t / 0.009));
    tap += 0.54 * (random() * 2 - 1 - tap);
    const splash = tap * 1.6 * Math.exp(-t / 0.009);
    const ring =
      (Math.sin(phase) + 0.18 * Math.sin(phase * 2.27)) * Math.exp(-t / decay);
    samples[i] = level * Math.min(1, t / 0.002) * (splash + ring);
  }
}

export function startRain(audio: AudioContext) {
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.connect(audio.destination);
  const bed = audio.createBufferSource();
  bed.buffer = audio.createBuffer(2, rate * 8, rate);
  for (let channel = 0; channel < 2; channel++)
    drizzle(bed.buffer.getChannelData(channel));
  bed.loop = true;
  bed.connect(volume);
  bed.start();

  let drop: AudioBufferSourceNode,
    stopped = false;
  function nextDrop(delay: number) {
    drop = audio.createBufferSource();
    drop.buffer = audio.createBuffer(1, rate * 0.22, rate);
    droplet(drop.buffer.getChannelData(0));
    const pan = audio.createStereoPanner();
    pan.pan.value = Math.random() * 1.1 - 0.55;
    drop.connect(pan).connect(volume);
    drop.onended = () => {
      pan.disconnect();
      if (!stopped) nextDrop(2.1 + Math.random() * 3.5);
    };
    drop.start(audio.currentTime + delay);
  }
  nextDrop(1 + Math.random() * 1.5);

  let previous: boolean | undefined;
  return {
    perspective(shelf: boolean) {
      if (previous === shelf) return;
      previous = shelf;
      // A smooth change of distance over the camera's 1.15-second glide.
      volume.gain.setTargetAtTime(
        shelf ? 1 : benchLevel,
        audio.currentTime,
        0.32,
      );
    },
    stop() {
      stopped = true;
      const now = audio.currentTime;
      volume.gain.setTargetAtTime(0, now, 0.008);
      bed.onended = () => volume.disconnect();
      bed.stop(now + 0.05);
      drop.stop(now + 0.05);
    },
  };
}
