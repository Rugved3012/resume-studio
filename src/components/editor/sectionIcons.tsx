import { Award, BadgeCheck, BookOpen, Briefcase, FolderGit2, GraduationCap, LayoutList, Sparkles, User, Wrench } from 'lucide-react';
import type { SectionType } from '@/types/resume';

export function SectionIcon({ type, className = 'h-4 w-4' }: { type: SectionType | 'personal'; className?: string }) {
  switch (type) {
    case 'personal':
      return <User className={className} />;
    case 'summary':
      return <Sparkles className={className} />;
    case 'experience':
      return <Briefcase className={className} />;
    case 'projects':
      return <FolderGit2 className={className} />;
    case 'education':
      return <GraduationCap className={className} />;
    case 'skills':
      return <Wrench className={className} />;
    case 'certifications':
      return <BadgeCheck className={className} />;
    case 'awards':
      return <Award className={className} />;
    case 'publications':
      return <BookOpen className={className} />;
    case 'custom':
      return <LayoutList className={className} />;
  }
}
