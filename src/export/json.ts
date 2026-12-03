import { downloadJson, safeFilename } from '@/lib/download';
import type { Resume, ResumeExport, Snapshot, WorkspaceBackup } from '@/types/resume';

export function exportResumeJson(resume: Resume): void {
  const payload: ResumeExport = { kind: 'resume-studio-resume', version: 1, exportedAt: new Date().toISOString(), resume };
  downloadJson(payload, `${safeFilename(resume.personal.fullName || resume.meta.title)}_Resume.json`);
}

export function exportWorkspaceBackup(resumes: Resume[], snapshots: Snapshot[]): void {
  const payload: WorkspaceBackup = { kind: 'resume-studio-backup', version: 1, exportedAt: new Date().toISOString(), resumes, snapshots };
  const date = new Date().toISOString().slice(0, 10);
  downloadJson(payload, `resume-studio-backup_${date}.json`);
}
