/**
 * Pont unifié de synthèse vocale française :
 * - Dans l'APK Android : utilise NativeTtsPlugin (vrai TextToSpeech Android, voix Google HD naturelles, hors-ligne)
 * - Dans le navigateur / PWA : utilise window.speechSynthesis avec sélection de la meilleure voix française
 */

const VOICE_PREF_KEY = 'appli_familiale_tts_voice';

export function getSavedTtsVoiceName() {
  try {
    return window.localStorage?.getItem(VOICE_PREF_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedTtsVoiceName(name) {
  try {
    if (!name) {
      window.localStorage?.removeItem(VOICE_PREF_KEY);
    } else {
      window.localStorage?.setItem(VOICE_PREF_KEY, String(name));
    }
  } catch {
    // Ignore storage errors
  }
}

function getNativeTts() {
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins?.NativeTts || null;
}

export async function listAvailableFrenchVoices() {
  const nativeTts = getNativeTts();
  if (nativeTts && typeof nativeTts.listVoices === 'function') {
    try {
      const res = await nativeTts.listVoices();
      if (Array.isArray(res?.voices)) return res.voices;
    } catch {
      // Fallback web
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    let voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 350);
        window.speechSynthesis.onvoiceschanged = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      voices = window.speechSynthesis.getVoices() || [];
    }
    return voices
      .filter((v) => /^fr/i.test(v.lang || ''))
      .map((v, idx) => ({
        name: v.name,
        label: v.name || `Voix française #${idx + 1}`,
        gender: /thomas|henri|paul|mathieu|nicolas|male/i.test(v.name)
          ? 'male'
          : /amelie|audrey|celine|denise|julie|hortense|marie|female/i.test(v.name)
            ? 'female'
            : 'neutral',
        quality: /google|natural|neural|online/i.test(v.name) ? 450 : 300,
      }))
      .sort((a, b) => b.quality - a.quality);
  } catch {
    return [];
  }
}

export function stopFrenchSpeech() {
  const nativeTts = getNativeTts();
  if (nativeTts && typeof nativeTts.stop === 'function') {
    nativeTts.stop().catch(() => {});
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}

export function speakFrench(text, options = {}) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const voiceName = options.voiceName ?? getSavedTtsVoiceName();
  const preferGender = options.preferGender || '';
  const rate = typeof options.rate === 'number' ? options.rate : 0.96;
  const pitch = typeof options.pitch === 'number' ? options.pitch : 1.04;

  const nativeTts = getNativeTts();
  if (nativeTts && typeof nativeTts.speak === 'function') {
    nativeTts
      .speak({
        text: clean,
        voiceName: voiceName || '',
        preferGender,
        rate,
        pitch,
      })
      .catch(() => {});
    return;
  }

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'fr-FR';
    u.rate = rate;
    u.pitch = pitch;

    const voices = (window.speechSynthesis.getVoices() || []).filter((v) => /^fr/i.test(v.lang || ''));
    if (voices.length > 0) {
      let picked = null;
      if (voiceName && !preferGender) {
        picked = voices.find((v) => v.name === voiceName) || null;
      }
      if (!picked && preferGender) {
        const rx = preferGender === 'male'
          ? /thomas|henri|paul|mathieu|nicolas|male/i
          : /amelie|audrey|celine|denise|julie|hortense|marie|google français|female/i;
        picked = voices.find((v) => rx.test(v.name || '')) || null;
      }
      if (!picked && voiceName) {
        picked = voices.find((v) => v.name === voiceName) || null;
      }
      if (!picked) {
        picked =
          voices.find((v) => /google|natural|neural/i.test(v.name || '') && /fr[-_]fr/i.test(v.lang || '')) ||
          voices.find((v) => /fr[-_]fr/i.test(v.lang || '')) ||
          voices[0];
      }
      if (picked) u.voice = picked;
    }
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore
  }
}
