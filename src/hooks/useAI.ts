
import { useState, useCallback } from 'react';
import { ai, MODELS } from '../lib/gemini';
import { Modality, ThinkingLevel } from '@google/genai';
import { OFFLINE_STORIES } from '../data/offlineStories';
import { speakOffline } from '../lib/offlineSpeech';
import { db } from '../lib/db';

export interface StoryState {
  text: string;
  imageUrl: string | null;
  audioUrl: string | null;
  loading: boolean;
  syncing: boolean;
  syncProgress: { current: number; total: number };
  error: string | null;
  isOffline: boolean;
}

export function useAI() {
  const [state, setState] = useState<StoryState>({
    text: '',
    imageUrl: null,
    audioUrl: null,
    loading: false,
    syncing: false,
    syncProgress: { current: 0, total: 450 },
    error: null,
    isOffline: !navigator.onLine,
  });

  const getStoriesByCategory = useCallback(async (theme: string, language: string = 'français') => {
    // 1. Get from local database
    const localStories = await db.stories
      .where({ theme, language })
      .toArray();

    // 2. Get from hardcoded seeds
    const seededStories = OFFLINE_STORIES.filter(s => 
      s.theme.toLowerCase() === theme.toLowerCase() && 
      s.language.toLowerCase() === language.toLowerCase()
    ).map(s => ({
      title: s.title,
      text: s.text,
      theme: s.theme,
      language: s.language,
      id: s.id
    }));

    // Combine both, avoiding duplicates if possible (here we just merge)
    return [...seededStories, ...localStories];
  }, []);

  const syncLibrary = useCallback(async (themes: string[], languages: string[], targetPerCat: number = 30) => {
    if (!navigator.onLine) return;
    
    setState(prev => ({ ...prev, syncing: true, syncProgress: { current: 0, total: themes.length * languages.length * targetPerCat } }));
    
    let processed = 0;
    const total = themes.length * languages.length * targetPerCat;

    // We'll use a ref-like approach to check if we should stop, but for now we'll just process
    for (const theme of themes) {
      for (const lang of languages) {
        const count = await db.stories.where({ theme, language: lang }).count();
        const needed = targetPerCat - count;

        if (needed <= 0) {
          processed += targetPerCat;
          setState(prev => ({ ...prev, syncProgress: { current: processed, total } }));
          continue;
        }

        // Generate in batches of 2 to ensure higher quality per story
        for (let i = 0; i < needed; i += 2) {
          const batchSize = Math.min(2, needed - i);
          const isCantine = theme.toLowerCase().includes('cantine');
          
          try {
            const response = await ai.models.generateContent({
              model: MODELS.STORY,
              contents: isCantine 
                ? `Génère ${batchSize} COMPTINES ou CHANSONS amusantes (paroles uniquement) en (${lang}) pour un enfant sur le thème : Cantine et repas. Chaque chanson doit avoir une structure claire (Couplet/Refrain) et être rythmée. Formatte la réponse en JSON comme ceci: { "stories": [ { "title": "...", "text": "..." } ] }`
                : `Génère ${batchSize} histoires magiques très longues et extrêmement détaillées (environ 800-1000 mots chacune) en (${lang}) pour un enfant sur le thème : ${theme}. Utilise un vocabulaire riche, des descriptions sensorielles et des dialogues. Formatte la réponse en JSON comme ceci: { "stories": [ { "title": "...", "text": "..." } ] }`,
              config: {
                systemInstruction: isCantine 
                  ? "Tu es un compositeur de chansons pour enfants. Tes textes sont poétiques, joyeux et faciles à chanter."
                  : "Tu es un auteur de contes pour enfants de renommée mondiale. Tes histoires sont immersives, utilisant des métaphores magnifiques et un rythme narratif soutenu.",
                responseMimeType: "application/json"
              }
            });

            const data = JSON.parse(response.text || '{"stories":[]}');
            for (const story of data.stories || []) {
              await db.stories.add({
                theme,
                language: lang,
                text: story.text,
                title: story.title || theme,
                createdAt: Date.now()
              });
              processed++;
              setState(prev => ({ ...prev, syncProgress: { current: processed, total } }));
            }
          } catch (err) {
            console.error("Sync Batch Error:", err);
            // If batch fails, increment processed to keep progress moving
            processed += batchSize;
            setState(prev => ({ ...prev, syncProgress: { current: processed, total } }));
          }
        }
      }
    }

    setState(prev => ({ ...prev, syncing: false }));
  }, []);

  const narrateText = useCallback(async (customText: string, language: string = 'français', isSong: boolean = false) => {
    const isOfflineIndicator = !navigator.onLine;
    setState(prev => ({ ...prev, loading: true, error: null, text: '', imageUrl: null, audioUrl: null, isOffline: isOfflineIndicator }));
    
    try {
      // 1. Prioritize Online High-Quality AI Voice
      // We try the connection even if the offline indicator is on, to prioritize human voice
      const imagePromise = ai.models.generateContent({
        model: MODELS.IMAGE,
        contents: {
          parts: [{ text: `Une illustration joyeuse pour enfants basée sur ce texte : ${customText.substring(0, 500)}. Style livre d'images coloré et doux.` }]
        },
        config: {
          imageConfig: { aspectRatio: "1:1" }
        }
      });

      const ttsPromise = ai.models.generateContent({
        model: MODELS.TTS,
        contents: [{ parts: [{ text: customText }] }],
        config: {
          systemInstruction: isSong 
            ? "Tu es un chanteur pour enfants INCROYABLE. Ta voix doit être 100% HUMAINE, chaleureuse et pleine de vie. CHANTE ce texte avec une mélodie joyeuse, du rythme et de l'entrain. Marque les pauses pour respirer, varie les tons, montre de la joie. Évite absolument tout ton monotone ou robotique. C'est une performance musicale vibrante."
            : "Tu es un conteur de contes de fées légendaire, connu pour ta voix CHALEUREUSE et PROFONDÉMENT HUMAINE. Raconte cette histoire avec une expressivité totale. Fais des pauses naturelles pour l'effet dramatique, chuchote les moments de mystère, et varie ton rythme. Ta voix doit être fluide, douce et captivante, comme si tu sises juste à côté de l'enfant. ÉVITE absolument toute sonorité robotique, sois vivant, organique et amical.",
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: language === 'arabe' ? 'Puck' : (isSong ? 'Puck' : 'Aoede')
              }
            }
          }
        }
      });

      const [imageResponse, ttsResponse] = await Promise.all([imagePromise, ttsPromise]);

      let imageUrl = null;
      for (const part of imageResponse.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      const audioUrl = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;

      setState({
        text: customText,
        imageUrl,
        audioUrl,
        loading: false,
        error: null,
        isOffline: false
      });
    } catch (err) {
      console.error("Narration Error:", err);
      // Fallback to offline speech even if online but API fails
      setState({
        text: customText,
        imageUrl: null,
        audioUrl: null,
        loading: false,
        error: null,
        isOffline: true
      });
      speakOffline(customText, language);
    }
  }, []);

  return { ...state, narrateText, getStoriesByCategory, syncLibrary };
}
