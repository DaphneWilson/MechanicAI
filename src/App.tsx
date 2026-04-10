import React, { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { useChat } from './hooks/useChat';
import { Sidebar } from './components/Sidebar';
import { Chat } from './components/Chat';
import { DiagnosticWizard } from './components/DiagnosticWizard';
import { PartFinder } from './components/PartFinder';
import ManualsLibrary from './components/ManualsLibrary';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogIn, Wrench, ShieldCheck, Zap, Search, Sparkles, Loader2, Package, Menu, MessageSquare, LogOut, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Vehicle } from './types';

export default function App() {
  const { user, profile, loading: authLoading, login, logout, updateProfile, isLoggingIn } = useAuth();
  const { chats, currentChatId, setCurrentChatId, messages, loading: chatLoading, createChat, addMessage, deleteChat } = useChat(user?.uid);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [showPartFinder, setShowPartFinder] = useState(false);
  const [showManualsLibrary, setShowManualsLibrary] = useState(false);
  const [manualsLibraryVehicle, setManualsLibraryVehicle] = useState<Vehicle | null>(null);
  const [partFinderQuery, setPartFinderQuery] = useState<string | undefined>(undefined);
  const [partFinderTab, setPartFinderTab] = useState<'parts' | 'manuals' | 'visuals' | 'guides' | 'oem'>('parts');
  const [wizardContext, setWizardContext] = useState<{ partName: string; commonIssues: string[] } | null>(null);
  const chatIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    chatIdRef.current = currentChatId;
  }, [currentChatId]);

  const handleNewChat = async () => {
    const id = await createChat();
    if (id) {
      setCurrentChatId(id);
      chatIdRef.current = id;
    }
  };

  const handleSendMessage = async (role: 'user' | 'model', content: string, metadata?: any) => {
    let chatId = chatIdRef.current;
    if (!chatId) {
      chatId = await createChat(content.slice(0, 30) + '...');
      if (chatId) {
        chatIdRef.current = chatId;
        setCurrentChatId(chatId);
      }
    }
    if (chatId) {
      await addMessage(chatId, role, content, metadata);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-zinc-100">
        <Loader2 size={48} className="animate-spin text-neon-green mb-4" />
        <p className="text-zinc-400 font-medium animate-pulse">Initializing AutoFix AI...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
        <nav className="p-4 md:p-6 flex justify-between items-center border-b border-zinc-900">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-neon-green rounded-xl flex items-center justify-center shadow-lg shadow-neon-green/20">
              <Wrench size={20} className="text-zinc-950 md:size-24" />
            </div>
            <span className="text-lg md:text-xl font-bold tracking-tight text-neon-green">AutoFix AI</span>
          </div>
          <button
            onClick={login}
            disabled={isLoggingIn}
            className="flex items-center gap-2 px-4 md:px-6 py-2 md:py-2.5 bg-neon-green text-zinc-950 rounded-full font-bold hover:bg-white transition-all shadow-lg text-sm md:text-base disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoggingIn ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
            {isLoggingIn ? 'Signing In...' : 'Sign In'}
          </button>
        </nav>

        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-5xl mx-auto space-y-8 md:space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 md:space-y-6"
          >
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-black tracking-tighter leading-none">
              REPAIR <span className="text-neon-green drop-shadow-[0_0_15px_rgba(57,255,20,0.5)]">SMARTER</span><br />
              WITH AI POWER.
            </h1>
            <p className="text-base md:text-xl text-zinc-400 max-w-2xl mx-auto font-medium">
              Your ultimate AI automotive assistant. Knowledge of repair guidance, instant diagnostics, and parts discovery for everyone.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 w-full">
            {[
              { icon: <ShieldCheck className="text-neon-green" />, title: "Pro Diagnostics", desc: "Advanced AI reasoning for complex vehicle issues." },
              { icon: <Zap className="text-neon-yellow" />, title: "Instant Specs", desc: "Torque specs, fluid capacities, and wiring diagrams in seconds." },
              { icon: <Search className="text-neon-blue" />, title: "Manual Search", desc: "Grounding in thousands of service repair manuals." }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
                className="p-6 md:p-8 bg-zinc-900/50 border border-zinc-800 rounded-3xl text-left hover:border-zinc-700 transition-all group"
              >
                <div className="w-10 h-10 md:w-12 md:h-12 bg-zinc-800 rounded-2xl flex items-center justify-center mb-4 md:mb-6 group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="text-lg md:text-xl font-bold mb-2">{feature.title}</h3>
                <p className="text-zinc-500 text-xs md:text-sm leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>

          <button
            onClick={login}
            disabled={isLoggingIn}
            className="group relative flex items-center gap-3 px-8 md:px-10 py-4 md:py-5 bg-neon-green text-zinc-950 rounded-2xl font-black text-lg md:text-xl hover:bg-white transition-all shadow-2xl shadow-neon-green/40 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoggingIn ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={24} className="group-hover:rotate-12 transition-transform" />}
            {isLoggingIn ? 'SIGNING IN...' : 'GET STARTED NOW'}
          </button>
        </main>

        <footer className="p-8 text-center text-zinc-600 text-xs border-t border-zinc-900">
          © 2026 AutoFix AI. Always verify with official service manuals.
        </footer>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex h-screen bg-zinc-950 overflow-hidden relative">
        {/* Mobile Sidebar Overlay */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed md:relative z-50 md:z-20 h-full"
            >
              <Sidebar
                chats={chats}
                currentChatId={currentChatId}
                onSelectChat={(id) => {
                  setCurrentChatId(id);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                onNewChat={() => {
                  handleNewChat();
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                onDeleteChat={deleteChat}
                onOpenWizard={() => {
                  setShowWizard(true);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                onOpenPartFinder={() => {
                  setShowPartFinder(true);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                onOpenManualsLibrary={() => {
                  setShowManualsLibrary(true);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                onOpenManualsLibraryWithVehicle={(vehicle) => {
                  setManualsLibraryVehicle(vehicle);
                  setShowManualsLibrary(true);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                profile={profile}
                onLogout={logout}
                onUpdateProfile={updateProfile}
                onFindManual={(vehicle) => {
                  setPartFinderQuery(`Haynes Manual for ${vehicle.year} ${vehicle.make} ${vehicle.model}`);
                  setPartFinderTab('manuals');
                  setShowPartFinder(true);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 flex flex-col overflow-hidden relative">
          <header className="h-16 bg-white border-b border-zinc-200 flex items-center justify-between px-4 z-10">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="p-2 hover:bg-zinc-100 rounded-lg transition-all text-zinc-500"
              >
                <Menu size={20} />
              </button>
              <div className="flex items-center gap-2">
                <Wrench size={20} className="text-neon-green" />
                <h1 className="font-bold text-zinc-900 tracking-tight truncate max-w-[150px] sm:max-w-none">
                  {currentChatId ? chats.find(c => c.id === currentChatId)?.title : 'AutoFix AI Assistant'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPartFinder(true)}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all border border-zinc-200"
              >
                <Package size={14} className="text-neon-blue" />
                Parts & Manuals
              </button>
              <button
                onClick={() => setShowManualsLibrary(true)}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all border border-zinc-200"
              >
                <BookOpen size={14} className="text-neon-blue" />
                Repair Database
              </button>
              <button
                onClick={() => setShowWizard(true)}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all border border-zinc-200"
              >
                <Wrench size={14} className="text-neon-green" />
                Diagnostics
              </button>
              <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-neon-green/10 text-neon-green rounded-full text-[10px] font-black uppercase tracking-widest border border-neon-green/20">
                <div className="w-1.5 h-1.5 bg-neon-green rounded-full animate-pulse" />
                AI Online
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-hidden pb-16 md:pb-0">
            <Chat
              messages={messages}
              onSendMessage={handleSendMessage}
              isLoading={chatLoading}
            />
          </div>

          {/* Mobile Bottom Navigation */}
          <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 px-6 py-3 flex items-center justify-around z-40 md:hidden">
            <button
              onClick={() => setCurrentChatId(null)}
              className={`flex flex-col items-center gap-1 ${!currentChatId ? 'text-neon-green' : 'text-zinc-400'}`}
            >
              <MessageSquare size={20} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Chat</span>
            </button>
            <button
              onClick={() => setShowPartFinder(true)}
              className="flex flex-col items-center gap-1 text-zinc-400 hover:text-neon-blue"
            >
              <Package size={20} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Parts</span>
            </button>
            <button
              onClick={() => setShowWizard(true)}
              className="flex flex-col items-center gap-1 text-zinc-400 hover:text-neon-green"
            >
              <Wrench size={20} />
              <span className="text-[10px] font-bold uppercase tracking-wider">Diagnose</span>
            </button>
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="flex flex-col items-center gap-1 text-zinc-400 hover:text-zinc-600"
            >
              <Menu size={20} />
              <span className="text-[10px] font-bold uppercase tracking-wider">History</span>
            </button>
          </nav>

          <AnimatePresence>
            {showWizard && (
              <DiagnosticWizard 
                onClose={() => {
                  setShowWizard(false);
                  setWizardContext(null);
                }} 
                onSendMessage={handleSendMessage}
                initialContext={wizardContext}
                userVehicles={profile?.vehicles}
                initialVehicle={profile?.vehicles?.[0]}
                onUpdateProfile={updateProfile}
              />
            )}
            {showPartFinder && (
              <PartFinder 
                onClose={() => {
                  setShowPartFinder(false);
                  setPartFinderQuery(undefined);
                  setPartFinderTab('parts');
                }} 
                onSendMessage={handleSendMessage}
                profile={profile}
                initialTab={partFinderTab}
                initialQuery={partFinderQuery}
                onOpenWizard={(context) => {
                  setWizardContext(context);
                  setShowWizard(true);
                  setShowPartFinder(false);
                }}
              />
            )}
            {showManualsLibrary && (
              <ManualsLibrary
                onClose={() => {
                  setShowManualsLibrary(false);
                  setManualsLibraryVehicle(null);
                }}
                userVehicles={profile?.vehicles}
                initialVehicle={manualsLibraryVehicle}
                profile={profile}
                onUpdateProfile={updateProfile}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </ErrorBoundary>
  );
}
