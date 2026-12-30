/**
 * Audio notification utility using the Web Audio API
 */

export function playCompletionChime(): void {
  if (typeof window === "undefined") return;

  try {
    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();

    // Filtro lowpass maestro para atenuar cualquier agudo residual
    const softFilter = ctx.createBiquadFilter();
    softFilter.type = "lowpass";
    softFilter.frequency.value = 3500;
    softFilter.Q.value = 0.7;
    softFilter.connect(ctx.destination);

    // Nota 1: C5 (523.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    const t1 = ctx.currentTime;
    osc1.frequency.setValueAtTime(523.25, t1);

    const dur1 = 0.35;
    const attack1 = 0.01;
    const release1 = 0.28;
    const vol1 = 0.22;
    const relStart1 = Math.max(t1 + attack1, t1 + dur1 - release1);

    gain1.gain.setValueAtTime(0.0001, t1);
    gain1.gain.exponentialRampToValueAtTime(vol1, t1 + attack1);
    gain1.gain.setValueAtTime(vol1, relStart1);
    gain1.gain.exponentialRampToValueAtTime(0.0001, t1 + dur1);

    osc1.connect(gain1);
    gain1.connect(softFilter);

    // Nota 2: E5 (659.25 Hz) - arranca 0.09s después
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    const t2 = ctx.currentTime + 0.09;
    osc2.frequency.setValueAtTime(659.25, t2);

    const dur2 = 0.5;
    const attack2 = 0.01;
    const release2 = 0.4;
    const vol2 = 0.22;
    const relStart2 = Math.max(t2 + attack2, t2 + dur2 - release2);

    gain2.gain.setValueAtTime(0.0001, t2);
    gain2.gain.exponentialRampToValueAtTime(vol2, t2 + attack2);
    gain2.gain.setValueAtTime(vol2, relStart2);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t2 + dur2);

    osc2.connect(gain2);
    gain2.connect(softFilter);

    osc1.start(t1);
    osc1.stop(t1 + dur1 + 0.08);
    osc2.start(t2);
    osc2.stop(t2 + dur2 + 0.08);

    setTimeout(() => {
      ctx.close().catch(() => { });
    }, 800);
  } catch (err) {
    console.warn("[Sound] Could not play notification chime:", err);
  }
}