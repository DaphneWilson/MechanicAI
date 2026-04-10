import React, { useState, useRef, useEffect } from 'react';
import { Send, Search, MapPin, Image as ImageIcon, Video as VideoIcon, Mic, Volume2, Loader2, Sparkles, Zap, Paperclip, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';
import { ChatMessage } from '../types';
import { chatWithPro, chatWithLite, searchGrounding, mapsGrounding, generateRepairImage, generateRepairVideo, textToSpeech, getGeminiClient, MODELS } from '../services/gemini';

interface ChatProps {
  messages: ChatMessage[];
  onSendMessage: (role: 'user' | 'model', content: string, metadata?: any) => Promise<void>;
  isLoading: boolean;
}

export function Chat({ messages, onSendMessage, isLoading }: ChatProps) {
  const [input, setInput] = useState('');
  const [modelType, setModelType] = useState<'pro' | 'lite'>('pro');
  const [isGenerating, setIsGenerating] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && !attachedFile) || isGenerating) return;

    const userMessage = input;
    const currentFile = attachedFile;
    setInput('');
    setAttachedFile(null);
    setPreviewUrl(null);
    setIsGenerating(true);

    try {
      await onSendMessage('user', userMessage || (currentFile ? `Analyze this ${currentFile.type.startsWith('image/') ? 'image' : 'video'}` : ''));
      
      let response;
      if (currentFile) {
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(currentFile);
        });
        const base64 = await base64Promise;

        const ai = getGeminiClient();
        const result = await ai.models.generateContent({
          model: MODELS.PRO,
          contents: [{
            parts: [
              { inlineData: { data: base64, mimeType: currentFile.type } },
              { text: userMessage || "Analyze this for automotive repair information." }
            ]
          }],
          config: {
            systemInstruction: "You are an automotive assistant. Analyze the provided media and give repair advice."
          }
        });
        response = result;
      } else {
        if (modelType === 'pro') {
          response = await chatWithPro(userMessage, messages);
        } else {
          response = await chatWithLite(userMessage, messages);
        }
      }

      const metadata: any = {};
      if (response.candidates?.[0]?.groundingMetadata) {
        metadata.groundingChunks = response.candidates[0].groundingMetadata.groundingChunks;
      }

      await onSendMessage('model', response.text || 'No response generated.', metadata);
    } catch (error) {
      console.error('Chat error:', error);
      await onSendMessage('model', 'Error: Failed to generate response. Please check your connection and API key.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToolAction = async (type: 'search' | 'maps' | 'image' | 'video') => {
    const userMessage = input.trim();
    const lastMessage = messages.length > 0 ? messages[messages.length - 1].content : '';
    const prompt = userMessage || lastMessage;

    if (!prompt || isGenerating) return;
    
    setInput('');
    setIsGenerating(true);
    
    try {
      if (userMessage) {
        await onSendMessage('user', userMessage);
      }
      
      let response;
      let metadata: any = {};

      switch (type) {
        case 'search':
          response = await searchGrounding(prompt);
          metadata.groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
          await onSendMessage('model', response.text || 'Search results found.', metadata);
          break;
        case 'maps':
          response = await mapsGrounding(prompt);
          metadata.groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
          await onSendMessage('model', response.text || 'Map locations found.', metadata);
          break;
        case 'image':
          const imageUrl = await generateRepairImage(prompt);
          metadata.imageUrl = imageUrl;
          await onSendMessage('model', `Generated repair visualization for: "${prompt}"`, metadata);
          break;
        case 'video':
          const videoUrl = await generateRepairVideo(prompt);
          metadata.videoUrl = videoUrl;
          await onSendMessage('model', `Generated repair video for: "${prompt}"`, metadata);
          break;
      }
    } catch (error) {
      console.error('Tool error:', error);
      await onSendMessage('model', 'Error: Failed to perform tool action.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateVideoFromContext = async (message: string) => {
    setIsGenerating(true);
    try {
      // Derive a prompt from the message context
      const prompt = `A short, clear technical repair video showing: ${message.slice(0, 300)}. 
      The video should be professional, instructional, and focus on the automotive repair steps.`;
      
      const videoUrl = await generateRepairVideo(prompt);
      if (videoUrl) {
        await onSendMessage('model', `I've generated a video guide based on our discussion:`, { videoUrl });
      }
    } catch (error) {
      console.error('Video generation error:', error);
      await onSendMessage('model', 'Error: Failed to generate repair video guide.');
    } finally {
      setIsGenerating(false);
    }
  };

  const playTTS = async (text: string) => {
    try {
      const audioUrl = await textToSpeech(text);
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.play();
      }
    } catch (error) {
      console.error('TTS error:', error);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-zinc-950 relative">
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-6">
            <div className="w-20 h-20 bg-neon-green/10 rounded-3xl flex items-center justify-center shadow-inner border border-neon-green/20">
              <Sparkles size={40} className="text-neon-green" />
            </div>
            <h2 className="text-3xl font-bold text-zinc-100">AutoFix AI Assistant</h2>
            <p className="text-zinc-400 text-lg">
              Knowledge of every service repair manual at your fingertips. Ask about diagnostics, parts, or repair steps.
            </p>
            <div className="grid grid-cols-2 gap-4 w-full">
              {[
                "How do I replace a timing belt on a 2015 Honda Civic?",
                "What are the torque specs for a Ford F-150 cylinder head?",
                "Diagnose a squealing sound when turning the wheel.",
                "Find nearby auto parts stores for brake pads."
              ].map((suggestion, i) => (
                <button
                  key={i}
                  onClick={() => setInput(suggestion)}
                  className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-sm text-left hover:border-neon-green hover:shadow-[0_0_10px_rgba(57,255,20,0.2)] transition-all text-zinc-300"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[85%] rounded-2xl p-4 ${
              msg.role === 'user' 
                ? 'bg-neon-green text-zinc-950 shadow-lg shadow-neon-green/20' 
                : 'bg-zinc-900 border border-zinc-800 text-zinc-100 shadow-sm'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-bold uppercase tracking-wider ${msg.role === 'user' ? 'text-zinc-900/60' : 'text-zinc-500'}`}>
                  {msg.role === 'user' ? 'You' : 'AutoFix AI'}
                </span>
                {msg.role === 'model' && (
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => handleGenerateVideoFromContext(msg.content)}
                      disabled={isGenerating}
                      className="p-1 hover:bg-zinc-800 rounded-md transition-all text-zinc-500 hover:text-neon-orange disabled:opacity-50"
                      title="Generate Video Guide"
                    >
                      <VideoIcon size={14} />
                    </button>
                    <button 
                      onClick={() => playTTS(msg.content)}
                      className="p-1 hover:bg-zinc-800 rounded-md transition-all text-zinc-500 hover:text-neon-green"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                )}
              </div>
              
              <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert' : 'prose-invert'}`}>
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>

              {msg.metadata?.imageUrl && (
                <div className="mt-4 rounded-xl overflow-hidden border border-zinc-200 shadow-inner">
                  <img src={msg.metadata.imageUrl} alt="Repair visualization" className="w-full h-auto" />
                </div>
              )}

              {msg.metadata?.videoUrl && (
                <div className="mt-4 rounded-xl overflow-hidden border border-zinc-200 shadow-inner">
                  <video src={msg.metadata.videoUrl} controls className="w-full h-auto" />
                </div>
              )}

              {msg.metadata?.groundingChunks && (
                <div className="mt-4 pt-4 border-t border-zinc-100">
                  <p className="text-xs font-bold text-zinc-400 uppercase mb-2">Sources & Links</p>
                  <div className="flex flex-wrap gap-2">
                    {msg.metadata.groundingChunks.map((chunk: any, idx: number) => (
                      chunk.web && (
                        <a
                          key={idx}
                          href={chunk.web.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs py-1 px-2 bg-zinc-800 hover:bg-neon-green/10 text-neon-green rounded-md border border-zinc-700 transition-all flex items-center gap-1"
                        >
                          <Search size={10} />
                          {chunk.web.title || 'Source'}
                        </a>
                      )
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-zinc-950 border-t border-zinc-900 shadow-2xl">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModelType('pro')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                modelType === 'pro' ? 'bg-neon-green text-zinc-950' : 'bg-zinc-900 text-zinc-500 hover:bg-zinc-800'
              }`}
            >
              <Sparkles size={14} />
              Pro (Thinking)
            </button>
            <button
              onClick={() => setModelType('lite')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                modelType === 'lite' ? 'bg-neon-green text-zinc-950' : 'bg-zinc-900 text-zinc-500 hover:bg-zinc-800'
              }`}
            >
              <Zap size={14} />
              Fast (Lite)
            </button>
            <div className="h-4 w-px bg-zinc-800 mx-1" />
            <button
              onClick={() => handleToolAction('search')}
              disabled={(!input.trim() && messages.length === 0) || isGenerating}
              className="p-2 text-zinc-500 hover:text-neon-blue hover:bg-neon-blue/10 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              title="Search Repair Manuals"
            >
              <Search size={18} />
            </button>
            <button
              onClick={() => handleToolAction('maps')}
              disabled={(!input.trim() && messages.length === 0) || isGenerating}
              className="p-2 text-zinc-500 hover:text-neon-green hover:bg-neon-green/10 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              title="Find Nearby Parts/Shops"
            >
              <MapPin size={18} />
            </button>
            <button
              onClick={() => handleToolAction('image')}
              disabled={(!input.trim() && messages.length === 0) || isGenerating}
              className="p-2 text-zinc-500 hover:text-neon-pink hover:bg-neon-pink/10 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              title="Generate Repair Diagram"
            >
              <ImageIcon size={18} />
            </button>
            <button
              onClick={() => handleToolAction('video')}
              disabled={(!input.trim() && messages.length === 0) || isGenerating}
              className="p-2 text-zinc-500 hover:text-neon-orange hover:bg-neon-orange/10 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              title="Generate Repair Video"
            >
              <VideoIcon size={18} />
            </button>
          </div>

          <form onSubmit={handleSend} className="relative">
            <AnimatePresence>
              {previewUrl && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute bottom-full mb-4 left-0 p-2 bg-white border border-zinc-200 rounded-xl shadow-xl z-10"
                >
                  <button
                    type="button"
                    onClick={() => { setAttachedFile(null); setPreviewUrl(null); }}
                    className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-lg"
                  >
                    <X size={12} />
                  </button>
                  {attachedFile?.type.startsWith('image/') ? (
                    <img src={previewUrl} className="w-32 h-32 object-cover rounded-lg" alt="Preview" />
                  ) : (
                    <div className="w-32 h-32 bg-zinc-100 rounded-lg flex flex-col items-center justify-center text-zinc-500">
                      <VideoIcon size={24} />
                      <span className="text-[10px] mt-1 truncate w-full px-2 text-center">{attachedFile?.name}</span>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center gap-3 bg-zinc-900 rounded-2xl p-2 border border-zinc-800 focus-within:border-neon-green focus-within:ring-2 focus-within:ring-neon-green/20 transition-all">
              <label className="p-2 text-zinc-500 hover:text-neon-green cursor-pointer transition-all">
                <Paperclip size={20} />
                <input type="file" className="hidden" onChange={handleFileChange} accept="image/*,video/*" />
              </label>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about a repair or diagnosis..."
                className="flex-1 bg-transparent border-none focus:ring-0 text-neon-green font-bold py-2 placeholder:text-zinc-600"
                disabled={isGenerating}
              />
              <button
                type="submit"
                disabled={(!input.trim() && !attachedFile) || isGenerating}
                className={`p-3 rounded-xl transition-all ${
                  (!input.trim() && !attachedFile) || isGenerating
                    ? 'bg-zinc-800 text-zinc-600'
                    : 'bg-neon-green text-zinc-950 shadow-lg shadow-neon-green/20 hover:bg-white'
                }`}
              >
                {isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
              </button>
            </div>
          </form>
          
          <div className="flex items-center justify-center gap-4 text-[10px] text-zinc-400 font-bold uppercase tracking-widest">
            <span className="flex items-center gap-1"><Mic size={10} /> Voice Mode Available</span>
            <span className="flex items-center gap-1"><Volume2 size={10} /> TTS Enabled</span>
          </div>
        </div>
      </div>
    </div>
  );
}
