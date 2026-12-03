import type { ReactNode } from 'react';
import { BulletRow, ContactLine, RichText, buildSectionBlocks, contactItems, pt, visibleSections } from './shared';
import type { RenderContext, TemplateDefinition } from './types';

const DATE_COL = '19%';

function DatedRow({ ctx, date, children }: { ctx: RenderContext; date?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `${DATE_COL} 1fr`, columnGap: pt(10) }}>
      <div style={{ fontSize: pt(ctx.fs * 0.92), color: '#444', fontVariantNumeric: 'tabular-nums' }}>{date}</div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

/**
 * Academic CV — built for long, multi-page documents: hanging date column, numbered
 * publications in citation style, running header on continuation pages.
 */
export const academicCv: TemplateDefinition = {
  id: 'academic-cv',
  name: 'Academic CV',
  tagline: 'Multi-page · publications · grants',
  description: 'Citation-style publications, hanging date column and running headers on continuation pages for research careers.',
  atsNote: 'Linear single column. Academic portals and ATS read the date column as plain text before each entry.',
  atsFriendly: 'excellent',
  themeDefaults: {
    headingFont: 'merriweather',
    bodyFont: 'merriweather',
    fontSize: 9.75,
    lineHeight: 1.42,
    accentColor: '#7c2d12',
    sectionSpacing: 13,
    itemSpacing: 6,
    marginX: 22,
    marginY: 18,
    dateFormat: 'YYYY',
  },
  pageStyle: (ctx) => ({ fontFamily: ctx.bodyFont, fontSize: pt(ctx.fs), lineHeight: ctx.lh, color: '#1b1b1b' }),
  build: (ctx) => {
    const p = ctx.resume.personal;
    const header = (
      <header style={{ paddingBottom: pt(6), borderBottom: `1.5pt double ${ctx.accent}` }}>
        <h1 style={{ fontFamily: ctx.headingFont, fontSize: pt(ctx.fs * 2.2), fontWeight: 700, margin: 0, lineHeight: 1.1 }}>
          {p.fullName || 'Your Name'}
        </h1>
        <div style={{ marginTop: pt(2), fontStyle: 'italic', color: ctx.accentText }}>{p.headline || 'Curriculum Vitae'}</div>
        <ContactLine items={contactItems(p)} separator="·" gap={6} style={{ marginTop: pt(4), fontSize: pt(ctx.fs * 0.9), color: '#333' }} />
      </header>
    );

    const runningHeader = (page: number, total: number) => (
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: pt(ctx.fs * 0.82),
          color: '#666',
          borderBottom: '0.5pt solid #bbb',
          paddingBottom: pt(3),
          marginBottom: pt(4),
          fontStyle: 'italic',
        }}
      >
        <span>{p.fullName || 'Curriculum Vitae'} — Curriculum Vitae</span>
        <span>
          {page} / {total}
        </span>
      </div>
    );

    const main = visibleSections(ctx.resume).flatMap((section) => {
      let pubCounter = 0;
      return buildSectionBlocks(section, ctx, {
        heading: (s) => (
          <h2
            style={{
              fontFamily: ctx.headingFont,
              fontSize: pt(ctx.fs * 1.12),
              fontWeight: 700,
              color: ctx.accentText,
              margin: 0,
              paddingTop: pt(ctx.sectionGap),
              paddingBottom: pt(4),
              letterSpacing: '0.02em',
            }}
          >
            {s.title}
          </h2>
        ),
        summary: (html) => <RichText html={html} style={{ textAlign: 'justify' }} />,
        entry: (e, s, idx) => {
          const top = idx === 0 ? 0 : pt(ctx.itemGap);
          if (s.type === 'publications') {
            pubCounter += 1;
            return (
              <div style={{ paddingTop: top, display: 'grid', gridTemplateColumns: `${pt(22)} 1fr`, columnGap: pt(4) }}>
                <div style={{ color: ctx.accentText, fontVariantNumeric: 'tabular-nums' }}>[{pubCounter}]</div>
                <div>
                  {e.subtitle && <span>{e.subtitle}. </span>}
                  {e.date && <span>({e.date}). </span>}
                  <span>“{e.title}.” </span>
                  {e.extra && <em>{e.extra}. </em>}
                  {e.link && <span style={{ color: '#444' }}>{e.link}</span>}
                </div>
              </div>
            );
          }
          return (
            <div style={{ paddingTop: top }}>
              <DatedRow ctx={ctx} date={e.date}>
                <div>
                  <strong>{e.title || e.subtitle}</strong>
                  {e.title && e.subtitle && <span>, {e.subtitle}</span>}
                  {e.location && <span style={{ color: '#555' }}>, {e.location}</span>}
                </div>
                {(e.extra || e.link) && <div style={{ color: '#444', fontSize: pt(ctx.fs * 0.94) }}>{[e.extra, e.link].filter(Boolean).join(' · ')}</div>}
              </DatedRow>
            </div>
          );
        },
        bullet: (b) => (
          <DatedRow ctx={ctx}>
            <BulletRow html={b.html} marker="•" indent={10} style={{ paddingTop: pt(1) }} />
          </DatedRow>
        ),
        body: (html) =>
          section.type === 'publications' ? (
            <div style={{ paddingLeft: pt(26), color: '#444', fontSize: pt(ctx.fs * 0.94), paddingTop: pt(1) }}>
              <RichText html={html} />
            </div>
          ) : (
            <DatedRow ctx={ctx}>
              <RichText html={html} style={{ color: '#333', paddingTop: pt(1) }} />
            </DatedRow>
          ),
        skills: (s) =>
          s.items
            .filter((g) => g.skills.length)
            .map((g, i) => (
              <div key={g.id} style={{ paddingTop: i === 0 ? 0 : pt(2) }}>
                <DatedRow ctx={ctx} date={<span style={{ fontWeight: 700, color: '#222' }}>{g.name}</span>}>
                  {g.skills.join('; ')}
                </DatedRow>
              </div>
            )),
      });
    });

    return { header, main, runningHeader };
  },
};
