
export const speakOffline = (text: string, language: string, onEnd?: () => void) => {
  if (!window.speechSynthesis) {
    console.error("Speech Synthesis not supported");
    return;
  }

  window.speechSynthesis.cancel();

  // Map language aliases to BCP 47 tags
  const langMap: Record<string, string> = {
    'français': 'fr-FR',
    'anglais': 'en-US',
    'arabe': 'ar-SA'
  };

  const bcp47 = langMap[language] || 'fr-FR';
  
  // Split text into meaningful chunks (by paragraphs or sentences) to avoid browser timeouts
  const chunks = text.split(/[.!?\n]+/).filter(line => line.trim().length > 0);
  let currentChunkIndex = 0;

  const speakNextChunk = () => {
    if (currentChunkIndex >= chunks.length) {
      if (onEnd) onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[currentChunkIndex]);
    utterance.lang = bcp47;
    utterance.rate = 0.85; // Relaxed pace for children
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.lang.startsWith(bcp47) && v.name.includes('Google'));
    if (preferredVoice) utterance.voice = preferredVoice;

    utterance.onend = () => {
      currentChunkIndex++;
      speakNextChunk();
    };

    utterance.onerror = (e) => {
      console.error("Speech error:", e);
      currentChunkIndex++;
      speakNextChunk();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakNextChunk();
};

export const stopOfflineSpeech = () => {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
};
