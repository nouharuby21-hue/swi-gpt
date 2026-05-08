
import React, { useState, useEffect } from 'react';
import ChatInterface from './components/ChatInterface';
import LoreManager from './components/LoreManager';
import { INITIAL_STORY } from './constants';
import { StoryConfig, LoreEntry } from './types';
import { auth, db, googleProvider, onAuthStateChanged, User, signInAnonymously } from './firebase';
import { signInWithPopup, signOut } from 'firebase/auth';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';
import { LogIn, LogOut, Database, MessageSquare, User as UserIcon } from 'lucide-react';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'lore'>('chat');
  
  // Load config from Firestore or use initial
  const [config, setConfig] = useState<StoryConfig>(INITIAL_STORY);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Sync Lore from Firestore
  useEffect(() => {
    const loreRef = collection(db, 'lore');
    const unsubscribe = onSnapshot(loreRef, (snapshot) => {
      if (snapshot.empty) {
        // Only seed if user is admin and authenticated
        if (user && user.email === 'nouharuby21@gmail.com') {
          INITIAL_STORY.lore.forEach(async (entry) => {
            try {
              await setDoc(doc(db, 'lore', entry.id), entry);
            } catch (e) {
              console.error("Failed to seed lore", e);
            }
          });
        }
      } else {
        const loreList = snapshot.docs.map(doc => doc.data() as LoreEntry);
        setConfig(prev => ({ ...prev, lore: loreList }));
      }
    }, (error) => {
      console.error("Lore sync error:", error);
    });
    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const u = result.user;
      // Create user document if it doesn't exist
      await setDoc(doc(db, 'users', u.uid), {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoURL: u.photoURL,
        lastLogin: new Date().toISOString()
      }, { merge: true });
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        console.log("User closed the login popup.");
        return;
      }
      console.error("Login failed", error);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const isAdmin = user?.email === 'nouharuby21@gmail.com';

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#0a0000] flex items-center justify-center">
        <div className="animate-pulse text-red-600 spicy-font text-2xl font-black uppercase tracking-widest">
          Loading Archives...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center bg-[#0a0000] selection:bg-red-900/40">
      {/* Navigation Header */}
      <nav className="w-full border-b border-red-900/30 py-6 px-8 flex flex-col md:flex-row justify-between items-center gap-6 glass sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <div 
            className="w-12 h-12 bg-gradient-to-br from-red-600 to-orange-500 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(220,38,38,0.4)] rotate-3 cursor-pointer hover:rotate-0 transition-transform"
          >
            <span className="text-white font-black text-2xl spicy-font">SWI</span>
          </div>
          <div>
            <h1 className="spicy-font text-2xl font-black text-white tracking-tighter cursor-default">
              SPICY<span className="text-red-500">STORIES</span>
            </h1>
            <div className="flex items-center gap-2">
               <span className="text-red-400 text-[10px] uppercase tracking-[0.3em] font-black">
                {config.title}
               </span>
               <span className="text-[8px] bg-red-600/20 text-red-500 px-2 py-0.5 rounded-full font-bold border border-red-900/20">LIVE FEED</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user && !user.isAnonymous ? (
            <div className="flex items-center gap-4">
              {isAdmin && (
                <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-red-900/20">
                  <button 
                    onClick={() => setActiveTab('chat')}
                    className={`px-4 py-2 rounded-lg flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'chat' ? 'bg-red-600 text-white' : 'text-zinc-500 hover:text-red-400'}`}
                  >
                    <MessageSquare size={14} /> Chat
                  </button>
                  <button 
                    onClick={() => setActiveTab('lore')}
                    className={`px-4 py-2 rounded-lg flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'lore' ? 'bg-red-600 text-white' : 'text-zinc-500 hover:text-red-400'}`}
                  >
                    <Database size={14} /> Lore
                  </button>
                </div>
              )}
              <div className="flex items-center gap-3 bg-zinc-900/30 px-4 py-2 rounded-2xl border border-zinc-800">
                <img src={user.photoURL || ''} alt="" className="w-6 h-6 rounded-full border border-red-600/30" referrerPolicy="no-referrer" />
                <span className="text-white text-[10px] font-black uppercase tracking-wider hidden sm:inline">{user.displayName}</span>
                <button onClick={handleLogout} className="text-red-500 hover:text-red-400 transition-colors">
                  <LogOut size={18} />
                </button>
              </div>
            </div>
          ) : (
            <button 
              onClick={handleLogin}
              className="flex items-center gap-2 bg-red-600/20 hover:bg-red-600 text-red-500 hover:text-white px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border border-red-900/40 active:scale-95"
            >
              <LogIn size={14} /> Admin Access
            </button>
          )}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 w-full flex flex-col items-center justify-center p-6 md:p-12 gap-8 relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-red-600/5 rounded-full blur-[150px] pointer-events-none"></div>

        <div className="w-full flex flex-col items-center animate-in fade-in slide-in-from-bottom-12 duration-700">
          {activeTab === 'chat' ? (
            <>
              <div className="text-center mb-16">
                <h2 className="spicy-font text-6xl text-white mb-4 font-black italic tracking-tighter uppercase">
                  ASK <span className="gradient-text">SWI</span>
                </h2>
                <div className="h-1.5 w-24 bg-red-600 mx-auto rounded-full mb-6"></div>
                <p className="text-red-200/40 text-[10px] uppercase font-black tracking-[0.5em]">Direct Archive Feed</p>
              </div>
              <ChatInterface config={config} />
            </>
          ) : (
            <LoreManager config={config} />
          )}
        </div>
      </main>

      <footer className="w-full py-20 px-8 text-center border-t border-red-900/10 mt-20 bg-black relative">
        <p className="spicy-font font-black italic text-4xl mb-8 gradient-text opacity-50 select-none">STAY SPICY.</p>
        
        <div className="flex flex-col items-center gap-12">
          <div className="text-zinc-800 font-black text-[9px] uppercase tracking-[0.2em]">
            Founding Member: Nouha Rb
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
