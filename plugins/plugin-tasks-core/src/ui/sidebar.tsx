import { useState } from 'react';
import type { Project, Task } from '@ayatodoist/core-kernel';
import { useExecute, useLanguage } from '@ayatodoist/plugin-sdk/react';
import { Icon, cn } from '@ayatodoist/plugin-sdk/ui';
import {
  buildProjectTree,
  computeProjectTaskCount,
  type ProjectTreeNode,
} from './project-tree';

/**
 * Sidebar project row: colour dot, aggregated open-task count, an always-visible
 * expand/collapse toggle for parents, and hover actions to add a subproject or
 * edit the project (including moving it under another project).
 */
export function SidebarProjectRow({
  project,
  active,
  count,
  onClick,
  onToggleExpand,
  onAddSubproject,
  onEdit,
  hasChildren,
  expanded,
  depth,
}: {
  project: Project;
  active: boolean;
  count: number;
  onClick: () => void;
  onToggleExpand?: (projectId: string) => void;
  onAddSubproject?: (projectId: string) => void;
  onEdit?: (projectId: string) => void;
  hasChildren: boolean;
  expanded: boolean;
  depth: number;
}) {
  const language = useLanguage();
  const isNested = depth > 0;
  const toggleLabel = expanded ? 'طي المشاريع الفرعية' : 'فتح المشاريع الفرعية';
  return (
    <div className="group/project flex items-center gap-0.5">
      {/* Always-visible expand/collapse toggle for parent projects */}
      {hasChildren ? (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleExpand?.(project.id);
          }}
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={expanded}
          className="project-row-toggle flex h-5 w-5 min-w-[20px] shrink-0 items-center justify-center rounded-[4px] text-[13px] font-bold leading-none text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          {expanded ? '▾' : language === 'ar' ? '◂' : '▸'}
        </button>
      ) : (
        <span className="flex h-5 w-5 min-w-[20px] shrink-0" aria-hidden="true" />
      )}

      {/* Project row */}
      <button
        type="button"
        onClick={onClick}
        title={project.isInbox ? 'الوارد' : project.name}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 rounded-[7px] px-2 transition-colors',
          isNested ? 'py-1.5 text-[13px]' : 'h-8 text-[12.5px]',
          active
            ? 'bg-[#1e78ff] font-semibold text-white shadow-[0_6px_16px_-10px_rgba(30,120,255,.9)]'
            : isNested
              ? 'text-slate-300/80 hover:bg-white/[0.06] hover:text-white'
              : 'text-slate-300/90 hover:bg-white/10 hover:text-white',
        )}
      >
        {isNested ? (
          <span className="shrink-0 text-[11px] leading-none text-indigo-300/70" aria-hidden="true">
            ↳
          </span>
        ) : null}
        <span
          className={cn(
            'h-2 w-2 shrink-0 rounded-full ring-2',
            isNested ? 'ring-white/5' : 'ring-white/10',
          )}
          style={{ background: active ? '#ffffff' : project.color }}
        />
        <span className="min-w-0 flex-1 truncate text-left">{project.isInbox ? 'الوارد' : project.name}</span>
        {count > 0 ? (
          <span className={cn('text-[10.5px] tabular-nums', active ? 'text-white/80' : 'text-slate-400/80')}>{count}</span>
        ) : null}
      </button>

      {/* Hover actions: add subproject / edit (move under another project) */}
      <div className="flex shrink-0 items-center gap-0.5">
        {onAddSubproject ? (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onAddSubproject(project.id);
            }}
            title="إضافة مشروع فرعي"
            aria-label={`إضافة مشروع فرعي داخل ${project.name}`}
            className="flex h-5 w-5 items-center justify-center rounded-[4px] text-slate-300 opacity-60 transition-opacity hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover/project:opacity-100"
          >
            <Icon name="plus" size={11} strokeWidth={2.6} />
          </button>
        ) : null}
        {onEdit ? (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onEdit(project.id);
            }}
            title="تعديل المشروع"
            aria-label={`تعديل ${project.name}`}
            className="flex h-5 w-5 items-center justify-center rounded-[4px] text-[11px] leading-none text-slate-300 opacity-0 transition-opacity hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover/project:opacity-100"
          >
            ✎
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Sidebar saved-filter row. */
export function SidebarFilterRow({ name, color, active, onClick }: { name: string; color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-[12.5px] transition-colors',
        active ? 'bg-[#1e78ff] font-semibold text-white' : 'text-slate-300/90 hover:bg-white/10 hover:text-white',
      )}
    >
      <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: active ? '#ffffff' : color }} />
      <span className="min-w-0 flex-1 truncate text-left">{name}</span>
    </button>
  );
}

/** Minimal inline composer used under a project list. */
export function InlineAddBar({ projectId, placeholder }: { projectId: string; placeholder?: string }) {
  const language = useLanguage();
  const run = useExecute();
  const [value, setValue] = useState('');

  const submit = () => {
    const content = value.trim();
    if (!content) return;
    void run('task.create', { content, projectId });
    setValue('');
  };

  return (
    <div className="flex items-center gap-2 border-t border-[#eef2f7] px-4 py-2.5 dark:border-slate-800">
      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] border-slate-300 text-slate-400">
        <Icon name="plus" size={10} />
      </span>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
        placeholder={placeholder ?? (language === 'ar' ? 'أضف مهمة ثم Enter…' : 'Add a task then Enter…')}
        className="h-7 flex-1 bg-transparent text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200"
      />
      {value.trim() ? (
        <button type="button" onClick={submit} className="rounded-[6px] bg-[#1e78ff] px-2 py-1 text-[11px] font-semibold text-white">
          {language === 'ar' ? 'إضافة' : 'Add'}
        </button>
      ) : null}
    </div>
  );
}
