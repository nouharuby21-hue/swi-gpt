
import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { sendMessageWithRotation } from '../services/geminiService';
import { StoryConfig, ChatMessage } from '../types';
import { SYSTEM_PROMPT_TEMPLATE } from '../constants';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, query, orderBy, limit, onSnapshot } from 'firebase/firestore';

interface ChatInterfaceProps {
  config: StoryConfig;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ config }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // If no user, we use local state only
    if (!auth.currentUser || auth.currentUser.isAnonymous) {
      if (messages.length === 0) {
        setMessages([
          { 
            role: 'model', 
            text: "مرحبا بالسبايسية نورتينا 🌶️❤️\n\nشنو أول حاجة بغيتي تسوليني عليها اليوم؟ 👀", 
            timestamp: Date.now() 
          }
        ]);
      }
      return;
    }

    const chatRef = collection(db, 'users', auth.currentUser.uid, 'chats');
    const q = query(chatRef, orderBy('timestamp', 'asc'), limit(50));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => doc.data() as ChatMessage);
      if (msgs.length === 0) {
        setMessages([
          { 
            role: 'model', 
            text: "مرحبا بالسبايسية نورتينا 🌶️❤️\n\nشنو أول حاجة بغيتي تسوليني عليها اليوم؟ 👀", 
            timestamp: Date.now() 
          }
        ]);
      } else {
        setMessages(msgs);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${auth.currentUser?.uid}/chats`);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(index);
      setTimeout(() => setCopyFeedback(null), 2000);
    }).catch(err => {
      console.error("Clipboard error:", err);
    });
  };

  const renderMessageText = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);
    
    return parts.map((part, i) => {
      if (part.match(urlRegex)) {
        return (
          <a 
            key={i} 
            href={part} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-orange-500 hover:text-orange-400 underline break-all font-bold"
          >
            {part}
          </a>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    // Guest mode support: if not logged in with Google, we just skip Firestore persistence for user's private history
    const userMessage: ChatMessage = { 
      role: 'user', 
      text: input, 
      timestamp: Date.now() 
    };

    setIsLoading(true);
    const currentInput = input;
    setInput('');

    // Update local state immediately for guest feel
    if (!auth.currentUser || auth.currentUser.isAnonymous) {
      setMessages(prev => [...prev, userMessage]);
    }

    try {
      // 1. Save user message to Firestore if authenticated (not anonymous)
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        const chatRef = collection(db, 'users', auth.currentUser.uid, 'chats');
        await addDoc(chatRef, userMessage);
      }

      // 2. Add to global feed (optional for anonymous/guests)
      try {
        await addDoc(collection(db, 'global_feed'), {
          question: currentInput,
          userDisplayName: auth.currentUser?.displayName || 'Guest',
          timestamp: Date.now()
        });
      } catch (e) {
        console.warn("Could not post to global feed", e);
      }

      // 3. Get AI Response with rotation
      const aiResponse = await sendMessageWithRotation(
        currentInput,
        SYSTEM_PROMPT_TEMPLATE(config)
      );

      const botMessage: ChatMessage = { 
        role: 'model', 
        text: aiResponse || "سمحي ليا، مالقيتش الجواب دابا.. عاودي سولي!", 
        timestamp: Date.now() 
      };

      // 4. Save AI response to Firestore if authenticated (not anonymous)
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        const chatRef = collection(db, 'users', auth.currentUser.uid, 'chats');
        await addDoc(chatRef, botMessage);
      } else {
        setMessages(prev => [...prev, botMessage]);
      }

    } catch (err) {
      console.error(err);
      const errorMsg = { role: 'model' as const, text: "وقع شي مشكل في الأرشيف.. حاولي مرة أخرى أختي!", timestamp: Date.now() };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[700px] w-full max-w-2xl glass rounded-[2.5rem] overflow-hidden shadow-[0_0_80px_rgba(220,38,38,0.15)] border-2 border-red-900/30 relative">
      <div className="p-6 border-b border-red-900/20 flex justify-between items-center bg-black/60">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse shadow-[0_0_10px_rgba(220,38,38,1)]"></div>
          <h2 className="spicy-font text-sm font-black text-white uppercase tracking-[0.2em]">Live Archive Feed</h2>
        </div>
        <div className="flex gap-1.5">
          <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
          <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
          <div className="w-2 h-2 rounded-full bg-zinc-800"></div>
        </div>
      </div>
      
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {m.role === 'user' ? (
              <div className="max-w-[80%] rounded-2xl px-6 py-4 bg-zinc-900 text-zinc-100 font-bold border border-zinc-800 shadow-xl break-words">
                {m.text}
              </div>
            ) : (
              <div className="w-full relative group animate-in fade-in slide-in-from-left-4 duration-300">
                <div className="absolute -left-2 top-0 bottom-0 w-1 bg-red-600 rounded-full"></div>
                <div className="bg-black/80 border-2 border-red-900/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden group-hover:border-red-600/40 transition-colors">
                  <div className="flex justify-between items-center mb-4 pb-3 border-b border-red-900/10">
                    <span className="text-[11px] font-black text-red-600 uppercase tracking-[0.4em]">ASK SWI</span>
                    <button 
                      onClick={() => handleCopy(m.text, i)}
                      className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full border transition-all ${
                        copyFeedback === i 
                        ? 'bg-green-600/20 border-green-600 text-green-500' 
                        : 'bg-red-950/20 border-red-900/40 text-red-400 hover:bg-red-600 hover:text-white hover:border-red-600'
                      }`}
                    >
                      {copyFeedback === i ? 'COPIED!' : 'COPY TEA'}
                    </button>
                  </div>
                  <div className="text-red-50 text-xl leading-relaxed font-medium text-right break-words whitespace-pre-wrap" dir="rtl">
                    {renderMessageText(m.text)}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-900/40"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-red-900/40"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-red-900/40"></span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-red-950/20 border border-red-900/10 px-6 py-4 rounded-3xl animate-pulse text-red-500 font-black text-xs uppercase tracking-widest italic">
              Searching Archives...
            </div>
          </div>
        )}
      </div>

      <div className="p-8 bg-zinc-950/80 border-t border-red-900/20">
        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask the archives..."
              className="w-full bg-black border-2 border-zinc-900 focus:border-red-600 rounded-2xl px-6 py-4 focus:outline-none transition-all text-right font-bold text-white placeholder-zinc-700"
              dir="rtl"
            />
          </div>

          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="bg-red-600 hover:bg-red-500 text-white font-black p-4 rounded-2xl transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(220,38,38,0.3)] active:scale-95 flex items-center justify-center"
          >
            <Send size={24} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
