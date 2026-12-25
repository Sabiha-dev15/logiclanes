import { useEffect } from 'react';
import { X } from 'lucide-react';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
}

export function TermsModal({ open, onClose }: TermsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const year = new Date().getFullYear();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45 dark:bg-[#000000]/65 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg border border-[#E4E7EC] dark:border-[#232E3E] bg-[#FFFFFF] dark:bg-[#131A24] shadow-xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] dark:border-[#232E3E] pb-4">
          <div>
            <h2
              id="terms-modal-title"
              className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Terms &amp; Copyright Notice
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              © {year} LogicLanes. All rights reserved.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms dialog"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:bg-[#1D2736] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
          <section className="space-y-1">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Ownership
            </h3>
            <p>
              The LogicLanes name, design, interface, and original source code are protected by
              copyright. You may use this app to learn, practice, and generate solutions for your
              own work, but please do not redistribute or resell the app itself as your own
              product without permission.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Generated Code &amp; Accuracy
            </h3>
            <p>
              Solutions, explanations, complexity estimates, and execution traces are provided
              &ldquo;as is&rdquo; for educational and reference purposes. Always review and test
              generated code before using it in production systems.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Your Data &amp; Browser Storage
            </h3>
            <p>
              Your saved history, bookmarks, cached traces, and personal notes are stored locally
              in your browser. Clearing your browser data will remove them, and they do not sync
              automatically across different browsers or devices.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Acceptable Use
            </h3>
            <p>
              Do not paste secrets, passwords, or private credentials into the prompt or code
              runner, and do not attempt to abuse or disrupt the sandboxed execution environment.
            </p>
          </section>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#E4E7EC] dark:border-[#232E3E]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
