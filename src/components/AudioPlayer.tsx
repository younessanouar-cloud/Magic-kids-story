import React, { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Play, Pause, WifiOff } from 'lucide-react';
import { stopOfflineSpeech, speakOffline } from '../lib/offlineSpeech';
import { cn } from '../utils';

interface AudioPlayerProps {
  base64Data?: string | null;
  text?: string;
  language?: string;
  isOffline?: boolean;
  autoPlay?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ 
  base64Data, 
  text, 
  language = 'français', 
  isOffline = false, 
  autoPlay = true 
}) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);

  useEffect(() => {
    if (autoPlay) {
      if (!isOffline && base64Data) {
        playGeminiAudio();
      } else if (isOffline && text) {
        playOfflineAudio();
      }
    }
    return () => stopAudio();
  }, [base64Data, text, isOffline, autoPlay]);

  const playGeminiAudio = async () => {
    if (!base64Data) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const audioContext = audioContextRef.current;
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const binaryString = window.atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const byteCount = bytes.length - (bytes.length % 2);
      const int16Array = new Int16Array(bytes.buffer, 0, byteCount / 2);
      const float32Array = new Float32Array(int16Array.length);

      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      const audioBuffer = audioContext.createBuffer(1, float32Array.length, 24000);
      audioBuffer.getChannelData(0).set(float32Array);

      stopAudio();

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.onended = () => setIsPlaying(false);
      
      sourceNodeRef.current = source;
      source.start();
      setIsPlaying(true);
    } catch (error) {
      console.error("Gemini Audio Playback Error:", error);
    }
  };

  const playOfflineAudio = () => {
    if (!text) return;
    stopAudio();
    speakOffline(text, language, () => setIsPlaying(false));
    setIsPlaying(true);
  };

  const stopAudio = () => {
    if (isOffline) {
      stopOfflineSpeech();
    } else if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {}
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  };

  const handlePlayToggle = () => {
    if (isPlaying) {
      stopAudio();
    } else {
      if (isOffline) {
        playOfflineAudio();
      } else {
        playGeminiAudio();
      }
    }
  };

  return (
    <div className={cn(
      "flex items-center gap-4 p-4 rounded-2xl border-2 transition-colors",
      isOffline 
        ? "bg-amber-50 border-amber-200" 
        : "bg-brand-secondary/10 border-brand-secondary/20"
    )}>
      <button
        onClick={handlePlayToggle}
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-full text-white hover:scale-105 transition-transform shadow-lg",
          isOffline ? "bg-amber-400" : "bg-brand-secondary"
        )}
      >
        {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
      </button>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <p className={cn(
            "text-sm font-semibold",
            isOffline ? "text-amber-700" : "text-brand-secondary"
          )}>
            {isPlaying ? "Narration en cours..." : "Écouter l'histoire"}
          </p>
          {isOffline && <WifiOff className="w-3 h-3 text-amber-400" />}
        </div>
        <div className={cn(
          "h-1.5 w-full rounded-full mt-2 overflow-hidden",
          isOffline ? "bg-amber-100" : "bg-zinc-200"
        )}>
          {isPlaying && (
            <div className={cn(
              "h-full animate-[shimmer_2s_infinite]",
              isOffline ? "bg-amber-400" : "bg-brand-secondary"
            )} />
          )}
        </div>
      </div>
    </div>
  );
};
