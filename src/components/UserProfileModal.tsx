import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Car, Plus, Trash2, Save, AlertCircle, BookOpen, Search } from 'lucide-react';
import { UserProfile, Vehicle } from '../types';

interface UserProfileModalProps {
  profile: UserProfile | null;
  onClose: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onFindManual?: (vehicle: Vehicle) => void;
  onOpenManualsLibrary?: (vehicle: Vehicle) => void;
}

export function UserProfileModal({ profile, onClose, onUpdateProfile, onFindManual, onOpenManualsLibrary }: UserProfileModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newVehicle, setNewVehicle] = useState<Partial<Vehicle>>({
    make: '',
    model: '',
    year: new Date().getFullYear(),
    vin: '',
    licensePlate: '',
    nickname: ''
  });
  const [error, setError] = useState<string | null>(null);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVehicle.make || !newVehicle.model || !newVehicle.year) {
      setError('Please fill in make, model, and year.');
      return;
    }

    const vehicle: Vehicle = {
      id: crypto.randomUUID(),
      make: newVehicle.make!,
      model: newVehicle.model!,
      year: Number(newVehicle.year),
      ...(newVehicle.engine && { engine: newVehicle.engine }),
      ...(newVehicle.vin && { vin: newVehicle.vin }),
      ...(newVehicle.licensePlate && { licensePlate: newVehicle.licensePlate }),
      ...(newVehicle.nickname && { nickname: newVehicle.nickname })
    };

    const currentVehicles = profile?.vehicles || [];
    await onUpdateProfile({
      vehicles: [...currentVehicles, vehicle]
    });

    setIsAdding(false);
    setNewVehicle({ make: '', model: '', year: new Date().getFullYear(), vin: '', licensePlate: '', nickname: '' });
    setError(null);
  };

  const handleRemoveVehicle = async (id: string) => {
    const currentVehicles = profile?.vehicles || [];
    await onUpdateProfile({
      vehicles: currentVehicles.filter(v => v.id !== id)
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-zinc-900 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-zinc-800"
      >
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-900/20">
              <Car size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">My Garage</h2>
              <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Manage your saved vehicles</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-full transition-all text-zinc-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Saved Vehicles</h3>
              {!isAdding && (
                <button
                  onClick={() => setIsAdding(true)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all"
                >
                  <Plus size={14} />
                  Add Vehicle
                </button>
              )}
            </div>

            <AnimatePresence>
              {isAdding && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddVehicle}
                  className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl space-y-4 overflow-hidden"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Make</label>
                      <input
                        type="text"
                        value={newVehicle.make}
                        onChange={e => setNewVehicle({ ...newVehicle, make: e.target.value })}
                        placeholder="e.g. Honda"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Model</label>
                      <input
                        type="text"
                        value={newVehicle.model}
                        onChange={e => setNewVehicle({ ...newVehicle, model: e.target.value })}
                        placeholder="e.g. Civic"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Year</label>
                      <input
                        type="number"
                        value={newVehicle.year}
                        onChange={e => setNewVehicle({ ...newVehicle, year: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">VIN (Optional)</label>
                      <input
                        type="text"
                        value={newVehicle.vin || ''}
                        onChange={e => setNewVehicle({ ...newVehicle, vin: e.target.value })}
                        placeholder="17-digit VIN"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">License Plate (Optional)</label>
                      <input
                        type="text"
                        value={newVehicle.licensePlate || ''}
                        onChange={e => setNewVehicle({ ...newVehicle, licensePlate: e.target.value })}
                        placeholder="ABC-1234"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase ml-1">Nickname (Optional)</label>
                      <input
                        type="text"
                        value={newVehicle.nickname}
                        onChange={e => setNewVehicle({ ...newVehicle, nickname: e.target.value })}
                        placeholder="e.g. Daily Driver"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-sm text-white"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 text-red-400 text-xs font-medium">
                      <AlertCircle size={14} />
                      {error}
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold transition-all"
                    >
                      <Save size={16} />
                      Save Vehicle
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAdding(false)}
                      className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 rounded-lg text-sm font-bold transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 gap-3">
              {profile?.vehicles && profile.vehicles.length > 0 ? (
                profile.vehicles.map((vehicle) => (
                  <motion.div
                    key={vehicle.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-4 bg-zinc-800/30 border border-zinc-800 rounded-2xl flex items-center justify-between group hover:border-zinc-700 transition-all"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-500 group-hover:text-emerald-500 transition-colors">
                        <Car size={24} />
                      </div>
                      <div>
                        <h4 className="font-bold text-white">
                          {vehicle.nickname || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                        </h4>
                        <div className="flex flex-col gap-0.5">
                          {vehicle.nickname && (
                            <p className="text-xs text-zinc-500">{vehicle.year} {vehicle.make} {vehicle.model}</p>
                          )}
                          {vehicle.licensePlate && (
                            <p className="text-[10px] font-bold text-emerald-500/80 uppercase tracking-wider">
                              Plate: {vehicle.licensePlate}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {onOpenManualsLibrary && (
                        <button
                          onClick={() => onOpenManualsLibrary(vehicle)}
                          className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-all border border-zinc-700"
                          title="Open Repair Database"
                        >
                          <BookOpen size={14} className="text-neon-blue" />
                          Database
                        </button>
                      )}
                      {onFindManual && (
                        <button
                          onClick={() => onFindManual(vehicle)}
                          className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-all border border-zinc-700"
                          title="Find Haynes Manual"
                        >
                          <Search size={14} className="text-neon-purple" />
                          Find Manual
                        </button>
                      )}
                      <button
                        onClick={() => handleRemoveVehicle(vehicle.id)}
                        className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                        title="Remove Vehicle"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </motion.div>
                ))
              ) : !isAdding && (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 bg-zinc-800/50 rounded-full flex items-center justify-center text-zinc-600">
                    <Car size={32} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-zinc-400 font-medium">Your garage is empty</p>
                    <p className="text-xs text-zinc-500">Add your vehicles to quickly access specs and manuals.</p>
                  </div>
                  <button
                    onClick={() => setIsAdding(true)}
                    className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-sm font-bold transition-all border border-zinc-700"
                  >
                    Add Your First Vehicle
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
