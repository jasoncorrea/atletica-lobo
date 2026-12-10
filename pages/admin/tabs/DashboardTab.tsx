import React, { useState, useEffect, useMemo } from 'react';
import { getDb, getConfig, saveConfig, addItem, updateItem, deleteItem } from '../../../services/storageService';
import { Competition, AppConfig, Task, PlannerEvent, BirthdayMember } from '../../../types';
import {
  Package,
  Trophy,
  Calendar,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Activity,
  UserCheck,
  FileText,
  Upload,
  Save,
  X,
  CheckSquare,
  Square,
  Plus,
  Pencil,
  Trash2,
  Clock,
  MapPin,
  Cake,
  AlertCircle,
  Filter,
  User,
  CheckCircle2,
  CalendarClock,
  PartyPopper
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';

interface Props {
  activeComp?: Competition | null;
}

const getStartOfToday = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const parseIsoDateLocal = (isoDate: string): Date | null => {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
  return new Date(year, month - 1, day);
};

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatIsoDatePtBr = (isoDate: string): string => {
  const parsed = parseIsoDateLocal(isoDate);
  if (!parsed) return isoDate;
  return parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatEventTime = (event: PlannerEvent): string => {
  if (event.allDay) return 'Dia todo';
  const d = new Date(event.date);
  if (Number.isNaN(d.getTime())) return 'Horário não definido';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

interface UpcomingBirthday {
  member: BirthdayMember;
  diffDays: number;
  dayMonthLabel: string;
}

export const DashboardTab: React.FC<Props> = ({ activeComp }) => {
  const [db, setDb] = useState(getDb());
  const [config, setConfig] = useState<AppConfig>(getConfig());
  const [isSaving, setIsSaving] = useState(false);

  // Tasks UI state
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL');
  const [showCompletedTasks, setShowCompletedTasks] = useState<boolean>(false);
  const [taskModalOpen, setTaskModalOpen] = useState<boolean>(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskTitle, setTaskTitle] = useState<string>('');
  const [taskAssignee, setTaskAssignee] = useState<string>('');
  const [taskDueDate, setTaskDueDate] = useState<string>(getTodayIsoDate());
  const [taskCompleted, setTaskCompleted] = useState<boolean>(false);
  const [isSubmittingTask, setIsSubmittingTask] = useState<boolean>(false);
  const [taskError, setTaskError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [isDeletingTask, setIsDeletingTask] = useState<boolean>(false);

  useEffect(() => {
    const handleStorage = () => {
      setDb(getDb());
      setConfig(getConfig());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleSaveAnnouncement = async () => {
    setIsSaving(true);
    try {
      await saveConfig(config);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setConfig(prev => ({
        ...prev,
        homeAnnouncementMediaUrl: result,
        homeAnnouncementMediaType: file.type.startsWith('video/') ? 'video' : 'image'
      }));
    };
    reader.readAsDataURL(file);
  };

  // Deduplicated collections
  const allTasks = useMemo(() => {
    const raw = Array.isArray(db.tasks) ? db.tasks : [];
    const seen = new Map<string, Task>();
    raw.forEach(t => {
      if (t && t.id) seen.set(t.id, t);
    });
    return Array.from(seen.values());
  }, [db.tasks]);

  const assignees = useMemo(() => {
    const unique = new Set<string>();
    allTasks.forEach(t => {
      const trimmed = t.assignee?.trim();
      if (trimmed) unique.add(trimmed);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [allTasks]);

  // Reset filter if selected assignee no longer exists
  useEffect(() => {
    if (assigneeFilter !== 'ALL' && !assignees.includes(assigneeFilter)) {
      setAssigneeFilter('ALL');
    }
  }, [assignees, assigneeFilter]);

  const startOfToday = getStartOfToday();
  const startOfTodayTime = startOfToday.getTime();

  const isTaskOverdue = (task: Task): boolean => {
    if (task.completed) return false;
    const due = parseIsoDateLocal(task.dueDate);
    if (!due) return false;
    return due.getTime() < startOfTodayTime;
  };

  const isTaskDueToday = (task: Task): boolean => {
    if (task.completed) return false;
    const due = parseIsoDateLocal(task.dueDate);
    if (!due) return false;
    return due.getTime() === startOfTodayTime;
  };

  const { visibleTasks, pendingCount, overdueCount, completedCount } = useMemo(() => {
    const filteredByAssignee = assigneeFilter === 'ALL'
      ? allTasks
      : allTasks.filter(t => t.assignee?.trim() === assigneeFilter);

    const pending = filteredByAssignee.filter(t => !t.completed);
    const completed = filteredByAssignee.filter(t => t.completed);

    const sortByDueDate = (a: Task, b: Task) => {
      const da = parseIsoDateLocal(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const dbTime = parseIsoDateLocal(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (da !== dbTime) return da - dbTime;
      return a.title.localeCompare(b.title, 'pt-BR');
    };

    pending.sort(sortByDueDate);
    completed.sort(sortByDueDate);

    const overdue = pending.filter(t => {
      const due = parseIsoDateLocal(t.dueDate);
      return due ? due.getTime() < startOfTodayTime : false;
    }).length;

    return {
      visibleTasks: showCompletedTasks ? [...pending, ...completed] : pending,
      pendingCount: pending.length,
      overdueCount: overdue,
      completedCount: completed.length
    };
  }, [allTasks, assigneeFilter, showCompletedTasks, startOfTodayTime]);

  // Upcoming 5 plannerEvents
  const upcomingEvents = useMemo(() => {
    const raw = Array.isArray(db.plannerEvents) ? db.plannerEvents : [];
    const seen = new Map<string, PlannerEvent>();
    raw.forEach(ev => {
      if (ev && ev.id) seen.set(ev.id, ev);
    });

    return Array.from(seen.values())
      .filter(ev => {
        const refTime = typeof ev.endDate === 'number' && !Number.isNaN(ev.endDate)
          ? Math.max(ev.date, ev.endDate)
          : ev.date;
        return typeof refTime === 'number' && refTime >= startOfTodayTime;
      })
      .sort((a, b) => a.date - b.date)
      .slice(0, 5);
  }, [db.plannerEvents, startOfTodayTime]);

  // Upcoming birthdays in the next 7 days (today through today + 7 days)
  const weeklyBirthdays = useMemo<UpcomingBirthday[]>(() => {
    const raw = Array.isArray(db.birthdays) ? db.birthdays : [];
    const seen = new Map<string, BirthdayMember>();
    raw.forEach(b => {
      if (b && b.id) seen.set(b.id, b);
    });

    const today = getStartOfToday();
    const currentYear = today.getFullYear();
    const msPerDay = 86400000;
    const results: UpcomingBirthday[] = [];

    seen.forEach(member => {
      if (!member.birthDate) return;
      const parts = member.birthDate.split('-');
      if (parts.length !== 3) return;
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      if (Number.isNaN(month) || Number.isNaN(day)) return;

      let nextBirthday = new Date(currentYear, month - 1, day);
      if (nextBirthday.getTime() < today.getTime()) {
        nextBirthday = new Date(currentYear + 1, month - 1, day);
      }

      const diffDays = Math.round((nextBirthday.getTime() - today.getTime()) / msPerDay);
      if (diffDays >= 0 && diffDays <= 7) {
        const dayMonthLabel = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
        results.push({ member, diffDays, dayMonthLabel });
      }
    });

    return results.sort((a, b) => {
      if (a.diffDays !== b.diffDays) return a.diffDays - b.diffDays;
      return a.member.name.localeCompare(b.member.name, 'pt-BR');
    });
  }, [db.birthdays]);

  // Task Modal Handlers
  const openCreateTaskModal = () => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskAssignee(assigneeFilter !== 'ALL' ? assigneeFilter : '');
    setTaskDueDate(getTodayIsoDate());
    setTaskCompleted(false);
    setTaskError(null);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskAssignee(task.assignee);
    setTaskDueDate(task.dueDate || getTodayIsoDate());
    setTaskCompleted(Boolean(task.completed));
    setTaskError(null);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = taskTitle.trim();
    const cleanAssignee = taskAssignee.trim();
    if (!cleanTitle || !cleanAssignee || !taskDueDate) {
      setTaskError('Preencha título, responsável e prazo.');
      return;
    }

    setIsSubmittingTask(true);
    setTaskError(null);

    try {
      if (editingTask) {
        await updateItem('tasks', editingTask.id, {
          id: editingTask.id,
          title: cleanTitle,
          assignee: cleanAssignee,
          dueDate: taskDueDate,
          completed: taskCompleted,
          createdAt: editingTask.createdAt ?? Date.now()
        });
      } else {
        await addItem('tasks', {
          title: cleanTitle,
          assignee: cleanAssignee,
          dueDate: taskDueDate,
          completed: false,
          createdAt: Date.now()
        });
      }
      setTaskModalOpen(false);
      setEditingTask(null);
    } catch (err) {
      console.error('Erro ao salvar tarefa:', err);
      setTaskError('Não foi possível salvar a tarefa. Tente novamente.');
    } finally {
      setIsSubmittingTask(false);
    }
  };

  const handleToggleTaskCompleted = async (task: Task) => {
    setTaskError(null);
    try {
      await updateItem('tasks', task.id, {
        id: task.id,
        title: task.title,
        assignee: task.assignee,
        dueDate: task.dueDate,
        completed: !task.completed,
        createdAt: task.createdAt ?? Date.now()
      });
    } catch (err) {
      console.error('Erro ao atualizar tarefa:', err);
      setTaskError('Não foi possível atualizar o status da tarefa.');
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setIsDeletingTask(true);
    setTaskError(null);
    try {
      await deleteItem('tasks', taskToDelete.id);
      setTaskToDelete(null);
    } catch (err) {
      console.error('Erro ao apagar tarefa:', err);
      setTaskError('Não foi possível apagar a tarefa. Tente novamente.');
    } finally {
      setIsDeletingTask(false);
    }
  };

  // Existing Stats Calculations
  const displayComp = activeComp || db.competitions.find(c => c.isActive);
  const totalSocios = db.socios.length;

  const activeSocios = db.socios.filter(s => {
    if (!s.expiryDate) return false;
    const parts = s.expiryDate.split('/');
    if (parts.length !== 3) return false;

    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const year = parseInt(parts[2], 10);

    const expiry = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);

    return expiry >= today;
  }).length;
  const lowStock = db.products.filter(p => p.quantity < 5).length;

  return (
    <div className="space-y-10 animate-fade-in">
      {/* Header Overview */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-black text-lobo-dark tracking-tighter uppercase leading-none">Visão Central</h2>
          <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest leading-none">Inteligência Operacional Atlética Lobo</p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          {displayComp && (
            <div className="bg-lobo-primary px-6 py-3 rounded-2xl shadow-xl shadow-lobo-primary/20 flex items-center gap-3">
              <Trophy className="w-5 h-5 text-white" />
              <div>
                <p className="text-[9px] font-black text-white/40 uppercase tracking-widest leading-none">Comp. em Foco</p>
                <p className="text-xs font-black text-white leading-none mt-1 uppercase">{displayComp.name}</p>
              </div>
            </div>
          )}
          <div className="bg-lobo-dark px-6 py-3 rounded-2xl text-white shadow-xl flex items-center gap-3">
            <Calendar className="w-5 h-5 text-lobo-secondary" />
            <div className="text-right">
              <p className="text-[9px] font-black text-white/40 uppercase tracking-widest leading-none">Data Atual</p>
              <p className="text-xs font-black leading-none mt-1">{new Date().toLocaleDateString('pt-BR')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Top Operational Trio: Tarefas Pendentes, Próximos Eventos, Aniversários da Semana */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6 items-start">
        {/* Bloco 1: Tarefas Pendentes */}
        <div className="md:col-span-2 xl:col-span-6 bg-white border border-zinc-100 rounded-[2.5rem] p-6 sm:p-8 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-lobo-primary text-lobo-secondary flex items-center justify-center shadow-lg shadow-lobo-primary/20 shrink-0">
                <CheckSquare className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] leading-none">Diretoria</p>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <h3 className="text-lg font-black text-lobo-dark tracking-tight uppercase leading-none">
                    Tarefas Pendentes
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-xl bg-zinc-100 text-zinc-700 text-[10px] font-black uppercase tracking-widest">
                    {pendingCount}
                  </span>
                  {overdueCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-xl bg-red-100 text-red-700 text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {overdueCount} {overdueCount === 1 ? 'atrasada' : 'atrasadas'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateTaskModal}
              className="px-4 py-3 rounded-2xl bg-lobo-primary hover:bg-lobo-dark text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-lobo-primary/20 active:scale-95 transition-all duration-300 shrink-0"
            >
              <Plus className="w-4 h-4 text-lobo-secondary" />
              Nova Tarefa
            </button>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-zinc-100">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Filter className="w-4 h-4 text-zinc-400 shrink-0" />
              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                aria-label="Filtrar por responsável"
                className="w-full sm:w-auto sm:min-w-[200px] bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-lobo-primary/30 focus:border-lobo-primary transition-all"
              >
                <option value="ALL">Todos os responsáveis</option>
                {assignees.map(person => (
                  <option key={person} value={person}>{person}</option>
                ))}
              </select>
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => setShowCompletedTasks(prev => !prev)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 active:scale-95 flex items-center justify-center gap-1.5 shrink-0",
                  showCompletedTasks
                    ? "bg-lobo-dark text-lobo-secondary"
                    : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200"
                )}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {showCompletedTasks ? 'Ocultar concluídas' : `Concluídas (${completedCount})`}
              </button>
            )}
          </div>

          {taskError && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {taskError}
              </span>
              <button
                type="button"
                onClick={() => setTaskError(null)}
                className="p-1 rounded-lg hover:bg-red-100 transition-colors"
                aria-label="Fechar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Task List */}
          {visibleTasks.length === 0 ? (
            <div className="py-10 px-6 rounded-3xl bg-zinc-50 border border-dashed border-zinc-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-zinc-100 text-zinc-400 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                  {allTasks.length === 0
                    ? 'Nenhuma tarefa cadastrada'
                    : assigneeFilter !== 'ALL'
                      ? `Tudo em dia para ${assigneeFilter}!`
                      : 'Todas as tarefas estão concluídas!'}
                </p>
                <p className="text-xs font-medium text-zinc-400">
                  {allTasks.length === 0
                    ? 'Adicione as demandas da diretoria para acompanhar prazos por aqui.'
                    : completedCount > 0 && !showCompletedTasks
                      ? 'Clique em "Concluídas" acima se quiser revisar tarefas finalizadas.'
                      : 'Adicione uma nova tarefa ou ajuste o filtro de responsável.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {visibleTasks.map((task) => {
                const overdue = isTaskOverdue(task);
                const dueToday = isTaskDueToday(task);

                return (
                  <div
                    key={task.id}
                    className={cn(
                      "p-4 rounded-2xl border transition-all duration-300 flex items-start justify-between gap-3",
                      task.completed
                        ? "bg-zinc-50/70 border-zinc-100 opacity-75"
                        : overdue
                          ? "bg-red-50/80 border-red-200 shadow-sm shadow-red-500/5"
                          : "bg-zinc-50 border-zinc-100 hover:border-lobo-primary/30"
                    )}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskCompleted(task)}
                        aria-label={task.completed ? 'Marcar tarefa como pendente' : 'Concluir tarefa'}
                        className="w-11 h-11 -ml-2 -mt-2 md:ml-0 md:mt-0.5 md:w-6 md:h-6 flex items-center justify-center shrink-0 transition-all active:scale-95"
                      >
                        <span
                          className={cn(
                            "w-6 h-6 rounded-lg flex items-center justify-center transition-all",
                            task.completed
                              ? "bg-emerald-500 text-white"
                              : overdue
                                ? "bg-white border-2 border-red-400 text-transparent hover:border-red-600"
                                : "bg-white border-2 border-zinc-300 text-transparent hover:border-lobo-primary"
                          )}
                        >
                          {task.completed ? <CheckSquare className="w-4 h-4" /> : <Square className="w-3.5 h-3.5 opacity-0" />}
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={cn(
                            "text-sm font-black tracking-tight break-words",
                            task.completed
                              ? "line-through text-zinc-400"
                              : overdue
                                ? "text-red-900"
                                : "text-zinc-900"
                          )}>
                            {task.title}
                          </p>
                          {overdue && (
                            <span className="px-2 py-0.5 rounded-lg bg-red-600 text-white text-[9px] font-black uppercase tracking-widest">
                              Atrasada
                            </span>
                          )}
                          {dueToday && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-widest">
                              Vence hoje
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                          <span className={cn(
                            "inline-flex items-center gap-1 text-[11px] font-bold",
                            overdue ? "text-red-700/80" : "text-zinc-500"
                          )}>
                            <User className="w-3.5 h-3.5" />
                            {task.assignee}
                          </span>
                          <span className={cn(
                            "inline-flex items-center gap-1 text-[11px] font-bold tabular-nums",
                            task.completed
                              ? "text-zinc-400"
                              : overdue
                                ? "text-red-700 font-black"
                                : dueToday
                                  ? "text-amber-700 font-black"
                                  : "text-zinc-500"
                          )}>
                            <Clock className="w-3.5 h-3.5" />
                            Prazo: {formatIsoDatePtBr(task.dueDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTaskModal(task)}
                        aria-label={`Editar tarefa ${task.title}`}
                        title="Editar tarefa"
                        className="w-11 h-11 flex items-center justify-center rounded-xl bg-white border border-zinc-200 text-zinc-700 hover:text-lobo-primary hover:border-lobo-primary/40 active:scale-95 transition-all"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskToDelete(task)}
                        aria-label={`Apagar tarefa ${task.title}`}
                        title="Apagar tarefa"
                        className="w-11 h-11 flex items-center justify-center rounded-xl bg-red-50 border border-red-100 text-red-600 hover:text-white hover:bg-red-600 hover:border-red-600 active:scale-95 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bloco 2: Próximos Eventos */}
        <div className="md:col-span-1 xl:col-span-3 bg-white border border-zinc-100 rounded-[2.5rem] p-6 sm:p-7 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-300">
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-lobo-dark text-lobo-secondary flex items-center justify-center shadow-lg shadow-lobo-dark/20 shrink-0">
              <CalendarClock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-black text-zinc-600 uppercase tracking-[0.2em] leading-none">Agenda</p>
              <h3 className="text-lg font-black text-lobo-dark tracking-tight uppercase leading-none mt-1.5">
                Próximos Eventos
              </h3>
            </div>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="py-10 px-5 rounded-3xl bg-zinc-50 border border-dashed border-zinc-200 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-white border border-zinc-100 text-zinc-500 flex items-center justify-center mx-auto shadow-sm">
                <Calendar className="w-5 h-5" />
              </div>
              <p className="text-xs font-black text-zinc-700 uppercase tracking-wider">Sem eventos próximos</p>
              <p className="text-xs font-medium text-zinc-600">
                Os próximos compromissos cadastrados no Planejador aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => {
                const eventDate = new Date(ev.date);
                const dayStr = String(eventDate.getDate()).padStart(2, '0');
                const monthStr = eventDate
                  .toLocaleDateString('pt-BR', { month: 'short' })
                  .replace('.', '')
                  .toUpperCase();

                return (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 hover:border-lobo-primary/30 transition-all duration-300 flex items-start gap-3"
                  >
                    <div className="w-12 h-12 rounded-xl bg-lobo-primary text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
                      <span className="text-sm font-black leading-none tabular-nums">{dayStr}</span>
                      <span className="text-[9px] font-black text-lobo-secondary uppercase tracking-widest mt-0.5 leading-none">
                        {monthStr}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-black text-zinc-900 uppercase tracking-tight leading-snug line-clamp-2">
                        {ev.title}
                      </p>
                      <div className="flex flex-col gap-0.5 text-[11px] font-bold text-zinc-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-lobo-primary shrink-0" />
                          <span>{eventDate.toLocaleDateString('pt-BR')} • {formatEventTime(ev)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MapPin className="w-3 h-3 text-lobo-primary shrink-0" />
                          <span className="truncate">{ev.location?.trim() || 'Local não informado'}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bloco 3: Aniversários da Semana */}
        <div className="md:col-span-1 xl:col-span-3 bg-white border border-zinc-100 rounded-[2.5rem] p-6 sm:p-7 shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all duration-300">
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-lobo-secondary/15 text-lobo-primary flex items-center justify-center shrink-0">
              <Cake className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-black text-zinc-600 uppercase tracking-[0.2em] leading-none">Próximos 7 dias</p>
              <h3 className="text-lg font-black text-lobo-dark tracking-tight uppercase leading-none mt-1.5">
                Aniversários
              </h3>
            </div>
          </div>

          {weeklyBirthdays.length === 0 ? (
            <div className="py-10 px-5 rounded-3xl bg-zinc-50 border border-dashed border-zinc-200 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-white border border-zinc-100 text-zinc-500 flex items-center justify-center mx-auto shadow-sm">
                <PartyPopper className="w-5 h-5" />
              </div>
              <p className="text-xs font-black text-zinc-700 uppercase tracking-wider">Nenhum esta semana</p>
              <p className="text-xs font-medium text-zinc-600">
                Não há aniversariantes cadastrados para os próximos 7 dias.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {weeklyBirthdays.map(({ member, diffDays, dayMonthLabel }) => {
                const isToday = diffDays === 0;
                const badgeText = isToday
                  ? 'Hoje!'
                  : diffDays === 1
                    ? 'Amanhã'
                    : `Em ${diffDays} dias`;

                return (
                  <div
                    key={member.id}
                    className={cn(
                      "p-3.5 rounded-2xl border transition-all duration-300 flex items-center justify-between gap-3",
                      isToday
                        ? "bg-lobo-primary text-white border-lobo-primary shadow-lg shadow-lobo-primary/20"
                        : "bg-zinc-50 border-zinc-100 hover:border-lobo-secondary/50"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={cn(
                        "text-xs font-black uppercase tracking-tight truncate",
                        isToday ? "text-white" : "text-zinc-900"
                      )}>
                        {member.name}
                      </p>
                      <p className={cn(
                        "text-[10px] font-bold uppercase tracking-widest truncate mt-0.5",
                        isToday ? "text-white/70" : "text-zinc-400"
                      )}>
                        {member.role || 'Diretoria'} • {dayMonthLabel}
                      </p>
                    </div>
                    <span className={cn(
                      "px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest shrink-0",
                      isToday
                        ? "bg-lobo-secondary text-lobo-dark"
                        : "bg-white border border-zinc-200 text-lobo-primary"
                    )}>
                      {badgeText}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Main Stats Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          {
            label: 'Sócios Ativos',
            value: activeSocios,
            icon: UserCheck,
            color: 'text-blue-500',
            bg: 'bg-blue-500/10',
            trend: `${totalSocios} total`,
            positive: true
          },
          {
            label: 'Estoque Crítico',
            value: lowStock,
            icon: Package,
            color: 'text-lobo-primary',
            bg: 'bg-lobo-primary/10',
            trend: 'Atenção',
            positive: lowStock === 0
          },
          {
            label: 'Saúde do Sistema',
            value: '100%',
            icon: ShieldCheck,
            color: 'text-purple-500',
            bg: 'bg-purple-500/10',
            trend: 'Protegido',
            positive: true
          }
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white border border-zinc-100 p-8 rounded-[2.5rem] shadow-sm hover:shadow-xl hover:shadow-black/5 transition-all group"
          >
            <div className="flex justify-between items-start mb-6">
              <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110", stat.bg)}>
                <stat.icon className={cn("w-7 h-7", stat.color)} />
              </div>
              <div className={cn(
                "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                stat.positive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
              )}>
                {stat.trend}
              </div>
            </div>
            <p className="text-xs font-black text-zinc-600 uppercase tracking-[0.2em] mb-1.5">{stat.label}</p>
            <h4 className="text-2xl font-black text-zinc-900 tracking-tight tabular-nums">{stat.value}</h4>
          </motion.div>
        ))}
      </section>

      {/* Distribution & Lists */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-lobo-dark rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 text-white shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-xl font-black uppercase tracking-tight mb-8">Saúde Social</h3>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-xs font-black uppercase tracking-[0.2em] text-white/80 mb-3">
                  <span>Aderência do Plano</span>
                  <span className="text-lobo-secondary">{((activeSocios / (totalSocios || 1)) * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(activeSocios / (totalSocios || 1)) * 100}%` }}
                    className="h-full bg-lobo-secondary shadow-[0_0_15px_rgba(227,135,2,0.6)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="bg-white/5 p-5 rounded-3xl border border-white/10">
                  <p className="text-xs font-black text-white/80 uppercase tracking-widest mb-1">Membros Ativos</p>
                  <p className="text-2xl font-black ">{activeSocios}</p>
                </div>
                <div className="bg-white/5 p-5 rounded-3xl border border-white/10">
                  <p className="text-xs font-black text-white/80 uppercase tracking-widest mb-1">Total Base</p>
                  <p className="text-2xl font-black ">{totalSocios}</p>
                </div>
              </div>
            </div>
          </div>
          <Zap className="absolute -right-10 -bottom-10 w-48 h-48 opacity-[0.03] text-lobo-primary rotate-12" />
        </div>

        <div className="bg-white border border-zinc-100 rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-8 shadow-sm">
          <h3 className="text-xs font-black text-lobo-secondary uppercase tracking-widest mb-6 flex items-center gap-2">
            <Activity className="w-4 h-4 text-lobo-primary" />
            Próximas Competições
          </h3>
          <div className="space-y-4">
            {db.competitions.slice(0, 3).map((c, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-50 border border-zinc-100 group hover:border-lobo-primary transition-colors cursor-pointer">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                  c.isActive ? "bg-lobo-primary text-white" : "bg-white text-zinc-500 group-hover:text-lobo-primary"
                )}>
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="flex-grow min-w-0">
                  <p className="text-xs font-black text-zinc-900 uppercase tracking-tight truncate">{c.name}</p>
                  <p className="text-xs font-bold text-zinc-600 uppercase tracking-widest">{c.year}</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-400" />
              </div>
            ))}
            {db.competitions.length === 0 && (
              <p className="text-center py-6 text-xs font-bold text-zinc-600 uppercase tracking-widest italic">Nenhuma competição</p>
            )}
          </div>
          <button className="w-full min-h-[44px] mt-6 py-4 rounded-2xl bg-zinc-100 text-xs font-black text-zinc-700 uppercase tracking-[0.2em] hover:bg-lobo-dark hover:text-white transition-all">Ver Calendário Completo</button>
        </div>
      </section>

      {/* Featured Home Announcement Editor */}
      <section className="bg-lobo-dark rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 text-white relative overflow-hidden">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-lobo-secondary/15 rounded-2xl text-lobo-secondary">
              <FileText className="w-5 h-5" />
              <span className="text-xs font-black uppercase tracking-widest">Destaque da Home</span>
            </div>
            <div className="space-y-4">
              <h3 className="text-3xl font-black tracking-tight">Comunicado Principal</h3>
              <p className="text-sm text-white/80 font-medium leading-relaxed">
                Adicione um título, corpo de texto e uma mídia (foto ou vídeo) para aparecer em destaque na página inicial, logo abaixo do feed de eventos.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-white/80 ml-1">Título do Comunicado</label>
                <input
                  type="text"
                  value={config.homeAnnouncementTitle || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, homeAnnouncementTitle: e.target.value }))}
                  placeholder="Ex: Novos Mantos Disponíveis!"
                  className="w-full bg-white/5 border border-white/15 rounded-2xl px-5 py-4 text-sm font-bold placeholder:text-white/50 focus:ring-2 focus:ring-lobo-primary focus:bg-white/10 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-white/80 ml-1">Corpo do Texto</label>
                <textarea
                  value={config.homeAnnouncementBody || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, homeAnnouncementBody: e.target.value }))}
                  placeholder="Descreva o anúncio em detalhes..."
                  rows={4}
                  className="w-full bg-white/5 border border-white/15 rounded-2xl px-5 py-4 text-sm font-bold placeholder:text-white/50 focus:ring-2 focus:ring-lobo-primary focus:bg-white/10 outline-none transition-all resize-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-widest text-white/80 ml-1">Mídia do Destaque</label>
              <div className={cn(
                "relative h-64 w-full rounded-[2.5rem] border-2 border-dashed flex flex-col items-center justify-center transition-all overflow-hidden",
                config.homeAnnouncementMediaUrl ? "border-lobo-primary/30" : "border-white/20 hover:border-white/40"
              )}>
                {config.homeAnnouncementMediaUrl ? (
                  <>
                    {config.homeAnnouncementMediaType === 'video' ? (
                      <video src={config.homeAnnouncementMediaUrl} className="absolute inset-0 w-full h-full object-cover" muted loop autoPlay />
                    ) : (
                      <img src={config.homeAnnouncementMediaUrl} className="absolute inset-0 w-full h-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-transparent flex items-start justify-end p-3">
                      <button
                        type="button"
                        onClick={() => setConfig(prev => ({ ...prev, homeAnnouncementMediaUrl: null, homeAnnouncementMediaType: null }))}
                        aria-label="Remover mídia"
                        title="Remover mídia"
                        className="w-11 h-11 flex items-center justify-center bg-red-600 hover:bg-red-700 rounded-full text-white shadow-xl active:scale-95 transition-all"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-8">
                    <div className="w-16 h-16 bg-white/10 rounded-3xl flex items-center justify-center mx-auto mb-4 text-white/80">
                      <Upload className="w-8 h-8" />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest text-white/85 mb-2">Selecione uma Mídia</p>
                    <p className="text-xs font-bold text-white/65">JPG, PNG ou MP4</p>
                    <input
                      type="file"
                      onChange={handleFileChange}
                      accept="image/*,video/*"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4 pt-6">
              <button
                onClick={handleSaveAnnouncement}
                disabled={isSaving}
                className="flex-grow bg-lobo-secondary hover:bg-lobo-secondary/90 disabled:opacity-50 text-lobo-dark py-5 rounded-3xl font-black uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-xl shadow-lobo-primary/20"
              >
                {isSaving ? (
                  <div className="w-5 h-5 border-2 border-lobo-dark/30 border-t-lobo-dark rounded-full animate-spin" />
                ) : (
                  <Save className="w-5 h-5" />
                )}
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
        <FileText className="absolute -right-20 -bottom-20 w-80 h-80 opacity-[0.03] text-lobo-primary -rotate-12" />
      </section>

      {/* Modal: Adicionar / Editar Tarefa */}
      <AnimatePresence>
        {taskModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !isSubmittingTask && setTaskModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-[2.5rem] p-7 sm:p-8 shadow-2xl border border-zinc-100"
            >
              <div className="flex items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-lobo-primary text-lobo-secondary flex items-center justify-center shadow-lg shadow-lobo-primary/20">
                    <CheckSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                      Tarefas da Diretoria
                    </p>
                    <h3 className="text-lg font-black text-lobo-dark uppercase tracking-tight leading-none mt-1">
                      {editingTask ? 'Editar Tarefa' : 'Nova Tarefa'}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !isSubmittingTask && setTaskModalOpen(false)}
                  className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-zinc-100 text-zinc-500 hover:bg-zinc-200 transition-colors"
                  aria-label="Fechar modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveTask} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">
                    Título
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Ex: Fechar orçamento dos uniformes"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-lobo-primary/30 focus:border-lobo-primary transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">
                    Responsável
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    list="task-assignees-suggestions"
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    placeholder="Ex: Maria / Marketing"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-lobo-primary/30 focus:border-lobo-primary transition-all"
                  />
                  <datalist id="task-assignees-suggestions">
                    {assignees.map(person => (
                      <option key={person} value={person} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest ml-1">
                    Prazo
                  </label>
                  <input
                    type="date"
                    required
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-lobo-primary/30 focus:border-lobo-primary transition-all"
                  />
                </div>

                {editingTask && (
                  <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taskCompleted}
                      onChange={(e) => setTaskCompleted(e.target.checked)}
                      className="w-4 h-4 accent-lobo-primary rounded"
                    />
                    <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                      Marcar como concluída
                    </span>
                  </label>
                )}

                {taskError && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {taskError}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isSubmittingTask}
                    onClick={() => setTaskModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTask}
                    className="flex-1 py-3.5 rounded-2xl bg-lobo-primary hover:bg-lobo-dark text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-lobo-primary/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {isSubmittingTask ? 'Salvando...' : editingTask ? 'Salvar' : 'Adicionar'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Confirmação de Exclusão de Tarefa */}
      <AnimatePresence>
        {taskToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !isDeletingTask && setTaskToDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-[2.5rem] p-7 sm:p-8 shadow-2xl border border-zinc-100 space-y-6"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">Confirmar Exclusão</p>
                  <h3 className="text-lg font-black text-lobo-dark tracking-tight uppercase leading-snug">
                    Apagar esta tarefa?
                  </h3>
                  <p className="text-sm font-medium text-zinc-500 pt-1">
                    A tarefa <span className="font-black text-zinc-900">"{taskToDelete.title}"</span> ({taskToDelete.assignee}) será removida permanentemente.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isDeletingTask}
                  onClick={() => setTaskToDelete(null)}
                  className="flex-1 py-3.5 rounded-2xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingTask}
                  onClick={handleConfirmDeleteTask}
                  className="flex-1 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-600/20 active:scale-95 transition-all disabled:opacity-50"
                >
                  {isDeletingTask ? 'Apagando...' : 'Apagar Tarefa'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
