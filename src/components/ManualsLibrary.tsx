import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, BookOpen, ChevronRight, Loader2, X, FileText, Hammer, Info, AlertTriangle, Printer, Download, Share2, Bookmark, BookmarkCheck, ChevronLeft, Menu, Star, Save, Edit3, Bell } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { generateManualTOC, generateManualSection, generateQuickSpecs, generateSafetyAlerts } from '../services/gemini';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, serverTimestamp, doc, getDoc, updateDoc } from 'firebase/firestore';
import { Manual, ManualSection, Vehicle, UserProfile, Bookmark as BookmarkType } from '../types';

interface ManualsLibraryProps {
  onClose: () => void;
  userVehicles?: Vehicle[];
  initialVehicle?: Vehicle | null;
  profile?: UserProfile | null;
  onUpdateProfile?: (updates: Partial<UserProfile>) => Promise<void>;
}

export default function ManualsLibrary({ onClose, userVehicles = [], initialVehicle = null, profile, onUpdateProfile }: ManualsLibraryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tocSearchQuery, setTocSearchQuery] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(initialVehicle);
  const [currentManual, setCurrentManual] = useState<Manual | null>(null);
  const [activeSection, setActiveSection] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toc, setToc] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [savedManuals, setSavedManuals] = useState<Manual[]>([]);
  const [activeTab, setActiveTab] = useState<'manual' | 'specs' | 'bookmarks' | 'alerts'>('manual');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [sectionNotes, setSectionNotes] = useState('');

  useEffect(() => {
    fetchSavedManuals();
  }, []);

  useEffect(() => {
    if (initialVehicle) {
      handleStartManual(initialVehicle);
    }
  }, [initialVehicle]);

  const fetchSavedManuals = async () => {
    try {
      const q = query(collection(db, 'manuals'));
      const snapshot = await getDocs(q);
      const manuals = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Manual));
      setSavedManuals(manuals);
    } catch (err) {
      console.error('Failed to fetch manuals:', err);
    }
  };

  const handleStartManual = async (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setIsLoading(true);
    setTocSearchQuery('');
    
    // Check if manual already exists in DB
    const existing = savedManuals.find(m => 
      m.make.toLowerCase() === vehicle.make.toLowerCase() && 
      m.model.toLowerCase() === vehicle.model.toLowerCase() && 
      m.year === vehicle.year
    );

    if (existing) {
      setCurrentManual(existing);
      setToc(existing.sections.map(s => s.title));
      setIsLoading(false);
      
      // If quickSpecs or alerts are missing, generate them in background
      if (!existing.quickSpecs || !existing.tsbs || !existing.recalls) {
        const updates: any = {};
        const promises: Promise<any>[] = [];

        if (!existing.quickSpecs) {
          promises.push(generateQuickSpecs(vehicle.make, vehicle.model, vehicle.year).then(specs => {
            updates.quickSpecs = specs;
            return { quickSpecs: specs };
          }));
        }

        if (!existing.tsbs || !existing.recalls) {
          promises.push(generateSafetyAlerts(vehicle.make, vehicle.model, vehicle.year).then(alerts => {
            updates.tsbs = alerts.tsbs;
            updates.recalls = alerts.recalls;
            return alerts;
          }));
        }

        if (promises.length > 0) {
          Promise.all(promises).then(async (results) => {
            const manualRef = doc(db, 'manuals', existing.id);
            await updateDoc(manualRef, updates);
            setCurrentManual(prev => {
              if (!prev) return null;
              let updated = { ...prev };
              results.forEach(res => {
                updated = { ...updated, ...res };
              });
              return updated;
            });
          });
        }
      }
      return;
    }

    // Otherwise generate TOC, Quick Specs, and Alerts
    try {
      const [sections, quickSpecs, alerts] = await Promise.all([
        generateManualTOC(vehicle.make, vehicle.model, vehicle.year),
        generateQuickSpecs(vehicle.make, vehicle.model, vehicle.year),
        generateSafetyAlerts(vehicle.make, vehicle.model, vehicle.year)
      ]);
      
      setToc(sections);
      
      const newManual: Partial<Manual> = {
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        sections: sections.map(title => ({ id: crypto.randomUUID(), title, content: '' })),
        quickSpecs,
        tsbs: alerts.tsbs,
        recalls: alerts.recalls,
        createdAt: serverTimestamp()
      };
      
      const docRef = await addDoc(collection(db, 'manuals'), newManual);
      setCurrentManual({ id: docRef.id, ...newManual } as Manual);
    } catch (err) {
      console.error('Failed to generate manual TOC:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSection = async (index: number) => {
    if (!currentManual || !selectedVehicle) return;
    
    const section = currentManual.sections[index];
    setSectionNotes(section.notes || '');
    if (section.content) {
      setActiveSection(index);
      return;
    }

    setIsGenerating(true);
    try {
      const content = await generateManualSection(
        selectedVehicle.make,
        selectedVehicle.model,
        selectedVehicle.year,
        section.title
      );
      
      const updatedSections = [...currentManual.sections];
      updatedSections[index] = { ...section, content };
      
      const manualRef = doc(db, 'manuals', currentManual.id);
      await updateDoc(manualRef, { sections: updatedSections });
      
      setCurrentManual({ ...currentManual, sections: updatedSections });
      setActiveSection(index);
    } catch (err) {
      console.error('Failed to generate manual section:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleBookmark = async (index: number) => {
    if (!currentManual || !selectedVehicle || !onUpdateProfile) return;
    
    const section = currentManual.sections[index];
    const currentBookmarks = profile?.bookmarks || [];
    const isBookmarked = currentBookmarks.some(b => b.manualId === currentManual.id && b.sectionId === section.id);

    if (isBookmarked) {
      // Remove bookmark
      await onUpdateProfile({
        bookmarks: currentBookmarks.filter(b => !(b.manualId === currentManual.id && b.sectionId === section.id))
      });
    } else {
      // Add bookmark
      const newBookmark: BookmarkType = {
        id: crypto.randomUUID(),
        vehicleId: selectedVehicle.id,
        manualId: currentManual.id,
        sectionId: section.id,
        title: section.title,
        vehicleName: `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`,
        createdAt: new Date().toISOString()
      };
      await onUpdateProfile({
        bookmarks: [...currentBookmarks, newBookmark]
      });
    }
  };

  const saveNotes = async () => {
    if (!currentManual || activeSection === null) return;
    
    setIsSavingNotes(true);
    try {
      const updatedSections = [...currentManual.sections];
      updatedSections[activeSection] = { 
        ...updatedSections[activeSection], 
        notes: sectionNotes 
      };
      
      const manualRef = doc(db, 'manuals', currentManual.id);
      await updateDoc(manualRef, { sections: updatedSections });
      setCurrentManual({ ...currentManual, sections: updatedSections });
    } catch (err) {
      console.error('Failed to save notes:', err);
    } finally {
      setIsSavingNotes(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex flex-col"
    >
      {/* Header */}
      <div className="h-16 border-b border-zinc-800 flex items-center justify-between px-6 bg-zinc-950">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-neon-blue rounded-xl flex items-center justify-center text-black shadow-lg shadow-neon-blue/20">
            <BookOpen size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-100">Repair Database</h2>
            <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-widest">OEM-Grade Technical Library</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-900 rounded-xl transition-all text-zinc-500 hover:text-zinc-100"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="border-r border-zinc-800 bg-zinc-900/30 flex flex-col"
            >
              <div className="p-4 space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                  <input
                    type="text"
                    placeholder="Search database..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-neon-blue transition-all"
                  />
                </div>

                {!currentManual ? (
                  <div className="space-y-6">
                    {userVehicles.length > 0 && (
                      <div>
                        <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 px-2">Your Garage</h3>
                        <div className="space-y-1">
                          {userVehicles.map(v => (
                            <button
                              key={v.id}
                              onClick={() => handleStartManual(v)}
                              className="w-full p-3 hover:bg-zinc-800 rounded-xl text-left transition-all group border border-transparent hover:border-zinc-700"
                            >
                              <div className="text-sm font-bold text-zinc-200 group-hover:text-neon-blue">{v.year} {v.make} {v.model}</div>
                              <div className="text-[10px] text-zinc-500">{v.nickname || 'Primary Vehicle'}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 px-2">Recent Manuals</h3>
                      <div className="space-y-1">
                        {savedManuals.map(m => (
                          <button
                            key={m.id}
                            onClick={() => {
                              setSelectedVehicle({ make: m.make, model: m.model, year: m.year } as Vehicle);
                              setCurrentManual(m);
                              setToc(m.sections.map(s => s.title));
                              setTocSearchQuery('');
                            }}
                            className="w-full p-3 hover:bg-zinc-800 rounded-xl text-left transition-all group border border-transparent hover:border-zinc-700"
                          >
                            <div className="text-sm font-bold text-zinc-200 group-hover:text-neon-blue">{m.year} {m.make} {m.model}</div>
                            <div className="text-[10px] text-zinc-500">Full Technical Manual</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <button
                      onClick={() => {
                        setCurrentManual(null);
                        setSelectedVehicle(null);
                        setActiveSection(null);
                        setTocSearchQuery('');
                      }}
                      className="flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-300 transition-all mb-4 px-2"
                    >
                      <ChevronLeft size={14} />
                      Back to Library
                    </button>
                    
                    <div className="px-2 space-y-3">
                      <div>
                        <h3 className="text-sm font-bold text-zinc-100 mb-1">{selectedVehicle?.year} {selectedVehicle?.make} {selectedVehicle?.model}</h3>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Repair Database</p>
                      </div>

                      <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                        <button
                          onClick={() => setActiveTab('manual')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                            activeTab === 'manual' ? 'bg-zinc-800 text-neon-blue shadow-lg' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <BookOpen size={12} />
                          Manual
                        </button>
                        <button
                          onClick={() => setActiveTab('specs')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                            activeTab === 'specs' ? 'bg-zinc-800 text-neon-purple shadow-lg' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Hammer size={12} />
                          Specs
                        </button>
                        <button
                          onClick={() => setActiveTab('bookmarks')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                            activeTab === 'bookmarks' ? 'bg-zinc-800 text-neon-orange shadow-lg' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Star size={12} />
                          Saved
                        </button>
                        <button
                          onClick={() => setActiveTab('alerts')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                            activeTab === 'alerts' ? 'bg-zinc-800 text-neon-red shadow-lg' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Bell size={12} />
                          Alerts
                        </button>
                      </div>
                      
                      {activeTab === 'manual' && (
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={14} />
                          <input
                            type="text"
                            placeholder="Filter sections..."
                            value={tocSearchQuery}
                            onChange={(e) => setTocSearchQuery(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-1.5 pl-9 pr-4 text-xs focus:outline-none focus:border-neon-blue transition-all"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                      {activeTab === 'manual' ? (
                        toc
                          .map((title, idx) => ({ title, idx }))
                          .filter(item => item.title.toLowerCase().includes(tocSearchQuery.toLowerCase()))
                          .map(({ title, idx }) => (
                          <button
                            key={idx}
                            onClick={() => loadSection(idx)}
                            className={`w-full p-3 rounded-xl text-left transition-all text-xs font-medium border ${
                              activeSection === idx 
                                ? 'bg-neon-blue/10 border-neon-blue/20 text-neon-blue' 
                                : 'hover:bg-zinc-800 border-transparent text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="truncate">{idx + 1}. {title}</span>
                              <div className="flex items-center gap-2">
                                {profile?.bookmarks?.some(b => b.manualId === currentManual.id && b.sectionId === currentManual.sections[idx].id) && (
                                  <Star size={10} className="text-neon-orange fill-neon-orange" />
                                )}
                                {currentManual.sections[idx].content && (
                                  <div className="w-1.5 h-1.5 bg-neon-blue rounded-full shadow-[0_0_8px_rgba(0,243,255,0.5)]" />
                                )}
                              </div>
                            </div>
                          </button>
                        ))
                      ) : activeTab === 'specs' ? (
                        <div className="space-y-4 p-2">
                          {currentManual.quickSpecs ? (
                            Object.entries(
                              currentManual.quickSpecs.reduce((acc, spec) => {
                                if (!acc[spec.category]) acc[spec.category] = [];
                                acc[spec.category].push(spec);
                                return acc;
                              }, {} as Record<string, typeof currentManual.quickSpecs>)
                            ).map(([category, specs]) => (
                              <div key={category} className="space-y-2">
                                <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">{category}</h4>
                                <div className="space-y-1">
                                  {specs.map((spec, sIdx) => (
                                    <div key={sIdx} className="p-2 bg-zinc-900/50 border border-zinc-800 rounded-lg">
                                      <div className="text-[10px] text-zinc-500">{spec.label}</div>
                                      <div className="text-xs font-bold text-zinc-200">{spec.value} {spec.unit}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="py-12 text-center space-y-4">
                              <Loader2 size={24} className="animate-spin text-neon-purple mx-auto" />
                              <p className="text-xs text-zinc-500">Generating quick specs...</p>
                            </div>
                          )}
                        </div>
                      ) : activeTab === 'alerts' ? (
                        <div className="space-y-6 p-2">
                          {currentManual.tsbs || currentManual.recalls ? (
                            <>
                              {currentManual.recalls && currentManual.recalls.length > 0 && (
                                <div className="space-y-3">
                                  <h4 className="text-[10px] font-bold text-red-500 uppercase tracking-widest px-1 flex items-center gap-2">
                                    <AlertTriangle size={12} />
                                    Safety Recalls
                                  </h4>
                                  <div className="space-y-2">
                                    {currentManual.recalls.map((recall) => (
                                      <div key={recall.id} className="p-3 bg-red-500/5 border border-red-500/20 rounded-xl space-y-2">
                                        <div className="flex items-center justify-between">
                                          <span className="text-[10px] font-bold text-red-500 uppercase">{recall.severity} severity</span>
                                          <span className="text-[10px] text-zinc-500">{recall.date}</span>
                                        </div>
                                        <div className="text-xs font-bold text-zinc-200">{recall.title}</div>
                                        <p className="text-[10px] text-zinc-500 leading-relaxed">{recall.description}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {currentManual.tsbs && currentManual.tsbs.length > 0 && (
                                <div className="space-y-3">
                                  <h4 className="text-[10px] font-bold text-neon-blue uppercase tracking-widest px-1 flex items-center gap-2">
                                    <Info size={12} />
                                    Technical Bulletins
                                  </h4>
                                  <div className="space-y-2">
                                    {currentManual.tsbs.map((tsb) => (
                                      <div key={tsb.id} className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2">
                                        <div className="flex items-center justify-between">
                                          <span className={`text-[10px] font-bold uppercase ${
                                            tsb.severity === 'high' ? 'text-neon-orange' : 'text-zinc-500'
                                          }`}>{tsb.severity} severity</span>
                                          <span className="text-[10px] text-zinc-500">{tsb.date}</span>
                                        </div>
                                        <div className="text-xs font-bold text-zinc-200">{tsb.title}</div>
                                        <p className="text-[10px] text-zinc-500 leading-relaxed">{tsb.description}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="py-12 text-center space-y-4">
                              <Loader2 size={24} className="animate-spin text-neon-red mx-auto" />
                              <p className="text-xs text-zinc-500">Checking for safety alerts...</p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {profile?.bookmarks && profile.bookmarks.length > 0 ? (
                            profile.bookmarks.map((bookmark) => (
                              <button
                                key={bookmark.id}
                                onClick={async () => {
                                  let manual = savedManuals.find(m => m.id === bookmark.manualId);
                                  if (!manual) {
                                    // Fetch manual if not in recent list
                                    const manualRef = doc(db, 'manuals', bookmark.manualId);
                                    const manualSnap = await getDoc(manualRef);
                                    if (manualSnap.exists()) {
                                      manual = { id: manualSnap.id, ...manualSnap.data() } as Manual;
                                    }
                                  }
                                  
                                  if (manual) {
                                    setSelectedVehicle({ make: manual.make, model: manual.model, year: manual.year } as Vehicle);
                                    setCurrentManual(manual);
                                    setToc(manual.sections.map(s => s.title));
                                    const sectionIdx = manual.sections.findIndex(s => s.id === bookmark.sectionId);
                                    if (sectionIdx !== -1) {
                                      loadSection(sectionIdx);
                                    }
                                    setActiveTab('manual');
                                  }
                                }}
                                className="w-full p-3 rounded-xl text-left transition-all text-xs font-medium border hover:bg-zinc-800 border-transparent text-zinc-400 hover:text-zinc-200"
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-neon-orange font-bold text-[10px] uppercase tracking-widest">{bookmark.vehicleName}</span>
                                  <Star size={10} className="text-neon-orange fill-neon-orange" />
                                </div>
                                <div className="truncate">{bookmark.title}</div>
                              </button>
                            ))
                          ) : (
                            <div className="py-12 text-center px-4">
                              <Star size={24} className="text-zinc-800 mx-auto mb-3" />
                              <p className="text-xs text-zinc-500">No bookmarked sections yet.</p>
                            </div>
                          )}
                        </div>
                      )}
                      {activeTab === 'manual' && toc.filter(title => title.toLowerCase().includes(tocSearchQuery.toLowerCase())).length === 0 && (
                        <div className="px-4 py-8 text-center">
                          <p className="text-xs text-zinc-500">No matching sections found.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="flex-1 flex flex-col bg-zinc-950 relative">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="absolute left-4 top-4 z-10 p-2 bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-xl text-zinc-500 hover:text-zinc-100 transition-all"
          >
            <Menu size={20} />
          </button>

          <div className="flex-1 overflow-y-auto p-8 md:p-12 custom-scrollbar">
            <div className="max-w-4xl mx-auto">
              {isLoading ? (
                <div className="h-full flex flex-col items-center justify-center space-y-6 py-20">
                  <div className="relative">
                    <div className="w-20 h-20 border-4 border-neon-blue/20 rounded-full animate-spin border-t-neon-blue" />
                    <BookOpen className="absolute inset-0 m-auto text-neon-blue" size={32} />
                  </div>
                  <div className="text-center">
                    <h3 className="text-xl font-bold text-zinc-100 mb-2">Accessing Database...</h3>
                    <p className="text-zinc-500 text-sm">Initializing OEM-level repair structure for this vehicle.</p>
                  </div>
                </div>
              ) : activeSection !== null && currentManual ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-8"
                >
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-6">
                    <div>
                      <h1 className="text-3xl font-bold text-zinc-100 mb-2">{currentManual.sections[activeSection].title}</h1>
                      <div className="flex items-center gap-4 text-xs text-zinc-500 font-medium uppercase tracking-widest">
                        <span>{currentManual.year} {currentManual.make} {currentManual.model}</span>
                        <span className="w-1 h-1 bg-zinc-800 rounded-full" />
                        <span>Section {activeSection + 1} of {currentManual.sections.length}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => toggleBookmark(activeSection)}
                        className={`p-2 rounded-xl transition-all ${
                          profile?.bookmarks?.some(b => b.manualId === currentManual.id && b.sectionId === currentManual.sections[activeSection].id)
                            ? 'bg-neon-orange/10 text-neon-orange' 
                            : 'hover:bg-zinc-900 text-zinc-500 hover:text-neon-orange'
                        }`}
                        title={profile?.bookmarks?.some(b => b.manualId === currentManual.id && b.sectionId === currentManual.sections[activeSection].id) ? "Remove Bookmark" : "Bookmark Section"}
                      >
                        <Star size={18} fill={profile?.bookmarks?.some(b => b.manualId === currentManual.id && b.sectionId === currentManual.sections[activeSection].id) ? "currentColor" : "none"} />
                      </button>
                      <button className="p-2 hover:bg-zinc-900 rounded-xl text-zinc-500 hover:text-neon-blue transition-all" title="Print Section">
                        <Printer size={18} />
                      </button>
                      <button className="p-2 hover:bg-zinc-900 rounded-xl text-zinc-500 hover:text-neon-blue transition-all" title="Download PDF">
                        <Download size={18} />
                      </button>
                    </div>
                  </div>

                  {isGenerating ? (
                    <div className="py-20 flex flex-col items-center justify-center space-y-4">
                      <Loader2 size={40} className="animate-spin text-neon-blue" />
                      <div className="text-center">
                        <p className="text-zinc-100 font-bold">Generating Technical Content...</p>
                        <p className="text-zinc-500 text-sm">Compiling torque specs, procedures, and diagrams.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-12">
                      <div className="prose prose-invert max-w-none prose-zinc 
                        prose-headings:text-zinc-100 prose-p:text-zinc-400 prose-strong:text-neon-blue 
                        prose-img:rounded-2xl prose-img:border prose-img:border-zinc-800
                        prose-table:border-collapse prose-table:w-full
                        prose-th:bg-zinc-900 prose-th:p-3 prose-th:text-left prose-th:text-xs prose-th:uppercase prose-th:tracking-wider prose-th:text-zinc-500
                        prose-td:p-3 prose-td:border-t prose-td:border-zinc-800 prose-td:text-sm">
                        <ReactMarkdown
                          components={{
                            img: ({ node, ...props }) => (
                              <img
                                {...props}
                                className="w-full max-w-3xl mx-auto shadow-2xl"
                                referrerPolicy="no-referrer"
                                loading="lazy"
                              />
                            ),
                            table: ({ node, ...props }) => (
                              <div className="overflow-x-auto my-8 rounded-xl border border-zinc-800 bg-zinc-900/30">
                                <table {...props} className="min-w-full divide-y divide-zinc-800" />
                              </div>
                            ),
                          }}
                        >
                          {currentManual.sections[activeSection].content}
                        </ReactMarkdown>
                      </div>

                      {/* Personal Notes Section */}
                      <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-zinc-100">
                            <Edit3 size={18} className="text-neon-blue" />
                            <h3 className="font-bold">Personal Repair Notes</h3>
                          </div>
                          <button
                            onClick={saveNotes}
                            disabled={isSavingNotes || sectionNotes === (currentManual.sections[activeSection].notes || '')}
                            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-all border border-zinc-700 disabled:opacity-50"
                          >
                            {isSavingNotes ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                            Save Notes
                          </button>
                        </div>
                        <textarea
                          value={sectionNotes}
                          onChange={(e) => setSectionNotes(e.target.value)}
                          placeholder="Add your own tips, measurements, or observations for this specific repair..."
                          className="w-full h-32 bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-sm text-zinc-300 focus:outline-none focus:border-neon-blue transition-all resize-none custom-scrollbar"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-12 border-t border-zinc-800 flex items-center justify-between">
                    <button
                      disabled={activeSection === 0}
                      onClick={() => loadSection(activeSection - 1)}
                      className="flex items-center gap-2 px-6 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl font-bold transition-all disabled:opacity-30"
                    >
                      <ChevronLeft size={18} />
                      Previous Section
                    </button>
                    <button
                      disabled={activeSection === currentManual.sections.length - 1}
                      onClick={() => loadSection(activeSection + 1)}
                      className="flex items-center gap-2 px-6 py-3 bg-neon-blue text-black hover:bg-neon-blue/80 rounded-xl font-bold transition-all disabled:opacity-30"
                    >
                      Next Section
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </motion.div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-20">
                  <div className="w-24 h-24 bg-zinc-900 rounded-3xl flex items-center justify-center text-zinc-700 mb-8 border border-zinc-800">
                    <BookOpen size={48} />
                  </div>
                  <h2 className="text-3xl font-bold text-zinc-100 mb-4">Welcome to the Repair Database</h2>
                  <p className="text-zinc-500 max-w-md mx-auto leading-relaxed mb-8">
                    Select a vehicle from your garage or browse recent manuals to access professional-grade technical data, torque specs, and repair procedures.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-2xl">
                    <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl text-left">
                      <Hammer className="text-neon-blue mb-3" size={24} />
                      <h4 className="text-sm font-bold text-zinc-200 mb-1">OEM Specs</h4>
                      <p className="text-xs text-zinc-500">Precise torque values and fluid capacities.</p>
                    </div>
                    <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl text-left">
                      <FileText className="text-neon-purple mb-3" size={24} />
                      <h4 className="text-sm font-bold text-zinc-200 mb-1">Step-by-Step</h4>
                      <p className="text-xs text-zinc-500">Detailed removal and installation guides.</p>
                    </div>
                    <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl text-left">
                      <AlertTriangle className="text-amber-500 mb-3" size={24} />
                      <h4 className="text-sm font-bold text-zinc-200 mb-1">Safety First</h4>
                      <p className="text-xs text-zinc-500">Critical warnings and diagnostic procedures.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
