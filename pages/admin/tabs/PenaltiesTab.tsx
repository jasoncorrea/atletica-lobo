import React, { useState, useEffect } from 'react';
import { getDb, addItem, deleteItem } from '../../../services/storageService';
import { Competition, Athletic, Penalty } from '../../../types';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Trash2, ShieldAlert, History, Search, Scale, ChevronDown, Flag } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ConfirmDeleteModal } from '../../../components/ConfirmDeleteModal';

export const PenaltiesTab: React.FC<{ comp: Competition }> = ({ comp }) => {
  const [aths, setAths] = useState<Athletic[]>([]);
  const [pens, setPens] = useState<Penalty[]>([]);
  const [target, setTarget] = useState('');
  const [pts, setPts] = useState(10);
  const [reason, setReason] = useState('');
  const [penToDelete, setPenToDelete] = useState<{ id: string; label: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = () => {
    const db = getDb();
    setAths(db.athletics.filter(a => a.competitionId === comp.id));
    setPens(db.penalties.filter(p => p.competitionId === comp.id));
  };
  useEffect(() => { 
    const refresh = () => {
      const db = getDb();
      setAths(db.athletics.filter(a => a.competitionId === comp.id));
      setPens(db.penalties.filter(p => p.competitionId === comp.id));
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [comp.id]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    
    await addItem('penalties', { 
      competitionId: comp.id, 
      athleticId: target, 
      points: pts, 
      reason, 
      date: Date.now() 
    });
    
    load(); 
    setReason('');
  };

  const confirmRemove = async () => {
    if (!penToDelete) return;
    setIsDeleting(true);
    try {
      await deleteItem('penalties', penToDelete.id);
      setPenToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Danger Form */}
      <div className="lg:col-span-4 lg:sticky lg:top-24">
        <form onSubmit={add} className="bg-red-50/50 p-6 rounded-2xl border border-red-100 shadow-sm space-y-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-red-100/50 rounded-full -translate-y-12 translate-x-12 blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex items-center space-x-3 mb-2">
            <div className="p-2.5 bg-red-600 rounded-xl text-white shadow-lg shadow-red-200">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-red-900 tracking-tight text-lg leading-tight">Punir Atlética</h3>
              <p className="text-xs font-bold text-red-700 uppercase tracking-widest">Atenção: Ação Irreversível</p>
            </div>
          </div>
          
          <div className="space-y-4 relative z-10">
            <div className="relative group">
              <label className="block text-xs font-black uppercase tracking-widest text-red-900/80 mb-1.5 ml-1">Atlética Infratora</label>
              <div className="relative">
                <select 
                  className="w-full bg-white text-zinc-900 border border-red-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-red-500 focus:outline-none appearance-none cursor-pointer" 
                  value={target} 
                  onChange={e => setTarget(e.target.value)} 
                  required
                >
                  <option value="">Selecione...</option>
                  {aths.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500 pointer-events-none" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-red-900/80 mb-1.5 ml-1">Pontos Perdidos</label>
                <div className="relative">
                  <input 
                    className="w-full bg-white text-zinc-900 border border-red-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-red-500 focus:outline-none" 
                    type="number" 
                    value={pts} 
                    onChange={e => setPts(Number(e.target.value))} 
                    placeholder="0" 
                  />
                  <Scale className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-red-400 pointer-events-none" />
                </div>
              </div>
              <div className="flex flex-col justify-end">
                <div className="bg-red-100/70 p-2.5 rounded-xl text-xs font-black text-red-700 text-center uppercase tracking-widest border border-red-200">
                  Desconto Real
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-widest text-red-900/80 mb-1.5 ml-1">Motivo / Infração</label>
              <textarea 
                className="w-full bg-white text-zinc-900 border border-red-100 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-red-500 focus:outline-none min-h-[100px] resize-none" 
                value={reason} 
                onChange={e => setReason(e.target.value)} 
                placeholder="Descreva a infração cometida..." 
                required
              />
            </div>

            <button className="w-full bg-red-600 text-white py-4 rounded-xl font-black text-sm shadow-xl shadow-red-600/20 hover:bg-red-700 transition-all active:scale-95 flex items-center justify-center space-x-2">
              <AlertTriangle className="w-5 h-5" />
              <span>APLICAR PUNIÇÃO</span>
            </button>
          </div>
        </form>

        <div className="mt-6 p-6 bg-lobo-dark rounded-2xl border border-zinc-800 relative group overflow-hidden">
          <History className="absolute -right-4 -bottom-4 w-24 h-24 text-zinc-700 opacity-20 group-hover:scale-110 transition-transform duration-500" />
          <h4 className="text-xs font-black text-lobo-secondary uppercase tracking-widest mb-2 relative z-10">Compliance</h4>
          <p className="text-xs text-white/85 font-medium leading-relaxed relative z-10">
            Todas as punições são registradas com data e hora. A exclusão de uma punição restaura imediatamente os pontos no ranking público.
          </p>
        </div>
      </div>

      {/* Penalty History */}
      <div className="lg:col-span-8">
        <div className="flex items-center justify-between mb-4 px-1">
          <h3 className="text-xs font-black text-zinc-600 uppercase tracking-widest">Histórico de Infrações</h3>
          <span className="text-xs font-bold text-zinc-600 bg-zinc-100 px-2.5 py-0.5 rounded-full">{pens.length} ocorrências</span>
        </div>

        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {pens.slice().reverse().map((p, idx) => {
              const athName = aths.find(a => a.id === p.athleticId)?.name || 'Atlética Desconhecida';
              return (
                <motion.div 
                  key={p.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="group bg-white border border-zinc-100 rounded-2xl p-5 flex items-start justify-between gap-3 hover:border-red-200 hover:shadow-lg hover:shadow-red-500/5 transition-all duration-300"
                >
                  <div className="flex items-start space-x-4 min-w-0">
                    <div className="bg-red-50 w-12 h-12 rounded-xl flex items-center justify-center border border-red-100 flex-shrink-0">
                      <span className="font-black text-red-600 text-sm">-{p.points}</span>
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-black text-zinc-900 tracking-tight text-base mb-1">
                        {athName}
                      </h4>
                      <p className="text-xs font-bold text-zinc-600 mb-3 flex items-center gap-1.5 uppercase tracking-wide">
                        <Flag className="w-3.5 h-3.5 shrink-0" />
                        <span>{p.reason}</span>
                      </p>
                      <div className="flex items-center space-x-3 text-xs font-black text-zinc-500 uppercase tracking-wider">
                        <span>{new Date(p.date || Date.now()).toLocaleDateString('pt-BR')}</span>
                        <span>•</span>
                        <span>{new Date(p.date || Date.now()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <button 
                      type="button"
                      onClick={() => setPenToDelete({ id: p.id, label: `${athName} (-${p.points} pts)` })}
                      aria-label={`Excluir punição de ${athName}`}
                      title="Excluir punição"
                      className="w-11 h-11 flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white active:scale-95 rounded-xl transition-all shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {pens.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 bg-emerald-50/40 border border-dashed border-emerald-200 rounded-3xl text-emerald-700">
              <History className="w-12 h-12 mb-4 text-emerald-500" />
              <p className="text-sm font-bold uppercase tracking-widest">Nenhuma punição registrada. Fair Play!</p>
            </div>
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={!!penToDelete}
        title="Excluir Punição"
        itemName={penToDelete?.label || ''}
        description="A exclusão restaurará os pontos no ranking."
        isLoading={isDeleting}
        onCancel={() => !isDeleting && setPenToDelete(null)}
        onConfirm={confirmRemove}
      />
    </div>
  );
};
