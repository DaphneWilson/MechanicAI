import React, { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { useChat } from './hooks/useChat';
import { Sidebar } from './components/Sidebar';
import { Chat } from './components/Chat';
import { DiagnosticWizard } from './components/DiagnosticWizard';
import { PartFinder } from './components/PartFinder';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogIn, Wrench, ShieldCheck, Zap, Search, Sparkles, Loader2, Package } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const { user, profile, loading: authLoading, login, logout } = useAuth();
  const { chats, currentChatId, setCurrentChatId, messages, loading: chatLoading, createChat, addMessage, deleteChat } = useChat(user?.uid);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [showPartFinder, setShowPartFinder] = useState(false);

  const handleNewChat = async () => {
    const id = await createChat();
    if (id) setCurrentChatId(id);
  };

  const handleSendMessage = async (role: 'user' | 'model', content: string, metadata?: any) => {
    let chatId = currentChatId;
    if (!chatId) {
      chatId = await createChat(content.slice(0, 30) + '...');
    }
    if (chatId) {
      await addMessage(chatId, role, content, metadata);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-zinc-100">
        <Loader2 size={48} className="animate-spin text-emerald-500 mb-4" />
        <p className="text-zinc-400 font-medium animate-pulse">Initializing MechanicAI...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
        <nav className="p-6 flex justify-between items-center border-b border-zinc-900">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-900/20">
              <Wrench size={24} className="text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight">MechanicAI</span>
          </div>
          <button
            onClick={login}
            className="flex items-center gap-2 px-6 py-2.5 bg-zinc-100 text-zinc-950 rounded-full font-bold hover:bg-white transition-all shadow-lg"
          >
            <LogIn size={18} />
            Sign In
          </button>
        </nav>

        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-5xl mx-auto space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <h1 className="text-6xl md:text-8xl font-black tracking-tighter leading-none">
              REPAIR <span className="text-emerald-500">SMARTER</span><br />
              WITH AI POWER.
            </h1>
            <p className="text-xl text-zinc-400 max-w-2xl mx-auto font-medium">
              The ultimate AI assistant for professional mechanics. Knowledge of every service repair manual, instant diagnostics, and parts discovery.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
            {[
              { icon: <ShieldCheck className="text-emerald-500" />, title: "Pro Diagnostics", desc: "Advanced AI reasoning for complex vehicle issues." },
              { icon: <Zap className="text-amber-500" />, title: "Instant Specs", desc: "Torque specs, fluid capacities, and wiring diagrams in seconds." },
              { icon: <Search className="text-blue-500" />, title: "Manual Search", desc: "Grounding in thousands of service repair manuals." }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
                className="p-8 bg-zinc-900/50 border border-zinc-800 rounded-3xl text-left hover:border-zinc-700 transition-all group"
              >
                <div className="w-12 h-12 bg-zinc-800 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
                <p className="text-zinc-500 text-sm leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>

          <button
            onClick={login}
            className="group relative flex items-center gap-3 px-10 py-5 bg-emerald-600 text-white rounded-2xl font-black text-xl hover:bg-emerald-500 transition-all shadow-2xl shadow-emerald-900/40"
          >
            <Sparkles size={24} className="group-hover:rotate-12 transition-transform" />
            GET STARTED NOW
          </button>
        </main>

        <footer className="p-8 text-center text-zinc-600 text-xs border-t border-zinc-900">
          © 2026 MechanicAI. For professional use only. Always verify with official service manuals.
        </footer>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex h-screen bg-zinc-950 overflow-hidden">
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="z-20"
            >
              <Sidebar
                chats={chats}
                currentChatId={currentChatId}
                onSelectChat={setCurrentChatId}
                onNewChat={handleNewChat}
                onDeleteChat={deleteChat}
                onOpenWizard={() => setShowWizard(true)}
                onOpenPartFinder={() => setShowPartFinder(true)}
                profile={profile}
                onLogout={logout}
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
                <div className="w-5 h-0.5 bg-current mb-1" />
                <div className="w-5 h-0.5 bg-current mb-1" />
                <div className="w-5 h-0.5 bg-current" />
              </button>
              <div className="flex items-center gap-2">
                <Wrench size={20} className="text-emerald-600" />
                <h1 className="font-bold text-zinc-900 tracking-tight">
                  {currentChatId ? chats.find(c => c.id === currentChatId)?.title : 'MechanicAI Assistant'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPartFinder(true)}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all border border-zinc-200"
              >
                <Package size={14} className="text-blue-600" />
                Find Parts
              </button>
              <button
                onClick={() => setShowWizard(true)}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all border border-zinc-200"
              >
                <Wrench size={14} className="text-emerald-600" />
                Diagnostics
              </button>
              <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-100">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                AI Online
              </div>
            </div>
          </header>

          <Chat
            messages={messages}
            onSendMessage={handleSendMessage}
            isLoading={chatLoading}
          />

          <AnimatePresence>
            {showWizard && (
              <DiagnosticWizard 
                onClose={() => setShowWizard(false)} 
                onSendMessage={handleSendMessage}
              />
            )}
            {showPartFinder && (
              <PartFinder 
                onClose={() => setShowPartFinder(false)} 
                onSendMessage={handleSendMessage}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </ErrorBoundary>
  );
}
