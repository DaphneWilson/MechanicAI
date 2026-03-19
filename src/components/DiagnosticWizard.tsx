import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ArrowLeft, RotateCcw, Search, BookOpen, Wrench, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { DIAGNOSTIC_TREES, DiagnosticTree, DiagnosticNode } from '../constants/diagnosticData';
import { searchGrounding } from '../services/gemini';

interface DiagnosticWizardProps {
  onClose: () => void;
  onSendMessage: (role: 'user' | 'model', content: string, metadata?: any) => Promise<void>;
}

export function DiagnosticWizard({ onClose, onSendMessage }: DiagnosticWizardProps) {
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(null);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [result, setResult] = useState<{ cause: string; procedure: string; searchQuery: string } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<any>(null);

  const selectedTree = selectedTreeId ? DIAGNOSTIC_TREES[selectedTreeId] : null;
  const currentNode = selectedTree && currentNodeId ? selectedTree.nodes[currentNodeId] : null;

  const handleSelectTree = (id: string) => {
    setSelectedTreeId(id);
    setCurrentNodeId(DIAGNOSTIC_TREES[id].startNodeId);
    setHistory([]);
    setResult(null);
    setSearchResult(null);
  };

  const handleOptionClick = (option: any) => {
    if (option.result) {
      setResult(option.result);
      handleFetchManualLinks(option.result.searchQuery);
    } else if (option.nextId) {
      setHistory([...history, currentNodeId!]);
      setCurrentNodeId(option.nextId);
    }
  };

  const handleBack = () => {
    if (result) {
      setResult(null);
      setSearchResult(null);
      return;
    }
    if (history.length > 0) {
      const prevId = history[history.length - 1];
      setHistory(history.slice(0, -1));
      setCurrentNodeId(prevId);
    } else {
      setSelectedTreeId(null);
      setCurrentNodeId(null);
    }
  };

  const handleReset = () => {
    if (selectedTreeId) {
      setCurrentNodeId(DIAGNOSTIC_TREES[selectedTreeId].startNodeId);
      setHistory([]);
      setResult(null);
      setSearchResult(null);
    }
  };

  const handleFetchManualLinks = async (query: string) => {
    setIsSearching(true);
    try {
      const response = await searchGrounding(`Find official service manual repair procedures and technical data for: ${query}`);
      setSearchResult({
        text: response.text,
        links: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
      });
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleExportToChat = async () => {
    if (!result || !selectedTree) return;
    
    const summary = `**Diagnostic Result: ${selectedTree.title}**\n\n**Potential Cause:** ${result.cause}\n\n**Recommended Procedure:** ${result.procedure}\n\n${searchResult?.text || ''}`;
    const metadata = {
      groundingChunks: searchResult?.links || []
    };
    
    await onSendMessage('model', summary, metadata);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-900/20">
              <Wrench size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">Diagnostic Wizard</h2>
              <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Step-by-step repair guidance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-200 rounded-full transition-all text-zinc-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {!selectedTreeId ? (
              <motion.div
                key="tree-selection"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-bold text-zinc-800 mb-4">Select a common issue to diagnose:</h3>
                <div className="grid grid-cols-1 gap-3">
                  {Object.values(DIAGNOSTIC_TREES).map((tree) => (
                    <button
                      key={tree.id}
                      onClick={() => handleSelectTree(tree.id)}
                      className="flex items-center justify-between p-5 bg-zinc-50 border border-zinc-200 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group text-left"
                    >
                      <div className="flex-1">
                        <h4 className="font-bold text-zinc-900 group-hover:text-emerald-700">{tree.title}</h4>
                        <p className="text-sm text-zinc-500">{tree.description}</p>
                      </div>
                      <ChevronRight className="text-zinc-300 group-hover:text-emerald-500 transition-all" />
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : result ? (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6"
              >
                <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-emerald-700">
                    <CheckCircle2 size={24} />
                    <h3 className="text-xl font-bold">Diagnostic Complete</h3>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-1">Potential Cause</p>
                      <p className="text-lg font-bold text-zinc-900">{result.cause}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-1">Recommended Procedure</p>
                      <p className="text-zinc-700 leading-relaxed">{result.procedure}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-50 border border-zinc-200 p-6 rounded-3xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-800">
                      <BookOpen size={20} className="text-emerald-600" />
                      <h4 className="font-bold">Service Manual Links</h4>
                    </div>
                    {isSearching && <Loader2 size={16} className="animate-spin text-emerald-600" />}
                  </div>

                  {isSearching ? (
                    <div className="py-8 flex flex-col items-center justify-center text-zinc-400 space-y-2">
                      <p className="text-sm animate-pulse">Searching official repair databases...</p>
                    </div>
                  ) : searchResult ? (
                    <div className="space-y-4">
                      <p className="text-sm text-zinc-600 leading-relaxed italic">
                        {searchResult.text}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {searchResult.links.map((link: any, idx: number) => (
                          link.web && (
                            <a
                              key={idx}
                              href={link.web.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs py-2 px-3 bg-white border border-zinc-200 rounded-xl hover:border-emerald-500 hover:text-emerald-700 transition-all flex items-center gap-2 shadow-sm"
                            >
                              <Search size={12} />
                              {link.web.title || 'Manual Section'}
                            </a>
                          )
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-400 text-center py-4">No specific manual links found.</p>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleReset}
                    className="flex-1 flex items-center justify-center gap-2 py-4 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-2xl font-bold transition-all"
                  >
                    <RotateCcw size={18} />
                    Start Over
                  </button>
                  <button
                    onClick={handleExportToChat}
                    className="flex-1 flex items-center justify-center gap-2 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-emerald-900/20"
                  >
                    <CheckCircle2 size={18} />
                    Save to Chat
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="node"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-emerald-600 mb-2">
                    <AlertCircle size={16} />
                    <span className="text-xs font-bold uppercase tracking-widest">{selectedTree.title}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-zinc-900 leading-tight">
                    {currentNode?.question}
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {currentNode?.options.map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleOptionClick(option)}
                      className="flex items-center justify-between p-5 bg-white border-2 border-zinc-100 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group text-left"
                    >
                      <span className="font-bold text-zinc-700 group-hover:text-emerald-700">{option.label}</span>
                      <ChevronRight className="text-zinc-300 group-hover:text-emerald-500 transition-all" />
                    </button>
                  ))}
                </div>

                <div className="pt-4 flex items-center justify-between border-t border-zinc-100">
                  <button
                    onClick={handleBack}
                    className="flex items-center gap-2 text-zinc-400 hover:text-zinc-600 font-bold text-sm transition-all"
                  >
                    <ArrowLeft size={16} />
                    Back
                  </button>
                  <div className="flex gap-1">
                    {Object.keys(selectedTree.nodes).map((nodeId, idx) => (
                      <div
                        key={nodeId}
                        className={`h-1.5 rounded-full transition-all ${
                          nodeId === currentNodeId ? 'w-8 bg-emerald-500' : 'w-2 bg-zinc-200'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}

function X({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  );
}
