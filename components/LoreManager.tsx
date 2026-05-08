
import React, { useState } from 'react';
import { StoryConfig, LoreEntry } from '../types';
import { db, auth } from '../firebase';
import { collection, addDoc, deleteDoc, doc, writeBatch, getDocs } from 'firebase/firestore';

interface LoreManagerProps {
  config: StoryConfig;
}

const LoreManager: React.FC<LoreManagerProps> = ({ config }) => {
  const [newLore, setNewLore] = useState<Partial<LoreEntry>>({
    category: 'Generic',
    question: '',
    answer: '',
    isSpoiler: false
  });
  const [showSuccess, setShowSuccess] = useState(false);

  const handleAdd = async () => {
    if (!newLore.question || !newLore.answer || !auth.currentUser) return;
    
    const entry: LoreEntry = {
      id: Math.random().toString(36).substr(2, 9),
      category: newLore.category as any,
      question: newLore.question,
      answer: newLore.answer,
      isSpoiler: !!newLore.isSpoiler
    };

    try {
      await addDoc(collection(db, 'lore'), {
        ...entry,
        createdBy: auth.currentUser.uid,
        createdAt: new Date().toISOString()
      });
      
      setNewLore({ category: 'Generic', question: '', answer: '', isSpoiler: false });
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);
    } catch (error) {
      console.error("Error adding lore:", error);
    }
  };

  const removeLore = async (id: string) => {
    try {
      // We need to find the document with the matching 'id' field
      const q = collection(db, 'lore');
      const snapshot = await getDocs(q);
      const docToDelete = snapshot.docs.find(d => d.data().id === id);
      
      if (docToDelete) {
        await deleteDoc(doc(db, 'lore', docToDelete.id));
      }
    } catch (error) {
      console.error("Error removing lore:", error);
    }
  };

  const clearAll = async () => {
    if (window.confirm("Are you sure you want to clear the entire archive knowledge? This cannot be undone.")) {
      try {
        const q = collection(db, 'lore');
        const snapshot = await getDocs(q);
        const batch = writeBatch(db);
        snapshot.docs.forEach((d) => {
          batch.delete(d.ref);
        });
        await batch.commit();
      } catch (error) {
        console.error("Error clearing lore:", error);
      }
    }
  };

  return (
    <div className="w-full max-w-4xl glass rounded-3xl p-8 space-y-8 shadow-[0_0_60px_rgba(220,38,38,0.1)] border-2 border-red-900/20 relative">
      <div className="border-b border-red-900/30 pb-6 flex justify-between items-end">
        <div>
          <h2 className="spicy-font text-3xl text-white italic font-black uppercase tracking-tighter">DATA <span className="text-orange-600">INPUT</span></h2>
          <p className="text-red-400/60 text-xs uppercase tracking-[0.3em] font-bold mt-2">Update AI Knowledge</p>
        </div>
        <button 
          onClick={clearAll}
          className="bg-red-950/40 hover:bg-red-600 text-red-500 hover:text-white border border-red-900/30 px-6 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg active:scale-95"
        >
          Clear Archive
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-black/40 p-8 rounded-2xl border border-red-900/20 relative">
        {showSuccess && (
          <div className="absolute inset-0 bg-red-600/10 backdrop-blur-sm z-50 flex items-center justify-center rounded-2xl animate-in fade-in duration-300">
            <div className="bg-red-600 text-white font-black px-8 py-4 rounded-2xl shadow-2xl animate-bounce">
               ADDED SUCCESSFULLY!
            </div>
          </div>
        )}
        <div className="space-y-6">
          <div>
            <label className="block text-[10px] font-black uppercase text-red-600 mb-2 tracking-widest italic">Question (User Ask)</label>
            <input
              type="text"
              value={newLore.question}
              onChange={(e) => setNewLore({ ...newLore, question: e.target.value })}
              className="w-full bg-zinc-950 border-2 border-zinc-800 rounded-xl p-4 text-red-50 focus:border-red-600 outline-none transition-all font-bold text-right text-lg"
              dir="rtl"
              placeholder="السؤال هنا..."
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase text-red-600 mb-2 tracking-widest italic">Category</label>
            <select
              value={newLore.category}
              onChange={(e) => setNewLore({ ...newLore, category: e.target.value as any })}
              className="w-full bg-zinc-950 border-2 border-zinc-800 rounded-xl p-3 text-zinc-400 focus:border-red-600 outline-none transition-all font-bold uppercase tracking-widest text-xs"
            >
              <option value="Character">Character</option>
              <option value="World">World</option>
              <option value="Timeline">Timeline</option>
              <option value="Generic">Generic</option>
            </select>
          </div>
        </div>
        <div className="space-y-6">
          <div>
            <label className="block text-[10px] font-black uppercase text-red-600 mb-2 tracking-widest italic">Response (AI Truth)</label>
            <textarea
              value={newLore.answer}
              onChange={(e) => setNewLore({ ...newLore, answer: e.target.value })}
              className="w-full h-32 bg-zinc-950 border-2 border-zinc-800 rounded-xl p-4 text-red-50 focus:border-red-600 outline-none transition-all resize-none font-bold text-right text-lg"
              dir="rtl"
              placeholder="الجواب هنا..."
            />
          </div>
          <button
            onClick={handleAdd}
            className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-xl transition-all shadow-[0_0_20px_rgba(220,38,38,0.3)] active:scale-95 uppercase text-xs tracking-[0.2em]"
          >
            Add To Knowledge
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-zinc-600 text-[10px] font-black uppercase tracking-[0.4em]">Current Knowledge Base ({config.lore.length})</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 overflow-y-auto max-h-[400px] pr-4 custom-scrollbar">
          {config.lore.length === 0 && (
            <div className="text-center py-12 border-2 border-dashed border-red-900/10 rounded-3xl">
              <p className="text-zinc-800 font-black uppercase text-[10px] tracking-widest">No entries found in archive</p>
            </div>
          )}
          {config.lore.map((l) => (
            <div key={l.id} className="bg-zinc-900/20 border border-red-900/5 p-6 rounded-2xl flex justify-between items-center group hover:border-red-600/20 transition-all">
              <div className="flex-1 text-right" dir="rtl">
                <div className="flex items-center gap-3 mb-2 justify-end">
                  <span className="text-[8px] font-black px-3 py-0.5 rounded-full bg-zinc-800 text-red-500 uppercase tracking-widest border border-red-900/20">{l.category}</span>
                </div>
                <h4 className="font-black text-white text-md mb-1 italic">Q: {l.question}</h4>
                <p className="text-xs text-red-200/40 leading-relaxed font-bold">A: {l.answer}</p>
              </div>
              <button 
                onClick={() => removeLore(l.id)}
                className="opacity-0 group-hover:opacity-100 bg-red-900/10 hover:bg-red-600 text-red-900 hover:text-white border border-red-900/20 p-2 rounded-lg transition-all font-black text-[8px] uppercase ml-6"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LoreManager;
