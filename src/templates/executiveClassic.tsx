import { BulletRow, ContactLine, RichText, SplitRow, buildSectionBlocks, contactItems, pt, visibleSections } from './shared';
import type { TemplateDefinition } from './types';

/**
 * Executive Classic — centered serif masthead, small-caps section titles over hairline rules,
 * company/date and title/location set on opposed baselines. Single column, fully linear for ATS.
 */
export const executiveClassic: TemplateDefinition = {
  id: 'executive-classic',
  name: 'Executive Classic',
  tagline: 'Serif · traditional hierarchy',
  description: 'Centered masthead, small-caps headings and hairline dividers. Timeless for finance, law, consulting and leadership roles.',
  atsNote: 'Single-column, linear reading order with standard headings — parses cleanly in every major ATS.',
  atsFriendly: 'excellent',
  themeDefaults: {
    headingFont: 'merriweather',
    bodyFont: 'merriweather',
    fontSize: 9.75,
    lineHeight: 1.38,
    accentColor: '#1e3a5f',
    sectionSpacing: 12,
    itemSpacing: 7,
    marginX: 18,
    marginY: 15,
  },
  pageStyle: (ctx) => ({ fontFamily: ctx.bodyFont, fontSize: pt(ctx.fs), lineHeight: ctx.lh, color: '#1a1a1a' }),
  build: (ctx) => {
    const p = ctx.resume.personal;
    const header = (
      <header style={{ textAlign: 'center', paddingBottom: pt(4) }}>
        <h1
          style={{
            fontFamily: ctx.headingFont,
            fontSize: pt(ctx.fs * 2.35),
            fontWeight: 700,
            letterSpacing: '0.06em',
            fontVariant: 'small-caps',
            margin: 0,
            lineHeight: 1.1,
            color: '#111',
          }}
        >
          {p.fullName || 'Your Name'}
        </h1>
        {p.headline && (
          <div style={{ fontStyle: 'italic', marginTop: pt(3), color: ctx.accentText, fontSize: pt(ctx.fs * 1.05) }}>{p.headline}</div>
        )}
        <ContactLine
          items={contactItems(p)}
          separator="◆"
          gap={7}
          style={{ justifyContent: 'center', marginTop: pt(5), fontSize: pt(ctx.fs * 0.92), color: '#333' }}
        />
      </header>
    );

    const main = visibleSections(ctx.resume).flatMap((section) =>
      buildSectionBlocks(section, ctx, {
        heading: (s) => (
          <h2
            style={{
              fontFamily: ctx.headingFont,
              fontSize: pt(ctx.fs * 1.08),
              fontVariant: 'small-caps',
              letterSpacing: '0.12em',
              fontWeight: 700,
              color: ctx.accentText,
              margin: `0 0 ${pt(4)} 0`,
              paddingTop: pt(ctx.sectionGap),
              paddingBottom: pt(2),
              borderBottom: `0.75pt solid ${ctx.accent}`,
            }}
          >
            {s.title}
          </h2>
        ),
        summary: (html) => <RichText html={html} style={{ textAlign: 'justify' }} />,
        entry: (e, _s, idx) => (
          <div style={{ paddingTop: idx === 0 ? 0 : pt(ctx.itemGap), paddingBottom: pt(1.5) }}>
            <SplitRow
              left={<strong style={{ fontWeight: 700 }}>{e.subtitle || e.title}</strong>}
              right={<span style={{ fontSize: pt(ctx.fs * 0.95) }}>{e.date}</span>}
            />
            {(e.subtitle && e.title) || e.location ? (
              <SplitRow
                left={<em>{e.subtitle ? e.title : ''}</em>}
                right={e.location ? <em style={{ fontSize: pt(ctx.fs * 0.95) }}>{e.location}</em> : undefined}
              />
            ) : null}
            {(e.extra || e.link) && (
              <div style={{ fontSize: pt(ctx.fs * 0.92), color: '#444' }}>{[e.extra, e.link].filter(Boolean).join(' · ')}</div>
            )}
          </div>
        ),
        bullet: (b) => <BulletRow html={b.html} marker="•" indent={11} style={{ paddingTop: pt(1) }} />,
        body: (html) => <RichText html={html} style={{ paddingTop: pt(1), color: '#333' }} />,
        skills: (s) =>
          s.items
            .filter((g) => g.skills.length)
            .map((g) => (
              <div key={g.id} style={{ paddingTop: pt(1.5) }}>
                {g.name && <strong>{g.name}: </strong>}
                {g.skills.join(', ')}
              </div>
            )),
      }),
    );

    return { header, main };
  },
};
