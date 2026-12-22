
import React, { useState, useEffect } from 'react';
import { getDb, addItem, deleteItem, updateItem, isQuotaExceeded, getConfig, saveConfig } from '../../../services/storageService';
import { PlannerEvent, AppConfig } from '../../../types';
import { 
  getDaysInMonth, 
  startOfMonth, 
  getDay, 
  format, 
  addMonths, 
  isSameDay, 
  startOfDay, 
  endOfMonth, 
  isSameMonth,
  differenceInCalendarMonths,
  addDays
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  MoreVertical, 
  Trash2, 
  Clock, 
  MapPin, 
  Search,
  Bell,
  Sparkles,
  ShieldAlert,
  Pencil,
  X
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { ConfirmDeleteModal } from '../../../components/ConfirmDeleteModal';

const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
  'REUNIÃO': '#3b82f6',
  'EVENTO': '#a855f7',
  'COMPETIÇÃO': '#f59e0b',
  'PUBLICAÇÃO/POST': '#06b6d4',
  'PRAZO/ENTREGA': '#ef4444',
  'AMISTOSO/ESPORTES': '#22c55e',
  'PRODUTOS': '#ec4899',
  'OUTRO': '#71717a',
};

const getCategoryColor = (category: string, config: any): string => {
  if (config?.customEventCategories?.[category]) {
    return config.customEventCategories[category];
  }
  return DEFAULT_CATEGORY_COLORS[category] || '#71717a';
};

const getAllCategories = (config: any): string[] => {
  const defaults = Object.keys(DEFAULT_CATEGORY_COLORS).filter(
    cat => !config?.deletedDefaultCategories?.includes(cat)
  );
  return [
    ...defaults,
    ...Object.keys(config?.customEventCategories || {})
  ];
};

export const ScheduleTab: React.FC = () => {
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [config, setConfig] = useState<AppConfig>(getConfig());
  const [showModal, setShowModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#4285F4');
  const [confirmDelete, setConfirmDelete] = useState<{ id: string, title: string } | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<{ name: string; isDefault: boolean } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [startDateInput, setStartDateInput] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [endDateInput, setEndDateInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState<Partial<PlannerEvent>>({
    category: 'REUNIÃO',
    allDay: false
  });

  const AVAILABLE_COLORS = [
    '#4285F4', // Blue
    '#0F9D58', // Green
    '#F4B400', // Yellow
    '#DB4437', // Red
    '#8A2BE2', // Purple
    '#E91E63', // Pink
    '#00BFA5', // Teal
    '#FF6D00', // Orange
    '#5C6BC0', // Indigo
    '#7CB342', // Lime
  ];

  useEffect(() => {
    const refresh = () => {
      const allEvents = getDb().plannerEvents || [];
      const seen = new Set();
      const uniqueEvents = allEvents.filter(e => {
        if (!e.id || seen.has(e.id)) return false;
        seen.add(e.id);
        return true;
      });
      setEvents(uniqueEvents);
      setConfig(getConfig());
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);

  const togglePublicCategory = async (category: string) => {
    const currentCategories = config.publicEventCategories || [];
    const newCategories = currentCategories.includes(category)
      ? currentCategories.filter(c => c !== category)
      : [...currentCategories, category];
    
    const newConfig = { ...config, publicEventCategories: newCategories };
    setConfig(newConfig);
    await saveConfig(newConfig);
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim() || isSavingCategory) return;
    setIsSavingCategory(true);
    try {
      const categoryNameUpper = newCategoryName.trim().toUpperCase();
      const currentConfig = getConfig();
      const customCats = currentConfig.customEventCategories || {};
      customCats[categoryNameUpper] = newCategoryColor;
      const newConfig = { ...currentConfig, customEventCategories: customCats };
      setConfig(newConfig);
      await saveConfig(newConfig);
      setNewCategoryName('');
      setNewCategoryColor('#4285F4');
    } catch (e) {
      console.error("Error adding category:", e);
    } finally {
      setIsSavingCategory(false);
    }
  };

  const resetEventForm = () => {
    const categories = getAllCategories(config);
    const defaultCategory = categories.includes('REUNIÃO')
      ? 'REUNIÃO'
      : (categories[0] || 'Sem categoria');
    setEditingEventId(null);
    setFormError(null);
    setNewEvent({
      title: '',
      category: defaultCategory,
      allDay: false,
      location: '',
      description: ''
    });
    setStartDateInput(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
    setEndDateInput('');
  };

  const closeEventModal = () => {
    if (isSaving) return;
    setShowModal(false);
    resetEventForm();
  };

  const openNewEventModal = () => {
    resetEventForm();
    setShowModal(true);
  };

  const openEditModal = (event: PlannerEvent) => {
    const isAllDay = !!event.allDay;
    const startObj = new Date(event.date);
    const validStart = !isNaN(startObj.getTime()) ? startObj : new Date();
    const endObj = typeof event.endDate === 'number' ? new Date(event.endDate) : null;
    const validEnd = endObj && !isNaN(endObj.getTime()) ? endObj : null;

    setEditingEventId(event.id);
    setFormError(null);
    setNewEvent({
      title: event.title || '',
      category: event.category || 'Sem categoria',
      allDay: isAllDay,
      location: event.location || '',
      description: event.description || ''
    });
    setStartDateInput(format(validStart, isAllDay ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm"));
    setEndDateInput(validEnd ? format(validEnd, isAllDay ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm") : '');
    setShowModal(true);
  };

  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        setShowModal(false);
        resetEventForm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, isSaving, config]);

  const handleSaveEvent = async () => {
    if (isSaving) return;
    setFormError(null);

    const trimmedTitle = (newEvent.title || '').trim();
    if (!trimmedTitle) {
      setFormError('Por favor, preencha o título do evento.');
      return;
    }

    if (!startDateInput) {
      setFormError('Por favor, informe uma data de início válida.');
      return;
    }

    const parsedDate = new Date(newEvent.allDay ? `${startDateInput}T12:00:00` : startDateInput);
    if (isNaN(parsedDate.getTime())) {
      setFormError('Por favor, informe uma data de início válida.');
      return;
    }

    let parsedEndDate: Date | undefined;
    if (endDateInput.trim()) {
      parsedEndDate = new Date(newEvent.allDay ? `${endDateInput}T12:00:00` : endDateInput);
      if (isNaN(parsedEndDate.getTime())) {
        setFormError('Por favor, informe uma data de fim válida.');
        return;
      }
      if (parsedEndDate.getTime() <= parsedDate.getTime()) {
        setFormError('A data de fim deve ser posterior à data de início.');
        return;
      }
    }

    const trimmedLocation = (newEvent.location || '').trim();
    const trimmedDescription = (newEvent.description || '').trim();
    const selectedCategory = newEvent.category || 'Sem categoria';

    setIsSaving(true);
    try {
      if (editingEventId) {
        const updates: Partial<PlannerEvent> = {
          title: trimmedTitle.toUpperCase(),
          category: selectedCategory,
          allDay: !!newEvent.allDay,
          date: parsedDate.getTime(),
          endDate: parsedEndDate ? parsedEndDate.getTime() : undefined,
          location: trimmedLocation || undefined,
          description: trimmedDescription || undefined,
        };
        await updateItem('plannerEvents', editingEventId, updates);
      } else {
        const eventToSave = {
          title: trimmedTitle.toUpperCase(),
          category: selectedCategory,
          allDay: !!newEvent.allDay,
          date: parsedDate.getTime(),
          ...(parsedEndDate ? { endDate: parsedEndDate.getTime() } : {}),
          ...(trimmedLocation ? { location: trimmedLocation } : {}),
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
        };
        await addItem('plannerEvents', eventToSave);
      }

      setShowModal(false);
      resetEventForm();
    } catch (error: any) {
      console.error("Error saving event:", error);
      let msg = 'Erro ao salvar o compromisso. Verifique sua conexão ou se está logado.';
      if (error?.message) {
        try {
          const parsed = JSON.parse(error.message);
          if (parsed?.error) msg = `Erro ao salvar: ${parsed.error}`;
        } catch {
          msg = `Erro ao salvar: ${error.message}`;
        }
      }
      setFormError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!confirmDelete) return;
    
    setIsSaving(true);
    try {
      await deleteItem('plannerEvents', confirmDelete.id);
      setConfirmDelete(null);
    } catch (error) {
      console.error("Error deleting event:", error);
      alert('Erro ao excluir o compromisso.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;
    setIsSavingCategory(true);
    try {
      const newConfig = { ...config };
      if (categoryToDelete.isDefault) {
        newConfig.deletedDefaultCategories = [...(newConfig.deletedDefaultCategories || []), categoryToDelete.name];
      } else if (newConfig.customEventCategories) {
        const updatedCustom = { ...newConfig.customEventCategories };
        delete updatedCustom[categoryToDelete.name];
        newConfig.customEventCategories = updatedCustom;
      }
      setConfig(newConfig);
      await saveConfig(newConfig);
      setCategoryToDelete(null);
    } finally {
      setIsSavingCategory(false);
    }
  };

  const filteredEvents = events.filter(e => 
    e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const today = React.useMemo(() => startOfDay(new Date()), []);

  const monthsToShow = React.useMemo(() => {
    const lastEventDate = events.length > 0 
      ? new Date(Math.max(...events.map(e => e.date))) 
      : today;
    
    const totalMonths = Math.min(12, Math.max(3, differenceInCalendarMonths(lastEventDate, today) + 1));
    return Array.from({ length: totalMonths }, (_, i) => addMonths(today, i));
  }, [events, today]); // today is stable enough or can be memoized if needed, but here it's fine

  const upcomingEvents = React.useMemo(() => {
    return [...events]
      .filter(e => e.date >= startOfDay(today).getTime())
      .sort((a, b) => a.date - b.date)
      .slice(0, 15);
  }, [events, today]);

  const renderCalendar = React.useCallback((monthDate: Date) => {
    const daysInMonth = getDaysInMonth(monthDate);
    const firstDayOfMonth = getDay(startOfMonth(monthDate));
    const paddingDays = firstDayOfMonth === 0 ? 0 : firstDayOfMonth; // Simple 0=Sun to 6=Sat
    
    const days = [];
    for (let i = 0; i < paddingDays; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(new Date(monthDate.getFullYear(), monthDate.getMonth(), i));

    const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const monthKey = format(monthDate, 'yyyy-MM');

    return (
      <div key={`calendar-${monthKey}`} className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-zinc-100 shadow-sm p-4 md:p-8 overflow-hidden group hover:shadow-xl hover:shadow-black/5 transition-all duration-500">
        <div className="flex items-center justify-between mb-6 md:mb-8">
          <h3 className="text-sm font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-lobo-secondary transition-colors">
            {format(monthDate, 'MMMM yyyy', { locale: ptBR })}
          </h3>
        </div>

        <div className="overflow-x-auto custom-scrollbar -mx-1 px-1">
          <div className="min-w-[540px] md:min-w-0">
            <div className="grid grid-cols-7 gap-1 mb-4">
              {weekdays.map((d, idx) => (
                <div key={`weekday-${monthKey}-${idx}`} className="text-center text-xs font-black text-zinc-600 py-2">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px bg-zinc-50 rounded-2xl overflow-hidden border border-zinc-50">
              {days.map((day, idx) => {
                if (!day) return <div key={`empty-${monthKey}-${idx}`} className="bg-white aspect-square" />;
                
                const dayEvents = events.filter(e => isSameDay(new Date(e.date), day));
                const isToday = isSameDay(day, today);
                const isSelectedMonth = isSameMonth(day, monthDate);
                const dayKey = `day-${monthKey}-${day.getDate()}`;

                return (
                  <div 
                    key={dayKey} 
                    className={cn(
                      "bg-white min-h-[80px] p-2 flex flex-col items-stretch justify-start relative group/day transition-colors border-r border-b border-zinc-50 last:border-r-0",
                      !isSelectedMonth && "opacity-20 pointer-events-none"
                    )}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className={cn(
                        "text-[10px] font-bold w-6 h-6 md:w-5 md:h-5 flex items-center justify-center rounded-lg transition-all",
                        isToday ? "bg-lobo-secondary text-white shadow-lg shadow-lobo-secondary/30" : "text-zinc-400 group-hover/day:text-zinc-900"
                      )}>
                        {day.getDate()}
                      </span>
                    </div>
                    
                    <div className="flex flex-col gap-1 md:gap-0.5 w-full overflow-hidden">
                      {dayEvents.slice(0, 6).map((e, dotIdx) => (
                        <button 
                          key={`dot-${e.id}-${dotIdx}`} 
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setConfirmDelete({ id: e.id, title: e.title });
                          }}
                          className={cn(
                            "text-[9px] font-black uppercase truncate px-2 py-2 md:py-1 rounded-md text-white w-full text-left flex items-center hover:brightness-110 transition-all active:scale-[0.98] shadow-sm"
                          )}
                          style={{ backgroundColor: getCategoryColor(e.category, config) }}
                          title={`${e.title} (Clique para opções)`}
                        >
                          <span className="truncate">{e.title}</span>
                        </button>
                      ))}
                      {dayEvents.length > 6 && (
                        <div className="text-xs font-black text-center text-zinc-600 uppercase pt-0.5">
                          +{dayEvents.length - 6} mais
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }, [events, today, config]);

  return (
    <div className="space-y-10 pb-20">
      {/* Settings Section */}
      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-zinc-100 shadow-sm p-5 md:p-8 relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
          <Bell className="w-24 h-24 text-lobo-primary" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 bg-lobo-light rounded-2xl text-lobo-primary">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-zinc-900 uppercase tracking-widest">Feed Público na Home</h3>
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-1">Selecione quais categorias aparecerão na faixa da página inicial</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {getAllCategories(config).map(cat => {
              const isSelected = config.publicEventCategories?.includes(cat);
              return (
                <button
                  key={cat}
                  onClick={() => togglePublicCategory(cat)}
                  className={cn(
                    "px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 border flex items-center gap-2",
                    isSelected 
                      ? "bg-lobo-dark text-white border-lobo-dark shadow-lg shadow-zinc-900/20" 
                      : "bg-white text-zinc-400 border-zinc-200 hover:border-zinc-300"
                  )}
                >
                  <div className={cn("w-2 h-2 rounded-full", isSelected ? "bg-lobo-primary" : "bg-zinc-200")} />
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl sm:rounded-[2rem] bg-indigo-500 flex items-center justify-center text-white shadow-xl shadow-indigo-500/20 shrink-0">
            <CalendarIcon className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-4xl font-black text-zinc-900 tracking-tighter uppercase leading-none">Cronograma da Gestão</h1>
            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-[0.2em] sm:tracking-[0.3em] mt-2 sm:mt-3 italic">Planejamento Estratégico da Atlética Lobo</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div className="relative group flex-1 sm:flex-initial">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 group-focus-within:text-lobo-secondary transition-colors" />
            <input 
              type="text" 
              placeholder="Buscar no cronograma..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white border border-zinc-100 rounded-2xl py-3 pl-12 pr-6 text-xs font-bold text-zinc-900 w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-lobo-primary/20 shadow-sm"
            />
          </div>
          <button 
            type="button"
            onClick={openNewEventModal}
            className="flex items-center justify-center gap-3 bg-lobo-dark text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-black/10 hover:scale-105 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4 text-lobo-secondary" />
            Novo Evento
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Calendar Grid */}
        <div className="lg:col-span-9 min-w-0 space-y-8">
          {monthsToShow.map(m => renderCalendar(m))}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-3 min-w-0 space-y-8">
          {/* Categories Card */}
          <div className="bg-white rounded-[2.5rem] border border-zinc-100 shadow-sm p-7">
             <div className="flex items-center justify-between mb-6 px-1">
                <h3 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em]">Categorias do Planner</h3>
                <button 
                  onClick={() => setShowCategoryModal(true)}
                  className="text-lobo-primary font-bold text-[10px] uppercase tracking-wider hover:underline"
                >
                  Gerenciar
                </button>
             </div>
             <div className="grid grid-cols-1 gap-2">
                {getAllCategories(config).map((cat) => (
                  <div key={cat} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-zinc-50 border border-zinc-50 group hover:bg-white hover:border-zinc-100 transition-all cursor-default">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: getCategoryColor(cat, config) }} />
                    <span className="text-[10px] font-black uppercase text-zinc-500 group-hover:text-zinc-900 tracking-tight">{cat.split('/')[0]}</span>
                  </div>
                ))}
             </div>
          </div>

          {/* Upcoming Events Card */}
          <div className="bg-white rounded-[2.5rem] border border-zinc-100 shadow-sm p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform">
               <Bell className="w-12 h-12 text-lobo-secondary" />
            </div>

            <h3 className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] mb-8 flex items-center gap-3">
              Próximos Compromissos
              <div className="flex gap-1">
                <div className="w-1 h-1 rounded-full bg-lobo-primary animate-pulse" />
                <div className="w-1 h-1 rounded-full bg-lobo-primary/40" />
              </div>
            </h3>

            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {upcomingEvents.length > 0 ? (
                upcomingEvents.map((event, idx) => (
                  <div key={`${event.id}-${idx}`} className="group/item relative p-4 rounded-3xl bg-zinc-50 border border-zinc-50 hover:bg-white hover:border-zinc-100 hover:shadow-xl hover:shadow-black/5 transition-all">
                    <div className="flex items-center justify-between gap-2 mb-2">
                       <span 
                         className="text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg truncate min-w-0"
                         style={{ backgroundColor: getCategoryColor(event.category, config) + '1A', color: getCategoryColor(event.category, config) }}
                       >
                          {event.category}
                       </span>
                       <div className="flex items-center gap-1.5 shrink-0">
                         <button
                          type="button"
                          onClick={() => openEditModal(event)}
                          disabled={isSaving}
                          aria-label={`Editar compromisso ${event.title}`}
                          className="w-11 h-11 flex items-center justify-center rounded-xl bg-zinc-200/70 text-zinc-700 hover:bg-lobo-primary hover:text-white transition-all active:scale-95 disabled:opacity-30 shrink-0"
                          title="Editar Compromisso"
                         >
                            <Pencil className="w-4 h-4" />
                         </button>
                         <button 
                          type="button"
                          onClick={() => setConfirmDelete({ id: event.id, title: event.title })}
                          disabled={isSaving}
                          aria-label={`Excluir compromisso ${event.title}`}
                          className="w-11 h-11 flex items-center justify-center rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all active:scale-95 disabled:opacity-30 shrink-0"
                          title="Excluir Compromisso"
                         >
                            <Trash2 className="w-4 h-4" />
                         </button>
                       </div>
                    </div>
                    <h4 className="text-xs font-black text-zinc-900 uppercase leading-tight mb-2">{event.title}</h4>
                    <div className="flex items-center gap-4">
                       <div className="flex items-center gap-1.5 text-zinc-600">
                          <Clock className="w-3.5 h-3.5" />
                          <span className="text-xs font-bold uppercase">{format(new Date(event.date), "dd 'de' MMM", { locale: ptBR })}</span>
                       </div>
                       {event.location && (
                         <div className="flex items-center gap-1.5 text-zinc-600">
                            <MapPin className="w-3.5 h-3.5" />
                            <span className="text-xs font-bold uppercase truncate max-w-[120px]">{event.location}</span>
                         </div>
                       )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                   <div className="w-16 h-16 rounded-3xl bg-zinc-50 flex items-center justify-center mb-4">
                      <Sparkles className="w-8 h-8 text-zinc-400" />
                   </div>
                   <p className="text-xs font-black uppercase tracking-widest text-zinc-600">Agenda limpa por enquanto</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Categories Modal */}
      <AnimatePresence>
        {showCategoryModal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCategoryModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] sm:w-[90%] max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl z-[101] border border-zinc-100"
            >
              <div className="p-5 sm:p-8 pb-5 sm:pb-6 border-b border-zinc-100 flex items-center justify-between">
                <h3 className="text-xl sm:text-2xl font-black tracking-tight">Categorias</h3>
                <button onClick={() => setShowCategoryModal(false)} className="w-11 h-11 md:w-8 md:h-8 flex items-center justify-center rounded-full hover:bg-zinc-100 transition-colors">
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              <div className="p-5 sm:p-8 space-y-6">
                <div className="space-y-4 max-h-[30vh] overflow-y-auto pr-2 custom-scrollbar">
                  {getAllCategories(config).length === 0 ? (
                    <p className="text-zinc-500 text-sm text-center">Nenhuma categoria criada ainda.</p>
                  ) : (
                    getAllCategories(config).map((cat) => {
                      const color = getCategoryColor(cat, config);
                      const isDefault = Object.keys(DEFAULT_CATEGORY_COLORS).includes(cat);
                      return (
                      <div key={cat} className="flex justify-between items-center group gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: color }} />
                          <span className="font-bold text-sm text-zinc-700 uppercase tracking-wide truncate">{cat}</span>
                        </div>
                        <button 
                          type="button"
                          onClick={() => setCategoryToDelete({ name: cat, isDefault })}
                          aria-label={`Excluir categoria ${cat}`}
                          className="min-h-[44px] min-w-[44px] px-3 py-2 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-xs font-black uppercase tracking-wider rounded-xl active:scale-95 transition-all shrink-0"
                        >
                          Excluir
                        </button>
                      </div>
                    )})
                  )}
                </div>

                <div className="border-t border-zinc-100 pt-6 space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Nova categoria</label>
                    <input 
                      type="text" 
                      value={newCategoryName}
                      onChange={e => setNewCategoryName(e.target.value)}
                      placeholder="Nome (ex: Reunião)"
                      className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 focus:ring-2 focus:ring-lobo-primary/20 outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Cor</label>
                    <div className="flex flex-wrap gap-3">
                      {AVAILABLE_COLORS.map(color => (
                          <button
                             key={`cat-color-${color}`}
                             onClick={() => setNewCategoryColor(color)}
                             className={cn(
                               "w-11 h-11 md:w-10 md:h-10 rounded-full transition-all border-2",
                               newCategoryColor === color ? "border-zinc-900 scale-110 shadow-md" : "border-transparent hover:scale-110"
                             )}
                             style={{ backgroundColor: color }}
                          />
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button 
                      onClick={handleAddCategory}
                      disabled={isSavingCategory}
                      className="py-3 px-6 bg-lobo-primary text-white font-black text-xs uppercase tracking-widest rounded-2xl hover:scale-105 transition-all disabled:opacity-50"
                    >
                      {isSavingCategory ? 'Adicionando...' : 'Adicionar'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* New / Edit Event Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeEventModal}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] sm:w-full max-w-lg bg-white rounded-[2rem] sm:rounded-[3rem] shadow-2xl z-[110] overflow-hidden"
            >
              <div className="bg-lobo-dark p-6 sm:p-8 text-white relative">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                   {editingEventId ? (
                     <Pencil className="w-20 h-20 text-lobo-primary" />
                   ) : (
                     <Plus className="w-20 h-20 text-lobo-primary" />
                   )}
                </div>
                <h3 className="text-2xl font-black tracking-tight">
                  {editingEventId ? 'Editar evento' : 'Novo evento'}
                </h3>
                <p className="text-[9px] text-lobo-primary font-bold uppercase tracking-[0.3em] mt-2 italic">
                  {editingEventId ? 'Atualizar Compromisso no Cronograma' : 'Adicionar ao Cronograma Oficial'}
                </p>
              </div>

              <div className="p-5 sm:p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                {formError && (
                  <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3">
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span className="text-xs font-bold text-red-700 leading-snug">
                      {formError}
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Título *</label>
                  <input 
                    type="text" 
                    value={newEvent.title || ''}
                    onChange={e => {
                      setFormError(null);
                      setNewEvent({...newEvent, title: e.target.value});
                    }}
                    placeholder="Ex: Reunião de diretoria"
                    className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 focus:ring-2 focus:ring-lobo-primary/20 outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Categoria</label>
                  <select 
                    value={newEvent.category || 'Sem categoria'}
                    onChange={e => {
                      setFormError(null);
                      setNewEvent({...newEvent, category: e.target.value as any});
                    }}
                    className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 outline-none"
                  >
                    <option value="Sem categoria">Sem categoria</option>
                    {(() => {
                      const availableCategories = getAllCategories(config);
                      const currentCat = newEvent.category;
                      const options =
                        currentCat &&
                        currentCat !== 'Sem categoria' &&
                        !availableCategories.includes(currentCat)
                          ? [currentCat, ...availableCategories]
                          : availableCategories;
                      return options.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ));
                    })()}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const nextAllDay = !newEvent.allDay;
                    setFormError(null);
                    setNewEvent({...newEvent, allDay: nextAllDay});
                    if (nextAllDay) {
                      if (startDateInput) setStartDateInput(startDateInput.split('T')[0]);
                      if (endDateInput) setEndDateInput(endDateInput.split('T')[0]);
                    } else {
                      if (startDateInput) setStartDateInput(startDateInput.includes('T') ? startDateInput : `${startDateInput}T12:00`);
                      if (endDateInput) setEndDateInput(endDateInput.includes('T') ? endDateInput : `${endDateInput}T13:00`);
                    }
                  }}
                  className="flex items-center gap-3 mt-4 mb-2 min-h-[44px] w-full text-left"
                >
                  <span
                    className={cn(
                      "w-12 h-6 rounded-full transition-colors relative shrink-0",
                      newEvent.allDay ? "bg-lobo-primary" : "bg-zinc-200"
                    )}
                  >
                    <span className={cn(
                      "block absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-all",
                      newEvent.allDay ? "translate-x-6" : "translate-x-0"
                    )} />
                  </span>
                  <span className="text-sm font-medium text-zinc-900">Dia inteiro</span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Início *</label>
                    <input 
                      type={newEvent.allDay ? "date" : "datetime-local"} 
                      value={startDateInput}
                      onChange={e => {
                        setFormError(null);
                        setStartDateInput(e.target.value);
                      }}
                      className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Fim (opcional)</label>
                    <input 
                      type={newEvent.allDay ? "date" : "datetime-local"} 
                      value={endDateInput}
                      onChange={e => {
                        setFormError(null);
                        setEndDateInput(e.target.value);
                      }}
                      className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Local</label>
                  <input 
                    type="text" 
                    value={newEvent.location || ''}
                    onChange={e => {
                      setFormError(null);
                      setNewEvent({...newEvent, location: e.target.value});
                    }}
                    placeholder="Ex: Sede da atlética"
                    className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">Descrição</label>
                  <textarea 
                    value={newEvent.description || ''}
                    onChange={e => {
                      setFormError(null);
                      setNewEvent({...newEvent, description: e.target.value});
                    }}
                    placeholder="Adicione detalhes sobre o evento..."
                    className="w-full bg-white border border-zinc-200 rounded-2xl py-4 px-6 text-sm font-medium text-zinc-900 outline-none min-h-[100px] resize-none"
                  />
                </div>

                <div className="flex gap-4 pt-4 sticky bottom-0 bg-white pb-2">
                  <button 
                    type="button"
                    onClick={closeEventModal}
                    disabled={isSaving}
                    className="flex-1 min-h-[44px] py-4 border border-zinc-200 text-zinc-600 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-50 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button"
                    onClick={handleSaveEvent}
                    disabled={isSaving || isQuotaExceeded()}
                    className="flex-1 min-h-[44px] py-4 bg-lobo-secondary text-lobo-dark font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? 'Salvando...' : editingEventId ? 'Salvar alterações' : 'Salvar Evento'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmDelete && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDelete(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150]"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] sm:w-full max-w-sm bg-white rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl z-[160] overflow-hidden p-6 sm:p-10 text-center"
            >
              <div className="w-20 h-20 bg-red-50 rounded-3xl flex items-center justify-center text-red-500 mx-auto mb-6">
                <Trash2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-black text-zinc-900 uppercase tracking-tight mb-2">Excluir Compromisso?</h3>
              <p className="text-xs text-zinc-600 font-bold leading-relaxed mb-8">
                Você está prestes a remover o evento <span className="text-zinc-900 font-black">"{confirmDelete.title}"</span>. Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3">
                <button 
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="flex-1 min-h-[44px] py-3.5 border border-zinc-200 text-zinc-700 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-50 active:scale-95 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  type="button"
                  onClick={handleDeleteEvent}
                  disabled={isSaving}
                  className="flex-1 min-h-[44px] py-3.5 bg-red-600 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-red-600/20 hover:bg-red-700 active:scale-95 transition-all"
                >
                  {isSaving ? 'Excluindo...' : 'Sim, Excluir'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <ConfirmDeleteModal
        isOpen={!!categoryToDelete}
        title="Excluir Categoria"
        itemName={categoryToDelete?.name || ''}
        isLoading={isSavingCategory}
        onCancel={() => !isSavingCategory && setCategoryToDelete(null)}
        onConfirm={handleDeleteCategory}
      />
    </div>
  );
};
