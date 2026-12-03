import { BulletRow, ContactLine, RichText, SplitRow, buildSectionBlocks, contactItems, pt, visibleSections } from './shared';
import type { TemplateDefinition } from './types';

/**
 * Modern Tech / FAANG — ultra-dense LaTeX-inspired single column. Bold role + right-aligned dates,
 * italic company/location line, en-dash bullets, ruled uppercase section heads.
 */
export const modernTech: TemplateDefinition = {
  id: 'modern-tech',
  name: 'Modern Tech',
  tagline: 'FAANG · ultra-dense · LaTeX crisp',
  description: 'Maximum information density in one column. Mirrors the typeset resumes favored by big-tech recruiters.',
  atsNote: 'Single column with plain-text contact details and standard section names — ideal for Workday, Greenhouse and Lever.',
  atsFriendly: 'excellent',
  themeDefaults: {
    headingFont: 'inter',
    bodyFont: 'inter',
    fontSize: 9.5,
    lineHeight: 1.28,
    accentColor: '#1d4ed8',
    sectionSpacing: 9,
    itemSpacing: 6,
    marginX: 14,
    marginY: 12,
  },
  pageStyle: (ctx) => ({ fontFamily: ctx.bodyFont, fontSize: pt(ctx.fs), lineHeight: ctx.lh, color: '#0f172a' }),
  build: (ctx) => {
    const p = ctx.resume.personal;
    const header = (
      <header style={{ textAlign: 'center' }}>
        <h1 style={{ fontFamily: ctx.headingFont, fontSize: pt(ctx.fs * 2.4), fontWeight: 700, letterSpacing: '-0.01em', margin: 0, lineHeight: 1.05 }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.headline && <div style={{ marginTop: pt(2.5), fontSize: pt(ctx.fs * 1.02), color: '#334155' }}>{p.headline}</div>}
        <ContactLine items={contactItems(p)} separator="|" gap={6} style={{ justifyContent: 'center', marginTop: pt(3), fontSize: pt(ctx.fs * 0.92) }} />
      </header>
    );

    const main = visibleSections(ctx.resume).flatMap((section) =>
      buildSectionBlocks(section, ctx, {
        heading: (s) => (
          <h2
            style={{
              fontFamily: ctx.headingFont,
              fontSize: pt(ctx.fs * 1.12),
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: ctx.accentText,
              margin: `0 0 ${pt(3)} 0`,
              paddingTop: pt(ctx.sectionGap),
              paddingBottom: pt(1),
              borderBottom: `0.6pt solid #0f172a`,
            }}
          >
            {s.title}
          </h2>
        ),
        summary: (html) => <RichText html={html} />,
        entry: (e, s, idx) => {
          const isProject = s.type === 'projects';
          return (
            <div style={{ paddingTop: idx === 0 ? 0 : pt(ctx.itemGap) }}>
              <SplitRow
                left={
                  <span>
                    <strong style={{ fontWeight: 700 }}>{e.title || e.subtitle}</strong>
                    {isProject && e.extra && <span style={{ color: '#334155' }}> | <em>{e.extra}</em></span>}
                    {isProject && e.link && <span style={{ color: '#334155' }}> | {e.link}</span>}
                  </span>
                }
                right={<span style={{ fontWeight: 500 }}>{e.date}</span>}
              />
              {(!isProject && e.title && e.subtitle) || e.location ? (
                <SplitRow
                  left={<em style={{ color: '#1e293b' }}>{e.title ? e.subtitle : ''}</em>}
                  right={e.location ? <em style={{ color: '#334155' }}>{e.location}</em> : undefined}
                />
              ) : null}
              {isProject && e.subtitle && <em style={{ color: '#1e293b' }}>{e.subtitle}</em>}
              {!isProject && (e.extra || e.link) && (
                <div style={{ fontSize: pt(ctx.fs * 0.92), color: '#334155' }}>{[e.extra, e.link].filter(Boolean).join(' | ')}</div>
              )}
            </div>
          );
        },
        bullet: (b) => <BulletRow html={b.html} marker="–" indent={10} style={{ paddingTop: pt(0.75) }} />,
        body: (html) => <RichText html={html} style={{ paddingTop: pt(0.75) }} />,
        skills: (s) =>
          s.items
            .filter((g) => g.skills.length)
            .map((g, i) => (
              <div key={g.id} style={{ paddingTop: i === 0 ? 0 : pt(1) }}>
                {g.name && <strong style={{ fontWeight: 700 }}>{g.name}: </strong>}
                {g.skills.join(', ')}
              </div>
            )),
      }),
    );

    return { header, main };
  },
};
