import { useState, useMemo, type ReactNode } from 'react';
import type { Task, Project } from '@ayatodoist/core-kernel';
import { useKernel, useKernelVersion, useLanguage, useProjects } from '@ayatodoist/plugin-sdk/react';
import { Button, Card, EmptyState, Icon, SectionHeading, Pill, cn, type Tone } from '@ayatodoist/plugin-sdk/ui';
import { TaskRow } from './task-row';
import { TaskDetail } from './task-detail';
import { isOverdue, sortTasks, useTaskBuckets } from './helpers';
import { collectDescendantProjectIds } from './project-tree';

interface ViewProps {
  onAddTask?: () => void;
}

function ListCard({ children }: { children: ReactNode }) {
  return <Card className="overflow-hidden">{children}</Card>;
}

function ViewShell({
  title,
  subtitle,
  icon,
  tone,
  count,
  onAddTask,
  children,
  aside,
}: {
  title: string;
  subtitle?: string;
  icon: string;
  tone: Tone;
  count?: number;
  onAddTask?: () => void;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const language = useLanguage();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading
          title={title}
          subtitle={subtitle}
          icon={icon}
          tone={tone}
          action={
            count !== undefined ? (
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-100 px-2 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                {count}
              </span>
            ) : undefined
          }
        />
        <div className="flex items-center gap-2">
          {aside}
          {onAddTask ? (
            <Button variant="primary" icon="plus" onClick={onAddTask}>
              {language === 'ar' ? 'إضافة مهمة' : 'Add task'}
            </Button>
          ) : null}
        </div>
      </div>
      {children}
    </div>
  );
}

export function TaskList({
  tasks,
  emptyTitle,
  emptyBody,
  onOpen,
  onAddTask,
  compact,
  renderSubprojectBadge,
}: {
  tasks: Task[];
  emptyTitle: string;
  emptyBody?: string;
  onOpen: (id: string) => void;
  onAddTask?: () => void;
  compact?: boolean;
  renderSubprojectBadge?: (task: Task) => React.ReactNode;
}) {
  const projects = useProjects();
  const language = useLanguage();
  if (tasks.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="checkCircle"
          title={emptyTitle}
          body={emptyBody}
          action={onAddTask ? <Button variant="soft" icon="plus" onClick={onAddTask}>{language === 'ar' ? 'أضف مهمة' : 'Add a task'}</Button> : undefined}
        />
      </Card>
    );
  }
  return (
    <ListCard>
      {tasks.map((task) => (
        <div key={task.id} className="relative group">
          <TaskRow task={task} project={projects.find((project) => project.id === task.projectId)} onOpen={onOpen} compact={compact} />
          {renderSubprojectBadge?.(task)}
        </div>
      ))}
    </ListCard>
  );
}

export function InboxView({ onAddTask }: ViewProps) {
  const language = useLanguage();
  const { inbox } = useTaskBuckets();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <ViewShell
      title={language === 'ar' ? 'الوارد' : 'Inbox'}
      subtitle={language === 'ar' ? 'كل ما لم يُسند إلى مشروع بعد' : 'Everything not yet assigned to a project'}
      icon="inbox"
      tone="blue"
      count={inbox.length}
      onAddTask={onAddTask}
    >
      <TaskList
        tasks={sortTasks(inbox)}
        emptyTitle={language === 'ar' ? 'الوارد صافٍ تمامًا' : 'Inbox zero'}
        emptyBody={language === 'ar' ? 'أضف أول مهمة وستظهر هنا فورًا. Aya يمكنها إنشاؤها لك أيضًا.' : 'Add your first task and it appears here instantly. Aya can create it for you too.'}
        onOpen={setSelected}
        onAddTask={onAddTask}
      />
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

export function TodayView({ onAddTask }: ViewProps) {
  const language = useLanguage();
  const { today, overdue } = useTaskBuckets();
  const [selected, setSelected] = useState<string | null>(null);
  const tasks = sortTasks([...overdue, ...today]);
  return (
    <ViewShell
      title={language === 'ar' ? 'اليوم' : 'Today'}
      subtitle={language === 'ar' ? 'مهام اليوم والمتأخرة' : 'Today’s tasks plus anything overdue'}
      icon="today"
      tone="purple"
      count={tasks.length}
      onAddTask={onAddTask}
    >
      {overdue.length > 0 ? (
        <div className="flex items-center gap-2 rounded-[10px] border border-rose-100 bg-rose-50/70 px-3 py-2 text-[11.5px] font-semibold text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          <Icon name="alert" size={14} />
          {language === 'ar' ? `${overdue.length} مهمة متأخرة تحتاج قرارًا` : `${overdue.length} overdue task(s) need a decision`}
        </div>
      ) : null}
      <TaskList
        tasks={tasks}
        emptyTitle={language === 'ar' ? 'لا مهام اليوم' : 'Nothing due today'}
        emptyBody={language === 'ar' ? 'استمتع بصفاء اليوم، أو خطط لمهمة قادمة.' : 'Enjoy the clear day, or plan something ahead.'}
        onOpen={setSelected}
        onAddTask={onAddTask}
      />
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

export function UpcomingView({ onAddTask }: ViewProps) {
  const language = useLanguage();
  const { upcoming } = useTaskBuckets();
  const [selected, setSelected] = useState<string | null>(null);
  const groups = new Map<string, Task[]>();
  for (const task of sortTasks(upcoming)) {
    const key = task.dueDate ?? '';
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  return (
    <ViewShell
      title={language === 'ar' ? 'القادمة' : 'Upcoming'}
      subtitle={language === 'ar' ? 'الأيام السبعة القادمة' : 'The next seven days'}
      icon="upcoming"
      tone="amber"
      count={upcoming.length}
      onAddTask={onAddTask}
    >
      {groups.size === 0 ? (
        <TaskList tasks={[]} emptyTitle={language === 'ar' ? 'لا شيء قادم هذا الأسبوع' : 'Nothing upcoming this week'} onOpen={setSelected} onAddTask={onAddTask} />
      ) : (
        <div className="space-y-3">
          {[...groups.entries()].map(([day, tasks]) => (
            <div key={day}>
              <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{day}</p>
              <TaskList tasks={tasks} emptyTitle="" onOpen={setSelected} />
            </div>
          ))}
        </div>
      )}
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

/**
 * Project page.
 *
 * A parent project shows three clearly separated layers:
 *  1. subproject folder cards (each opens its own standalone page),
 *  2. the parent's own direct tasks,
 *  3. the descendant tasks, grouped per subproject behind one toggle,
 * so a subproject's notes never read as plain tasks of the parent.
 */
export function ProjectView({
  projectId,
  onAddTask,
  onOpenProject,
  onAddSubproject,
}: ViewProps & {
  projectId: string;
  onOpenProject?: (projectId: string) => void;
  onAddSubproject?: (parentId: string) => void;
}) {
  const kernel = useKernel();
  useKernelVersion();
  const language = useLanguage();
  const ar = language === 'ar';
  const projects = useProjects();
  const project = findProjectById(projects, projectId);

  // Collect descendant project IDs for filtering tasks
  const descendantIds = useMemo(() => collectDescendantProjectIds(projectId, projects), [projectId, projects]);
  const allRelatedProjectIds = useMemo(() => new Set([projectId, ...descendantIds]), [projectId, descendantIds]);

  // Filter tasks belonging to this project and all its descendants
  const allTasks = useMemo(() =>
    sortTasks(kernel.store.list('tasks').filter((task) =>
      allRelatedProjectIds.has(task.projectId) && !task.deletedAt
    )),
  [kernel, allRelatedProjectIds]);

  const [selected, setSelected] = useState<string | null>(null);
  // Descendant tasks stay folded away by default so the parent list is only its own work.
  const [showSubprojectTasks, setShowSubprojectTasks] = useState(false);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<Set<string>>(new Set());

  const open = allTasks.filter((task) => !task.isCompleted);
  const done = allTasks.filter((task) => task.isCompleted);
  const ownOpenTasks = open.filter((task) => task.projectId === projectId);
  const subprojectOpenTasks = open.filter((task) => task.projectId !== projectId);

  // Build a map of project ID to project for quick lookup when rendering subproject badges
  const projectById = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  // Direct subprojects of the open project (self-reference guarded).
  const childProjects = useMemo(
    () => projects.filter((candidate) => candidate.parentId === projectId && candidate.id !== projectId),
    [projects, projectId],
  );

  // Each card owns its whole subtree, so nested subprojects stay under their top folder.
  const childCards = useMemo(
    () =>
      childProjects.map((child) => {
        const ids = new Set([child.id, ...collectDescendantProjectIds(child.id, projects)]);
        const tasks = subprojectOpenTasks.filter((task) => ids.has(task.projectId));
        return { project: child, tasks, openCount: tasks.length };
      }),
    [childProjects, subprojectOpenTasks, projects],
  );

  const toggleGroup = (childId: string) => {
    setCollapsedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(childId)) next.delete(childId);
      else next.add(childId);
      return next;
    });
  };

  const subprojectBadge = (task: Task) => {
    if (task.projectId === projectId) return null;
    const subproject = projectById.get(task.projectId);
    if (!subproject) return null;
    return (
      <Pill key={`subproject-${task.id}`} tone={subproject.color === '#dc4c3e' ? 'rose' : 'blue'} className="ms-2">
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: subproject.color }} />
        {subproject.name}
      </Pill>
    );
  };

  return (
    <ViewShell
      title={project?.name ?? (language === 'ar' ? 'مشروع' : 'Project')}
      subtitle={language === 'ar' ? `${open.length} مفتوحة · ${done.length} منجزة` : `${open.length} open · ${done.length} completed`}
      icon="folder"
      tone="cyan"
      count={open.length}
      onAddTask={onAddTask}
      aside={
        onAddSubproject ? (
          <Button variant="soft" icon="plus" onClick={() => onAddSubproject(projectId)}>
            {ar ? 'مشروع فرعي' : 'Subproject'}
          </Button>
        ) : undefined
      }
    >
      {/* Subproject summary when viewing a parent with descendants */}
      {descendantIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
          <Icon name="folder" size={15} className="text-slate-500" />
          <span className="text-[12px] text-slate-600 dark:text-slate-300">
            {ar
              ? `يشمل ${descendantIds.length === 1 ? 'مشروع فرعي واحد' : descendantIds.length === 2 ? 'مشروعان فرعيان' : `${descendantIds.length} مشاريع فرعية`} • إجمالي ${allTasks.length} مهام`
              : `Includes ${descendantIds.length} subproject(s) • ${allTasks.length} tasks total`}
          </span>
        </div>
      ) : null}

      {/* Subproject folder cards */}
      {childCards.length > 0 ? (
        <section className="rounded-[14px] border border-[#e2e8f0] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,.04)] dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
              <Icon name="folder" size={14} className="text-[#1e78ff]" />
              {ar ? 'المشاريع الفرعية' : 'Subprojects'}
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                {childCards.length}
              </span>
            </span>
            <span className="text-[10.5px] text-slate-400">{ar ? 'كل مشروع يحتفظ بمهامه الخاصة' : 'Each folder keeps its own tasks'}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {childCards.map(({ project: child, openCount }) => (
              <button
                key={child.id}
                type="button"
                onClick={() => onOpenProject?.(child.id)}
                title={ar ? `فتح ${child.name}` : `Open ${child.name}`}
                className="group/folder flex items-center gap-2.5 rounded-[10px] border border-[#e2e8f0] bg-white px-2.5 py-2 text-right transition-all hover:border-[#1e78ff]/50 hover:bg-[#f7faff] hover:shadow-[0_10px_24px_-20px_rgba(15,23,42,.6)] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#1e78ff]/50 dark:hover:bg-slate-800/60"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                  style={{ background: `${child.color}1f`, color: child.color }}
                >
                  <Icon name="folder" size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-slate-700 dark:text-slate-100">{child.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-400">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: child.color }} />
                    {openCount > 0 ? (ar ? `${openCount} مهام` : `${openCount} open`) : ar ? 'لا مهام' : 'No tasks'}
                  </span>
                </span>
                <Icon name="chevronRight" size={14} className="flip-icon shrink-0 text-slate-300 transition-colors group-hover/folder:text-[#1e78ff]" />
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* The parent's own tasks, never mixed with subproject work */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{ar ? 'مهام المشروع' : 'Project tasks'}</p>
          {childCards.length > 0 ? <span className="text-[10.5px] text-slate-400">{ar ? 'مهام هذا المشروع فقط' : 'This project only'}</span> : null}
        </div>
        <TaskList
          tasks={ownOpenTasks}
          emptyTitle={ar ? 'لا مهام في هذا المشروع' : 'No tasks in this project'}
          emptyBody={
            childCards.length > 0
              ? ar
                ? 'مهام المشاريع الفرعية في قسم منفصل بالأسفل.'
                : 'Subproject tasks live in their own section below.'
              : undefined
          }
          onOpen={setSelected}
          onAddTask={onAddTask}
        />
      </div>

      {/* Descendant tasks: folded away behind one pill, then grouped per subproject */}
      {subprojectOpenTasks.length > 0 ? (
        <div className="overflow-hidden rounded-[12px] border border-[#e2e8f0] bg-white dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setShowSubprojectTasks((value) => !value)}
            aria-expanded={showSubprojectTasks}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-[12px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[#eef4ff] text-[#1e78ff] dark:bg-slate-800">
                <Icon name="folder" size={12} />
              </span>
              <span className="truncate">
                {showSubprojectTasks
                  ? ar ? 'إخفاء مهام المشاريع الفرعية' : 'Hide subproject tasks'
                  : ar ? 'عرض مهام المشاريع الفرعية' : 'Show subproject tasks'}
              </span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                {subprojectOpenTasks.length}
              </span>
            </span>
            <Icon
              name="chevronRight"
              size={14}
              className={cn('shrink-0 text-slate-400 transition-transform', showSubprojectTasks ? '-rotate-90' : 'rotate-90')}
            />
          </button>

          {showSubprojectTasks ? (
            <div className="space-y-3 border-t border-[#eef2f7] p-3 dark:border-slate-800">
              {childCards
                .filter((card) => card.tasks.length > 0)
                .map(({ project: child, tasks, openCount }) => {
                  const collapsedGroup = collapsedGroupIds.has(child.id);
                  return (
                    <div key={child.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleGroup(child.id)}
                          aria-expanded={!collapsedGroup}
                          className="flex min-w-0 items-center gap-1.5 rounded-[6px] px-1 py-0.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
                        >
                          <Icon
                            name="chevronRight"
                            size={12}
                            className={cn('shrink-0 text-slate-400 transition-transform', collapsedGroup ? '' : '-rotate-90')}
                          />
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: child.color }} />
                          <span className="truncate">{child.name}</span>
                          <span className="text-slate-400">({openCount})</span>
                        </button>
                        {onOpenProject ? (
                          <button
                            type="button"
                            onClick={() => onOpenProject(child.id)}
                            className="flex shrink-0 items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1e78ff] hover:bg-[#eef4ff] dark:hover:bg-slate-800"
                          >
                            <Icon name="external" size={11} className="flip-icon" />
                            {ar ? 'فتح' : 'Open'}
                          </button>
                        ) : null}
                      </div>
                      {collapsedGroup ? null : (
                        <TaskList tasks={tasks} emptyTitle="" onOpen={setSelected} compact />
                      )}
                    </div>
                  );
                })}
            </div>
          ) : null}
        </div>
      ) : null}

      {done.length > 0 ? (
        <div>
          <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{language === 'ar' ? 'المنجز' : 'Completed'}</p>
          <TaskList
            tasks={done}
            emptyTitle=""
            onOpen={setSelected}
            compact
            renderSubprojectBadge={subprojectBadge}
          />
        </div>
      ) : null}
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

export function CompletedView() {
  const language = useLanguage();
  const { completed } = useTaskBuckets();
  const [selected, setSelected] = useState<string | null>(null);
  const sorted = [...completed].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  return (
    <ViewShell
      title={language === 'ar' ? 'المنجز' : 'Completed'}
      subtitle={language === 'ar' ? 'سجل الإنجاز الكامل' : 'Your full completion log'}
      icon="checkCircle"
      tone="green"
      count={sorted.length}
    >
      <TaskList tasks={sorted} emptyTitle={language === 'ar' ? 'لم تُنجز مهامًا بعد' : 'Nothing completed yet'} onOpen={setSelected} />
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

export function LabelView({ labelName }: { labelName: string }) {
  const language = useLanguage();
  const { all } = useTaskBuckets();
  const [selected, setSelected] = useState<string | null>(null);
  const tasks = sortTasks(all.filter((task) => !task.isCompleted && task.labels.includes(labelName)));
  return (
    <ViewShell title={`@${labelName}`} subtitle={language === 'ar' ? 'مهام هذا التصنيف' : 'Tasks with this label'} icon="tag" tone="purple" count={tasks.length}>
      <TaskList tasks={tasks} emptyTitle={language === 'ar' ? 'لا مهام بهذا التصنيف' : 'No tasks with this label'} onOpen={setSelected} />
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </ViewShell>
  );
}

/** Ad-hoc list used by search results and saved filters. */
export function TaskResultsView({ tasks, title, subtitle, tone = 'blue' }: { tasks: Task[]; title: string; subtitle?: string; tone?: Tone }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <SectionHeading title={title} subtitle={subtitle} icon="search" tone={tone} />
      <TaskList tasks={sortTasks(tasks)} emptyTitle="لا توجد نتائج" onOpen={setSelected} />
      <TaskDetail taskId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

/** Matches a project by id with tolerant string/number coercion. */
function findProjectById(projects: Array<{ id: string | number | null | undefined; name?: string | null }>, projectId: string | null | undefined): { id: string; name?: string | null } | null {
  if (!projectId) return null;
  const target = String(projectId);
  for (const project of projects) {
    if (project && String(project.id) === target) return project as { id: string; name?: string | null };
  }
  return null;
}