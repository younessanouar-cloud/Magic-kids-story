import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Rabbit, Sparkles, Rocket, Coffee, Star, Heart, ArrowRight, Loader2, 
  Volume2, Music, BookOpen, Save, Trash2, LogIn, LogOut, ChevronLeft, WifiOff, Database, DownloadCloud
} from 'lucide-react';
import { useAI } from '../hooks/useAI';
import { AudioPlayer } from './AudioPlayer';
import { cn } from '../utils';
import { auth, loginWithGoogle } from '../lib/firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { useStories, Story } from '../hooks/useStories';
import { db } from '../lib/db';
import { useLiveQuery } from 'dexie-react-hooks';

const THEMES = [
  { id: 'animaux', label: 'Animaux', icon: Rabbit, color: 'bg-orange-400' },
  { id: 'mysteres', label: 'Mystères', icon: Sparkles, color: 'bg-indigo-500' },
  { id: 'princesses', label: 'Princesses', icon: Star, color: 'bg-pink-400' },
  { id: 'aventures', label: 'Aventures', icon: Rocket, color: 'bg-emerald-500' },
  { id: 'cantine', label: 'Cantine & Chansons', icon: Music, color: 'bg-amber-500' },
];

const LANGUAGES = [
  { id: 'français', label: 'Français', flag: '🇫🇷' },
  { id: 'anglais', label: 'English', flag: '🇬🇧' },
  { id: 'arabe', label: 'العربية', flag: '🇲🇦' },
];

export const StoryInterface: React.FC = () => {
  const { text, imageUrl, audioUrl, loading, syncing, syncProgress, error, isOffline, narrateText, getStoriesByCategory, syncLibrary } = useAI();
  const { stories, saveStory, deleteStory, loading: storiesLoading } = useStories();
  
  const [selectedTheme, setSelectedTheme] = React.useState<typeof THEMES[0] | null>(null);
  const [availableStories, setAvailableStories] = React.useState<any[]>([]);
  const [currentLanguage, setCurrentLanguage] = React.useState<string>('français');
  const [customText, setCustomText] = React.useState('');
  const [showResult, setShowResult] = React.useState(false);
  
  const [user, setUser] = React.useState<User | null>(null);
  const [showLibrary, setShowLibrary] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const [activeSavedStory, setActiveSavedStory] = React.useState<Story | null>(null);

  // Local storage count
  const localStoriesCount = useLiveQuery(() => db.stories.count()) || 0;

  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return unsub;
  }, []);

  const handleThemeSelect = async (theme: typeof THEMES[0]) => {
    setSelectedTheme(theme);
    setCustomText('');
    setShowResult(false);
    setActiveSavedStory(null);
    const results = await getStoriesByCategory(theme.label, currentLanguage);
    setAvailableStories(results);
    if (results.length > 0) {
      setCustomText(results[0].text);
    }
  };

  const handleStorySelect = (story: any) => {
    setCustomText(story.text);
    handleCustomNarrate(story.text);
  };

  const handleCustomNarrate = async (textToNarrate?: string) => {
    const textValue = typeof textToNarrate === 'string' ? textToNarrate : customText;
    if (textValue.trim()) {
      setShowResult(true);
      const isSong = selectedTheme?.id === 'cantine' || textValue.includes('(Refrain)') || textValue.includes('(Couplet)');
      await narrateText(textValue, currentLanguage, isSong);
    }
  };

  const handleSave = async () => {
    if (!user || !text) return;
    setIsSaving(true);
    try {
      await saveStory({
        text,
        imageUrl,
        audioUrl,
        theme: selectedTheme?.label || 'Personnalisé',
        language: currentLanguage,
      });
      alert("Histoire enregistrée dans la bibliothèque !");
    } catch (e) {
      console.error(e);
      alert("Erreur lors de l'enregistrement.");
    } finally {
      setIsSaving(false);
    }
  };

  const loadSavedStory = (story: Story) => {
    setActiveSavedStory(story);
    setShowLibrary(false);
  };

  const resetAll = () => {
    setSelectedTheme(null);
    setCustomText('');
    setShowResult(false);
    setActiveSavedStory(null);
    setShowLibrary(false);
  };

  const displayStory = activeSavedStory || { text, imageUrl, audioUrl };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Navbar */}
      <nav className="flex justify-between items-center mb-8 px-4">
        <button
          onClick={resetAll}
          className="flex items-center gap-2 text-brand-primary font-bold hover:scale-105 transition-transform"
        >
          <div className="w-10 h-10 bg-brand-primary rounded-xl flex items-center justify-center text-white shadow-lg">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="hidden sm:inline text-xl font-display leading-none">Accueil</span>
            {isOffline && (
              <span className="text-[10px] text-amber-500 font-black uppercase tracking-tighter flex items-center gap-1">
                <WifiOff className="w-3 h-3" /> Hors-ligne
              </span>
            )}
          </div>
        </button>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="relative flex items-center gap-2 px-4 py-2 bg-white rounded-full border-2 border-zinc-100 font-bold hover:border-brand-primary transition-all shadow-sm"
          >
            <Database className="w-5 h-5 text-indigo-500" />
            <span className="hidden sm:inline">Mémoire ({localStoriesCount})</span>
            {syncing && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
              </span>
            )}
          </button>

          {user ? (
            <>
              <button
                onClick={() => setShowLibrary(!showLibrary)}
                className="flex items-center gap-2 px-4 py-2 bg-white rounded-full border-2 border-zinc-100 font-bold hover:border-brand-primary transition-all shadow-sm"
              >
                <BookOpen className="w-5 h-5 text-brand-primary" />
                <span className="hidden sm:inline">Bibliothèque</span>
              </button>
              <div className="flex items-center gap-3">
                <img src={user.photoURL || ''} alt="" className="w-10 h-10 rounded-full border-2 border-white shadow-md" />
                <button
                  onClick={() => signOut(auth)}
                  className="p-2 text-zinc-400 hover:text-red-500 transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={loginWithGoogle}
              className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-full font-bold hover:scale-105 transition-all shadow-lg"
            >
              <LogIn className="w-5 h-5" />
              Connexion
            </button>
          )}
        </div>
      </nav>

      <AnimatePresence mode="wait">
        {showSettings ? (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-zinc-900 text-white p-8 rounded-[3rem] shadow-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
            
            <button 
              onClick={() => setShowSettings(false)}
              className="absolute top-6 right-6 p-2 text-zinc-400 hover:text-white"
            >
              <ChevronLeft className="w-6 h-6 rotate-180" />
            </button>

            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-16 h-16 bg-indigo-500 rounded-3xl flex items-center justify-center shadow-lg">
                  <Database className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-3xl font-display">Mémoire Hors-ligne</h2>
                  <p className="text-zinc-400">Gère les histoires stockées sur ton appareil</p>
                </div>
              </div>

              <div className="grid gap-6">
                <div className="bg-zinc-800/50 p-6 rounded-3xl border border-zinc-700">
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-bold text-lg">Bibliothèque Locale</span>
                    <span className="text-indigo-400 font-display text-2xl">{localStoriesCount} histoires</span>
                  </div>
                  <p className="text-zinc-400 text-sm mb-6">
                    Pour fonctionner parfaitement sans internet, l'IA doit mémoriser des histoires dans l'application. 
                    Nous visons 450 histoires (30 par thème et par langue).
                  </p>

                  {syncing ? (
                    <div className="space-y-4">
                      <div className="flex justify-between text-sm">
                        <span>Synchronisation en cours...</span>
                        <span>{Math.round((syncProgress.current / syncProgress.total) * 100)}%</span>
                      </div>
                      <div className="h-4 w-full bg-zinc-700 rounded-full overflow-hidden">
                        <motion.div 
                          className="h-full bg-indigo-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${(syncProgress.current / syncProgress.total) * 100}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-zinc-500 italic block text-center">
                        Ne ferme pas l'application pendant la synchronisation.
                      </p>
                    </div>
                  ) : (
                    <button
                      onClick={() => syncLibrary(THEMES.map(t => t.label), LANGUAGES.map(l => l.id), 30)}
                      disabled={!navigator.onLine}
                      className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-500 text-white rounded-2xl font-bold hover:bg-indigo-400 transition-colors disabled:opacity-50"
                    >
                      <DownloadCloud className="w-5 h-5" />
                      {localStoriesCount === 0 ? "Initialiser la mémoire (450 histoires)" : "Mettre à jour la mémoire"}
                    </button>
                  )}
                  {localStoriesCount > 0 && !syncing && (
                    <button
                      onClick={async () => {
                        if (confirm("Vider toute la mémoire locale ?")) {
                          await db.stories.clear();
                        }
                      }}
                      className="w-full mt-4 flex items-center justify-center gap-2 py-3 bg-zinc-700/30 text-zinc-400 rounded-2xl text-xs font-bold hover:bg-red-500/20 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                      Vider la mémoire locale
                    </button>
                  )}
                  {!navigator.onLine && !syncing && (
                    <p className="text-amber-500 text-xs mt-3 flex items-center gap-1">
                      <WifiOff className="w-4 h-4" /> Connecte-toi à internet pour synchroniser.
                    </p>
                  )}
                </div>

                <div className="bg-zinc-800/50 p-6 rounded-3xl border border-zinc-700">
                  <h3 className="font-bold mb-2">Pourquoi synchroniser ?</h3>
                  <ul className="text-sm text-zinc-400 space-y-2">
                    <li>• Fonctionne dans l'avion ou en voiture</li>
                    <li>• Économise tes données mobiles</li>
                    <li>• Narration fluide sans temps de chargement</li>
                  </ul>
                </div>
              </div>
            </div>
          </motion.div>
        ) : showLibrary ? (
          <motion.div
            key="library"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-display font-black text-zinc-800 flex items-center gap-3">
                <BookOpen className="w-8 h-8 text-brand-primary" />
                Ma Bibliothèque
              </h2>
              <button onClick={() => setShowLibrary(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                <ChevronLeft className="w-8 h-8 text-zinc-400" />
              </button>
            </div>

            {storiesLoading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-10 h-10 animate-spin text-brand-primary" />
              </div>
            ) : stories.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-[3rem] border-4 border-dashed border-zinc-100">
                <p className="text-xl text-zinc-400 font-medium">Ta bibliothèque est vide...</p>
                <p className="text-zinc-400">Enregistre des histoires pour les retrouver ici !</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-6">
                {stories.map((story) => (
                  <motion.div
                    key={story.id}
                    layoutId={story.id}
                    className="bg-white p-4 rounded-[2rem] shadow-lg border border-zinc-50 flex gap-4 group cursor-pointer hover:shadow-xl transition-shadow relative overflow-hidden"
                    onClick={() => loadSavedStory(story)}
                  >
                    <div className="w-24 h-24 rounded-2xl overflow-hidden flex-shrink-0 bg-zinc-100 border border-zinc-100">
                      {story.imageUrl ? (
                        <img src={story.imageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Music className="w-6 h-6 text-zinc-300" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 flex flex-col justify-between min-w-0 pr-6">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-brand-primary mb-1 block">
                          {story.theme} • {story.language}
                        </span>
                        <p className="text-sm text-zinc-600 line-clamp-3 leading-snug font-medium">
                          {story.text}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Supprimer cette histoire ?")) deleteStory(story.id);
                      }}
                      className="absolute top-2 right-2 p-2 text-zinc-300 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <div key="main">
            {!selectedTheme && !loading && !activeSavedStory && (
              <header className="text-center mb-12">
                <motion.div
                  initial={{ y: -20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="inline-block mb-4"
                >
                  <span className="px-4 py-1.5 bg-brand-accent text-zinc-900 rounded-full text-sm font-bold uppercase tracking-wider">
                    Magie pour les petits
                  </span>
                </motion.div>
                <motion.h1
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-5xl md:text-6xl font-display font-black text-brand-primary mb-4"
                >
                  Voix Magiques
                </motion.h1>
                
                <div className="flex justify-center gap-3 mt-6">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      onClick={() => setCurrentLanguage(lang.id)}
                      disabled={loading}
                      className={cn(
                        "flex items-center gap-2 px-4 py-2 rounded-2xl font-bold transition-all border-2",
                        currentLanguage === lang.id 
                          ? "bg-brand-primary text-white border-brand-primary shadow-lg scale-105" 
                          : "bg-white text-zinc-600 border-zinc-100 hover:border-brand-primary/30"
                      )}
                    >
                      <span className="text-xl">{lang.flag}</span>
                      <span className="hidden sm:inline">{lang.label}</span>
                    </button>
                  ))}
                </div>
              </header>
            )}

            {!selectedTheme && !loading && !activeSavedStory && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12">
                {THEMES.map((theme, idx) => (
                  <motion.button
                    key={theme.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => handleThemeSelect(theme)}
                    disabled={loading}
                    className={cn(
                      "relative overflow-hidden group p-4 rounded-3xl text-center transition-all hover:scale-[1.02] border-4 active:scale-95 disabled:opacity-50",
                      theme.color,
                      selectedTheme?.id === theme.id ? "border-white ring-4 ring-brand-primary/20" : "border-transparent"
                    )}
                  >
                    <theme.icon className="w-8 h-8 text-white/90 mx-auto mb-2" />
                    <h3 className="text-sm font-bold text-white font-display leading-tight">
                      {theme.label}
                    </h3>
                  </motion.button>
                ))}
              </div>
            )}

            <AnimatePresence mode="wait">
              {selectedTheme && !showResult && !activeSavedStory && (
                <motion.div
                  key="config"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="mb-12 p-8 bg-white rounded-[2.5rem] shadow-xl border-4 border-brand-secondary/20"
                >
                  <div className="flex items-center gap-3 mb-6">
                    <div className={cn("p-3 rounded-2xl text-white", selectedTheme.color)}>
                      <selectedTheme.icon className="w-6 h-6" />
                    </div>
                    <h2 className="text-2xl font-display font-bold text-zinc-800">
                      Thème : {selectedTheme.label}
                    </h2>
                    <button 
                      onClick={() => setSelectedTheme(null)}
                      className="ml-auto text-zinc-400 hover:text-zinc-600 text-sm font-bold flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Changer
                    </button>
                  </div>

                  <div className="flex flex-col gap-6">
                    {availableStories.length > 0 && (
                      <div className="flex flex-wrap gap-2 overflow-x-auto pb-2 no-scrollbar">
                        {availableStories.map((story, i) => (
                          <button
                            key={i}
                            onClick={() => handleStorySelect(story)}
                            className={cn(
                              "whitespace-nowrap px-4 py-2 rounded-2xl text-sm font-bold transition-all border-2 shrink-0",
                              customText === story.text
                                ? "bg-brand-primary text-white border-brand-primary shadow-md"
                                : "bg-zinc-50 text-zinc-600 border-zinc-100 hover:border-brand-primary/30"
                            )}
                          >
                            {story.theme.toLowerCase().includes('cantine') ? (
                              <Music className="w-4 h-4 inline-block mr-1 opacity-70" />
                            ) : (
                              <BookOpen className="w-4 h-4 inline-block mr-1 opacity-70" />
                            )}
                            {story.title}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="bg-zinc-50 p-6 rounded-2xl border-2 border-zinc-100 max-h-96 overflow-y-auto">
                       <div className={cn(
                        "text-lg text-zinc-700 leading-relaxed whitespace-pre-line",
                        currentLanguage === 'arabe' ? 'font-sans text-right' : '',
                        (selectedTheme?.id === 'cantine' || customText.includes('(Refrain)')) ? 'text-center italic' : ''
                      )} dir={currentLanguage === 'arabe' ? 'rtl' : 'ltr'}>
                        {customText || "Sélectionne un thème pour découvrir une histoire..."}
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <button
                        onClick={() => handleCustomNarrate()}
                        disabled={!customText.trim() || loading}
                        className="w-full sm:w-auto flex items-center justify-center gap-3 px-12 py-5 bg-brand-secondary text-white rounded-full text-xl font-bold hover:scale-105 active:scale-95 transition-all shadow-xl disabled:opacity-50"
                      >
                        <Volume2 className="w-6 h-6" />
                        {selectedTheme?.id === 'cantine' ? "Chante-moi la chanson !" : "Raconte-moi l'histoire !"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {loading && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-20 bg-white/50 backdrop-blur-sm rounded-[3rem] border-4 border-dashed border-brand-accent"
                >
                  <Loader2 className="w-12 h-12 text-brand-primary animate-spin mb-4" />
                  <p className="text-xl font-bold font-display text-brand-primary animate-pulse">
                    La magie se prépare...
                  </p>
                </motion.div>
              )}

              {(showResult || activeSavedStory) && displayStory.text && !loading && (
                <motion.div
                  key="story"
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white p-6 md:p-12 rounded-[3.5rem] shadow-2xl shadow-brand-primary/10 border border-zinc-100"
                >
                  <div className="grid md:grid-cols-2 gap-10 items-start">
                    <div className="order-2 md:order-1">
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.3 }}
                        className="mb-8 max-h-[400px] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-zinc-200"
                        dir={activeSavedStory?.language === 'arabe' || currentLanguage === 'arabe' ? 'rtl' : 'ltr'}
                      >
                        <p className={cn(
                          "text-xl md:text-2xl font-display font-medium leading-relaxed text-zinc-800 whitespace-pre-wrap",
                          (activeSavedStory?.language === 'arabe' || currentLanguage === 'arabe') ? 'font-sans' : ''
                        )}>
                          {displayStory.text}
                        </p>
                      </motion.div>

                      <AudioPlayer 
                        base64Data={displayStory.audioUrl} 
                        text={displayStory.text}
                        language={activeSavedStory?.language || currentLanguage}
                        isOffline={isOffline}
                      />
                      
                      {user && showResult && !activeSavedStory && !isOffline && (
                        <div className="mt-8">
                          <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="flex items-center gap-2 px-6 py-3 bg-brand-accent text-zinc-900 rounded-full font-bold hover:scale-105 transition-all shadow-md disabled:opacity-50"
                          >
                            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5 text-brand-primary" />}
                            Enregistrer dans la bibliothèque
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="order-1 md:order-2">
                       <motion.div
                        initial={{ scale: 0.8, rotate: -3 }}
                        animate={{ scale: 1, rotate: 0 }}
                        className="relative group sticky top-4"
                      >
                        <div className="absolute -inset-4 bg-brand-accent/30 rounded-[3rem] blur-2xl group-hover:bg-brand-accent/50 transition-colors" />
                        {displayStory.imageUrl ? (
                          <img
                            src={displayStory.imageUrl}
                            alt="Illustration du conte"
                            className="relative w-full aspect-square object-cover rounded-[2.5rem] border-8 border-white shadow-xl"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="relative w-full aspect-square bg-zinc-100 rounded-[2.5rem] flex items-center justify-center">
                             <Sparkles className="w-12 h-12 text-zinc-300" />
                          </div>
                        )}
                      </motion.div>
                    </div>
                  </div>

                  <div className="mt-12 flex flex-wrap justify-center gap-4">
                    <button
                      onClick={resetAll}
                      className="group flex items-center gap-3 px-8 py-4 bg-zinc-900 text-white rounded-full font-bold hover:bg-brand-primary hover:scale-105 active:scale-95 transition-all shadow-xl"
                    >
                      <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                      {activeSavedStory ? "Retour à l'accueil" : "Changer de thème"}
                    </button>
                    {activeSavedStory && (
                      <button
                        onClick={() => setShowLibrary(true)}
                        className="flex items-center gap-3 px-8 py-4 bg-white text-zinc-800 border-2 border-zinc-100 rounded-full font-bold hover:border-brand-primary hover:scale-105 transition-all shadow-md"
                      >
                        <BookOpen className="w-5 h-5 text-brand-primary" />
                        Retour à la bibliothèque
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </AnimatePresence>

      {!selectedTheme && !loading && !activeSavedStory && !showLibrary && (
        <footer className="mt-20 text-center opacity-50">
           <p className="text-sm font-medium">Pour les petits rêveurs d'aujourd'hui ❤️</p>
        </footer>
      )}
    </div>
  );
};
