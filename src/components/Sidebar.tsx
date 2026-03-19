import React from 'react';
import { Plus, MessageSquare, Trash2, LogOut, User as UserIcon, Settings, Wrench, Package } from 'lucide-react';
import { motion } from 'motion/react';
import { ChatSession, UserProfile } from '../types';

interface SidebarProps {
  chats: ChatSession[];
  currentChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  onOpenWizard: () => void;
  onOpenPartFinder: () => void;
  profile: UserProfile | null;
  onLogout: () => void;
}

export function Sidebar({ chats, currentChatId, onSelectChat, onNewChat, onDeleteChat, onOpenWizard, onOpenPartFinder, profile, onLogout }: SidebarProps) {
  return (
    <div className="w-80 h-full bg-zinc-900 text-zinc-100 flex flex-col border-r border-zinc-800">
      <div className="p-4 space-y-2">
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-all shadow-lg shadow-emerald-900/20"
        >
          <Plus size={20} />
          New Repair Session
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOpenWizard}
            className="flex items-center justify-center gap-2 py-3 px-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-xl font-medium transition-all border border-zinc-700 text-xs"
          >
            <Wrench size={14} className="text-emerald-500" />
            Wizard
          </button>
          <button
            onClick={onOpenPartFinder}
            className="flex items-center justify-center gap-2 py-3 px-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-xl font-medium transition-all border border-zinc-700 text-xs"
          >
            <Package size={14} className="text-blue-500" />
            Part Finder
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {chats.map((chat) => (
          <div
            key={chat.id}
            className={`group flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${
              currentChatId === chat.id ? 'bg-zinc-800 text-white shadow-inner' : 'hover:bg-zinc-800/50 text-zinc-400'
            }`}
            onClick={() => onSelectChat(chat.id)}
          >
            <MessageSquare size={18} className={currentChatId === chat.id ? 'text-emerald-500' : ''} />
            <span className="flex-1 truncate text-sm font-medium">{chat.title}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteChat(chat.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-1 hover:bg-zinc-700 rounded-md transition-all text-zinc-500 hover:text-red-400"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-zinc-800 bg-zinc-900/50">
        <div className="flex items-center gap-3 mb-4">
          {profile?.photoURL ? (
            <img src={profile.photoURL} alt={profile.displayName} className="w-10 h-10 rounded-full border border-zinc-700" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
              <UserIcon size={20} className="text-zinc-500" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{profile?.displayName || 'Mechanic'}</p>
            <p className="text-xs text-zinc-500 truncate">{profile?.email}</p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={onLogout}
            className="flex-1 flex items-center justify-center gap-2 py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-all"
          >
            <LogOut size={16} />
            Logout
          </button>
          <button className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-all">
            <Settings size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
