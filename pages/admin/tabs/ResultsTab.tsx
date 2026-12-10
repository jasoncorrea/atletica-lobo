
import React, { useState, useEffect } from 'react';
import { getDb, addItem, updateItem, deleteItem } from '../../../services/storageService';
import { Competition, Modality, Athletic, Result, BracketMatch } from '../../../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  ChevronRight, 
  RotateCcw, 
  Save, 
  Layout, 
  List as ListIcon, 
  Search,
  CheckCircle2,
  Medal,
  Award,
  ChevronDown,
  Edit2,
  AlertTriangle,
  Trash2,
  X
} from 'lucide-react';
import { cn } from '../../../lib/utils';

const COLLECTIVE_MODALITIES = [
  'Vôlei de Praia', 'Voleibol', 'Tênis', 'Basquetebol', 
  'Futebol', 'Futsal', 'Handebol'
];

export const ResultsTab: React.FC<{ comp: Competition }> = ({ comp }) => {
  const [mods, setMods] = useState<Modality[]>([]);
  const [aths, setAths] = useState<Athletic[]>([]);
  const [resultsList, setResultsList] = useState<Result[]>([]);
  
  const [selMod, setSelMod] = useState('');
  const [rankings, setRankings] = useState<Record<number, string>>({});
  const [inputMode, setInputMode] = useState<'manual' | 'bracket'>('manual');

  const [oitavas, setOitavas] = useState<BracketMatch[]>(Array(8).fill({ p1: null, p2: null, winner: null }));
  const [quarters, setQuarters] = useState<BracketMatch[]>(Array(4).fill({ p1: null, p2: null, winner: null }));
  const [semis, setSemis] = useState<BracketMatch[]>(Array(2).fill({ p1: null, p2: null, winner: null }));
  const [final, setFinal] = useState<BracketMatch>({ p1: null, p2: null, winner: null });
  const [confirmDelete, setConfirmDelete] = useState<Result | null>(null);

  useEffect(() => {
    loadData();
    const handleStorageUpdate = () => {
      loadData();
    };
    window.addEventListener('storage', handleStorageUpdate);
    return () => {
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, [comp]);

  const loadData = () => {
    const db = getDb();
    setMods(db.modalities.filter(m => m.competitionId === comp.id));
    setAths(db.athletics.filter(a => a.competitionId === comp.id));
    const rawResults = db.results.filter(r => r.competitionId === comp.id);
    const uniqueResults = Array.from(new Map(rawResults.map(r => [r.id, r])).values());
    setResultsList(uniqueResults);
  };

  const isCollective = (modId: string) => {
    const mod = mods.find(m => m.id === modId);
    if (!mod) return false;
    return COLLECTIVE_MODALITIES.some(name => mod.name.includes(name));
  };

  const resetBracket = () => {
    setOitavas(Array(8).fill({ p1: null, p2: null, winner: null }));
    setQuarters(Array(4).fill({ p1: null, p2: null, winner: null }));
    setSemis(Array(2).fill({ p1: null, p2: null, winner: null }));
    setFinal({ p1: null, p2: null, winner: null });
  };

  const handleOitavasSelect = (matchIdx: number, slot: 'p1' | 'p2', athId: string) => {
    const newO = [...oitavas];
    newO[matchIdx] = { ...newO[matchIdx], [slot]: athId, winner: null };
    setOitavas(newO);
    updateQuartersFromOitavas(newO);
  };

  const handleOitavasWinner = (matchIdx: number, winnerId: string | null) => {
    const newO = [...oitavas];
    newO[matchIdx] = { ...newO[matchIdx], winner: winnerId };
    setOitavas(newO);
    updateQuartersFromOitavas(newO);
  };

  const updateQuartersFromOitavas = (currentOitavas: BracketMatch[]) => {
    const newQ = [...quarters];
    for (let i = 0; i < 4; i++) {
      newQ[i] = { p1: currentOitavas[i * 2].winner, p2: currentOitavas[i * 2 + 1].winner, winner: null };
    }
    setQuarters(newQ);
    updateSemisFromQuarters(newQ);
  };

  const handleQuarterWinner = (matchIdx: number, winnerId: string | null) => {
    const newQ = [...quarters];
    newQ[matchIdx] = { ...newQ[matchIdx], winner: winnerId };
    setQuarters(newQ);
    updateSemisFromQuarters(newQ);
  };

  const updateSemisFromQuarters = (currentQuarters: BracketMatch[]) => {
    const newS = [...semis];
    newS[0] = { p1: currentQuarters[0].winner, p2: currentQuarters[1].winner, winner: null };
    newS[1] = { p1: currentQuarters[2].winner, p2: currentQuarters[3].winner, winner: null };
    setSemis(newS);
    setFinal({ p1: null, p2: null, winner: null });
  };

  const handleSemiWinner = (matchIdx: number, winnerId: string | null) => {
    const newS = [...semis];
    newS[matchIdx] = { ...newS[matchIdx], winner: winnerId };
    setSemis(newS);
    updateFinalFromSemis(newS);
  };

  const updateFinalFromSemis = (currentSemis: BracketMatch[]) => {
    setFinal({ p1: currentSemis[0].winner, p2: currentSemis[1].winner, winner: null });
  };

  const handleFinalWinner = (winnerId: string | null) => {
    setFinal({ ...final, winner: winnerId });
  };

  const calculateRankingFromBracket = (): Record<number, string> => {
    const r: Record<number, string> = {};
    const championId = final.winner;
    if (!championId) return {}; 
    r[1] = championId;
    const viceId = final.p1 === championId ? final.p2 : final.p1;
    if (viceId) r[2] = viceId;
    let semiOfChampion = -1;
    if (semis[0].winner === championId) semiOfChampion = 0;
    else if (semis[1].winner === championId) semiOfChampion = 1;
    if (semiOfChampion !== -1) {
      const sMatch = semis[semiOfChampion];
      const thirdPlaceId = sMatch.p1 === championId ? sMatch.p2 : sMatch.p1;
      if (thirdPlaceId) r[3] = thirdPlaceId;
      const otherSemiIdx = semiOfChampion === 0 ? 1 : 0;
      const otherSMatch = semis[otherSemiIdx];
      const fourthPlaceId = otherSMatch.p1 === viceId ? otherSMatch.p2 : otherSMatch.p1;
      if (fourthPlaceId) r[4] = fourthPlaceId;
    }
    let pos = 5;
    // Quartas losers -> 5-8
    quarters.forEach(q => {
      if (q.winner && q.p1 && q.p2) {
        const loser = q.winner === q.p1 ? q.p2 : q.p1;
        r[pos] = loser;
        pos++;
      }
    });
    // Oitavas losers -> 9-16
    oitavas.forEach(o => {
      if (o.winner && o.p1 && o.p2) {
        const loser = o.winner === o.p1 ? o.p2 : o.p1;
        r[pos] = loser;
        pos++;
      }
    });
    return r;
  };

  const generateBracketFromRankings = (r: Record<number, string>): {
    oitavas: BracketMatch[];
    quarters: BracketMatch[];
    semis: BracketMatch[];
    final: BracketMatch;
  } => {
    const champion = r[1] || null;
    const vice = r[2] || null;
    const third = r[3] || null;
    const fourth = r[4] || null;
    const fifth = r[5] || null;
    const sixth = r[6] || null;
    const seventh = r[7] || null;
    const eighth = r[8] || null;

    // 1. Final
    const finalMatch: BracketMatch = {
      p1: champion,
      p2: vice,
      winner: champion
    };

    // 2. Semis
    const semiMatches: BracketMatch[] = [
      { p1: champion, p2: third, winner: champion },
      { p1: vice, p2: fourth, winner: vice }
    ];

    // 3. Quarters
    const quarterMatches: BracketMatch[] = [
      { p1: champion, p2: fifth, winner: champion },
      { p1: third, p2: sixth, winner: third },
      { p1: vice, p2: seventh, winner: vice },
      { p1: fourth, p2: eighth, winner: fourth }
    ];

    // 4. Oitavas
    const oitavasMatches: BracketMatch[] = [
      { p1: champion, p2: null, winner: champion },
      { p1: fifth, p2: null, winner: fifth },
      { p1: third, p2: null, winner: third },
      { p1: sixth, p2: null, winner: sixth },
      { p1: vice, p2: null, winner: vice },
      { p1: seventh, p2: null, winner: seventh },
      { p1: fourth, p2: null, winner: fourth },
      { p1: eighth, p2: null, winner: eighth }
    ];

    return {
      oitavas: oitavasMatches,
      quarters: quarterMatches,
      semis: semiMatches,
      final: finalMatch
    };
  };

  const save = async () => {
    if (!selMod) return;
    let finalRanking = rankings;
    let isPartial = false;
    let currentBracketState = undefined;

    if (inputMode === 'bracket') {
      if (!final.winner) {
        isPartial = true;
      }
      finalRanking = calculateRankingFromBracket();
      currentBracketState = {
        oitavas,
        quarters,
        semis,
        final
      };
    } else {
      // Manual list input mode
      // Auto-generate bracket state from direct list input so they're in sync
      const generated = generateBracketFromRankings(rankings);
      currentBracketState = generated;
      
      // Update component state as well so UI is immediately updated
      setOitavas(generated.oitavas);
      setQuarters(generated.quarters);
      setSemis(generated.semis);
      setFinal(generated.final);
    }
    
    const db = getDb();
    const existing = db.results.find(r => r.competitionId === comp.id && r.modalityId === selMod);
    
    const resultData: Partial<Result> = { 
      competitionId: comp.id, 
      modalityId: selMod, 
      ranking: finalRanking,
      inputMode: inputMode,
      bracketState: currentBracketState
    };

    if (existing) {
      await updateItem('results', existing.id, resultData);
    } else {
      await addItem('results', resultData);
    }

    loadData();
    
    if (isPartial) {
      alert("Chaveamento parcial salvo com sucesso! O progresso foi mantido, e o ranking será gerado e as pontuações recalculadas quando o campeão for definido.");
    } else {
      alert("Resultados publicados e salvos com sucesso!");
    }
  };

  const handleDelete = async (id: string) => {
    await deleteItem('results', id);
    setConfirmDelete(null);
    loadData();
    const deletedResult = resultsList.find(r => r.id === id);
    if (deletedResult && selMod === deletedResult.modalityId) {
      setSelMod('');
      setRankings({});
      resetBracket();
    }
  };

  const handleEdit = (result: Result) => {
    setSelMod(result.modalityId);
    const mode = result.inputMode || 'manual';
    setInputMode(mode);
    setRankings(result.ranking);
    if (result.bracketState) {
      setOitavas(result.bracketState.oitavas || Array(8).fill({ p1: null, p2: null, winner: null }));
      setQuarters(result.bracketState.quarters || Array(4).fill({ p1: null, p2: null, winner: null }));
      setSemis(result.bracketState.semis || Array(2).fill({ p1: null, p2: null, winner: null }));
      setFinal(result.bracketState.final || { p1: null, p2: null, winner: null });
    } else {
      resetBracket();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getModalityName = (id: string) => {
    const m = mods.find(m => m.id === id);
    if (!m) return 'Desconhecida';
    return `${m.name} (${m.gender})`;
  };

  const getWinnerName = (result: Result) => {
    const winnerId = result.ranking[1];
    if (!winnerId) return 'Sem campeão';
    const winner = aths.find(a => a.id === winnerId);
    return winner?.name || '---';
  };

  const RenderTeamBox = ({ 
    athId, 
    isWinner, 
    onClick, 
    placeholder,
    className 
  }: { 
    athId: string | null, 
    isWinner: boolean, 
    onClick: () => void, 
    placeholder: string,
    className?: string
  }) => {
    const ath = athId ? aths.find(a => a.id === athId) : null;
    return (
      <motion.div 
        whileHover={{ x: 2 }}
        onClick={onClick}
        className={cn(
          "relative group border rounded-xl px-3 py-2 text-xs cursor-pointer select-none transition-all duration-300 shadow-sm",
          !athId ? "bg-zinc-50 text-zinc-400 border-dashed border-zinc-300" : "bg-white border-zinc-200 hover:border-zinc-400",
          isWinner && "bg-green-50 border-green-500 ring-1 ring-green-500 text-green-900 font-black",
          className
        )}
      >
        <div className="flex items-center justify-between">
          <span className="truncate max-w-[120px]">{ath ? ath.name : placeholder}</span>
          {isWinner && <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 ml-1" />}
        </div>
        {isWinner && (
          <div className="absolute -top-1 -right-1">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="bg-green-500 w-2 h-2 rounded-full border border-white" />
          </div>
        )}
      </motion.div>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
      {/* Editor Area */}
      <div className="xl:col-span-8 min-w-0 flex flex-col gap-6">
        <section className="bg-white p-5 md:p-8 rounded-2xl border border-zinc-200 shadow-sm min-w-0">
          <header className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-lobo-primary/10 rounded-xl text-lobo-primary">
                <Medal className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-zinc-900 tracking-tight">Gestão de Resultados</h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Lançamento por modalidade</p>
              </div>
            </div>
            
            {selMod && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => { setSelMod(''); setRankings({}); resetBracket(); }}
                className="text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-600 flex items-center gap-1 bg-zinc-50 px-3 py-1.5 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </motion.button>
            )}
          </header>
          
          <div className="space-y-6">
            <div className="relative group">
              <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">Modalidade Alvo</label>
              <div className="relative">
                <select 
                  className="w-full bg-zinc-50 text-zinc-900 border border-zinc-200 rounded-xl px-5 py-4 text-sm font-bold focus:ring-2 focus:ring-lobo-primary focus:outline-none appearance-none cursor-pointer group-hover:bg-zinc-100 transition-colors" 
                  value={selMod} 
                  onChange={e => { 
                    setSelMod(e.target.value); 
                    const existing = resultsList.find(r => r.modalityId === e.target.value);
                    if (existing) {
                      setRankings(existing.ranking);
                      const mode = existing.inputMode || 'manual';
                      setInputMode(mode);
                      if (existing.bracketState) {
                        setOitavas(existing.bracketState.oitavas || Array(8).fill({ p1: null, p2: null, winner: null }));
                        setQuarters(existing.bracketState.quarters || Array(4).fill({ p1: null, p2: null, winner: null }));
                        setSemis(existing.bracketState.semis || Array(2).fill({ p1: null, p2: null, winner: null }));
                        setFinal(existing.bracketState.final || { p1: null, p2: null, winner: null });
                      } else {
                        resetBracket();
                      }
                    } else {
                      setRankings({});
                      resetBracket();
                      setInputMode('manual');
                    }
                  }}
                >
                  <option value="">Selecione uma modalidade para gerenciar</option>
                  {mods.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.gender}) {resultsList.some(r => r.modalityId === m.id) ? '✓' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400 pointer-events-none" />
              </div>
            </div>

            <AnimatePresence mode="wait">
              {selMod && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-6 overflow-hidden"
                >
                  {/* Permitir trocar de modo (Lista Direta vs Chaveamento) para todas as modalidades */}
                  <div className="flex w-full sm:inline-flex sm:w-auto p-1 bg-zinc-100 rounded-xl border border-zinc-200">
                    <button 
                      onClick={() => {
                        if (inputMode === 'bracket') {
                          const bracketRanking = calculateRankingFromBracket();
                          setRankings(bracketRanking);
                        }
                        setInputMode('manual');
                      }}
                      className={cn(
                        "flex-1 sm:flex-none justify-center flex items-center space-x-2 px-4 sm:px-6 py-2.5 sm:py-2 rounded-lg text-xs font-bold transition-all",
                        inputMode === 'manual' ? "bg-white text-lobo-primary shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                      )}
                    >
                      <ListIcon className="w-4 h-4" />
                      <span>Lista Direta</span>
                    </button>
                    <button 
                      onClick={() => {
                        if (inputMode === 'manual') {
                          const generated = generateBracketFromRankings(rankings);
                          setOitavas(generated.oitavas);
                          setQuarters(generated.quarters);
                          setSemis(generated.semis);
                          setFinal(generated.final);
                        }
                        setInputMode('bracket');
                      }}
                      className={cn(
                        "flex-1 sm:flex-none justify-center flex items-center space-x-2 px-4 sm:px-6 py-2.5 sm:py-2 rounded-lg text-xs font-bold transition-all",
                        inputMode === 'bracket' ? "bg-white text-lobo-primary shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                      )}
                    >
                      <Layout className="w-4 h-4" />
                      <span>Chaveamento</span>
                    </button>
                  </div>

                  {inputMode === 'manual' ? (
                    <motion.div 
                      layout
                      className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 sm:p-6 bg-zinc-50 rounded-2xl border border-zinc-200"
                    >
                      {[1,2,3,4,5,6,7,8].map(r => (
                        <div key={r} className="flex items-center space-x-3 group">
                          <div className={cn(
                            "w-10 h-10 flex items-center justify-center rounded-xl font-black text-sm border shadow-sm",
                            r === 1 && "bg-amber-500 text-white border-amber-600",
                            r === 2 && "bg-zinc-200 text-zinc-600 border-zinc-300",
                            r === 3 && "bg-orange-700 text-white border-orange-800",
                            r > 3 && "bg-white text-zinc-400 border-zinc-200"
                          )}>
                            {r}º
                          </div>
                          <div className="relative flex-grow">
                            <select 
                              className="w-full bg-white text-zinc-900 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-lobo-primary focus:outline-none appearance-none cursor-pointer transition-all" 
                              value={rankings[r] || ''} 
                              onChange={e => setRankings({...rankings, [r]: e.target.value})}
                            >
                              <option value="">Selecione...</option>
                              {aths.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                            </select>
                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-300 pointer-events-none" />
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div 
                      layout
                      className="bg-lobo-dark p-4 sm:p-8 rounded-2xl border border-zinc-800 overflow-x-auto relative"
                    >
                      <div className="absolute inset-0 opacity-5 pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:24px_24px]" />
                      
                      <div className="min-w-[1200px] flex justify-between gap-12 relative z-10">
                        {/* OITAVAS */}
                        <div className="flex flex-col justify-around gap-4 w-64">
                          <h4 className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.3em] text-center border-b border-zinc-800 pb-2 mb-4">Oitavas de Final</h4>
                          {oitavas.map((o, idx) => (
                            <div key={idx} className="relative">
                              <div className="flex flex-col gap-1.5 p-3 bg-zinc-800/50 rounded-2xl border border-zinc-700 shadow-xl backdrop-blur-sm">
                                <div className="flex items-center gap-2">
                                  <select 
                                    className="bg-zinc-900 text-white text-[10px] font-bold border border-zinc-700 rounded-lg px-2 py-2 md:py-1 flex-grow outline-none focus:border-lobo-primary transition-colors min-w-0"
                                    value={o.p1 || ''} 
                                    onChange={(e) => handleOitavasSelect(idx, 'p1', e.target.value)}
                                  >
                                    <option value="">Time A</option>
                                    {aths.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                  </select>
                                  <button 
                                    onClick={() => o.p1 && handleOitavasWinner(idx, o.p1)}
                                    className={cn(
                                      "w-11 h-11 md:w-5 md:h-5 shrink-0 rounded-lg border border-zinc-600 flex items-center justify-center transition-all",
                                      o.winner === o.p1 ? "bg-green-500 border-green-400 text-white shadow-[0_0_10px_rgba(34,197,94,0.3)]" : "bg-zinc-950 hover:border-zinc-500"
                                    )}
                                  >
                                    <Trophy className="w-3.5 h-3.5 md:w-3 md:h-3" />
                                  </button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <select 
                                    className="bg-zinc-900 text-white text-[10px] font-bold border border-zinc-700 rounded-lg px-2 py-2 md:py-1 flex-grow outline-none focus:border-lobo-primary transition-colors min-w-0"
                                    value={o.p2 || ''} 
                                    onChange={(e) => handleOitavasSelect(idx, 'p2', e.target.value)}
                                  >
                                    <option value="">Time B</option>
                                    {aths.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                  </select>
                                  <button 
                                    onClick={() => o.p2 && handleOitavasWinner(idx, o.p2)}
                                    className={cn(
                                      "w-11 h-11 md:w-5 md:h-5 shrink-0 rounded-lg border border-zinc-600 flex items-center justify-center transition-all",
                                      o.winner === o.p2 ? "bg-green-500 border-green-400 text-white shadow-[0_0_10px_rgba(34,197,94,0.3)]" : "bg-zinc-950 hover:border-zinc-500"
                                    )}
                                  >
                                    <Trophy className="w-3.5 h-3.5 md:w-3 md:h-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="absolute left-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                            </div>
                          ))}
                        </div>

                        {/* QUARTAS */}
                        <div className="flex flex-col justify-around gap-8 w-64 pt-8">
                          <h4 className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.3em] text-center border-b border-zinc-800 pb-2 mb-4">Quartas de Final</h4>
                          {quarters.map((q, idx) => (
                            <div key={idx} className="relative">
                              <div className="absolute right-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                              <div className="flex flex-col gap-3 p-4 bg-zinc-800/80 rounded-2xl border border-zinc-700 shadow-2xl">
                                <RenderTeamBox 
                                    athId={q.p1} 
                                    isWinner={q.winner === q.p1 && !!q.p1} 
                                    onClick={() => q.p1 && handleQuarterWinner(idx, q.p1)} 
                                    placeholder="Vencedor O" 
                                    className="bg-zinc-900 border-zinc-700 text-zinc-300"
                                  />
                                  <div className="flex items-center gap-3 px-2">
                                    <div className="h-px flex-grow bg-zinc-700 opacity-30" />
                                    <span className="text-[8px] font-black text-zinc-500 uppercase">VS</span>
                                    <div className="h-px flex-grow bg-zinc-700 opacity-30" />
                                  </div>
                                  <RenderTeamBox 
                                    athId={q.p2} 
                                    isWinner={q.winner === q.p2 && !!q.p2} 
                                    onClick={() => q.p2 && handleQuarterWinner(idx, q.p2)} 
                                    placeholder="Vencedor O" 
                                    className="bg-zinc-900 border-zinc-700 text-zinc-300"
                                  />
                              </div>
                              <div className="absolute left-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                            </div>
                          ))}
                        </div>

                        {/* SEMIS */}
                        <div className="flex flex-col justify-around gap-16 w-64 pt-12">
                           <h4 className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.3em] text-center border-b border-zinc-800 pb-2 mb-4">Semifinais</h4>
                           {semis.map((s, idx) => (
                             <div key={idx} className="relative">
                               <div className="absolute right-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                               <div className="flex flex-col gap-3 p-4 bg-zinc-800/80 rounded-2xl border border-zinc-700 shadow-2xl">
                                  <RenderTeamBox 
                                    athId={s.p1} 
                                    isWinner={s.winner === s.p1 && !!s.p1} 
                                    onClick={() => s.p1 && handleSemiWinner(idx, s.p1)} 
                                    placeholder="Vencedor Q" 
                                    className="bg-zinc-900 border-zinc-700 text-zinc-300"
                                  />
                                  <div className="flex items-center gap-3 px-2">
                                    <div className="h-px flex-grow bg-zinc-700 opacity-30" />
                                    <span className="text-[8px] font-black text-zinc-500 uppercase">VS</span>
                                    <div className="h-px flex-grow bg-zinc-700 opacity-30" />
                                  </div>
                                  <RenderTeamBox 
                                    athId={s.p2} 
                                    isWinner={s.winner === s.p2 && !!s.p2} 
                                    onClick={() => s.p2 && handleSemiWinner(idx, s.p2)} 
                                    placeholder="Vencedor Q" 
                                    className="bg-zinc-900 border-zinc-700 text-zinc-300"
                                  />
                               </div>
                               <div className="absolute left-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                             </div>
                           ))}
                        </div>

                        {/* FINAL */}
                        <div className="flex flex-col justify-center gap-8 w-64">
                          <div className="text-center">
                            <div className="inline-flex items-center space-x-2 bg-amber-500/10 px-4 py-1.5 rounded-full border border-amber-500/20 mb-6">
                              <Trophy className="w-4 h-4 text-amber-500" />
                              <span className="text-[10px] font-black text-amber-500 uppercase tracking-[0.4em]">Grande Final</span>
                            </div>
                          </div>
                          
                          <div className="relative">
                            <div className="absolute right-full top-1/2 w-6 h-px bg-zinc-700 -translate-y-px" />
                            <div className="bg-gradient-to-b from-amber-500/10 to-transparent p-6 rounded-3xl border border-amber-500/30 shadow-[0_0_40px_rgba(245,158,11,0.05)] flex flex-col gap-4">
                                <RenderTeamBox 
                                  athId={final.p1} 
                                  isWinner={final.winner === final.p1 && !!final.p1} 
                                  onClick={() => final.p1 && handleFinalWinner(final.p1)} 
                                  placeholder="Finalista A" 
                                  className="bg-zinc-950 border-amber-900/50 text-zinc-100"
                                />
                                <div className="text-center text-[10px] font-black text-amber-500/50 uppercase tracking-widest italic">O Campeão</div>
                                <RenderTeamBox 
                                  athId={final.p2} 
                                  isWinner={final.winner === final.p2 && !!final.p2} 
                                  onClick={() => final.p2 && handleFinalWinner(final.p2)} 
                                  placeholder="Finalista B" 
                                  className="bg-zinc-950 border-amber-900/50 text-zinc-100"
                                />
                            </div>
                          </div>

                          {final.winner && (
                            <motion.div 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="mt-12 text-center p-4 bg-amber-500 rounded-2xl shadow-[0_0_20px_rgba(245,158,11,0.4)]"
                            >
                              <div className="text-[10px] font-black text-amber-950 uppercase tracking-widest opacity-70">Campeão Absoluto</div>
                              <Award className="w-8 h-8 text-amber-950 mx-auto my-1" />
                              <div className="font-black text-lg text-amber-950 tracking-tight leading-tight">
                                {aths.find(a => a.id === final.winner)?.name}
                              </div>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <motion.button 
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={save} 
                    className="w-full bg-lobo-secondary text-lobo-dark py-5 rounded-2xl font-black text-lg shadow-xl shadow-lobo-secondary/20 mt-4 flex items-center justify-center space-x-3 transition-opacity hover:opacity-90"
                  >
                    <Save className="w-6 h-6" />
                    <span>PUBLICAR RESULTADOS</span>
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      {/* History Area */}
      <div className="xl:col-span-4 min-w-0 flex flex-col gap-6">
        <section className="bg-zinc-50 p-6 rounded-2xl border border-zinc-200 min-h-[400px]">
          <header className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <RotateCcw className="w-4 h-4 text-zinc-400" />
              <h3 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Atividade Recente</h3>
            </div>
            <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-2 py-0.5 rounded-full">{resultsList.length} total</span>
          </header>
          
          <div className="space-y-3">
            {resultsList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-zinc-400 opacity-50 grayscale">
                <Search className="w-12 h-12 mb-3" />
                <p className="text-xs font-bold uppercase tracking-widest">Nenhum registro</p>
              </div>
            ) : (
              resultsList.slice().reverse().map(r => (
                <motion.div 
                  key={r.id} 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => handleEdit(r)}
                  className={cn(
                    "bg-white p-4 rounded-xl border border-zinc-100 shadow-sm cursor-pointer group transition-all duration-300",
                    selMod === r.modalityId ? "ring-2 ring-lobo-primary ring-offset-2" : "hover:border-zinc-300 hover:shadow-md"
                  )}
                >
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-black text-zinc-600 uppercase tracking-widest mb-1">Resultado Final</span>
                      <span className="font-black text-sm text-zinc-900 tracking-tight truncate">{getModalityName(r.modalityId)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(r);
                        }}
                        aria-label={`Editar resultado de ${getModalityName(r.modalityId)}`}
                        className="w-11 h-11 flex items-center justify-center bg-zinc-100 hover:bg-lobo-primary hover:text-white rounded-xl text-zinc-700 active:scale-90 transition-all"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDelete(r);
                        }}
                        aria-label={`Apagar resultado de ${getModalityName(r.modalityId)}`}
                        className="w-11 h-11 flex items-center justify-center bg-red-50 hover:bg-red-600 hover:text-white rounded-xl text-red-600 active:scale-90 transition-all"
                        title="Apagar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 pt-2 border-t border-zinc-50">
                    <Award className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-bold text-zinc-700 truncate">{getWinnerName(r)}</span>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </section>

        <div className="p-6 bg-amber-50 rounded-2xl border border-amber-100 grayscale opacity-50 select-none">
          <div className="flex items-center space-x-3 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <h4 className="text-[10px] font-black text-amber-900 uppercase tracking-widest">Consistência de Dados</h4>
          </div>
          <p className="text-[10px] font-medium text-amber-800 leading-relaxed">
            Ao salvar um resultado, a pontuação é recalculada instantaneamente para todas as atléticas citadas no ranking desta modalidade.
          </p>
        </div>
      </div>

      {/* Modal de Confirmação de Exclusão */}
      <AnimatePresence>
        {confirmDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDelete(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-white rounded-[2.5rem] shadow-2xl z-[101] overflow-hidden border border-zinc-100"
            >
              <div className="p-6 sm:p-8 pb-4 flex items-center justify-between border-b border-zinc-50">
                <div className="flex items-center space-x-3 text-red-500">
                  <div className="p-2.5 bg-red-50 rounded-2xl">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-zinc-900 leading-none">Excluir Resultado</h3>
                    <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Ação Irreversível</span>
                  </div>
                </div>
                <button 
                  onClick={() => setConfirmDelete(null)} 
                  className="w-11 h-11 md:w-8 md:h-8 flex items-center justify-center rounded-full hover:bg-zinc-100 transition-colors"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <p className="text-zinc-500 text-xs font-semibold leading-relaxed">
                  Tem certeza que deseja apagar o resultado da modalidade <span className="font-bold text-zinc-900 uppercase">{getModalityName(confirmDelete.modalityId)}</span>? Esta ação irá remover o resultado e recalcular a pontuação do campeonato.
                </p>

                <div className="flex gap-3">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="flex-1 py-3.5 bg-zinc-100 text-zinc-600 font-bold text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all text-center"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => handleDelete(confirmDelete.id)}
                    className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-widest rounded-2xl active:scale-95 transition-all text-center shadow-lg shadow-red-600/20"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
