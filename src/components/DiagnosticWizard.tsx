import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ArrowLeft, RotateCcw, Search, BookOpen, Wrench, AlertCircle, CheckCircle2, Loader2, Sparkles, X, Share2, MapPin, Image as ImageIcon, Plus, Save } from 'lucide-react';
import { DIAGNOSTIC_TREES, DiagnosticTree, DiagnosticNode } from '../constants/diagnosticData';
import { searchGrounding, generateRepairImage } from '../services/gemini';
import { Vehicle, UserProfile } from '../types';

interface DiagnosticWizardProps {
  onClose: () => void;
  onSendMessage: (role: 'user' | 'model', content: string, metadata?: any) => Promise<void>;
  initialContext?: { partName: string; commonIssues: string[] } | null;
  userVehicles?: Vehicle[];
  initialVehicle?: Vehicle | null;
  onUpdateProfile?: (updates: Partial<UserProfile>) => Promise<void>;
}

export function DiagnosticWizard({ onClose, onSendMessage, initialContext, userVehicles = [], initialVehicle, onUpdateProfile }: DiagnosticWizardProps) {
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(null);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [result, setResult] = useState<{ cause: string; procedure: string; searchQuery: string } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<any>(null);
  const [aiDiagnostic, setAiDiagnostic] = useState<{ title: string; steps: any[]; finalRecommendation: string } | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [locationDiagramUrl, setLocationDiagramUrl] = useState<string | null>(null);
  const [isGeneratingDiagram, setIsGeneratingDiagram] = useState(false);
  const [activeVehicle, setActiveVehicle] = useState<Vehicle | null>(initialVehicle || userVehicles[0] || null);
  const [customPartQuery, setCustomPartQuery] = useState('');
  const [isAddingVehicle, setIsAddingVehicle] = useState(false);
  const [newVehicle, setNewVehicle] = useState<Partial<Vehicle>>({
    make: '',
    model: '',
    year: new Date().getFullYear(),
    nickname: ''
  });
  const [addVehicleError, setAddVehicleError] = useState<string | null>(null);

  const selectedTree = selectedTreeId ? DIAGNOSTIC_TREES[selectedTreeId] : null;
  const currentNode = selectedTree && currentNodeId ? selectedTree.nodes[currentNodeId] : null;

  useEffect(() => {
    if (initialContext) {
      handleGenerateAiDiagnostic(initialContext);
    }
  }, [initialContext]);

  const handleGenerateAiDiagnostic = async (context: { partName: string; commonIssues: string[] }) => {
    setIsGeneratingAi(true);
    try {
      const { generateDiagnosticPlan } = await import('../services/gemini');
      const vehicleInfo = activeVehicle ? `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}` : undefined;
      const response = await generateDiagnosticPlan(context.partName, context.commonIssues, vehicleInfo);
      const data = JSON.parse(response.text);
      setAiDiagnostic(data);
    } catch (error) {
      console.error('AI Diagnostic error:', error);
    } finally {
      setIsGeneratingAi(false);
    }
  };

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
      setLocationDiagramUrl(null);
    }
  };

  const handleGenerateLocationDiagram = async (partName: string) => {
    setIsGeneratingDiagram(true);
    try {
      const vehicleInfo = activeVehicle ? `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}` : 'a modern vehicle';
      const prompt = `A technical schematic diagram showing the exact location of the ${partName} in a ${vehicleInfo}. 
      The diagram should be clear, professional, and highlight the part's position relative to major engine or chassis components. 
      Use a clean, technical illustration style.`;
      
      const url = await generateRepairImage(prompt, "16:9", "1K");
      setLocationDiagramUrl(url);
    } catch (error) {
      console.error('Diagram generation error:', error);
    } finally {
      setIsGeneratingDiagram(false);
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
    let summary = '';
    let metadata = {};

    if (aiDiagnostic) {
      summary = `**AI Diagnostic: ${aiDiagnostic.title}**\n\n**Steps:**\n${aiDiagnostic.steps.map((s, i) => `${i + 1}. **${s.check}**\n   - Method: ${s.method}\n   - Interpretation: ${s.interpretation}`).join('\n\n')}\n\n**Final Recommendation:** ${aiDiagnostic.finalRecommendation}`;
    } else if (result && selectedTree) {
      const diagnosticPath = history.map(nodeId => {
        const node = selectedTree.nodes[nodeId];
        return `- ${node.question}`;
      }).join('\n');

      summary = `**Diagnostic Result: ${selectedTree.title}**\n\n${diagnosticPath ? `**Diagnostic Path:**\n${diagnosticPath}\n\n` : ''}**Potential Cause:** ${result.cause}\n\n**Recommended Procedure:** ${result.procedure}\n\n${searchResult?.text || ''}`;
      metadata = {
        groundingChunks: searchResult?.links || []
      };
    } else {
      return;
    }
    
    await onSendMessage('model', summary, metadata);
    onClose();
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;

    if (!newVehicle.make || !newVehicle.model || !newVehicle.year) {
      setAddVehicleError('Please fill in make, model, and year.');
      return;
    }

    const vehicle: Vehicle = {
      id: crypto.randomUUID(),
      make: newVehicle.make!,
      model: newVehicle.model!,
      year: Number(newVehicle.year),
      ...(newVehicle.nickname && { nickname: newVehicle.nickname })
    };

    await onUpdateProfile({
      vehicles: [...userVehicles, vehicle]
    });

    setActiveVehicle(vehicle);
    setIsAddingVehicle(false);
    setNewVehicle({ make: '', model: '', year: new Date().getFullYear(), nickname: '' });
    setAddVehicleError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-zinc-950 w-full max-w-2xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col h-full md:h-auto md:max-h-[90vh] border border-zinc-800"
      >
        <div className="p-4 md:p-6 border-b border-zinc-900 flex items-center justify-between bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-neon-green rounded-lg md:rounded-xl flex items-center justify-center text-zinc-950 shadow-lg shadow-neon-green/20">
              <Wrench size={20} />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-bold text-zinc-100">Diagnostic Wizard</h2>
              <p className="text-[10px] md:text-xs text-zinc-500 font-medium uppercase tracking-wider">Step-by-step repair guidance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-full transition-all text-zinc-500 hover:text-neon-green"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mb-6 space-y-4">
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-neon-purple/20 text-neon-purple rounded-lg flex items-center justify-center">
                  <MapPin size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Active Vehicle</p>
                  <p className="text-sm font-bold text-zinc-100 truncate max-w-[150px] sm:max-w-none">
                    {activeVehicle ? `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}` : 'Generic / Other'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={activeVehicle?.id || ''}
                  onChange={(e) => setActiveVehicle(userVehicles.find(v => v.id === e.target.value) || null)}
                  className="bg-zinc-800 border border-zinc-700 text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-neon-purple transition-all"
                >
                  {userVehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.year} {v.make} {v.model}</option>
                  ))}
                  <option value="">Generic / Other</option>
                </select>
                <button
                  onClick={() => setIsAddingVehicle(!isAddingVehicle)}
                  className={`p-1.5 rounded-lg border transition-all ${isAddingVehicle ? 'bg-neon-purple text-white border-neon-purple' : 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:border-neon-purple hover:text-neon-purple'}`}
                  title="Add New Vehicle"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isAddingVehicle && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddVehicle}
                  className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4 overflow-hidden"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Make</label>
                      <input
                        type="text"
                        value={newVehicle.make}
                        onChange={e => setNewVehicle({ ...newVehicle, make: e.target.value })}
                        placeholder="e.g. Honda"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-neon-purple outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Model</label>
                      <input
                        type="text"
                        value={newVehicle.model}
                        onChange={e => setNewVehicle({ ...newVehicle, model: e.target.value })}
                        placeholder="e.g. Civic"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-neon-purple outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Year</label>
                      <input
                        type="number"
                        value={newVehicle.year}
                        onChange={e => setNewVehicle({ ...newVehicle, year: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-neon-purple outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Nickname</label>
                      <input
                        type="text"
                        value={newVehicle.nickname}
                        onChange={e => setNewVehicle({ ...newVehicle, nickname: e.target.value })}
                        placeholder="e.g. My Car"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-neon-purple outline-none transition-all text-sm text-white"
                      />
                    </div>
                  </div>

                  {addVehicleError && (
                    <div className="flex items-center gap-2 text-red-400 text-xs font-medium">
                      <AlertCircle size={14} />
                      {addVehicleError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-neon-purple text-white rounded-lg text-sm font-bold hover:bg-white hover:text-neon-purple transition-all"
                    >
                      <Save size={16} />
                      Save & Select
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingVehicle(false)}
                      className="px-4 py-2 bg-zinc-800 text-zinc-400 rounded-lg text-sm font-bold hover:bg-zinc-700 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            {isGeneratingAi ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-12 text-center"
              >
                <Loader2 size={48} className="animate-spin text-neon-green mb-4" />
                <p className="text-zinc-300 font-medium">Generating AI Diagnostic Plan...</p>
                <p className="text-zinc-500 text-sm mt-2">Analyzing {initialContext?.partName} and common issues...</p>
              </motion.div>
            ) : aiDiagnostic ? (
              <motion.div
                key="ai-result"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="p-4 bg-neon-green/10 border border-neon-green/20 rounded-2xl">
                  <div className="flex items-center gap-3 mb-2">
                    <Sparkles size={20} className="text-neon-green" />
                    <h3 className="font-bold text-neon-green">{aiDiagnostic.title}</h3>
                  </div>
                  <p className="text-zinc-400 text-sm">This diagnostic plan was generated by AI based on the identified part and its common issues.</p>
                </div>

                <div className="space-y-4">
                  {aiDiagnostic.steps.map((step, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-neon-green/20 text-neon-green rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {index + 1}
                        </div>
                        <div className="space-y-2">
                          <h4 className="font-bold text-zinc-100">{step.check}</h4>
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Method</p>
                            <p className="text-sm text-zinc-400">{step.method}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Interpretation</p>
                            <p className="text-sm text-zinc-400">{step.interpretation}</p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="p-4 bg-zinc-900 text-white rounded-2xl border border-neon-green/20">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 size={18} className="text-neon-green" />
                    <h4 className="font-bold">Final Recommendation</h4>
                  </div>
                  <p className="text-zinc-300 text-sm leading-relaxed">{aiDiagnostic.finalRecommendation}</p>
                </div>

                {/* Location Diagram Section */}
                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl overflow-hidden">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <MapPin size={20} className="text-neon-purple" />
                      <h4 className="font-bold">Part Location Diagram</h4>
                    </div>
                    {!locationDiagramUrl && !isGeneratingDiagram && (
                      <button
                        onClick={() => handleGenerateLocationDiagram(initialContext?.partName || 'identified part')}
                        className="text-xs py-1.5 px-3 bg-neon-purple/10 text-neon-purple rounded-lg border border-neon-purple/20 hover:bg-neon-purple hover:text-white transition-all font-bold"
                      >
                        Generate Diagram
                      </button>
                    )}
                  </div>

                  {isGeneratingDiagram ? (
                    <div className="py-12 flex flex-col items-center justify-center space-y-4">
                      <Loader2 size={32} className="animate-spin text-neon-purple" />
                      <p className="text-xs text-zinc-500 animate-pulse uppercase tracking-widest font-bold">Generating technical schematic...</p>
                    </div>
                  ) : locationDiagramUrl ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-4"
                    >
                      <div className="aspect-video bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden relative group">
                        <img 
                          src={locationDiagramUrl} 
                          alt="Part Location Diagram" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button 
                            onClick={() => window.open(locationDiagramUrl, '_blank')}
                            className="p-3 bg-white/10 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-all"
                          >
                            <ImageIcon size={24} />
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-500 text-center italic">AI-generated schematic for reference. Always verify with official service manuals.</p>
                    </motion.div>
                  ) : (
                    <div className="py-8 text-center border-2 border-dashed border-zinc-800 rounded-2xl">
                      <p className="text-xs text-zinc-500">Generate a visual diagram to see where this part is located.</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleExportToChat}
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-neon-green text-zinc-950 rounded-xl font-bold hover:bg-white transition-all shadow-lg shadow-neon-green/20"
                  >
                    <Share2 size={18} />
                    Export to Chat
                  </button>
                  <button
                    onClick={() => {
                      setAiDiagnostic(null);
                      setSelectedTreeId(null);
                    }}
                    className="px-6 py-3 bg-zinc-900 text-zinc-400 rounded-xl font-bold hover:bg-zinc-800 transition-all border border-zinc-800"
                  >
                    Start Over
                  </button>
                </div>
              </motion.div>
            ) : !selectedTreeId ? (
              <motion.div
                key="tree-selection"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-zinc-100">Ask AI for a Custom Diagnostic Plan:</h3>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
                      <input
                        type="text"
                        value={customPartQuery}
                        onChange={(e) => setCustomPartQuery(e.target.value)}
                        placeholder="Enter part name (e.g., Alternator, Brake Pads)..."
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl py-4 pl-12 pr-4 text-white focus:outline-none focus:border-neon-green transition-all"
                        onKeyDown={(e) => e.key === 'Enter' && handleGenerateAiDiagnostic({ partName: customPartQuery, commonIssues: [] })}
                      />
                    </div>
                    <button
                      onClick={() => handleGenerateAiDiagnostic({ partName: customPartQuery, commonIssues: [] })}
                      disabled={!customPartQuery.trim()}
                      className="px-6 bg-neon-green text-zinc-950 rounded-2xl font-bold hover:bg-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Ask AI
                    </button>
                  </div>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Or select a common issue below:</p>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {Object.values(DIAGNOSTIC_TREES).map((tree) => (
                    <button
                      key={tree.id}
                      onClick={() => handleSelectTree(tree.id)}
                      className="flex items-center justify-between p-5 bg-zinc-900 border border-zinc-800 rounded-2xl hover:border-neon-green hover:bg-neon-green/5 transition-all group text-left"
                    >
                      <div className="flex-1">
                        <h4 className="font-bold text-zinc-100 group-hover:text-neon-green">{tree.title}</h4>
                        <p className="text-sm text-zinc-500">{tree.description}</p>
                      </div>
                      <ChevronRight className="text-zinc-700 group-hover:text-neon-green transition-all" />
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
                <div className="bg-neon-green/10 border border-neon-green/20 p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-neon-green">
                    <CheckCircle2 size={24} />
                    <h3 className="text-xl font-bold">Diagnostic Complete</h3>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-neon-green/60 uppercase tracking-widest mb-1">Potential Cause</p>
                      <p className="text-lg font-bold text-zinc-100">{result.cause}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-neon-green/60 uppercase tracking-widest mb-1">Recommended Procedure</p>
                      <p className="text-zinc-400 leading-relaxed">{result.procedure}</p>
                    </div>
                  </div>
                </div>

                {/* Location Diagram Section */}
                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl overflow-hidden">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <MapPin size={20} className="text-neon-purple" />
                      <h4 className="font-bold">Part Location Diagram</h4>
                    </div>
                    {!locationDiagramUrl && !isGeneratingDiagram && (
                      <button
                        onClick={() => handleGenerateLocationDiagram(result.cause)}
                        className="text-xs py-1.5 px-3 bg-neon-purple/10 text-neon-purple rounded-lg border border-neon-purple/20 hover:bg-neon-purple hover:text-white transition-all font-bold"
                      >
                        Generate Diagram
                      </button>
                    )}
                  </div>

                  {isGeneratingDiagram ? (
                    <div className="py-12 flex flex-col items-center justify-center space-y-4">
                      <Loader2 size={32} className="animate-spin text-neon-purple" />
                      <p className="text-xs text-zinc-500 animate-pulse uppercase tracking-widest font-bold">Generating technical schematic...</p>
                    </div>
                  ) : locationDiagramUrl ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-4"
                    >
                      <div className="aspect-video bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden relative group">
                        <img 
                          src={locationDiagramUrl} 
                          alt="Part Location Diagram" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button 
                            onClick={() => window.open(locationDiagramUrl, '_blank')}
                            className="p-3 bg-white/10 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-all"
                          >
                            <ImageIcon size={24} />
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-500 text-center italic">AI-generated schematic for reference. Always verify with official service manuals.</p>
                    </motion.div>
                  ) : (
                    <div className="py-8 text-center border-2 border-dashed border-zinc-800 rounded-2xl">
                      <p className="text-xs text-zinc-500">Generate a visual diagram to see where this part is located.</p>
                    </div>
                  )}
                </div>

                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <BookOpen size={20} className="text-neon-blue" />
                      <h4 className="font-bold">Service Manual Links</h4>
                    </div>
                    {isSearching && <Loader2 size={16} className="animate-spin text-neon-blue" />}
                  </div>

                  {isSearching ? (
                    <div className="py-8 flex flex-col items-center justify-center text-zinc-500 space-y-2">
                      <p className="text-sm animate-pulse">Searching official repair databases...</p>
                    </div>
                  ) : searchResult ? (
                    <div className="space-y-4">
                      <p className="text-sm text-zinc-400 leading-relaxed italic">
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
                              className="text-xs py-2 px-3 bg-zinc-800 border border-zinc-700 rounded-xl hover:border-neon-blue hover:text-neon-blue transition-all flex items-center gap-2 shadow-sm"
                            >
                              <Search size={12} />
                              {link.web.title || 'Manual Section'}
                            </a>
                          )
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500 text-center py-4">No specific manual links found.</p>
                  )}
                </div>

                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <Sparkles size={20} className="text-neon-green" />
                      <h4 className="font-bold">AI Diagnostic Plan</h4>
                    </div>
                    <button
                      onClick={() => handleGenerateAiDiagnostic({ partName: result.cause, commonIssues: [] })}
                      className="text-xs py-1.5 px-3 bg-neon-green/10 text-neon-green rounded-lg border border-neon-green/20 hover:bg-neon-green hover:text-white transition-all font-bold"
                    >
                      Generate Detailed Plan
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500">Get a step-by-step procedure for this specific cause.</p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleReset}
                    className="flex-1 flex items-center justify-center gap-2 py-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-2xl font-bold transition-all border border-zinc-800"
                  >
                    <RotateCcw size={18} />
                    Start Over
                  </button>
                  <button
                    onClick={handleExportToChat}
                    className="flex-1 flex items-center justify-center gap-2 py-4 bg-neon-green hover:bg-white text-zinc-950 rounded-2xl font-bold transition-all shadow-lg shadow-neon-green/20"
                  >
                    <Share2 size={18} />
                    Export to Chat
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
                  <div className="flex items-center gap-2 text-neon-green mb-2">
                    <AlertCircle size={16} />
                    <span className="text-xs font-bold uppercase tracking-widest">{selectedTree.title}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-zinc-100 leading-tight">
                    {currentNode?.question}
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {currentNode?.options.map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleOptionClick(option)}
                      className="flex items-center justify-between p-5 bg-zinc-900 border-2 border-zinc-800 rounded-2xl hover:border-neon-green hover:bg-neon-green/5 transition-all group text-left"
                    >
                      <span className="font-bold text-zinc-300 group-hover:text-neon-green">{option.label}</span>
                      <ChevronRight className="text-zinc-700 group-hover:text-neon-green transition-all" />
                    </button>
                  ))}
                </div>

                <div className="pt-8 border-t border-zinc-900">
                  <button
                    onClick={() => handleGenerateAiDiagnostic({ partName: selectedTree.title, commonIssues: [] })}
                    className="w-full flex items-center justify-center gap-2 py-4 bg-zinc-900/50 hover:bg-neon-green/10 text-zinc-500 hover:text-neon-green rounded-2xl font-bold transition-all border border-dashed border-zinc-800 hover:border-neon-green/50"
                  >
                    <Sparkles size={18} />
                    Not sure? Ask AI for a custom plan for {selectedTree.title}
                  </button>
                </div>

                <div className="pt-4 flex items-center justify-between border-t border-zinc-900">
                  <button
                    onClick={handleBack}
                    className="flex items-center gap-2 text-zinc-500 hover:text-zinc-300 font-bold text-sm transition-all"
                  >
                    <ArrowLeft size={16} />
                    Back
                  </button>
                  <div className="flex gap-1">
                    {Object.keys(selectedTree.nodes).map((nodeId, idx) => (
                      <div
                        key={nodeId}
                        className={`h-1.5 rounded-full transition-all ${
                          nodeId === currentNodeId ? 'w-8 bg-neon-green' : 'w-2 bg-zinc-800'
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
