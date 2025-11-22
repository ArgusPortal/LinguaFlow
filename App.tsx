import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, MessageSquare, Settings2, X, Volume2, Globe, GraduationCap, Sparkles, ChevronDown } from 'lucide-react';
import { Button } from './components/Button';
import { AudioVisualizer } from './components/AudioVisualizer';
import { useLiveSession } from './hooks/useLiveSession';
import { LANGUAGES, ProficiencyLevel, TOPICS, TranscriptMessage, LanguageOption, TopicOption } from './types';

const App: React.FC = () => {
  // --- State ---
  const [hasApiKey, setHasApiKey] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(LANGUAGES[0]);
  const [selectedLevel, setSelectedLevel] = useState<ProficiencyLevel>(ProficiencyLevel.Beginner);
  const [selectedTopic, setSelectedTopic] = useState<TopicOption>(TOPICS[0]);
  const [transcripts, setTranscripts] = useState<TranscriptMessage[]>([]);
  const [showSettings, setShowSettings] = useState(true); // Start with settings/onboarding

  const scrollRef = useRef<HTMLDivElement>(null);

  // --- API Key Check ---
  useEffect(() => {
    const key = process.env.API_KEY;
    if (key) {
      setHasApiKey(true);
    }
  }, []);

  // --- Transcripts Handler ---
  const handleTranscriptUpdate = (message: TranscriptMessage) => {
    setTranscripts(prev => {
      const exists = prev.find(t => t.id === message.id);
      if (exists) return prev; // Avoid dupes if any logic retries
      return [...prev, message];
    });
  };

  // --- Auto-scroll transcripts ---
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  // --- System Instruction Generation ---
  const getSystemInstruction = () => {
    return `You are a friendly, patient, and encouraging language tutor. 
    Your goal is to help the user practice speaking ${selectedLanguage.name}. 
    The user's proficiency level is ${selectedLevel}. 
    Focus the conversation on the topic: ${selectedTopic.label}. 
    Keep your responses concise (1-3 sentences) to encourage a back-and-forth dialogue. 
    If the user makes a significant grammar error, gently correct them in ${selectedLanguage.name} and then continue the conversation. 
    Speak clearly and at a moderate pace appropriate for a ${selectedLevel} learner.
    Do not switch to English unless the user explicitly asks for help or explanation. 
    Start the conversation by introducing yourself and asking a question about the topic.`;
  };

  // --- Live Session Hook ---
  const { 
    connect, 
    disconnect, 
    isConnected, 
    isConnecting, 
    error, 
    inputAnalyser, 
    outputAnalyser 
  } = useLiveSession({
    apiKey: process.env.API_KEY || '',
    voiceName: selectedLanguage.voiceName,
    systemInstruction: getSystemInstruction(),
    onTranscriptUpdate: handleTranscriptUpdate,
  });

  // --- Handlers ---
  const handleStartSession = async () => {
    setTranscripts([]); // Clear previous chat
    setShowSettings(false);
    await connect();
  };

  const handleEndSession = () => {
    disconnect();
    setShowSettings(true);
  };

  if (!hasApiKey) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md text-center">
          <div className="bg-rose-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="text-rose-600 w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">API Key Missing</h2>
          <p className="text-slate-600 mb-6">
            Please provide a valid <code className="bg-slate-100 px-2 py-1 rounded text-sm">API_KEY</code> in your environment variables to use LinguaFlow.
          </p>
        </div>
      </div>
    );
  }

  // --- Screen 1: Settings / Setup ---
  if (showSettings && !isConnected && !isConnecting) {
    return (
      <div className="min-h-screen w-full bg-slate-50 flex flex-col items-center justify-center p-4 md:p-8">
        <div className="max-w-4xl w-full bg-white rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
          
          {/* Left: Hero */}
          <div className="bg-indigo-600 p-8 md:p-12 text-white flex flex-col justify-between relative overflow-hidden">
             {/* Decoration */}
             <div className="absolute -top-24 -left-24 w-64 h-64 bg-indigo-500 rounded-full opacity-50 blur-3xl"></div>
             <div className="absolute top-1/2 right-[-50px] w-48 h-48 bg-indigo-400 rounded-full opacity-30 blur-3xl"></div>

            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                    <Sparkles className="w-6 h-6 text-yellow-300" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight">LinguaFlow Live</h1>
              </div>
              <h2 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
                Master a new language with AI.
              </h2>
              <p className="text-indigo-100 text-lg opacity-90">
                Real-time voice conversations powered by Gemini 2.5. Practice speaking naturally, anytime, anywhere.
              </p>
            </div>
            <div className="mt-12 flex items-center gap-4 text-indigo-200 text-sm font-medium">
                <div className="flex -space-x-2">
                    <div className="w-8 h-8 rounded-full bg-yellow-400 border-2 border-indigo-600 flex items-center justify-center text-indigo-900 font-bold text-xs">ES</div>
                    <div className="w-8 h-8 rounded-full bg-sky-400 border-2 border-indigo-600 flex items-center justify-center text-indigo-900 font-bold text-xs">FR</div>
                    <div className="w-8 h-8 rounded-full bg-emerald-400 border-2 border-indigo-600 flex items-center justify-center text-indigo-900 font-bold text-xs">JP</div>
                </div>
                <span>Supported by Gemini Live API</span>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="p-8 md:p-12 flex flex-col gap-8 overflow-y-auto">
            <div>
                <label className="block text-sm font-medium text-slate-500 mb-3 uppercase tracking-wider">I want to learn</label>
                <div className="grid grid-cols-2 gap-3">
                    {LANGUAGES.map(lang => (
                        <button
                            key={lang.id}
                            onClick={() => setSelectedLanguage(lang)}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                                selectedLanguage.id === lang.id 
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600' 
                                : 'border-slate-200 hover:border-indigo-200 hover:bg-slate-50'
                            }`}
                        >
                            <span className="text-2xl">{lang.flag}</span>
                            <span className="font-semibold">{lang.name}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-slate-500 mb-3 uppercase tracking-wider">My Proficiency</label>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                    {Object.values(ProficiencyLevel).map((level) => (
                        <button
                            key={level}
                            onClick={() => setSelectedLevel(level)}
                            className={`flex-1 py-2 px-4 text-sm font-semibold rounded-lg transition-all ${
                                selectedLevel === level 
                                ? 'bg-white text-indigo-600 shadow-sm' 
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            {level}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-slate-500 mb-3 uppercase tracking-wider">Topic</label>
                <div className="relative">
                    <select 
                        className="w-full p-4 bg-white border border-slate-200 rounded-xl font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none pr-10 transition-all hover:border-indigo-300 cursor-pointer"
                        value={selectedTopic.id}
                        onChange={(e) => setSelectedTopic(TOPICS.find(t => t.id === e.target.value) || TOPICS[0])}
                    >
                        {TOPICS.map(topic => (
                            <option key={topic.id} value={topic.id}>
                                {topic.label}
                            </option>
                        ))}
                    </select>
                    <div className="absolute right-4 top-1/2 transform -translate-y-1/2 pointer-events-none text-slate-400">
                         <ChevronDown className="w-5 h-5" />
                    </div>
                    <div className="absolute left-4 top-1/2 transform -translate-y-1/2 pointer-events-none text-xl">
                        {selectedTopic.icon}
                    </div>
                </div>
                <style>{`
                    select {
                        padding-left: 3.5rem !important; 
                    }
                `}</style>
            </div>

            <div className="pt-4">
                <Button onClick={handleStartSession} className="w-full text-lg py-4 shadow-indigo-200 shadow-lg">
                    <Mic className="w-5 h-5" />
                    Start Conversation
                </Button>
                {error && (
                    <p className="text-rose-500 text-sm mt-3 text-center bg-rose-50 py-2 rounded-lg">{error}</p>
                )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Screen 2: Active Session ---
  return (
    <div className="fixed inset-0 w-full h-full bg-slate-900 flex flex-col md:flex-row overflow-hidden z-50">
      
      {/* Sidebar (Transcripts) - Hidden on mobile if needed, or stacked */}
      <div className="w-full md:w-96 bg-slate-900 border-r border-slate-800 flex flex-col h-1/3 md:h-full absolute z-20 md:relative bottom-0 md:bottom-auto rounded-t-3xl md:rounded-none shadow-2xl md:shadow-none">
         <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900 md:bg-transparent rounded-t-3xl">
            <h3 className="text-slate-400 font-medium flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Transcript
            </h3>
            <span className="text-xs bg-slate-800 text-slate-400 px-2 py-1 rounded-full">Live</span>
         </div>
         <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide"
         >
             {transcripts.length === 0 && (
                 <div className="text-center text-slate-600 mt-10 italic text-sm">
                     Conversation will appear here...
                 </div>
             )}
             {transcripts.map((t) => (
                 <div key={t.id} className={`flex flex-col ${t.source === 'user' ? 'items-end' : 'items-start'}`}>
                     <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                         t.source === 'user' 
                         ? 'bg-indigo-600 text-white rounded-tr-sm' 
                         : 'bg-slate-800 text-slate-200 rounded-tl-sm'
                     }`}>
                         {t.text}
                     </div>
                     <span className="text-[10px] text-slate-600 mt-1 px-1 capitalize">{t.source}</span>
                 </div>
             ))}
         </div>
      </div>

      {/* Main Visualizer Area */}
      <div className="flex-1 flex flex-col relative h-2/3 md:h-full">
        
        {/* Header */}
        <header className="absolute top-0 left-0 w-full p-6 z-10 flex justify-between items-start">
             <div className="bg-slate-800/50 backdrop-blur-md rounded-2xl p-4 border border-slate-700/50">
                 <div className="flex items-center gap-3">
                     <span className="text-4xl">{selectedLanguage.flag}</span>
                     <div>
                         <h2 className="text-white font-bold text-lg">{selectedLanguage.name} Practice</h2>
                         <p className="text-slate-400 text-sm flex items-center gap-1">
                             <GraduationCap className="w-3 h-3" /> {selectedLevel} • {selectedTopic.icon} {selectedTopic.label}
                         </p>
                     </div>
                 </div>
             </div>
             
             <button 
                onClick={handleEndSession}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 p-3 rounded-full transition-colors border border-rose-500/20 backdrop-blur-sm"
             >
                 <X className="w-6 h-6" />
             </button>
        </header>

        {/* Visualizer Center */}
        <div className="flex-1 flex items-center justify-center relative">
            {/* Background Glow */}
            <div className={`absolute w-96 h-96 rounded-full bg-indigo-600 blur-[128px] transition-opacity duration-1000 ${
                isConnected ? 'opacity-20 animate-pulse' : 'opacity-0'
            }`}></div>
            
            {isConnecting && (
                <div className="text-indigo-400 flex flex-col items-center gap-4 animate-pulse">
                    <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-medium tracking-wide uppercase text-sm">Connecting to {selectedLanguage.name} tutor...</p>
                </div>
            )}

            <div className="w-full max-w-3xl aspect-video relative z-0">
                {/* Use a transparent visualizer overlay */}
                {isConnected && (
                     <>
                        <div className="absolute inset-0 flex items-center justify-center opacity-80">
                             {/* Output Visualizer (AI) */}
                             <div className="w-full h-64">
                                <AudioVisualizer analyser={outputAnalyser} isActive={true} color="#818cf8" />
                             </div>
                        </div>
                         <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 opacity-50">
                             {/* Input Visualizer (User) - Smaller, distinct */}
                             <div className="w-32 h-16">
                                <AudioVisualizer analyser={inputAnalyser} isActive={true} color="#34d399" />
                             </div>
                         </div>
                     </>
                )}
            </div>
        </div>

        {/* Bottom Bar / Status */}
        <div className="p-8 flex justify-center z-10">
            <div className={`flex items-center gap-4 px-6 py-3 rounded-full backdrop-blur-md border transition-all duration-500 ${
                isConnected 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                : 'bg-slate-800/50 border-slate-700 text-slate-400'
            }`}>
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`}></div>
                <span className="font-medium text-sm uppercase tracking-widest">
                    {isConnected ? 'Live Session Active' : isConnecting ? 'Connecting...' : 'Disconnected'}
                </span>
            </div>
        </div>

      </div>
    </div>
  );
};

export default App;