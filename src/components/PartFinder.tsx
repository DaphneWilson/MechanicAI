import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Package, MapPin, ExternalLink, ShoppingCart, Loader2, X, Info, Tag, Wrench } from 'lucide-react';
import { searchGrounding, mapsGrounding } from '../services/gemini';

interface PartFinderProps {
  onClose: () => void;
  onSendMessage: (role: 'user' | 'model', content: string, metadata?: any) => Promise<void>;
}

export function PartFinder({ onClose, onSendMessage }: PartFinderProps) {
  const [query, setQuery] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [nearbyStores, setNearbyStores] = useState<any>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setResults(null);
    setNearbyStores(null);

    try {
      // 1. Search for part details and online availability
      const searchQuery = `Find part numbers, compatibility, and estimated prices for ${query} ${vehicle ? `for a ${vehicle}` : ''}. Include links to major auto parts retailers.`;
      const partResponse = await searchGrounding(searchQuery);
      
      setResults({
        text: partResponse.text,
        links: partResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
      });

      // 2. Search for nearby auto parts stores
      const mapResponse = await mapsGrounding(`Auto parts stores near me that carry ${query}`);
      setNearbyStores({
        text: mapResponse.text,
        links: mapResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
      });

    } catch (error) {
      console.error('Part search error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleExportToChat = async () => {
    if (!results) return;
    
    const summary = `**Part Finder Results: ${query}**\n\n${results.text}\n\n**Nearby Availability:**\n${nearbyStores?.text || 'Searching for nearby stores...'}`;
    const metadata = {
      groundingChunks: [...(results.links || []), ...(nearbyStores?.links || [])]
    };
    
    await onSendMessage('model', summary, metadata);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-900/20">
              <Package size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">Part Finder</h2>
              <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Search by part # or component</p>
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
          <form onSubmit={handleSearch} className="space-y-4 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-400 uppercase ml-1">Part or Component</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Brake Pads, 12345-ABC"
                    className="w-full pl-10 pr-4 py-3 bg-zinc-100 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-400 uppercase ml-1">Vehicle (Optional)</label>
                <div className="relative">
                  <Wrench className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                    placeholder="e.g. 2018 Toyota Camry"
                    className="w-full pl-10 pr-4 py-3 bg-zinc-100 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 text-white rounded-2xl font-bold transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
            >
              {isSearching ? <Loader2 size={20} className="animate-spin" /> : <Search size={20} />}
              {isSearching ? 'Searching Databases...' : 'Find Parts & Stores'}
            </button>
          </form>

          <AnimatePresence mode="wait">
            {isSearching ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-12 flex flex-col items-center justify-center text-zinc-400 space-y-4"
              >
                <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin" />
                <p className="font-medium animate-pulse">Cross-referencing OEM and Aftermarket catalogs...</p>
              </motion.div>
            ) : results ? (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="bg-blue-50 border border-blue-100 p-6 rounded-3xl">
                  <div className="flex items-center gap-3 mb-4 text-blue-700">
                    <Info size={24} />
                    <h3 className="text-xl font-bold">Part Information</h3>
                  </div>
                  <div className="prose prose-sm prose-blue max-w-none text-zinc-700 leading-relaxed">
                    <p className="whitespace-pre-wrap">{results.text}</p>
                  </div>
                  
                  {results.links.length > 0 && (
                    <div className="mt-6 pt-6 border-t border-blue-100">
                      <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <ShoppingCart size={14} />
                        Online Purchase Links
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {results.links.map((link: any, idx: number) => (
                          link.web && (
                            <a
                              key={idx}
                              href={link.web.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs py-2 px-3 bg-white border border-blue-200 rounded-xl hover:border-blue-500 hover:text-blue-700 transition-all flex items-center gap-2 shadow-sm"
                            >
                              <ExternalLink size={12} />
                              {link.web.title || 'Retailer Link'}
                            </a>
                          )
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {nearbyStores && (
                  <div className="bg-zinc-50 border border-zinc-200 p-6 rounded-3xl">
                    <div className="flex items-center gap-3 mb-4 text-zinc-800">
                      <MapPin size={24} className="text-red-500" />
                      <h3 className="text-xl font-bold">Nearby Availability</h3>
                    </div>
                    <div className="prose prose-sm prose-zinc max-w-none text-zinc-600 mb-4">
                      <p className="whitespace-pre-wrap">{nearbyStores.text}</p>
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {nearbyStores.links.map((link: any, idx: number) => (
                        link.web && (
                          <a
                            key={idx}
                            href={link.web.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs py-2 px-3 bg-white border border-zinc-200 rounded-xl hover:border-red-500 hover:text-red-700 transition-all flex items-center gap-2 shadow-sm"
                          >
                            <MapPin size={12} />
                            {link.web.title || 'Store Location'}
                          </a>
                        )
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => { setResults(null); setNearbyStores(null); setQuery(''); }}
                    className="flex-1 py-4 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-2xl font-bold transition-all"
                  >
                    New Search
                  </button>
                  <button
                    onClick={handleExportToChat}
                    className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
                  >
                    <Tag size={18} />
                    Save to Chat
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-zinc-400 text-center space-y-4">
                <div className="w-20 h-20 bg-zinc-100 rounded-3xl flex items-center justify-center">
                  <Package size={32} />
                </div>
                <div className="max-w-xs">
                  <p className="font-bold text-zinc-900">Ready to find your parts</p>
                  <p className="text-sm">Enter a part number or component name above to search global catalogs and local stores.</p>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
