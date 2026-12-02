import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Project, ThemeMode } from '../types/chat';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project?: Project | null;
  onSave: (project: Project) => void;
  onDelete?: (projectId: string) => void;
  theme: ThemeMode;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  project,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [knowledgeText, setKnowledgeText] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (project) {
      setName(project.name);
      setDescription(project.description || '');
      setSystemPrompt(project.systemPrompt || '');
      setKnowledgeText(project.knowledgeText || '');
    } else {
      setName('');
      setDescription('');
      setSystemPrompt('');
      setKnowledgeText('');
    }
  }, [project, isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const text = await file.text();
        setKnowledgeText((prev) =>
          prev ? `${prev}\n\n--- File: ${file.name} ---\n${text}` : `--- File: ${file.name} ---\n${text}`
        );
      }
    } catch (err) {
      console.error('File read error:', err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const now = Date.now();
    const savedProject: Project = {
      id: project ? project.id : crypto.randomUUID(),
      name: trimmedName,
      description: description.trim(),
      systemPrompt: systemPrompt.trim(),
      knowledgeText: knowledgeText.trim(),
      createdAt: project ? project.createdAt : now,
      updatedAt: now,
    };

    onSave(savedProject);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={project ? 'Edit Project' : 'New Project'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FAF9F6] dark:bg-[#1E1D1A] border border-[#E5E0D6] dark:border-[#33302B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECE8DF] dark:border-[#2D2A26] bg-[#F5F3EE] dark:bg-[#171614]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#B85A3A]/10 dark:bg-[#D47452]/15 flex items-center justify-center text-[#B85A3A] dark:text-[#D47452]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1C1B18] dark:text-[#F2EFE9]">
                {project ? 'Edit Project' : 'Create New Project'}
              </h2>
              <p className="text-xs text-[#666258] dark:text-[#A8A297]">
                Projects bundle custom instructions and shared knowledge bases for focused workspaces.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#666258] dark:text-[#A8A297] mb-1.5">
              Project Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Marketing Copywriting, TypeScript Microservices"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#141312] border border-[#DFDAD0] dark:border-[#38352F] text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#666258] dark:text-[#A8A297] mb-1.5">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of what this project focuses on"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#141312] border border-[#DFDAD0] dark:border-[#38352F] text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#666258] dark:text-[#A8A297] mb-1.5">
              Custom Instructions / System Prompt
            </label>
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Provide specific guidelines or persona for all chats in this project..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#141312] border border-[#DFDAD0] dark:border-[#38352F] text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#666258] dark:text-[#A8A297]">
                Project Knowledge &amp; Reference Notes
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#EFECE5] dark:bg-[#282622] text-[#4A463E] dark:text-[#CFC9BE] hover:bg-[#E2DDD2] dark:hover:bg-[#34312C] transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Reading...' : 'Upload Files (.txt, .md)'}</span>
                <input
                  type="file"
                  multiple
                  accept=".txt,.md,.json,.csv,.js,.ts"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={5}
              value={knowledgeText}
              onChange={(e) => setKnowledgeText(e.target.value)}
              placeholder="Paste reference documentation, guidelines, code snippets, or notes that should inform conversations in this project..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-white dark:bg-[#141312] border border-[#DFDAD0] dark:border-[#38352F] text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors resize-y"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#ECE8DF] dark:border-[#2D2A26]">
            {project && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(project.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Project</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="px-5 py-2 rounded-xl text-sm font-medium bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {project ? 'Save Changes' : 'Create Project'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
