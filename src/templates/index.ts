import type { TemplateId } from '@/types/resume';
import { academicCv } from './academicCv';
import { creativeEditorial } from './creativeEditorial';
import { executiveClassic } from './executiveClassic';
import { minimalistSwiss } from './minimalistSwiss';
import { modernTech } from './modernTech';
import type { TemplateDefinition } from './types';

export const TEMPLATES: Record<TemplateId, TemplateDefinition> = {
  'executive-classic': executiveClassic,
  'modern-tech': modernTech,
  'minimalist-swiss': minimalistSwiss,
  'creative-editorial': creativeEditorial,
  'academic-cv': academicCv,
};

export const TEMPLATE_LIST: TemplateDefinition[] = [modernTech, executiveClassic, minimalistSwiss, creativeEditorial, academicCv];

export function getTemplate(id: TemplateId): TemplateDefinition {
  return TEMPLATES[id] ?? modernTech;
}

export type { TemplateDefinition } from './types';
