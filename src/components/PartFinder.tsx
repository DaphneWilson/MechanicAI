import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Package, MapPin, ExternalLink, ShoppingCart, Loader2, X, Info, Tag, Wrench, BookOpen, FileText, Image as ImageIcon, Upload, Camera, AlertCircle, Scan, RefreshCw, Clock, Trash2, Plus, Car, Save, Hammer, ChevronRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { searchGrounding, mapsGrounding, visualSearch, analyzeImage, checkCompatibility, extractTools, generateRepairImage, searchOemData, fetchManualContent } from '../services/gemini';

import { UserProfile } from '../types';

interface PartFinderProps {
  onClose: () => void;
  onSendMessage: (role: 'user' | 'model', content: string, metadata?: any) => Promise<void>;
  initialTab?: Tab;
  initialQuery?: string;
  onOpenWizard?: (context: { partName: string; commonIssues: string[] }) => void;
  profile?: UserProfile | null;
}

type Tab = 'parts' | 'manuals' | 'visuals' | 'guides' | 'oem';

interface Vehicle {
  id: string;
  year: string;
  make: string;
  model: string;
  engineType: string;
  vin?: string;
  licensePlate?: string;
}

export function PartFinder({ onClose, onSendMessage, initialTab = 'parts', initialQuery = '', onOpenWizard, profile }: PartFinderProps) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [year, setYear] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [engineType, setEngineType] = useState('');
  const [vin, setVin] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [category, setCategory] = useState('');
  const [pubDate, setPubDate] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isExtractingTools, setIsExtractingTools] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [isCheckingCompatibility, setIsCheckingCompatibility] = useState(false);
  const [compatibility, setCompatibility] = useState<any>(null);
  const [nearbyStores, setNearbyStores] = useState<any>(null);
  const [manualResults, setManualResults] = useState<any>(null);
  const [visualResults, setVisualResults] = useState<any>(null);
  const [oemResults, setOemResults] = useState<any>(null);
  const [locationSchematic, setLocationSchematic] = useState<string | null>(null);
  const [isGeneratingSchematic, setIsGeneratingSchematic] = useState(false);
  const [guideResults, setGuideResults] = useState<any>(null);
  const [fullManualContent, setFullManualContent] = useState<string | null>(null);
  const [isFetchingFullManual, setIsFetchingFullManual] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [myVehicles, setMyVehicles] = useState<Vehicle[]>([]);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  React.useEffect(() => {
    const saved = localStorage.getItem('autofix_recent_searches');
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse recent searches', e);
      }
    }

    const savedVehicles = localStorage.getItem('autofix_my_vehicles');
    let localVehicles: Vehicle[] = [];
    if (savedVehicles) {
      try {
        localVehicles = JSON.parse(savedVehicles);
      } catch (e) {
        console.error('Failed to parse my vehicles', e);
      }
    }

    // Merge profile vehicles if available
    const profileVehicles: Vehicle[] = profile?.vehicles?.map(v => ({
      id: v.id,
      year: v.year.toString(),
      make: v.make,
      model: v.model,
      engineType: v.engine || '',
      vin: v.vin,
      licensePlate: v.licensePlate
    })) || [];

    // Combine and remove duplicates by ID
    const combined = [...localVehicles];
    profileVehicles.forEach(pv => {
      if (!combined.find(cv => cv.id === pv.id)) {
        combined.push(pv);
      }
    });

    setMyVehicles(combined);
  }, [profile]);

  React.useEffect(() => {
    if (initialQuery) {
      const timer = setTimeout(() => {
        const form = document.querySelector('form');
        if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [initialQuery]);

  const saveSearch = (newQuery: string) => {
    if (!newQuery.trim()) return;
    setRecentSearches(prev => {
      const updated = [newQuery, ...prev.filter(s => s !== newQuery)].slice(0, 5);
      localStorage.setItem('autofix_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('autofix_recent_searches');
  };

  const saveVehicle = () => {
    if (!year && !make && !model) return;
    
    const newVehicle: Vehicle = {
      id: Date.now().toString(),
      year,
      make,
      model,
      engineType,
      vin: vin || undefined,
      licensePlate: licensePlate || undefined
    };

    setMyVehicles(prev => {
      const updated = [newVehicle, ...prev];
      localStorage.setItem('autofix_my_vehicles', JSON.stringify(updated));
      return updated;
    });
    setShowVehicleForm(false);
  };

  const deleteVehicle = (id: string) => {
    setMyVehicles(prev => {
      const updated = prev.filter(v => v.id !== id);
      localStorage.setItem('autofix_my_vehicles', JSON.stringify(updated));
      return updated;
    });
  };

  const selectVehicle = (v: Vehicle) => {
    setYear(v.year);
    setMake(v.make);
    setModel(v.model);
    setEngineType(v.engineType);
    setVin(v.vin || '');
    setLicensePlate(v.licensePlate || '');
  };

  const startCamera = async (mode: 'user' | 'environment' = 'environment') => {
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: mode } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
    }
  };

  const toggleCamera = () => {
    const newMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(newMode);
    startCamera(newMode);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const captureFrame = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const base64 = canvas.toDataURL('image/jpeg');
        setImagePreview(base64);
        setSelectedImage(base64.split(',')[1]);
        setIsLiveMode(false);
        stopCamera();
        // Trigger search automatically after capture
        setTimeout(() => {
          const form = document.querySelector('form');
          if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }, 100);
      }
    }
  };

  const checkApiKey = async () => {
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      const selected = await (window as any).aistudio.hasSelectedApiKey();
      setHasKey(selected);
      return selected;
    }
    return true;
  };

  const handleOpenKeySelector = async () => {
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
      setHasKey(true);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setImagePreview(base64);
        setSelectedImage(base64.split(',')[1]);
      };
      reader.readAsDataURL(file);
    }
  };

  const getVehicleString = () => {
    const parts = [year, make, model, engineType].filter(Boolean);
    const identifiers = [
      vin ? `VIN: ${vin}` : '',
      licensePlate ? `Plate: ${licensePlate}` : ''
    ].filter(Boolean);
    
    let vehicleStr = parts.length > 0 ? `for a ${parts.join(' ')}` : '';
    if (identifiers.length > 0) {
      vehicleStr += ` (${identifiers.join(', ')})`;
    }
    return vehicleStr;
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setResults(null);
    setCompatibility(null);
    setNearbyStores(null);
    setManualResults(null);
    setVisualResults(null);
    setOemResults(null);
    setGuideResults(null);
    setLocationSchematic(null);

    const vehicleInfo = getVehicleString();
    saveSearch(query);

    try {
      if (activeTab === 'parts') {
        // 1. Search for part details and online availability
        const searchQuery = `Find part numbers, compatibility, and estimated prices for ${query} ${vehicleInfo}. Include links to major auto parts retailers.`;
        const partResponse = await searchGrounding(searchQuery);
        
        setResults({
          text: partResponse.text,
          links: partResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });

        // 2. Perform Compatibility Check if vehicle info is present
        if (vehicleInfo) {
          setIsCheckingCompatibility(true);
          try {
            const compResponse = await checkCompatibility(partResponse.text, vehicleInfo);
            setCompatibility({
              text: compResponse.text,
              status: compResponse.text.toLowerCase().includes('compatible') && !compResponse.text.toLowerCase().includes('incompatible') ? 'Compatible' : 
                      compResponse.text.toLowerCase().includes('incompatible') ? 'Incompatible' : 'Verification Needed'
            });
          } catch (err) {
            console.error('Compatibility check error:', err);
          } finally {
            setIsCheckingCompatibility(false);
          }
        }

        // 3. Search for nearby auto parts stores
        const mapResponse = await mapsGrounding(`Auto parts stores near me that carry ${query}`);
        setNearbyStores({
          text: mapResponse.text,
          links: mapResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });
      } else if (activeTab === 'manuals') {
        // Search for repair manuals with filters
        const filters = [
          category ? `Category: ${category}` : '',
          pubDate ? `Published around: ${pubDate}` : '',
          make ? `Manufacturer: ${make}` : ''
        ].filter(Boolean).join(', ');

        const manualQuery = `Find detailed repair manual snippets, service guides, and step-by-step procedures for: ${query} ${vehicleInfo}. 
        ${filters ? `Apply these filters: ${filters}.` : ''}
        Please provide a concise snippet of the actual procedure or technical specifications directly in your response. 
        Provide direct links to relevant sections or PDF downloads if available.`;
        
        const manualResponse = await searchGrounding(manualQuery);
        
        setManualResults({
          text: manualResponse.text,
          links: manualResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });

        // Extract tools from manual content
        setIsExtractingTools(true);
        try {
          const tools = await extractTools(manualResponse.text);
          setManualResults((prev: any) => ({ ...prev, tools }));
        } catch (err) {
          console.error('Tool extraction error:', err);
        } finally {
          setIsExtractingTools(false);
        }
      } else if (activeTab === 'visuals') {
        // Visual Search / Identification
        const keySelected = await checkApiKey();
        if (!keySelected && activeTab === 'visuals') {
          await handleOpenKeySelector();
        }

        let visualResponse;
        let parsedData = null;
        if (selectedImage) {
          visualResponse = await analyzeImage(selectedImage, query || "Identify this automotive part and explain its function.");
          try {
            const text = visualResponse.text || '';
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              parsedData = JSON.parse(jsonMatch[0]);
            }
          } catch (e) {
            console.error('Failed to parse visual search JSON', e);
          }
        } else {
          const visualQuery = `Find high-quality diagrams, wiring schematics, and component photos for: ${query} ${vehicleInfo}. 
          Focus on showing exactly where parts are located or where wires connect.`;
          visualResponse = await visualSearch(visualQuery);
        }
        
        const imagePart = visualResponse.candidates?.[0]?.content?.parts.find(p => p.inlineData);
        const imageData = imagePart?.inlineData ? `data:image/png;base64,${imagePart.inlineData.data}` : null;

        setVisualResults({
          text: visualResponse.text,
          image: imageData,
          data: parsedData,
          links: visualResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });
      } else if (activeTab === 'guides') {
        // Search for specific repair guides and procedures
        const guideQuery = `Find comprehensive repair guides, step-by-step procedures, and troubleshooting workflows for: ${query} ${vehicleInfo}. 
        Focus on providing clear, actionable steps for a DIY repair or professional procedure. 
        Include safety warnings, required tools, and estimated difficulty if available.
        Provide direct links to full guides or technical documentation.`;
        
        const guideResponse = await searchGrounding(guideQuery);
        
        setGuideResults({
          text: guideResponse.text,
          links: guideResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });

        // Extract tools from guide content
        setIsExtractingTools(true);
        try {
          const tools = await extractTools(guideResponse.text);
          setGuideResults((prev: any) => ({ ...prev, tools }));
        } catch (err) {
          console.error('Tool extraction error:', err);
        } finally {
          setIsExtractingTools(false);
        }
      } else if (activeTab === 'oem') {
        // Search for professional OEM data (TSBs, Wiring Diagrams, Specs)
        const oemResponse = await searchOemData(query, vehicleInfo);
        
        setOemResults({
          text: oemResponse.text,
          links: oemResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || []
        });
      }

    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleReadFullManual = async (url: string, title: string) => {
    setIsFetchingFullManual(true);
    setFullManualContent(null);
    try {
      const response = await fetchManualContent(url, `${query} ${title}`);
      setFullManualContent(response.text);
    } catch (err) {
      console.error('Failed to fetch full manual content:', err);
    } finally {
      setIsFetchingFullManual(false);
    }
  };

  const handleExportToChat = async () => {
    let summary = '';
    let links: any[] = [];
    const vehicleInfo = [year, make, model, engineType].filter(Boolean).join(' ');
    const identifiers = [
      vin ? `VIN: ${vin}` : '',
      licensePlate ? `Plate: ${licensePlate}` : ''
    ].filter(Boolean).join(', ');
    
    const fullVehicleInfo = vehicleInfo + (identifiers ? ` (${identifiers})` : '');
    const filterInfo = [category, pubDate].filter(Boolean).join(' | ');

    if (activeTab === 'parts' && results) {
      summary = `**Part Finder Results: ${query}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''}\n\n${results.text}\n\n**Compatibility Status:** ${compatibility?.text || 'Not verified'}\n\n**Nearby Availability:**\n${nearbyStores?.text || 'Searching for nearby stores...'}`;
      links = [...(results.links || []), ...(nearbyStores?.links || [])];
    } else if (activeTab === 'manuals' && manualResults) {
      summary = `**Repair Manual Results: ${query}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''} ${filterInfo ? `[${filterInfo}]` : ''}\n\n${manualResults.text}`;
      if (manualResults.tools && manualResults.tools.length > 0) {
        summary += `\n\n**Required Tools:**\n${manualResults.tools.map((t: string) => `- ${t}`).join('\n')}`;
      }
      links = manualResults.links || [];
    } else if (activeTab === 'visuals' && visualResults) {
      if (visualResults.data) {
        summary = `**Identified Part: ${visualResults.data.partName}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''}\n\n${visualResults.data.description}\n\n**Location:** ${visualResults.data.location}\n\n**Common Issues:**\n${visualResults.data.commonIssues?.map((i: string) => `- ${i}`).join('\n')}\n\n**Estimated Cost:**\n- Part: ${visualResults.data.estimatedCost?.part}\n- Labor: ${visualResults.data.estimatedCost?.labor}\n- Total: ${visualResults.data.estimatedCost?.total}`;
        
        if (visualResults.data.repairGuides?.length > 0) {
          summary += `\n\n**Related Repair Guides:**\n${visualResults.data.repairGuides.map((g: any) => `- [${g.title}](${g.url})`).join('\n')}`;
        }
      } else {
        summary = `**Visuals & Diagrams: ${query}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''}\n\n${visualResults.text}`;
      }
      
      if (visualResults.image) {
        summary += `\n\n![Technical Diagram](${visualResults.image})`;
      }
      if (locationSchematic) {
        summary += `\n\n![Location Schematic](${locationSchematic})`;
      }
      links = visualResults.links || [];
    } else if (activeTab === 'guides' && guideResults) {
      summary = `**Repair Guides: ${query}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''}\n\n${guideResults.text}`;
      if (guideResults.tools && guideResults.tools.length > 0) {
        summary += `\n\n**Required Tools:**\n${guideResults.tools.map((t: string) => `- ${t}`).join('\n')}`;
      }
      links = guideResults.links || [];
    } else if (activeTab === 'oem' && oemResults) {
      summary = `**OEM Technical Data: ${query}** ${fullVehicleInfo ? `(${fullVehicleInfo})` : ''}\n\n${oemResults.text}`;
      links = oemResults.links || [];
    }

    if (!summary) return;
    
    const metadata = {
      groundingChunks: links
    };
    
    await onSendMessage('model', summary, metadata);
    onClose();
  };

  const handleGenerateLocationSchematic = async () => {
    if (!visualResults?.data?.partName) return;
    
    setIsGeneratingSchematic(true);
    try {
      const vehicleInfo = getVehicleString();
      const prompt = `A simplified 3D technical schematic or visualization of a vehicle engine bay or chassis, highlighting the exact location of the ${visualResults.data.partName} ${vehicleInfo}. The schematic should be clean, professional, and use a highlight color to show the part's position.`;
      const imageData = await generateRepairImage(prompt, "16:9", "1K");
      setLocationSchematic(imageData);
    } catch (err) {
      console.error('Failed to generate location schematic:', err);
    } finally {
      setIsGeneratingSchematic(false);
    }
  };

  const categories = [
    'Engine', 'Transmission', 'Brakes', 'Suspension', 'Electrical', 
    'Body', 'HVAC', 'Exhaust', 'Fuel System', 'Maintenance'
  ];

  const getHeaderColor = () => {
    switch (activeTab) {
      case 'parts': return 'bg-neon-green';
      case 'manuals': return 'bg-neon-blue';
      case 'guides': return 'bg-neon-orange';
      case 'visuals': return 'bg-neon-purple';
      case 'oem': return 'bg-neon-pink';
      default: return 'bg-zinc-800';
    }
  };

  const getHeaderIcon = () => {
    switch (activeTab) {
      case 'parts': return <Package size={20} />;
      case 'manuals': return <BookOpen size={20} />;
      case 'guides': return <Wrench size={20} />;
      case 'visuals': return <ImageIcon size={20} />;
      case 'oem': return <FileText size={20} />;
      default: return <Search size={20} />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-zinc-950 w-full max-w-3xl md:rounded-3xl shadow-2xl border border-zinc-800 overflow-hidden flex flex-col h-full md:h-auto md:max-h-[90vh]"
      >
        <div className="p-4 md:p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 md:w-10 md:h-10 ${getHeaderColor()} rounded-lg md:rounded-xl flex items-center justify-center text-white shadow-lg transition-colors`}>
              {getHeaderIcon()}
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-bold text-zinc-100">
                {activeTab === 'parts' ? 'Part Finder' : activeTab === 'manuals' ? 'Manual Search' : activeTab === 'guides' ? 'Repair Guides' : activeTab === 'visuals' ? 'Visuals & Diagrams' : 'OEM Technical Data'}
              </h2>
              <p className="text-[10px] md:text-xs text-zinc-400 font-medium uppercase tracking-wider">
                {activeTab === 'parts' ? 'Search by part # or component' : activeTab === 'manuals' ? 'Find repair manuals & procedures' : activeTab === 'guides' ? 'Step-by-step repair procedures' : activeTab === 'visuals' ? 'Find wiring diagrams & component photos' : 'TSBs, Wiring Diagrams, Torque Specs'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-full transition-all text-zinc-500 hover:text-zinc-300"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex border-b border-zinc-800 overflow-x-auto scrollbar-hide">
          <button
            onClick={() => { setActiveTab('parts'); setResults(null); setManualResults(null); setVisualResults(null); setNearbyStores(null); }}
            className={`flex-1 min-w-[100px] py-4 text-xs md:text-sm font-bold transition-all border-b-2 ${activeTab === 'parts' ? 'border-neon-green text-neon-green bg-neon-green/5' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2">
              <Package size={16} />
              Parts
            </div>
          </button>
          <button
            onClick={() => { setActiveTab('manuals'); setResults(null); setManualResults(null); setVisualResults(null); setGuideResults(null); setNearbyStores(null); }}
            className={`flex-1 min-w-[100px] py-4 text-xs md:text-sm font-bold transition-all border-b-2 ${activeTab === 'manuals' ? 'border-neon-blue text-neon-blue bg-neon-blue/5' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2">
              <BookOpen size={16} />
              Manuals
            </div>
          </button>
          <button
            onClick={() => { setActiveTab('guides'); setResults(null); setManualResults(null); setVisualResults(null); setGuideResults(null); setNearbyStores(null); }}
            className={`flex-1 min-w-[100px] py-4 text-xs md:text-sm font-bold transition-all border-b-2 ${activeTab === 'guides' ? 'border-neon-orange text-neon-orange bg-neon-orange/5' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2">
              <Wrench size={16} />
              Guides
            </div>
          </button>
          <button
            onClick={() => { setActiveTab('visuals'); setResults(null); setManualResults(null); setVisualResults(null); setGuideResults(null); setNearbyStores(null); }}
            className={`flex-1 min-w-[100px] py-4 text-xs md:text-sm font-bold transition-all border-b-2 ${activeTab === 'visuals' ? 'border-neon-purple text-neon-purple bg-neon-purple/5' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2">
              <ImageIcon size={16} />
              Visuals
            </div>
          </button>
          <button
            onClick={() => { setActiveTab('oem'); setResults(null); setManualResults(null); setVisualResults(null); setGuideResults(null); setOemResults(null); setNearbyStores(null); }}
            className={`flex-1 min-w-[100px] py-4 text-xs md:text-sm font-bold transition-all border-b-2 ${activeTab === 'oem' ? 'border-neon-pink text-neon-pink bg-neon-pink/5' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2">
              <FileText size={16} />
              OEM Data
            </div>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <AnimatePresence>
            {(isFetchingFullManual || fullManualContent) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="fixed inset-4 md:inset-10 z-[60] bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="p-4 md:p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-neon-blue rounded-xl flex items-center justify-center text-white shadow-lg">
                      <BookOpen size={20} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-zinc-100">Full Manual Content</h3>
                      <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-wider">Extracted from source</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setFullManualContent(null);
                      setIsFetchingFullManual(false);
                    }}
                    className="p-2 hover:bg-zinc-800 rounded-full transition-all text-zinc-500 hover:text-zinc-300"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6 md:p-10">
                  {isFetchingFullManual ? (
                    <div className="h-full flex flex-col items-center justify-center space-y-4">
                      <Loader2 size={48} className="animate-spin text-neon-blue" />
                      <div className="text-center">
                        <p className="text-zinc-100 font-bold text-lg">Extracting Manual Data...</p>
                        <p className="text-zinc-500 text-sm">Pulling full technical details directly into the app.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="prose prose-sm md:prose-base prose-invert max-w-none text-zinc-300 leading-relaxed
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
                        {fullManualContent || ''}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
                <div className="p-4 border-t border-zinc-800 bg-zinc-900/50 flex justify-end">
                  <button
                    onClick={() => {
                      setFullManualContent(null);
                      setIsFetchingFullManual(false);
                    }}
                    className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-bold transition-all border border-zinc-700"
                  >
                    Close Manual
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSearch} className="space-y-6 mb-8">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-400 uppercase ml-1">
                {activeTab === 'parts' ? 'Part or Component' : activeTab === 'manuals' ? 'Manual / Procedure' : activeTab === 'guides' ? 'Repair Procedure' : activeTab === 'visuals' ? 'Diagram / Component Name' : 'Technical Data / TSB'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={activeTab === 'parts' ? "e.g. Brake Pads, 12345-ABC" : activeTab === 'manuals' ? "e.g. Timing Belt Replacement" : activeTab === 'guides' ? "e.g. How to change spark plugs" : activeTab === 'visuals' ? "e.g. Fuse Box Diagram, O2 Sensor Location" : "e.g. 2018 Honda Civic Torque Specs, P0300 TSB"}
                    className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl focus:ring-2 focus:ring-neon-green/20 focus:border-neon-green outline-none transition-all text-sm md:text-base text-neon-green font-bold placeholder:text-zinc-600"
                  />
                </div>
                {activeTab === 'visuals' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsLiveMode(true);
                        startCamera();
                      }}
                      className="flex-1 sm:flex-none px-4 py-3 sm:py-0 flex items-center justify-center gap-2 rounded-xl border-2 border-zinc-800 hover:border-neon-purple/40 text-zinc-400 hover:text-neon-purple transition-all font-bold text-xs bg-zinc-900"
                    >
                      <Scan size={18} />
                      Live ID
                    </button>
                    <div className="relative flex-1 sm:flex-none">
                      <input
                        type="file"
                        id="image-upload"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <label
                        htmlFor="image-upload"
                        className={`h-full px-4 py-3 sm:py-0 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed transition-all cursor-pointer ${imagePreview ? 'border-neon-purple bg-neon-purple/10 text-neon-purple' : 'border-zinc-800 hover:border-neon-purple/40 text-zinc-400 hover:text-neon-purple bg-zinc-900'}`}
                      >
                        {imagePreview ? (
                          <div className="flex items-center gap-2">
                            <img src={imagePreview} alt="Preview" className="w-6 h-6 rounded object-cover" />
                            <span className="text-xs font-bold">Image Set</span>
                          </div>
                        ) : (
                          <>
                            <Camera size={18} />
                            <span className="text-xs font-bold whitespace-nowrap">Upload Photo</span>
                          </>
                        )}
                      </label>
                    </div>
                  </div>
                )}
              </div>
              {activeTab === 'visuals' && hasKey === false && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-2 p-3 bg-neon-yellow/10 border border-neon-yellow/20 rounded-xl flex items-center gap-3 text-neon-yellow"
                >
                  <AlertCircle size={18} className="shrink-0" />
                  <div className="flex-1 text-xs">
                    <p className="font-bold">API Key Required for Visuals</p>
                    <p>High-quality image search requires a selected API key.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenKeySelector}
                    className="px-3 py-1.5 bg-neon-yellow text-black rounded-lg font-bold text-[10px] hover:bg-neon-yellow/80 transition-colors"
                  >
                    Select Key
                  </button>
                </motion.div>
              )}
              
              {recentSearches.length > 0 && !isSearching && !results && !manualResults && !visualResults && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2 px-1">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                      <Clock size={10} />
                      Recent Searches
                    </span>
                    <button 
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[10px] font-bold text-zinc-500 hover:text-neon-pink transition-colors flex items-center gap-1"
                    >
                      <Trash2 size={10} />
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setQuery(s);
                          // We don't auto-submit here to let user adjust vehicle info if needed
                        }}
                        className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-lg text-xs font-medium transition-all border border-zinc-800 hover:border-zinc-700"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                  <Car size={10} />
                  My Vehicles
                </span>
                <button 
                  type="button"
                  onClick={() => setShowVehicleForm(!showVehicleForm)}
                  className="text-[10px] font-bold text-neon-blue hover:text-neon-blue/80 transition-colors flex items-center gap-1"
                >
                  <Plus size={10} />
                  {showVehicleForm ? 'Cancel' : 'Add Vehicle'}
                </button>
              </div>

              {myVehicles.length > 0 && !showVehicleForm && (
                <div className="flex flex-wrap gap-2">
                  {myVehicles.map((v) => (
                    <div 
                      key={v.id}
                      className="group relative flex items-center"
                    >
                      <button
                        type="button"
                        onClick={() => selectVehicle(v)}
                        className={`pl-3 pr-8 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 ${
                          year === v.year && make === v.make && model === v.model 
                            ? 'bg-neon-green border-neon-green text-black shadow-lg shadow-neon-green/20' 
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-neon-green/40 hover:text-neon-green'
                        }`}
                      >
                        <Car size={12} />
                        {v.year} {v.make} {v.model}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); deleteVehicle(v.id); }}
                        className={`absolute right-2 p-1 rounded-lg transition-all ${
                          year === v.year && make === v.make && model === v.model
                            ? 'text-black/40 hover:text-black hover:bg-black/10'
                            : 'text-zinc-600 hover:text-neon-pink hover:bg-neon-pink/10'
                        }`}
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Vehicle Year</label>
                <input
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2018"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Manufacturer</label>
                <input
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                  placeholder="Toyota"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Model</label>
                <input
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Camry"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Engine</label>
                <input
                  value={engineType}
                  onChange={(e) => setEngineType(e.target.value)}
                  placeholder="2.5L L4"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">VIN</label>
                <input
                  value={vin}
                  onChange={(e) => setVin(e.target.value)}
                  placeholder="17-char VIN"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">License Plate</label>
                <input
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="ABC-1234"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                />
              </div>
            </div>
          </div>

            {showVehicleForm && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-neon-blue/10 border border-neon-blue/20 rounded-2xl flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 text-neon-blue">
                  <Info size={18} />
                  <p className="text-xs font-medium">Save these specifications to your garage for quick access later.</p>
                </div>
                <button
                  type="button"
                  onClick={saveVehicle}
                  className="px-4 py-2 bg-neon-blue text-black rounded-xl text-xs font-bold hover:bg-neon-blue/80 transition-all flex items-center gap-2 shadow-sm"
                >
                  <Save size={14} />
                  Save to My Vehicles
                </button>
              </motion.div>
            )}

            {activeTab === 'manuals' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Repair Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all appearance-none text-neon-blue font-bold"
                  >
                    <option value="">All Categories</option>
                    {categories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Publication Date (Est.)</label>
                  <input
                    value={pubDate}
                    onChange={(e) => setPubDate(e.target.value)}
                    placeholder="e.g. 2020"
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:ring-2 focus:ring-neon-blue/20 outline-none transition-all text-neon-blue font-bold placeholder:text-zinc-700"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className={`w-full py-4 ${activeTab === 'parts' ? 'bg-neon-green hover:bg-neon-green/80 shadow-neon-green/20' : activeTab === 'manuals' ? 'bg-neon-blue hover:bg-neon-blue/80 shadow-neon-blue/20' : activeTab === 'guides' ? 'bg-neon-orange hover:bg-neon-orange/80 shadow-neon-orange/20' : 'bg-neon-purple hover:bg-neon-purple/80 shadow-neon-purple/20'} disabled:bg-zinc-800 disabled:text-zinc-600 text-black rounded-2xl font-bold transition-all shadow-lg flex items-center justify-center gap-2`}
            >
              {isSearching ? <Loader2 size={20} className="animate-spin" /> : <Search size={20} />}
              {isSearching ? 'Searching Databases...' : activeTab === 'parts' ? 'Find Parts & Stores' : activeTab === 'manuals' ? 'Search Manuals' : activeTab === 'guides' ? 'Find Repair Guides' : 'Find Visuals & Diagrams'}
            </button>
          </form>

          <AnimatePresence mode="wait">
            {isLiveMode ? (
              <motion.div
                key="camera"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative rounded-3xl overflow-hidden bg-black aspect-video mb-8"
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 border-2 border-white/20 pointer-events-none" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-2 border-white/50 rounded-3xl" />
                </div>
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4 px-6">
                  <button
                    onClick={() => {
                      setIsLiveMode(false);
                      stopCamera();
                    }}
                    className="p-4 bg-zinc-900/80 backdrop-blur-md text-white rounded-2xl hover:bg-zinc-800 transition-all"
                  >
                    <X size={24} />
                  </button>
                  <button
                    onClick={toggleCamera}
                    className="p-4 bg-zinc-900/80 backdrop-blur-md text-white rounded-2xl hover:bg-zinc-800 transition-all"
                  >
                    <RefreshCw size={24} />
                  </button>
                  <button
                    onClick={captureFrame}
                    className="flex-1 py-4 bg-neon-purple text-black rounded-2xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-neon-purple/40 hover:bg-neon-purple/80 transition-all"
                  >
                    <Scan size={24} />
                    Capture & Identify
                  </button>
                </div>
              </motion.div>
            ) : isSearching ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-12 flex flex-col items-center justify-center text-zinc-400 space-y-4"
              >
                <div className={`w-16 h-16 border-4 ${activeTab === 'parts' ? 'border-neon-green/20 border-t-neon-green' : activeTab === 'manuals' ? 'border-neon-blue/20 border-t-neon-blue' : activeTab === 'guides' ? 'border-neon-orange/20 border-t-neon-orange' : activeTab === 'oem' ? 'border-neon-pink/20 border-t-neon-pink' : 'border-neon-purple/20 border-t-neon-purple'} rounded-full animate-spin`} />
                <p className="font-medium animate-pulse text-center">
                  {activeTab === 'parts' ? 'Cross-referencing OEM and Aftermarket catalogs...' : activeTab === 'manuals' ? 'Searching official repair databases...' : activeTab === 'guides' ? 'Compiling repair procedures and guides...' : activeTab === 'oem' ? 'Retrieving professional OEM technical data...' : 'Retrieving technical diagrams and schematics...'}
                </p>
              </motion.div>
            ) : (results || manualResults || visualResults || guideResults || oemResults) ? (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {activeTab === 'parts' && results && (
                  <>
                    {isCheckingCompatibility ? (
                      <div className="bg-neon-yellow/10 border border-neon-yellow/20 p-4 rounded-2xl flex items-center gap-3 text-neon-yellow animate-pulse">
                        <Loader2 size={20} className="animate-spin" />
                        <span className="text-sm font-bold">Verifying vehicle compatibility...</span>
                      </div>
                    ) : compatibility && (
                      <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
                        compatibility.status === 'Compatible' ? 'bg-neon-green/10 border-neon-green/20 text-neon-green' :
                        compatibility.status === 'Incompatible' ? 'bg-neon-pink/10 border-neon-pink/20 text-neon-pink' :
                        'bg-neon-yellow/10 border-neon-yellow/20 text-neon-yellow'
                      }`}>
                        <div className="mt-0.5">
                          {compatibility.status === 'Compatible' ? <Tag size={20} /> : 
                           compatibility.status === 'Incompatible' ? <AlertCircle size={20} /> : 
                           <Info size={20} />}
                        </div>
                        <div>
                          <h4 className="font-bold text-sm">Vehicle Compatibility: {compatibility.status}</h4>
                          <p className="text-xs mt-1 leading-relaxed">{compatibility.text}</p>
                        </div>
                      </div>
                    )}

                    <div className="bg-neon-green/5 border border-neon-green/10 p-6 rounded-3xl">
                      <div className="flex items-center gap-3 mb-4 text-neon-green">
                        <Info size={24} />
                        <h3 className="text-xl font-bold">Part Information</h3>
                      </div>
                      <div className="prose prose-sm prose-invert max-w-none text-zinc-300 leading-relaxed">
                        <p className="whitespace-pre-wrap">{results.text}</p>
                      </div>

                      {onOpenWizard && (
                        <button
                          onClick={() => onOpenWizard({
                            partName: query,
                            commonIssues: []
                          })}
                          className="w-full py-4 bg-neon-blue text-black rounded-2xl font-bold hover:bg-neon-blue/80 transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2 mt-6"
                        >
                          <Wrench size={18} />
                          Run Deeper Diagnostics
                        </button>
                      )}
                      
                      {results.links.length > 0 && (
                        <div className="mt-6 pt-6 border-t border-neon-green/10">
                          <p className="text-xs font-bold text-neon-green uppercase tracking-widest mb-3 flex items-center gap-2">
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
                                  className="text-xs py-2 px-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-neon-green hover:text-neon-green transition-all flex items-center gap-2 shadow-sm"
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
                      <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-3xl">
                        <div className="flex items-center gap-3 mb-4 text-zinc-100">
                          <MapPin size={24} className="text-neon-orange" />
                          <h3 className="text-xl font-bold">Nearby Availability</h3>
                        </div>
                        <div className="prose prose-sm prose-invert max-w-none text-zinc-400 mb-4">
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
                                className="text-xs py-2 px-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-neon-orange hover:text-neon-orange transition-all flex items-center gap-2 shadow-sm"
                              >
                                <MapPin size={12} />
                                {link.web.title || 'Store Location'}
                              </a>
                            )
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {activeTab === 'manuals' && manualResults && (
                  <div className="bg-neon-blue/5 border border-neon-blue/10 p-6 rounded-3xl">
                    <div className="flex items-center gap-3 mb-4 text-neon-blue">
                      <FileText size={24} />
                      <h3 className="text-xl font-bold">Repair Manuals & Guides</h3>
                    </div>
                    <div className="prose prose-sm prose-invert max-w-none text-zinc-300 leading-relaxed mb-6
                      prose-img:rounded-xl prose-img:border prose-img:border-zinc-800
                      prose-table:border-collapse prose-table:w-full
                      prose-th:bg-zinc-900 prose-th:p-2 prose-th:text-left prose-th:text-[10px] prose-th:uppercase prose-th:tracking-wider prose-th:text-zinc-500
                      prose-td:p-2 prose-td:border-t prose-td:border-zinc-800 prose-td:text-xs">
                      <ReactMarkdown
                        components={{
                          img: ({ node, ...props }) => (
                            <img
                              {...props}
                              className="w-full max-w-2xl mx-auto shadow-xl"
                              referrerPolicy="no-referrer"
                              loading="lazy"
                            />
                          ),
                          table: ({ node, ...props }) => (
                            <div className="overflow-x-auto my-4 rounded-lg border border-zinc-800 bg-zinc-900/30">
                              <table {...props} className="min-w-full divide-y divide-zinc-800" />
                            </div>
                          ),
                        }}
                      >
                        {manualResults.text}
                      </ReactMarkdown>
                    </div>

                    {isExtractingTools ? (
                      <div className="mb-6 p-4 bg-zinc-900 rounded-2xl border border-neon-blue/10 flex items-center gap-3 text-neon-blue animate-pulse">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-xs font-bold">Extracting required tools...</span>
                      </div>
                    ) : manualResults.tools && manualResults.tools.length > 0 && (
                      <div className="mb-6 p-4 bg-zinc-900 rounded-2xl border border-neon-blue/10">
                        <h4 className="text-xs font-bold text-neon-blue uppercase tracking-wider mb-3 flex items-center gap-2">
                          <Hammer size={14} />
                          Required Tools
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {manualResults.tools.map((tool: string, idx: number) => (
                            <span key={idx} className="px-3 py-1 bg-neon-blue/10 text-neon-blue rounded-lg text-xs font-medium border border-neon-blue/20">
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {manualResults.links.length > 0 && (
                      <div className="pt-6 border-t border-neon-blue/10">
                        <p className="text-xs font-bold text-neon-blue uppercase tracking-widest mb-3 flex items-center gap-2">
                          <ExternalLink size={14} />
                          Relevant Manual Sections
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {manualResults.links.map((link: any, idx: number) => (
                            link.web && (
                              <div key={idx} className="flex flex-col gap-2 p-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-neon-blue/40 transition-all shadow-sm group">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-zinc-300 truncate flex-1 mr-2">{link.web.title || 'Manual Section'}</span>
                                  <a
                                    href={link.web.uri}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-neon-blue transition-all"
                                    title="Open Original Website"
                                  >
                                    <ExternalLink size={14} />
                                  </a>
                                </div>
                                <button
                                  onClick={() => handleReadFullManual(link.web.uri, link.web.title)}
                                  className="w-full py-2 bg-zinc-800 hover:bg-neon-blue text-zinc-400 hover:text-black rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-2"
                                >
                                  <BookOpen size={12} />
                                  Read Full Section in App
                                  <ChevronRight size={12} />
                                </button>
                              </div>
                            )
                          ))}
                        </div>
                      </div>
                    )}

                    {onOpenWizard && (
                      <button
                        onClick={() => onOpenWizard({
                          partName: query,
                          commonIssues: []
                        })}
                        className="w-full py-4 bg-neon-blue text-black rounded-2xl font-bold hover:bg-neon-blue/80 transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2 mt-6"
                      >
                        <Wrench size={18} />
                        Run Deeper Diagnostics
                      </button>
                    )}
                  </div>
                )}

                {activeTab === 'visuals' && visualResults && (
                  <div className="bg-neon-purple/5 border border-neon-purple/10 p-6 rounded-3xl">
                    <div className="flex items-center gap-3 mb-4 text-neon-purple">
                      <ImageIcon size={24} />
                      <h3 className="text-xl font-bold">Visuals & Diagrams</h3>
                    </div>

                    {visualResults.image && (
                      <div className="mb-6 rounded-2xl overflow-hidden border-4 border-zinc-900 shadow-xl bg-zinc-900">
                        <img 
                          src={visualResults.image} 
                          alt="Generated Diagram/Photo" 
                          className="w-full h-auto max-h-[400px] object-contain"
                          referrerPolicy="no-referrer"
                        />
                        <div className="p-3 bg-zinc-900/50 border-t border-zinc-800 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">AI Generated Diagram</span>
                          <button 
                            onClick={() => window.open(visualResults.image, '_blank')}
                            className="text-[10px] font-bold text-neon-purple hover:text-neon-purple/80 flex items-center gap-1"
                          >
                            <ExternalLink size={10} />
                            Open Full Size
                          </button>
                        </div>
                      </div>
                    )}

                    {visualResults.data ? (
                      <div className="space-y-6">
                        <div>
                          <h4 className="text-lg font-bold text-neon-purple mb-1">{visualResults.data.partName}</h4>
                          <p className="text-sm text-zinc-400 leading-relaxed">{visualResults.data.description}</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="p-4 bg-zinc-900 rounded-2xl border border-neon-purple/10">
                            <h5 className="text-xs font-bold text-neon-purple uppercase tracking-wider mb-2 flex items-center gap-2">
                              <MapPin size={14} />
                              Typical Location
                            </h5>
                            <p className="text-sm text-zinc-300 mb-3">{visualResults.data.location}</p>
                            
                            {!locationSchematic ? (
                              <button
                                onClick={handleGenerateLocationSchematic}
                                disabled={isGeneratingSchematic}
                                className="w-full py-2 bg-neon-purple/10 text-neon-purple rounded-xl text-[10px] font-bold hover:bg-neon-purple/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                              >
                                {isGeneratingSchematic ? <Loader2 size={12} className="animate-spin" /> : <Scan size={12} />}
                                {isGeneratingSchematic ? 'Generating Schematic...' : 'Generate Location Schematic'}
                              </button>
                            ) : (
                              <div className="rounded-xl overflow-hidden border border-neon-purple/10 shadow-sm">
                                <img 
                                  src={locationSchematic} 
                                  alt="Location Schematic" 
                                  className="w-full h-auto object-cover cursor-pointer"
                                  onClick={() => window.open(locationSchematic, '_blank')}
                                  referrerPolicy="no-referrer"
                                />
                                <div className="p-1.5 bg-zinc-900 text-[8px] text-center text-zinc-500 font-bold uppercase tracking-widest">
                                  3D Location Schematic
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="p-4 bg-zinc-900 rounded-2xl border border-neon-purple/10">
                            <h5 className="text-xs font-bold text-neon-purple uppercase tracking-wider mb-2 flex items-center gap-2">
                              <Tag size={14} />
                              Estimated Cost
                            </h5>
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-zinc-500">Part:</span>
                                <span className="font-bold text-zinc-100">{visualResults.data.estimatedCost?.part || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-zinc-500">Labor:</span>
                                <span className="font-bold text-zinc-100">{visualResults.data.estimatedCost?.labor || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between text-sm pt-1 border-t border-zinc-800">
                                <span className="font-bold text-neon-purple">Total:</span>
                                <span className="font-bold text-neon-purple">{visualResults.data.estimatedCost?.total || 'N/A'}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 bg-zinc-900 rounded-2xl border border-neon-purple/10">
                          <h5 className="text-xs font-bold text-neon-purple uppercase tracking-wider mb-3 flex items-center gap-2">
                            <AlertCircle size={14} />
                            Common Issues
                          </h5>
                          <ul className="space-y-2">
                            {visualResults.data.commonIssues?.map((issue: string, idx: number) => (
                              <li key={idx} className="text-sm text-zinc-300 flex items-start gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-neon-purple mt-1.5 shrink-0" />
                                {issue}
                              </li>
                            ))}
                          </ul>
                        </div>

                        {visualResults.data.repairGuides && visualResults.data.repairGuides.length > 0 && (
                          <div className="p-4 bg-zinc-900 rounded-2xl border border-neon-purple/10">
                            <h5 className="text-xs font-bold text-neon-purple uppercase tracking-wider mb-3 flex items-center gap-2">
                              <BookOpen size={14} />
                              Related Repair Guides
                            </h5>
                            <div className="space-y-2">
                              {visualResults.data.repairGuides.map((guide: any, idx: number) => (
                                <a
                                  key={idx}
                                  href={guide.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between p-2 hover:bg-neon-purple/10 rounded-lg transition-colors group"
                                >
                                  <span className="text-sm text-zinc-300 group-hover:text-neon-purple">{guide.title}</span>
                                  <ExternalLink size={14} className="text-zinc-500 group-hover:text-neon-purple" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {onOpenWizard && (
                          <button
                            onClick={() => onOpenWizard({
                              partName: visualResults.data.partName,
                              commonIssues: visualResults.data.commonIssues
                            })}
                            className="w-full py-4 bg-neon-blue text-black rounded-2xl font-bold hover:bg-neon-blue/80 transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2 mt-4"
                          >
                            <Wrench size={18} />
                            Run Deeper Diagnostics
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="prose prose-sm prose-invert max-w-none text-zinc-300 leading-relaxed mb-6">
                          <p className="whitespace-pre-wrap">{visualResults.text}</p>
                        </div>
                      </div>
                    )}
                    
                    {visualResults.links.length > 0 && (
                      <div className="pt-6 border-t border-neon-purple/10">
                        <p className="text-xs font-bold text-neon-purple uppercase tracking-widest mb-3 flex items-center gap-2">
                          <ImageIcon size={14} />
                          Technical Diagrams & Photos
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {visualResults.links.map((link: any, idx: number) => (
                            link.web && (
                              <a
                                key={idx}
                                href={link.web.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group relative overflow-hidden bg-zinc-900 border border-zinc-800 rounded-2xl hover:border-neon-purple transition-all shadow-sm p-4 flex flex-col gap-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-zinc-100 truncate pr-4">
                                    {link.web.title || 'Diagram Link'}
                                  </span>
                                  <ExternalLink size={12} className="text-neon-purple/40 group-hover:text-neon-purple" />
                                </div>
                                <div className="text-[10px] text-zinc-500 truncate">
                                  {new URL(link.web.uri).hostname}
                                </div>
                              </a>
                            )
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'guides' && guideResults && (
                  <div className="bg-neon-orange/5 border border-neon-orange/10 p-6 rounded-3xl">
                    <div className="flex items-center gap-3 mb-4 text-neon-orange">
                      <Wrench size={24} />
                      <h3 className="text-xl font-bold">Repair Guides & Procedures</h3>
                    </div>
                    <div className="prose prose-sm prose-invert max-w-none text-zinc-300 leading-relaxed mb-6">
                      <p className="whitespace-pre-wrap">{guideResults.text}</p>
                    </div>

                    {isExtractingTools ? (
                      <div className="mb-6 p-4 bg-zinc-900 rounded-2xl border border-neon-orange/10 flex items-center gap-3 text-neon-orange animate-pulse">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-xs font-bold">Extracting required tools...</span>
                      </div>
                    ) : guideResults.tools && guideResults.tools.length > 0 && (
                      <div className="mb-6 p-4 bg-zinc-900 rounded-2xl border border-neon-orange/10">
                        <h4 className="text-xs font-bold text-neon-orange uppercase tracking-wider mb-3 flex items-center gap-2">
                          <Hammer size={14} />
                          Required Tools
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {guideResults.tools.map((tool: string, idx: number) => (
                            <span key={idx} className="px-3 py-1 bg-neon-orange/10 text-neon-orange rounded-lg text-xs font-medium border border-neon-orange/20">
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {guideResults.links.length > 0 && (
                      <div className="pt-6 border-t border-neon-orange/10">
                        <p className="text-xs font-bold text-neon-orange uppercase tracking-widest mb-3 flex items-center gap-2">
                          <ExternalLink size={14} />
                          Full Repair Guides
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {guideResults.links.map((link: any, idx: number) => (
                            link.web && (
                              <a
                                key={idx}
                                href={link.web.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs py-2 px-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-neon-orange hover:text-neon-orange transition-all flex items-center gap-2 shadow-sm"
                              >
                                <Search size={12} />
                                {link.web.title || 'View Guide'}
                              </a>
                            )
                          ))}
                        </div>
                      </div>
                    )}

                    {onOpenWizard && (
                      <button
                        onClick={() => onOpenWizard({
                          partName: query,
                          commonIssues: []
                        })}
                        className="w-full py-4 bg-neon-blue text-black rounded-2xl font-bold hover:bg-neon-blue/80 transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2 mt-6"
                      >
                        <Wrench size={18} />
                        Run Deeper Diagnostics
                      </button>
                    )}
                  </div>
                )}

                {activeTab === 'oem' && oemResults && (
                  <div className="bg-neon-pink/5 border border-neon-pink/10 p-6 rounded-3xl">
                    <div className="flex items-center gap-3 mb-4 text-neon-pink">
                      <FileText size={24} />
                      <h3 className="text-xl font-bold">OEM Technical Data</h3>
                    </div>
                    <div className="prose prose-sm prose-invert max-w-none text-zinc-300 leading-relaxed mb-6">
                      <p className="whitespace-pre-wrap">{oemResults.text}</p>
                    </div>

                    {oemResults.links.length > 0 && (
                      <div className="pt-6 border-t border-neon-pink/10">
                        <p className="text-xs font-bold text-neon-pink uppercase tracking-widest mb-3 flex items-center gap-2">
                          <ExternalLink size={14} />
                          Technical Sources
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {oemResults.links.map((link: any, idx: number) => (
                            link.web && (
                              <a
                                key={idx}
                                href={link.web.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs py-2 px-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-neon-pink hover:text-neon-pink/80 transition-all flex items-center gap-2 shadow-sm"
                              >
                                <Search size={12} />
                                {link.web.title || 'Technical Data'}
                              </a>
                            )
                          ))}
                        </div>
                      </div>
                    )}

                    {onOpenWizard && (
                      <button
                        onClick={() => onOpenWizard({
                          partName: query,
                          commonIssues: []
                        })}
                        className="w-full py-4 bg-neon-blue text-black rounded-2xl font-bold hover:bg-neon-blue/80 transition-all shadow-lg shadow-neon-blue/20 flex items-center justify-center gap-2 mt-6"
                      >
                        <Wrench size={18} />
                        Run Deeper Diagnostics
                      </button>
                    )}
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => { setResults(null); setManualResults(null); setVisualResults(null); setGuideResults(null); setOemResults(null); setNearbyStores(null); setQuery(''); }}
                    className="flex-1 py-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-2xl font-bold transition-all border border-zinc-800"
                  >
                    New Search
                  </button>
                  <button
                    onClick={handleExportToChat}
                    className={`flex-1 py-4 ${activeTab === 'parts' ? 'bg-neon-green hover:bg-neon-green/80 shadow-neon-green/20' : activeTab === 'manuals' ? 'bg-neon-blue hover:bg-neon-blue/80 shadow-neon-blue/20' : activeTab === 'guides' ? 'bg-neon-orange hover:bg-neon-orange/80 shadow-neon-orange/20' : activeTab === 'oem' ? 'bg-neon-pink hover:bg-neon-pink/80 shadow-neon-pink/20' : 'bg-neon-purple hover:bg-neon-purple/80 shadow-neon-purple/20'} text-black rounded-2xl font-bold transition-all shadow-lg flex items-center justify-center gap-2`}
                  >
                    <Tag size={18} />
                    Save to Chat
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-zinc-500 text-center space-y-4">
                <div className={`w-20 h-20 ${activeTab === 'parts' ? 'bg-neon-green/10 text-neon-green' : activeTab === 'manuals' ? 'bg-neon-blue/10 text-neon-blue' : activeTab === 'guides' ? 'bg-neon-orange/10 text-neon-orange' : activeTab === 'oem' ? 'bg-neon-pink/10 text-neon-pink' : 'bg-neon-purple/10 text-neon-purple'} rounded-3xl flex items-center justify-center transition-colors`}>
                  {activeTab === 'parts' ? <Package size={32} /> : activeTab === 'manuals' ? <BookOpen size={32} /> : activeTab === 'guides' ? <Wrench size={32} /> : activeTab === 'oem' ? <FileText size={32} /> : <ImageIcon size={32} />}
                </div>
                <div className="max-w-xs">
                  <p className="font-bold text-zinc-100">
                    {activeTab === 'parts' ? 'Ready to find your parts' : activeTab === 'manuals' ? 'Ready to find repair manuals' : activeTab === 'guides' ? 'Ready to find repair guides' : activeTab === 'oem' ? 'Ready to find OEM data' : 'Ready to find diagrams'}
                  </p>
                  <p className="text-sm text-zinc-400">
                    {activeTab === 'parts' 
                      ? 'Enter a part number or component name above to search global catalogs and local stores.' 
                      : activeTab === 'manuals'
                      ? 'Enter a manual title, vehicle model, or repair procedure to find official guides.'
                      : activeTab === 'oem'
                      ? 'Search for TSBs, wiring diagrams, torque specs, and fluid capacities.'
                      : activeTab === 'guides'
                      ? 'Search for step-by-step repair procedures and troubleshooting workflows.'
                      : 'Search for wiring diagrams, fuse box layouts, or component location photos.'}
                  </p>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
