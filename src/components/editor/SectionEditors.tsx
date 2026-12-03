import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useStudioStore } from '@/store/studioStore';
import { formatDateRange } from '@/lib/dates';
import { htmlToText, wordCount } from '@/lib/text';
import type {
  AwardItem,
  CertificationItem,
  CustomItem,
  EducationItem,
  ExperienceItem,
  ItemSection,
  ProjectItem,
  PublicationItem,
  ResumeItem,
  Section,
  SkillGroup,
  SummarySection,
} from '@/types/resume';
import { Button, TextInput } from '@/components/ui/primitives';
import { BulletListEditor } from './BulletListEditor';
import { DateRangeFields, MonthInput, TagInput } from './fields';
import { ItemCard } from './ItemCard';
import { RichTextEditor } from './RichTextEditor';
import { SortableList } from './SortableList';

function useItemPatch<T extends ResumeItem>(sectionId: string) {
  const updateItem = useStudioStore((s) => s.updateItem);
  return (itemId: string, patch: Partial<T>) => updateItem<T>(sectionId, itemId, patch);
}

/* ------------------------------------------------------------------ Summary */

function SummaryEditor({ section }: { section: SummarySection }) {
  const updateSection = useStudioStore((s) => s.updateSection);
  const wc = wordCount(htmlToText(section.html));
  return (
    <div>
      <RichTextEditor
        value={section.html}
        onChange={(html) => updateSection(section.id, { html })}
        placeholder="2–3 sentences: who you are, your strongest proof point, and what you're targeting."
        minHeight={96}
        ariaLabel="Summary"
      />
      <div className={`mt-1 text-right text-[10.5px] ${wc > 90 ? 'text-amber-600' : 'text-zinc-400'}`}>{wc} words · ideal 30–70</div>
    </div>
  );
}

/* ------------------------------------------------------------------ Field groups per item type */

function ExperienceFields({ sectionId, item }: { sectionId: string; item: ExperienceItem }) {
  const patch = useItemPatch<ExperienceItem>(sectionId);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Job title" value={item.role} onValueChange={(v) => patch(item.id, { role: v })} placeholder="Senior Software Engineer" />
        <TextInput label="Company" value={item.company} onValueChange={(v) => patch(item.id, { company: v })} placeholder="Acme Corp" />
      </div>
      <TextInput label="Location" value={item.location} onValueChange={(v) => patch(item.id, { location: v })} placeholder="City, State · or Remote" />
      <DateRangeFields startDate={item.startDate} endDate={item.endDate} current={item.current} onChange={(p) => patch(item.id, p)} />
      <BulletListEditor sectionId={sectionId} itemId={item.id} bullets={item.bullets} role={item.role} company={item.company} />
    </>
  );
}

function ProjectFields({ sectionId, item }: { sectionId: string; item: ProjectItem }) {
  const patch = useItemPatch<ProjectItem>(sectionId);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Project name" value={item.name} onValueChange={(v) => patch(item.id, { name: v })} />
        <TextInput label="Your role" value={item.role} onValueChange={(v) => patch(item.id, { role: v })} placeholder="Creator, Lead…" />
      </div>
      <TextInput label="Link" value={item.link} onValueChange={(v) => patch(item.id, { link: v })} placeholder="github.com/you/project" />
      <TagInput label="Technologies" values={item.technologies} onChange={(v) => patch(item.id, { technologies: v })} placeholder="React, Go, Postgres…" />
      <DateRangeFields startDate={item.startDate} endDate={item.endDate} current={item.current} onChange={(p) => patch(item.id, p)} currentLabel="Ongoing" />
      <BulletListEditor sectionId={sectionId} itemId={item.id} bullets={item.bullets} role={item.role} company={item.name} label="Highlights" />
    </>
  );
}

function EducationFields({ sectionId, item }: { sectionId: string; item: EducationItem }) {
  const patch = useItemPatch<EducationItem>(sectionId);
  return (
    <>
      <TextInput label="Institution" value={item.institution} onValueChange={(v) => patch(item.id, { institution: v })} />
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Degree" value={item.degree} onValueChange={(v) => patch(item.id, { degree: v })} placeholder="B.S., MBA, Ph.D." />
        <TextInput label="Field of study" value={item.field} onValueChange={(v) => patch(item.id, { field: v })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Location" value={item.location} onValueChange={(v) => patch(item.id, { location: v })} />
        <TextInput label="GPA (optional)" value={item.gpa} onValueChange={(v) => patch(item.id, { gpa: v })} placeholder="3.8 / 4.0" />
      </div>
      <DateRangeFields startDate={item.startDate} endDate={item.endDate} current={item.current} onChange={(p) => patch(item.id, p)} currentLabel="Currently enrolled" />
      <BulletListEditor sectionId={sectionId} itemId={item.id} bullets={item.bullets} label="Honors, coursework, thesis" placeholder="Thesis: … · Dean's List · Relevant coursework: …" />
    </>
  );
}

function SkillGroupFields({ sectionId, item }: { sectionId: string; item: SkillGroup }) {
  const patch = useItemPatch<SkillGroup>(sectionId);
  return (
    <>
      <TextInput label="Group name" value={item.name} onValueChange={(v) => patch(item.id, { name: v })} placeholder="Languages, Tools, Frameworks…" />
      <TagInput label="Skills" values={item.skills} onChange={(v) => patch(item.id, { skills: v })} placeholder="Type a skill and press Enter" />
    </>
  );
}

function CertificationFields({ sectionId, item }: { sectionId: string; item: CertificationItem }) {
  const patch = useItemPatch<CertificationItem>(sectionId);
  return (
    <>
      <TextInput label="Certification" value={item.name} onValueChange={(v) => patch(item.id, { name: v })} />
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Issuer" value={item.issuer} onValueChange={(v) => patch(item.id, { issuer: v })} />
        <MonthInput label="Date" value={item.date} onChange={(v) => patch(item.id, { date: v })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Credential ID" value={item.credentialId} onValueChange={(v) => patch(item.id, { credentialId: v })} />
        <TextInput label="Verification link" value={item.link} onValueChange={(v) => patch(item.id, { link: v })} />
      </div>
    </>
  );
}

function AwardFields({ sectionId, item }: { sectionId: string; item: AwardItem }) {
  const patch = useItemPatch<AwardItem>(sectionId);
  return (
    <>
      <TextInput label="Award" value={item.title} onValueChange={(v) => patch(item.id, { title: v })} />
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Awarded by" value={item.issuer} onValueChange={(v) => patch(item.id, { issuer: v })} />
        <MonthInput label="Date" value={item.date} onChange={(v) => patch(item.id, { date: v })} />
      </div>
      <RichTextEditor value={item.html} onChange={(html) => patch(item.id, { html })} placeholder="Optional one-line context (selection rate, scope)…" ariaLabel="Award description" />
    </>
  );
}

function PublicationFields({ sectionId, item }: { sectionId: string; item: PublicationItem }) {
  const patch = useItemPatch<PublicationItem>(sectionId);
  return (
    <>
      <TextInput label="Title" value={item.title} onValueChange={(v) => patch(item.id, { title: v })} />
      <TextInput label="Authors" value={item.authors} onValueChange={(v) => patch(item.id, { authors: v })} placeholder="Doe, J., Smith, A., & You" />
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Venue / Journal" value={item.venue} onValueChange={(v) => patch(item.id, { venue: v })} />
        <MonthInput label="Date" value={item.date} onChange={(v) => patch(item.id, { date: v })} />
      </div>
      <TextInput label="DOI / Link" value={item.link} onValueChange={(v) => patch(item.id, { link: v })} />
      <RichTextEditor value={item.html} onChange={(html) => patch(item.id, { html })} placeholder="Optional abstract or note (e.g. Best Paper Award)" ariaLabel="Publication note" />
    </>
  );
}

function CustomFields({ sectionId, item }: { sectionId: string; item: CustomItem }) {
  const patch = useItemPatch<CustomItem>(sectionId);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Title" value={item.title} onValueChange={(v) => patch(item.id, { title: v })} />
        <TextInput label="Subtitle / Organization" value={item.subtitle} onValueChange={(v) => patch(item.id, { subtitle: v })} />
      </div>
      <TextInput label="Location" value={item.location} onValueChange={(v) => patch(item.id, { location: v })} />
      <DateRangeFields startDate={item.startDate} endDate={item.endDate} current={item.current} onChange={(p) => patch(item.id, p)} currentLabel="Ongoing" />
      <RichTextEditor value={item.html} onChange={(html) => patch(item.id, { html })} placeholder="Description — supports bullet lists and links" minHeight={64} ariaLabel="Description" />
    </>
  );
}

/* ------------------------------------------------------------------ Generic item list */

function describe(section: ItemSection, item: ResumeItem, df: 'MM/YYYY' | 'Month YYYY' | 'YYYY'): { title: string; subtitle: string } {
  switch (section.type) {
    case 'experience': {
      const i = item as ExperienceItem;
      return { title: [i.role, i.company].filter(Boolean).join(' · '), subtitle: formatDateRange(i, df) };
    }
    case 'projects': {
      const i = item as ProjectItem;
      return { title: i.name, subtitle: i.technologies.slice(0, 4).join(', ') };
    }
    case 'education': {
      const i = item as EducationItem;
      return { title: i.institution, subtitle: [i.degree, i.field].filter(Boolean).join(', ') };
    }
    case 'skills': {
      const i = item as SkillGroup;
      return { title: i.name || 'Skill group', subtitle: `${i.skills.length} skills` };
    }
    case 'certifications': {
      const i = item as CertificationItem;
      return { title: i.name, subtitle: i.issuer };
    }
    case 'awards': {
      const i = item as AwardItem;
      return { title: i.title, subtitle: i.issuer };
    }
    case 'publications': {
      const i = item as PublicationItem;
      return { title: i.title, subtitle: i.venue };
    }
    case 'custom': {
      const i = item as CustomItem;
      return { title: i.title, subtitle: i.subtitle };
    }
  }
}

function fieldsFor(section: ItemSection, item: ResumeItem): ReactNode {
  switch (section.type) {
    case 'experience':
      return <ExperienceFields sectionId={section.id} item={item as ExperienceItem} />;
    case 'projects':
      return <ProjectFields sectionId={section.id} item={item as ProjectItem} />;
    case 'education':
      return <EducationFields sectionId={section.id} item={item as EducationItem} />;
    case 'skills':
      return <SkillGroupFields sectionId={section.id} item={item as SkillGroup} />;
    case 'certifications':
      return <CertificationFields sectionId={section.id} item={item as CertificationItem} />;
    case 'awards':
      return <AwardFields sectionId={section.id} item={item as AwardItem} />;
    case 'publications':
      return <PublicationFields sectionId={section.id} item={item as PublicationItem} />;
    case 'custom':
      return <CustomFields sectionId={section.id} item={item as CustomItem} />;
  }
}

const ADD_LABELS: Record<ItemSection['type'], string> = {
  experience: 'Add position',
  projects: 'Add project',
  education: 'Add education',
  skills: 'Add skill group',
  certifications: 'Add certification',
  awards: 'Add award',
  publications: 'Add publication',
  custom: 'Add entry',
};

function ItemsEditor({ section, dateFormat }: { section: ItemSection; dateFormat: 'MM/YYYY' | 'Month YYYY' | 'YYYY' }) {
  const addItem = useStudioStore((s) => s.addItem);
  const removeItem = useStudioStore((s) => s.removeItem);
  const duplicateItem = useStudioStore((s) => s.duplicateItem);
  const moveItem = useStudioStore((s) => s.moveItem);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const items = section.items as ResumeItem[];

  return (
    <div className="space-y-2">
      <SortableList
        items={items}
        onMove={(a, o) => moveItem(section.id, a, o)}
        className="space-y-2"
        renderItem={(item, handle) => {
          const d = describe(section, item, dateFormat);
          return (
            <ItemCard
              sectionId={section.id}
              itemId={item.id}
              title={d.title}
              subtitle={d.subtitle}
              handle={handle}
              defaultOpen={justAdded === item.id || items.length === 1}
              onDuplicate={() => duplicateItem(section.id, item.id)}
              onRemove={() => removeItem(section.id, item.id)}
            >
              {fieldsFor(section, item)}
            </ItemCard>
          );
        }}
      />
      <Button
        size="sm"
        variant="ghost"
        className="w-full border border-dashed border-zinc-300 dark:border-zinc-700"
        icon={<Plus className="h-3.5 w-3.5" />}
        onClick={() => {
          const id = addItem(section.id);
          if (id) setJustAdded(id);
        }}
      >
        {ADD_LABELS[section.type]}
      </Button>
    </div>
  );
}

export function SectionBody({ section, dateFormat }: { section: Section; dateFormat: 'MM/YYYY' | 'Month YYYY' | 'YYYY' }) {
  if (section.type === 'summary') return <SummaryEditor section={section} />;
  return <ItemsEditor section={section} dateFormat={dateFormat} />;
}
