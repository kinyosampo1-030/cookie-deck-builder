// @ts-nocheck
import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  LayoutGrid, List, // 🌟 新增這兩個
  Search, Filter, Trash2, AlertCircle, Layers, Box, Zap, AlertTriangle, Palette, RotateCw, Plus, Minus, X, Image as ImageIcon, Upload, Eye, Share2, Download, Link as LinkIcon, Copy, Database, Cloud, Lock, Unlock, LogOut, RefreshCw, Pencil, Star, Youtube, FileJson, WifiOff, CheckCircle, Cookie, Ban, AlertOctagon, Menu, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, ExternalLink, Facebook, UserCog, Dices, PackageOpen, Printer, Repeat, Gem, Languages, Crown, Flame, PawPrint, Sparkles, Swords, Save, Globe, MessageCircle, Heart, Send, Clock 
} from "lucide-react";
import { initializeApp } from "firebase/app";
import {
  getAuth, signInAnonymously, signInWithCustomToken, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut, onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore, initializeFirestore, persistentLocalCache, collection, doc, setDoc, getDoc, addDoc, onSnapshot, query, writeBatch, deleteDoc, where, getDocs, orderBy, updateDoc, increment, runTransaction, limit
} from "firebase/firestore";

// 👇 [Storage 第一步]：新增這行，引入 Storage 相關功能
import { getStorage, ref, uploadString, getDownloadURL } from "firebase/storage";

// --- Firebase Initialization ---
let app = null; let auth = null; let db = null;
let storage = null; // 👇 [Storage 第二步 A]：宣告 storage 變數
const appId = "my-deck-builder-v1";

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyDK-feks4M0aZaJY4-gFcP_TxVcJLfMuxo",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "cookierunbraverse.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "cookierunbraverse",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "cookierunbraverse.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "1061622650816",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:1061622650816:web:b61e2490336b244bf01a25",
  measurementId: import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID || "G-YK70VGHNRN",
};

try {
  if (firebaseConfig.apiKey) { 
    app = initializeApp(firebaseConfig); 
    auth = getAuth(app); 
    
    // 🌟 啟動本地快取魔法 (Local Cache) (您已經完美完成了！)
    db = initializeFirestore(app, {
      localCache: persistentLocalCache()
    });

    // 👇 [Storage 第二步 B]：初始化 Storage
    storage = getStorage(app);
  } 
  else { console.warn("Firebase API Key not found."); }
} catch (e) { console.error("Firebase initialization failed:", e); }

// --- 🌟 雙語翻譯字典 (Translation Engine) ---
const t = (text, lang) => {
  if (lang === 'zh') return text;
  const dict = {
    // Types
    "餅乾卡": "Cookie", "道具卡": "Item", "陷阱卡": "Trap", "場景卡": "Stage",
    // Colors
    "紅色": "Red", "黃色": "Yellow", "綠色": "Green", "藍色": "Blue", "紫色": "Purple", "黑色": "Black", "無色": "Pure",
    // Skills (包含最新的暈倒時、無技能等)
    "登場時": "On Play", "一回合一次": "Once per turn", "啟動": "Activate", "回合結束時": "Turn ends", "阻擋": "Blocker", "被動效果": "Passive", "在自己回合中": "Your turn", "暈倒時": "Faints", "無技能": "No Skill", "純白板": "Vanilla",
    // UI & Attributes
    "上古": "Ancient", "龍族": "Dragon", "野獸": "Beast", "靈魂果醬": "Soul Jam", "競技場": "Arena", "禁止": "Banned", "Limit 1": "Limit 1"
  };
  return dict[text] || text;
};

// 🌟 取得卡片名稱 (若為英文版且有填寫英文名稱，則顯示英文)
const cName = (card, lang) => (lang === 'en' && card.nameEn) ? card.nameEn : card.name;

// --- Constants ---
const CARD_TYPES = { COOKIE: "餅乾卡", ITEM: "道具卡", TRAP: "陷阱卡", SCENE: "場景卡" };
const CARD_COLORS = { RED: "紅色", YELLOW: "黃色", GREEN: "綠色", BLUE: "藍色", PURPLE: "紫色", BLACK: "黑色", COLORLESS: "無色" };
const CARD_LEVELS = { LV1: "LV.1", LV2: "LV.2", LV3: "LV.3", LV5: "LV.5" };
// 包含 BS10
const CARD_SERIES_OPTIONS = ["ST", "BS1", "BS2", "BS3", "BS4", "BS5", "BS6", "BS7", "BS8", "BS9", "BS10", "BS11", "BS12", "BS13", "P"];

const CARD_RARITIES = { C: "C (Common)", R: "R (Rare)", SR: "SR (Super Rare)", UR: "UR (Ultra Rare)"};

// 🌟 餅乾技能標籤清單
const COOKIE_SKILLS = ["登場時", "一回合一次", "啟動", "在自己回合中","回合結束時", "暈倒時", "阻擋", "被動效果", "無技能", "純白板"];

const CARD_BACK_URL = "https://static.wixstatic.com/media/2295bf_b9aee85e881243d99276b2f571927305~mv2.png";

const UPDATE_NOTICE_CONFIG = {
  enabled: true,                      // 開啟自動彈窗推播
  version: "2026-12-20-UI",           // 換上新版本號，讓所有玩家都能看到本次更新
  badge: "POOL UPDATE",
  title: "BS13《靈器傳說》正式上線！",
  subtitle: "趕快來蒐集全圖鑑吧！。",
  targetSeries: "",                   // 非卡池更新時留空，會自動隱藏「篩選系列」按鈕
  targetSearch: "BS13",
  featuredCardIds: [
    "BS13-038",
    "BS13-056",
    "P-191",
    "P-184"
  ],                
  highlightNotes: [
    "1.新增 BS13 +P卡完整卡表",
    "2.新增 BS13 圖鑑/抽卡",
    "3.新增 非FLIP 篩選按鈕"
  ]
};

const INITIAL_CARDS = [
  {
    id: "BS1-001", series: "BS1", number: "001", name: "勇氣餅乾", nameEn: "GingerBrave", type: CARD_TYPES.COOKIE, color: CARD_COLORS.RED, level: CARD_LEVELS.LV1, rarity: "C", 
    skills: ["無技能"], isExtra: false, isFlip: true, isAncient: false, isDragon: false, isBeast: false, isSoulJam: false, isForbidden: false, isLimitOne: false, effectText: "", showEffect: false, imageUrl: null,
  },
];

const isExtraDeckCard = (card) => card.isExtra === true;

const getCardColorStyles = (color) => {
  switch (color) {
    case CARD_COLORS.RED: return "bg-red-50 border-red-500 text-red-900";
    case CARD_COLORS.YELLOW: return "bg-yellow-50 border-yellow-500 text-yellow-900";
    case CARD_COLORS.GREEN: return "bg-emerald-50 border-emerald-500 text-emerald-900";
    case CARD_COLORS.BLUE: return "bg-blue-50 border-blue-500 text-blue-900";
    case CARD_COLORS.PURPLE: return "bg-purple-50 border-purple-500 text-purple-900";
    case CARD_COLORS.BLACK: return "bg-slate-200 border-slate-800 text-slate-900";
    case CARD_COLORS.COLORLESS: return "bg-slate-100 border-slate-400 text-slate-800";
    default: return "bg-gray-100 border-gray-400 text-gray-800";
  }
};

const getRarityStyle = (rarity) => {
    switch (rarity) {
        case 'EXR': return "bg-gradient-to-r from-rose-400 to-red-500 text-white border-rose-600 shadow-rose-200"; 
        case 'UR': return "bg-gradient-to-r from-yellow-400 to-amber-500 text-white border-amber-600 shadow-amber-200";
        case 'SR': return "bg-slate-700 text-white border-slate-800";
        case 'R': return "bg-blue-100 text-blue-800 border-blue-300";
        default: return "bg-slate-100 text-slate-600 border-slate-300";
    }
};

const groupCards = (cardList) => {
  const groups = {};
  cardList.forEach((card) => {
    const key = card.id;
    if (!groups[key]) groups[key] = { ...card, stackCount: 0 };
    groups[key].stackCount += 1;
  });
  return Object.values(groups).sort((a, b) => a.id.localeCompare(b.id));
};

const getDisplaySortWeight = (card) => {
    if (card.isFlip) return 100;
    if (card.type === CARD_TYPES.COOKIE) {
        if (card.level === CARD_LEVELS.LV1) return 1;
        if (card.level === CARD_LEVELS.LV2) return 2;
        if (card.level === CARD_LEVELS.LV3) return 3;
        return 4;
    }
    if (card.type === CARD_TYPES.ITEM) return 5;
    if (card.type === CARD_TYPES.TRAP) return 6;
    if (card.type === CARD_TYPES.SCENE) return 7;
    return 8;
};

const compressImage = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image(); img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas"); const MAX_WIDTH = 400; const scaleSize = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH; canvas.height = img.height * scaleSize;
        const ctx = canvas.getContext("2d"); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const fisherYatesShuffle = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
};

// --- Components ---

const Toast = ({ message, onClose }) => {
  useEffect(() => { const timer = setTimeout(onClose, 5000); return () => clearTimeout(timer); }, [message, onClose]);
  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[100] animate-bounce pointer-events-none">
      <div className="bg-slate-800 text-white px-6 py-3 rounded-lg shadow-xl flex items-center gap-2 font-bold border border-slate-600 pointer-events-auto cursor-pointer" onClick={onClose}><AlertCircle size={20} className="text-blue-400" />{message}</div>
    </div>
  );
};

const ProfileModal = ({ user, onClose, onUpdateProfile, onLogout, lang }) => {
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [isUpdating, setIsUpdating] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) return alert(lang==='en'?"Please enter a display name":"請輸入暱稱");
    setIsUpdating(true);
    try { await onUpdateProfile(displayName); onClose(); } catch (error) { alert("Error: " + error.message); } finally { setIsUpdating(false); }
  };
  return (
    <div className="fixed inset-0 bg-black/60 z-[999] flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800"><UserCog className="text-blue-600" /> {lang==='en'?'Profile':'會員資料管理'}</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 rounded-full transition-colors"><X size={24} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div><label className="block text-xs font-bold text-slate-700 mb-1">{lang==='en'?'Display Name':'顯示名稱 (暱稱)'}</label><input type="text" required className="w-full border-2 border-slate-200 rounded-lg p-2.5 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
          <div className="flex gap-3 pt-4 border-t border-slate-100">
            <button type="submit" disabled={isUpdating} className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm active:scale-95">{isUpdating ? "..." : (lang==='en'?'Save':'儲存修改')}</button>
            <button type="button" onClick={() => { onClose(); if (onLogout) onLogout(); }} className="flex-none bg-red-50 text-red-600 px-4 py-2.5 rounded-xl font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-1 border border-red-100 active:scale-95"><LogOut size={18} /> {lang==='en'?'Logout':'登出'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AuthModal = ({ onClose, onLogin, onRegister, lang }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      if (isRegister) {
        if (password.length < 6) throw new Error(lang==='en'?"Password too short":"密碼長度需大於6位");
        if (!displayName.trim()) throw new Error(lang==='en'?"Name required":"請輸入玩家暱稱");
        await onRegister(email, password, displayName);
      } else { await onLogin(email, password); }
      onClose();
    } catch (err) {
      let msg = err.message;
      if (err.code === 'auth/email-already-in-use') msg = lang==='en'?"Email in use":"此 Email 已被註冊";
      if (err.code === 'auth/invalid-credential') msg = lang==='en'?"Wrong credentials":"帳號或密碼錯誤";
      setError(msg);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[999] flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800"><UserCog className={isRegister ? "text-green-600" : "text-blue-600"} /> {isRegister ? (lang==='en'?'Register':'註冊新帳號') : (lang==='en'?'Login':'會員登入')}</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 rounded-full transition-colors"><X size={24} /></button>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-lg mb-6">
          <button type="button" onClick={() => { setIsRegister(false); setError(null); }} className={`flex-1 py-2 text-sm font-black rounded-md transition-all ${!isRegister ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{lang==='en'?'Login':'登入'}</button>
          <button type="button" onClick={() => { setIsRegister(true); setError(null); }} className={`flex-1 py-2 text-sm font-black rounded-md transition-all ${isRegister ? 'bg-white text-green-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{lang==='en'?'Register':'註冊'}</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="text-red-600 text-xs font-bold bg-red-50 p-3 rounded-lg border border-red-200">{error}</div>}
          {isRegister && (<div><label className="block text-xs font-bold text-slate-700 mb-1">{lang==='en'?'Display Name':'玩家暱稱'}</label><input type="text" required={isRegister} className="w-full border-2 border-slate-200 rounded-lg p-2.5 focus:border-green-500 focus:ring-2 focus:ring-green-200 outline-none transition-all" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>)}
          <div><label className="block text-xs font-bold text-slate-700 mb-1">Email</label><input type="email" required className="w-full border-2 border-slate-200 rounded-lg p-2.5 outline-none transition-all" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="block text-xs font-bold text-slate-700 mb-1">Password</label><input type="password" required className="w-full border-2 border-slate-200 rounded-lg p-2.5 outline-none transition-all" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <button type="submit" disabled={loading} className={`w-full text-white py-3 rounded-xl font-black text-lg transition-all shadow-lg active:scale-95 disabled:opacity-50 mt-2 ${isRegister ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}>{loading ? "..." : (isRegister ? (lang==='en'?'Register':'立即註冊') : (lang==='en'?'Login':'確認登入'))}</button>
        </form>
      </div>
    </div>
  );
};

const DeckDetailView = ({ deckData, allCards, onClose, onLoadDeck, user, lang, userProfile }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [isLiking, setIsLiking] = useState(false);
    const [hasLiked, setHasLiked] = useState(false);
    const [likesCount, setLikesCount] = useState(deckData.likes || 0);

    useEffect(() => {
        if (!db) return;
        const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'community_comments'), where('deckId', '==', deckData.id));
        const unsubscribe = onSnapshot(q, (snap) => {
            let loadedComments = snap.docs.map(d => ({id: d.id, ...d.data()}));
            loadedComments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setComments(loadedComments);
        });
        if (user && !user.isAnonymous) {
            const checkLike = async () => {
                const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'community_likes', `${deckData.id}_${user.uid}`);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) setHasLiked(true);
            };
            checkLike();
        }
        return () => unsubscribe();
    }, [deckData.id, user]);

    const handleAddComment = async (e) => {
        e.preventDefault();
        if (!user || user.isAnonymous) return alert(lang==='en'?"Please login":"請先登入會員");
        if (!newComment.trim()) return;
        setIsSending(true);
        try {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'community_comments'), { 
                deckId: deckData.id, 
                userId: user.uid, 
                userName: user.displayName || "Player", 
                userAvatar: userProfile?.avatar || null, // 🌟 抓取玩家頭像
                content: newComment.trim(), 
                createdAt: new Date().toISOString() 
            });
            await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'community_decks', deckData.id), { commentCount: increment(1) });
            setNewComment("");
        } catch (err) { alert("Error"); } finally { setIsSending(false); }
    };

    const handleToggleLike = async () => {
        if (!user || user.isAnonymous) return;
        if (isLiking) return;
        setIsLiking(true);
        const likeRef = doc(db, 'artifacts', appId, 'public', 'data', 'community_likes', `${deckData.id}_${user.uid}`);
        const deckRef = doc(db, 'artifacts', appId, 'public', 'data', 'community_decks', deckData.id);
        try {
            if (hasLiked) { await deleteDoc(likeRef); await updateDoc(deckRef, { likes: increment(-1) }); setHasLiked(false); setLikesCount(p => p - 1); } 
            else { await setDoc(likeRef, { deckId: deckData.id, userId: user.uid }); await updateDoc(deckRef, { likes: increment(1) }); setHasLiked(true); setLikesCount(p => p + 1); }
        } catch (err) {} finally { setIsLiking(false); }
    };

    const handleCopyDeck = async () => {
        try { if (db) await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'community_decks', deckData.id), { copyCount: increment(1) }); } catch (err) {}
        onLoadDeck({main: rawM, extra: rawE}, deckData.name, deckData.pArts);
        onClose();
    };

    const getSortedGroups = (cardList) => {
        const cookies = groupCards(cardList.filter(c => c.type === CARD_TYPES.COOKIE && !c.isFlip));
        cookies.sort((a, b) => {
            const getLevelVal = (lvl) => { if (lvl === CARD_LEVELS.LV1) return 1; if (lvl === CARD_LEVELS.LV2) return 2; if (lvl === CARD_LEVELS.LV3) return 3; return 99; }
            return getLevelVal(a.level) - getLevelVal(b.level) || a.id.localeCompare(b.id);
        });
        const others = groupCards(cardList.filter(c => c.type !== CARD_TYPES.COOKIE && !c.isFlip));
        others.sort((a, b) => {
             const getTypeVal = (t) => { if (t === CARD_TYPES.ITEM) return 1; if (t === CARD_TYPES.TRAP) return 2; if (t === CARD_TYPES.SCENE) return 3; return 4; }
             return getTypeVal(a.type) - getTypeVal(b.type) || a.id.localeCompare(b.id);
        });
        const flips = groupCards(cardList.filter(c => c.isFlip));
        flips.sort((a, b) => a.id.localeCompare(b.id));
        return { cookies, others, flips };
    };

    const getDeckCards = () => {
        const m = (deckData.m || []).map(id => allCards.find(c => c.id === id)).filter(Boolean);
        const e = (deckData.e || []).map(id => allCards.find(c => c.id === id)).filter(Boolean);
        const { cookies, others, flips } = getSortedGroups(m);
        const extras = groupCards(e).sort((a, b) => a.id.localeCompare(b.id));
        return { cookies, others, flips, extras, rawM: m, rawE: e };
    };
    const { cookies, others, flips, extras, rawM, rawE } = getDeckCards();

    const renderMiniCard = (group) => {
        const displayImg = deckData.pArts?.[group.id] || group.imageUrl;
        return (
            <div key={group.id} className="relative aspect-[3/4] bg-slate-200 rounded border border-slate-300 overflow-hidden group shadow-sm">
                 {displayImg ? <img src={displayImg} alt={group.name} className="w-full h-full object-cover"/> : <div className={`w-full h-full p-1 text-[8px] flex flex-col ${getCardColorStyles(group.color)}`}><span className="font-bold leading-tight line-clamp-3">{cName(group, lang)}</span></div>}
                 <div className="absolute bottom-1 right-1 bg-black text-white text-xs md:text-sm font-black w-6 h-6 md:w-8 md:h-8 rounded shadow-md border border-white/50 z-10 flex items-center justify-center leading-none pb-0.5">x{group.stackCount}</div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-slate-50 rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="bg-white p-4 border-b flex justify-between items-center shrink-0">
                    <div><h2 className="text-xl font-bold text-slate-800">{deckData.name}</h2><p className="text-xs text-slate-500">Author: <span className="font-bold text-slate-700">{deckData.authorName}</span> · {new Date(deckData.createdAt).toLocaleDateString()}</p></div>
                    <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-full"><X size={24}/></button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-4">
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                             <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
                                <div className="flex gap-2">
                                    <button onClick={handleToggleLike} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold transition-colors shadow-sm ${hasLiked ? 'bg-pink-100 text-pink-600 border border-pink-200' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}><Heart size={16} className={hasLiked ? "fill-pink-600" : ""} /> {likesCount}</button>
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-blue-600 text-sm font-bold border border-blue-100 shadow-sm"><MessageCircle size={16} /> {comments.length}</div>
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-sm font-bold border border-emerald-100 shadow-sm"><Copy size={16} /> {deckData.copyCount || 0}</div>
                                </div>
                                <button onClick={handleCopyDeck} className="bg-gradient-to-r from-blue-600 to-blue-500 text-white px-4 py-2 rounded-lg font-bold hover:from-blue-700 hover:to-blue-600 shadow-md flex items-center gap-2 transition-transform active:scale-95"><Copy size={16}/> {lang==='en'?'Copy Deck':'複製並編輯'}</button>
                             </div>
                             <div className="space-y-6">
                                {cookies.length > 0 && (<div><h4 className="font-bold text-slate-700 text-sm mb-2 border-l-4 border-yellow-400 pl-2">Cookies</h4><div className="grid grid-cols-6 sm:grid-cols-8 gap-2">{cookies.map(renderMiniCard)}</div></div>)}
                                {others.length > 0 && (<div><h4 className="font-bold text-slate-700 text-sm mb-2 border-l-4 border-blue-400 pl-2">Items / Traps / Stages</h4><div className="grid grid-cols-6 sm:grid-cols-8 gap-2">{others.map(renderMiniCard)}</div></div>)}
                                {flips.length > 0 && (<div><h4 className="font-bold text-slate-700 text-sm mb-2 border-l-4 border-slate-600 pl-2">FLIP</h4><div className="grid grid-cols-6 sm:grid-cols-8 gap-2">{flips.map(renderMiniCard)}</div></div>)}
                                {extras.length > 0 && (<div><h4 className="font-bold text-slate-700 text-sm mb-2 border-l-4 border-purple-500 pl-2">Extra Deck</h4><div className="grid grid-cols-6 sm:grid-cols-8 gap-2">{extras.map(renderMiniCard)}</div></div>)}
                             </div>
                        </div>
                    </div>
                    <div className="flex flex-col h-full bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden min-h-[400px]">
                        <div className="p-3 border-b bg-slate-50 font-bold text-slate-700 flex items-center gap-2"><MessageCircle size={16}/> {lang==='en'?'Comments':'留言板'}</div>
                        
                        <div className="flex-1 overflow-y-auto p-3 space-y-3">
                            {comments.length === 0 ? <div className="text-center text-slate-400 text-sm py-4">{lang==='en'?'No comments yet!':'還沒有留言，搶頭香！'}</div> : comments.map(c => {
                                const isAuthor = c.userId === deckData.authorId;
                                return (
                                <div key={c.id} className={`text-sm border-b border-slate-100 pb-3 last:border-0 ${isAuthor ? 'bg-blue-50/50 p-2 rounded-lg border-blue-100' : ''}`}>
                                    
                                    {/* 🌟 這是您貼上的放大版大頭貼區塊 */}
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full overflow-hidden border-2 border-yellow-400 bg-slate-800 shrink-0 flex items-center justify-center shadow-sm">
                                                {c.userAvatar ? (
                                                    <img src={c.userAvatar} alt="Avatar" className="w-full h-full object-cover scale-[1.3] object-top" />
                                                ) : (
                                                    <UserCog size={18} className="text-slate-400"/>
                                                )}
                                            </div>
                                            <div className="flex flex-col justify-center">
                                                <div className="flex items-center gap-1.5 mb-1">
                                                    <span className={`font-bold text-sm ${isAuthor ? 'text-blue-700' : 'text-slate-800'}`}>{c.userName}</span>
                                                    {isAuthor && <span className="text-[9px] bg-blue-600 text-white px-1.5 py-0.5 rounded-full font-bold tracking-wider leading-none">Author</span>}
                                                </div>
                                                <span className="text-[10px] text-slate-400 font-mono leading-none">{new Date(c.createdAt).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* 🚨 剛剛被遺漏的「留言內容」在這裡，請務必保留！ */}
                                    <p className={`break-words leading-relaxed mt-1 ${isAuthor ? 'text-blue-900' : 'text-slate-600'}`}>{c.content}</p>
                                </div>
                            )})}
                        </div>
                        <form onSubmit={handleAddComment} className="p-3 border-t bg-slate-50 flex gap-2">
                            <input className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder={user && !user.isAnonymous ? "..." : (lang==='en'?'Please login...':'請先登入...')} value={newComment} onChange={e => setNewComment(e.target.value)} disabled={!user || user.isAnonymous || isSending} />
                            <button type="submit" disabled={!user || user.isAnonymous || isSending} className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"><Send size={18}/></button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

const CommunityModal = ({ allCards, onClose, onLoadDeck, user, isAdmin, lang, userProfile }) => {
    const [activeTab, setActiveTab] = useState("tournament"); 
    
    const [decks, setDecks] = useState([]);
    const [tournamentDecks, setTournamentDecks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterColor, setFilterColor] = useState("ALL");
    const [sortBy, setSortBy] = useState("latest");
    const [selectedDeck, setSelectedDeck] = useState(null);

    // 載入一般社群牌組
    useEffect(() => {
        if (!db || activeTab !== 'community') return;
        const fetchDecks = async () => {
            setLoading(true);
            try {
                let q = query(collection(db, 'artifacts', appId, 'public', 'data', 'community_decks'), limit(200)); 
                const snapshot = await getDocs(q);
                let loadedDecks = snapshot.docs.map(d => ({id: d.id, ...d.data()}));
                if (filterColor !== "ALL") loadedDecks = loadedDecks.filter(x => x.colors?.includes(filterColor));
                loadedDecks.sort((a, b) => {
                    if (sortBy === 'likes') return (b.likes || 0) - (a.likes || 0) || new Date(b.createdAt) - new Date(a.createdAt);
                    if (sortBy === 'copies') return (b.copyCount || 0) - (a.copyCount || 0) || new Date(b.createdAt) - new Date(a.createdAt);
                    return new Date(b.createdAt) - new Date(a.createdAt);
                });
                setDecks(loadedDecks);
            } catch (e) { console.error(e); } finally { setLoading(false); }
        };
        fetchDecks();
    }, [filterColor, sortBy, activeTab]);

    // 載入賽事上位牌組
    useEffect(() => {
        if (!db || activeTab !== 'tournament') return;
        const fetchTourneys = async () => {
            setLoading(true);
            try {
                const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'tournament_decks'), orderBy('tournamentDate', 'desc'));
                const snap = await getDocs(q);
                let loaded = snap.docs.map(d => ({id: d.id, ...d.data()}));
                // 排序：日期優先，同日期看名次
                loaded.sort((a, b) => {
                    if (a.tournamentDate === b.tournamentDate) return (a.rank || 99) - (b.rank || 99);
                    return new Date(b.tournamentDate) - new Date(a.tournamentDate);
                });
                setTournamentDecks(loaded);
            } catch(e) { console.error(e); } finally { setLoading(false); }
        };
        fetchTourneys();
    }, [activeTab]);

    // 🌟 [方向二]：將賽事牌組按日期歸檔分組
    const groupedTournaments = useMemo(() => {
        const groups = {};
        tournamentDecks.forEach(d => {
            const date = d.tournamentDate || "未分類賽事";
            if (!groups[date]) groups[date] = [];
            groups[date].push(d);
        });
        return Object.keys(groups).sort((a, b) => new Date(b) - new Date(a)).map(date => ({
            date,
            decks: groups[date]
        }));
    }, [tournamentDecks]);

    // 🌟 [方向三]：提取牌組核心餅乾陣容 (抓最高等級的餅乾)
    const getCoreLineup = useCallback((deck) => {
        if (!deck.m || allCards.length === 0) return [];
        const cookies = deck.m.map(id => allCards.find(c => c.id === id)).filter(c => c && c.type === CARD_TYPES.COOKIE && !c.isFlip);
        
        // 過濾重複卡片
        const uniqueCookies = [];
        const seen = new Set();
        for (const c of cookies) {
            if (!seen.has(c.id)) {
                seen.add(c.id);
                uniqueCookies.push(c);
            }
        }
        
        // 依等級排序 (LV3 > LV2 > LV1)
        uniqueCookies.sort((a, b) => {
            const getLvl = l => l === CARD_LEVELS.LV3 ? 3 : l === CARD_LEVELS.LV2 ? 2 : l === CARD_LEVELS.LV1 ? 1 : 0;
            return getLvl(b.level) - getLvl(a.level);
        });
        
        return uniqueCookies.slice(0, 4); // 最多顯示 4 張
    }, [allCards]);
    
    const getCoverImage = (deck) => {
        if (deck.coverId) { const card = allCards.find(c => c.id === deck.coverId); if (card && card.imageUrl) return card.imageUrl; }
        if (deck.m && deck.m.length > 0) { const firstCard = allCards.find(c => c.id === deck.m[0]); if (firstCard && firstCard.imageUrl) return firstCard.imageUrl; }
        return CARD_BACK_URL;
    };

    const handleDeleteCommunityDeck = async (deckId, deckName) => {
        if (!confirm(`確定要刪除「${deckName}」這份牌組嗎？`)) return;
        try {
            await deleteDoc(doc(db, "artifacts", appId, "public", "data", "community_decks", deckId));
            alert("牌組已成功從社群廣場移除。");
        } catch (error) { alert("刪除失敗。"); }
    };

    const handleDeleteTournamentDeck = async (deckId, deckName) => {
        if (!confirm(`確定要刪除賽事牌組「${deckName}」嗎？`)) return;
        try {
            await deleteDoc(doc(db, "artifacts", appId, "public", "data", "tournament_decks", deckId));
            setTournamentDecks(prev => prev.filter(d => d.id !== deckId));
        } catch (error) { console.error(error); }
    };

    const getRankBadge = (rank) => {
        if (rank === 1) return <div className="absolute top-2 left-2 bg-gradient-to-r from-yellow-300 to-amber-500 text-amber-950 px-3 py-1 rounded-br-lg rounded-tl-lg shadow-[0_0_10px_rgba(251,191,36,0.5)] border border-yellow-200 font-black text-xs z-10 flex items-center gap-1"><Crown size={14}/> 冠軍</div>;
        if (rank === 2) return <div className="absolute top-2 left-2 bg-gradient-to-r from-slate-300 to-slate-400 text-slate-800 px-3 py-1 rounded-br-lg rounded-tl-lg shadow-md border border-slate-100 font-black text-xs z-10">🥈 亞軍</div>;
        if (rank === 3) return <div className="absolute top-2 left-2 bg-gradient-to-r from-amber-700 to-orange-800 text-amber-50 px-3 py-1 rounded-br-lg rounded-tl-lg shadow-md border border-amber-600 font-black text-xs z-10">🥉 季軍</div>;
        if (rank <= 8) return <div className="absolute top-2 left-2 bg-blue-600 text-white px-3 py-1 rounded-br-lg rounded-tl-lg shadow border border-blue-400 font-black text-xs z-10">🏅 {rank}強</div>;
        return <div className="absolute top-2 left-2 bg-slate-700 text-white px-3 py-1 rounded-br-lg rounded-tl-lg shadow border border-slate-500 font-black text-xs z-10">🎖️ 參賽</div>;
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-slate-100 rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                
                <div className="bg-white p-4 border-b flex justify-between items-center shrink-0">
                    <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2"><Globe className="text-blue-500" /> {lang==='en'?'Deck Hub':'牌組廣場'}</h2>
                    <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-full"><X size={24}/></button>
                </div>

                {/* 雙分頁切換器 */}
                <div className="bg-slate-100 p-3 flex justify-center gap-3 border-b border-slate-200 shrink-0 shadow-inner">
                    <button onClick={() => setActiveTab('tournament')} className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm md:text-base font-black transition-all ${activeTab === 'tournament' ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 shadow-lg scale-105 border border-yellow-300' : 'bg-white text-slate-500 hover:bg-slate-200 border border-slate-200 shadow-sm'}`}><Crown size={20}/> {lang==='en'?'Tournament':'賽事上位牌組'}</button>
                    <button onClick={() => setActiveTab('community')} className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm md:text-base font-black transition-all ${activeTab === 'community' ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg scale-105 border border-blue-400' : 'bg-white text-slate-500 hover:bg-slate-200 border border-slate-200 shadow-sm'}`}><Globe size={20}/> {lang==='en'?'Community':'玩家社群分享'}</button>
                </div>

                {activeTab === 'community' && (
                    <>
                        <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex gap-2 overflow-x-auto shrink-0 shadow-inner">
                            <button onClick={() => setSortBy('latest')} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${sortBy === 'latest' ? 'bg-white text-blue-700 shadow border border-blue-200' : 'text-slate-500 hover:bg-slate-200 border border-transparent'}`}><Clock size={16}/> {lang==='en'?'Latest':'最新發布'}</button>
                            <button onClick={() => setSortBy('likes')} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${sortBy === 'likes' ? 'bg-white text-pink-700 shadow border border-pink-200' : 'text-slate-500 hover:bg-slate-200 border border-transparent'}`}><Flame size={16}/> {lang==='en'?'Most Liked':'最多按讚'}</button>
                            <button onClick={() => setSortBy('copies')} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${sortBy === 'copies' ? 'bg-white text-emerald-700 shadow border border-emerald-200' : 'text-slate-500 hover:bg-slate-200 border border-transparent'}`}><Copy size={16}/> {lang==='en'?'Most Copied':'最多複製'}</button>
                        </div>
                        <div className="bg-white p-3 border-b flex gap-2 overflow-x-auto shrink-0">
                            <button onClick={() => setFilterColor("ALL")} className={`px-4 py-1 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${filterColor === "ALL" ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{lang==='en'?'ALL':'全部'}</button>
                            {Object.values(CARD_COLORS).map(c => (
                                 <button key={c} onClick={() => setFilterColor(c)} className={`px-4 py-1 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${filterColor === c ? "ring-2 ring-offset-1 ring-slate-400" : "opacity-60 hover:opacity-100"}`} style={{backgroundColor: c === '紅色' ? '#fee2e2' : c === '黃色' ? '#fef9c3' : c === '綠色' ? '#d1fae5' : c === '藍色' ? '#dbeafe' : c === '紫色' ? '#f3e8ff' : c === '黑色' ? '#1e293b' : '#f1f5f9', color: c === '黑色' ? '#ffffff' : '#334155'}}>{t(c, lang)}</button>
                            ))}
                        </div>
                    </>
                )}

                {/* 🌟 [方向四] 動態背景切換：賽事用曜石黑，社群用一般白底 */}
                <div className={`flex-1 overflow-y-auto p-4 md:p-6 transition-colors duration-700 ease-in-out ${activeTab === 'tournament' ? 'bg-slate-950' : 'bg-slate-100'}`}>
                    {loading ? (<div className="flex justify-center items-center h-full"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>) : (
                        
                        activeTab === 'tournament' ? (
                            // 🌟 賽事上位牌組渲染 (黑金質感 + 日期歸檔 + 核心陣容透視)
                            tournamentDecks.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-slate-700"><Crown size={64} className="mb-4 opacity-30"/><p className="font-bold">目前還沒有任何賽事上位牌組</p></div>
                            ) : (
                                <div className="space-y-10 max-w-5xl mx-auto">
                                    {groupedTournaments.map(group => (
                                        <div key={group.date} className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                                            <h3 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-600 border-b border-slate-800 pb-3 mb-5 flex items-center gap-2">
                                                <TrophyIcon className="text-amber-500" /> {group.date} 上位紀錄
                                            </h3>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                {group.decks.map(d => {
                                                    const coreLineup = getCoreLineup(d);
                                                    return (
                                                        <div key={d.id} onClick={() => setSelectedDeck(d)} className="bg-slate-900 rounded-xl border border-slate-700 shadow-xl hover:shadow-[0_0_20px_rgba(251,191,36,0.15)] hover:-translate-y-1 hover:border-yellow-500/50 transition-all cursor-pointer overflow-hidden flex flex-col group h-full relative">
                                                            {getRankBadge(d.rank)}
                                                            
                                                            {/* 🌟 核心陣容透視區塊 */}
                                                            <div className="pt-12 pb-4 px-4 bg-gradient-to-b from-slate-800 to-slate-900 relative border-b border-slate-800/50">
                                                                <div className="flex justify-center items-end gap-2 h-24">
                                                                    {coreLineup.length > 0 ? coreLineup.map((c, i) => (
                                                                        <div key={c.id} className={`relative rounded overflow-hidden shadow-[0_0_10px_rgba(0,0,0,0.5)] border border-slate-600 transition-transform group-hover:-translate-y-2 group-hover:scale-105 duration-300 ${i === 0 ? 'w-16 h-24 z-30 ring-2 ring-amber-500/50' : 'w-12 h-18 z-20 opacity-80'}`}>
                                                                            <img src={d.pArts?.[c.id] || c.imageUrl} className="w-full h-full object-cover" alt={c.name} />
                                                                        </div>
                                                                    )) : (
                                                                        <div className="text-slate-600 text-xs font-bold h-full flex items-center">無核心餅乾</div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            
                                                            <div className="p-4 flex-1 flex flex-col bg-slate-900">
                                                                <h3 className="font-bold text-lg text-slate-100 line-clamp-1 mb-2 group-hover:text-yellow-400 transition-colors">{d.name}</h3>
                                                                <div className="text-sm text-slate-400 mb-4 flex flex-col gap-1.5">
                                                                    <span className="font-bold text-amber-500 flex items-center gap-1.5"><UserCog size={16}/> {d.playerName}</span>
                                                                </div>
                                                                <div className="mt-auto flex justify-between items-center pt-3 border-t border-slate-800">
                                                                    <div className="flex gap-1 bg-slate-950 p-1.5 rounded-full shadow-inner border border-slate-800">
                                                                         {d.colors && d.colors.map(c => <div key={`t-${c}`} className="w-3 h-3 rounded-full border border-slate-700/50 shadow-sm" style={{backgroundColor: c === '紅色' ? '#ef4444' : c === '黃色' ? '#eab308' : c === '綠色' ? '#10b981' : c === '藍色' ? '#3b82f6' : c === '紫色' ? '#a855f7' : c === '黑色' ? '#1e293b' : '#94a3b8'}}></div>)}
                                                                    </div>
                                                                    {isAdmin && (
                                                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteTournamentDeck(d.id, d.name); }} className="text-red-500 hover:text-red-400 hover:bg-red-950/50 p-1.5 rounded-full transition-colors z-10 border border-transparent hover:border-red-900/50" title="刪除賽事牌組"><Trash2 size={16}/></button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        ) : (
                            // 🌟 一般社群分享牌組 (原版白底風格)
                            decks.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-slate-400"><Box size={64} className="mb-4 opacity-20"/><p>No decks found.</p></div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 max-w-7xl mx-auto">
                                    {decks.map(d => (
                                        <div key={d.id} onClick={() => setSelectedDeck(d)} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer overflow-hidden flex flex-col group h-full relative">
                                            {sortBy === 'likes' && d.likes > 0 && <div className="absolute top-2 right-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[10px] font-black px-2 py-1 rounded shadow-md z-10 flex items-center gap-1"><Flame size={12}/> HOT</div>}
                                            <div className="h-32 bg-slate-200 overflow-hidden relative">
                                                <img src={getCoverImage(d)} className="w-full h-full object-cover transition-transform group-hover:scale-110" alt="Deck Cover" />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                                <div className="absolute bottom-2 left-2 flex gap-1">
                                                     {d.colors && d.colors.map(c => <div key={c} className="w-3 h-3 rounded-full border border-white shadow-sm" style={{backgroundColor: c === '紅色' ? '#ef4444' : c === '黃色' ? '#eab308' : c === '綠色' ? '#10b981' : c === '藍色' ? '#3b82f6' : c === '紫色' ? '#a855f7' : c === '黑色' ? '#1e293b' : '#94a3b8'}}></div>)}
                                                </div>
                                            </div>
                                            <div className="p-4 flex-1 flex flex-col">
                                                <h3 className="font-bold text-lg text-slate-800 line-clamp-1 mb-2 group-hover:text-blue-600">{d.name}</h3>
                                                <div className="text-xs text-slate-400 mb-4 flex items-center gap-2.5">
                                                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-full overflow-hidden border-2 border-yellow-400 bg-slate-800 shrink-0 flex items-center justify-center shadow-[0_0_8px_rgba(234,179,8,0.4)]">
                                                        {d.authorAvatar ? (
                                                            <img src={d.authorAvatar} alt="Avatar" className="w-full h-full object-cover scale-[1.3] object-top" />
                                                        ) : (
                                                            <UserCog size={18} className="text-slate-400"/>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-col justify-center">
                                                        <span className="font-bold text-slate-600 text-sm md:text-base leading-none mb-1">{d.authorName}</span>
                                                        <span className="text-[10px] leading-none">{new Date(d.createdAt).toLocaleDateString()}</span>
                                                    </div>
                                                </div>
                                                <div className="mt-auto flex justify-between items-center text-sm text-slate-500 pt-3 border-t border-slate-100">
                                                    <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-bold text-xs"><Layers size={12}/> {d.m?.length || 0}</span>
                                                    <div className="flex gap-3 items-center">
                                                        {(isAdmin || (user && d.authorId === user.uid)) && (
                                                            <button onClick={(e) => { e.stopPropagation(); handleDeleteCommunityDeck(d.id, d.name); }} className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-full transition-colors z-10" title="刪除牌組"><Trash2 size={14}/></button>
                                                        )}
                                                        <span className="flex items-center gap-1 font-bold text-pink-600"><Heart size={14} className={d.likes > 0 ? "fill-pink-600" : ""}/> {d.likes || 0}</span>
                                                        <span className="flex items-center gap-1 text-slate-400"><MessageCircle size={14}/> {d.commentCount || 0}</span>
                                                        <span className="flex items-center gap-1 text-emerald-600 font-bold"><Copy size={14}/> {d.copyCount || 0}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        )
                    )}
                </div>
            </div>
            {selectedDeck && <DeckDetailView deckData={selectedDeck} allCards={allCards} onClose={() => setSelectedDeck(null)} onLoadDeck={onLoadDeck} user={user} lang={lang} userProfile={userProfile} />}
        </div>
    );
};

// 為了讓圖示渲染正常，補上一個小圖示組件
const TrophyIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={`w-6 h-6 ${className}`}>
    <path fillRule="evenodd" d="M5.166 2.621v.858c-1.035.148-2.059.33-3.071.543a.75.75 0 00-.584.859 6.753 6.753 0 006.138 5.6 27.359 27.359 0 001.063.141A10.5 10.5 0 008 11.5v1.204a3.75 3.75 0 00-3.75 3.75v1.171c0 .248.01.493.03.736A.75.75 0 004.977 19h14.045a.75.75 0 00.697-.435c.02-.243.03-.488.03-.736v-1.171A3.75 3.75 0 0016 12.704V11.5a10.5 10.5 0 00-.651-.877 27.359 27.359 0 001.063-.141 6.753 6.753 0 006.138-5.6.75.75 0 00-.584-.86c-1.012-.213-2.036-.395-3.071-.542v-.858a.75.75 0 00-.75-.75H5.916a.75.75 0 00-.75.75zM12 4.5v6.28a25.867 25.867 0 00-2.73-.284V4.5h5.46zm-4.23-.284v6.002a25.867 25.867 0 00-2.457.214 5.253 5.253 0 01-4.708-4.215c1.026-.201 2.062-.367 3.103-.497a4.91 4.91 0 004.062-1.504zM16.23 4.216a4.91 4.91 0 004.062 1.504c1.04.13 2.077.296 3.103.497a5.253 5.253 0 01-4.708 4.215 25.867 25.867 0 00-2.457-.214V4.5z" clipRule="evenodd" />
  </svg>
);

const DeckStorageModal = ({ userId, currentDeck, currentDeckName, allCards, onClose, onLoadDeck, onPublish, lang, preferredArts, isAdmin }) => {
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saveName, setSaveName] = useState(currentDeckName);
  const [selectedCover, setSelectedCover] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const deckUniqueCards = useMemo(() => {
      const uniqueIds = [...new Set((currentDeck?.main || []).map(c => c.id))];
      return uniqueIds.map(id => allCards.find(c => c.id === id)).filter(Boolean);
  }, [currentDeck, allCards]);

  useEffect(() => { if (deckUniqueCards.length > 0 && !selectedCover) setSelectedCover(deckUniqueCards[0].id); }, [deckUniqueCards]);

  // 🌟 獨立抽出讀取清單函式，方便儲存與覆蓋後重整
  const fetchDecks = useCallback(async () => {
    if (!userId || !db) return;
    try {
      const q = query(collection(db, 'artifacts', appId, 'users', userId, 'decks'), orderBy('updatedAt', 'desc'));
      const snapshot = await getDocs(q);
      setDecks(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      if (e.code === 'failed-precondition') {
          const q2 = query(collection(db, 'artifacts', appId, 'users', userId, 'decks'));
          const snapshot = await getDocs(q2);
          const loadedDecks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          loadedDecks.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
          setDecks(loadedDecks);
      }
    } finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { fetchDecks(); }, [fetchDecks]);

  // 🌟 即時偵測輸入的名稱是否會「覆蓋」現有牌組
const matchingDeck = useMemo(() => {
      const trimmed = saveName.trim();
      if (!trimmed) return null;
      return decks.find(d => (d.name || "").trim() === trimmed) || null;
  }, [decks, saveName]);

  // 🌟 雲端牌組儲存上限設定（必須放在 useMemo 外面，整個元件才讀得到）
  const MAX_CLOUD_DECKS = 20;
  const isLimitReached = decks.length >= MAX_CLOUD_DECKS;

  // 組合目前牌組的儲存資料
  const buildDeckPayload = (targetName, coverId, editCount) => {
      const deckPArts = {};
      [...(currentDeck?.main || []), ...(currentDeck?.extra || [])].forEach(c => {
          if (preferredArts && preferredArts[c.id]) deckPArts[c.id] = preferredArts[c.id];
      });
      return {
          name: targetName,
          m: (currentDeck?.main || []).map(c => c.id),
          e: (currentDeck?.extra || []).map(c => c.id),
          coverId: coverId || selectedCover || "",
          updatedAt: new Date().toISOString(),
          pArts: deckPArts,
          editCount: editCount
      };
  };

  // 上方表單：儲存新牌組或覆蓋同名牌組
  const handleSave = async () => {
    const trimmedName = saveName.trim();
    if (!trimmedName) return alert(lang === 'en' ? "Enter Name" : "請輸入牌組名稱");

    // 🌟 若非覆蓋現有牌組，且已達 20 套上限，則阻擋新增
    if (!matchingDeck && isLimitReached) {
        return alert(
            lang === 'en'
                ? `Cloud deck limit reached (${MAX_CLOUD_DECKS}). Please overwrite or delete an existing deck.`
                : `已達雲端牌組儲存上限（${MAX_CLOUD_DECKS} 套）！\n請先刪除舊牌組，或使用「覆蓋」功能更新現有牌組。`
        );
    }

    setIsSaving(true);
    try {
        if (matchingDeck) {
            const nextCount = (matchingDeck.editCount || 0) + 1;
            const confirmMsg = lang === 'en'
                ? `Overwrite "${trimmedName}"? (Revision #${nextCount})`
                : `確定要覆蓋現有牌組「${trimmedName}」嗎？\n（覆蓋後將紀錄為第 ${nextCount} 次修改）`;
            if (!confirm(confirmMsg)) { setIsSaving(false); return; }

            const deckData = buildDeckPayload(trimmedName, selectedCover || matchingDeck.coverId, nextCount);
            await setDoc(doc(db, 'artifacts', appId, 'users', userId, 'decks', matchingDeck.id), deckData);
            await fetchDecks();
            alert(lang === 'en' ? `Overwritten! (Edit #${nextCount})` : `已覆蓋「${trimmedName}」（累計修改 ${nextCount} 次）！`);
        } else {
            const deckData = buildDeckPayload(trimmedName, selectedCover, 0);
            await addDoc(collection(db, 'artifacts', appId, 'users', userId, 'decks'), deckData);
            await fetchDecks();
            alert(lang === 'en' ? "New deck saved!" : `新牌組「${trimmedName}」儲存成功！`);
        }
    } catch (e) {
        alert("儲存失敗：" + e.message);
    } finally {
        setIsSaving(false);
    }
  };

  // 🌟 清單內「一鍵覆蓋」指定牌組
  const handleDirectOverwrite = async (e, targetDeck) => {
      e.stopPropagation();
      const nextCount = (targetDeck.editCount || 0) + 1;
      const confirmMsg = lang === 'en'
          ? `Overwrite "${targetDeck.name}" with your current deck? (Revision #${nextCount})`
          : `確定要用「目前編輯中的牌組」直接覆蓋「${targetDeck.name}」嗎？\n（覆蓋後將紀錄為第 ${nextCount} 次修改）`;
      if (!confirm(confirmMsg)) return;

      setIsSaving(true);
      try {
          const deckData = buildDeckPayload(targetDeck.name, selectedCover || targetDeck.coverId, nextCount);
          await setDoc(doc(db, 'artifacts', appId, 'users', userId, 'decks', targetDeck.id), deckData);
          await fetchDecks();
          alert(lang === 'en' ? `Updated "${targetDeck.name}"!` : `已成功覆蓋「${targetDeck.name}」（累計修改 ${nextCount} 次）！`);
      } catch (err) {
          alert("覆蓋失敗：" + err.message);
      } finally {
          setIsSaving(false);
      }
  };

  const handleDelete = async (e, deck) => {
      e.stopPropagation();
      if (!confirm(lang === 'en' ? `Delete "${deck.name}"?` : `確定要永久刪除「${deck.name}」嗎？`)) return;
      try {
          await deleteDoc(doc(db, 'artifacts', appId, 'users', userId, 'decks', deck.id));
          setDecks(prev => prev.filter(d => d.id !== deck.id));
      } catch (e) {
          alert("刪除失敗：" + e.message);
      }
  };

  const handlePublish = async (e, deck) => {
      e.stopPropagation();
      if (!confirm(lang === 'en' ? `Publish "${deck.name}" to community?` : `確定要將「${deck.name}」上傳發布到牌組廣場嗎？`)) return;
      await onPublish(deck);
  };

  // 管理員專用：發布至「賽事上位牌組」
  const handlePublishTournament = async (e, deckObj) => {
      e.stopPropagation();
      if (!isAdmin) return;
      const tDate = prompt("請輸入賽事日期 (例如: 2026-10-06):", new Date().toISOString().slice(0, 10));
      if (!tDate) return;
      const tPlayer = prompt("請輸入餅乾玩家名稱:", deckObj.authorName || "選手");
      if (!tPlayer) return;
      const tRankStr = prompt("請輸入名次 (數字, 例如: 1=冠軍, 2=亞軍, 4=四強, 8=八強):", "1");
      if (!tRankStr) return;
      const tRank = parseInt(tRankStr, 10);

      try {
          const cardIds = [...(deckObj.m || [])];
          const cards = cardIds.map(id => allCards.find(c => c.id === id)).filter(Boolean);
          const colors = [...new Set(cards.map(c => c.color).filter(Boolean))];

          const tData = {
              name: deckObj.name,
              m: deckObj.m,
              e: deckObj.e,
              colors: colors,
              coverId: deckObj.coverId || null,
              pArts: deckObj.pArts || {},
              tournamentDate: tDate,
              playerName: tPlayer,
              rank: tRank,
              createdAt: new Date().toISOString()
          };

          await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'tournament_decks'), tData);
          alert("🏆 賽事上位牌組發布成功！");
      } catch (err) {
          alert("發布失敗: " + err.message);
      }
  };

  const handleLoadDeckClick = (savedDeck) => {
     if (currentDeck?.main?.length > 0 && !confirm(lang === 'en' ? "Overwrite current deck?" : `確定要載入「${savedDeck.name}」嗎？\n目前的牌組配置將被取代。`)) return;
     const mainCards = []; const extraCards = [];
     (savedDeck.m || []).forEach(id => { const c = allCards.find(card => card.id === id); if (c) mainCards.push(c); });
     (savedDeck.e || []).forEach(id => { const c = allCards.find(card => card.id === id); if (c) extraCards.push(c); });
     onLoadDeck({ main: mainCards, extra: extraCards }, savedDeck.name, savedDeck.pArts);
     onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-[90] flex items-center justify-center p-3 md:p-4" onClick={onClose}>
      <div className="bg-slate-50 rounded-xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
         
         {/* 標題列 */}
         <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white shrink-0">
             <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
                 <Save className="text-blue-600" /> {lang === 'en' ? 'My Cloud Decks' : '我的雲端牌組'}
             </h2>
             <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full text-slate-500"><X size={22} /></button>
         </div>

         {/* 儲存 / 覆蓋操作區 */}
         <div className={`p-4 border-b shrink-0 space-y-3 transition-colors ${matchingDeck ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-100'}`}>
             <div className="flex flex-col gap-1">
                 <label className={`text-xs font-bold ${matchingDeck ? 'text-amber-800' : 'text-blue-800'}`}>
                     {lang === 'en' ? '1. Deck Name' : '1. 輸入牌組名稱'}
                 </label>
                 <input
                     type="text"
                     value={saveName}
                     onChange={e => setSaveName(e.target.value)}
                     placeholder={lang === 'en' ? 'Enter deck name...' : '輸入新名稱建立牌組，或輸入同名覆蓋舊牌組...'}
                     className={`bg-white border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 ${matchingDeck ? 'border-amber-300 focus:ring-amber-500' : 'border-blue-200 focus:ring-blue-500'}`}
                 />
                 {/* 🌟 智慧覆蓋狀態提示 */}
                 {saveName.trim() && (
                     matchingDeck ? (
                         <div className="text-xs font-bold text-amber-700 bg-amber-100/80 border border-amber-200 rounded-md px-2.5 py-1.5 mt-1 flex items-center gap-1.5">
                             <AlertTriangle size={14} className="shrink-0 text-amber-600" />
                             <span>
                                 {lang === 'en'
                                     ? `Matches existing deck. Saving will overwrite it (Edit #${(matchingDeck.editCount || 0) + 1}).`
                                     : `偵測到同名牌組，按下儲存將「覆蓋」原檔（將累計為第 ${(matchingDeck.editCount || 0) + 1} 次修改）。`}
                             </span>
                         </div>
                     ) : isLimitReached ? (
                         <div className="text-xs font-bold text-red-700 bg-red-100/80 border border-red-200 rounded-md px-2.5 py-1.5 mt-1 flex items-center gap-1.5">
                             <AlertCircle size={14} className="shrink-0 text-red-600" />
                             <span>
                                 {lang === 'en'
                                     ? `Limit reached (${decks.length}/${MAX_CLOUD_DECKS}). Delete a deck or overwrite an existing one.`
                                     : `已達 ${MAX_CLOUD_DECKS} 套儲存上限！無法另存新檔，請先刪除舊牌組，或改用下方「覆蓋」功能。`}
                             </span>
                         </div>
                     ) : (
                         <div className="text-[11px] font-bold text-blue-700/80 mt-0.5 px-1">
                             {lang === 'en' ? '✨ New name: will create a new cloud deck.' : '✨ 此為新名稱，將另存為一份新的雲端牌組。'}
                         </div>
                     )
                 )}
             </div>

             {deckUniqueCards.length > 0 && (
                <div className="flex flex-col gap-1">
                    <label className={`text-xs font-bold ${matchingDeck ? 'text-amber-800' : 'text-blue-800'}`}>
                        {lang === 'en' ? '2. Cover Card' : '2. 選擇封面卡片'}
                    </label>
                    <select
                        value={selectedCover}
                        onChange={e => setSelectedCover(e.target.value)}
                        className={`bg-white border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 ${matchingDeck ? 'border-amber-300 focus:ring-amber-500' : 'border-blue-200 focus:ring-blue-500'}`}
                    >
                        {deckUniqueCards.map(c => (<option key={c.id} value={c.id}>{cName(c, lang)} ({c.id})</option>))}
                    </select>
                </div>
             )}

             <button
                 onClick={handleSave}
                 disabled={isSaving || (!matchingDeck && isLimitReached)}
                 className={`w-full text-white px-4 py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm active:scale-95 transition-all ${
                     matchingDeck
                         ? 'bg-amber-600 hover:bg-amber-700'
                         : isLimitReached
                         ? 'bg-slate-500'
                         : 'bg-blue-600 hover:bg-blue-700'
                 }`}
             >
                 {isSaving ? "..." : matchingDeck ? (
                     <><RefreshCw size={16} /> {lang === 'en' ? `Overwrite "${matchingDeck.name}"` : `覆蓋現有牌組「${matchingDeck.name}」`}</>
                 ) : isLimitReached ? (
                     <><Lock size={16} /> {lang === 'en' ? `Deck Limit Reached (${decks.length}/${MAX_CLOUD_DECKS})` : `已達儲存上限 (${decks.length}/${MAX_CLOUD_DECKS})，請刪除或覆蓋舊牌組`}</>
                 ) : (
                     <><Save size={16} /> {lang === 'en' ? 'Save as New Deck' : '儲存為新牌組'}</>
                 )}
             </button>
         </div>

         {/* 已儲存的牌組清單 */}
         <div className="flex-1 overflow-y-auto p-3 md:p-4 bg-slate-100">
             <div className="flex justify-between items-center mb-3 px-1">
                 <h3 className={`text-xs font-bold uppercase ${isLimitReached ? 'text-red-600' : 'text-slate-500'}`}>
                     {lang === 'en' ? 'Saved Decks' : '已儲存的牌組'} ({decks.length} / {MAX_CLOUD_DECKS})
                 </h3>
                 <span className="text-[11px] text-slate-400 font-medium">
                     {lang === 'en' ? 'Tap card to load' : '點擊牌組名稱即可載入'}
                 </span>
             </div>

             {loading ? (
                 <div className="text-center py-8 text-slate-400">載入中...</div>
             ) : decks.length === 0 ? (
                 <div className="text-center py-8 text-slate-400 border-2 border-dashed border-slate-200 rounded-lg">尚無儲存的牌組</div>
             ) : (
                 <div className="space-y-3">
                     {decks.map(d => {
                         const editCount = d.editCount || 0;
                         return (
                             <div
                                 key={d.id}
                                 onClick={() => handleLoadDeckClick(d)}
                                 className="bg-white rounded-xl border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow-md cursor-pointer transition-all overflow-hidden"
                             >
                                 {/* 上半部：牌組資訊（點擊載入） */}
                                 <div className="p-3 flex justify-between items-start gap-2">
                                     <div className="min-w-0 flex-1">
                                         <div className="font-bold text-slate-800 text-sm md:text-base truncate">{d.name}</div>
                                         <div className="text-[11px] text-slate-500 mt-1.5 flex flex-wrap items-center gap-2">
                                             <span className="flex items-center gap-1">
                                                 <Clock size={12} className="text-slate-400" />
                                                 {d.updatedAt ? new Date(d.updatedAt).toLocaleDateString() : '-'}
                                             </span>
                                             <span className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-bold text-slate-600">
                                                 <Layers size={11} /> {d.m ? d.m.length : 0} 張
                                             </span>
                                             {/* 🌟 修改次數徽章 */}
                                             <span className={`flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${editCount > 0 ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-slate-100 text-slate-500'}`}>
                                                 <Pencil size={10} />
                                                 {editCount > 0
                                                     ? (lang === 'en' ? `Edited ${editCount}x` : `已修改 ${editCount} 次`)
                                                     : (lang === 'en' ? 'Initial' : '初版')}
                                             </span>
                                         </div>
                                     </div>
                                 </div>

                                 {/* 下半部：手機友善的明確操作列（圖示＋文字，全部常駐顯示） */}
                                 <div
                                     className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center gap-2"
                                     onClick={e => e.stopPropagation()}
                                 >
                                     {/* 一鍵覆蓋 */}
                                     <button
                                         onClick={(e) => handleDirectOverwrite(e, d)}
                                         disabled={isSaving}
                                         className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold flex items-center gap-1 active:scale-95 transition-all disabled:opacity-50"
                                     >
                                         <RefreshCw size={13} />
                                         <span>{lang === 'en' ? 'Overwrite' : '覆蓋'}</span>
                                     </button>

                                     {/* 上傳至社群廣場 (改用 Upload 圖示) */}
                                     <button
                                         onClick={(e) => handlePublish(e, d)}
                                         className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                                     >
                                         <Upload size={13} />
                                         <span>{lang === 'en' ? 'Publish' : '發布社群'}</span>
                                     </button>

                                     {/* 管理員專屬：發布賽事 */}
                                     {isAdmin && (
                                         <button
                                             onClick={(e) => handlePublishTournament(e, d)}
                                             className="px-2.5 py-1.5 bg-yellow-50 hover:bg-yellow-100 text-yellow-800 border border-yellow-300 rounded-lg text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                                         >
                                             <Crown size={13} />
                                             <span>{lang === 'en' ? 'Tourney' : '發布賽事'}</span>
                                         </button>
                                     )}

                                     {/* 刪除按鈕（常駐明顯顯示，靠右對齊防誤觸） */}
                                     <button
                                         onClick={(e) => handleDelete(e, d)}
                                         className="ml-auto px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                                     >
                                         <Trash2 size={13} />
                                         <span>{lang === 'en' ? 'Delete' : '刪除'}</span>
                                     </button>
                                 </div>
                             </div>
                         );
                     })}
                 </div>
             )}
         </div>
      </div>
    </div>
  );
};

const ExportModal = ({ deck, deckName, onClose, lang, preferredArts }) => {
  const [activeTab, setActiveTab] = useState("image");
  const exportRef = useRef(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [generatedImage, setGeneratedImage] = useState(null);

  useEffect(() => {
    if (!window.html2canvas) {
      const script = document.createElement("script");
      script.src = "https://html2canvas.hertzen.com/dist/html2canvas.min.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const generateLongUrl = () => {
    const mainIds = deck.main.map((c) => c.id); const extraIds = deck.extra.map((c) => c.id);
    const pArts = {};
    [...deck.main, ...deck.extra].forEach(c => { if(preferredArts && preferredArts[c.id]) pArts[c.id] = preferredArts[c.id]});
    const data = JSON.stringify({ m: mainIds, e: extraIds, n: deckName, p: pArts });
    return `${window.location.href.split("?")[0]}?d=${btoa(encodeURIComponent(data))}`;
  };

  const handleGenerateShortLink = async () => {
    if (!db) return;
    setIsCreatingLink(true);
    try {
        const pArts = {};
        [...deck.main, ...deck.extra].forEach(c => { if(preferredArts && preferredArts[c.id]) pArts[c.id] = preferredArts[c.id]});
        const docRef = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'shared_decks'), { m: deck.main.map(c => c.id), e: deck.extra.map(c => c.id), n: deckName, p: pArts, createdAt: new Date().toISOString() });
        setShareUrl(`${window.location.href.split("?")[0]}?s=${docRef.id}`);
    } catch (error) { setShareUrl(generateLongUrl()); } finally { setIsCreatingLink(false); }
  };

  const handleDownloadImage = async () => {
    if (!window.html2canvas) return;
    setIsGenerating(true);
    try {
      const canvas = await window.html2canvas(exportRef.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true, windowWidth: 1200 });
      const imgData = canvas.toDataURL("image/png");
      setGeneratedImage(imgData);
      const link = document.createElement("a");
      link.download = `${deckName || "deck"}-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = imgData;
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
    } catch (err) {} finally { setIsGenerating(false); }
  };

  const handleCopyLink = () => { if (!shareUrl) return; navigator.clipboard.writeText(shareUrl); alert(lang==='en'?"Copied!":"已複製！"); };
  const handlePrint = () => { window.print(); };

  const grouped = useMemo(() => {
    const processGroup = (list) => groupCards(list).sort((a, b) => a.id.localeCompare(b.id));
    
    const cookiesRaw = deck.main.filter(c => c.type === CARD_TYPES.COOKIE && !c.isFlip);
    const cookiesGrouped = groupCards(cookiesRaw).sort((a, b) => {
        const getLvlVal = (lvl) => { if (lvl === CARD_LEVELS.LV1) return 1; if (lvl === CARD_LEVELS.LV2) return 2; if (lvl === CARD_LEVELS.LV3) return 3; return 99; };
        return getLvlVal(a.level) - getLvlVal(b.level) || a.id.localeCompare(b.id);
    });

    const othersRaw = deck.main.filter(c => c.type !== CARD_TYPES.COOKIE && !c.isFlip);
    const othersGrouped = groupCards(othersRaw).sort((a, b) => {
        const getTypeVal = (t) => { 
            if (t === CARD_TYPES.ITEM) return 1; 
            if (t === CARD_TYPES.TRAP) return 2; 
            if (t === CARD_TYPES.SCENE) return 3; 
            return 4; 
        };
        return getTypeVal(a.type) - getTypeVal(b.type) || a.id.localeCompare(b.id);
    });

    return {
        cookies: cookiesGrouped,
        items: processGroup(deck.main.filter(c => c.type === CARD_TYPES.ITEM)),
        traps: processGroup(deck.main.filter(c => c.type === CARD_TYPES.TRAP)),
        stages: processGroup(deck.main.filter(c => c.type === CARD_TYPES.SCENE)),
        flips: processGroup(deck.main.filter(c => c.isFlip)),
        extras: processGroup(deck.extra),
        others: othersGrouped 
    };
  }, [deck]);

  const renderMiniCard = (group) => {
    // 🌟 輸出圖片時，優先使用異圖偏好
    const displayImg = (preferredArts && preferredArts[group.id]) ? preferredArts[group.id] : group.imageUrl;
    return (
      <div key={group.id} className="relative aspect-[3/4] rounded overflow-hidden border border-slate-200 shadow-sm bg-slate-50 group">
          {displayImg ? (<img src={displayImg} alt={group.name} crossOrigin="anonymous" className="w-full h-full object-cover" />) : (<div className={`w-full h-full flex flex-col p-1 text-[8px] ${getCardColorStyles(group.color)}`}><span className="font-bold leading-tight line-clamp-3">{cName(group, lang)}</span></div>)}
          <div className="absolute bottom-1 right-1 bg-black text-white text-sm font-black w-7 h-7 md:w-8 md:h-8 rounded shadow-md border border-white/50 z-10 flex items-center justify-center leading-none pb-0.5">x{group.stackCount}</div>
      </div>
    );
  };

  const renderPrintSection = (title, engTitle, groups, colorClass) => (
      <div className="mb-2 break-inside-avoid">
          <div className={`flex justify-between items-center px-2 py-1 mb-1 border-b-2 ${colorClass}`}><h3 className="font-bold text-sm text-slate-800">{lang==='en'?engTitle:title} <span className="text-[10px] font-normal text-slate-500 scale-90 origin-left inline-block">({engTitle})</span></h3><span className="font-bold text-xs bg-white px-2 rounded border border-slate-200">Total: {groups.reduce((a, g)=>a+g.stackCount, 0)}</span></div>
          <table className="w-full text-xs border-collapse">
              <thead><tr className="border-b border-slate-300 text-left text-[10px] text-slate-500"><th className="py-0.5 w-10 text-center">QTY</th><th className="py-0.5 w-20">ID</th><th className="py-0.5">{lang==='en'?'Card Name':'卡片名稱'}</th></tr></thead>
              <tbody>{groups.length === 0 ? (<tr><td colSpan="3" className="py-2 text-center text-slate-300 italic text-[10px]">-</td></tr>) : (groups.map(card => (<tr key={card.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50"><td className="py-1 text-center font-bold text-slate-700">{card.stackCount}</td><td className="py-1 font-mono text-slate-600">{card.id}</td><td className="py-1 text-slate-800 font-medium">{cName(card, lang)}</td></tr>)))}</tbody>
          </table>
      </div>
  );

  return (
    <div className="fixed inset-0 bg-black/80 z-[70] flex items-center justify-center p-4 print:p-0 print:bg-white print:static" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col print:shadow-none print:w-full print:max-h-none print:h-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start md:items-center p-4 border-b print:hidden">
          <h2 className="text-xl font-bold flex items-center gap-2"><Share2 className="text-blue-600" /> {lang==='en'?'Share / Export':'輸出與分享'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-full"><X size={24} /></button>
        </div>
        
        <div className="flex border-b print:hidden">
          <button onClick={() => setActiveTab("image")} className={`flex-1 py-3 font-bold text-sm ${activeTab === "image" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:bg-slate-50"}`}>Image</button>
          <button onClick={() => setActiveTab("link")} className={`flex-1 py-3 font-bold text-sm ${activeTab === "link" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:bg-slate-50"}`}>Link</button>
          <button onClick={() => setActiveTab("list")} className={`flex-1 py-3 font-bold text-sm ${activeTab === "list" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:bg-slate-50"}`}>Print List</button>
          <button onClick={() => setActiveTab("text")} className={`flex-1 py-3 font-bold text-sm ${activeTab === "text" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:bg-slate-50"}`}>{lang === 'en' ? 'Text Code' : '文字代碼'}</button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-100 print:bg-white print:p-0 print:overflow-visible">
          {activeTab === "image" && (
            <div className="flex flex-col items-center gap-4">
              <div className="bg-white p-4 rounded shadow w-full flex flex-col md:flex-row justify-between items-center gap-4">
                <button onClick={handleDownloadImage} disabled={isGenerating} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 disabled:opacity-50 shrink-0">{isGenerating ? "..." : <><Download size={18} /> {lang==='en'?'Download Image':'下載圖片'}</>}</button>
              </div>
              {generatedImage ? (
                  <div className="w-full flex flex-col items-center gap-4 animate-in fade-in">
                      <div className="bg-green-50 border border-green-200 text-green-800 p-4 rounded-lg text-sm w-full font-bold shadow-sm flex flex-col gap-2">
                         <p className="text-green-700">{lang==='en'?'If it didn’t download automatically on iOS, long-press the image to save.':'若 iOS 未自動下載，請長按圖片儲存。'}</p>
                         <button onClick={() => setGeneratedImage(null)} className="mt-2 text-blue-600 underline text-xs self-start">Back</button>
                      </div>
                      <img src={generatedImage} alt="Generated Deck" className="w-full max-w-3xl rounded-lg shadow-2xl border-4 border-slate-200" />
                  </div>
              ) : (
                  <div className="w-full overflow-x-auto pb-4">
                    <div ref={exportRef} className="bg-white p-4 md:p-8 rounded-lg shadow-lg min-w-[800px] lg:min-w-0 w-full mx-auto border border-slate-200">
                      
                      {/* 1. 標題與三排橫向數據看板 */}
                      <div className="flex justify-between items-end border-b-4 border-slate-800 pb-4 mb-6">
                          <div className="flex-1"><h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">{deckName}</h1></div>
                          
                          <div className="flex flex-col items-end gap-2 text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider min-w-max ml-4">
                              {/* 第一排：Total, Extra */}
                              <div className="flex items-center gap-4">
                                  <span className="flex items-center gap-1 bg-slate-800 text-white px-2 py-0.5 rounded shadow-sm"><Layers size={14} /> TOTAL: {deck.main.length}</span>
                                  <span className="flex items-center gap-1 text-purple-600"><Zap size={14} /> EXTRA: {deck.extra.length}</span>
                              </div>
                              
                              {/* 第二排：Cookie, FLIP */}
                              <div className="flex items-center gap-4">
                                  <span className="flex items-center gap-1 text-yellow-600"><Cookie size={14} /> Cookie: {grouped.cookies.reduce((acc, g) => acc + g.stackCount, 0)}</span>
                                  <span className="flex items-center gap-1 text-orange-600"><RotateCw size={14} /> FLIP: {deck.main.filter(c => c.isFlip).length}</span>
                              </div>
                              
                              {/* 第三排：Item, Trap, Stage */}
                              <div className="flex items-center gap-4">
                                  <span className="flex items-center gap-1 text-blue-600"><Box size={14} /> Item: {grouped.items.reduce((acc, g) => acc + g.stackCount, 0)}</span>
                                  <span className="flex items-center gap-1 text-red-600"><Zap size={14} /> Trap: {grouped.traps.reduce((acc, g) => acc + g.stackCount, 0)}</span>
                                  <span className="flex items-center gap-1 text-emerald-600"><Globe size={14} /> Stage: {grouped.stages.reduce((acc, g) => acc + g.stackCount, 0)}</span>
                              </div>
                          </div>
                      </div>

                      {/* 2. 中間的卡片清單區塊 */}
                      <div className="space-y-6">
                          {grouped.cookies.length > 0 && (<div><h3 className="font-bold text-slate-700 text-sm uppercase mb-2 border-l-4 border-yellow-400 pl-2">{lang==='en'?'Cookies':'餅乾卡'}</h3><div className="grid grid-cols-8 gap-1">{grouped.cookies.map(renderMiniCard)}</div></div>)}
                          {grouped.others.length > 0 && (<div><h3 className="font-bold text-slate-700 text-sm uppercase mb-2 border-l-4 border-blue-400 pl-2">{lang==='en'?'Items / Traps / Stages':'道具 / 陷阱 / 場景'}</h3><div className="grid grid-cols-8 gap-1">{grouped.others.map(renderMiniCard)}</div></div>)}
                          {grouped.flips.length > 0 && (<div><h3 className="font-bold text-slate-700 text-sm uppercase mb-2 border-l-4 border-slate-600 pl-2">FLIP Cards</h3><div className="grid grid-cols-8 gap-1">{grouped.flips.map(renderMiniCard)}</div></div>)}
                          {grouped.extras.length > 0 && (<div><h3 className="font-bold text-purple-900 text-sm uppercase mb-2 border-l-4 border-purple-400 pl-2">Extra Deck</h3><div className="grid grid-cols-8 gap-1">{grouped.extras.map(renderMiniCard)}</div></div>)}
                      </div>

                      {/* 3. 底部的商標區塊 */}
                      <div className="mt-10 pt-4 border-t-2 border-slate-900 flex justify-between items-end">
                          <div className="flex flex-col">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Designed by</span>
                              <span className="text-sm font-bold text-slate-800">樂多綠 Gamecaster</span>
                          </div>
                          <div className="flex flex-col items-end">
                              <div className="flex items-center gap-1.5 text-blue-600 font-black text-base md:text-lg tracking-tight">
                                  <Cookie size={20} className="fill-blue-600" />
                                  <span>Cookierun Braverse Deck Builder</span>
                              </div>
                              <span className="text-[9px] text-slate-400 font-mono italic">All images © Devsisters Corp.</span>
                          </div>
                      </div>

                    </div>
                  </div>
              )}
            </div>
          )}

          {activeTab === "link" && (
            <div className="flex flex-col gap-6 max-w-lg mx-auto mt-8 min-h-[400px]">
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
                    <div className="flex items-center gap-3 text-blue-600 border-b border-slate-100 pb-3">
                        <LinkIcon size={24} />
                        <h3 className="text-lg font-bold">{lang === 'en' ? 'Permanent Share Link' : '製作永久分享連結'}</h3>
                    </div>
                    <div className="space-y-3">
                        <p className="text-sm text-slate-600 leading-relaxed font-medium">{lang === 'en' ? 'This function converts your current deck into a permanent cloud link.' : '此功能會將您目前的牌組配置轉換為一個專屬的雲端代碼。'}</p>
                        <p className="text-sm text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-lg border-l-4 border-blue-400">{lang === 'en' ? 'Other players can use this link to directly view your deck and continue editing it in their own builder!' : '產生連結後，其他餅友可以直接透過連結查看您的配牌，並能以此為基礎繼續進行編輯與調整，非常適合分享給隊友或社群討論！'}</p>
                    </div>
                    <div className="pt-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{lang === 'en' ? 'Deck Secret Link' : '牌組專屬分享連結'}</label>
                        <div className="flex gap-2">
                            {shareUrl ? (
                                <>
                                    <input type="text" readOnly value={shareUrl} className="flex-1 border-2 border-slate-100 rounded-lg px-3 py-2 text-slate-600 bg-slate-50 font-mono text-sm focus:outline-none" />
                                    <button onClick={handleCopyLink} className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all active:scale-95 shrink-0"><Copy size={18} /> {lang === 'en' ? 'Copy' : '複製'}</button>
                                </>
                            ) : (
                                <button onClick={handleGenerateShortLink} disabled={isCreatingLink} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-500/20 active:scale-95 disabled:opacity-50">
                                    {isCreatingLink ? (<><div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>{lang === 'en' ? 'Saving to Cloud...' : '正在同步至雲端...'}</>) : (<><LinkIcon size={20} />{lang === 'en' ? 'Generate Permanent Link' : '立即產生永久連結'}</>)}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex gap-3 items-start shrink-0">
                    <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                    <div className="text-xs text-amber-800 leading-relaxed">
                        <p className="font-bold mb-1">{lang === 'en' ? 'Note:' : '溫馨小提示：'}</p>
                        <p>{lang === 'en' ? 'The shared link is a static snapshot. If you modify your deck later, you will need to generate a new link to share the updated version.' : '分享連結是該時間點的快照。如果您之後修改了牌組，需要重新產生一個新連結才能分享最新的版本喔！'}</p>
                    </div>
                </div>
            </div>
          )}

          {activeTab === "list" && (
            <div className="p-4 print:p-0">
                <div className="print:hidden bg-yellow-50 border border-yellow-200 p-4 rounded-lg mb-6 flex justify-between items-center">
                    <div className="text-yellow-800 text-sm">
                        <p className="font-bold">{lang === 'en' ? 'Tournament Decklist' : '比賽用牌組清單'}</p>
                        <p>{lang === 'en' ? 'Designed for A4 printing (Ctrl+P).' : '此頁面設計為 A4 列印格式，可直接列印繳交。請使用瀏覽器列印功能 (Ctrl+P)。'}</p>
                    </div>
                    <button onClick={handlePrint} className="bg-slate-800 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-slate-700">
                        <Printer size={18} /> {lang === 'en' ? 'Print' : '列印此清單'}
                    </button>
                </div>
                <div className="overflow-x-auto w-full pb-8 print:overflow-visible print:pb-0">
                    <div className="bg-white p-6 sm:p-8 min-w-[800px] max-w-[210mm] mx-auto border border-slate-200 print:border-none print:p-0 font-sans text-slate-900 flex flex-col">
                        <div className="text-center mb-4 sm:mb-6 border-b-2 border-slate-800 pb-3 sm:pb-4 shrink-0">
                            <h1 className="text-xl sm:text-2xl font-black tracking-wide">{lang === 'en' ? 'Cookierun: Braverse Decklist' : '薑餅人對戰卡牌 比賽用牌表'}</h1>
                        </div>
                        <div className="flex gap-4 mb-6 shrink-0">
                            <div className="flex-1 flex flex-col gap-1"><span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">{lang === 'en' ? 'Player Name' : '玩家名稱'}</span><div className="border border-slate-300 rounded h-8 sm:h-10 bg-slate-50"></div></div>
                            <div className="flex-1 flex flex-col gap-1"><span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">{lang === 'en' ? 'Phone No.' : '電話號碼'}</span><div className="border border-slate-300 rounded h-8 sm:h-10 bg-slate-50"></div></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 sm:gap-8 items-start flex-1 mb-6">
                            <div className="flex flex-col gap-3 sm:gap-4">
                                 {renderPrintSection("餅乾卡", "Cookie Cards", grouped.cookies, "border-yellow-400 bg-yellow-50 text-yellow-800")}
                                 {renderPrintSection("Flip 卡", "Flip Cards", grouped.flips, "border-slate-400 bg-slate-100 text-slate-800")}
                            </div>
                            <div className="flex flex-col gap-3 sm:gap-4">
                                 {renderPrintSection("道具卡", "Item Cards", grouped.items, "border-blue-400 bg-blue-50 text-blue-800")}
                                 {renderPrintSection("陷阱卡", "Trap Cards", grouped.traps, "border-red-400 bg-red-50 text-red-800")}
                                 {renderPrintSection("場景卡", "Stage Cards", grouped.stages, "border-green-400 bg-green-50 text-green-800")}
                                 {renderPrintSection("Extra卡", "Extra Cards", grouped.extras, "border-purple-400 bg-purple-50 text-purple-800")}
                            </div>
                        </div>
                        <div className="pt-4 sm:pt-6 border-t-2 border-slate-800 flex justify-between items-end shrink-0 break-inside-avoid">
                             <div className="flex gap-4 sm:gap-8">
                                 <div className="flex flex-col gap-1"><span className="font-bold text-xs sm:text-sm">{lang === 'en' ? 'Main Deck Count' : '主牌組數量'} <span className="text-[8px] sm:text-[10px] font-normal text-slate-500 uppercase block">(Main Deck Total)</span></span><div className="border border-slate-400 h-10 w-20 sm:h-12 sm:w-24 rounded bg-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-inner text-slate-800">{deck.main.length}</div></div>
                                 <div className="flex flex-col gap-1"><span className="font-bold text-xs sm:text-sm">{lang === 'en' ? 'Extra Deck Count' : 'Extra數量'} <span className="text-[8px] sm:text-[10px] font-normal text-slate-500 uppercase block">(Extra Deck Total)</span></span><div className="border border-slate-400 h-10 w-20 sm:h-12 sm:w-24 rounded bg-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-inner text-slate-800">{deck.extra.length}</div></div>
                             </div>
                             <div className="text-[8px] sm:text-[10px] text-slate-500 font-bold mb-1 text-right max-w-[200px] sm:max-w-[250px] leading-relaxed">{lang === 'en' ? 'Created by Miday Gamecaster. Please check your decklist carefully before submission.' : '牌表格式由樂多綠Gamecaster製作，請繳出前確實檢查牌組正確性。'}</div>
                        </div>
                    </div>
                </div>
            </div>
          )}
          {activeTab === "text" && (
            <div className="flex flex-col gap-4 max-w-2xl mx-auto mt-6 px-4 print:p-0">
                {/* 🌟 提示與免責聲明區塊 */}
                <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex gap-3 items-start shrink-0 shadow-sm">
                    <AlertTriangle className="text-red-600 shrink-0 mt-0.5" size={20} />
                    <div className="text-xs md:text-sm text-red-800 leading-relaxed">
                        <p className="font-bold mb-1">請注意：</p>
                        <p>因卡片列表皆由我一人進行維護，卡片編號、名稱或排序可能出現錯誤，請各位餅友輸出與上傳卡表時，<span className="font-bold underline decoration-red-400 underline-offset-2">一定要再三檢查是否正確。</span></p>
                        <p className="mt-1 font-bold">如有錯誤之處，本網站一概不負責，懇請餅友及早私訊我進行修改唷！</p>
                    </div>
                </div>

                {/* 🌟 格式化文字產生區塊 */}
                {(() => {
                    // 1. 整理主牌組並依 ID 排序
                    const mainGrouped = groupCards(deck.main).sort((a, b) => a.id.localeCompare(b.id));
                    // 2. 整理 Extra 牌組並依 ID 排序
                    const extraGrouped = groupCards(deck.extra).sort((a, b) => a.id.localeCompare(b.id));
                    
                    // 3. 組合文字 (優先使用英文名稱，若無則使用中文)
                    let textExport = mainGrouped.map(c => `${c.stackCount} ${c.id} ${c.nameEn || c.name}`).join('\n');
                    
                    // 4. 若有 Extra 牌組，加上 ~Extra 標籤
                    if (extraGrouped.length > 0) {
                        textExport += '\n\n~Extra\n' + extraGrouped.map(c => `${c.stackCount} ${c.id} ${c.nameEn || c.name}`).join('\n');
                    }

                    return (
                        <div className="flex flex-col gap-3">
                            <textarea 
                                readOnly 
                                value={textExport} 
                                className="w-full h-80 bg-slate-900 text-green-400 font-mono text-sm p-4 rounded-xl outline-none resize-none shadow-inner border-2 border-slate-700 focus:border-blue-500 transition-colors"
                            />
                            <button 
                                onClick={() => { 
                                    navigator.clipboard.writeText(textExport); 
                                    alert(lang === 'en' ? 'Deck code copied to clipboard!' : '已複製牌組代碼！'); 
                                }}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95"
                            >
                                <Copy size={20} /> {lang === 'en' ? 'Copy Text Code' : '一鍵複製文字代碼'}
                            </button>
                        </div>
                    );
                })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AddCardModal = ({ onClose, onAdd, isProcessing, initialData }) => {
  const [formData, setFormData] = useState({
    series: "BS1", number: "", name: "", nameEn: "", color: CARD_COLORS.RED, type: CARD_TYPES.COOKIE, level: CARD_LEVELS.LV1, rarity: "C", 
    skills: [], isFlip: false, isExtra: false, isAncient: false, isDragon: false, isBeast: false, isSoulJam: false, isArena: false,
    isForbidden: false, isLimitOne: false, effectText: "", showEffect: false, imageUrl: "", 
    altArts: [] // 🌟 新增：用來儲存多個異圖版本 [{ label: 'UR', url: '...' }]
  });
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const editorSeriesOptions = useMemo(() => {
    const stSeries = Array.from({ length: 15 }, (_, i) => `ST${i + 1}`);
    const bsSeries = ["BS1", "BS2", "BS3", "BS4", "BS5", "BS6", "BS7", "BS8", "BS9", "BS10", "BS11", "BS12", "BS13"];
    const other = ["P"];
    return [...stSeries, ...bsSeries, ...other];
  }, []);
  
  useEffect(() => {
    if (initialData) {
      let derivedSeries = "BS1"; let derivedNumber = "";
      if (initialData.id && initialData.id.includes("-")) { const parts = initialData.id.split("-"); derivedSeries = parts[0] || "BS1"; derivedNumber = parts[1] || ""; } else { derivedNumber = initialData.id || ""; }
      setFormData((prev) => ({ 
          ...prev, ...initialData, series: derivedSeries, number: derivedNumber, rarity: initialData.rarity || "C", 
          skills: initialData.skills || [], nameEn: initialData.nameEn || "", effectText: initialData.effectText || "", 
          showEffect: initialData.showEffect || false, isArena: initialData.isArena || false,
          altArts: initialData.altArts || [] // 🌟 載入已有的異圖
      }));
      if (initialData.imageUrl) { setPreviewUrl(initialData.imageUrl); }
    }
  }, [initialData]);

  const handleFileChange = async (e) => { const file = e.target.files[0]; if (file) { if (file.size > 1024 * 1024) { alert("圖片過大！"); } try { const compressedBase64 = await compressImage(file); setPreviewUrl(compressedBase64); setFormData({ ...formData, imageUrl: compressedBase64 }); } catch (err) { alert("圖片處理失敗"); } } };
  const handleSkillToggle = (skill) => { setFormData(prev => { const currentSkills = prev.skills || []; if (currentSkills.includes(skill)) { return { ...prev, skills: currentSkills.filter(s => s !== skill) }; } else { return { ...prev, skills: [...currentSkills, skill] }; } }); };

  // 🌟 處理異圖的邏輯函數
  const addAltArt = () => setFormData({ ...formData, altArts: [...(formData.altArts || []), { label: "", url: "" }] });
  const removeAltArt = (index) => { const newAltArts = [...formData.altArts]; newAltArts.splice(index, 1); setFormData({ ...formData, altArts: newAltArts }); };
  const handleAltArtLabel = (e, index) => { const newAltArts = [...formData.altArts]; newAltArts[index].label = e.target.value; setFormData({ ...formData, altArts: newAltArts }); };
  const handleAltArtFile = async (e, index) => {
      const file = e.target.files[0];
      if (file) { try { const compressedBase64 = await compressImage(file); const newAltArts = [...formData.altArts]; newAltArts[index].url = compressedBase64; setFormData({ ...formData, altArts: newAltArts }); } catch (err) { alert("圖片處理失敗"); } }
  };

  const handleSubmit = (e) => { 
      e.preventDefault(); 
      if (!formData.name) { alert("請填寫卡片名稱"); return; } 
      let fullId; 
      if (initialData && initialData.id) { fullId = initialData.id; } 
      else { if (!formData.number) { alert("請填寫編號"); return; } const finalSeries = formData.series.toUpperCase(); fullId = `${finalSeries}-${formData.number}`; } 
      const submitData = { ...formData, id: fullId, series: formData.series.toUpperCase(), level: formData.type === CARD_TYPES.COOKIE ? formData.level : null, skills: formData.type === CARD_TYPES.COOKIE ? formData.skills : [] }; 
      onAdd(submitData); 
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center p-4 border-b shrink-0 bg-slate-50 rounded-t-xl"><h2 className="text-xl font-bold flex items-center gap-2">{initialData ? (<><Pencil className="text-blue-600" /> 編輯卡片</>) : (<><Plus className="text-blue-600" /> 新增自定義卡片</>)}</h2><button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors"><X size={24} /></button></div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div className={`col-span-1 md:col-span-2 ${initialData ? "opacity-70 pointer-events-none" : ""}`}>
                <label className="block text-sm font-bold text-slate-700 mb-1">卡片編號 (ID) {initialData && (<span className="text-xs text-red-500 font-normal ml-2">編輯模式下無法修改</span>)}</label>
                <div className="flex gap-2 items-center"><input list="series-options" type="text" className="border border-slate-300 rounded p-2 bg-white flex-1 font-bold uppercase focus:ring-2 focus:ring-blue-500 outline-none" value={formData.series} onChange={(e) => setFormData({ ...formData, series: e.target.value })} placeholder="選擇系列" /><span className="font-bold text-slate-400">-</span><input type="text" placeholder="001" required={!initialData} className="border border-slate-300 rounded p-2 flex-1 font-mono focus:ring-2 focus:ring-blue-500 outline-none" value={formData.number} onChange={(e) => setFormData({ ...formData, number: e.target.value })} /></div>
              </div>
              <div className="col-span-1"><label className="block text-sm font-bold text-slate-700 mb-1">卡片名稱 (中)</label><input type="text" required className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none font-bold" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} /></div>
              <div className="col-span-1"><label className="block text-sm font-bold text-slate-700 mb-1 text-blue-800">English Name (英)</label><input type="text" className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none" value={formData.nameEn} onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })} placeholder="GingerBrave" /></div>
              <div><label className="block text-sm font-bold text-slate-700 mb-1">種類</label><select className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none" value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })}>{Object.values(CARD_TYPES).map((t) => (<option key={t} value={t}>{t}</option>))}</select></div>
              <div><label className="block text-sm font-bold text-slate-700 mb-1">顏色</label><select className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none" value={formData.color} onChange={(e) => setFormData({ ...formData, color: e.target.value })}>{Object.values(CARD_COLORS).map((c) => (<option key={c} value={c}>{c}</option>))}</select></div>
              {formData.type === CARD_TYPES.COOKIE && (<div><label className="block text-sm font-bold text-slate-700 mb-1">等級 (Level)</label><select className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none" value={formData.level} onChange={(e) => setFormData({ ...formData, level: e.target.value })}>{Object.values(CARD_LEVELS).map((lvl) => (<option key={lvl} value={lvl}>{lvl}</option>))}</select></div>)}
              <div><label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-1">稀有度 <Gem size={14} className="text-purple-500"/></label><select className="w-full border border-slate-300 rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none" value={formData.rarity} onChange={(e) => setFormData({ ...formData, rarity: e.target.value })}>{Object.entries(CARD_RARITIES).map(([key, label]) => (<option key={key} value={key}>{label}</option>))}</select></div>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
              <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-1"><Languages size={16} className="text-blue-600"/> 英文效果文本 (English Effect)</label>
              <textarea className="w-full border border-slate-300 rounded p-3 h-24 text-sm font-sans focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Enter English effect text here..." value={formData.effectText} onChange={(e) => setFormData({...formData, effectText: e.target.value})} />
              <div className="flex items-center gap-2 mt-3 bg-white p-2 rounded border border-slate-100 shadow-sm w-max"><input type="checkbox" id="showEffect" checked={formData.showEffect} onChange={(e) => setFormData({...formData, showEffect: e.target.checked})} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500" /><label htmlFor="showEffect" className="text-sm font-bold text-slate-700 cursor-pointer select-none">啟用效果文本顯示 (Enable Display)</label></div>
          </div>
          {formData.type === CARD_TYPES.COOKIE && (
              <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                  <label className="block text-sm font-bold text-amber-900 mb-3 flex items-center gap-1.5"><Zap size={16} className="text-amber-600"/> 餅乾技能標籤 (可複選)</label>
                  <div className="flex flex-wrap gap-2">
                      {COOKIE_SKILLS.map(skill => (
                          <label key={skill} className="flex items-center gap-1.5 cursor-pointer bg-white px-3 py-1.5 rounded-full border border-amber-200 shadow-sm hover:bg-amber-100 transition-colors">
                              <input type="checkbox" className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 border-amber-300" checked={(formData.skills || []).includes(skill)} onChange={() => handleSkillToggle(skill)} />
                              <span className="text-sm font-bold text-amber-900">{skill}</span>
                          </label>
                      ))}
                  </div>
              </div>
          )}
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
              <label className="block text-sm font-bold text-slate-700 mb-3">特殊屬性 (Special Attributes)</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-4">
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500" checked={formData.isFlip} onChange={(e) => setFormData({ ...formData, isFlip: e.target.checked })} /><span className="text-sm font-bold text-slate-700">FLIP</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500" checked={formData.isExtra} onChange={(e) => setFormData({ ...formData, isExtra: e.target.checked })} /><span className="text-sm font-bold text-slate-700">Extra Deck</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-amber-500 focus:ring-amber-500" checked={formData.isAncient} onChange={(e) => setFormData({ ...formData, isAncient: e.target.checked })} /><span className="text-sm font-bold text-slate-700">上古餅乾</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-red-500 focus:ring-red-500" checked={formData.isDragon} onChange={(e) => setFormData({ ...formData, isDragon: e.target.checked })} /><span className="text-sm font-bold text-slate-700">龍族</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-stone-600 focus:ring-stone-500" checked={formData.isBeast} onChange={(e) => setFormData({ ...formData, isBeast: e.target.checked })} /><span className="text-sm font-bold text-slate-700">野獸餅乾</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-pink-500 focus:ring-pink-500" checked={formData.isSoulJam} onChange={(e) => setFormData({ ...formData, isSoulJam: e.target.checked })} /><span className="text-sm font-bold text-slate-700">靈魂果醬</span></label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-5 h-5 rounded text-cyan-500 focus:ring-cyan-500" checked={formData.isArena} onChange={(e) => setFormData({ ...formData, isArena: e.target.checked })} /><span className="text-sm font-bold text-slate-700">競技場 (Arena)</span></label>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 gap-y-3 gap-x-4">
                  <label className="flex items-center gap-2 cursor-pointer text-red-600 font-bold"><input type="checkbox" className="w-5 h-5 accent-red-600" checked={formData.isForbidden} onChange={(e) => setFormData({ ...formData, isForbidden: e.target.checked })} /><span>🚫 禁止卡</span></label>
                  <label className="flex items-center gap-2 cursor-pointer text-orange-600 font-bold"><input type="checkbox" className="w-5 h-5 accent-orange-600" checked={formData.isLimitOne} onChange={(e) => setFormData({ ...formData, isLimitOne: e.target.checked })} /><span>⚠️ 限制卡 (Limit 1)</span></label>
              </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">卡片預覽圖 (預設原版)</label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 relative h-64 flex items-center justify-center bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer group">
              {previewUrl ? (<img src={previewUrl} className="absolute inset-0 w-full h-full object-contain p-2" />) : (<div className="text-slate-400 flex flex-col items-center group-hover:text-blue-500 transition-colors"><ImageIcon size={48} className="mb-2" /><span className="text-sm font-bold">點擊或拖曳上傳預設圖片</span></div>)}
              <input type="file" accept="image/*" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" />
            </div>
          </div>

          {/* 🌟 全新區塊：動態新增異圖版本 */}
          <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200 shadow-sm">
            <div className="flex justify-between items-center mb-3 border-b border-indigo-100 pb-2">
                <label className="text-sm font-bold text-indigo-900 flex items-center gap-1.5"><Sparkles size={16} className="text-indigo-600"/> 異圖版本 (Alt Arts)</label>
                <button type="button" onClick={addAltArt} className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-indigo-700 shadow transition-all active:scale-95"><Plus size={14}/> 新增異圖版本</button>
            </div>
            <div className="space-y-3">
                {(formData.altArts || []).map((alt, index) => (
                    <div key={index} className="flex flex-row items-center gap-3 bg-white p-3 rounded-lg border border-indigo-100 shadow-sm relative">
                        <button type="button" onClick={() => removeAltArt(index)} className="absolute -top-2 -right-2 bg-red-100 text-red-600 p-1.5 rounded-full hover:bg-red-200 shadow-sm transition-all"><X size={14}/></button>
                        <div className="w-16 h-24 bg-slate-100 border-2 border-dashed border-slate-300 rounded flex items-center justify-center relative overflow-hidden shrink-0 cursor-pointer hover:bg-slate-200">
                            {alt.url ? <img src={alt.url} className="w-full h-full object-cover" /> : <div className="text-[10px] text-slate-400 font-bold text-center">點擊<br/>上傳</div>}
                            <input type="file" accept="image/*" onChange={(e) => handleAltArtFile(e, index)} className="absolute inset-0 opacity-0 cursor-pointer" />
                        </div>
                        <div className="flex-1 flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-slate-700">版本標籤名稱 (顯示於畫廊)</label>
                            <input type="text" value={alt.label} onChange={(e) => handleAltArtLabel(e, index)} className="border border-slate-300 rounded p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none w-full" placeholder="例如: SEC, UR, 燙金版..." />
                        </div>
                    </div>
                ))}
                {(formData.altArts || []).length === 0 && <div className="text-xs text-center text-indigo-400 font-bold py-4">目前沒有任何異圖版本，點擊右上角新增。</div>}
            </div>
          </div>
          
        </form>
        <div className="p-4 border-t bg-white shrink-0"><button type="submit" onClick={handleSubmit} disabled={isProcessing} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl font-bold text-lg disabled:opacity-50 shadow-lg shadow-blue-500/30 transition-all active:scale-95">{isProcessing ? "處理中..." : initialData ? "更新卡片資訊" : "確認上傳並同步至資料庫"}</button></div>
      </div>
    </div>
  );
};
const HoloCard3D = ({ children, isHolo = false }) => {
  const cardRef = useRef(null);
  const [style, setStyle] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    active: false
  });

  const handleMove = (clientX, clientY) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;   // 0 ~ 1
    const y = (clientY - rect.top) / rect.height;   // 0 ~ 1

    const ry = (x - 0.5) * 26;   // 左右最大傾斜 ±13 度
    const rx = (0.5 - y) * 26;   // 上下最大傾斜 ±13 度
    setStyle({
      rx,
      ry,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
      active: true
    });
  };

  const handleReset = () => {
    setStyle({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
      onMouseLeave={handleReset}
      onTouchMove={(e) => {
        if (e.touches[0]) handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={handleReset}
      className="perspective-1000 select-none"
      style={{ touchAction: 'pan-y' }}
    >
      <div
        className="relative rounded-xl overflow-hidden shadow-2xl"
        style={{
          transform: `rotateX(${style.rx}deg) rotateY(${style.ry}deg) scale(${style.active ? 1.03 : 1})`,
          transition: style.active ? 'transform 0.08s ease-out' : 'transform 0.45s cubic-bezier(0.23, 1, 0.32, 1)',
          transformStyle: 'preserve-3d'
        }}
      >
        {children}

        {/* 異圖專屬：隨傾斜角度流動的彩虹雷射反光層 */}
        {isHolo && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              opacity: style.active ? 0.65 : 0.18,
              background: `linear-gradient(${115 + style.ry * 3}deg, transparent 15%, rgba(255, 220, 100, 0.45) 35%, rgba(255, 110, 199, 0.45) 50%, rgba(100, 220, 255, 0.45) 65%, transparent 85%)`,
              backgroundSize: '200% 200%',
              backgroundPosition: `${style.gx}% ${style.gy}%`,
              mixBlendMode: 'color-dodge'
            }}
          />
        )}

        {/* 物理點光源高光（模擬燈光打在卡面上的亮點） */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            opacity: style.active ? (isHolo ? 0.55 : 0.3) : 0,
            background: `radial-gradient(circle at ${style.gx}% ${style.gy}%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.2) 30%, transparent 65%)`,
            mixBlendMode: 'overlay'
          }}
        />
      </div>
    </div>
  );
};
const CardDetailModal = ({ card, onClose, lang, preferredArt, onSetPreferredArt }) => {
  if (!card) return null;
  
  // 整理出所有可用的圖片，並加上標籤名稱
  const allImages = useMemo(() => {
      const imgs = [];
      if (card.imageUrl) imgs.push({ url: card.imageUrl, label: lang === 'en' ? 'Default' : '預設版本' });
      if (card.altArts && card.altArts.length > 0) imgs.push(...card.altArts); 
      return imgs;
  }, [card, lang]);

  const [currentIndex, setCurrentIndex] = useState(() => {
      if (preferredArt) {
          const foundIdx = allImages.findIndex(img => img.url === preferredArt);
          if (foundIdx !== -1) return foundIdx;
      }
      return 0;
  });

  const currentDisplayObj = allImages.length > 0 ? allImages[currentIndex] : null;
  const currentDisplayUrl = currentDisplayObj ? currentDisplayObj.url : null;
  const isCurrentPreferred = currentDisplayUrl === (preferredArt || card.imageUrl);
  const isViewingAltArt = Boolean(currentDisplayObj && currentDisplayObj.label !== '預設版本' && currentDisplayObj.label !== 'Default');
  return (
    // 🌟 外層遮罩維持固定
    <div className="fixed inset-0 bg-black/80 z-[110] flex items-center justify-center p-4 md:p-6" onClick={onClose}>
      
      {/* 🌟 核心修改：加上 max-h-[90vh] 與 overflow-y-auto，讓過長的內容可以自然捲動 */}
      <div 
        className="relative w-full max-w-sm md:max-w-md flex flex-col gap-3 max-h-[90vh] overflow-y-auto pb-6 scroll-smooth" 
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }} 
        onClick={e => e.stopPropagation()}
      >
        {/* 隱藏捲動條的魔法小 CSS */}
        <style>{`.hide-scroll::-webkit-scrollbar { display: none; }`}</style>

        {/* 🌟 X 按鈕維持 fixed，確保捲動時按鈕依然在右上角 */}
        <button onClick={onClose} className="fixed top-4 right-4 md:top-6 md:right-6 p-2 text-white bg-black/40 hover:bg-black/80 rounded-full transition-colors z-[120]"><X size={32}/></button>
        
        {currentDisplayUrl ? (
          // 🌟 加上 shrink-0 確保圖片區塊不被壓扁
          <div className="relative shrink-0">
             <HoloCard3D isHolo={isViewingAltArt}>
               <img
                 src={currentDisplayUrl}
                 alt={card.name}
                 className="w-full h-auto rounded-xl object-contain max-h-[65vh] mx-auto block"
               />
             </HoloCard3D>
             
             <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-bold border border-white/20 shadow-lg pointer-events-none z-10">
                 {currentDisplayObj.label}
             </div>

             {allImages.length > 1 && (
                 <>
                   <button onClick={() => setCurrentIndex(prev => prev > 0 ? prev - 1 : allImages.length - 1)} className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-2 rounded-full transition-colors"><ChevronLeft size={24}/></button>
                   <button onClick={() => setCurrentIndex(prev => prev < allImages.length - 1 ? prev + 1 : 0)} className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/80 text-white p-2 rounded-full transition-colors"><ChevronRight size={24}/></button>
                 </>
             )}
          </div>
        ) : (
          <div className={`w-full aspect-[3/4] shrink-0 rounded-xl shadow-2xl p-6 flex flex-col ${getCardColorStyles(card.color)}`}>
             <h2 className="text-3xl font-black mb-2 leading-tight">{cName(card, lang)}</h2>
             <p className="font-mono text-lg opacity-80 mb-6 font-bold">{card.id}</p>
             {/* 屬性省略 */}
          </div>
        )}

        {/* 🌟 畫廊底部：加上 shrink-0 確保控制面板不變形 */}
        {allImages.length > 1 && (
            <div className="bg-slate-900 rounded-xl p-3 flex flex-col gap-3 shadow-lg border border-slate-700 shrink-0">
                <div className="flex gap-3 overflow-x-auto pb-2 px-1 hide-scroll" style={{ scrollbarWidth: 'none' }}>
                    {allImages.map((imgObj, idx) => (
                        <div key={idx} onClick={() => setCurrentIndex(idx)} className="flex flex-col items-center gap-1 cursor-pointer group shrink-0 w-14">
                            <div className={`w-14 h-20 rounded-md border-2 transition-all shadow-sm ${currentIndex === idx ? 'border-yellow-400 scale-105' : 'border-transparent opacity-60 group-hover:opacity-100'}`}>
                                <img src={imgObj.url} className="w-full h-full object-cover rounded-[4px]" />
                            </div>
                            <span className={`text-[9px] font-bold text-center truncate w-full px-1 ${currentIndex === idx ? 'text-yellow-400' : 'text-slate-400 group-hover:text-slate-200'}`}>
                                {imgObj.label || 'Ver.'}
                            </span>
                        </div>
                    ))}
                </div>
                <button 
                    onClick={() => onSetPreferredArt(card.id, currentDisplayUrl)}
                    disabled={isCurrentPreferred}
                    className={`w-full py-2.5 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${isCurrentPreferred ? 'bg-slate-700 text-slate-400' : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:from-indigo-400 hover:to-purple-500 shadow-md active:scale-95'}`}
                >
                    <Sparkles size={18}/> {isCurrentPreferred ? (lang === 'en' ? 'Current Deck Art' : '目前為牌組預設外觀') : (lang === 'en' ? 'Set as Deck Art' : '設為牌組預設外觀')}
                </button>
            </div>
        )}

        {/* 🌟 英文翻譯對照框：加上 shrink-0，並移除原本的 max-h 讓它自然撐開 */}
        {card.showEffect && card.effectText && (
           <div className="bg-white/95 backdrop-blur rounded-xl p-4 shadow-xl border-l-4 border-blue-500 shrink-0">
               <h4 className="text-blue-800 font-bold text-sm mb-1.5 flex items-center gap-1.5"><Languages size={16}/> English Translation</h4>
               <p className="text-slate-700 text-sm whitespace-pre-wrap leading-relaxed">{card.effectText}</p>
           </div>
        )}

      </div>
    </div>
  );
};

const BulkImportModal = ({ onClose, onImport, isProcessing }) => {
  const [jsonText, setJsonText] = useState("");
  const [showHint, setShowHint] = useState(false); 
  const handleSubmit = () => { try { const data = JSON.parse(jsonText); if (!Array.isArray(data)) throw new Error("JSON format error"); onImport(data); } catch (err) { alert("JSON format error"); } };
  const exampleJson = `[\n  {\n    "id": "BS1-001",\n    "series": "BS1",\n    "number": "001",\n    "name": "勇氣餅乾",\n    "nameEn": "GingerBrave",\n    "type": "餅乾卡",\n    "color": "紅色",\n    "level": "LV.1",\n    "rarity": "C",\n    "skills": ["登場時"],\n    "isFlip": true,\n    "isExtra": false,\n    "isAncient": false,\n    "isDragon": false,\n    "isBeast": false,\n    "isSoulJam": false,\n    "isArena": false,\n    "isForbidden": false,\n    "isLimitOne": false,\n    "effectText": "",\n    "showEffect": false,\n    "imageUrl": ""\n  }\n]`;
  return (
    <div className="fixed inset-0 bg-black/60 z-[90] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl p-6 flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4 shrink-0"><h2 className="text-xl font-bold flex items-center gap-2"><FileJson className="text-blue-600"/> 批量匯入卡片 (管理員)</h2><button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-full"><X size={24}/></button></div>
        <div className="flex justify-between items-center mb-2 shrink-0"><p className="text-xs md:text-sm text-slate-600 font-bold">請貼上包含卡片物件的 JSON 陣列。</p><button onClick={() => setShowHint(!showHint)} className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md transition-colors">{showHint ? "隱藏格式範例" : "查看 JSON 格式範例"}</button></div>
        {showHint && (<div className="bg-slate-800 text-green-400 p-3 rounded-lg text-xs font-mono mb-3 overflow-y-auto max-h-48 shrink-0 shadow-inner"><pre>{exampleJson}</pre></div>)}
        <textarea className="w-full flex-1 min-h-[200px] border border-slate-300 rounded-lg p-3 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none resize-none shadow-inner" placeholder={exampleJson} value={jsonText} onChange={e => setJsonText(e.target.value)} />
        <div className="flex gap-3 mt-4 shrink-0"><button onClick={onClose} className="flex-1 bg-slate-100 text-slate-700 py-2.5 rounded-lg font-bold hover:bg-slate-200 transition-colors">取消</button><button onClick={handleSubmit} disabled={isProcessing || !jsonText.trim()} className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm">{isProcessing ? "處理中..." : "確認匯入並同步"}</button></div>
      </div>
    </div>
  );
};

const DrawTestModal = ({ deck, onClose, lang }) => {
  const [drawCount, setDrawCount] = useState(1);
  const [hands, setHands] = useState([]);
  const [flippedIndices, setFlippedIndices] = useState({});

  const drawCards = useCallback(() => {
    if (deck.main.length === 0) return;
    const newHands = [];
    for (let i = 0; i < drawCount; i++) { const shuffled = fisherYatesShuffle(deck.main); newHands.push(shuffled.slice(0, 6)); }
    setHands(newHands); setFlippedIndices({});
    let delay = 0;
    newHands.forEach((_, handIdx) => { for (let i = 0; i < 6; i++) { delay += 50; setTimeout(() => { setFlippedIndices(prev => ({ ...prev, [`${handIdx}-${i}`]: true })); }, delay); } });
  }, [deck.main, drawCount]);
  useEffect(() => { drawCards(); }, [drawCards]);
  const handleCardClick = (handIdx, cardIdx) => { setFlippedIndices(prev => ({ ...prev, [`${handIdx}-${cardIdx}`]: true })); };

  return (
    <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-slate-50 rounded-xl shadow-2xl w-full max-w-5xl p-6 h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4 shrink-0"><h2 className="text-2xl font-black text-slate-800 flex items-center gap-2"><Dices className="text-blue-600" /> {lang==='en'?'Draw Test':'起始手牌測試'}</h2><button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full"><X size={24} /></button></div>
        <div className="flex gap-4 mb-4 justify-center shrink-0">
          <select className="px-4 py-2 rounded-lg border border-slate-300 font-bold text-slate-700 bg-white focus:ring-2 focus:ring-blue-500 outline-none" value={drawCount} onChange={(e) => setDrawCount(Number(e.target.value))}>
            <option value={1}>{lang==='en'?'Draw 1 Hand':'測試 1 組'}</option>
            <option value={3}>{lang==='en'?'Draw 3 Hands':'測試 3 組'}</option>
            <option value={5}>{lang==='en'?'Draw 5 Hands':'測試 5 組'}</option>
          </select>
          <button onClick={drawCards} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold shadow-lg transition-transform active:scale-95"><RefreshCw size={20} /> {lang==='en'?'Reshuffle':'重新洗牌並抽牌'}</button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-6 p-2 bg-slate-100 rounded-lg border border-slate-200 shadow-inner">
          {hands.map((hand, handIdx) => (
            <div key={handIdx} className="bg-white p-3 rounded-xl shadow-sm border border-slate-200">
               <div className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-widest border-b border-slate-100 pb-1">Hand #{handIdx + 1}</div>
               <div className="grid grid-cols-6 gap-2 md:gap-4">
                  {hand.map((card, cardIdx) => (
                    <div key={`${handIdx}-${card.id}-${cardIdx}`} onClick={() => handleCardClick(handIdx, cardIdx)} className="aspect-[3/4] cursor-pointer perspective-1000 group relative">
                       <div className={`w-full h-full transition-transform duration-500 transform-style-3d relative ${flippedIndices[`${handIdx}-${cardIdx}`] ? 'rotate-y-180' : ''}`}>
                            <div className="absolute inset-0 backface-hidden rounded-lg overflow-hidden border-2 border-slate-300 shadow-md"><img src={CARD_BACK_URL} className="w-full h-full object-cover" alt="Card Back" /></div>
                            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-lg overflow-hidden border border-slate-300 shadow-md bg-white">
                                {card.imageUrl ? (<img src={card.imageUrl} alt={card.name} className="w-full h-full object-cover" />) : (<div className={`w-full h-full p-2 text-xs flex flex-col ${getCardColorStyles(card.color)}`}><span className="font-bold leading-tight line-clamp-3">{cName(card, lang)}</span><span className="text-[10px] mt-1">{card.id}</span></div>)}
                                <div className="absolute top-1 left-1 bg-black/50 text-white text-[9px] px-1.5 rounded font-bold">#{cardIdx + 1}</div>
                            </div>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const PackOpenerModal = ({ allCards, onClose, lang, user, userProfile, handleClaimDaily, processPackToCollection, isAdmin }) => {
  const [selectedSeries, setSelectedSeries] = useState("BS13");
  const [openedCards, setOpenedCards] = useState([]);
  const [flippedIndices, setFlippedIndices] = useState({});
  const [isOpening, setIsOpening] = useState(false); 
  const availableSeries = useMemo(
    () => Array.from(new Set(allCards.filter(c => !c.series.startsWith('ST') && c.series !== 'P').map(c => c.series)))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [allCards]
  );
  
  const [packCount, setPackCount] = useState(0);
  const [sessionStats, setSessionStats] = useState({ R: 0, SR: 0, UR: 0, ALT: 0, DUST: 0 });
  const [showSummary, setShowSummary] = useState(false);
  const [earnedDust, setEarnedDust] = useState(0); 
  
  const [isCheatMode, setIsCheatMode] = useState(false);
  const [usedCheat, setUsedCheat] = useState(false); 
  const [redeemCode, setRedeemCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);

  // 🌟 新增：各卡包的專屬展示資訊 (您可以隨時把 img 替換成真實的卡盒圖片網址)
  const PACK_INFO = {
      "PREMIUM_ALT": {
          name: "🌟 全明星異圖包",
          desc: "100% 必中1張異圖！異圖機率*2倍！",
          img: "https://static.wixstatic.com/media/2295bf_99c31fa099644a62b708546e61280b5a~mv2.jpg", 
          color: "from-amber-400 to-yellow-600",
          glow: "shadow-[0_0_50px_rgba(251,191,36,0.5)]"
      },
      "BS13": {
          name: "BS13 擴充包",
          desc: "靈器傳說",
          img: "https://static.wixstatic.com/media/2295bf_a2327ef18a9c477a951c31cb12554681~mv2.png", 
          color: "from-yellow-400 via-amber-400 to-amber-600",
          glow: "shadow-[0_0_30px_rgba(245,158,11,0.45)]"
      },
      "BS12": {
          name: "BS12 擴充包",
          desc: "偶像雲集的音樂派對",
          img: "https://static.wixstatic.com/media/2295bf_37b8bd6f2bc74554a4b85f917593f817~mv2.jpg", 
          color: "from-amber-500 to-yellow-700",
          glow: "shadow-[0_0_30px_rgba(99,102,241,0.3)]"
      },
      "BS11": {
          name: "BS11 擴充包",
          desc: "暗黑魔女餅乾之戰",
          img: "https://static.wixstatic.com/media/2295bf_ed378e318f5e4a699badf33a8b2fe6fa~mv2.jpg", 
          color: "from-emerald-500 to-teal-600",
          glow: "shadow-[0_0_30px_rgba(20,184,166,0.3)]"
      }
  };

  const currentPackInfo = PACK_INFO[selectedSeries] || {
      name: `${selectedSeries} 擴充包`,
      desc: "系列卡包，內含五張卡片",
      img: null,
      color: "from-slate-500 to-slate-700",
      glow: "shadow-lg"
  };

  const packCost = useMemo(() => {
      if (selectedSeries === "PREMIUM_ALT") return 200; 
      if (selectedSeries === "ALL" || selectedSeries === "BS13") return 50;
      if (["BS8", "BS9", "BS10", "BS11", "BS12"].includes(selectedSeries)) return 40;
      return 25; 
  }, [selectedSeries]);

  const closeButtonText = useMemo(() => {
      const normalTexts = ["謝謝提醒，我不會再欺負錢包君了🥺", "再抽我就剁手手！😋", "夢醒了，我還是臉很黑。💩"];
      const cheatTexts = ["我知錯了！不會再作弊了😥", "連陽壽都是借來的，小丑竟是我自己 🤡", "下次我會用真實的運氣面對 🥺"];
      return (usedCheat ? cheatTexts : normalTexts)[Math.floor(Math.random() * 3)];
  }, [showSummary, usedCheat]); 

  const isAltRevealed = openedCards.some((card, index) => card.isUpgraded && flippedIndices[index]);

  const handleRedeemCode = async () => {
      if (!redeemCode.trim()) return;
      if (!user || user.isAnonymous || !db) { alert("請先登入註冊才能使用兌換碼喔！"); return; }
      const codeStr = redeemCode.trim().toUpperCase();
      setIsRedeeming(true);
      try {
          const codeRef = doc(db, 'artifacts', appId, 'public', 'data', 'redeem_codes', codeStr);
          const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
          const rewardAmount = await runTransaction(db, async (transaction) => {
              const codeDoc = await transaction.get(codeRef);
              if (!codeDoc.exists()) throw new Error("無效的兌換碼，請確認是否輸入正確！");
              const codeData = codeDoc.data();
              if (codeData.isActive === false) throw new Error("此兌換碼已經失效或過期囉！");
              const claimedBy = codeData.claimedBy || [];
              if (claimedBy.includes(user.uid)) throw new Error("您已經兌換過此代碼囉，把機會留給別人吧！");
              if (codeData.maxUses && claimedBy.length >= codeData.maxUses) throw new Error("手腳太慢啦！此兌換碼的領取次數已達上限。");
              transaction.update(codeRef, { claimedBy: [...claimedBy, user.uid] });
              transaction.update(profileRef, { tokens: increment(codeData.reward) });
              return codeData.reward;
          });
          alert(`🎉 兌換成功！恭喜獲得 ${rewardAmount} 枚餅乾幣！`);
          setRedeemCode("");
      } catch (err) { alert(`兌換失敗：${err.message}`); } finally { setIsRedeeming(false); }
  };

  const openPack = async () => {
    const isPremium = selectedSeries === "PREMIUM_ALT";
    let pool = allCards.filter(c => !c.series.startsWith('ST') && c.series !== 'P');
    
    if (isPremium) {
        pool = pool.filter(c => c.altArts && c.altArts.length > 0);
        if (pool.length < 1) return alert("目前資料庫沒有建立任何異圖卡片！");
    } else {
        if (selectedSeries !== "ALL") pool = pool.filter(c => c.series === selectedSeries);
        const cookieCards = pool.filter(c => c.type === CARD_TYPES.COOKIE); 
        const otherCards = pool.filter(c => c.type !== CARD_TYPES.COOKIE);
        if (otherCards.length < 1 || cookieCards.length < 4) return alert("Not enough cards for this series.");
    }
    
    const isValidPlayer = user && !user.isAnonymous;
    if (!isCheatMode && isValidPlayer) {
        if ((userProfile?.tokens || 0) < packCost) {
            alert(`💎 餅乾幣不足！需要 ${packCost} 枚餅乾幣才能開啟這個卡包。\n(每日登入可領取 50 餅乾幣唷)`);
            return;
        }
        try {
            await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main'), { tokens: increment(-packCost) });
        } catch (e) { alert("扣除餅乾幣失敗，請檢查網路狀態。"); return; }
    }

    if (isCheatMode) setUsedCheat(true);
    setIsOpening(true); setOpenedCards([]); setFlippedIndices({}); setEarnedDust(0);
    
    setTimeout(async () => {
        let rawOpenedCards = [];
        let currentPackStats = { R: 0, SR: 0, UR: 0, ALT: 0 };

        if (isPremium) {
            const premiumCard = pool[Math.floor(Math.random() * pool.length)];
            rawOpenedCards = [premiumCard];
        } else {
            const cookieCards = pool.filter(c => c.type === CARD_TYPES.COOKIE); 
            const otherCards = pool.filter(c => c.type !== CARD_TYPES.COOKIE);
            const selectedOther = fisherYatesShuffle(otherCards)[0]; 
            const selectedIDs = new Set([selectedOther.id]);
            const selectedCookies = [];
            const targetRarity = (() => { 
                const r = Math.random() * 100; 
                if (r < 6) return 'UR'; if (r < 22) return 'SR'; if (r < 48) return 'R'; return 'C';                   
            })();
            
            let targetPool = cookieCards.filter(c => (c.rarity || 'C') === targetRarity); 
            if (targetPool.length === 0) targetPool = cookieCards; 
            const rareCard = targetPool[Math.floor(Math.random() * targetPool.length)]; 
            if (rareCard) { selectedCookies.push(rareCard); selectedIDs.add(rareCard.id); }
            
            let commonPool = cookieCards.filter(c => (c.rarity || 'C') === 'C' && !selectedIDs.has(c.id)); 
            if (commonPool.length < 3) commonPool = cookieCards.filter(c => !selectedIDs.has(c.id));
            selectedCookies.push(...fisherYatesShuffle(commonPool).slice(0, 3));
            while (selectedCookies.length < 4) selectedCookies.push(cookieCards[Math.floor(Math.random() * cookieCards.length)]);
            rawOpenedCards = [...selectedCookies, selectedOther];
        }

        const UPGRADE_CHANCE = isCheatMode ? 0.75 : 0.15; 
        
        const finalizedCards = rawOpenedCards.map(card => {
            let finalImg = card.imageUrl; let finalBadge = card.rarity || 'C'; let isUpgraded = false;
            const shouldUpgrade = isPremium || (card.altArts && card.altArts.length > 0 && Math.random() < UPGRADE_CHANCE);

            if (shouldUpgrade) {
                isUpgraded = true; 
                const altRoll = Math.random() * 100;
                let targetLabel = 'SEC';
                
                if (isPremium) {
                    if (altRoll < 2.0) targetLabel = 'GXR';         
                    else if (altRoll < 10.0) targetLabel = 'EXR';   
                    else if (altRoll < 30.0) targetLabel = 'SUR';   
                    else if (altRoll < 50.0) targetLabel = 'SSR';   
                    else targetLabel = 'SEC';                       
                } else {
                    if (altRoll < 1.0) targetLabel = 'GXR'; 
                    else if (altRoll < 5.0) targetLabel = 'EXR'; 
                    else if (altRoll < 15.0) targetLabel = 'SUR'; 
                    else if (altRoll < 40.0) targetLabel = 'SSR'; 
                    else targetLabel = 'SEC';     
                }
                
                const matchedAlts = card.altArts.filter(alt => alt.label?.toUpperCase() === targetLabel);
                if (matchedAlts.length > 0) {
                    const selectedAlt = matchedAlts[Math.floor(Math.random() * matchedAlts.length)];
                    finalImg = selectedAlt.url; finalBadge = selectedAlt.label;
                } else {
                    const defaultAlt = card.altArts[Math.floor(Math.random() * card.altArts.length)];
                    finalImg = defaultAlt.url; finalBadge = defaultAlt.label;
                }
            }
            if (isUpgraded) currentPackStats.ALT += 1; else if (finalBadge === 'UR') currentPackStats.UR += 1; else if (finalBadge === 'SR') currentPackStats.SR += 1; else if (finalBadge === 'R') currentPackStats.R += 1;
            return { ...card, pulledArt: finalImg, pulledBadge: finalBadge, isUpgraded };
        });

        let dust = 0;
        if (!isCheatMode && isValidPlayer) {
            dust = await processPackToCollection(finalizedCards, isCheatMode);
            setEarnedDust(dust);
        }
        setPackCount(prev => prev + 1);
        setSessionStats(prev => ({ R: prev.R + currentPackStats.R, SR: prev.SR + currentPackStats.SR, UR: prev.UR + currentPackStats.UR, ALT: prev.ALT + currentPackStats.ALT, DUST: prev.DUST + dust }));
        
        setOpenedCards(isPremium ? finalizedCards : fisherYatesShuffle(finalizedCards)); 
        setIsOpening(false); 
    }, 1200); 
  };
  
  const handleCloseModal = () => { if (packCount > 0 && !showSummary) setShowSummary(true); else onClose(); };

  const renderCard = (card, index) => {
      const isFlipped = flippedIndices[index];
      const isUpgraded = card.isUpgraded;
      const wrapperClass = (isUpgraded && isFlipped) ? "scale-[1.06] z-30" : "z-10 hover:scale-105";
      const frontGlowClass = isUpgraded
          ? "border-4 border-yellow-400 shadow-[0_0_40px_rgba(234,179,8,0.95)]"
          : "border-2 border-slate-200 shadow-xl";

      return (
        <div
          key={index}
          onClick={() => setFlippedIndices(p => ({ ...p, [index]: true }))}
          className={`w-[30vw] h-[40vw] md:w-48 md:h-64 relative flex-shrink-0 perspective-1000 animate-in zoom-in duration-500 transition-transform cursor-pointer ${wrapperClass}`}
        >
          {/* 🌟 真正執行 3D 翻轉的內層容器 */}
          <div className={`w-full h-full relative transform-style-3d transition-transform duration-700 ease-out ${isFlipped ? 'rotate-y-180' : ''}`}>
            
            {/* 卡背面 */}
            <div className="absolute inset-0 backface-hidden rounded-lg overflow-hidden border-2 border-slate-600 shadow-xl">
              <img src={CARD_BACK_URL} className="w-full h-full object-cover" alt="Card Back" />
            </div>

            {/* 卡正面（預先轉 180 度藏在背面） */}
            <div className={`absolute inset-0 backface-hidden rotate-y-180 rounded-lg overflow-hidden bg-white ${frontGlowClass}`}>
              {card.pulledArt ? (
                <img src={card.pulledArt} className="w-full h-full object-cover" alt={card.name} />
              ) : (
                <div className={`w-full h-full p-2 flex flex-col justify-between ${getCardColorStyles(card.color)}`}>
                  <span className="font-bold text-sm leading-tight line-clamp-3">{cName(card, lang)}</span>
                  <span className="font-mono text-xs">{card.id}</span>
                </div>
              )}

              {/* 🌟 異圖專屬：翻開後的動態雷射掃光 */}
              {isUpgraded && isFlipped && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/35 to-transparent w-1/2 h-full animate-holo-sweep mix-blend-overlay" />
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-300/20 via-pink-400/15 to-cyan-300/20 mix-blend-color-dodge" />
                </div>
              )}

              {card.pulledBadge && card.pulledBadge !== 'C' && (
                <div className={`absolute top-1 right-1 text-[10px] font-bold px-1.5 py-0.5 rounded shadow border tracking-wider z-10 ${isUpgraded ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-600 text-white border-yellow-300 font-black scale-110 shadow-lg shadow-orange-500/40' : getRarityStyle(card.pulledBadge)}`}>
                  {card.pulledBadge}
                </div>
              )}
            </div>

          </div>
        </div>
      );
  };
  
  if (showSummary) {
      const estimatedCost = packCount * packCost; const isGuest = !user || user.isAnonymous;
      return (
          <div className="fixed inset-0 bg-black/90 z-[80] flex items-center justify-center p-4 animate-in fade-in" onClick={onClose}>
              <div className={`border-2 rounded-2xl shadow-2xl w-full max-w-md p-8 flex flex-col items-center text-center relative ${usedCheat ? 'bg-slate-900 border-red-600 shadow-red-900/50' : 'bg-slate-800 border-slate-600'}`} onClick={e => e.stopPropagation()}>
                  <h2 className={`text-3xl font-black mb-2 tracking-wider ${usedCheat ? 'text-red-500 animate-pulse' : 'text-white'}`}>{usedCheat ? '🚨 你作弊了！' : '本次抽卡結算'}</h2>
                  <p className="text-slate-400 mb-6 text-sm font-bold">Session Summary</p>
                  
                  <div className="w-full bg-slate-950/50 rounded-xl p-5 mb-6 shadow-inner border border-slate-700/50">
                      <div className="grid grid-cols-2 gap-4 text-left">
                          <div className="col-span-2 border-b border-slate-700 pb-3 mb-1"><span className="block text-slate-400 text-xs font-bold mb-1">總開啟卡包</span><span className="text-3xl font-black text-white">{packCount} <span className="text-lg text-slate-500 font-normal">包</span></span></div>
                          <div><span className="block text-slate-400 text-xs font-bold mb-1">獲得異圖 (ALT)</span><span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-600">{sessionStats.ALT}</span></div>
                          <div><span className="block text-slate-400 text-xs font-bold mb-1">獲得 UR</span><span className="text-2xl font-black text-purple-400">{sessionStats.UR}</span></div>
                          {(!usedCheat && !isGuest) && (
                              <div className="col-span-2 mt-2 pt-3 border-t border-slate-700/50 bg-pink-950/20 -mx-2 px-2 rounded">
                                  <span className="block text-pink-400 text-xs font-bold mb-1">✨ 獲得餅乾粉末總計</span>
                                  <span className="text-2xl font-black text-pink-300 flex items-center gap-1"><Sparkles size={18}/> +{sessionStats.DUST} <span className="text-sm text-pink-600 font-normal">粉末</span></span>
                              </div>
                          )}
                      </div>
                  </div>

                  <div className={`border rounded-lg p-4 mb-8 w-full ${usedCheat ? 'bg-red-950 border-red-600' : 'bg-slate-700 border-slate-600'}`}>
                      <p className={`font-bold mb-2 flex items-center justify-center gap-1.5 ${usedCheat ? 'text-red-500 text-lg' : 'text-slate-300'}`}><AlertOctagon size={usedCheat ? 22 : 18} /> {usedCheat ? '🛑 賭狗警告' : '消費統計'}</p>
                      <p className="text-slate-300 text-sm leading-relaxed">
                          {(!usedCheat && !isGuest) ? (<span>您本次總共花費了 <span className="text-yellow-400 font-bold">💎 {packCount * packCost} 枚餅乾幣</span>。<br/>多餘的卡片已自動分解為「餅乾粉末」回饋給您！</span>) : (<span>您剛剛在模擬器中大約花費了 <span className="text-yellow-400 font-bold font-mono">NT$ {estimatedCost.toLocaleString()}</span> 的實體新台幣價值。<br/>{usedCheat ? <span className="text-red-400 font-bold mt-2 block">你作弊了對吧？！醒醒吧賭狗！</span> : <span className="mt-2 block">抽卡一時爽，荷包火葬場。適度娛樂，請勿沉迷賭博！</span>}</span>)}
                      </p>
                  </div>
                  <button onClick={onClose} className="w-full py-3 bg-slate-200 hover:bg-white text-slate-900 font-black rounded-xl transition-colors active:scale-95 text-lg">{closeButtonText}</button>
              </div>
          </div>
      );
  }

  const modalGlowClass = isAltRevealed ? "bg-slate-900 border-2 border-amber-400 shadow-[0_0_80px_rgba(245,158,11,0.3)]" : "bg-slate-800 border-2 border-transparent shadow-2xl";

  return (
    <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4 transition-colors duration-700" onClick={handleCloseModal}>
      <div className={`rounded-xl w-full max-w-5xl p-6 min-h-[600px] flex flex-col transition-all duration-700 ${modalGlowClass}`} onClick={e => e.stopPropagation()}>
        
        {/* 頂部控制列 */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 text-white border-b border-slate-700 pb-4">
            <h2 className="text-2xl font-black flex items-center gap-2"><PackageOpen className="text-yellow-400" /> {lang==='en'?'Pack Opener':'卡包商城'}</h2>
            
            <div className="flex items-center gap-3">
                {(user && !user.isAnonymous && userProfile) ? (
                    <>
                        <div className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-inner" title="目前擁有的餅乾幣數量">
                            <Gem size={18} className="text-cyan-400" />
                            <span className="font-black text-cyan-100 text-lg leading-none">{userProfile.tokens}</span>
                        </div>
                        <button onClick={handleClaimDaily} className="bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md active:scale-95 transition-all">
                            領取每日
                        </button>
                    </>
                ) : (
                    <div className="text-xs text-slate-400 font-bold bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700">訪客模式 (無法儲存圖鑑與代幣)</div>
                )}
                <button onClick={handleCloseModal} className="p-1 hover:bg-slate-700 rounded-full ml-2"><X size={24} /></button>
            </div>
        </div>

        {(user && !user.isAnonymous) && (
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 mb-6 bg-slate-800/80 p-3 rounded-xl border border-slate-600 shadow-inner">
                <div className="flex items-center gap-2 w-full md:w-auto flex-1">
                    <Gem size={20} className="text-cyan-400 shrink-0 ml-1" />
                    <input type="text" placeholder="輸入 YouTube 影片專屬兌換碼..." className="flex-1 max-w-sm bg-slate-900 text-white px-3 py-2 rounded-lg border border-slate-600 focus:border-cyan-500 outline-none uppercase font-mono text-sm shadow-inner" value={redeemCode} onChange={(e) => setRedeemCode(e.target.value)} />
                    <button onClick={handleRedeemCode} disabled={isRedeeming || !redeemCode.trim()} className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-bold text-sm transition-colors whitespace-nowrap shadow-md active:scale-95">{isRedeeming ? "連線中..." : "確認兌換"}</button>
                </div>
            </div>
        )}
        
        {/* 🌟 重新排版：把「開卡包」按鈕移走，這裡只保留「卡池選擇」與「作弊模式」 */}
        <div className="flex flex-col items-center gap-3 mb-8">
            <div className="flex flex-wrap gap-4 justify-center items-center">
              <select className="bg-slate-700 text-white border border-slate-600 rounded-lg px-6 py-2.5 outline-none font-bold shadow-sm focus:ring-2 focus:ring-blue-500 text-center" value={selectedSeries} onChange={(e) => setSelectedSeries(e.target.value)} disabled={isOpening}>
                <option value="PREMIUM_ALT" className="text-amber-400 font-black">🌟 全餅乾異圖包 (200餅乾幣)</option>
                <option value="BS13">BS13 擴充包 (50餅乾幣)</option>
                <option value="BS12">BS12 擴充包 (40餅乾幣)</option>
                <option value="BS11">BS11 擴充包 (40餅乾幣)</option>
                {availableSeries
                  .filter(s => !['BS11', 'BS12', 'BS13'].includes(s))
                  .map(s => (
                    <option key={s} value={s} disabled className="text-slate-400">
                      {s} (異圖建檔中，暫未開放)
                    </option>
                  ))}
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-slate-500 hover:text-red-400 transition-colors text-xs font-bold mt-1 select-none">
                <input type="checkbox" className="hidden peer" checked={isCheatMode} onChange={(e) => setIsCheatMode(e.target.checked)} disabled={isOpening} />
                <div className="w-4 h-4 rounded border border-slate-600 peer-checked:bg-red-500 peer-checked:border-red-500 flex items-center justify-center transition-colors">{isCheatMode && <span className="text-white text-[10px] font-black leading-none pb-[1px]">✔</span>}</div>
                {isCheatMode ? '🔥 沙盒作弊模式 (無粉末/圖鑑紀錄)' : '開啟沙盒作弊模式 (風險自負)'}
            </label>
        </div>

        {/* 中央顯示區塊 */}
        <div className="flex-1 flex flex-col items-center justify-center min-h-[400px] relative">
          
          {earnedDust > 0 && openedCards.length > 0 && !isOpening && (
              <div className="absolute top-0 z-50 animate-in slide-in-from-top-10 fade-in duration-500">
                  <div className="bg-slate-900/90 backdrop-blur-sm border-2 border-pink-400 text-pink-300 px-6 py-2.5 rounded-full font-black flex items-center gap-2 shadow-[0_0_20px_rgba(244,114,182,0.5)]">
                      <Sparkles size={20} className="text-pink-400" />
                      重複卡片分解：+{earnedDust} 粉末
                  </div>
              </div>
          )}

          {isOpening ? (
              <div className="animate-bounce">
                  <div className="w-48 h-64 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl border-4 border-yellow-400 shadow-[0_0_50px_rgba(234,179,8,0.6)] flex items-center justify-center animate-pulse relative overflow-hidden">
                      <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                      <img src={CARD_BACK_URL} className="w-full h-full object-cover rounded-lg opacity-90" alt="Pack" />
                  </div>
              </div>
          ) : openedCards.length === 0 ? (
              <div className="flex flex-col items-center animate-in fade-in zoom-in duration-300 max-w-md w-full">
                  <div className={`w-40 h-56 mb-6 rounded-2xl relative flex flex-col items-center justify-center bg-gradient-to-br border-4 border-white/10 ${currentPackInfo.color} ${currentPackInfo.glow} overflow-hidden shadow-2xl transition-all hover:scale-105 hover:-translate-y-2 cursor-pointer`} onClick={openPack}>
                      {currentPackInfo.img ? (
                          // 🌟 移除了混色與透明度，讓您的卡盒原色 100% 清晰呈現
                          <img src={currentPackInfo.img} alt={currentPackInfo.name} className="w-full h-full object-cover" />
                      ) : (
                          // 🌟 把浮水印移到這裡：只有當您「沒有設定圖片」時，才會顯示預設的文字與圖示
                          <>
                              <PackageOpen size={64} className="text-white/50 mb-2 drop-shadow-md" />
                              <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                                 <span className="text-white/80 font-black text-2xl rotate-[-15deg] drop-shadow-lg tracking-widest">{selectedSeries}</span>
                              </div>
                          </>
                      )}
                  </div>
                  
                  <h3 className="text-2xl font-black text-white mb-2 text-center drop-shadow-md">{currentPackInfo.name}</h3>
                  <p className="text-slate-400 text-sm mb-8 text-center px-4 leading-relaxed font-bold">{currentPackInfo.desc}</p>
                  
                  <button onClick={openPack} disabled={isOpening} className="w-full max-w-xs bg-gradient-to-r from-yellow-400 to-yellow-500 hover:from-yellow-300 hover:to-yellow-400 text-slate-900 py-3.5 rounded-xl font-black flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(250,204,21,0.4)] transition-all active:scale-95 text-lg">
                      <PackageOpen size={22} /> {lang==='en'?'Open Pack':'購買並開啟卡包'} 
                      {(!isCheatMode && user && !user.isAnonymous) && (
                          <span className="ml-2 bg-yellow-600 text-yellow-50 px-2 py-0.5 rounded text-sm font-black flex items-center gap-1 shadow-inner">
                              <Gem size={14}/> {packCost}
                          </span>
                      )}
                  </button>
              </div>
          ) : (
              <div className="flex flex-col items-center gap-4 md:gap-6 w-full">
                  {openedCards.length === 1 ? (
                      <div className="flex justify-center scale-125 md:scale-150 my-10 animate-in zoom-in duration-700">
                          {renderCard(openedCards[0], 0)}
                      </div>
                  ) : (
                      <>
                          <div className="flex justify-center gap-2 md:gap-6">{openedCards.slice(0, 3).map((card, index) => renderCard(card, index))}</div>
                          <div className="flex justify-center gap-2 md:gap-6">{openedCards.slice(3, 5).map((card, index) => renderCard(card, index + 3))}</div>
                      </>
                  )}
                  {/* 開完卡包後，底部加上一個「再來一包」的快捷按鈕 */}
                  <div className="mt-8 animate-in fade-in slide-in-from-bottom-5 duration-500">
                      <button onClick={openPack} className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2.5 rounded-full font-bold flex items-center gap-2 transition-transform active:scale-95 shadow-lg border border-slate-500">
                         <Repeat size={18}/> 再買一包 ({packCost} 幣)
                      </button>
                  </div>
              </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CollectionModal = ({ allCards, onClose, lang, userProfile, handleCraftCard, handleSetAvatar, user }) => {
  const [selectedSeries, setSelectedSeries] = useState("BS13");
  const [selectedCard, setSelectedCard] = useState(null); 
  const [isCrafting, setIsCrafting] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false); 
  // 🌟 新增：成就區塊的收合狀態 (預設為 false，節省版面)
  const [showAchievements, setShowAchievements] = useState(false);

  // 🌟 成就里程碑設定檔 (Config)
  const MILESTONES = useMemo(() => [
      { percent: 20, reward: 100, title: "初來乍到" },
      { percent: 40, reward: 200, title: "漸入佳境" },
      { percent: 60, reward: 300, title: "得心應手" },
      { percent: 80, reward: 400, title: "近在咫尺" },
      { percent: 90, reward: 500, title: "只欠東風" },
      { percent: 100, reward: 600, title: "超凡入聖" }
  ], []);

const availableSeries = useMemo(
    () => Array.from(new Set(allCards.filter(c => !c.series.startsWith('ST') && c.series !== 'P').map(c => c.series)))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [allCards]
  );

  const expandedSeriesCards = useMemo(() => {
      const expanded = [];
      const baseCards = allCards.filter(c => c.series === selectedSeries);
      baseCards.forEach(card => {
          expanded.push({ ...card, collectionKey: `${card.id}_NORMAL`, displayUrl: card.imageUrl, displayBadge: null, isAltSlot: false });
          if (card.altArts && card.altArts.length > 0) {
              card.altArts.forEach(alt => {
                  const altLabel = alt.label ? alt.label.toUpperCase() : 'ALT';
                  expanded.push({ ...card, collectionKey: `${card.id}_ALT_${altLabel}`, displayUrl: alt.url, displayBadge: altLabel, isAltSlot: true });
              });
          }
      });
      return expanded;
  }, [allCards, selectedSeries]);

  const collectionStats = useMemo(() => {
      if (!userProfile?.collection) return { owned: 0, total: expandedSeriesCards.length, percentage: 0 };
      let ownedUnique = 0;
      expandedSeriesCards.forEach(slot => { if ((userProfile.collection[slot.collectionKey] || 0) > 0) ownedUnique++; });
      return { owned: ownedUnique, total: expandedSeriesCards.length, percentage: expandedSeriesCards.length ? Math.floor((ownedUnique / expandedSeriesCards.length) * 100) : 0 };
  }, [expandedSeriesCards, userProfile]);

  const handleClaimMilestone = async (percent, reward) => {
      if (!user || user.isAnonymous || !db) {
          alert("請先登入註冊才能領取成就獎勵喔！");
          return;
      }
      setIsClaiming(true);
      try {
          const achievementId = `${selectedSeries}_${percent}`;
          const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
          
          await runTransaction(db, async (transaction) => {
              const docSnap = await transaction.get(profileRef);
              if (!docSnap.exists()) throw new Error("找不到玩家檔案");
              const data = docSnap.data();
              const claimed = data.claimedAchievements || [];
              
              if (claimed.includes(achievementId)) {
                  throw new Error("這項成就已經領取過囉！");
              }
              
              transaction.update(profileRef, {
                  tokens: increment(reward),
                  claimedAchievements: [...claimed, achievementId]
              });
          });
          alert(`🎉 恭喜達成【${selectedSeries} 收集進度 ${percent}%】！\n獲得 ${reward} 餅乾幣！`);
      } catch (err) {
          alert("領取失敗：" + err.message);
      } finally {
          setIsClaiming(false);
      }
  };

  const getCraftCost = (slot) => {
      if (slot.isAltSlot) {
          const b = slot.displayBadge;
          if (b === 'EXR' || b === 'GXR') return 300;
          if (b === 'SUR') return 160;
          if (b === 'SSR') return 80;
          return 60; 
      } else {
          const r = slot.rarity || 'C';
          if (r === 'UR') return 80;
          if (r === 'SR') return 40;
          if (r === 'R') return 30;
          return 20; 
      }
  };

  const renderCollectionCard = (slot) => {
      const ownedCount = userProfile?.collection?.[slot.collectionKey] || 0;
      const isOwned = ownedCount > 0;
      const isMaxed = ownedCount >= 4; 
      const cost = getCraftCost(slot);
      
      const badgeStyle = isMaxed 
          ? "absolute -top-2 -right-2 bg-gradient-to-r from-yellow-300 via-yellow-500 to-amber-600 text-white text-[10px] font-black w-6 h-6 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(234,179,8,0.8)] border-2 border-yellow-200 z-10 animate-pulse" 
          : "absolute -top-2 -right-2 bg-slate-800 text-white text-[10px] font-black w-6 h-6 rounded-full flex items-center justify-center shadow-md border-2 border-white z-10";

      const cardGlowStyle = (isOwned && slot.isAltSlot) 
          ? 'border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.5)]' 
          : (isMaxed ? 'border-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.3)]' : 'border-slate-300 shadow-md');

      return (
          <div key={slot.collectionKey} 
               onClick={() => setSelectedCard({ ...slot, cost, ownedCount, isMaxed })} 
               className="relative aspect-[3/4] flex-shrink-0 perspective-1000 group cursor-pointer hover:scale-105 transition-transform"
          >
              <div className={`w-full h-full rounded-lg overflow-hidden border-2 transition-all duration-300 ${isOwned ? cardGlowStyle : 'border-slate-200/50 opacity-40 grayscale'} bg-slate-100`}>
                  {slot.displayUrl ? (
                      <img src={slot.displayUrl} className="w-full h-full object-cover" alt={slot.name} />
                  ) : (
                      <div className={`w-full h-full p-2 flex flex-col justify-between ${getCardColorStyles(slot.color)}`}>
                          <span className="font-bold text-[10px] md:text-xs leading-tight line-clamp-3">{cName(slot, lang)}</span>
                      </div>
                  )}
                  
                  {isOwned && (<div className={badgeStyle}>{ownedCount}</div>)}
                  {isMaxed && (<div className="absolute inset-0 bg-gradient-to-tr from-yellow-400/20 to-transparent pointer-events-none"></div>)}
                  
                  {slot.isAltSlot && (
                      <div className={`absolute bottom-1 left-1 text-[9px] md:text-[10px] px-1.5 py-0.5 rounded font-black shadow-lg border ${isOwned ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white border-yellow-300' : 'bg-slate-600 text-slate-300 border-slate-400'}`}>
                          {slot.displayBadge}
                      </div>
                  )}
              </div>
              <div className="text-center mt-1.5 text-[10px] md:text-xs font-mono font-bold text-slate-500">{slot.id}</div>
          </div>
      );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/95 z-[90] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in" onClick={onClose}>
      <div className="bg-slate-50 rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden border border-slate-700 relative" onClick={e => e.stopPropagation()}>
        
        {/* 頂部標頭與進度條 */}
        <div className="bg-slate-800 p-4 md:p-6 shrink-0 border-b border-slate-700">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                    <Star className="text-yellow-400 fill-yellow-400" /> {lang==='en'?'My Collection':'我的餅乾圖鑑'}
                </h2>
                
                <div className="flex items-center gap-4">
                    <div className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-inner" title="餅乾粉末 (可用於合成卡片)">
                        <Sparkles size={16} className="text-pink-400" />
                        <span className="font-black text-pink-100 text-lg leading-none">{userProfile?.powder || 0}</span>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors bg-slate-700/50 hover:bg-slate-600 p-1.5 rounded-full"><X size={24} /></button>
                </div>
            </div>
            
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                
                {/* 🌟 優化 1：系列按鈕改為橫向隱形捲動 (去除 flex-wrap) */}
                <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 shrink-0" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {availableSeries.map(s => (
                        <button key={s} onClick={() => setSelectedSeries(s)} className={`shrink-0 px-4 py-2 rounded-lg text-sm font-bold transition-all ${selectedSeries === s ? 'bg-blue-600 text-white shadow-lg scale-105' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>{s}</button>
                    ))}
                </div>
                
                <div className="w-full md:w-64 flex flex-col gap-1.5 shrink-0">
                    <div className="flex justify-between text-xs font-bold text-slate-300">
                        <span>{lang==='en'?'Completion':'收集進度'}</span>
                        <span className="text-yellow-400">{collectionStats.owned} / {collectionStats.total} ({collectionStats.percentage}%)</span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-700 rounded-full overflow-hidden shadow-inner"><div className="h-full bg-gradient-to-r from-yellow-500 to-amber-400 transition-all duration-1000 ease-out relative" style={{ width: `${collectionStats.percentage}%` }}><div className="absolute inset-0 bg-white/20 animate-pulse"></div></div></div>
                </div>
            </div>

            {/* 🌟 優化 2：系列收集里程碑成就卡片區 (加入下拉收合功能) */}
            <div className="mt-4 border-t border-slate-700 pt-3">
                <button 
                    onClick={() => setShowAchievements(!showAchievements)}
                    className="w-full flex justify-between items-center text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider hover:text-slate-300 transition-colors cursor-pointer outline-none"
                >
                    <span className="flex items-center gap-1.5">
                        <Crown size={14} className="text-yellow-500" /> {selectedSeries} 專屬收集成就
                    </span>
                    {showAchievements ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                <div className={`transition-all duration-300 ease-in-out overflow-hidden origin-top ${showAchievements ? 'max-h-[200px] opacity-100 mt-3' : 'max-h-0 opacity-0'}`}>
                    <div className="flex gap-3 overflow-x-auto pb-2 scroll-smooth" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                        {MILESTONES.map(m => {
                            const achievementId = `${selectedSeries}_${m.percent}`;
                            const isClaimed = (userProfile?.claimedAchievements || []).includes(achievementId);
                            const canClaim = collectionStats.percentage >= m.percent && !isClaimed;
                            
                            return (
                                <div key={m.percent} className={`shrink-0 w-32 md:w-36 rounded-xl p-3 border-2 flex flex-col gap-2 transition-all duration-300 ${isClaimed ? 'bg-slate-800/50 border-emerald-500/30 opacity-70' : canClaim ? 'bg-slate-800 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.2)] hover:-translate-y-1' : 'bg-slate-800/50 border-slate-700 grayscale-[30%]'}`}>
                                    <div className="flex justify-between items-start">
                                        <span className={`text-xs font-black ${isClaimed ? 'text-emerald-500' : canClaim ? 'text-yellow-400' : 'text-slate-400'}`}>{m.title}</span>
                                        <span className={`text-[10px] font-black ${collectionStats.percentage >= m.percent ? 'text-emerald-400' : 'text-slate-500'}`}>{m.percent}%</span>
                                    </div>
                                    <div className="flex items-center gap-1 text-sm font-black text-white my-1">
                                        <Gem size={14} className={isClaimed ? "text-slate-500" : "text-cyan-400"} /> 
                                        <span className={isClaimed ? "text-slate-500 line-through" : ""}>+{m.reward}</span>
                                    </div>
                                    <button 
                                        onClick={() => handleClaimMilestone(m.percent, m.reward)}
                                        disabled={!canClaim || isClaiming}
                                        className={`w-full py-1.5 rounded-lg text-xs font-bold transition-all ${isClaimed ? 'bg-transparent text-emerald-500 border border-emerald-500/50 cursor-default' : canClaim ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-amber-950 shadow-md active:scale-95' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
                                    >
                                        {isClaimed ? '✅ 已領取' : canClaim ? '🎁 點擊領取' : '未達成'}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>

        {/* 底部卡片陣列 */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
            {expandedSeriesCards.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400"><Database size={48} className="mb-3 opacity-20" /><p>該系列目前沒有卡片資料</p></div>
            ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 md:gap-5 pb-12">
                    {expandedSeriesCards.map(renderCollectionCard)}
                </div>
            )}
        </div>

        {/* 🌟 卡片功能面板 (合成 / 設定頭像) */}
        {selectedCard && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 rounded-2xl" onClick={() => setSelectedCard(null)}>
                <div className="bg-slate-800 border-2 border-slate-600 rounded-2xl p-6 max-w-sm w-full flex flex-col items-center text-center shadow-2xl relative overflow-hidden" onClick={e => e.stopPropagation()}>
                    
                    {selectedCard.isMaxed && (<div className="absolute -top-4 -right-4 bg-gradient-to-br from-yellow-300 to-amber-600 w-16 h-16 transform rotate-45 flex items-end justify-center pb-2 shadow-lg"><Star size={12} className="text-white fill-white"/></div>)}

                    <h3 className="text-xl font-black text-white mb-4 flex items-center gap-2">卡片詳細資訊</h3>
                    
                    <div className={`w-40 h-56 mb-4 rounded-xl overflow-hidden border-4 shadow-xl relative ${selectedCard.isMaxed ? 'border-yellow-400 shadow-[0_0_30px_rgba(234,179,8,0.4)]' : 'border-slate-600'}`}>
                        {selectedCard.displayUrl ? (<img src={selectedCard.displayUrl} className="w-full h-full object-cover" alt="target" />) : (<div className={`w-full h-full p-2 flex flex-col justify-between ${getCardColorStyles(selectedCard.color)}`}></div>)}
                        {selectedCard.isAltSlot && (<div className="absolute bottom-1 left-1 text-[10px] bg-gradient-to-r from-amber-500 to-yellow-600 text-white px-1.5 py-0.5 rounded font-black border border-yellow-300">{selectedCard.displayBadge}</div>)}
                    </div>
                    
                    <div className="text-slate-300 text-sm mb-6 bg-slate-900/50 p-3 rounded-lg w-full border border-slate-700 flex flex-col gap-1">
                        <span className="text-yellow-400 font-bold text-lg">{cName(selectedCard, lang)}</span>
                        <span className="text-slate-400 font-mono text-xs">{selectedCard.id}</span>
                        <span className="mt-2 block border-t border-slate-700 pt-2">目前擁有: <span className={selectedCard.isMaxed ? 'text-yellow-400 font-black' : 'text-white font-bold'}>{selectedCard.ownedCount} / 4</span></span>
                    </div>
                    
                    <div className="flex flex-col gap-3 w-full">
                        {selectedCard.ownedCount > 0 && (
                            <button 
                                onClick={() => { handleSetAvatar(selectedCard.displayUrl); setSelectedCard(null); }} 
                                className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white py-2.5 rounded-xl font-black shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2"
                            >
                                <UserCog size={18} /> 設定為專屬大頭貼
                            </button>
                        )}

                        <div className="flex gap-3 w-full">
                            <button onClick={() => setSelectedCard(null)} disabled={isCrafting} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl font-bold transition-colors">取消關閉</button>
                            
                            {!selectedCard.isMaxed ? (
                                <button 
                                    onClick={async () => {
                                        setIsCrafting(true);
                                        const success = await handleCraftCard(selectedCard.collectionKey, selectedCard.cost);
                                        setIsCrafting(false);
                                        if(success) { alert("🎉 合成成功！卡片已加入圖鑑。"); setSelectedCard(null); }
                                    }} 
                                    disabled={isCrafting || (userProfile?.powder || 0) < selectedCard.cost} 
                                    className="flex-1 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:from-slate-700 disabled:text-slate-500 text-white py-2.5 rounded-xl font-black shadow-lg active:scale-95 transition-all flex flex-col items-center justify-center leading-none py-1"
                                >
                                    {isCrafting ? "合成中..." : (<><span className="text-xs font-normal mb-0.5">花費 {selectedCard.cost} 粉末</span><span>合成卡片</span></>)}
                                </button>
                            ) : (
                                <button disabled className="flex-1 bg-yellow-600/20 text-yellow-500/50 border border-yellow-600/30 py-2.5 rounded-xl font-black flex items-center justify-center gap-1">
                                    <Star size={16}/> 已滿編
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 🌟 核心組件：單張卡片
// ==========================================
  const CardItem = React.memo(({ card, onClick, onView, onEdit, onDelete, onIncrement, onDecrement, count = 0, compact = false, onHoverStart, onHoverMove, onHoverEnd, lang, preferredArt }) => {
  const colorClass = getCardColorStyles(card.color);
  const displayImage = preferredArt || card.imageUrl; // 🌟 決定最終顯示的圖片
  const hasAltArt = card.altArts && card.altArts.length > 0; // 🌟 檢查是否有異圖
  
  const longPressTimer = useRef(null);
  const isLongPress = useRef(false);
  const handleTouchStart = () => { isLongPress.current = false; longPressTimer.current = setTimeout(() => { isLongPress.current = true; if (navigator.vibrate) navigator.vibrate(50); onView(card); }, 500); };
  const handleTouchEnd = () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } };
  const handleTouchMove = () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } };
  const handleClick = (e) => { if (isLongPress.current) { e.preventDefault(); e.stopPropagation(); return; } if (compact) { onView(card); } else { onClick(card); } };

  return (
    <div 
        onClick={handleClick} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onTouchMove={handleTouchMove} 
        onMouseEnter={(e) => onHoverStart && onHoverStart(card, e)} onMouseMove={(e) => onHoverMove && onHoverMove(e)} onMouseLeave={() => onHoverEnd && onHoverEnd()}
        className={`relative cursor-pointer transition-all duration-200 border-2 rounded-lg shadow-sm hover:shadow-md hover:scale-[1.02] select-none overflow-hidden group ${colorClass} ${compact ? "p-2 pr-1 flex items-center justify-between text-sm min-h-[4rem]" : "p-3 flex flex-col gap-1"}`}
    >
      {/* 🌟 替換為 displayImage */}
      {displayImage && !compact && (<div className="absolute inset-0 opacity-30 pointer-events-none group-hover:opacity-40 transition-opacity"><img src={displayImage} alt="" className="w-full h-full object-cover" loading="lazy" /></div>)}
      {!compact && card.isForbidden && (<div className="absolute inset-0 bg-red-900/10 pointer-events-none z-0"></div>)}
      <div className={`relative z-10 w-full ${compact ? "flex items-center gap-3" : ""}`}>
        {compact && displayImage && (<div className="shrink-0 w-10 h-14 rounded border border-slate-300 overflow-hidden bg-white shadow-sm"><img src={displayImage} className="w-full h-full object-cover" alt="" loading="lazy" /></div>)}
        <div className={`flex-1 min-w-0 ${compact ? "" : ""}`}>
          <div className={`flex justify-between items-start ${compact ? "flex-col justify-center" : "mb-1"}`}>
            {/* 🌟 根據語言顯示名稱 */}
            <h3 className={`font-bold leading-tight ${compact ? `line-clamp-2 w-full text-sm ${card.isForbidden || card.isLimitOne ? 'text-red-700' : ''}` : "text-lg md:text-xl line-clamp-1 leading-snug"}`}>{cName(card, lang)}</h3>
            <div className={`flex items-center gap-1 ${compact ? "w-full mt-0.5" : ""}`}>
              {!compact && (<button onClick={(e) => { e.stopPropagation(); onView(card); }} className="p-1 text-current opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:bg-white/50 rounded-full transition-all"><Eye size={16} /></button>)}
              <span className={`font-mono font-black ${compact ? "text-xs text-slate-500" : "text-xs md:text-xl bg-white/80 px-2 rounded border border-current/20 shadow-sm"}`}>{card.id}</span>
            </div>
          </div>
          {!compact && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs md:text-sm opacity-90 font-semibold">
              <span className="bg-white/50 px-2 py-0.5 rounded text-current border border-current/20">{t(card.type, lang)}</span>
              {card.level && (<span className="text-[10px] md:text-xs font-bold bg-yellow-400 text-yellow-900 px-1 rounded shadow-sm">{card.level}</span>)}
              {card.rarity && card.rarity !== 'C' && (<span className={`text-[10px] md:text-xs font-bold px-1.5 rounded shadow-sm border ${getRarityStyle(card.rarity)}`}>{card.rarity}</span>)}
              {card.isFlip && (<span className="flex items-center gap-0.5 text-[10px] md:text-xs bg-slate-800 text-white px-1.5 rounded font-bold tracking-wider">FLIP</span>)}
              {card.isExtra && (<span className="text-[10px] md:text-xs uppercase tracking-wider bg-purple-200 text-purple-900 px-1 rounded border border-purple-300">EXTRA</span>)}
              {/* 🌟 翻譯屬性標籤 */}
              {card.isAncient && <span className="text-[10px] md:text-xs font-bold bg-amber-100 text-amber-800 px-1 rounded border border-amber-300">{t('上古', lang)}</span>}
              {card.isDragon && <span className="text-[10px] md:text-xs font-bold bg-red-100 text-red-800 px-1 rounded border border-red-300">{t('龍族', lang)}</span>}
              {card.isBeast && <span className="text-[10px] md:text-xs font-bold bg-stone-800 text-stone-100 px-1 rounded border border-stone-600">{t('野獸', lang)}</span>}
              {card.isSoulJam && <span className="text-[10px] md:text-xs font-bold bg-pink-100 text-pink-800 px-1 rounded border border-pink-300">{t('靈魂果醬', lang)}</span>}
              {card.isArena && <span className="text-[10px] md:text-xs font-bold bg-cyan-100 text-cyan-800 px-1 rounded border border-cyan-300">{t('競技場', lang)}</span>}
              {card.isForbidden && <span className="flex items-center gap-0.5 text-[10px] bg-red-600 text-white px-1.5 rounded font-bold"><Ban size={10}/> {t('禁止', lang)}</span>}
              {card.isLimitOne && <span className="flex items-center gap-0.5 text-[10px] bg-orange-500 text-white px-1.5 rounded font-bold"><AlertOctagon size={10}/> Limit 1</span>}
            </div>
          )}
        </div>
        {compact && (
            <div className="flex items-center gap-1 bg-white/50 rounded-lg p-1 border border-black/5 shadow-sm" onClick={e => e.stopPropagation()}>
                <button onClick={() => onDecrement && onDecrement(card)} className="w-8 h-8 flex items-center justify-center bg-red-100 text-red-700 rounded hover:bg-red-200 active:scale-95 transition-all"><Minus size={16} strokeWidth={3} /></button>
                <div className="w-8 text-center font-black text-lg text-slate-800 leading-none">{count}</div>
                <button onClick={() => onIncrement && onIncrement(card)} className="w-8 h-8 flex items-center justify-center bg-blue-100 text-blue-700 rounded hover:bg-blue-200 active:scale-95 transition-all"><Plus size={16} strokeWidth={3} /></button>
            </div>
        )}
      </div>
      {!compact && onEdit && onDelete && (<div className="absolute top-2 right-2 flex gap-1 z-20 opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={(e) => { e.stopPropagation(); onEdit(card); }} className="p-1.5 bg-blue-500 text-white rounded hover:bg-blue-600 shadow-sm"><Pencil size={14} /></button><button onClick={(e) => { e.stopPropagation(); onDelete(card); }} className="p-1.5 bg-red-500 text-white rounded hover:bg-red-600 shadow-sm"><Trash2 size={14} /></button></div>)}
      {!compact && count > 0 && (<div className="absolute -top-2 -right-2 bg-slate-800 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shadow-md border-2 border-white z-10">{count}</div>)}
      
      {/* 🌟 替換為：右下角精緻的異圖小星芒 */}
      {!compact && hasAltArt && (
        <div 
          className="absolute bottom-2 right-2 z-20 text-amber-400 drop-shadow-md animate-pulse" 
          title={lang === 'en' ? 'Has Alternate Art' : '擁有異圖版本'}
        >
          <Sparkles size={18} className="fill-amber-400" />
        </div>
      )}

    </div>
  );
});

const StatBadge = ({ icon: Icon, label, current, max, color = "blue", warningAtFull = true }) => {
  const isFull = current >= max;
  const colorStyle = isFull && warningAtFull ? "bg-red-50 text-red-600 border-red-200" : `bg-${color}-50 text-${color}-700 border-${color}-200`;
  return (<div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium border ${colorStyle}`}><Icon size={16} /><span>{label}:</span><span className={isFull ? "font-bold" : ""}>{current} / {max}</span></div>);
};

const UpdateNoticeModal = ({ config, allCards, onClose, onDismissWeek, onFilterSeries, onOpenPackShop, onViewCard, lang, preferredArts }) => {
  const featuredCards = useMemo(() => {
    if (!config?.featuredCardIds) return [];
    return config.featuredCardIds
      .map(id => allCards.find(c => c.id === id))
      .filter(Boolean);
  }, [config, allCards]);

  return (
    <div className="fixed inset-0 bg-black/80 z-[95] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200" onClick={e => e.stopPropagation()}>
        
        {/* 頂部標題區 */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-5 text-white relative shrink-0 border-b border-slate-700">
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors">
            <X size={22} />
          </button>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 text-[10px] font-black px-2.5 py-0.5 rounded-full tracking-wider uppercase shadow">
              {config.badge}
            </span>
            <span className="text-xs font-mono text-slate-400">{config.version}</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2">
            <Sparkles size={22} className="text-yellow-400 shrink-0" />
            {config.title}
          </h2>
          {config.subtitle && (
            <p className="text-xs md:text-sm text-slate-300 mt-1.5 leading-relaxed">
              {config.subtitle}
            </p>
          )}
        </div>

        {/* 中央可捲動內容區 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50">
          
          {/* 更新重點條列 */}
          {config.highlightNotes && config.highlightNotes.length > 0 && (
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <CheckCircle size={14} className="text-emerald-500" />
                {lang === 'en' ? 'Update Highlights' : '本次更新重點'}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 font-medium">
                {config.highlightNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-blue-500 font-black mt-0.5">•</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 主打卡片展示區 */}
          {featuredCards.length > 0 && (
            <div>
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Star size={14} className="text-amber-500 fill-amber-500" />
                  {lang === 'en' ? 'Featured New Cards' : '本次主打卡片 (點擊可檢視大圖)'}
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {featuredCards.map(card => {
                  const displayImg = preferredArts?.[card.id] || card.imageUrl;
                  return (
                    <div
                      key={card.id}
                      onClick={() => onViewCard(card)}
                      className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer overflow-hidden flex flex-col group"
                    >
                      <div className="relative aspect-[3/4] bg-slate-200 overflow-hidden">
                        {displayImg ? (
                          <img src={displayImg} alt={card.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className={`w-full h-full p-2 flex flex-col justify-between ${getCardColorStyles(card.color)}`}>
                            <span className="font-bold text-xs line-clamp-3">{cName(card, lang)}</span>
                          </div>
                        )}
                        {card.rarity && card.rarity !== 'C' && (
                          <span className={`absolute top-1.5 right-1.5 text-[10px] font-black px-1.5 py-0.5 rounded shadow border ${getRarityStyle(card.rarity)}`}>
                            {card.rarity}
                          </span>
                        )}
                      </div>
                      <div className="p-2 text-center">
                        <div className="font-bold text-xs text-slate-800 truncate">{cName(card, lang)}</div>
                        <div className="text-[10px] font-mono text-slate-400">{card.id}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 快捷導流按鈕 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {(config.targetSeries || config.targetSearch) && (
              <button
                onClick={onFilterSeries}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
              >
                <Search size={16} />
                {lang === 'en'
                  ? `Search ${config.targetSearch || config.targetSeries} Cards`
                  : `立即搜尋 ${config.targetSearch || config.targetSeries} 完整卡表`}
              </button>
            )}
            <button
              onClick={onOpenPackShop}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
            >
              <PackageOpen size={16} />
              {lang === 'en'
                ? `Open ${config.targetSearch || config.targetSeries || ''} Packs`
                : `前往 ${config.targetSearch || config.targetSeries || ''} 卡包商城試手氣`}
            </button>
          </div>
        </div>

        {/* 底部操作列：一週內不再顯示 / 關閉 */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
          <button
            onClick={onDismissWeek}
            className="w-full sm:w-auto text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Clock size={14} />
            {lang === 'en' ? "Don't show for 7 days" : '一週內不再自動顯示'}
          </button>
          <button
            onClick={onClose}
            className="w-full sm:w-auto bg-slate-800 hover:bg-slate-900 text-white px-6 py-2 rounded-lg text-sm font-bold transition-colors active:scale-95"
          >
            {lang === 'en' ? 'Close' : '我知道了'}
          </button>
        </div>

      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [loadingError, setLoadingError] = useState(null);
  const [allCards, setAllCards] = useState([]);
  const [deck, setDeck] = useState({ main: [], extra: [] });
  const [deckName, setDeckName] = useState("我的餅乾牌組");

  // 🌟 全域語言狀態
  const [lang, setLang] = useState('zh'); // 'zh' or 'en'
  const [showGlobalBanner, setShowGlobalBanner] = useState(true);
  
  const [preferredArts, setPreferredArts] = useState(() => {
      try { return JSON.parse(localStorage.getItem('braverse-preferred-arts') || '{}'); } catch { return {}; }
  });
  useEffect(() => { localStorage.setItem('braverse-preferred-arts', JSON.stringify(preferredArts)); }, [preferredArts]);

  const [userProfile, setUserProfile] = useState({ tokens: 0, collection: {}, lastDailyClaim: null });

  // 🌟 [新增] 即時監聽使用者的圖鑑與代幣資料
  useEffect(() => {
    if (!user || user.isAnonymous || !db) return;
    
    // 建立專屬於使用者的 profile 文件路徑
    const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
    
    const unsubscribe = onSnapshot(profileRef, (snap) => {
      if (snap.exists()) {
        setUserProfile(snap.data());
      } else {
        // 若是新註冊玩家，自動初始化玩家檔案
        setDoc(profileRef, { tokens: 0, collection: {}, lastDailyClaim: null }, { merge: true });
      }
    });
    
    return () => unsubscribe();
  }, [user, db]);
  
  const getTaipeiMonday = () => {
      const now = new Date();
      const taipeiTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Taipei' }));
      const day = taipeiTime.getDay();
      const diff = taipeiTime.getDate() - day + (day === 0 ? -6 : 1); // 星期天(0)的話往前推6天
      const monday = new Date(taipeiTime.setDate(diff));
      return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  };
  
  // 🌟 [新增 API 1] 領取每日登入獎勵 (嚴格綁定台灣時間)
  const handleClaimDaily = async () => {
    if (!user || user.isAnonymous || !db) {
        setToastMsg("請先登入註冊，才能領取每日獎勵！");
        return;
    }
    
    // 取得精準的台灣時間 YYYY-MM-DD
    const taipeiDate = new Intl.DateTimeFormat('en-CA', { 
        timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' 
    }).format(new Date());
    
    if (userProfile.lastDailyClaim === taipeiDate) {
        setToastMsg("今日已經領取過囉！請明天再來。");
        return;
    }
    
    try {
        const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
        await updateDoc(profileRef, { 
            tokens: increment(50), // 每日登入送 50 餅乾幣
            lastDailyClaim: taipeiDate 
        });
        setToastMsg("🎉 成功領取每日獎勵：獲得 50 餅乾幣！");
    } catch (err) {
        console.error("每日領取失敗:", err);
    }
  };

  // 🌟 [新增 API 2] 卡包結算與自動分解引擎 (Transaction)
 const processPackToCollection = async (pulledCards, isCheatMode) => {
    if (isCheatMode || !user || user.isAnonymous || !db) return 0; 

    const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
    
    try {
        return await runTransaction(db, async (transaction) => {
            const profileDoc = await transaction.get(profileRef);
            if (!profileDoc.exists()) throw new Error("Profile not found");
            
            const data = profileDoc.data();
            let currentCollection = data.collection || {};
            let newPowder = 0; // 🌟 變更為粉末

            pulledCards.forEach(card => {
                const versionLabel = card.isUpgraded ? `ALT_${card.pulledBadge}` : "NORMAL";
                const cardKey = `${card.id}_${versionLabel}`;
                const ownedCount = currentCollection[cardKey] || 0;
                
                if (ownedCount < 4) {
                    currentCollection[cardKey] = ownedCount + 1;
                } else {
                    // ♻️ 超過 4 張，轉換為餅乾粉末
                    if (card.isUpgraded) newPowder += 50;           
                    else if (card.pulledBadge === 'UR') newPowder += 40;
                    else if (card.pulledBadge === 'SR') newPowder += 20;
                    else if (card.pulledBadge === 'R') newPowder += 10;
                    else newPowder += 5;                            
                }
            });

            transaction.update(profileRef, {
                collection: currentCollection,
                powder: increment(newPowder) // 🌟 寫入專屬的粉末欄位
            });
            return newPowder; 
        });
    } catch (err) {
        console.error("卡包結算失敗:", err);
        return 0;
    }
  };

  // 🌟 [新增 API 2] 餅乾粉末指定合成卡片
  const handleCraftCard = async (collectionKey, cost) => {
      if (!user || user.isAnonymous || !db) return false;
      const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
      
      try {
          return await runTransaction(db, async (transaction) => {
              const profileDoc = await transaction.get(profileRef);
              if (!profileDoc.exists()) throw new Error("找不到玩家檔案");
              
              const data = profileDoc.data();
              const currentPowder = data.powder || 0;
              if (currentPowder < cost) throw new Error("餅乾粉末不足！");
              
              const currentCollection = data.collection || {};
              const owned = currentCollection[collectionKey] || 0;
              if (owned >= 4) throw new Error("此卡片已經滿 4 張囉！");

              currentCollection[collectionKey] = owned + 1;
              transaction.update(profileRef, {
                  collection: currentCollection,
                  powder: currentPowder - cost
              });
              return true;
          });
      } catch (err) {
          alert(err.message);
          return false;
      }
  };

  const handleSetAvatar = async (imageUrl) => {
      if (!user || user.isAnonymous || !db) return;
      try {
          await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main'), {
              avatar: imageUrl
          });
          alert("✨ 太酷了！專屬大頭貼設定成功！");
      } catch (e) {
          alert("頭像設定失敗：" + e.message);
      }
  };
  const [filters, setFilters] = useState({
    search: "", type: "ALL", color: "ALL", level: "ALL", series: "ALL", rarity: "ALL", levelOrRarity: "ALL",
    skills: [], 
    showExtra: false, showFlip: false, showNonFlip: false, showAncient: false, showDragon: false, showBeast: false, showSoulJam: false, showArena: false, showAltArt: false
  });

  const handleAdminCreateCode = async () => {
      const code = prompt("請輸入要建立的自訂兌換碼\n(例如: MIDAY2026，建議大寫英文與數字):");
      if (!code) return;
      const reward = prompt(`兌換碼「${code.toUpperCase()}」要送多少餅乾幣？\n(例如: 100):`);
      if (!reward || isNaN(reward)) return;
      const max = prompt("請輸入最大兌換次數限制\n(填 0 代表無限次，適合放在 YouTube 資訊欄):", "0");

      try {
          await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'redeem_codes', code.toUpperCase().trim()), {
              reward: Number(reward),
              claimedBy: [],
              isActive: true,
              maxUses: Number(max) > 0 ? Number(max) : null,
              createdAt: new Date().toISOString()
          });
          alert(`✅ 兌換碼建立成功！\n代碼：${code.toUpperCase()}\n獎勵：${reward} 餅乾幣`);
      } catch (e) {
          alert("建立失敗: " + e.message);
      }
  };
  
  const [toastMsg, setToastMsg] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false); 
  const [showDrawTestModal, setShowDrawTestModal] = useState(false); 
  const [showPackOpenerModal, setShowPackOpenerModal] = useState(false); 
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [viewingCard, setViewingCard] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [isDataLoaded, setIsDataLoaded] = useState(false); 
  const [isMobileDeckOpen, setIsMobileDeckOpen] = useState(false);
  const [isDesktopDeckOpen, setIsDesktopDeckOpen] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);
  const loadMoreRef = useRef(null);
  const hasShownWelcome = useRef(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showStorageModal, setShowStorageModal] = useState(false);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const hasCheckedUpdateNotice = useRef(false);

  // 🌟 檢查瀏覽器記憶：決定是否自動彈出更新說明頁
  useEffect(() => {
    if (!isDataLoaded || !UPDATE_NOTICE_CONFIG.enabled || hasCheckedUpdateNotice.current) return;
    hasCheckedUpdateNotice.current = true;

    try {
      const saved = localStorage.getItem('braverse-update-notice-dismiss');
      if (saved) {
        const { version, expireAt } = JSON.parse(saved);
        // 若版本號相同且尚未滿 7 天，則不自動彈出
        if (version === UPDATE_NOTICE_CONFIG.version && Date.now() < expireAt) {
          return;
        }
      }
    } catch (e) {
      console.error("讀取公告設定失敗", e);
    }
    setShowUpdateModal(true);
  }, [isDataLoaded]);

  // 🌟 寫入瀏覽器記憶：7 天內不再自動顯示此版本
  const handleDismissUpdateForWeek = () => {
    try {
      const expireAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      localStorage.setItem(
        'braverse-update-notice-dismiss',
        JSON.stringify({ version: UPDATE_NOTICE_CONFIG.version, expireAt })
      );
    } catch (e) {}
    setShowUpdateModal(false);
    setToastMsg(lang === 'en' ? 'Hidden for 7 days.' : '已設定一週內不再自動顯示，隨時可從上方按鈕重新查看。');
  };

  // 🌟 一鍵跳轉並篩選本次更新系列
  const handleJumpToUpdateSeries = () => {
    const targetSearch = UPDATE_NOTICE_CONFIG.targetSearch || "";
    const targetSeries = UPDATE_NOTICE_CONFIG.targetSeries || "ALL";

    setFilters({
      search: targetSearch,
      type: "ALL", color: "ALL", level: "ALL",
      series: targetSeries,
      rarity: "ALL", levelOrRarity: "ALL", skills: [],
      showExtra: false, showFlip: false, showNonFlip: false, showAncient: false, showDragon: false,
      showBeast: false, showSoulJam: false, showArena: false, showAltArt: false
    });
    setShowFilters(true);
    setShowUpdateModal(false);

    const label = targetSearch || UPDATE_NOTICE_CONFIG.targetSeries;
    setToastMsg(`已為您搜尋 ${label} 相關卡片！`);
  };
  const [showFilters, setShowFilters] = useState(true); 
const [viewMode, setViewMode] = useState(() => {
  if (typeof window === 'undefined') return 'image';
  const isMobileDevice = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent);
  return (window.innerWidth < 768 || isMobileDevice) ? 'image' : 'grid';
});
  const hoverPreviewRef = useRef(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  
  // 🌟 新增：用來控制延遲與追蹤最新滑鼠位置的 Ref
  const hoverTimerRef = useRef(null);
  const mousePosRef = useRef({ x: 0, y: 0 });

  const updateHoverPosition = useCallback((x, y) => {
    if (hoverPreviewRef.current) {
        let left = x + 20;
        let top = y + 20;
        if (left + 280 > window.innerWidth) left = x - 280;
        if (top + 400 > window.innerHeight) top = window.innerHeight - 420;
        hoverPreviewRef.current.style.transform = `translate(${Math.max(0, left)}px, ${Math.max(0, top)}px)`;
    }
  }, []);

  const handleHoverStart = useCallback((card, e) => {
    if (window.innerWidth >= 768) {
        // 1. 記錄初始位置
        mousePosRef.current = { x: e.clientX, y: e.clientY };
        
        // 2. 清除之前的計時器，避免錯亂
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
        
        // 3. 🌟 設定 400 毫秒的延遲顯示
        hoverTimerRef.current = setTimeout(() => {
            setHoveredCard(card);
            // 顯示時，使用「最新」的滑鼠位置
            requestAnimationFrame(() => updateHoverPosition(mousePosRef.current.x, mousePosRef.current.y));
        }, 400); 
    }
  }, [updateHoverPosition]);

  const handleHoverMove = useCallback((e) => {
    // 隨時記錄滑鼠的最新座標
    mousePosRef.current = { x: e.clientX, y: e.clientY };
    
    // 只有在「大圖已經顯示」的狀態下，才讓它跟著滑鼠移動
    if (hoveredCard) {
        updateHoverPosition(e.clientX, e.clientY);
    }
  }, [updateHoverPosition, hoveredCard]);

  const handleHoverEnd = useCallback(() => {
    // 🌟 滑鼠離開時，如果還沒到 400 毫秒，就立刻取消顯示任務！
    if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
    }
    setHoveredCard(null);
  }, []);

  const handleUpdateProfile = async (displayName) => {
      await updateProfile(user, { displayName: displayName });
      setUser({ ...user, displayName });
      setToastMsg("暱稱已更新！");
  };

  useEffect(() => {
    if (!db) {
        console.error("Firestore db has not been initialized.");
        setToastMsg("資料庫未連線，請檢查 API Key 設定");
        setIsDataLoaded(true);
        return;
    }
    if (!user) return;
    setIsDataLoaded(false);
    let q;
    try {
        q = query(collection(db, 'artifacts', appId, 'public', 'data', 'cards')); 
    } catch (e) {
        console.error("Query Creation Error:", e);
        setToastMsg("查詢語法錯誤，請聯繫管理員");
        setIsDataLoaded(true);
        return;
    }
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const cards = snapshot.docs.map(doc => doc.data());
      cards.sort((a, b) => a.id.localeCompare(b.id));
      setAllCards(cards);
      setIsDataLoaded(true);
      if (!hasShownWelcome.current) { 
          setToastMsg("🚀 卡片資料庫已完全載入！"); 
          hasShownWelcome.current = true; 
      }
    }, (error) => { 
        console.error("Firestore sync error:", error); 
        setIsDataLoaded(true);
        if (error.code === 'permission-denied') {
            setToastMsg("權限不足：無法讀取卡片資料");
        } else { 
            setToastMsg(`資料庫讀取失敗: ${error.message}`); 
        }
    });
    return () => unsubscribe();
  }, [user]);

  const [showHeader, setShowHeader] = useState(true);
  const scrollContainerRef = useRef(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('Service Worker 註冊成功', reg.scope))
        .catch(err => console.error('Service Worker 註冊失敗', err));
    }
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallPWA = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('玩家已安裝 PWA App');
        }
        setDeferredPrompt(null);
      });
    }
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const handleScroll = () => {
      const currentScrollY = container.scrollTop;
      const diff = currentScrollY - lastScrollY.current;
      if (diff > 10 && currentScrollY > 50) { setShowHeader(false); } 
      else if (diff < -10) { setShowHeader(true); }
      lastScrollY.current = currentScrollY;
    };
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  const LIMITS = { MAIN: 60, EXTRA: 6, COPY: 4, FLIP: 16 };

  const closeToast = useCallback(() => { setToastMsg(null); }, []);

  useEffect(() => { 
    document.title = "Cookierun: Braverse Deck Builder"; 
    const link = document.querySelector("link[rel*='icon']") || document.createElement('link'); 
    link.type = 'image/svg+xml'; 
    link.rel = 'icon'; 
    link.href = `data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🍪</text></svg>`; 
    document.getElementsByTagName('head')[0].appendChild(link); 
    let viewportMeta = document.querySelector('meta[name="viewport"]');
    if (!viewportMeta) {
        viewportMeta = document.createElement('meta');
        viewportMeta.name = "viewport";
        document.head.appendChild(viewportMeta);
    }
    viewportMeta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
  }, []);

  useEffect(() => { if (!document.querySelector('script[src="https://cdn.tailwindcss.com"]')) { const script = document.createElement("script"); script.src = "https://cdn.tailwindcss.com"; document.head.appendChild(script); } }, []);
  
  useEffect(() => {
    if (!auth) { setLoadingError("Firebase 設定錯誤"); return; }
    const ADMIN_EMAILS = ["kinyosampo1@gmail.com"]; 
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setLoadingError(null);
        if (!u.isAnonymous && u.email && ADMIN_EMAILS.includes(u.email)) {
            setIsAdmin(true);
            setToastMsg(`歡迎管理員：${u.displayName || u.email}`);
        } else {
            setIsAdmin(false);
        }
      } else {
        console.log("未偵測到使用者，執行匿名登入...");
        signInAnonymously(auth).catch(err => {
            console.error("匿名登入失敗", err);
            setLoadingError(`登入失敗: ${err.message}`);
        });
      }
    });
    return () => unsubscribe();
  }, []);

  const handleUserLogin = async (email, password) => { await signInWithEmailAndPassword(auth, email, password); };
  const handleUserRegister = async (email, password, displayName) => {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: displayName });
      setUser({ ...userCredential.user, displayName });
  };
  const handleLogout = async () => {
      if (confirm("確定要登出嗎？")) {
          await signOut(auth);
          setToastMsg("已登出，切換回訪客模式");
          signInAnonymously(auth).catch(e => console.error(e));
      }
  };

// 🌟 1. 載入雲端牌組時，同時載入異圖偏好 (loadedPArts)
  const handleLoadDeckFromStorage = (loadedDeckObj, newName, loadedPArts) => { 
      setDeck({ main: loadedDeckObj?.main || [], extra: loadedDeckObj?.extra || [] });
      setDeckName(newName || "我的餅乾牌組"); 
      if (loadedPArts) setPreferredArts(prev => ({...prev, ...loadedPArts})); // 🌟 覆蓋/合併異圖設定
      setToastMsg("牌組載入成功！"); 
  };

  // 🌟 2. 複製社群牌組時，繼承作者的異圖偏好
  const handleLoadDeckFromCommunity = (loadedDeckObj, newName, loadedPArts) => {
      if (deck.main.length > 0 || deck.extra.length > 0) {
          if (!confirm("確定要複製並載入這副牌組嗎？\n⚠️ 警告：目前的牌組將被清空覆蓋！")) return;
      }
      setDeck({ main: loadedDeckObj?.main || [], extra: loadedDeckObj?.extra || [] });
      setDeckName(newName || "社群牌組");
      if (loadedPArts) setPreferredArts(prev => ({...prev, ...loadedPArts})); // 🌟 繼承炫耀套牌！
      setToastMsg("✨ 社群牌組載入成功！");
      setShowCommunityModal(false);
  };

  // 🌟 3. 發布到社群時，把牌組專屬的異圖偏好 (pArts) 一起發布
  const handlePublishDeck = async (deckToPublish) => {
      try {
          const cardIds = [...(deckToPublish.m || [])];
          const cards = cardIds.map(id => allCards.find(c => c.id === id)).filter(Boolean);
          const colors = [...new Set(cards.map(c => c.color).filter(Boolean))];
          const publicData = {
              name: deckToPublish.name,
              authorId: user.uid,
              authorName: user.displayName || "匿名玩家",
              authorAvatar: userProfile?.avatar || null,
              m: deckToPublish.m,
              e: deckToPublish.e,
              colors: colors,
              likes: 0,
              commentCount: 0,
              copyCount: 0,
              coverId: deckToPublish.coverId || null,
              pArts: deckToPublish.pArts || {}, 
              createdAt: new Date().toISOString()
          };
          // 寫入社群牌組資料庫
          await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'community_decks'), publicData);
          
          // 🌟 [核心機制] 派發每週分享獎勵
          let rewardMsg = "";
          if (user && !user.isAnonymous && userProfile) {
              const currentMonday = getTaipeiMonday();
              // 檢查這週是否已經領過
              if (userProfile.lastWeeklyShare !== currentMonday) {
                  const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
                  await updateDoc(profileRef, { 
                      tokens: increment(50), // 贈送 50 餅乾幣
                      lastWeeklyShare: currentMonday // 記錄本週已領取
                  });
                  rewardMsg = "\n\n🎉 恭喜完成【每週分享任務】！已派發 50 餅乾幣獎勵至您的帳號。";
              }
          }

          alert("發布成功！大家可以在社群廣場看到你的牌組了。" + rewardMsg);
          setShowStorageModal(false);
          setShowCommunityModal(true);
      } catch (e) {
          console.error(e);
          alert("發布失敗: " + e.message);
      }
  };

  useEffect(() => {
    if (allCards.length === 0) return; 
    const params = new URLSearchParams(window.location.search);
    const shortId = params.get('s');
    if (shortId && db) {
        const loadSharedDeck = async () => {
            try {
                const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'shared_decks', shortId);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const decoded = docSnap.data();
                    if (decoded.m && decoded.e) {
                        const mainCards = [], extraCards = [];
                        decoded.m.forEach(id => { const c = allCards.find(c => c.id === id); if (c) mainCards.push(c); });
                        decoded.e.forEach(id => { const c = allCards.find(c => c.id === id); if (c) extraCards.push(c); });
                        setDeck({ main: mainCards, extra: extraCards });
                        if (decoded.n) setDeckName(decoded.n);
                        if (decoded.p) setPreferredArts(prev => ({...prev, ...decoded.p})); // 🌟 讀取短網址中的異圖
                        setToastMsg('已成功載入分享的牌組！');
                    }
                } else {
                    setToastMsg('找不到該分享的牌組，可能已被刪除');
                }
            } catch (e) {
                console.error("載入短網址失敗", e);
                setToastMsg('載入牌組時發生錯誤');
            }
        };
        loadSharedDeck();
        return;
    }
    const deckData = params.get('d');
    if (deckData) {
      try {
        const decodedString = decodeURIComponent(atob(deckData));
        const decoded = JSON.parse(decodedString);
        if (decoded.m && decoded.e) {
          const mainCards = [], extraCards = [];
          decoded.m.forEach(id => { const c = allCards.find(c => c.id === id); if (c) mainCards.push(c); });
          decoded.e.forEach(id => { const c = allCards.find(c => c.id === id); if (c) extraCards.push(c); });
          setDeck({ main: mainCards, extra: extraCards });
          if (decoded.n) setDeckName(decoded.n);
          if (decoded.p) setPreferredArts(prev => ({...prev, ...decoded.p})); // 🌟 讀取長網址中的異圖
          setToastMsg('已成功載入分享的牌組！');
        }
      } catch (e) { console.error("牌組載入失敗", e); }
    }
  }, [allCards, db]);
  
  const getCardCount = useCallback((cardId) => {
     return deck.main.filter(c => c.id === cardId).length + deck.extra.filter(c => c.id === cardId).length;
  }, [deck]);
  
  const getFlipCount = () => deck.main.filter(c => c.isFlip).length;

  const nonFlipCookieCount = useMemo(() => {
    return deck.main.filter((c) => c.type === CARD_TYPES.COOKIE && c.isFlip === false).length;
  }, [deck.main]);

  const forbiddenCount = useMemo(() => {
    return deck.main.filter(c => c.isForbidden).length + deck.extra.filter(c => c.isForbidden).length;
  }, [deck]);

  const limitOneViolation = useMemo(() => {
    const allLimitCards = [...deck.main, ...deck.extra].filter(c => c.isLimitOne);
    const counts = {};
    let violation = false;
    allLimitCards.forEach(c => {
        counts[c.id] = (counts[c.id] || 0) + 1;
        if (counts[c.id] > 1) violation = true;
    });
    return violation;
  }, [deck]);

  const addToDeck = useCallback((card) => {
    if (card.isForbidden) setToastMsg(lang==='en'?"Banned card added":"❌ 加入了禁止卡");
    const currentCount = deck.main.filter(c => c.id === card.id).length + deck.extra.filter(c => c.id === card.id).length;
    if (card.isLimitOne && currentCount >= 1) setToastMsg(lang==='en'?"Exceeded Limit 1":"⚠️ 加入了第二張限制卡");
    const isExtra = isExtraDeckCard(card);
    const targetDeckKey = isExtra ? "extra" : "main";
    const limit = isExtra ? LIMITS.EXTRA : LIMITS.MAIN;
    const current = deck[targetDeckKey];
    const flipCountCurrent = deck.main.filter(c => c.isFlip).length;
    if (isExtra && current.length >= limit) { setToastMsg(lang==='en'?"Extra Deck Full":`額外牌組已滿 (${LIMITS.EXTRA}張)`); return; }
    if (currentCount >= LIMITS.COPY) { setToastMsg(lang==='en'?`Max ${LIMITS.COPY} copies`:`同名卡片最多 ${LIMITS.COPY} 張`); return; }
    if (card.isFlip && !isExtra && flipCountCurrent >= LIMITS.FLIP) { setToastMsg(lang==='en'?`Max ${LIMITS.FLIP} FLIPs`:`Flip 卡片上限 ${LIMITS.FLIP} 張`); return; }
    setDeck((prev) => ({
      ...prev,
      [targetDeckKey]: [...prev[targetDeckKey], card].sort((a, b) => a.id.localeCompare(b.id)),
    }));
  }, [deck, lang]);

  const removeFromDeck = (card, fromExtra) => {
    const deckKey = fromExtra ? "extra" : "main";
    setDeck((prev) => {
      const newList = [...prev[deckKey]];
      const index = newList.findIndex((c) => c.id === card.id);
      if (index > -1) newList.splice(index, 1);
      return { ...prev, [deckKey]: newList };
    });
  };

  const clearDeck = () => {
    if (confirm("確定要清空所有牌組嗎？")) setDeck({ main: [], extra: [] });
  };

  const handleShareClick = () => {
    if (deck.main.length > LIMITS.MAIN) {
      if (window.confirm("主牌組張數已超過 60 張上限，確定要繼續分享/輸出嗎？")) setShowExportModal(true);
    } else {
      setShowExportModal(true);
    }
  };

  const handleSaveCard = async (cardData) => {
    if (isOffline) {
        setAllCards(prev => {
            const existingIndex = prev.findIndex(c => c.id === cardData.id);
            if (existingIndex >= 0) {
                const newCards = [...prev];
                newCards[existingIndex] = cardData;
                return newCards;
            } else {
                return [...prev, cardData].sort((a, b) => a.id.localeCompare(b.id));
            }
        });
        setShowAddModal(false);
        setEditingCard(null);
        setToastMsg("離線模式：已更新卡片 (未存入資料庫)");
        return;
    }
    if (!user || !db) return;
    if (!editingCard && allCards.some((c) => c.id === cardData.id)) {
      if (!confirm("ID 已存在，確定覆蓋？")) return;
    }
    setIsProcessing(true);
    try {
      await setDoc(doc(db, "artifacts", appId, "public", "data", "cards", cardData.id), cardData);
      setToastMsg(editingCard ? "卡片更新成功" : "卡片新增成功");
      setShowAddModal(false);
      setEditingCard(null);
    } catch (err) {
      console.error(err);
      setToastMsg("儲存失敗");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkImport = async (cardsData) => {
    if (isOffline) {
        setAllCards(prev => {
            const cardMap = new Map(prev.map(c => [c.id, c]));
            cardsData.forEach(c => {
                const existing = cardMap.get(c.id) || {};
                cardMap.set(c.id, { ...existing, ...c }); // 離線模式也使用合併
            });
            return Array.from(cardMap.values()).sort((a, b) => a.id.localeCompare(b.id));
        });
        setShowBulkModal(false);
        setToastMsg(`離線模式：已合併更新 ${cardsData.length} 張卡片`);
        return;
    }
    if (!user || !db) return;
    setIsProcessing(true);
    const batch = writeBatch(db);
    let count = 0;
    try {
      cardsData.forEach((card) => {
        if (!card.id) return; // 只要有 ID 就能更新
        const ref = doc(db, "artifacts", appId, "public", "data", "cards", card.id);
        
        // 🌟 關鍵修改：加上 { merge: true }
        // 這樣 Firebase 只會更新您提供的欄位 (例如 nameEn)，原本的圖片和技能都會安全保留！
        batch.set(ref, card, { merge: true });
        count++;
      });
      await batch.commit();
      setToastMsg(`成功更新/合併了 ${count} 張卡片！`);
      setShowBulkModal(false);
    } catch (err) {
      console.error(err);
      setToastMsg("匯入失敗，請檢查 JSON 格式或網路");
    } finally {
      setIsProcessing(false);
    }
  };

const handleExportCardData = () => {
      if (!allCards || allCards.length === 0) {
          setToastMsg("目前沒有資料可以匯出！");
          return;
      }

      // 1. 動態收集所有欄位
      const headersSet = new Set();
      allCards.forEach(card => Object.keys(card).forEach(key => headersSet.add(key)));
      const headers = Array.from(headersSet);

      // 2. 處理資料並過濾 Base64 圖片
      const csvRows = [
          headers.join(','),
          ...allCards.map(card =>
              headers.map(fieldName => {
                  let cellData = card[fieldName];

                  if (cellData === null || cellData === undefined) {
                      return '';
                  }

                  // 🛡️ 防爆機制 1：攔截主圖片的 Base64 字串
                  if (fieldName === 'imageUrl' && typeof cellData === 'string' && cellData.startsWith('data:image')) {
                      return '"[圖片資料]"';
                  }

                  // 🛡️ 防爆機制 2：攔截異圖陣列中的 Base64 字串
                  if (fieldName === 'altArts' && Array.isArray(cellData)) {
                      // 只保留標籤名稱，將落落長的圖片編碼替換掉
                      cellData = cellData.map(alt => ({
                          label: alt.label,
                          url: alt.url ? "[圖片資料]" : ""
                      }));
                  }

                  if (typeof cellData === 'object') {
                      cellData = JSON.stringify(cellData);
                  }

                  let cellString = String(cellData);

                  // 🛡️ 防爆機制 3：終極防護，如果還是有超過 3 萬字的異常欄位，強制截斷
                  if (cellString.length > 30000) {
                      cellString = cellString.substring(0, 30000) + '...[字數過長已自動截斷]';
                  }

                  // CSV 跳脫處理
                  if (cellString.includes(',') || cellString.includes('"') || cellString.includes('\n')) {
                      cellString = `"${cellString.replace(/"/g, '""')}"`;
                  }

                  return cellString;
              }).join(',')
          )
      ];

      const csvContent = '\uFEFF' + csvRows.join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `cookie_cards_full_export_${dateStr}.csv`;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
      setToastMsg("已下載完整 CSV 卡片清單！");
  };
  
  const handleDeleteCard = async (card) => {
    if (!confirm(`確定要永久刪除「${card.name}」嗎？此動作無法復原。`)) return;
    try {
      await deleteDoc(doc(db, "artifacts", appId, "public", "data", "cards", card.id));
      setToastMsg(`已刪除 ${card.name}`);
    } catch (err) {
      console.error(err);
      setToastMsg("刪除失敗");
    }
  };

  const openEditModal = (card) => {
    setEditingCard(card);
    setShowAddModal(true);
  };

  const filteredCards = useMemo(
    () =>
      allCards.filter((card) => {
        const search = filters.search.toLowerCase();
        const matchSearch =
          (card.name || "").toLowerCase().includes(search) ||
          (card.id || "").toLowerCase().includes(search) ||
          (card.nameEn || "").toLowerCase().includes(search);
        const matchType = filters.type === "ALL" || card.type === filters.type;
        const matchColor =
          filters.color === "ALL" || card.color === filters.color;
        
        const matchSeries =
          filters.series === "ALL"
            ? true
            : filters.series === "ST"
            ? (card.series || "").startsWith("ST")
            : card.series === filters.series;

        const matchLevelOrRarity = (() => {
          if (filters.levelOrRarity === "ALL") return true;
          if (Object.values(CARD_LEVELS).includes(filters.levelOrRarity)) return card.level === filters.levelOrRarity;
          if (Object.keys(CARD_RARITIES).includes(filters.levelOrRarity)) return card.rarity === filters.levelOrRarity;
          return false;
        })();

        const matchSkills = filters.skills.length === 0 || 
            filters.skills.every(skill => (card.skills || []).includes(skill));

        const matchExtra = filters.showExtra ? card.isExtra : true;
        const matchFlip = filters.showFlip ? card.isFlip : true;
        const matchNonFlip = filters.showNonFlip ? !card.isFlip : true;
        const matchAncient = filters.showAncient ? card.isAncient : true;
        const matchDragon = filters.showDragon ? card.isDragon : true;
        const matchBeast = filters.showBeast ? card.isBeast : true;
        const matchSoulJam = filters.showSoulJam ? card.isSoulJam : true;
        const matchArena = filters.showArena ? card.isArena : true; 
        const matchAltArt = filters.showAltArt ? (card.altArts && card.altArts.length > 0) : true; // 🌟 配合新版標籤物件陣列

        return (
          matchSearch &&
          matchType &&
          matchColor &&
          matchSeries &&
          matchLevelOrRarity && 
          matchSkills &&
          matchExtra &&
          matchFlip &&
          matchNonFlip &&
          matchAncient &&
          matchDragon &&
          matchBeast &&
          matchSoulJam &&
          matchArena &&
          matchAltArt // 🌟 加入回傳條件
        );
      }),
    [filters, allCards]
  );

  useEffect(() => {
    setVisibleCount(30);
  }, [filteredCards]);

  const displayedCards = useMemo(() => {
    return filteredCards.slice(0, visibleCount);
  }, [filteredCards, visibleCount]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => prev + 30);
        }
      },
      { threshold: 0.5 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [displayedCards]);

  const mainDeckNormal = useMemo(() => deck.main.filter(c => !c.isFlip), [deck.main]);
  const mainDeckFlip = useMemo(() => deck.main.filter(c => c.isFlip), [deck.main]);

  const groupedMainDeckNormal = useMemo(() => {
      const groups = groupCards(mainDeckNormal);
      return groups.sort((a, b) => {
          const wA = getDisplaySortWeight(a);
          const wB = getDisplaySortWeight(b);
          if (wA !== wB) return wA - wB;
          return a.id.localeCompare(b.id);
      });
  }, [mainDeckNormal]);

  const groupedMainDeckFlip = useMemo(() => groupCards(mainDeckFlip), [mainDeckFlip]);
  const groupedExtraDeck = useMemo(() => groupCards(deck.extra), [deck.extra]);
  
  const flipCount = getFlipCount();
  const levelStats = useMemo(() => {
    let lv1 = 0, lv2 = 0, lv3 = 0;
    deck.main.forEach(c => {
      if (c.type === CARD_TYPES.COOKIE && !c.isFlip) {
        if (c.level === CARD_LEVELS.LV1) lv1++;
        else if (c.level === CARD_LEVELS.LV2) lv2++;
        else if (c.level === CARD_LEVELS.LV3) lv3++;
      }
    });
    const total = lv1 + lv2 + lv3;
    const p1 = total ? (lv1 / total) * 100 : 0;
    const p2 = total ? (lv2 / total) * 100 : 0;
    const p3 = total ? (lv3 / total) * 100 : 0;
    
    return { lv1, lv2, lv3, total, p1, p2, p3 };
  }, [deck.main]);

  if (loadingError && !isOffline) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full border border-red-100">
          <AlertCircle size={48} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">無法連線至資料庫</h2>
          <p className="text-slate-600 mb-6 bg-red-50 p-3 rounded text-sm">{loadingError}</p>
          <div className="flex flex-col gap-3">
            <button onClick={() => window.location.reload()} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold w-full transition-colors flex items-center justify-center gap-2"><RefreshCw size={18} /> 重新整理頁面</button>
            <button onClick={() => { setIsOffline(true); setLoadingError(null); setUser({ uid: 'offline-user', isAnonymous: true }); setIsAdmin(true); }} className="bg-slate-600 hover:bg-slate-700 text-white px-6 py-2 rounded-lg font-bold w-full transition-colors flex items-center justify-center gap-2"><WifiOff size={18} /> 進入離線模擬模式</button>
          </div>
        </div>
      </div>
    );
  }

  if (!user && !isOffline)
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );

  return (
    <div className="flex w-full fixed inset-0 print:static print:h-auto print:overflow-visible print:bg-white flex-col md:flex-row bg-slate-50 overflow-hidden font-sans text-slate-900 overscroll-contain h-[100dvh]">
      {/* 🌟 全域 3D 翻牌與異圖雷射光澤樣式 */}
      <style>{`
        .perspective-1000 {
          perspective: 1000px;
        }
        .transform-style-3d {
          transform-style: preserve-3d;
        }
        .backface-hidden {
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .rotate-y-180 {
          transform: rotateY(180deg);
        }
        @keyframes holo-sweep {
          0% { transform: translateX(-150%) skewX(-25deg); }
          50%, 100% { transform: translateX(250%) skewX(-25deg); }
        }
        .animate-holo-sweep {
          animation: holo-sweep 3.2s ease-in-out infinite;
        }
      `}</style>
      {/* 🌟 電腦版懸停預覽 (Hover Preview) */}
      {hoveredCard && (
        <div
            ref={hoverPreviewRef}
            className="hidden md:block fixed top-0 left-0 z-[120] pointer-events-none will-change-transform"
            style={{ width: '260px' }}
        >
            <div className="bg-white rounded-xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-300 ease-out">
                {hoveredCard.imageUrl ? (
                    <img src={hoveredCard.imageUrl} alt={hoveredCard.name} className="w-full h-auto object-contain" />
                ) : (
                    <div className={`w-full aspect-[3/4] p-5 flex flex-col ${getCardColorStyles(hoveredCard.color)}`}>
                        <h3 className="font-black text-2xl leading-tight mb-1">{cName(hoveredCard, lang)}</h3>
                        <p className="font-mono text-sm opacity-80 mb-4 font-bold">{hoveredCard.id}</p>
                        <div className="space-y-2 text-sm font-bold flex-1">
                            <p className="flex justify-between border-b border-current/20 pb-1"><span>{lang==='en'?'Type':'種類'}</span> <span>{t(hoveredCard.type, lang)}</span></p>
                            <p className="flex justify-between border-b border-current/20 pb-1"><span>{lang==='en'?'Color':'顏色'}</span> <span>{t(hoveredCard.color, lang)}</span></p>
                            {hoveredCard.level && <p className="flex justify-between border-b border-current/20 pb-1"><span>{lang==='en'?'Level':'等級'}</span> <span>{hoveredCard.level}</span></p>}
                            <p className="flex justify-between border-b border-current/20 pb-1"><span>{lang==='en'?'Rarity':'稀有度'}</span> <span>{hoveredCard.rarity || 'C'}</span></p>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {hoveredCard.isFlip && <span className="bg-slate-800 text-white px-2 py-0.5 rounded text-[10px] font-bold">FLIP</span>}
                            {hoveredCard.isExtra && <span className="bg-purple-200 text-purple-900 px-2 py-0.5 rounded text-[10px] font-bold border border-purple-300">EXTRA</span>}
                            {hoveredCard.isForbidden && <span className="bg-red-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">{t('禁止', lang)}</span>}
                            {hoveredCard.isLimitOne && <span className="bg-orange-500 text-white px-2 py-0.5 rounded text-[10px] font-bold">{t('Limit 1', lang)}</span>}
                            {/* 預覽時也顯示技能 */}
                            {(hoveredCard.skills || []).map(skill => (
                                <span key={`hover-skill-${skill}`} className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-300">
                                    {t(skill, lang)}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
                {hoveredCard.showEffect && hoveredCard.effectText && (
                    <div className="bg-slate-50 border-t border-slate-200 p-3 text-xs text-slate-700 leading-relaxed font-sans max-h-32 overflow-y-auto">
                        <div className="font-bold text-blue-700 mb-1 flex items-center gap-1"><Languages size={12}/> Effect:</div>
                        {hoveredCard.effectText}
                    </div>
                )}
            </div>
        </div>
      )}

      {viewingCard && (
        <CardDetailModal 
            card={viewingCard} 
            onClose={() => setViewingCard(null)} 
            lang={lang} 
            preferredArt={preferredArts[viewingCard.id]} 
            onSetPreferredArt={(id, url) => setPreferredArts(prev => ({...prev, [id]: url}))}
        />
      )}
      {toastMsg && (
        <Toast message={toastMsg} onClose={closeToast} />
      )}
       
      {showAddModal && (
        <AddCardModal 
          onClose={() => { setShowAddModal(false); setEditingCard(null); }} 
          onAdd={handleSaveCard} 
          isProcessing={isProcessing} 
          initialData={editingCard} 
        />
      )}

      {showBulkModal && <BulkImportModal onClose={() => setShowBulkModal(false)} onImport={handleBulkImport} isProcessing={isProcessing} />}

      {showExportModal && <ExportModal deck={deck} allCards={allCards} onClose={() => setShowExportModal(false)} deckName={deckName} lang={lang} preferredArts={preferredArts} />}

      {showLoginModal && (
        <AuthModal 
          onClose={() => setShowLoginModal(false)} 
          onLogin={handleUserLogin} 
          onRegister={handleUserRegister}
          lang={lang}
        />
      )}
      
{showStorageModal && (
        <DeckStorageModal 
            userId={user.uid}
            currentDeck={deck}
            currentDeckName={deckName}
            allCards={allCards}
            onClose={() => setShowStorageModal(false)}
            onLoadDeck={handleLoadDeckFromStorage}
            onPublish={handlePublishDeck}
            lang={lang}
            preferredArts={preferredArts} 
            isAdmin={isAdmin} 
        />
      )}
      
      {showCommunityModal && (
        <CommunityModal 
            allCards={allCards} 
            onClose={() => setShowCommunityModal(false)} 
            onLoadDeck={handleLoadDeckFromCommunity} 
            user={user} 
            isAdmin={isAdmin}
            lang={lang}
            userProfile={userProfile}
        />
      )}

      {showDrawTestModal && <DrawTestModal deck={deck} onClose={() => setShowDrawTestModal(false)} lang={lang} />}
      
      {showPackOpenerModal && <PackOpenerModal allCards={allCards} onClose={() => setShowPackOpenerModal(false)} lang={lang} user={user} userProfile={userProfile} handleClaimDaily={handleClaimDaily} processPackToCollection={processPackToCollection} />}

      {showCollectionModal && <CollectionModal allCards={allCards} onClose={() => setShowCollectionModal(false)} lang={lang} userProfile={userProfile} handleCraftCard={handleCraftCard} handleSetAvatar={handleSetAvatar} user={user} />}

      {showProfileModal && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfileModal(false)}
          onUpdateProfile={handleUpdateProfile}
          onLogout={handleLogout}
          lang={lang}
        />
      )}
      
      {showUpdateModal && (
        <UpdateNoticeModal
          config={UPDATE_NOTICE_CONFIG}
          allCards={allCards}
          onClose={() => setShowUpdateModal(false)}
          onDismissWeek={handleDismissUpdateForWeek}
          onFilterSeries={handleJumpToUpdateSeries}
          onOpenPackShop={() => {
            setShowUpdateModal(false);
            setShowPackOpenerModal(true);
          }}
          onViewCard={setViewingCard}
          lang={lang}
          preferredArts={preferredArts}
        />
      )}

      {/* 左側：卡片清單 */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-slate-200 min-h-0 relative print:hidden">
               
        <div 
            className={`
              bg-white border-b border-slate-200 shadow-sm z-10 shrink-0 
              transition-all duration-300 ease-in-out overflow-hidden
              ${showHeader ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}
              md:max-h-none md:opacity-100 md:static md:overflow-visible
            `}
        >
             <div className="p-3 md:p-4 space-y-2 md:space-y-3">
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-2 xl:gap-4">
                    <div className="flex flex-col">
                        <h1 className="text-lg md:text-2xl font-black flex items-center gap-2 text-slate-800">
                            <Cloud className={isOffline ? "text-slate-400" : "text-blue-600"} size={24} />
                            Cookierun: Braverse Deck Builder
                        </h1>
                        <p className="text-xs md:text-sm text-slate-500 font-bold ml-1 mt-0.5 md:mt-1">
                            {lang === 'en' ? 'New Features: ' : '新功能：'}<span className="text-blue-600 font-black">{lang === 'en' ? 'Community' : 'BS13全卡表'}</span> {lang === 'en' ? ' & ' : '與 '} <span className="text-emerald-600 font-black">{lang === 'en' ? 'Mobile App' : '非FLIP按鈕'}</span>
                        </p>
                    </div>
                    
                    {/* 🌟 手機版橫向隱形捲動列（pt-3 預留空間，避免 HOT / NEW 標籤被裁切） */}
                    <div 
                        className="w-full xl:w-auto overflow-x-auto md:overflow-visible pt-3 pb-1 px-1 -mt-1 md:mt-0 md:p-0 [&::-webkit-scrollbar]:hidden"
                        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                        <div className="flex flex-nowrap md:flex-wrap items-center gap-2.5 md:gap-4 w-max md:w-auto">
                            <button 
                                onClick={() => setLang(l => l === 'zh' ? 'en' : 'zh')} 
                                className="shrink-0 whitespace-nowrap bg-slate-800 text-white px-3 py-1.5 md:px-3 md:py-2 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 shadow-md transition-all hover:bg-slate-700 active:scale-95 border border-slate-600"
                                title={lang === 'zh' ? 'Switch to English' : '切換為繁體中文'}
                            >
                                <Languages size={16} className="text-yellow-400" />
                                <span>文/A</span>
                            </button>

                            {(UPDATE_NOTICE_CONFIG.enabled || isAdmin) && (
                                <button 
                                    onClick={() => setShowUpdateModal(true)} 
                                    className="shrink-0 whitespace-nowrap bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-1.5 md:px-3 md:py-2 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95 border border-amber-300"
                                    title={lang === 'zh' ? '查看最新卡池更新說明' : 'View Latest Update'}
                                >
                                    <Sparkles size={16} className="text-amber-600" />
                                    <span>{lang === 'en' ? 'News' : '更新說明'}</span>
                                </button>
                            )}

                            {deferredPrompt && (
                                <button 
                                    onClick={handleInstallPWA} 
                                    className="shrink-0 whitespace-nowrap relative bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-500 hover:to-amber-600 text-amber-950 px-3.5 py-2 md:px-4 md:py-2.5 rounded-xl text-xs md:text-sm font-black flex items-center gap-1.5 shadow-lg shadow-yellow-500/30 transition-transform active:scale-95 border border-yellow-300"
                                >
                                    <Download size={18} className="animate-bounce" /> 
                                    <span className="tracking-wide">{lang==='en'?'Install App':'安裝 App'}</span>
                                </button>
                            )}

                            <button 
                                onClick={() => setShowCommunityModal(true)} 
                                className="shrink-0 whitespace-nowrap relative bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 md:gap-2 shadow-lg shadow-blue-500/40 transition-all hover:-translate-y-0.5 active:scale-95 border border-blue-400"
                            >
                                <Globe size={18} className="animate-pulse md:w-5 md:h-5" /> 
                                <span className="tracking-wide">{lang==='en'?'Community':'牌組廣場'}</span>
                                <span className="absolute -top-2.5 -right-2 bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full font-black animate-bounce shadow-md">HOT</span>
                            </button>

                            {user && !user.isAnonymous && (
                                <button 
                                    onClick={() => setShowCollectionModal(true)} 
                                    className="shrink-0 whitespace-nowrap relative bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white px-3.5 py-2 md:px-4 md:py-2.5 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-500/30 transition-transform active:scale-95 border border-indigo-400"
                                >
                                    <Star size={16} className="text-yellow-300 md:w-[18px] md:h-[18px]" /> 
                                    <span className="tracking-wide">{lang==='en'?'Collection':'我的圖鑑'}</span>
                                </button>
                            )}
                          
                            {user && !user.isAnonymous ? (
                                <button 
                                    onClick={() => setShowProfileModal(true)} 
                                    className="shrink-0 whitespace-nowrap flex items-center gap-2 bg-white hover:bg-slate-50 border-2 border-emerald-200 pl-1 pr-3 py-1 rounded-full text-slate-700 transition-all shadow-sm active:scale-95" 
                                    title="點擊管理會員資料與登出"
                                >
                                    <div className="w-7 h-7 md:w-8 md:h-8 rounded-full overflow-hidden border-2 border-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.5)] flex-shrink-0 bg-slate-800 flex items-center justify-center">
                                        {userProfile?.avatar ? (
                                            <img src={userProfile.avatar} alt="Avatar" className="w-full h-full object-cover scale-[1.3] object-top" />
                                        ) : (
                                            <UserCog size={16} className="text-emerald-500"/>
                                        )}
                                    </div>
                                    <div className="flex flex-col items-start leading-none py-0.5">
                                        <span className="text-xs font-bold truncate max-w-[100px]">{user.displayName || 'Set Name'}</span>
                                        <span className="text-[9px] text-emerald-600 font-black mt-0.5">Logged In</span>
                                    </div>
                                </button>
                            ) : (
                                <button 
                                    onClick={() => setShowLoginModal(true)} 
                                    className="shrink-0 whitespace-nowrap relative bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600 text-white px-3.5 py-2 md:px-4 rounded-xl text-xs md:text-sm font-bold flex items-center gap-1.5 md:gap-2 shadow-lg transition-transform active:scale-95 ring-2 ring-green-300 ring-offset-1"
                                >
                                    <UserCog size={16} className="md:w-[18px] md:h-[18px]" /> 
                                    <span className="tracking-wide">{lang==='en'?'Login':'註冊 / 登入'}</span>
                                    <span className="absolute -top-2.5 -right-2 bg-yellow-400 text-yellow-900 text-[10px] px-2 py-0.5 rounded-full font-black shadow-md border border-yellow-200">NEW</span>
                                </button>
                            )}

                            {isAdmin && (
                                <div className="shrink-0 flex gap-2 border-l-2 border-slate-200 pl-3 items-center">
                                    <button onClick={() => { setEditingCard(null); setShowAddModal(true); }} className="bg-slate-700 hover:bg-slate-800 text-white p-2 rounded-lg text-sm font-bold flex items-center gap-1 shadow transition-colors" title="新增卡片"><Plus size={18} /></button>
                                    <button onClick={() => setShowBulkModal(true)} className="bg-slate-700 hover:bg-slate-800 text-white p-2 rounded-lg text-sm font-bold flex items-center gap-1 shadow transition-colors" title="匯入卡片"><FileJson size={18} /></button>
                                    <button onClick={handleExportCardData} className="bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-lg text-sm font-bold flex items-center gap-1 shadow transition-colors" title="下載精簡版資料 (翻譯專用)">
                                        <Download size={18} />
                                    </button>
                                </div>
                            )}

                            {!isAdmin && user && user.isAnonymous && (
                                <div className="shrink-0 hidden sm:flex items-center gap-1 text-slate-400 text-xs bg-slate-100 px-2 py-1 rounded ml-1 border border-slate-200">
                                    <Lock size={12} /> {lang==='en'?'Guest':'訪客模式'}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                                
                {/* --- 篩選與搜尋 --- */}
                <div className="w-full flex flex-col gap-2">
                    <button 
      onClick={() => setShowFilters(!showFilters)} 
      className="w-full flex items-center justify-between bg-slate-100 p-2 rounded-lg text-sm font-bold text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200 shadow-sm"
  >
                        <span className="flex items-center gap-2"><Filter size={16} className="text-blue-600" /> {lang==='en'?'Filters':'搜尋與進階篩選'}</span>
                        {showFilters ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
                    </button>
                    
                    <div className={`flex flex-col gap-2 transition-all duration-300 ease-in-out overflow-hidden origin-top ${showFilters ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0'}`}>
                        <div className="relative w-full"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder={lang==='en'?'Search name or ID...':'搜尋名稱或編號...'} className="w-full pl-10 pr-4 py-1.5 md:py-2 bg-slate-100 border-none rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" value={filters.search} onChange={(e) => setFilters({...filters, search: e.target.value})} /></div>
                        <div className="flex gap-2">
                          <div className="relative flex-1"><Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} /><select className="w-full pl-10 pr-4 py-1.5 md:py-2 bg-slate-100 border-none rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer" value={filters.type} onChange={(e) => setFilters({...filters, type: e.target.value})}>{['ALL', ...Object.values(CARD_TYPES)].map(tVal => <option key={tVal} value={tVal}>{tVal === 'ALL' ? (lang==='en'?'All Types':'全部種類') : t(tVal, lang)}</option>)}</select></div>
                          <div className="relative flex-1"><Palette className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} /><select className="w-full pl-10 pr-4 py-1.5 md:py-2 bg-slate-100 border-none rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer" value={filters.color} onChange={(e) => setFilters({...filters, color: e.target.value})}>{['ALL', ...Object.values(CARD_COLORS)].map(c => <option key={c} value={c}>{c === 'ALL' ? (lang==='en'?'All Colors':'全部顏色') : t(c, lang)}</option>)}</select></div>
                        </div>
                        <div className="flex gap-2">
                          <div className="relative flex-1"><Layers className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} /><select className="w-full pl-10 pr-4 py-1.5 md:py-2 bg-slate-100 border-none rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer" value={filters.series} onChange={(e) => setFilters({...filters, series: e.target.value})}><option value="ALL">{lang==='en'?'All Series':'全部系列'}</option>{CARD_SERIES_OPTIONS.map((s) => (<option key={s} value={s}>{s}</option>))}</select></div>
                          <div className="relative flex-1"><Gem className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} /><select className="w-full pl-10 pr-4 py-1.5 md:py-2 bg-slate-100 border-none rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer" value={filters.levelOrRarity} onChange={(e) => setFilters({...filters, levelOrRarity: e.target.value})}><option value="ALL">{lang==='en'?'All Level/Rarity':'全部等級/稀有度'}</option><optgroup label={lang==='en'?'Levels':'等級 (Levels)'}>{Object.values(CARD_LEVELS).map((l) => (<option key={l} value={l}>{l}</option>))}</optgroup><optgroup label={lang==='en'?'Rarities':'稀有度 (Rarities)'}>{Object.entries(CARD_RARITIES).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}</optgroup></select></div>
                        </div>

                        {/* 🌟 方案二實作：橫向滑動的技能標籤列 */}
                        <div className="w-full overflow-x-auto pb-2 mt-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                            <div className="flex gap-2 w-max px-1">
                                {COOKIE_SKILLS.map(skill => {
                                    const isSelected = filters.skills.includes(skill);
                                    return (
                                        <button
                                            key={`filter-${skill}`}
                                            onClick={() => {
                                                setFilters(prev => ({
                                                    ...prev,
                                                    skills: isSelected 
                                                        ? prev.skills.filter(s => s !== skill)
                                                        : [...prev.skills, skill]
                                                }))
                                            }}
                                            className={`px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs md:text-sm font-bold whitespace-nowrap transition-all shadow-sm flex items-center gap-1.5 ${
                                                isSelected 
                                                ? 'bg-amber-100 text-amber-800 border-2 border-amber-400' 
                                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            {isSelected ? <CheckCircle size={14} className="text-amber-600" /> : <Zap size={14} className="text-slate-400" />}
                                            {t(skill, lang)}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

{/* 🌟 特殊屬性篩選列：橫向滑動容器 */}
                        <div className="w-full overflow-x-auto pb-2 mt-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                            <div className="flex gap-3 w-max px-1 select-none items-center">
                                
                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showExtra} onChange={(e) => setFilters({ ...filters, showExtra: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm uppercase tracking-wider bg-purple-100 text-purple-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-purple-300 peer-checked:bg-purple-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-purple-400 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Zap size={16} className="w-3 h-3 md:w-4 md:h-4" /> EXTRA
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showFlip} onChange={(e) => setFilters({ ...filters, showFlip: e.target.checked, showNonFlip: false })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-slate-200 text-slate-700 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-slate-300 peer-checked:bg-slate-800 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-slate-500 opacity-70 peer-checked:opacity-100 font-bold tracking-wider shadow-sm transition-all">
                                      <RotateCw size={16} className="w-3 h-3 md:w-4 md:h-4" /> FLIP
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input
                                      type="checkbox"
                                      className="hidden peer"
                                      checked={filters.showNonFlip}
                                      onChange={(e) => setFilters({ ...filters, showNonFlip: e.target.checked, showFlip: false })}
                                    />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-teal-100 text-teal-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-teal-300 peer-checked:bg-teal-700 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-teal-500 opacity-70 peer-checked:opacity-100 font-bold tracking-wider shadow-sm transition-all">
                                      <Ban size={16} className="w-3 h-3 md:w-4 md:h-4" /> {lang === 'en' ? 'Non-FLIP' : '非 FLIP'}
                                    </span>
                                </label>

                                {/* 分隔線 */}
                                <div className="h-5 w-px bg-slate-300 mx-0.5 shrink-0"></div>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showAncient} onChange={(e) => setFilters({ ...filters, showAncient: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-amber-100 text-amber-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-amber-300 peer-checked:bg-amber-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-amber-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Crown size={16} className="w-3 h-3 md:w-4 md:h-4" /> {t('上古', lang)}
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showDragon} onChange={(e) => setFilters({ ...filters, showDragon: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-red-100 text-red-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-red-300 peer-checked:bg-red-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-red-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Flame size={16} className="w-3 h-3 md:w-4 md:h-4" /> {t('龍族', lang)}
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showBeast} onChange={(e) => setFilters({ ...filters, showBeast: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-stone-200 text-stone-800 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-stone-300 peer-checked:bg-stone-700 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-stone-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <PawPrint size={16} className="w-3 h-3 md:w-4 md:h-4" /> {t('野獸', lang)}
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showSoulJam} onChange={(e) => setFilters({ ...filters, showSoulJam: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-pink-100 text-pink-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-pink-300 peer-checked:bg-pink-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-pink-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Sparkles size={16} className="w-3 h-3 md:w-4 md:h-4" /> {t('靈魂果醬', lang)}
                                    </span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showArena} onChange={(e) => setFilters({ ...filters, showArena: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-cyan-100 text-cyan-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-cyan-300 peer-checked:bg-cyan-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-cyan-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Swords size={16} className="w-3 h-3 md:w-4 md:h-4" /> {t('競技場', lang)}
                                    </span>
                                </label>

                                {/* 🌟 新增：異圖專屬篩選按鈕 */}
                                <div className="h-5 w-px bg-slate-300 mx-0.5 shrink-0"></div>
                                <label className="flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0">
                                    <input type="checkbox" className="hidden peer" checked={filters.showAltArt} onChange={(e) => setFilters({ ...filters, showAltArt: e.target.checked })} />
                                    <span className="flex items-center gap-1.5 text-xs md:text-sm bg-indigo-100 text-indigo-900 px-3 py-1.5 md:px-4 md:py-2 rounded-lg border border-indigo-300 peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:ring-2 peer-checked:ring-indigo-500 opacity-70 peer-checked:opacity-100 font-bold shadow-sm transition-all">
                                      <Sparkles size={16} className="w-3 h-3 md:w-4 md:h-4" /> {lang === 'en' ? 'Alt Art' : '異圖版本'}
                                    </span>
                                </label>
                                
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
{/* 左側卡片列表容器 */}
        <div 
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto p-3 md:p-4 bg-slate-50 overscroll-contain flex flex-col" 
            style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* 🌟 視圖切換與數量統計列 */}
          <div className="flex justify-between items-center mb-3 shrink-0">
             <div className="text-xs font-bold text-slate-500">
                {lang === 'en' ? `Showing ${filteredCards.length} cards` : `共找到 ${filteredCards.length} 張卡片`}
             </div>
             <div className="flex bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden p-0.5 gap-0.5">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'}`}
                  title={lang === 'en' ? 'Card Grid' : '卡片網格'}
                >
                  <LayoutGrid size={16} />
                </button>
                {/* 🌟 新增：第二順位「純圖片清單模式」 */}
                <button
                  onClick={() => setViewMode('image')}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'image' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'}`}
                  title={lang === 'en' ? 'Image Only' : '純圖片模式'}
                >
                  <ImageIcon size={16} />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'}`}
                  title={lang === 'en' ? 'Compact List' : '精簡列表'}
                >
                  <List size={16} />
                </button>
             </div>
          </div>

          {!isDataLoaded ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
               <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
               <p className="font-bold text-sm">正在從雲端載入卡片資料...</p>
            </div>
          ) : (
             <div
                className={
                  viewMode === 'grid'
                    ? "grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3 pb-20"
                    : viewMode === 'image'
                    ? "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 gap-2 md:gap-3 pb-20"
                    : "flex flex-col gap-2 pb-20"
                }
             >
                {displayedCards.map(card => {
                  const displayImg = preferredArts[card.id] || card.imageUrl;
                  const count = getCardCount(card.id);

                  // 1. 卡片網格模式
                  if (viewMode === 'grid') {
                    return (
                      <CardItem 
                        key={card.id} 
                        card={card} 
                        onClick={addToDeck} 
                        onView={setViewingCard} 
                        count={count}
                        onEdit={isAdmin ? openEditModal : null}
                        onDelete={isAdmin ? handleDeleteCard : null}
                        onHoverStart={handleHoverStart}
                        onHoverMove={handleHoverMove}
                        onHoverEnd={handleHoverEnd}
                        lang={lang}
                        preferredArt={preferredArts[card.id]}
                      />
                    );
                  }

                  // 2. 🌟 純圖片清單模式 (無任何屬性標籤，手機 3 列)
                  if (viewMode === 'image') {
                    return (
                      <div
                        key={card.id}
                        onClick={() => setViewingCard(card)}
                        onMouseEnter={(e) => handleHoverStart(card, e)}
                        onMouseMove={handleHoverMove}
                        onMouseLeave={handleHoverEnd}
                        className="relative aspect-[3/4] rounded-lg overflow-hidden bg-slate-200 border border-slate-300 shadow-sm hover:shadow-md cursor-pointer group select-none"
                      >
                        {displayImg ? (
                          <img
                            src={displayImg}
                            alt={card.name}
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className={`w-full h-full p-2 flex flex-col justify-between ${getCardColorStyles(card.color)}`}>
                            <span className="font-bold text-xs leading-tight line-clamp-3">{cName(card, lang)}</span>
                            <span className="font-mono text-[10px] opacity-70">{card.id}</span>
                          </div>
                        )}

                        {/* 已加入牌組的張數提示（僅在 > 0 時顯示） */}
                        {count > 0 && (
                          <div className="absolute top-1 right-1 bg-slate-900/90 text-white text-xs font-black w-6 h-6 rounded-full flex items-center justify-center shadow-md border-2 border-white z-10 pointer-events-none">
                            {count}
                          </div>
                        )}

                        {/* 右下角 [+] 快速加入牌組按鈕 */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            addToDeck(card);
                          }}
                          className="absolute bottom-1.5 right-1.5 w-7 h-7 md:w-8 md:h-8 flex items-center justify-center bg-blue-600/90 hover:bg-blue-500 text-white rounded-full shadow-lg border border-white/80 active:scale-90 transition-all z-20"
                          title={lang === 'en' ? 'Add to Deck' : '加入牌組'}
                        >
                          <Plus size={16} strokeWidth={3} />
                        </button>
                      </div>
                    );
                  }

                  // 3. 精簡列表模式
                  return (
                      <div key={card.id} className={`flex items-center justify-between p-2 bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md transition-shadow group ${card.isForbidden ? 'bg-red-50' : ''}`}>
                          <div className="flex items-center gap-3 overflow-hidden cursor-pointer flex-1" onClick={() => setViewingCard(card)}>
                              <div className="w-10 h-14 bg-slate-200 rounded overflow-hidden shrink-0 border border-slate-300 relative">
                                  {displayImg ? <img src={displayImg} className="w-full h-full object-cover" alt="" loading="lazy" /> : <div className={`w-full h-full ${getCardColorStyles(card.color)}`}></div>}
                              </div>
                              <div className="flex flex-col truncate">
                                  <span className={`font-bold text-slate-800 text-sm md:text-base truncate ${card.isForbidden || card.isLimitOne ? 'text-red-700' : ''}`} title={lang === 'en' ? card.nameEn : card.name}>
                                      {cName(card, lang)}
                                      {(card.altArts && card.altArts.length > 0) && <span className="ml-1.5 text-[9px] bg-gradient-to-r from-indigo-500 to-purple-500 text-white px-1 py-0.5 rounded font-bold relative -top-0.5 shadow-sm border border-indigo-400">ALT</span>}
                                  </span>
                                  <div className="flex items-center gap-1.5 text-[10px] md:text-xs text-slate-500 mt-0.5">
                                      <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">{t(card.type, lang)}</span>
                                      {card.level && <span className="text-yellow-800 bg-yellow-100 px-1.5 py-0.5 rounded font-bold">{card.level}</span>}
                                      <span className="font-mono text-slate-400 opacity-70 ml-1">{card.id}</span>
                                      {card.isLimitOne && <span className="text-orange-500 font-bold ml-1">Limit 1</span>}
                                  </div>
                              </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-2 border-l border-slate-100 pl-2">
                              {count > 0 && <span className="bg-slate-800 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-inner">{count}</span>}
                              <button onClick={(e) => { e.stopPropagation(); addToDeck(card); }} className="w-8 h-8 flex items-center justify-center bg-blue-50 text-blue-600 rounded-full hover:bg-blue-100 transition-colors active:scale-95 border border-blue-100"><Plus size={18} strokeWidth={3}/></button>
                          </div>
                      </div>
                  );
                })}
                
                <div ref={loadMoreRef} className="col-span-full h-10 flex items-center justify-center text-slate-400 text-sm mt-4">
                    {displayedCards.length < filteredCards.length ? "載入更多..." : "已顯示所有卡片"}
                </div>
             </div>
          )}
        </div>

        {/* Footer 區域 */}
        <div className="bg-white border-t border-slate-200 text-xs text-slate-500 p-2 md:p-3 shrink-0">
          {/* 手機版佈局 */}
          <div className="md:hidden flex flex-col gap-1">
              <div className="flex items-center justify-center gap-6">
                  <a href="https://www.youtube.com/@%E6%A8%82%E5%A4%9A%E7%B6%A0" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-red-600 transition-colors font-bold">
                      <Youtube size={14} /> YouTube
                  </a>
                  <a href="https://www.facebook.com/midaylovesworld/" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-blue-600 transition-colors font-bold">
                      <Facebook size={14} /> 樂多綠Facebook
                  </a>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 mt-0.5">
                  <div className="flex items-center gap-2 overflow-hidden text-[10px] sm:text-xs">
                      <a href="https://www.facebook.com/groups/CookieRunBraverseTW" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-blue-600 transition-colors font-bold whitespace-nowrap shrink-0">
                          <ExternalLink size={12} /> 薑餅人對戰卡牌/台灣
                      </a>
                      <span className="text-slate-300">|</span>
                      <span className="truncate text-slate-400">製作者：樂多綠Gamecaster</span>
                  </div>
                  {user && !user.isAnonymous ? (
                    <>
                    <button 
                        onClick={() => setShowProfileModal(true)} 
                        className="flex items-center gap-1 p-1 text-slate-500 hover:text-blue-500 transition-colors shrink-0 cursor-pointer" 
                        title="點擊修改暱稱"
                    >
                        <div className="flex flex-col items-start leading-none">
                            <span className="text-[10px] font-bold truncate max-w-[80px]">{user.displayName || '設定暱稱'}</span>
                            <span className="text-[8px] opacity-50">已登入</span>
                        </div>
                        <UserCog size={14}/>
                    </button>
                    <button onClick={handleLogout} className="p-1 text-slate-400 hover:text-red-500 transition-colors shrink-0" title="登出">
                        <LogOut size={14}/>
                    </button>
                    </>
                  ) : (
                    <button onClick={() => setShowLoginModal(true)} className="flex items-center gap-1 p-1 text-blue-600 hover:text-blue-800 transition-colors shrink-0 font-bold" title="登入/註冊">
                        <span className="text-[10px]">{lang==='en'?'Login':'登入/註冊'}</span>
                        <UserCog size={14}/>
                    </button>
                  )}
              </div>
          </div>

          <div className="hidden md:flex flex-row justify-between items-center gap-4">
              <span className="font-bold">製作者：樂多綠Gamecaster</span>
              <div className="flex gap-4">
                  <a href="https://www.youtube.com/@%E6%A8%82%E5%A4%9A%E7%B6%A0" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-red-600 transition-colors font-bold">
                      <Youtube size={14} /> YouTube
                  </a>
                  <a href="https://www.facebook.com/midaylovesworld/" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-blue-600 transition-colors font-bold">
                      <Facebook size={14} /> 樂多綠Facebook
                  </a>
                  <a href="https://www.facebook.com/groups/CookieRunBraverseTW" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-blue-600 transition-colors font-bold">
                      <ExternalLink size={14} /> 薑餅人對戰卡牌/台灣
                  </a>
              </div>
              <div className="flex justify-end">
                {user && !user.isAnonymous ? (
                    <>
                    <button 
                        onClick={() => setShowProfileModal(true)} 
                        className="flex items-center gap-1 p-1 text-slate-500 hover:text-blue-500 transition-colors shrink-0 cursor-pointer" 
                        title="點擊修改暱稱"
                    >
                        <div className="flex flex-col items-start leading-none">
                            <span className="text-[10px] font-bold truncate max-w-[80px]">{user.displayName || '設定暱稱'}</span>
                            <span className="text-[8px] opacity-50">已登入</span>
                        </div>
                        <UserCog size={14}/>
                    </button>
                    <button onClick={handleLogout} className="p-1 text-slate-400 hover:text-red-500 transition-colors shrink-0" title="登出">
                        <LogOut size={14}/>
                    </button>
                    </>
                  ) : (
                    <button onClick={() => setShowLoginModal(true)} className="flex items-center gap-1 p-1 text-blue-600 hover:text-blue-800 transition-colors shrink-0 font-bold" title="登入/註冊">
                        <span className="text-[10px]">{lang==='en'?'Login':'登入/註冊'}</span>
                        <UserCog size={14}/>
                    </button>
                  )}
              </div>
          </div>
        </div>
      </div>

      {/* 手機版：懸浮按鈕 (FAB) 開啟牌組清單 */}
      <button className="print:hidden md:hidden fixed bottom-6 right-6 z-40 bg-blue-600 text-white p-4 rounded-full shadow-lg flex items-center justify-center gap-2 hover:bg-blue-700 transition-all hover:scale-105 active:scale-95 ring-2 ring-white" onClick={() => setIsMobileDeckOpen(true)}>
        <Layers size={24} />
        <span className="font-bold text-lg">{deck.main.length}</span>
      </button>

      {/* 手機版：側邊欄遮罩 */}
      {isMobileDeckOpen && (
        <div 
            className="md:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileDeckOpen(false)}
        />
      )}

      {/* 右側：牌組清單 */}
      <div className={`print:hidden
          bg-white shadow-2xl z-50 flex flex-col border-l border-slate-300
          fixed inset-y-0 right-0 transition-all duration-300 ease-in-out
          w-[85vw] max-w-sm 
          ${isMobileDeckOpen ? 'translate-x-0' : 'translate-x-full'}
          
          md:relative md:w-80 lg:w-96 md:h-auto md:shadow-none md:translate-x-0
          ${isDesktopDeckOpen ? 'md:mr-0' : 'md:-mr-80 lg:-mr-96'}
      `}>
        
        {/* 🌟 電腦版專用的側邊收合按鈕 (已修正定位) */}
        <button 
            onClick={() => setIsDesktopDeckOpen(!isDesktopDeckOpen)}
            className="hidden md:flex absolute -left-8 top-1/2 -translate-y-1/2 bg-slate-800 text-white w-8 h-16 rounded-l-xl items-center justify-center shadow-md hover:bg-blue-600 transition-colors z-50"
            title={isDesktopDeckOpen ? "收起牌組面板" : "展開牌組面板"}
        >
            {isDesktopDeckOpen ? <ChevronRight size={24} /> : <ChevronLeft size={24} />}
        </button>

        <div className="p-4 bg-slate-800 text-white border-b border-slate-700 shrink-0">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold flex items-center gap-2 flex-1"><Box size={20} className="text-blue-400"/> {lang==='en'?'My Deck':'目前牌組'}</h2>
            <div className="flex gap-2">
              <button onClick={handleShareClick} className="bg-blue-600 hover:bg-blue-500 text-white p-1.5 rounded transition-colors" title="分享/輸出"><Share2 size={18} /></button>
              
              <button 
                onClick={() => {
                    if (user && !user.isAnonymous) {
                        setShowStorageModal(true);
                    } else {
                        if (confirm(lang==='en'?"Login required. Go to login?":"儲存牌組功能僅限註冊會員使用。\n是否前往登入/註冊？")) {
                            setShowLoginModal(true);
                        }
                    }
                }}
                className={`px-2 py-1.5 rounded transition-colors text-sm font-bold flex items-center gap-1 ${
                    user && !user.isAnonymous 
                    ? "bg-green-600 hover:bg-green-500 text-white" 
                    : "bg-slate-700 text-slate-500 hover:bg-slate-600 hover:text-slate-300"
                }`}
                title={user && !user.isAnonymous ? "儲存/讀取我的牌組" : "登入以使用雲端儲存功能"}
              >
                <Save size={14} />
              </button>

              <button onClick={clearDeck} className="bg-red-600 hover:bg-red-500 text-white px-2 py-1.5 rounded transition-colors text-sm font-bold flex items-center gap-1">
                <Trash2 size={14} />
              </button>
              <button onClick={() => setIsMobileDeckOpen(false)} className="md:hidden bg-slate-700 hover:bg-slate-600 text-white p-1.5 rounded transition-colors ml-2">
                <X size={18} />
              </button>
            </div>
          </div>
          <input
            type="text"
            value={deckName}
            onChange={(e) => setDeckName(e.target.value)}
            className="bg-transparent text-lg font-bold text-white border-b border-white/20 focus:border-white outline-none w-full placeholder-slate-400 mb-2"
            placeholder={lang==='en'?'Deck Name...':'命名你的牌組...'}
          />
          <div className="flex flex-wrap gap-2">
            <StatBadge icon={Layers} label={lang==='en'?'Main':'主牌組'} current={deck.main.length} max={LIMITS.MAIN} color="blue" warningAtFull={false} />
            <StatBadge icon={Zap} label={lang==='en'?'Extra':'額外'} current={deck.extra.length} max={LIMITS.EXTRA} color="purple" />
            <StatBadge icon={RotateCw} label="Flip" current={flipCount} max={LIMITS.FLIP} color="orange" />
          </div>
          
          <div className="mt-4 w-full bg-slate-900/50 p-2.5 rounded-lg border border-slate-600/50 shadow-inner">
             <div className="flex justify-between items-center text-[10px] text-slate-300 mb-2 font-bold tracking-wider uppercase">
                <span className="flex items-center gap-1.5 text-white">
                  <Cookie size={12}/> Cookie Levels
                </span>
                <span className="opacity-60 bg-slate-800 px-1.5 py-0.5 rounded text-[9px]">
                  Total: {levelStats.total}
                </span>
             </div>
             
             <div className="flex h-2 w-full rounded-full overflow-hidden bg-slate-800 shadow-inner ring-1 ring-white/10">
                <div style={{ width: `${levelStats.p1}%` }} className="bg-yellow-400 h-full"></div>
                <div style={{ width: `${levelStats.p2}%` }} className="bg-orange-500 h-full"></div>
                <div style={{ width: `${levelStats.p3}%` }} className="bg-red-600 h-full"></div>
             </div>

             <div className="flex justify-between text-[10px] mt-1.5 font-mono font-bold leading-none text-slate-400">
                <div className="flex items-center gap-1.5">
                   <div className="w-1.5 h-1.5 rounded-full bg-yellow-400"></div> 
                   L1: <span className="text-white">{levelStats.lv1}</span>
                </div>
                <div className="flex items-center gap-1.5">
                   <div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div> 
                   L2: <span className="text-white">{levelStats.lv2}</span>
                </div>
                <div className="flex items-center gap-1.5">
                   <div className="w-1.5 h-1.5 rounded-full bg-red-600"></div> 
                   L3: <span className="text-white">{levelStats.lv3}</span>
                </div>
             </div>
          </div>
        </div>
        
        <div className="p-2 bg-slate-700 border-b border-slate-600">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-2 flex items-center gap-1">
                <UserCog size={12} /> {lang==='en'?'Test Toolkit':'測試工具箱'}
            </div>
            <div className="grid grid-cols-2 gap-2">
                <button 
                    onClick={() => setShowDrawTestModal(true)}
                    className="bg-slate-600 hover:bg-blue-600 text-white py-2 rounded-lg text-xs font-bold flex flex-col items-center gap-1 transition-colors"
                >
                    <Dices size={16} /> 
                    <span>{lang==='en'?'Draw Test':'手牌測試'}</span>
                    <span className="text-[10px] opacity-75 font-normal">First Draw</span>
                </button>
<button 
                    onClick={() => setShowPackOpenerModal(true)}
                    className="relative bg-gradient-to-b from-orange-400 to-orange-600 hover:from-orange-500 hover:to-orange-700 text-white py-2 rounded-lg text-xs font-bold flex flex-col items-center gap-1 transition-transform active:scale-95 shadow-lg shadow-orange-500/40 border border-orange-400"
                >
                    {/* 🌟 右上角的 NEW 動態提示標籤 */}
                    <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-black animate-pulse shadow-md border border-red-300">
                        NEW
                    </span>
                    
                    <PackageOpen size={16} className="text-orange-100" /> 
                    <span className="tracking-wider">{lang==='en'?'Pack Opener':'卡包商城'}</span>
                    <span className="text-[10px] text-orange-200 font-normal">Pack Opener</span>
                </button>
            </div>
        </div>

{isAdmin && (
            <div className="p-2 bg-slate-800 border-b border-slate-700">
                <div className="text-xs font-bold text-yellow-500 uppercase tracking-widest mb-2 px-2 flex items-center gap-1">
                    <UserCog size={12} /> 管理員操作
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <button 
                        onClick={handleAdminCreateCode}
                        className="col-span-2 bg-slate-700 hover:bg-yellow-600 text-yellow-400 hover:text-white py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-yellow-600/50 shadow-sm active:scale-95"
                    >
                        <Plus size={14} /> 
                        <span>發行新兌換碼 (發送餅乾幣)</span>
                    </button>
                </div>
            </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-6 bg-slate-50 overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
          
          <section className="bg-white rounded-lg border border-blue-200 overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="bg-blue-50 px-3 py-2 border-b border-blue-100 flex justify-between items-center">
               <h3 className="text-xs font-bold text-blue-800 uppercase tracking-wider flex items-center gap-2"><Layers size={14} /> {lang==='en'?'Main Deck':'主要牌組 (一般)'} ({mainDeckNormal.length})</h3>
            </div>
            <div className={`p-2 space-y-2 min-h-[60px] ${deck.main.length > 60 ? "bg-red-50/50" : ""}`}>
              {groupedMainDeckNormal.length === 0 ? 
                <div className="h-full border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 text-sm py-4"><Layers size={24} className="mb-1 opacity-50"/></div> : 
                groupedMainDeckNormal.map(group => (
                  <CardItem 
                    key={`main-group-${group.id}`} 
                    card={group} 
                    compact={true} 
                    count={group.stackCount} 
                    onIncrement={() => addToDeck(group)}
                    onDecrement={() => removeFromDeck(group, false)}
                    onView={setViewingCard} 
                    onHoverStart={handleHoverStart}
                    onHoverMove={handleHoverMove}
                    onHoverEnd={handleHoverEnd}
                    lang={lang}
                    preferredArt={preferredArts[group.id]}
                  />
                ))
              }
            </div>
          </section>

          <section className="bg-white rounded-lg border border-slate-300 overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
               <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2"><RotateCw size={14} /> FLIP ({mainDeckFlip.length} / {LIMITS.FLIP})</h3>
            </div>
            <div className="p-2 space-y-2 min-h-[60px]">
                 {groupedMainDeckFlip.length === 0 ? 
                   <div className="h-full border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center text-slate-400 text-xs py-4"></div> : 
                   groupedMainDeckFlip.map(group => (
                     <CardItem 
                       key={`flip-group-${group.id}`} 
                       card={group} 
                       compact={true} 
                       count={group.stackCount} 
                       onIncrement={() => addToDeck(group)}
                       onDecrement={() => removeFromDeck(group, false)} 
                       onView={setViewingCard} 
                       onHoverStart={handleHoverStart}
                       onHoverMove={handleHoverMove}
                       onHoverEnd={handleHoverEnd}
                       lang={lang}
                       preferredArt={preferredArts[group.id]}
                     />
                   ))
                 }
            </div>
          </section>

          <section className="bg-white rounded-lg border border-purple-200 overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="bg-purple-50 px-3 py-2 border-b border-purple-100 flex justify-between items-center">
               <h3 className="text-xs font-bold text-purple-800 uppercase tracking-wider flex items-center gap-2"><Zap size={14} /> {lang==='en'?'Extra Deck':'額外牌組'} ({deck.extra.length} / {LIMITS.EXTRA})</h3>
            </div>
            <div className="p-2 space-y-2 min-h-[60px]">
                 {groupedExtraDeck.length === 0 ? 
                   <div className="h-full border-2 border-dashed border-purple-200/50 rounded-lg flex items-center justify-center text-purple-400 text-xs py-4"></div> : 
                   groupedExtraDeck.map(group => (
                     <CardItem 
                       key={`extra-group-${group.id}`} 
                       card={group} 
                       compact={true} 
                       count={group.stackCount} 
                       onIncrement={() => addToDeck(group)}
                       onDecrement={() => removeFromDeck(group, true)} 
                       onView={setViewingCard} 
                       onHoverStart={handleHoverStart}
                       onHoverMove={handleHoverMove}
                       onHoverEnd={handleHoverEnd}
                       lang={lang}
                       preferredArt={preferredArts[group.id]}
                     />
                   ))
                 }
            </div>
          </section>

          <section className="bg-orange-50 p-3 rounded-lg border border-orange-200 shadow-sm">
              <h4 className="flex items-center gap-2 text-orange-800 font-bold text-sm mb-1"><AlertTriangle size={14} /> {lang==='en'?'Deck Validation':'牌組檢查'}</h4>
              <div className="text-[11px] text-orange-800/70 font-mono mb-2 border-b border-orange-200 pb-2 leading-relaxed">{lang==='en'?'Max 4 per ID. Max 16 FLIP.':'※相同編號卡最多4張 / ※FLIP卡最多16張'}</div>
              <ul className="text-xs text-orange-700 space-y-1 list-disc pl-4">
                {nonFlipCookieCount < 20 && <li>{lang==='en'?`Recommendation: Need at least 20 Cookies (Current: ${nonFlipCookieCount})`:`主牌組建議至少 22 張餅乾卡 (目前 ${nonFlipCookieCount})`}<span className="text-[10px] opacity-75 ml-1">{lang==='en'?'(No FLIP)':'(不含 FLIP)'}</span></li>}
                {deck.main.length > LIMITS.MAIN && <li className="text-red-600 font-bold">{lang==='en'?`Main deck over limit (${deck.main.length}/60)`:`主牌組已超過上限 (${deck.main.length}/60)`}</li>}
                {deck.extra.length > LIMITS.EXTRA && <li className="text-red-600 font-bold">{lang==='en'?`Extra deck over limit (${deck.extra.length}/${LIMITS.EXTRA})`:`額外牌組已超過上限 (${deck.extra.length}/${LIMITS.EXTRA})`}</li>}
                {flipCount > LIMITS.FLIP && <li className="text-red-600 font-bold">{lang==='en'?`FLIP cards over limit (${flipCount}/${LIMITS.FLIP})`:`Flip 卡片已超過上限 (${flipCount}/${LIMITS.FLIP})`}</li>}
                {(forbiddenCount > 0 || limitOneViolation) && (<li className="text-red-600 font-bold flex items-start gap-1 -ml-1"><Ban size={14} className="shrink-0 mt-0.5" /><span>{lang==='en'?'Contains Banned/Limit violations. Cannot be used in official tournaments.':'此牌組包含超過數量上限的禁止與限制卡，正式比賽將無法使用。'}</span></li>)}
                {nonFlipCookieCount >= 20 && deck.main.length <= LIMITS.MAIN && deck.extra.length <= LIMITS.EXTRA && flipCount <= LIMITS.FLIP && forbiddenCount === 0 && !limitOneViolation && <li className="text-emerald-600 list-none -ml-4 flex items-center gap-1 font-bold"><CheckCircle size={14}/> {lang==='en'?'Deck Valid':'牌組目前合規'}</li>}
              </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
