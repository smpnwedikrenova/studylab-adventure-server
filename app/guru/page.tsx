"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, addDoc, query, where, getDocs, orderBy, deleteDoc, doc, limit, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Play, History, LogOut, Sparkles, BookOpen, Trash2, X, Eye, Trophy, Search, Filter, Users, Home, FileText, Link as LinkIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { GoogleGenAI, Type } from "@google/genai";
import Avatar from "@/components/Avatar";

interface Quiz {
  id: string;
  title: string;
  subject: string;
  questions: any[];
  quizType?: string;
  hiddenWord?: string;
}

interface Room {
  id: string;
  roomCode: string;
  quizId: string;
  status: string;
  createdAt: any;
}

export default function GuruDashboard() {
  const { userData, logout } = useAuth();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [topic, setTopic] = useState("");
  const [numQuestions, setNumQuestions] = useState(5);
  const [quizType, setQuizType] = useState<"multiple_choice" | "true_false" | "duck_hunt" | "hidden_word">("multiple_choice");
  const [viewingQuiz, setViewingQuiz] = useState<Quiz | null>(null);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);
  const [deletingQuizId, setDeletingQuizId] = useState<string | null>(null);
  const [viewingRoom, setViewingRoom] = useState<Room | null>(null);
  const [roomLeaderboard, setRoomLeaderboard] = useState<any[]>([]);

  const [mainTab, setMainTab] = useState<"beranda" | "kuis" | "tugas" | "materi">("beranda");
  const [globalLeaderboard, setGlobalLeaderboard] = useState<any[]>([]);
  
  // Tugas states
  const [assignments, setAssignments] = useState<any[]>([]);
  const [newAssignment, setNewAssignment] = useState({ title: "", description: "", targetClass: "", deadline: "" });
  const [isCreatingAssignment, setIsCreatingAssignment] = useState(false);

  // Materi states
  const [materials, setMaterials] = useState<any[]>([]);
  const [newMaterial, setNewMaterial] = useState({ title: "", description: "", content: "", link: "", type: "text" });
  const [isCreatingMaterial, setIsCreatingMaterial] = useState(false);

  // Manual Quiz states
  const [quizCreationMode, setQuizCreationMode] = useState<"ai" | "manual">("ai");
  const [manualQuizTitle, setManualQuizTitle] = useState("");
  const [manualQuizType, setManualQuizType] = useState<"multiple_choice" | "true_false" | "duck_hunt" | "hidden_word">("multiple_choice");
  const [manualHiddenWord, setManualHiddenWord] = useState("");
  const [manualQuestions, setManualQuestions] = useState<any[]>([
    { question: "", options: ["", "", "", ""], correctAnswerIndex: 0 }
  ]);
  const [isSavingManual, setIsSavingManual] = useState(false);

  useEffect(() => {
    if (!viewingRoom) {
      return;
    }

    const q = query(
      collection(db, "rooms", viewingRoom.id, "leaderboard"),
      orderBy("score", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRoomLeaderboard(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsubscribe();
  }, [viewingRoom]);

  const fetchQuizzes = useCallback(async () => {
    if (!userData?.uid) return;
    try {
      const q = query(collection(db, "quizzes"), where("guruId", "==", userData.uid));
      const snapshot = await getDocs(q);
      setQuizzes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Quiz)));
    } catch (error) {
      console.error("Error fetching quizzes:", error);
    }
  }, [userData]);

  const fetchRooms = useCallback(async () => {
    if (!userData?.uid) return;
    try {
      const q = query(collection(db, "rooms"), where("guruId", "==", userData.uid));
      const snapshot = await getDocs(q);
      setRooms(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Room)));
    } catch (error) {
      console.error("Error fetching rooms:", error);
    }
  }, [userData]);

  const fetchGlobalLeaderboard = useCallback(async () => {
    try {
      const qLeaderboard = query(
        collection(db, "users"),
        where("role", "==", "Siswa")
      );
      const snapshotLeaderboard = await getDocs(qLeaderboard);
      let users = snapshotLeaderboard.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Urutkan berdasarkan XP tertinggi
      users.sort((a: any, b: any) => (b.xp || 0) - (a.xp || 0));

      // Ambil top 10 untuk ditampilkan di leaderboard
      const topUsers = users.filter((u: any) => (u.xp || 0) > 0).slice(0, 10);
      setGlobalLeaderboard(topUsers);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
    }
  }, []);

  const fetchAssignments = useCallback(async () => {
    if (!userData?.uid) return;
    try {
      const q = query(collection(db, "assignments"), where("guruId", "==", userData.uid), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      setAssignments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error fetching assignments:", error);
    }
  }, [userData]);

  const fetchMaterials = useCallback(async () => {
    if (!userData?.uid) return;
    try {
      const q = query(collection(db, "materials"), where("guruId", "==", userData.uid), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      setMaterials(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error fetching materials:", error);
    }
  }, [userData]);

  useEffect(() => {
    const loadData = async () => {
      if (userData?.uid) {
        setIsLoading(true);
        await Promise.all([fetchQuizzes(), fetchRooms(), fetchGlobalLeaderboard(), fetchAssignments(), fetchMaterials()]);
        setIsLoading(false);
      }
    };
    loadData();
  }, [userData, fetchQuizzes, fetchRooms, fetchGlobalLeaderboard, fetchAssignments, fetchMaterials]);

  const generateQuizWithAI = async () => {
    if (!topic || !userData?.subject) return;
    
    // Collect all available Gemini API keys for rotation
    const apiKeys = [
      process.env.NEXT_PUBLIC_GEMINI_API_KEY,
      process.env.NEXT_PUBLIC_GEMINI_API_KEY_2,
      process.env.NEXT_PUBLIC_GEMINI_API_KEY_3,
      process.env.NEXT_PUBLIC_GEMINI_API_KEY_4,
      process.env.NEXT_PUBLIC_GEMINI_API_KEY_5,
    ].filter(Boolean) as string[];

    if (apiKeys.length === 0) {
      alert(
        "❌ API Key Gemini belum dikonfigurasi.\n\n" +
        "Solusi:\n" +
        "1. Pastikan file .env.local sudah ada\n" +
        "2. RESTART development server (npm run dev)\n" +
        "3. Hard refresh browser (Ctrl+Shift+R)\n\n" +
        "Jika masalah berlanjut, hubungi administrator."
      );
      return;
    }

    setIsGenerating(true);
    
    let lastError = "";
    for (let i = 0; i < apiKeys.length; i++) {
      const apiKey = apiKeys[i];
      try {
        const ai = new GoogleGenAI({ apiKey });
      
      let prompt = "";
      let optionsDescription = "";
      
      if (quizType === "true_false") {
        prompt = `Buatlah kuis Benar/Salah tentang ${topic} untuk kelas ${userData.subject} dalam Bahasa Indonesia. Sertakan ${numQuestions} pernyataan. Untuk setiap pertanyaan, berikan sebuah pernyataan. Pilihan jawaban (options) HARUS selalu ["Benar", "Salah"]. correctAnswerIndex adalah 0 jika pernyataan itu benar, dan 1 jika pernyataan itu salah.`;
        optionsDescription = 'Exactly 2 options: ["Benar", "Salah"]';
      } else if (quizType === "hidden_word") {
        prompt = `Buatlah kuis pilihan ganda tentang ${topic} untuk kelas ${userData.subject} dalam Bahasa Indonesia. Sertakan ${numQuestions} pertanyaan. Berikan 4 pilihan jawaban untuk setiap pertanyaan. SELAIN ITU, berikan satu KATA RAHASIA (hiddenWord) yang berkaitan erat dengan topik ${topic}. Kata rahasia ini sebaiknya terdiri dari 5 hingga 10 huruf tanpa spasi, gunakan huruf kapital semua.`;
        optionsDescription = "Exactly 4 options";
      } else {
        // Both multiple_choice and duck_hunt use 4 options
        prompt = `Buatlah kuis pilihan ganda tentang ${topic} untuk kelas ${userData.subject} dalam Bahasa Indonesia. Sertakan ${numQuestions} pertanyaan. Berikan 4 pilihan jawaban untuk setiap pertanyaan.`;
        optionsDescription = "Exactly 4 options";
      }
      
      const schemaProperties: any = {
        title: { type: Type.STRING, description: "A catchy title for the quiz" },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: optionsDescription
              },
              correctAnswerIndex: { type: Type.INTEGER, description: "Index of the correct option" }
            },
            required: ["question", "options", "correctAnswerIndex"]
          }
        }
      };
      const schemaRequired = ["title", "questions"];

      if (quizType === "hidden_word") {
        schemaProperties.hiddenWord = { type: Type.STRING, description: "A secret word related to the topic, 5-10 letters, no spaces, uppercase" };
        schemaRequired.push("hiddenWord");
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: schemaProperties,
            required: schemaRequired
          }
        }
      });

      const generatedData = JSON.parse(response.text || "{}");
      
        if (generatedData.title && generatedData.questions) {
          const quizData: any = {
            guruId: userData.uid,
            subject: userData.subject,
            title: generatedData.title,
            quizType: quizType, // Save the mode
            questions: generatedData.questions,
            createdAt: new Date()
          };
          if (quizType === "hidden_word" && generatedData.hiddenWord) {
            quizData.hiddenWord = generatedData.hiddenWord;
          }
          await addDoc(collection(db, "quizzes"), quizData);
          await fetchQuizzes();
          setTopic("");
          setIsGenerating(false);
          return; // Success! Exit the function
        }
      } catch (error: any) {
        console.error(`Error with API Key ${i + 1}:`, error);
        lastError = error.message || "Unknown error";
        
        // If it's a rate limit error (429), try the next key
        if (lastError.includes("429") || lastError.toLowerCase().includes("quota") || lastError.toLowerCase().includes("limit")) {
          if (i < apiKeys.length - 1) {
            console.warn(`API Key ${i + 1} hit rate limit. Trying next key...`);
            continue;
          }
        }
        
        // If it's not a rate limit error, or we're out of keys, break and show error
        break;
      }
    }

    setIsGenerating(false);
    alert(`Gagal membuat kuis: ${lastError}. Silakan coba lagi nanti.`);
  };

  const createRoom = async (quizId: string) => {
    const roomCode = Math.floor(100000 + Math.random() * 900000).toString();
    const roomRef = await addDoc(collection(db, "rooms"), {
      roomCode,
      quizId,
      guruId: userData?.uid,
      status: "waiting",
      createdAt: new Date()
    });
    router.push(`/room/guru/${roomCode}`);
  };

  const deleteRoom = async (roomId: string) => {
    if (deletingRoomId !== roomId) {
      setDeletingRoomId(roomId);
      setTimeout(() => setDeletingRoomId(null), 3000); // Reset after 3s
      return;
    }
    
    try {
      setDeletingRoomId(null);
      
      // 1. Bersihkan sub-koleksi leaderboard di dalam ruangan
      const leaderboardRef = collection(db, "rooms", roomId, "leaderboard");
      const leaderboardSnap = await getDocs(leaderboardRef);
      const deletePromises = leaderboardSnap.docs.map(d => deleteDoc(d.ref));
      await Promise.all(deletePromises);

      // 2. Hapus dokumen ruangan utama
      const roomRef = doc(db, "rooms", roomId);
      await deleteDoc(roomRef);
      setRooms(prev => prev.filter(r => r.id !== roomId));
    } catch (error: any) {
      console.error("Error deleting room:", error);
      alert(`Gagal menghapus: ${error.message}`);
    }
  };

  const deleteQuiz = async (quizId: string) => {
    if (deletingQuizId !== quizId) {
      setDeletingQuizId(quizId);
      setTimeout(() => setDeletingQuizId(null), 3000); // Reset after 3s
      return;
    }
    
    try {
      setDeletingQuizId(null);
      const quizRef = doc(db, "quizzes", quizId);
      await deleteDoc(quizRef);
      setQuizzes(prev => prev.filter(q => q.id !== quizId));
    } catch (error: any) {
      console.error("Error deleting quiz:", error);
      alert(`Gagal menghapus: ${error.message}`);
    }
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData?.uid || !newAssignment.title || !newAssignment.targetClass) return;
    
    setIsCreatingAssignment(true);
    try {
      await addDoc(collection(db, "assignments"), {
        guruId: userData.uid,
        subject: userData.subject,
        title: newAssignment.title,
        description: newAssignment.description,
        targetClass: newAssignment.targetClass,
        deadline: newAssignment.deadline ? new Date(newAssignment.deadline) : null,
        createdAt: new Date()
      });
      setNewAssignment({ title: "", description: "", targetClass: "", deadline: "" });
      await fetchAssignments();
      alert("Tugas berhasil dibuat!");
    } catch (error: any) {
      console.error("Error creating assignment:", error);
      alert(`Gagal membuat tugas: ${error.message}`);
    } finally {
      setIsCreatingAssignment(false);
    }
  };

  const createMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData?.uid || !newMaterial.title) return;
    
    setIsCreatingMaterial(true);
    try {
      await addDoc(collection(db, "materials"), {
        guruId: userData.uid,
        subject: userData.subject,
        title: newMaterial.title,
        description: newMaterial.description,
        content: newMaterial.type === "text" ? newMaterial.content : "",
        fileUrl: newMaterial.type === "link" ? newMaterial.link : "",
        type: newMaterial.type,
        createdAt: new Date()
      });
      setNewMaterial({ title: "", description: "", content: "", link: "", type: "text" });
      await fetchMaterials();
      alert("Materi berhasil ditambahkan!");
    } catch (error: any) {
      console.error("Error creating material:", error);
      alert(`Gagal menambahkan materi: ${error.message}`);
    } finally {
      setIsCreatingMaterial(false);
    }
  };

  const addManualQuestion = () => {
    if (manualQuizType === "true_false") {
      setManualQuestions([...manualQuestions, { question: "", options: ["Benar", "Salah"], correctAnswerIndex: 0 }]);
    } else {
      setManualQuestions([...manualQuestions, { question: "", options: ["", "", "", ""], correctAnswerIndex: 0 }]);
    }
  };

  const removeManualQuestion = (index: number) => {
    setManualQuestions(manualQuestions.filter((_, i) => i !== index));
  };

  const updateManualQuestion = (index: number, field: string, value: any) => {
    const newQs = [...manualQuestions];
    newQs[index][field] = value;
    setManualQuestions(newQs);
  };

  const updateManualOption = (qIndex: number, optIndex: number, value: string) => {
    const newQs = [...manualQuestions];
    newQs[qIndex].options[optIndex] = value;
    setManualQuestions(newQs);
  };

  const saveManualQuiz = async () => {
    if (!userData?.uid || !manualQuizTitle || manualQuestions.length === 0) return;
    
    // Validation
    for (const q of manualQuestions) {
      if (!q.question) {
        alert("Semua pertanyaan harus diisi.");
        return;
      }
      for (const opt of q.options) {
        if (!opt) {
          alert("Semua pilihan jawaban harus diisi.");
          return;
        }
      }
    }

    setIsSavingManual(true);
    try {
      const quizData: any = {
        guruId: userData.uid,
        subject: userData.subject,
        title: manualQuizTitle,
        quizType: manualQuizType,
        questions: manualQuestions,
        createdAt: new Date()
      };
      if (manualQuizType === "hidden_word" && manualHiddenWord) {
        quizData.hiddenWord = manualHiddenWord;
      }
      await addDoc(collection(db, "quizzes"), quizData);
      await fetchQuizzes();
      
      // Reset form
      setManualQuizTitle("");
      setManualHiddenWord("");
      setManualQuestions([{ question: "", options: ["", "", "", ""], correctAnswerIndex: 0 }]);
      alert("Kuis manual berhasil disimpan!");
    } catch (error: any) {
      console.error("Error saving manual quiz:", error);
      alert(`Gagal menyimpan kuis: ${error.message}`);
    } finally {
      setIsSavingManual(false);
    }
  };

  if (!userData) return null;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-brand-cream">
        <div className="w-12 h-12 border-4 border-brand-orange border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-brand-navy font-medium">Memuat Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-cream flex flex-col items-center pb-24">
      <div className="w-full max-w-md md:max-w-4xl px-4 py-6 md:py-10">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 bg-white p-6 md:p-8 rounded-[32px] shadow-sm gap-4 border border-brand-navy/5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 md:w-14 md:h-14 bg-brand-navy rounded-2xl flex items-center justify-center text-white shadow-xl shadow-brand-navy/10">
              <BookOpen className="w-6 h-6 md:w-8 md:h-8" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Dashboard Guru</h1>
              <p className="text-brand-navy/60 text-[10px] md:text-sm font-black uppercase tracking-widest">StudyLab • {userData.subject}</p>
            </div>
          </div>
          <button onClick={logout} className="flex items-center gap-2 text-brand-navy/40 hover:text-brand-orange transition-colors font-black text-[10px] md:text-xs uppercase tracking-widest">
            <LogOut className="w-5 h-5" />
            Keluar
          </button>
        </header>

        {mainTab === "beranda" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Global Leaderboard */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center gap-3 mb-6">
                <Trophy className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Peringkat Global (Top 10)</h2>
              </div>
              <div className="space-y-3">
                {globalLeaderboard.length === 0 ? (
                  <p className="text-brand-navy/40 text-center py-8 text-sm font-bold">Belum ada data peringkat.</p>
                ) : (
                  globalLeaderboard.map((user, idx) => (
                    <div key={user.id} className="p-4 bg-brand-cream/50 rounded-2xl flex justify-between items-center border border-transparent hover:border-brand-orange/20 transition-all">
                      <div className="flex items-center gap-4">
                        <span className={`w-8 h-8 flex items-center justify-center rounded-xl font-black text-xs ${idx === 0 ? "bg-yellow-400 text-white" : idx === 1 ? "bg-slate-300 text-white" : idx === 2 ? "bg-amber-600 text-white" : "bg-brand-navy/5 text-brand-navy/40"}`}>
                          {idx + 1}
                        </span>
                        <Avatar avatarString={user.avatar} size="sm" />
                        <div>
                          <h3 className="font-black text-sm text-brand-navy">{user.displayName}</h3>
                          <p className="text-[10px] font-black uppercase tracking-widest text-brand-navy/40">{user.studentClass || "Siswa"}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-black text-brand-navy">{user.xp || 0}</div>
                        <div className="text-[8px] font-black uppercase tracking-widest text-brand-navy/40">Total XP</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Room History */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <h2 className="text-xl md:text-2xl font-black text-brand-navy mb-6 md:mb-8 flex items-center gap-3 tracking-tight">
                <History className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                Riwayat Ruangan Kuis
              </h2>
              {rooms.length === 0 ? (
                <p className="text-brand-navy/40 text-center py-8 text-sm font-bold">Belum ada ruangan.</p>
              ) : (
                <div className="space-y-4">
                  {rooms.map(room => (
                    <div key={room.id} className="p-5 bg-brand-cream/50 rounded-3xl border border-transparent hover:border-brand-orange/20 transition-all">
                      <div className="flex justify-between items-center mb-3">
                        <span className="font-mono font-black text-xl md:text-2xl tracking-widest text-brand-navy">{room.roomCode}</span>
                        <span className={`text-[8px] md:text-[10px] px-2 md:px-3 py-1 rounded-full font-black uppercase tracking-widest ${
                          room.status === 'active' ? 'bg-brand-orange text-white' : 
                          room.status === 'waiting' ? 'bg-brand-navy text-white' : 
                          'bg-brand-navy/20 text-brand-navy'
                        }`}>
                          {room.status}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <button 
                          onClick={() => router.push(`/room/guru/${room.roomCode}`)}
                          className="flex-1 text-center py-2 text-xs font-black text-brand-orange hover:text-brand-orange/80 transition-colors uppercase tracking-widest bg-brand-orange/10 rounded-xl"
                        >
                          Masuk &rarr;
                        </button>
                        <button 
                          onClick={() => setViewingRoom(room)}
                          className="flex-1 text-center py-2 text-xs font-black text-brand-navy hover:text-brand-navy/80 transition-colors uppercase tracking-widest bg-brand-navy/5 rounded-xl"
                        >
                          Pantau
                        </button>
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteRoom(room.id);
                          }}
                          className={`p-2 rounded-xl transition-all z-10 ${
                            deletingRoomId === room.id 
                              ? "bg-red-500 text-white shadow-lg shadow-red-500/20 scale-110" 
                              : "text-brand-navy/20 hover:text-red-500"
                          }`}
                          title={deletingRoomId === room.id ? "Klik lagi untuk konfirmasi" : "Hapus Ruangan"}
                        >
                          {deletingRoomId === room.id ? (
                            <span className="text-[8px] font-black uppercase px-1">Yakin?</span>
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {mainTab === "kuis" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Quiz Generator */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-orange/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-brand-orange/10 transition-colors" />
              
              <div className="flex gap-2 mb-6 bg-brand-cream/50 p-1 rounded-2xl relative z-10">
                <button 
                  onClick={() => setQuizCreationMode("ai")}
                  className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${quizCreationMode === "ai" ? "bg-brand-orange text-white shadow-md" : "text-brand-navy/40 hover:text-brand-navy"}`}
                >
                  AI Generator
                </button>
                <button 
                  onClick={() => setQuizCreationMode("manual")}
                  className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${quizCreationMode === "manual" ? "bg-brand-orange text-white shadow-md" : "text-brand-navy/40 hover:text-brand-navy"}`}
                >
                  Buat Manual
                </button>
              </div>

              {quizCreationMode === "ai" ? (
                <>
                  <div className="flex items-center gap-4 mb-6 md:mb-8 relative z-10">
                    <div className="p-3 md:p-4 bg-brand-orange text-white rounded-2xl shadow-lg shadow-brand-orange/20">
                      <Sparkles className="w-5 h-5 md:w-6 md:h-6" />
                    </div>
                    <div>
                      <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Buat Kuis AI</h2>
                      <p className="text-brand-navy/60 text-xs md:text-sm font-medium">Gunakan AI untuk membuat kuis instan</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4 mb-6 relative z-10">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Topik Pembelajaran</label>
                      <input 
                        type="text" 
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="misal: Fotosintesis..."
                        className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Jumlah Soal</label>
                        <input 
                          type="number" 
                          min="1" 
                          max="20"
                          value={numQuestions}
                          onChange={(e) => setNumQuestions(parseInt(e.target.value))}
                          className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Mode Permainan</label>
                        <select 
                          value={quizType}
                          onChange={(e) => setQuizType(e.target.value as "multiple_choice" | "true_false" | "duck_hunt" | "hidden_word")}
                          className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm cursor-pointer appearance-none"
                        >
                          <option value="multiple_choice">Pilihan Ganda</option>
                          <option value="true_false">Benar / Salah</option>
                          <option value="duck_hunt">Duck Hunt</option>
                          <option value="hidden_word">Tebak Kata</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  
                  <button 
                    onClick={generateQuizWithAI}
                    disabled={isGenerating || !topic}
                    className="relative z-10 w-full bg-brand-navy text-white font-black text-base md:text-lg py-4 md:py-5 rounded-2xl hover:bg-brand-black hover:shadow-xl hover:shadow-brand-navy/20 transition-all disabled:opacity-50 flex justify-center items-center gap-3 active:scale-[0.98]"
                  >
                    {isGenerating ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Meracik Soal...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5 md:w-6 md:h-6" />
                        Buat Kuis Sekarang
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="space-y-6 relative z-10">
                  <div className="flex items-center gap-4 mb-6 md:mb-8">
                    <div className="p-3 md:p-4 bg-brand-navy text-white rounded-2xl shadow-lg shadow-brand-navy/20">
                      <Plus className="w-5 h-5 md:w-6 md:h-6" />
                    </div>
                    <div>
                      <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Buat Kuis Manual</h2>
                      <p className="text-brand-navy/60 text-xs md:text-sm font-medium">Tulis soal kuis Anda sendiri</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Judul Kuis</label>
                      <input 
                        type="text" 
                        value={manualQuizTitle}
                        onChange={(e) => setManualQuizTitle(e.target.value)}
                        placeholder="misal: Ulangan Harian Bab 1"
                        className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Mode Permainan</label>
                      <select 
                        value={manualQuizType}
                        onChange={(e) => {
                          const type = e.target.value as any;
                          setManualQuizType(type);
                          if (type === "true_false") {
                            setManualQuestions(manualQuestions.map(q => ({...q, options: ["Benar", "Salah"], correctAnswerIndex: 0})));
                          } else {
                            setManualQuestions(manualQuestions.map(q => ({...q, options: ["", "", "", ""], correctAnswerIndex: 0})));
                          }
                        }}
                        className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm cursor-pointer appearance-none"
                      >
                        <option value="multiple_choice">Pilihan Ganda</option>
                        <option value="true_false">Benar / Salah</option>
                        <option value="duck_hunt">Duck Hunt</option>
                        <option value="hidden_word">Tebak Kata</option>
                      </select>
                    </div>
                    {manualQuizType === "hidden_word" && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Kata Tersembunyi (5-10 huruf)</label>
                        <input 
                          type="text" 
                          value={manualHiddenWord}
                          onChange={(e) => setManualHiddenWord(e.target.value.toUpperCase())}
                          placeholder="misal: BINTANG"
                          className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm uppercase"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h3 className="font-black text-brand-navy text-lg">Daftar Pertanyaan</h3>
                    {manualQuestions.map((q, qIdx) => (
                      <div key={qIdx} className="p-4 bg-brand-cream/30 rounded-2xl border border-brand-navy/5 space-y-4 relative">
                        <button 
                          onClick={() => removeManualQuestion(qIdx)}
                          className="absolute top-4 right-4 text-brand-navy/20 hover:text-red-500 transition-colors"
                          disabled={manualQuestions.length === 1}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <div className="space-y-2 pr-8">
                          <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Pertanyaan {qIdx + 1}</label>
                          <input 
                            type="text" 
                            value={q.question}
                            onChange={(e) => updateManualQuestion(qIdx, "question", e.target.value)}
                            placeholder="Tulis pertanyaan..."
                            className="w-full p-3 bg-white border-2 border-transparent rounded-xl focus:border-brand-orange outline-none transition-all font-bold text-brand-navy text-sm"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Pilihan Jawaban (Pilih yang benar)</label>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {q.options.map((opt: string, oIdx: number) => (
                              <div key={oIdx} className="flex items-center gap-2">
                                <input 
                                  type="radio" 
                                  name={`correct-${qIdx}`} 
                                  checked={q.correctAnswerIndex === oIdx}
                                  onChange={() => updateManualQuestion(qIdx, "correctAnswerIndex", oIdx)}
                                  className="w-4 h-4 text-brand-orange focus:ring-brand-orange"
                                />
                                <input 
                                  type="text" 
                                  value={opt}
                                  onChange={(e) => updateManualOption(qIdx, oIdx, e.target.value)}
                                  disabled={manualQuizType === "true_false"}
                                  placeholder={`Pilihan ${oIdx + 1}`}
                                  className="flex-1 p-2 bg-white border-2 border-transparent rounded-lg focus:border-brand-orange outline-none transition-all font-medium text-brand-navy text-xs disabled:opacity-50"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                    <button 
                      onClick={addManualQuestion}
                      className="w-full py-3 border-2 border-dashed border-brand-navy/20 rounded-2xl text-brand-navy/40 font-black text-sm hover:border-brand-orange hover:text-brand-orange transition-colors flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> Tambah Pertanyaan
                    </button>
                  </div>

                  <button 
                    onClick={saveManualQuiz}
                    disabled={isSavingManual || !manualQuizTitle}
                    className="w-full bg-brand-navy text-white font-black text-base md:text-lg py-4 md:py-5 rounded-2xl hover:bg-brand-black hover:shadow-xl hover:shadow-brand-navy/20 transition-all disabled:opacity-50 flex justify-center items-center gap-3 active:scale-[0.98]"
                  >
                    {isSavingManual ? "Menyimpan..." : "Simpan Kuis Manual"}
                  </button>
                </div>
              )}
            </section>

            {/* My Quizzes */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center justify-between mb-6 md:mb-8">
                <h2 className="text-xl md:text-2xl font-black text-brand-navy flex items-center gap-3 tracking-tight">
                  <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                  Koleksi Kuis
                </h2>
                <span className="bg-brand-cream text-brand-navy/60 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">{quizzes.length} Kuis</span>
              </div>

              {quizzes.length === 0 ? (
                <div className="text-center py-12 md:py-16 bg-brand-cream/30 rounded-[32px] border-2 border-dashed border-brand-navy/10">
                  <BookOpen className="w-10 h-10 md:w-12 md:h-12 text-brand-navy/20 mx-auto mb-4" />
                  <p className="text-brand-navy/40 text-sm font-bold">Belum ada kuis. Mulai dengan AI!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {quizzes.map(quiz => (
                    <div key={quiz.id} className="group p-5 md:p-6 bg-white border-2 border-brand-navy/5 rounded-3xl hover:border-brand-orange hover:shadow-xl hover:shadow-brand-orange/5 transition-all relative">
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteQuiz(quiz.id);
                          }}
                          className={`absolute top-4 right-4 p-2 rounded-xl transition-all z-20 ${
                            deletingQuizId === quiz.id 
                              ? "bg-red-500 text-white shadow-lg shadow-red-500/20 scale-110" 
                              : "text-brand-navy/10 hover:text-red-500"
                          }`}
                          title={deletingQuizId === quiz.id ? "Klik lagi untuk konfirmasi" : "Hapus Kuis"}
                        >
                          {deletingQuizId === quiz.id ? (
                            <span className="text-[8px] font-black uppercase px-1">Yakin?</span>
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      <div className="mb-4 md:mb-6 pr-8">
                        <h3 className="font-black text-lg md:text-xl text-brand-navy mb-1 group-hover:text-brand-orange transition-colors line-clamp-1">{quiz.title}</h3>
                        <p className="text-[10px] text-brand-navy/40 font-black uppercase tracking-widest mb-1">
                          {quiz.questions.length} Pertanyaan • {quiz.quizType === "true_false" ? "Benar/Salah" : quiz.quizType === "duck_hunt" ? "Duck Hunt" : quiz.quizType === "hidden_word" ? "Kata Tersembunyi" : "Pilihan Ganda"}
                        </p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <button 
                          onClick={() => setViewingQuiz(quiz)}
                          className="w-full bg-brand-orange text-white py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 hover:bg-brand-orange/90 transition-colors shadow-lg shadow-brand-orange/20 active:scale-95"
                        >
                          <Eye className="w-4 h-4" />
                          Lihat Soal
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {mainTab === "tugas" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Create Assignment */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center gap-3 mb-6">
                <FileText className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Buat Tugas Baru</h2>
              </div>
              <form onSubmit={createAssignment} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Judul Tugas</label>
                  <input 
                    type="text" 
                    required
                    value={newAssignment.title}
                    onChange={(e) => setNewAssignment({...newAssignment, title: e.target.value})}
                    placeholder="misal: Merangkum Bab 1"
                    className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Deskripsi / Instruksi</label>
                  <textarea 
                    required
                    value={newAssignment.description}
                    onChange={(e) => setNewAssignment({...newAssignment, description: e.target.value})}
                    placeholder="Tuliskan instruksi tugas dengan jelas..."
                    className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm min-h-[100px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Untuk Kelas</label>
                    <select 
                      required
                      value={newAssignment.targetClass}
                      onChange={(e) => setNewAssignment({...newAssignment, targetClass: e.target.value})}
                      className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm cursor-pointer appearance-none"
                    >
                      <option value="" disabled>Pilih Kelas</option>
                      <option value="Semua Kelas">Semua Kelas</option>
                      {["7A", "7B", "7C", "8A", "8B", "8C", "9A", "9B", "9C"].map(cls => (
                        <option key={cls} value={cls}>Kelas {cls}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Batas Waktu (Opsional)</label>
                    <input 
                      type="date" 
                      value={newAssignment.deadline}
                      onChange={(e) => setNewAssignment({...newAssignment, deadline: e.target.value})}
                      className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                    />
                  </div>
                </div>
                <button 
                  type="submit"
                  disabled={isCreatingAssignment || !newAssignment.title || !newAssignment.targetClass}
                  className="w-full bg-brand-navy text-white font-black text-base py-4 rounded-2xl hover:bg-brand-black transition-all disabled:opacity-50 mt-4"
                >
                  {isCreatingAssignment ? "Menyimpan..." : "Berikan Tugas"}
                </button>
              </form>
            </section>

            {/* List Assignments */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center justify-between mb-6 md:mb-8">
                <h2 className="text-xl md:text-2xl font-black text-brand-navy flex items-center gap-3 tracking-tight">
                  <FileText className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                  Daftar Tugas
                </h2>
              </div>
              {assignments.length === 0 ? (
                <p className="text-brand-navy/40 text-center py-8 text-sm font-bold">Belum ada tugas yang diberikan.</p>
              ) : (
                <div className="space-y-4">
                  {assignments.map(asg => (
                    <div key={asg.id} className="p-5 bg-brand-cream/50 rounded-3xl border border-transparent hover:border-brand-orange/20 transition-all">
                      <div className="flex justify-between items-start mb-2">
                        <span className="px-2 py-1 bg-brand-orange/10 text-brand-orange text-[10px] font-black uppercase tracking-widest rounded-md">
                          {asg.targetClass}
                        </span>
                        {asg.deadline && (
                          <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest">
                            Deadline: {asg.deadline.toDate().toLocaleDateString("id-ID")}
                          </span>
                        )}
                      </div>
                      <h3 className="font-black text-brand-navy text-lg mb-1">{asg.title}</h3>
                      <p className="text-xs text-brand-navy/60 font-medium line-clamp-2">{asg.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {mainTab === "materi" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Create Material */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center gap-3 mb-6">
                <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">Tambah Materi</h2>
              </div>
              <form onSubmit={createMaterial} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Judul Materi</label>
                  <input 
                    type="text" 
                    required
                    value={newMaterial.title}
                    onChange={(e) => setNewMaterial({...newMaterial, title: e.target.value})}
                    placeholder="misal: Sistem Tata Surya"
                    className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Deskripsi Singkat</label>
                  <input 
                    type="text" 
                    value={newMaterial.description}
                    onChange={(e) => setNewMaterial({...newMaterial, description: e.target.value})}
                    placeholder="Penjelasan singkat tentang materi ini..."
                    className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Jenis Materi</label>
                  <select 
                    value={newMaterial.type}
                    onChange={(e) => setNewMaterial({...newMaterial, type: e.target.value})}
                    className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm cursor-pointer appearance-none"
                  >
                    <option value="text">Teks / Artikel</option>
                    <option value="link">Tautan (Google Drive, YouTube, dll)</option>
                  </select>
                </div>
                
                {newMaterial.type === "text" ? (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Isi Materi</label>
                    <textarea 
                      required
                      value={newMaterial.content}
                      onChange={(e) => setNewMaterial({...newMaterial, content: e.target.value})}
                      placeholder="Tuliskan isi materi di sini..."
                      className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm min-h-[150px]"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest ml-1">Tautan (URL)</label>
                    <input 
                      type="url" 
                      required
                      value={newMaterial.link}
                      onChange={(e) => setNewMaterial({...newMaterial, link: e.target.value})}
                      placeholder="https://..."
                      className="w-full p-4 bg-brand-cream/50 border-2 border-transparent rounded-2xl focus:border-brand-orange focus:bg-white outline-none transition-all font-bold text-brand-navy text-sm"
                    />
                  </div>
                )}
                
                <button 
                  type="submit"
                  disabled={isCreatingMaterial || !newMaterial.title}
                  className="w-full bg-brand-navy text-white font-black text-base py-4 rounded-2xl hover:bg-brand-black transition-all disabled:opacity-50 mt-4"
                >
                  {isCreatingMaterial ? "Menyimpan..." : "Bagikan Materi"}
                </button>
              </form>
            </section>

            {/* List Materials */}
            <section className="bg-white p-6 md:p-8 rounded-[40px] shadow-sm border border-brand-navy/5">
              <div className="flex items-center justify-between mb-6 md:mb-8">
                <h2 className="text-xl md:text-2xl font-black text-brand-navy flex items-center gap-3 tracking-tight">
                  <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-brand-orange" />
                  Daftar Materi
                </h2>
              </div>
              {materials.length === 0 ? (
                <p className="text-brand-navy/40 text-center py-8 text-sm font-bold">Belum ada materi yang dibagikan.</p>
              ) : (
                <div className="space-y-4">
                  {materials.map(mat => (
                    <div key={mat.id} className="p-5 bg-brand-cream/50 rounded-3xl border border-transparent hover:border-brand-orange/20 transition-all">
                      <div className="flex items-center gap-2 mb-2">
                        {mat.type === "link" ? <LinkIcon className="w-4 h-4 text-brand-orange" /> : <FileText className="w-4 h-4 text-brand-orange" />}
                        <span className="text-[10px] font-black text-brand-navy/40 uppercase tracking-widest">
                          {mat.type === "link" ? "Tautan" : "Artikel"}
                        </span>
                      </div>
                      <h3 className="font-black text-brand-navy text-lg mb-1">{mat.title}</h3>
                      <p className="text-xs text-brand-navy/60 font-medium line-clamp-2 mb-3">{mat.description}</p>
                      {mat.type === "link" && (
                        <a href={mat.fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-black text-brand-orange hover:underline">
                          Buka Tautan &rarr;
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-brand-navy/10 flex justify-around items-center p-4 pb-safe z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] rounded-t-3xl md:hidden">
        <button
          onClick={() => setMainTab("beranda")}
          className={`flex flex-col items-center gap-1 transition-colors ${mainTab === "beranda" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <Home className={`w-6 h-6 ${mainTab === "beranda" ? "fill-current" : ""}`} />
          <span className="text-[10px] font-black uppercase tracking-widest">Beranda</span>
        </button>
        <button
          onClick={() => setMainTab("kuis")}
          className={`flex flex-col items-center gap-1 transition-colors ${mainTab === "kuis" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <Play className={`w-6 h-6 ${mainTab === "kuis" ? "fill-current" : ""}`} />
          <span className="text-[10px] font-black uppercase tracking-widest">Kuis</span>
        </button>
        <button
          onClick={() => setMainTab("tugas")}
          className={`flex flex-col items-center gap-1 transition-colors ${mainTab === "tugas" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <FileText className={`w-6 h-6 ${mainTab === "tugas" ? "fill-current" : ""}`} />
          <span className="text-[10px] font-black uppercase tracking-widest">Tugas</span>
        </button>
        <button
          onClick={() => setMainTab("materi")}
          className={`flex flex-col items-center gap-1 transition-colors ${mainTab === "materi" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <BookOpen className={`w-6 h-6 ${mainTab === "materi" ? "fill-current" : ""}`} />
          <span className="text-[10px] font-black uppercase tracking-widest">Materi</span>
        </button>
      </nav>

      {/* Desktop Navigation (Optional, can be placed in header or sidebar) */}
      <div className="hidden md:flex fixed bottom-6 left-1/2 -translate-x-1/2 bg-white border border-brand-navy/10 rounded-full shadow-xl px-6 py-3 gap-8 z-50">
        <button
          onClick={() => setMainTab("beranda")}
          className={`flex items-center gap-2 transition-colors ${mainTab === "beranda" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <Home className={`w-5 h-5 ${mainTab === "beranda" ? "fill-current" : ""}`} />
          <span className="text-xs font-black uppercase tracking-widest">Beranda</span>
        </button>
        <button
          onClick={() => setMainTab("kuis")}
          className={`flex items-center gap-2 transition-colors ${mainTab === "kuis" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <Play className={`w-5 h-5 ${mainTab === "kuis" ? "fill-current" : ""}`} />
          <span className="text-xs font-black uppercase tracking-widest">Kuis</span>
        </button>
        <button
          onClick={() => setMainTab("tugas")}
          className={`flex items-center gap-2 transition-colors ${mainTab === "tugas" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <FileText className={`w-5 h-5 ${mainTab === "tugas" ? "fill-current" : ""}`} />
          <span className="text-xs font-black uppercase tracking-widest">Tugas</span>
        </button>
        <button
          onClick={() => setMainTab("materi")}
          className={`flex items-center gap-2 transition-colors ${mainTab === "materi" ? "text-brand-orange" : "text-brand-navy/40 hover:text-brand-navy/60"}`}
        >
          <BookOpen className={`w-5 h-5 ${mainTab === "materi" ? "fill-current" : ""}`} />
          <span className="text-xs font-black uppercase tracking-widest">Materi</span>
        </button>
      </div>

      {/* Room Leaderboard Modal */}
      {viewingRoom && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-navy/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-[48px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-8 border-b border-brand-navy/5 flex items-center justify-between bg-brand-cream/20">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-brand-orange rounded-2xl flex items-center justify-center shadow-lg shadow-brand-orange/20">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-brand-navy tracking-tight">Pantau Ruangan {viewingRoom.roomCode}</h2>
                  <p className="text-xs font-bold text-brand-navy/40 uppercase tracking-widest">Live Leaderboard & Statistik</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setViewingRoom(null);
                  setRoomLeaderboard([]);
                }}
                className="p-3 bg-white rounded-2xl text-brand-navy/20 hover:text-brand-orange transition-all shadow-sm"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              {roomLeaderboard.length === 0 ? (
                <div className="text-center py-20">
                  <Users className="w-16 h-16 text-brand-navy/10 mx-auto mb-4" />
                  <p className="text-brand-navy/40 font-bold">Belum ada siswa yang bergabung di ruangan ini.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {roomLeaderboard.map((student, index) => {
                    const correct = student.correctCount ?? student.correctAnswers ?? 0;
                    const incorrect = student.incorrectCount ?? student.wrongAnswers ?? 0;

                    return (
                      <div key={student.id} className="flex items-center justify-between p-5 bg-brand-cream/20 rounded-[32px] border border-transparent hover:border-brand-orange/20 transition-all">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm ${
                            index === 0 ? "bg-yellow-400 text-white shadow-lg shadow-yellow-400/20" : 
                            index === 1 ? "bg-slate-300 text-white shadow-lg shadow-slate-300/20" : 
                            index === 2 ? "bg-amber-600 text-white shadow-lg shadow-amber-600/20" : 
                            "bg-white text-brand-navy/40 shadow-sm"
                          }`}>
                            {index + 1}
                          </div>
                          <Avatar avatarString={student.avatar || student.siswaName} size="md" />
                          <div>
                            <p className="font-black text-brand-navy text-lg leading-tight">{student.siswaName || student.displayName || "Siswa"}</p>
                            <div className="flex gap-3 mt-1">
                              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest bg-emerald-50 px-2 py-0.5 rounded-md">Benar: {correct}</span>
                              <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest bg-red-50 px-2 py-0.5 rounded-md">Salah: {incorrect}</span>
                              {student.status && (
                                <span className="text-[10px] font-bold text-brand-navy/40 uppercase tracking-widest bg-brand-navy/5 px-2 py-0.5 rounded-md">{student.status}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-2 mb-1">
                            <p className="font-black text-brand-orange text-xl">{student.score || 0}</p>
                            <span className="text-[10px] font-black text-brand-orange/40 uppercase">Skor</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quiz Details Modal */}
      {viewingQuiz && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-navy/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-2xl max-h-[80vh] rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 md:p-8 border-b border-brand-navy/5 flex justify-between items-center bg-brand-cream/30">
              <div>
                <h2 className="text-xl md:text-2xl font-black text-brand-navy tracking-tight">{viewingQuiz.title}</h2>
                <p className="text-brand-navy/40 text-[10px] font-black uppercase tracking-widest">{viewingQuiz.questions.length} Pertanyaan • {viewingQuiz.subject}</p>
              </div>
              <button 
                onClick={() => setViewingQuiz(null)}
                className="p-2 hover:bg-brand-navy/5 rounded-full transition-colors text-brand-navy/40 hover:text-brand-navy"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
              {viewingQuiz.questions.map((q, qIdx) => (
                <div key={qIdx} className="space-y-4 p-6 bg-brand-cream/30 rounded-3xl border border-brand-navy/5">
                  <div className="flex gap-4">
                    <span className="w-8 h-8 bg-brand-navy text-white rounded-xl flex items-center justify-center text-xs font-black flex-shrink-0">{qIdx + 1}</span>
                    <h3 className="font-bold text-brand-navy text-lg leading-tight">{q.question}</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-12">
                    {q.options.map((opt: string, oIdx: number) => (
                      <div 
                        key={oIdx} 
                        className={`p-3 rounded-xl text-sm font-medium border ${
                          oIdx === q.correctAnswerIndex 
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                            : "bg-white border-brand-navy/5 text-brand-navy/60"
                        }`}
                      >
                        <span className="font-black mr-2 opacity-40">{String.fromCharCode(65 + oIdx)}.</span>
                        {opt}
                        {oIdx === q.correctAnswerIndex && <span className="ml-2 text-[10px] font-black uppercase tracking-widest bg-emerald-500 text-white px-1.5 py-0.5 rounded">Benar</span>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="p-6 md:p-8 border-t border-brand-navy/5 bg-white">
              <button 
                onClick={() => {
                  createRoom(viewingQuiz.id);
                  setViewingQuiz(null);
                }}
                className="w-full bg-brand-orange text-white py-5 rounded-2xl font-black text-lg flex items-center justify-center gap-3 hover:bg-brand-orange/90 shadow-xl shadow-brand-orange/20 transition-all active:scale-95"
              >
                <Play className="w-6 h-6 fill-current" />
                Buka Kelas Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
