import { htmlToInline, htmlToText } from '../../lib/text';
import type { Resume, Section } from '../../types/resume';

export interface BulletRef {
  sectionId: string;
  itemId: string;
  bulletId: string;
  text: string;
  /** Role or project name the bullet belongs to (for messaging). */
  owner: string;
}

export interface ItemRef {
  sectionId: string;
  sectionType: Section['type'];
  itemId: string;
  label: string;
  text: string;
}

/** Every achievement bullet in experience / projects / education. */
export function collectBullets(resume: Resume): BulletRef[] {
  const out: BulletRef[] = [];
  for (const s of resume.sections) {
    if (!s.visible) continue;
    if (s.type === 'experience') {
      for (const i of s.items)
        for (const b of i.bullets) {
          const text = htmlToInline(b.html);
          if (text) out.push({ sectionId: s.id, itemId: i.id, bulletId: b.id, text, owner: [i.role, i.company].filter(Boolean).join(' @ ') || 'Experience entry' });
        }
    } else if (s.type === 'projects') {
      for (const i of s.items)
        for (const b of i.bullets) {
          const text = htmlToInline(b.html);
          if (text) out.push({ sectionId: s.id, itemId: i.id, bulletId: b.id, text, owner: i.name || 'Project' });
        }
    } else if (s.type === 'education') {
      for (const i of s.items)
        for (const b of i.bullets) {
          const text = htmlToInline(b.html);
          if (text) out.push({ sectionId: s.id, itemId: i.id, bulletId: b.id, text, owner: i.institution || 'Education' });
        }
    }
  }
  return out;
}

/** One text record per entry, used for locating the best place to weave keywords in. */
export function collectItems(resume: Resume): ItemRef[] {
  const out: ItemRef[] = [];
  for (const s of resume.sections) {
    if (!s.visible) continue;
    switch (s.type) {
      case 'summary':
        out.push({ sectionId: s.id, sectionType: s.type, itemId: '', label: s.title, text: htmlToText(s.html) });
        break;
      case 'experience':
        s.items.forEach((i) =>
          out.push({ sectionId: s.id, sectionType: s.type, itemId: i.id, label: [i.role, i.company].filter(Boolean).join(' @ '), text: [i.role, i.company, ...i.bullets.map((b) => htmlToInline(b.html))].join(' ') }),
        );
        break;
      case 'projects':
        s.items.forEach((i) =>
          out.push({ sectionId: s.id, sectionType: s.type, itemId: i.id, label: i.name, text: [i.name, i.role, i.technologies.join(' '), ...i.bullets.map((b) => htmlToInline(b.html))].join(' ') }),
        );
        break;
      case 'skills':
        s.items.forEach((g) => out.push({ sectionId: s.id, sectionType: s.type, itemId: g.id, label: g.name || 'Skills', text: g.skills.join(', ') }));
        break;
      default:
        break;
    }
  }
  return out;
}

/** Full plain-text rendering of the resume in reading order. */
export function resumeToPlainText(resume: Resume): string {
  const p = resume.personal;
  const lines: string[] = [p.fullName, p.headline, [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean).join(' | ')];
  for (const s of resume.sections) {
    if (!s.visible) continue;
    lines.push('', s.title.toUpperCase());
    switch (s.type) {
      case 'summary':
        lines.push(htmlToText(s.html));
        break;
      case 'experience':
        s.items.forEach((i) => {
          lines.push(`${i.role} — ${i.company}${i.location ? `, ${i.location}` : ''} (${i.startDate}–${i.current ? 'Present' : i.endDate})`);
          i.bullets.forEach((b) => lines.push(`• ${htmlToInline(b.html)}`));
        });
        break;
      case 'projects':
        s.items.forEach((i) => {
          lines.push(`${i.name}${i.role ? ` — ${i.role}` : ''}${i.technologies.length ? ` [${i.technologies.join(', ')}]` : ''}`);
          i.bullets.forEach((b) => lines.push(`• ${htmlToInline(b.html)}`));
        });
        break;
      case 'education':
        s.items.forEach((i) => {
          lines.push(`${i.degree} ${i.field} — ${i.institution} (${i.startDate}–${i.current ? 'Present' : i.endDate})${i.gpa ? ` GPA ${i.gpa}` : ''}`);
          i.bullets.forEach((b) => lines.push(`• ${htmlToInline(b.html)}`));
        });
        break;
      case 'skills':
        s.items.forEach((g) => lines.push(`${g.name ? `${g.name}: ` : ''}${g.skills.join(', ')}`));
        break;
      case 'certifications':
        s.items.forEach((i) => lines.push(`${i.name} — ${i.issuer} ${i.date}`));
        break;
      case 'awards':
        s.items.forEach((i) => lines.push(`${i.title} — ${i.issuer} ${i.date} ${htmlToInline(i.html)}`));
        break;
      case 'publications':
        s.items.forEach((i) => lines.push(`${i.authors}. ${i.title}. ${i.venue} ${i.date}`));
        break;
      case 'custom':
        s.items.forEach((i) => lines.push(`${i.title} — ${i.subtitle} ${htmlToInline(i.html)}`));
        break;
    }
  }
  return lines.filter((l) => l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
