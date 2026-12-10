
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDb, getConfig, startListener, stopListener, isQuotaExceeded, getCurrentDbId } from '../../services/storageService';
import { Competition, Role, AppConfig } from '../../types';
import { DashboardTab } from './tabs/DashboardTab';
import { CompetitionsTab } from './tabs/CompetitionsTab';
import { AthleticsTab } from './tabs/AthleticsTab';
import { ModalitiesTab } from './tabs/ModalitiesTab';
import { ResultsTab } from './tabs/ResultsTab';
import { PenaltiesTab } from './tabs/PenaltiesTab';
import { SettingsTab } from './tabs/SettingsTab';
import { FinanceTab } from './tabs/FinanceTab';
import { InventoryTab } from './tabs/InventoryTab';
import { BirthdaysTab } from './tabs/BirthdaysTab';
import { MarketingTab } from './tabs/MarketingTab';
import { SociosTab } from './tabs/SociosTab';
import { ScheduleTab } from './tabs/ScheduleTab';
import { SecretariaTab } from './tabs/SecretariaTab';
import { DriveTab, LOBO_DRIVE_FOLDERS } from './tabs/DriveTab';
import { logoutGoogleDrive } from '../../services/googleDriveService';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Users, 
  Layers, 
  CheckSquare, 
  AlertTriangle, 
  Settings, 
  DollarSign, 
  Package,
  LayoutDashboard,
  ShieldCheck,
  Cake,
  Calendar,
  Share2,
  UserCheck,
  Menu,
  X as CloseIcon,
  ChevronRight,
  Cloud,
  CloudOff,
  Gamepad,
  History,
  FolderOpen,
  Camera,
  Tag,
  Megaphone,
  ExternalLink,
  ShieldAlert,
  Archive,
  BadgeCheck
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeComp, setActiveComp] = useState<Competition | null>(null);
  const [role, setRole] = useState<Role>('DIRETORIA');
  const [config, setConfig] = useState<AppConfig>(getConfig());
  const [showDriveLinks, setShowDriveLinks] = useState(false);
  const [selectedDriveFolder, setSelectedDriveFolder] = useState<{ id: string; name: string } | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const driveFolders = LOBO_DRIVE_FOLDERS;

  const openDriveInApp = (folder?: { id: string; name: string }) => {
    setSelectedDriveFolder(folder || null);
    setActiveTab('drive');
    setShowDriveLinks(false);
  };

  const handleAdminLogout = async () => {
    localStorage.removeItem('lobo_auth');
    try {
      await logoutGoogleDrive(false);
    } catch {
      // ignore logout error
    }
    navigate('/login');
  };

  useEffect(() => {
    const collections = ['competitions']; // Admin always needs competitions list
    
    switch (activeTab) {
      case 'dashboard':
        collections.push('athletics', 'results', 'modalities', 'socios', 'products', 'plannerEvents', 'tasks', 'birthdays');
        break;
      case 'athletics':
        collections.push('athletics');
        break;
      case 'modalities':
        collections.push('modalities');
        break;
      case 'results':
        collections.push('results', 'modalities');
        break;
      case 'penalties':
        collections.push('penalties', 'athletics');
        break;
      case 'socios':
        collections.push('socios');
        break;
      case 'birthdays':
        collections.push('birthdays');
        break;
      case 'inventory':
        collections.push('products');
        break;
      case 'marketing':
        collections.push('shareMembers', 'sharePosts', 'shareRecords');
        break;
      case 'finance':
        collections.push('transactions', 'financeCategories');
        break;
      case 'schedule':
        collections.push('plannerEvents');
        break;
    }

    collections.forEach(startListener);
    return () => collections.forEach(stopListener);
  }, [activeTab]);

  useEffect(() => {
    if (!localStorage.getItem('lobo_auth')) {
      navigate('/login');
      return;
    }
    const savedRole = localStorage.getItem('lobo_role') as Role;
    if (savedRole) setRole(savedRole);

    const handleStorage = () => {
      setConfig(getConfig());
      refresh();
    };
    window.addEventListener('storage', handleStorage);
    refresh();
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const refresh = () => {
    const db = getDb();
    const active = db.competitions.find(c => c.isActive);
    setActiveComp(active || null);
  };

  const [expandedMenus, setExpandedMenus] = useState<string[]>(['competitions']);

  const navItems = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard, color: 'bg-emerald-500' },
    { id: 'schedule', label: 'Cronograma', icon: Calendar, color: 'bg-indigo-500' },
    { 
      id: 'competitions_group', 
      label: 'Competições', 
      icon: Trophy, 
      color: 'bg-lobo-primary',
      children: [
        { id: 'competitions', label: 'Todas Competições', icon: Trophy, color: 'bg-lobo-primary' },
        { id: 'athletics', label: 'Atléticas', icon: Users, color: 'bg-blue-500' },
        { id: 'modalities', label: 'Modalidades', icon: Layers, color: 'bg-purple-500' },
        { id: 'results', label: 'Resultados', icon: CheckSquare, color: 'bg-green-500' },
        { id: 'penalties', label: 'Penalidades', icon: AlertTriangle, color: 'bg-red-500' },
      ]
    },
    { id: 'socios', label: 'Sócios', icon: UserCheck, color: 'bg-lobo-secondary' },
    { id: 'secretaria', label: 'Secretaria', icon: BadgeCheck, color: 'bg-purple-500' },
    { id: 'birthdays', label: 'Aniversariantes', icon: Cake, color: 'bg-pink-500' },
    { id: 'inventory', label: 'Estoque', icon: Package, color: 'bg-lobo-primary' },
    { id: 'marketing', label: 'Marketing', icon: Share2, color: 'bg-cyan-500' },
    { id: 'drive', label: 'Google Drive', icon: Cloud, color: 'bg-blue-500' },
    { id: 'settings', label: 'Configurações', icon: Settings, color: 'bg-zinc-500' }
  ];

  if (role === 'SUPER_ADMIN') {
    navItems.splice(navItems.length - 1, 0, { id: 'finance', label: 'Financeiro', icon: DollarSign, color: 'bg-emerald-500' });
  }

  const toggleMenu = (id: string) => {
    setExpandedMenus(prev => 
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const allTabs = navItems.flatMap(item => item.children ? [item, ...item.children] : [item]);
  const activeTabLabel = allTabs.find(t => t.id === activeTab)?.label || 'Painel';

  const bottomNavIds = ['dashboard', 'schedule', 'socios', 'inventory'];
  const isMoreActive = !bottomNavIds.includes(activeTab);

  return (
    <div className="admin-shell flex min-h-screen bg-zinc-50 relative overflow-x-clip">
      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] lg:hidden"
            />
            <motion.aside 
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              className="fixed inset-y-0 left-0 w-[min(20rem,88vw)] bg-lobo-dark text-white flex flex-col z-[70] lg:hidden shadow-2xl"
            >
              <div className="p-6 flex items-center justify-between border-b border-white/5">
                <div className="flex flex-col min-w-0">
                  <h1 className="text-lg font-black uppercase tracking-tight truncate">Menu Lobo</h1>
                  <p className="text-xs text-lobo-secondary font-bold uppercase tracking-widest mt-1">Navegação Interna</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Fechar menu"
                  className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 shrink-0 active:scale-95 transition-all"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-grow overflow-y-auto custom-scrollbar px-5 py-5 space-y-2">
                {navItems.map(item => {
                  const Icon = item.icon;
                  const hasChildren = !!item.children;
                  const isExpanded = expandedMenus.includes(item.id);
                  const isParentActive = hasChildren && item.children?.some(c => c.id === activeTab);
                  const isActive = activeTab === item.id || isParentActive;

                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (hasChildren) toggleMenu(item.id);
                          else {
                            setActiveTab(item.id);
                            setIsMobileMenuOpen(false);
                          }
                        }}
                        className={cn(
                          "w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-black text-xs uppercase tracking-tight active:scale-95",
                          isActive ? "bg-white text-lobo-secondary" : "text-white/70 hover:bg-white/5"
                        )}
                      >
                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", isActive ? item.color : "bg-white/10")}>
                          <Icon className={cn("w-4 h-4", isActive ? "text-white" : "text-white/60")} />
                        </div>
                        <span className="truncate">{item.label}</span>
                        {hasChildren && <ChevronRight className={cn("ml-auto w-4 h-4 shrink-0 transition-transform", isExpanded && "rotate-90")} />}
                      </button>

                      {hasChildren && isExpanded && (
                        <div className="pl-5 space-y-1 mt-1">
                          {item.children?.map(sub => (
                            <button
                              type="button"
                              key={sub.id}
                              onClick={() => {
                                setActiveTab(sub.id);
                                setIsMobileMenuOpen(false);
                              }}
                              className={cn(
                                "w-full min-h-[44px] flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-bold text-xs uppercase tracking-wider active:scale-95",
                                activeTab === sub.id ? "bg-white/15 text-white" : "text-white/50 hover:text-white"
                              )}
                            >
                              <sub.icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-5 border-t border-white/5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigate('/');
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-white/10 text-lobo-secondary font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-white/20 active:scale-95 transition-all"
                >
                  <ExternalLink className="w-4 h-4" />
                  Ver Site Público
                </button>
                <button 
                  type="button"
                  onClick={handleAdminLogout}
                  className="w-full min-h-[48px] rounded-2xl border border-white/15 text-white/70 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-red-500 hover:text-white active:scale-95 transition-all"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Sair do Painel
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar (Hidden on Mobile) */}
      <aside className="hidden lg:flex w-72 bg-lobo-dark text-white flex-col fixed inset-y-0 left-0 z-50 shadow-2xl">
        <div className="p-8 pb-4 flex flex-col items-center pt-12">
          <div 
            onClick={() => navigate('/')}
            className="w-16 h-16 bg-white rounded-[1.5rem] flex items-center justify-center cursor-pointer hover:scale-105 hover:rotate-3 transition-all shadow-lg shadow-black/20 overflow-hidden"
          >
            {config.logoUrl ? (
              <img src={config.logoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
            <Trophy className="w-10 h-10 text-lobo-secondary" />
            )}
          </div>
          <div className="mt-6 overflow-hidden">
            <h1 className="text-lg font-black uppercase tracking-tight truncate leading-none">Atlética Lobo</h1>
            <p className="text-[10px] text-lobo-secondary font-bold uppercase tracking-[0.3em] leading-none mt-3">Painel de Gestão</p>
          </div>
        </div>

        <nav className="flex-grow py-4 pl-10 pr-4 space-y-1.5 overflow-y-auto custom-scrollbar">
          <div className="px-4 mb-4">
             <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">Dashboard Principal</p>
          </div>
          
          {navItems.map(item => {
            const Icon = item.icon;
            const hasChildren = !!item.children;
            const isExpanded = expandedMenus.includes(item.id);
            const isParentActive = hasChildren && item.children?.some(c => c.id === activeTab);
            const isActive = activeTab === item.id || isParentActive;

            return (
              <div key={item.id} className="space-y-1">
                <button
                  onClick={() => {
                    if (hasChildren) toggleMenu(item.id);
                    else setActiveTab(item.id);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all duration-300 group relative",
                    isActive && !hasChildren
                      ? "bg-white text-lobo-secondary shadow-xl" 
                      : (isParentActive ? "bg-white/10 text-white" : "text-white/40 hover:text-white hover:bg-white/5")
                  )}
                >
                  <div className={cn(
                     "w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300",
                     //@ts-ignore
                     (isActive && !hasChildren) ? item.color : "bg-white/5 group-hover:bg-white/10"
                  )}>
                     <Icon className={cn("w-4 h-4", (isActive && !hasChildren) ? "text-white" : "text-white/40 group-hover:text-white")} />
                  </div>
                  <span className="text-xs font-black tracking-tight uppercase">{item.label}</span>
                  
                  {isActive && !hasChildren && (
                     <motion.div 
                      layoutId="sidebarActive"
                      className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-lobo-primary rounded-l-full" 
                     />
                  )}

                  {hasChildren && (
                    <motion.div
                      animate={{ rotate: isExpanded ? 90 : 0 }}
                      className="ml-auto opacity-20 group-hover:opacity-100 transition-opacity"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </motion.div>
                  )}
                </button>

                {hasChildren && isExpanded && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="pl-6 space-y-1"
                  >
                    {item.children?.map(sub => {
                      const SubIcon = sub.icon;
                      const isSubActive = activeTab === sub.id;

                      return (
                        <button
                          key={sub.id}
                          onClick={() => setActiveTab(sub.id)}
                          className={cn(
                            "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group relative",
                            isSubActive 
                              ? "bg-white text-lobo-primary shadow-lg" 
                              : "text-white/30 hover:text-white hover:bg-white/5"
                          )}
                        >
                          <div className={cn(
                             "w-6 h-6 rounded-lg flex items-center justify-center transition-all",
                             //@ts-ignore
                             isSubActive ? sub.color : "bg-white/5"
                          )}>
                             <SubIcon className={cn("w-3 h-3", isSubActive ? "text-white" : "text-white/40")} />
                          </div>
                          <span className="text-[10px] font-black tracking-tight uppercase">{sub.label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-6 space-y-2">
          <button 
            onClick={handleAdminLogout}
            className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl bg-white/5 text-white/40 hover:text-white hover:bg-red-500 transition-all group"
          >
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-widest text-left">
              Finalizar Sessão
            </span>
          </button>
          
          <div className="pt-4 border-t border-white/10 text-center">
            <span className="text-[9px] font-bold text-lobo-secondary uppercase tracking-widest bg-lobo-secondary/10 px-2 py-1 rounded-full">
              DB: {getCurrentDbId().split('-').slice(0,2).join('-')}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-grow flex flex-col lg:pl-72 w-full min-w-0 max-w-full">
        {/* Top Bar */}
        <header className="h-18 md:h-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 flex items-center justify-between shrink-0 sticky top-0 z-40 px-4 md:px-10 gap-3">
          <div className="flex items-center gap-3 md:gap-4 min-w-0">
            <button 
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden w-11 h-11 md:w-12 md:h-12 rounded-2xl bg-lobo-dark flex items-center justify-center text-white shadow-lg active:scale-90 transition-transform shrink-0"
            >
              <Menu className="w-5 h-5 md:w-6 md:h-6" />
            </button>

            <div className="flex flex-col min-w-0">
               <h2 className="text-lg md:text-2xl font-black text-lobo-primary tracking-tighter uppercase leading-none truncate">
                 {activeTabLabel}
               </h2>
               <div className="flex items-center gap-2 mt-1 md:mt-2">
                  <span className="text-xs md:text-[10px] font-black text-lobo-primary uppercase tracking-wider md:tracking-widest">Gestão Lobo</span>
                  <div className="w-1 h-1 rounded-full bg-zinc-200" />
                  <span className="text-xs md:text-[10px] font-bold text-zinc-400">V. 3.0</span>
               </div>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4 shrink-0">
             {isQuotaExceeded() && (
               <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-red-50 border border-red-100 rounded-xl text-red-600">
                  <ShieldAlert className="w-4 h-4" />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-tight leading-none">Sincronização Pausada</span>
                    <span className="text-[8px] font-bold uppercase tracking-widest mt-1">Quota Diária Atingida</span>
                  </div>
               </div>
             )}
             
             <div className="relative">
               <button 
                 type="button"
                 onClick={() => setShowDriveLinks(!showDriveLinks)}
                 aria-label="Acesso rápido Google Drive"
                 className={cn(
                   "flex items-center justify-center w-11 h-11 md:w-auto md:px-6 md:py-2.5 rounded-2xl border transition-all shadow-sm active:scale-95 group",
                   showDriveLinks ? "bg-lobo-dark border-lobo-dark text-white" : "bg-white border-zinc-100 text-zinc-600 hover:bg-zinc-50"
                 )}
               >
                 <Cloud className={cn("w-5 h-5 md:w-4 md:h-4 transition-colors", showDriveLinks ? "text-lobo-primary" : "text-zinc-400 group-hover:text-lobo-primary")} />
                 <span className="hidden md:block text-[10px] font-black uppercase tracking-widest ml-3">Drive</span>
               </button>

               <AnimatePresence>
                 {showDriveLinks && (
                   <>
                     <div className="fixed inset-0 z-40" onClick={() => setShowDriveLinks(false)} />
                     <motion.div
                       initial={{ opacity: 0, scale: 0.95, y: 10 }}
                       animate={{ opacity: 1, scale: 1, y: 0 }}
                       exit={{ opacity: 0, scale: 0.95, y: 10 }}
                       className="absolute right-0 mt-3 w-[min(18rem,calc(100vw-2rem))] bg-white rounded-[2rem] shadow-2xl border border-zinc-100 overflow-hidden z-50 p-2"
                     >
                       <div className="px-5 py-4 border-b border-zinc-50 flex items-center justify-between">
                         <div>
                           <p className="text-[9px] font-black text-zinc-400 uppercase tracking-[0.2em] leading-none mb-1">Google Drive</p>
                           <h4 className="text-xs font-black text-zinc-900 uppercase">Acesso Rápido</h4>
                         </div>
                         <button
                           type="button"
                           onClick={() => openDriveInApp()}
                           className="px-3 py-1.5 rounded-xl bg-lobo-primary text-white text-[9px] font-black uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all"
                         >
                           Abrir Tudo
                         </button>
                       </div>
                       <div className="p-2 space-y-1">
                         {driveFolders.map((folder) => (
                           <div key={folder.id} className="flex items-center gap-2 p-2 rounded-2xl hover:bg-zinc-50 transition-all group">
                             <button
                               type="button"
                               onClick={() => openDriveInApp({ id: folder.id, name: folder.name })}
                               className="flex items-center gap-3 flex-grow text-left min-w-0 p-1 active:scale-95 transition-transform"
                             >
                               <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 shrink-0", folder.bg)}>
                                 <folder.icon className={cn("w-5 h-5", folder.color)} />
                               </div>
                               <div className="flex-grow min-w-0">
                                 <p className="text-[11px] font-black text-zinc-900 tracking-tight leading-none truncate">{folder.name}</p>
                                 <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider mt-1">Abrir no painel</p>
                               </div>
                             </button>
                             <a
                               href={folder.link}
                               target="_blank"
                               rel="noopener noreferrer"
                               title="Abrir externamente no Google Drive"
                               className="p-2 rounded-xl text-zinc-300 hover:text-lobo-primary hover:bg-white transition-colors shrink-0"
                             >
                               <ExternalLink className="w-3.5 h-3.5" />
                             </a>
                           </div>
                         ))}
                       </div>
                     </motion.div>
                   </>
                 )}
               </AnimatePresence>
             </div>

             <div className="hidden sm:flex items-center gap-4 pl-6 border-l border-zinc-100 h-10">
               <button 
                 onClick={() => navigate('/')}
                 title="Ver Site Público"
                 className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-lobo-dark flex items-center justify-center text-lobo-secondary shadow-lg shadow-black/10 hover:scale-105 transition-transform group"
               >
                 <ExternalLink className="w-5 h-5 md:w-6 md:h-6 group-hover:text-white transition-colors" />
               </button>
             </div>
          </div>
        </header>

        {/* Content Space */}
        <main className="flex-grow min-w-0 p-4 sm:p-6 md:p-10 pb-28 lg:pb-10 overflow-y-auto overflow-x-clip custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="max-w-[1600px] mx-auto min-w-0"
            >
              {activeTab === 'dashboard' && <DashboardTab activeComp={activeComp} />}
              {activeTab === 'schedule' && <ScheduleTab />}
              {activeTab === 'competitions' && <CompetitionsTab onUpdate={refresh} />}
              {activeTab === 'athletics' && activeComp && <AthleticsTab comp={activeComp} />}
              {activeTab === 'birthdays' && <BirthdaysTab />}
              {activeTab === 'socios' && <SociosTab />}
              {activeTab === 'secretaria' && <SecretariaTab />}
              {activeTab === 'marketing' && <MarketingTab />}
              {activeTab === 'drive' && (
                <DriveTab
                  initialFolder={selectedDriveFolder}
                  onInitialFolderConsumed={() => setSelectedDriveFolder(null)}
                />
              )}
              {activeTab === 'settings' && <SettingsTab />}
              {activeTab === 'finance' && role === 'SUPER_ADMIN' && <FinanceTab />}
              {activeTab === 'inventory' && <InventoryTab />}
              
              {(!activeComp && ['modalities', 'results', 'penalties', 'athletics'].includes(activeTab)) ? (
                <div className="bg-white rounded-[2.5rem] border border-zinc-100 shadow-sm p-8 md:p-20 text-center flex flex-col items-center">
                  <div className="w-20 h-20 bg-amber-50 rounded-3xl flex items-center justify-center text-amber-500 mb-6 border border-amber-100">
                    <AlertTriangle className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-black text-zinc-900 tracking-tight uppercase">Bloqueado</h3>
                  <p className="text-zinc-500 text-sm max-w-sm mt-3 font-medium">
                    Você precisa definir uma competição como <span className="font-bold text-lobo-primary">Ativa</span>.
                  </p>
                  <button 
                    onClick={() => setActiveTab('competitions')}
                    className="mt-8 bg-lobo-dark text-white px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl active:scale-95 transition-all"
                  >
                    Ativar
                  </button>
                </div>
              ) : (
                <>
                  {activeTab === 'modalities' && <ModalitiesTab comp={activeComp!} />}
                  {activeTab === 'results' && <ResultsTab comp={activeComp!} />}
                  {activeTab === 'penalties' && <PenaltiesTab comp={activeComp!} />}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Navegação principal mobile"
          className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-xl border-t border-zinc-200/80 min-h-[72px] px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center z-40 lg:hidden shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.12)]"
        >
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Início' },
            { id: 'schedule', icon: Calendar, label: 'Cronograma' },
            { id: 'socios', icon: UserCheck, label: 'Sócios' },
            { id: 'inventory', icon: Package, label: 'Estoque' },
          ].map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                type="button"
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center gap-1 min-h-[52px] min-w-[44px] px-0.5 rounded-xl active:scale-95 transition-all"
              >
                <div className={cn(
                  "w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300",
                  isActive ? "bg-lobo-primary text-lobo-secondary shadow-md shadow-lobo-primary/25" : "text-zinc-400"
                )}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className={cn(
                  "text-xs font-bold tracking-tight leading-none truncate max-w-full",
                  isActive ? "text-lobo-primary font-black" : "text-zinc-500"
                )}>
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-1 min-h-[52px] min-w-[44px] px-0.5 rounded-xl active:scale-95 transition-all"
          >
            <div className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300",
              isMoreActive
                ? "bg-lobo-primary text-lobo-secondary shadow-md shadow-lobo-primary/25"
                : "bg-zinc-100 text-zinc-600"
            )}>
              <Menu className="w-5 h-5" />
            </div>
            <span className={cn(
              "text-xs font-bold tracking-tight leading-none truncate max-w-full",
              isMoreActive ? "text-lobo-primary font-black" : "text-zinc-500"
            )}>
              Mais
            </span>
          </button>
        </nav>
      </div>
    </div>
  );
};
