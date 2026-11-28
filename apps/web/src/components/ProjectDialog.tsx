import { useEffect, useMemo, useState } from 'react';
import { useKernel, useLanguage, useProjects } from '@ayatodoist/plugin-sdk/react';
import { Button, Icon, Modal } from '@ayatodoist/plugin-sdk/ui';

/**
 * Create/edit project dialog. `parentId` lets a project be created inside, or
 * moved under, another project so subprojects are manageable from the UI.
 */
export function ProjectDialog({
  open,
  mode,
  projectId,
  defaultParentId,
  onClose,
}: {
  open: boolean;
  mode: 'create' | 'edit';
  projectId: string | null;
  defaultParentId: string | null;
  onClose: () => void;
}) {
  const kernel = useKernel();
  const projects = useProjects();
  const language = useLanguage();
  const ar = language === 'ar';

  const editing = mode === 'edit' ? projects.find((project) => project.id === projectId) ?? null : null;

  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setParentId((editing ? editing.parentId : defaultParentId) ?? '');
  }, [open, mode, projectId, defaultParentId, editing?.name, editing?.parentId]);

  // Never offer the project itself or one of its own descendants as a parent.
  const parentOptions = useMemo(() => {
    const excluded = new Set<string>();
    if (editing) {
      excluded.add(editing.id);
      let changed = true;
      let guard = 0;
      while (changed && guard < 50) {
        changed = false;
        guard += 1;
        for (const project of projects) {
          if (project.parentId && excluded.has(project.parentId) && !excluded.has(project.id)) {
            excluded.add(project.id);
            changed = true;
          }
        }
      }
    }
    return projects
      .filter((project) => !project.isInbox && !project.isArchived && !excluded.has(project.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [projects, editing]);

  const parentName = parentOptions.find((project) => project.id === parentId)?.name;
  const title = editing
    ? ar ? 'تعديل المشروع' : 'Edit project'
    : parentName
      ? ar ? 'مشروع فرعي جديد' : 'New subproject'
      : ar ? 'مشروع جديد' : 'New project';

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const nextParentId = parentId || null;
    if (editing) {
      void kernel.execute('project.update', { id: editing.id, name: trimmed, parentId: nextParentId } as never);
    } else {
      void kernel.execute('project.create', { name: trimmed, parentId: nextParentId } as never);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={parentName ? (ar ? `داخل «${parentName}»` : `Inside “${parentName}”`) : undefined}
      icon="folder"
      width={440}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {ar ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button variant="primary" icon="check" onClick={submit} disabled={!name.trim()}>
            {editing ? (ar ? 'حفظ' : 'Save') : ar ? 'إنشاء' : 'Create'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-5 py-4">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
            {ar ? 'اسم المشروع' : 'Project name'}
          </span>
          <input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit();
            }}
            placeholder={ar ? 'اسم المشروع…' : 'Project name…'}
            className="h-9 w-full rounded-[8px] border border-[#e2e8f0] bg-white px-2.5 text-[13px] text-slate-700 placeholder:text-slate-400 focus:border-[#1e78ff] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
        </label>

        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
            {ar ? 'المشروع الأب (اختياري)' : 'Parent project (optional)'}
            <Icon name="folder" size={12} className="text-slate-400" />
          </span>
          <select
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
            className="h-9 w-full rounded-[8px] border border-[#e2e8f0] bg-white px-2 text-[13px] text-slate-700 focus:border-[#1e78ff] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">{ar ? 'بدون (مشروع رئيسي)' : 'None (top-level project)'}</option>
            {parentOptions.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </Modal>
  );
}