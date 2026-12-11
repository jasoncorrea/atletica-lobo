import React, { useState, useEffect } from 'react';
import { getDb, addItem, deleteItem, updateItem } from '../../../services/storageService';
import { ShareMember, SharePost, ShareRecord } from '../../../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Share2, 
  UserPlus, 
  Trash2, 
  Plus, 
  Hash, 
  Link as LinkIcon, 
  FileText,
  User,
  Users,
  Search,
  Sparkles,
  TrendingUp,
  BarChart2,
  Trophy,
  PieChart as PieIcon,
  Zap,
  Copy,
  Check,
  AlertTriangle,
  X
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';

export const MarketingTab: React.FC = () => {
  const [members, setMembers] = useState<ShareMember[]>([]);
  const [posts, setPosts] = useState<SharePost[]>([]);
  const [records, setRecords] = useState<ShareRecord[]>([]);
  
  // Member Form
  const [memberName, setMemberName] = useState('');
  
  // Post Form
  const [postTitle, setPostTitle] = useState('');
  const [postLink, setPostLink] = useState('');

  // Delete Confirmation Modal
  const [confirmDelete, setConfirmDelete] = useState<
    | { type: 'member'; item: ShareMember; linkedRecordIds: string[] }
    | { type: 'post'; item: SharePost; linkedRecordIds: string[] }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = () => {
    const db = getDb();
    
    const rawMembers = db.shareMembers || [];
    const uniqueMembers = Array.from(new Map(rawMembers.map(m => [m.id, m])).values());
    setMembers(uniqueMembers);
    
    const rawPosts = db.sharePosts || [];
    const uniquePosts = Array.from(new Map(rawPosts.map(p => [p.id, p])).values());
    setPosts(uniquePosts);
    
    const rawRecords = db.shareRecords || [];
    const uniqueRecords = Array.from(new Map(rawRecords.map(r => [r.id, r])).values());
    setRecords(uniqueRecords);
  };

  useEffect(() => {
    load();
    const handleStorage = () => load();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Stats Calculations
  const validMemberIds = new Set(members.map(m => m.id));
  const validPostIds = new Set(posts.map(p => p.id));

  const validPairs = new Map<string, { memberId: string; postId: string }>();
  for (const r of records) {
    if (r.shared === false) continue;
    if (!r.memberId || !r.postId) continue;
    if (!validMemberIds.has(r.memberId) || !validPostIds.has(r.postId)) continue;
    const pairKey = JSON.stringify([r.memberId, r.postId]);
    if (!validPairs.has(pairKey)) {
      validPairs.set(pairKey, { memberId: r.memberId, postId: r.postId });
    }
  }
  const validRecords = Array.from(validPairs.values());

  const memberNameById = new Map(members.map(m => [m.id, m.name]));

  const memberStats = members.map(m => ({
    id: m.id,
    name: m.name,
    shares: validRecords.filter(r => r.memberId === m.id).length
  })).sort((a, b) => b.shares - a.shares);

  const impactChartHeight = Math.max(350, memberStats.length * 44);

  const totalPossibleShares = members.length * posts.length;
  const currentTotalShares = validRecords.length;
  const healthRatio = totalPossibleShares > 0 ? (currentTotalShares / totalPossibleShares) * 100 : 0;

  const topMember = memberStats[0]?.shares > 0 ? memberStats[0] : null;

  const postStats = posts.map(p => ({
    name: p.title.substring(0, 15) + (p.title.length > 15 ? '...' : ''),
    shares: validRecords.filter(r => r.postId === p.id).length
  }));

  const COLORS = ['#E38702', '#1e1b4b', '#ecfdf5', '#f8fafc'];

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName) return;
    
    await addItem('shareMembers', {
      name: memberName.toUpperCase()
    });
    
    setMemberName('');
    load();
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle) return;
    
    await addItem('sharePosts', {
      title: postTitle.toUpperCase(),
      link: postLink || null,
      date: Date.now()
    });
    
    setPostTitle('');
    setPostLink('');
    load();
  };

  const requestRemoveMember = (member: ShareMember) => {
    const allRecords = Array.from(
      new Map([...(getDb().shareRecords || []), ...records].map(r => [r.id, r])).values()
    );
    const linkedRecordIds = allRecords
      .filter(r => r.memberId === member.id || r.id.startsWith(`${member.id}_`))
      .map(r => r.id);
    setDeleteError(null);
    setConfirmDelete({ type: 'member', item: member, linkedRecordIds });
  };

  const requestRemovePost = (post: SharePost) => {
    const allRecords = Array.from(
      new Map([...(getDb().shareRecords || []), ...records].map(r => [r.id, r])).values()
    );
    const linkedRecordIds = allRecords
      .filter(r => r.postId === post.id || r.id.endsWith(`_${post.id}`))
      .map(r => r.id);
    setDeleteError(null);
    setConfirmDelete({ type: 'post', item: post, linkedRecordIds });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const allRecords = Array.from(
        new Map([...(getDb().shareRecords || []), ...records].map(r => [r.id, r])).values()
      );

      if (confirmDelete.type === 'member') {
        const memberId = confirmDelete.item.id;
        const linkedIds = Array.from(
          new Set([
            ...confirmDelete.linkedRecordIds,
            ...allRecords
              .filter(r => r.memberId === memberId || r.id.startsWith(`${memberId}_`))
              .map(r => r.id),
          ])
        );
        await Promise.all([
          deleteItem('shareMembers', memberId),
          ...linkedIds.map(id => deleteItem('shareRecords', id)),
        ]);
      } else {
        const postId = confirmDelete.item.id;
        const linkedIds = Array.from(
          new Set([
            ...confirmDelete.linkedRecordIds,
            ...allRecords
              .filter(r => r.postId === postId || r.id.endsWith(`_${postId}`))
              .map(r => r.id),
          ])
        );
        await Promise.all([
          deleteItem('sharePosts', postId),
          ...linkedIds.map(id => deleteItem('shareRecords', id)),
        ]);
      }

      setConfirmDelete(null);
      load();
    } catch (err: any) {
      let msg = 'Erro ao excluir no Firestore. Tente novamente.';
      if (err?.message) {
        try {
          const parsed = JSON.parse(err.message);
          msg = parsed?.error ? `Erro ao excluir no Firestore: ${parsed.error}` : `Erro ao excluir no Firestore: ${err.message}`;
        } catch {
          msg = `Erro ao excluir no Firestore: ${err.message}`;
        }
      }
      setDeleteError(msg);
      load();
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleShare = async (memberId: string, postId: string) => {
    const recordId = `${memberId}_${postId}`;
    const existingRecord = records.find(r => r.id === recordId || (r.memberId === memberId && r.postId === postId));
    
    if (existingRecord) {
      if (existingRecord.shared) {
         await deleteItem('shareRecords', existingRecord.id);
      } else {
         await updateItem('shareRecords', existingRecord.id, { shared: true });
      }
    } else {
      await addItem('shareRecords', {
        id: recordId,
        memberId,
        postId,
        shared: true
      }, recordId);
    }
    load();
  };

  return (
    <div className="space-y-12 animate-fade-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h2 className="text-2xl sm:text-4xl font-black text-zinc-900 tracking-tighter uppercase leading-none flex items-center gap-3 sm:gap-4">
             <div className="w-12 h-12 bg-cyan-500 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-cyan-500/20 shrink-0">
                <Share2 className="w-7 h-7" />
             </div>
             Engajamento Social
          </h2>
          <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest mt-4">Controle de Compartilhamento e Viralização</p>
        </div>

        <div className="flex items-center gap-4">
           <div className="bg-white border border-zinc-100 p-6 rounded-[2rem] shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-600">
                 <Zap className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none mb-1">Checks Totais</p>
                <p className="text-xl font-black text-zinc-900 tabular-nums">{currentTotalShares}</p>
              </div>
           </div>
        </div>
      </div>

      {/* Stats Summary Section */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-lobo-dark p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden group">
          <div className="relative z-10">
            <h4 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-6">Eficiência de Campanha</h4>
            <div className="flex items-end gap-3 mb-4">
              <h3 className="text-5xl font-black text-lobo-secondary tracking-tighter">{healthRatio.toFixed(0)}%</h3>
              <p className="text-[10px] font-bold text-white/40 uppercase mb-2">Engajamento Real</p>
            </div>
            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${healthRatio}%` }}
                className="h-full bg-lobo-secondary shadow-[0_0_15px_rgba(227,135,2,0.6)]" 
              />
            </div>
            <p className="text-[9px] font-bold text-white/20 mt-4 uppercase tracking-widest">
              {currentTotalShares} de {totalPossibleShares} compartilhamentos esperados
            </p>
          </div>
          <TrendingUp className="absolute -right-10 -bottom-10 w-48 h-48 opacity-[0.03] text-white rotate-12 transition-transform group-hover:scale-110" />
        </div>

        <div className="lg:col-span-1 bg-white border border-zinc-100 p-8 rounded-[2.5rem] shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] mb-2">Top Contribuidor</h4>
            {topMember ? (
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-zinc-900 tracking-tight uppercase leading-none">{topMember.name}</h3>
                <p className="text-xs font-black text-emerald-500 uppercase tracking-widest">{topMember.shares} Shares</p>
              </div>
            ) : (
              <p className="text-xl font-black text-zinc-500 italic">AGUARDANDO...</p>
            )}
          </div>
          <div className="flex items-center gap-2 pt-6">
             <div className="w-2 h-2 rounded-full bg-emerald-500" />
             <span className="text-xs font-black text-zinc-600 uppercase tracking-widest italic">Liderando o Ranking</span>
          </div>
        </div>

        <div className="lg:col-span-1 bg-cyan-500 p-8 rounded-[2.5rem] shadow-xl shadow-cyan-500/20 text-white flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <h4 className="text-xs font-black text-white/90 uppercase tracking-[0.2em]">Canais de Mídia</h4>
              <BarChart2 className="w-5 h-5 text-white/80" />
           </div>
           <div>
              <h3 className="text-4xl font-black tracking-tighter">{posts.length}</h3>
              <p className="text-xs font-bold text-white/90 uppercase mt-1 tracking-widest">Postagens Monitoradas</p>
           </div>
           <div className="pt-6 border-t border-white/20 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="text-xs font-black uppercase tracking-widest">Estratégia Lobos 2026</span>
           </div>
        </div>
      </section>

      {/* Analytics Charts */}
      {members.length > 0 && posts.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="bg-white p-5 sm:p-10 rounded-[2rem] sm:rounded-[3rem] border border-zinc-100 shadow-sm space-y-6 sm:space-y-8 min-w-0">
            <h3 className="text-sm font-black text-zinc-900 uppercase tracking-widest flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-lobo-primary" />
              Ranking de Impacto Individual
            </h3>
            <div className="w-full">
              <ResponsiveContainer width="100%" height={impactChartHeight}>
                <BarChart data={memberStats} layout="vertical" margin={{ left: 10, right: 16, top: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f8fafc" />
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="id" 
                    type="category" 
                    interval={0}
                    axisLine={false} 
                    tickLine={false} 
                    width={140}
                    tickFormatter={(id) => memberNameById.get(String(id)) ?? String(id)}
                    tick={{ fontSize: 12, fontWeight: 900, fill: '#94a3b8' }} 
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    labelFormatter={(id) => memberNameById.get(String(id)) ?? String(id)}
                    formatter={(value) => [value, 'Compartilhamentos']}
                    contentStyle={{ borderRadius: '1.5rem', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', fontWeight: 900, fontSize: '12px' }}
                  />
                  <Bar dataKey="shares" name="Compartilhamentos" radius={[0, 12, 12, 0]} barSize={24}>
                    {memberStats.map((entry, index) => (
                      <Cell key={`cell-${entry.id}`} fill={index === 0 ? '#E38702' : '#f1f5f9'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-5 sm:p-10 rounded-[2rem] sm:rounded-[3rem] border border-zinc-100 shadow-sm space-y-6 sm:space-y-8 min-w-0">
            <h3 className="text-sm font-black text-zinc-900 uppercase tracking-widest flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-cyan-500" />
              Viralização por Conteúdo
            </h3>
            <div className="h-[350px] w-full">
               <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={postStats}
                      innerRadius={80}
                      outerRadius={100}
                      paddingAngle={8}
                      dataKey="shares"
                      name="Compartilhamentos"
                    >
                      {postStats.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value, name) => [value, name === 'shares' ? 'Compartilhamentos' : name]}
                      contentStyle={{ borderRadius: '1.5rem', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', fontWeight: 900, fontSize: '12px' }}
                    />
                  </PieChart>
               </ResponsiveContainer>
               <div className="flex flex-wrap justify-center gap-6 mt-4">
                  {postStats.slice(0, 4).map((p, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-xs font-black text-zinc-600 uppercase tracking-tight">{p.name}</span>
                    </div>
                  ))}
               </div>
            </div>
          </div>
        </section>
      )}

      {/* Forms Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Members Management */}
        <section className="space-y-6">
          <div className="bg-zinc-50 border border-zinc-100 rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-10">
            <h3 className="text-xl font-black text-zinc-900 uppercase tracking-tight mb-6 sm:mb-8 flex items-center gap-3">
              <UserPlus className="w-6 h-6 text-lobo-primary" />
              ADICIONAR MEMBRO
            </h3>
            <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <User className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input 
                  className="w-full bg-white border border-zinc-200 rounded-2xl pl-12 pr-6 py-4 text-sm font-bold focus:ring-2 focus:ring-lobo-primary outline-none transition-all placeholder:text-zinc-500"
                  placeholder="Nome COMPLETO do Fiscal"
                  value={memberName}
                  onChange={e => setMemberName(e.target.value)}
                  required
                />
              </div>
              <button 
                type="submit"
                className="bg-zinc-900 text-white px-6 py-3.5 sm:py-0 rounded-2xl hover:bg-lobo-primary hover:text-zinc-900 shadow-xl active:scale-95 transition-all flex items-center justify-center"
              >
                <Plus className="w-6 h-6" />
              </button>
            </form>
          </div>

          <div className="bg-white border border-zinc-100 rounded-[2rem] sm:rounded-[3rem] overflow-hidden shadow-sm">
             <div className="px-5 sm:px-8 py-5 sm:py-6 border-b border-zinc-50 bg-zinc-50/50 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-zinc-600">Tropa Ativa</span>
                <div className="flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-zinc-100">
                   <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-xs font-black text-zinc-700">{members.length} Agentes</span>
                </div>
             </div>
             <div className="divide-y divide-zinc-50 max-h-[500px] overflow-y-auto custom-scrollbar">
                <AnimatePresence>
                  {members.map(m => (
                    <motion.div 
                      key={m.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="px-5 sm:px-8 py-4 sm:py-5 flex items-center justify-between gap-3 group hover:bg-zinc-50/80 transition-all"
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 group-hover:bg-lobo-primary/10 group-hover:text-lobo-primary transition-colors shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-black text-zinc-800 uppercase tracking-tighter truncate">{m.name}</span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => requestRemoveMember(m)}
                        aria-label={`Excluir membro ${m.name}`}
                        title="Excluir membro"
                        className="w-11 h-11 shrink-0 flex items-center justify-center bg-red-50 text-red-600 hover:text-white hover:bg-red-600 rounded-xl transition-all active:scale-95"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
             </div>
          </div>
        </section>

        {/* Posts Management */}
        <section className="space-y-6">
          <div className="bg-zinc-50 border border-zinc-100 rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-10">
            <h3 className="text-xl font-black text-zinc-900 uppercase tracking-tight mb-6 sm:mb-8 flex items-center gap-3">
              <FileText className="w-6 h-6 text-cyan-500" />
              ADICIONAR PUBLICAÇÃO
            </h3>
            <form onSubmit={handleAddPost} className="space-y-4">
              <div className="relative">
                <Hash className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input 
                  className="w-full bg-white border border-zinc-200 rounded-2xl pl-12 pr-6 py-4 text-sm font-bold focus:ring-2 focus:ring-lobo-primary outline-none transition-all placeholder:text-zinc-500"
                  placeholder="Título da Campanha / Postagem"
                  value={postTitle}
                  onChange={e => setPostTitle(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <LinkIcon className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input 
                    className="w-full bg-white border border-zinc-200 rounded-2xl pl-12 pr-6 py-4 text-sm font-bold focus:ring-2 focus:ring-lobo-primary outline-none transition-all placeholder:text-zinc-500"
                    placeholder="URL de Redirecionamento"
                    value={postLink}
                    onChange={e => setPostLink(e.target.value)}
                  />
                </div>
                <button 
                  type="submit"
                  className="bg-zinc-900 text-white px-6 py-3.5 sm:py-0 rounded-2xl hover:bg-cyan-500 shadow-xl active:scale-95 transition-all flex items-center justify-center"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-zinc-100 rounded-[2rem] sm:rounded-[3rem] overflow-hidden shadow-sm">
             <div className="px-5 sm:px-8 py-5 sm:py-6 border-b border-zinc-50 bg-zinc-50/50 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Arquivos de Mídia</span>
                <div className="flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-zinc-100">
                   <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                   <span className="text-[9px] font-black text-zinc-600">{posts.length} Ativos</span>
                </div>
             </div>
             <div className="divide-y divide-zinc-50 max-h-[500px] overflow-y-auto custom-scrollbar">
                <AnimatePresence>
                  {posts.map(p => (
                    <motion.div 
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="px-5 sm:px-8 py-4 sm:py-5 flex items-center justify-between gap-3 group hover:bg-zinc-50/80 transition-all"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-black text-zinc-800 uppercase tracking-tighter truncate">{p.title}</span>
                        {p.link && (
                          <div className="flex items-center gap-1.5 mt-1">
                             <div className="w-1 h-1 rounded-full bg-cyan-500 shrink-0" />
                             <a href={p.link} target="_blank" rel="noreferrer" className="admin-inline-link text-[9px] text-cyan-600 font-black uppercase tracking-widest hover:underline">
                               Link de Verificação
                             </a>
                          </div>
                        )}
                      </div>
                      <button 
                        type="button"
                        onClick={() => requestRemovePost(p)}
                        aria-label={`Excluir publicação ${p.title}`}
                        title="Excluir publicação"
                        className="w-11 h-11 shrink-0 flex items-center justify-center bg-red-50 text-red-600 hover:text-white hover:bg-red-600 rounded-xl transition-all active:scale-95"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
             </div>
          </div>
        </section>
      </div>

      {/* Matrix Section */}
      {members.length > 0 && posts.length > 0 && (
        <section className="bg-white border border-zinc-100 rounded-[2rem] sm:rounded-[3rem] overflow-hidden shadow-sm mt-12 pb-6 min-w-0 max-w-full">
          <div className="px-5 sm:px-8 py-5 sm:py-6 border-b border-zinc-50 bg-zinc-50/50 flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-widest text-zinc-900 flex items-center gap-3">
              <Check className="w-5 h-5 text-emerald-500 shrink-0" />
              Controle de Compartilhamento
            </h3>
          </div>
          <div className="overflow-x-auto w-full custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-max">
              <thead>
                <tr>
                  <th className="px-4 sm:px-8 py-5 sm:py-6 text-[10px] font-black uppercase tracking-widest text-zinc-400 border-b border-zinc-100 bg-zinc-50/30 sticky left-0 z-20 backdrop-blur-md shadow-[10px_0_15px_-10px_rgba(0,0,0,0.05)]">Fiscal</th>
                  {posts.map(p => (
                    <th key={p.id} className="px-4 py-5 sm:py-6 text-[10px] font-black uppercase tracking-widest text-zinc-400 border-b border-zinc-100 text-center relative max-w-[150px] group">
                      <div className="w-full truncate mx-auto transition-all group-hover:bg-zinc-100 group-hover:p-1 rounded" title={p.title}>{p.title}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {members.map(m => (
                  <tr key={m.id} className="hover:bg-zinc-50/50 transition-colors group">
                    <td className="px-4 sm:px-8 py-4 sm:py-5 text-xs font-black text-zinc-800 uppercase tracking-tighter sticky left-0 z-10 bg-white shadow-[10px_0_15px_-10px_rgba(0,0,0,0.05)] group-hover:bg-zinc-50/50 transition-colors max-w-[130px] sm:max-w-none truncate">
                      {m.name}
                    </td>
                    {posts.map(p => {
                      const isShared = records.some(r => (r.id === `${m.id}_${p.id}` || (r.memberId === m.id && r.postId === p.id)) && r.shared !== false);
                      return (
                        <td key={p.id} className="px-3 sm:px-4 py-4 sm:py-5 text-center">
                          <button 
                            onClick={() => toggleShare(m.id, p.id)}
                            className={cn(
                              "w-11 h-11 md:w-10 md:h-10 rounded-2xl flex items-center justify-center transition-all mx-auto active:scale-95 duration-300",
                              isShared 
                                ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 scale-110" 
                                : "bg-zinc-100 text-zinc-300 hover:bg-zinc-200 hover:text-zinc-500"
                            )}
                          >
                            <Check className={cn("w-5 h-5 transition-transform", isShared ? "scale-100" : "scale-75 opacity-50")} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {/* Modal de Confirmação de Exclusão */}
      <AnimatePresence>
        {confirmDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setConfirmDelete(null)}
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
                    <h3 className="text-lg font-black tracking-tight text-zinc-900 leading-none">
                      {confirmDelete.type === 'member' ? 'Excluir Membro' : 'Excluir Publicação'}
                    </h3>
                    <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                      Ação Irreversível
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDelete(null)}
                  className="w-11 h-11 md:w-8 md:h-8 flex items-center justify-center rounded-full hover:bg-zinc-100 transition-colors disabled:opacity-50"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <p className="text-zinc-500 text-xs font-semibold leading-relaxed">
                  {confirmDelete.type === 'member' ? (
                    <>
                      Tem certeza que deseja excluir o membro{' '}
                      <span className="font-black text-zinc-900 uppercase">
                        {confirmDelete.item.name}
                      </span>
                      ? Todos os compartilhamentos vinculados a ele também serão removidos.
                    </>
                  ) : (
                    <>
                      Tem certeza que deseja excluir a publicação{' '}
                      <span className="font-black text-zinc-900 uppercase">
                        {confirmDelete.item.title}
                      </span>
                      ? Todos os compartilhamentos vinculados a ela também serão removidos.
                    </>
                  )}
                </p>

                {deleteError && (
                  <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span className="text-xs font-bold text-red-700 leading-snug">
                      {deleteError}
                    </span>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setConfirmDelete(null)}
                    className="flex-1 py-3.5 bg-zinc-100 text-zinc-600 font-bold text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all text-center disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDelete}
                    className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-widest rounded-2xl active:scale-95 transition-all text-center shadow-lg shadow-red-600/20 disabled:opacity-60"
                  >
                    {isDeleting ? 'Excluindo...' : 'Confirmar'}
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
