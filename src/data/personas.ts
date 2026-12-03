import { uid, nowIso } from '@/lib/id';
import { CURRENT_SCHEMA_VERSION, type Bullet, type Resume, type TemplateId, type ThemeSettings } from '@/types/resume';
import { DEFAULT_THEME } from './factories';

const b = (html: string): Bullet => ({ id: uid('b'), html });
const bullets = (...items: string[]) => items.map(b);

export interface Persona {
  id: 'software-engineer' | 'product-manager' | 'financial-analyst' | 'graphic-designer';
  label: string;
  description: string;
  build: () => Resume;
}

function base(title: string, role: string, templateId: TemplateId, theme: Partial<ThemeSettings>): Omit<Resume, 'personal' | 'sections' | 'jobDescription'> {
  const ts = nowIso();
  return {
    id: uid('res'),
    meta: { title, targetRole: role, createdAt: ts, updatedAt: ts, schemaVersion: CURRENT_SCHEMA_VERSION },
    templateId,
    theme: { ...DEFAULT_THEME, ...theme },
  };
}

const SOFTWARE_ENGINEER_JD = `Senior Software Engineer, Platform Infrastructure

We are looking for a Senior Software Engineer to design and scale the distributed systems behind our payments platform. You will own services end-to-end, from architecture through production operations.

Requirements:
- 5+ years of experience building backend services in Go, Java, or TypeScript
- Deep experience with distributed systems, microservices, and event-driven architecture (Kafka)
- Hands-on with Kubernetes, Docker, Terraform, and AWS or GCP
- Strong knowledge of PostgreSQL, Redis, and data modeling
- Experience with observability tooling (Prometheus, Grafana, OpenTelemetry)
- CI/CD pipelines and infrastructure as code
- Excellent communication, mentorship, and cross-functional collaboration skills

Nice to have: gRPC, GraphQL, experience with PCI compliance, on-call leadership.`;

export const PERSONAS: Persona[] = [
  {
    id: 'software-engineer',
    label: 'Software Engineer',
    description: 'Senior backend/platform engineer with distributed-systems depth.',
    build: () => ({
      ...base('Software Engineer — Platform', 'Senior Software Engineer', 'modern-tech', {
        accentColor: '#1d4ed8',
        fontSize: 9.75,
        lineHeight: 1.3,
      }),
      personal: {
        fullName: 'Avery Chen',
        headline: 'Senior Software Engineer · Distributed Systems',
        email: 'avery.chen@example.com',
        phone: '+1 (415) 555-0142',
        location: 'San Francisco, CA',
        website: 'averychen.dev',
        linkedin: 'linkedin.com/in/averychen',
        github: 'github.com/averychen',
        links: [],
      },
      sections: [
        {
          id: uid('sec'),
          type: 'summary',
          title: 'Summary',
          visible: true,
          html: '<p>Backend engineer with 7 years of experience designing <strong>high-throughput distributed systems</strong> in Go and TypeScript. Led the migration of a monolithic payments stack to event-driven microservices processing <strong>$2.1B</strong> in annual volume at 99.99% availability.</p>',
        },
        {
          id: uid('sec'),
          type: 'experience',
          title: 'Experience',
          visible: true,
          items: [
            {
              id: uid('exp'),
              role: 'Senior Software Engineer',
              company: 'Northwind Payments',
              location: 'San Francisco, CA',
              startDate: '2021-03',
              endDate: '',
              current: true,
              bullets: bullets(
                'Architected an event-driven settlement pipeline on <strong>Kafka</strong> and Go, cutting reconciliation latency from 6 hours to <strong>4 minutes</strong> for 12M daily transactions.',
                'Led a 5-engineer team migrating 40 services to <strong>Kubernetes</strong> with Terraform, reducing infrastructure spend by <strong>31%</strong> ($1.4M/yr).',
                'Designed idempotent retry semantics and an outbox pattern that eliminated duplicate charges, lowering dispute volume by 18%.',
                'Introduced OpenTelemetry tracing and SLO-based alerting, decreasing mean time to recovery from 52 to 14 minutes.',
                'Mentored 6 engineers through promotion cycles; authored the team’s design-review rubric adopted across 4 orgs.',
              ),
            },
            {
              id: uid('exp'),
              role: 'Software Engineer II',
              company: 'Brightline Logistics',
              location: 'Seattle, WA',
              startDate: '2018-06',
              endDate: '2021-02',
              current: false,
              bullets: bullets(
                'Built a real-time shipment tracking API in TypeScript and PostgreSQL serving <strong>8K requests/sec</strong> at p99 latency under 120 ms.',
                'Re-modeled the routing database with partitioned tables and Redis caching, speeding up dispatcher queries by 6×.',
                'Automated CI/CD with GitHub Actions and canary deploys, increasing release frequency from bi-weekly to 20+ times per week.',
              ),
            },
            {
              id: uid('exp'),
              role: 'Software Engineer',
              company: 'Cobalt Labs',
              location: 'Austin, TX',
              startDate: '2017-01',
              endDate: '2018-05',
              current: false,
              bullets: bullets(
                'Shipped a gRPC-based inventory service in Java adopted by 3 product teams within its first quarter.',
                'Cut flaky test rate from 9% to under 1% by building a deterministic integration-test harness with Docker Compose.',
              ),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'projects',
          title: 'Projects',
          visible: true,
          items: [
            {
              id: uid('prj'),
              name: 'ledgerlite',
              role: 'Creator & Maintainer',
              link: 'github.com/averychen/ledgerlite',
              technologies: ['Go', 'PostgreSQL', 'gRPC'],
              startDate: '2022-01',
              endDate: '',
              current: true,
              bullets: bullets('Open-source double-entry ledger library with 2.3K GitHub stars, used in production by 14 fintech startups.'),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'education',
          title: 'Education',
          visible: true,
          items: [
            {
              id: uid('edu'),
              institution: 'University of Texas at Austin',
              degree: 'B.S.',
              field: 'Computer Science',
              location: 'Austin, TX',
              gpa: '3.8',
              startDate: '2013-08',
              endDate: '2017-05',
              current: false,
              bullets: [],
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'skills',
          title: 'Skills',
          visible: true,
          items: [
            { id: uid('skl'), name: 'Languages', skills: ['Go', 'TypeScript', 'Java', 'Python', 'SQL'] },
            { id: uid('skl'), name: 'Infrastructure', skills: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'GCP', 'Kafka'] },
            { id: uid('skl'), name: 'Data', skills: ['PostgreSQL', 'Redis', 'DynamoDB', 'BigQuery'] },
            { id: uid('skl'), name: 'Practices', skills: ['Distributed Systems', 'Microservices', 'CI/CD', 'Observability', 'System Design'] },
          ],
        },
        {
          id: uid('sec'),
          type: 'certifications',
          title: 'Certifications',
          visible: true,
          items: [
            { id: uid('crt'), name: 'Certified Kubernetes Administrator (CKA)', issuer: 'CNCF', date: '2022-09', credentialId: '', link: '' },
            { id: uid('crt'), name: 'AWS Solutions Architect – Associate', issuer: 'Amazon Web Services', date: '2020-04', credentialId: '', link: '' },
          ],
        },
      ],
      jobDescription: SOFTWARE_ENGINEER_JD,
    }),
  },
  {
    id: 'product-manager',
    label: 'Product Manager',
    description: 'B2B SaaS product manager focused on growth and platform bets.',
    build: () => ({
      ...base('Product Manager — Growth', 'Senior Product Manager', 'minimalist-swiss', {
        accentColor: '#0f766e',
        headingFont: 'inter',
        bodyFont: 'inter',
      }),
      personal: {
        fullName: 'Jordan Okafor',
        headline: 'Senior Product Manager · B2B SaaS Growth',
        email: 'jordan.okafor@example.com',
        phone: '+1 (646) 555-0187',
        location: 'New York, NY',
        website: '',
        linkedin: 'linkedin.com/in/jordanokafor',
        github: '',
        links: [],
      },
      sections: [
        {
          id: uid('sec'),
          type: 'summary',
          title: 'Summary',
          visible: true,
          html: '<p>Product manager with 6 years leading cross-functional teams in B2B SaaS. Track record of turning ambiguous customer problems into shipped products that grew ARR by <strong>$18M</strong>. Comfortable going deep on data, pricing and platform architecture.</p>',
        },
        {
          id: uid('sec'),
          type: 'experience',
          title: 'Experience',
          visible: true,
          items: [
            {
              id: uid('exp'),
              role: 'Senior Product Manager, Growth',
              company: 'Lattice Works',
              location: 'New York, NY',
              startDate: '2021-09',
              endDate: '',
              current: true,
              bullets: bullets(
                'Owned self-serve onboarding for a 40K-account PLG funnel; redesigned activation flow and lifted trial-to-paid conversion from 9.2% to <strong>13.6%</strong>.',
                'Launched usage-based pricing tier after 60+ customer interviews and a 6-week pricing experiment, adding <strong>$7.4M ARR</strong> in 12 months.',
                'Led a squad of 9 engineers, 2 designers and 1 data scientist through quarterly OKR planning with 92% roadmap delivery.',
                'Built the experimentation review process used by 5 product teams, increasing tests shipped per quarter from 11 to 34.',
              ),
            },
            {
              id: uid('exp'),
              role: 'Product Manager',
              company: 'Harbor Analytics',
              location: 'Boston, MA',
              startDate: '2018-07',
              endDate: '2021-08',
              current: false,
              bullets: bullets(
                'Defined and shipped an embedded analytics SDK adopted by 210 enterprise customers, driving $4.1M in expansion revenue.',
                'Prioritized a technical-debt program with engineering leadership that cut P1 incidents by 45% year over year.',
                'Partnered with sales to build the enterprise permissions roadmap, unblocking 3 deals worth $2.3M combined.',
              ),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'education',
          title: 'Education',
          visible: true,
          items: [
            {
              id: uid('edu'),
              institution: 'Northeastern University',
              degree: 'B.S.',
              field: 'Business Administration & Information Science',
              location: 'Boston, MA',
              gpa: '',
              startDate: '2014-09',
              endDate: '2018-05',
              current: false,
              bullets: [],
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'skills',
          title: 'Skills',
          visible: true,
          items: [
            { id: uid('skl'), name: 'Product', skills: ['Product Strategy', 'Roadmapping', 'A/B Testing', 'Pricing', 'User Research'] },
            { id: uid('skl'), name: 'Analytics', skills: ['SQL', 'Amplitude', 'Looker', 'Mixpanel'] },
            { id: uid('skl'), name: 'Delivery', skills: ['Agile', 'Jira', 'Figma', 'Stakeholder Management'] },
          ],
        },
        {
          id: uid('sec'),
          type: 'awards',
          title: 'Awards',
          visible: true,
          items: [
            { id: uid('awd'), title: 'Product Leader of the Year', issuer: 'Lattice Works', date: '2023', html: '<p>Selected from 70 PMs for the pricing launch.</p>' },
          ],
        },
      ],
      jobDescription: '',
    }),
  },
  {
    id: 'financial-analyst',
    label: 'Financial Analyst',
    description: 'FP&A analyst with modeling, forecasting and reporting depth.',
    build: () => ({
      ...base('Financial Analyst — FP&A', 'Senior Financial Analyst', 'executive-classic', {
        accentColor: '#1e3a5f',
        headingFont: 'merriweather',
        bodyFont: 'merriweather',
        fontSize: 9.5,
        dateFormat: 'MM/YYYY',
      }),
      personal: {
        fullName: 'Priya Raman',
        headline: 'Senior Financial Analyst · FP&A',
        email: 'priya.raman@example.com',
        phone: '+1 (312) 555-0119',
        location: 'Chicago, IL',
        website: '',
        linkedin: 'linkedin.com/in/priyaraman',
        github: '',
        links: [],
      },
      sections: [
        {
          id: uid('sec'),
          type: 'summary',
          title: 'Profile',
          visible: true,
          html: '<p>CFA Level II candidate with 5 years in corporate FP&A and investment banking. Builds driver-based forecasting models and executive reporting that inform <strong>$450M</strong> in annual capital allocation decisions.</p>',
        },
        {
          id: uid('sec'),
          type: 'experience',
          title: 'Professional Experience',
          visible: true,
          items: [
            {
              id: uid('exp'),
              role: 'Senior Financial Analyst, FP&A',
              company: 'Meridian Health Systems',
              location: 'Chicago, IL',
              startDate: '2021-05',
              endDate: '',
              current: true,
              bullets: bullets(
                'Rebuilt the 3-statement forecasting model in Excel and Anaplan, improving quarterly forecast accuracy from ±8% to <strong>±2.5%</strong>.',
                'Identified $6.2M in annual cost savings through vendor-spend variance analysis across 14 hospital sites.',
                'Prepared monthly board reporting packages and KPI dashboards in Power BI for the CFO and audit committee.',
                'Modeled NPV/IRR for a $38M outpatient expansion; recommendation approved and project delivered 7% under budget.',
              ),
            },
            {
              id: uid('exp'),
              role: 'Investment Banking Analyst',
              company: 'Calder & Finch',
              location: 'New York, NY',
              startDate: '2019-07',
              endDate: '2021-04',
              current: false,
              bullets: bullets(
                'Executed 6 sell-side M&A transactions totaling $1.2B in healthcare services, owning valuation and LBO models.',
                'Drafted confidential information memoranda and management presentations for 40+ prospective buyers.',
              ),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'education',
          title: 'Education',
          visible: true,
          items: [
            {
              id: uid('edu'),
              institution: 'University of Chicago',
              degree: 'B.A.',
              field: 'Economics, Minor in Statistics',
              location: 'Chicago, IL',
              gpa: '3.9',
              startDate: '2015-09',
              endDate: '2019-06',
              current: false,
              bullets: bullets('Dean’s List all semesters; President, Undergraduate Investment Club.'),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'skills',
          title: 'Skills',
          visible: true,
          items: [
            { id: uid('skl'), name: 'Finance', skills: ['Financial Modeling', 'Forecasting', 'Budgeting', 'Variance Analysis', 'Valuation (DCF, LBO)'] },
            { id: uid('skl'), name: 'Tools', skills: ['Excel (VBA)', 'Anaplan', 'Power BI', 'SQL', 'NetSuite', 'Bloomberg'] },
          ],
        },
        {
          id: uid('sec'),
          type: 'certifications',
          title: 'Certifications',
          visible: true,
          items: [{ id: uid('crt'), name: 'CFA Level II Candidate', issuer: 'CFA Institute', date: '2024', credentialId: '', link: '' }],
        },
      ],
      jobDescription: '',
    }),
  },
  {
    id: 'graphic-designer',
    label: 'Graphic Designer',
    description: 'Brand & visual designer with agency and in-house experience.',
    build: () => ({
      ...base('Graphic Designer — Brand', 'Senior Brand Designer', 'creative-editorial', {
        accentColor: '#9d174d',
        headingFont: 'playfair-display',
        bodyFont: 'inter',
        fontSize: 9.5,
      }),
      personal: {
        fullName: 'Marisol Vega',
        headline: 'Senior Brand & Visual Designer',
        email: 'marisol.vega@example.com',
        phone: '+1 (503) 555-0164',
        location: 'Portland, OR',
        website: 'marisolvega.design',
        linkedin: 'linkedin.com/in/marisolvega',
        github: '',
        links: [{ id: uid('lnk'), label: 'Behance', url: 'behance.net/marisolvega' }],
      },
      sections: [
        {
          id: uid('sec'),
          type: 'summary',
          title: 'Profile',
          visible: true,
          html: '<p>Brand designer with 8 years crafting identity systems, campaigns and packaging for consumer brands. Translates strategy into visual systems that scale across 20+ touchpoints.</p>',
        },
        {
          id: uid('sec'),
          type: 'experience',
          title: 'Experience',
          visible: true,
          items: [
            {
              id: uid('exp'),
              role: 'Senior Brand Designer',
              company: 'Fernwood Outdoor Co.',
              location: 'Portland, OR',
              startDate: '2020-02',
              endDate: '',
              current: true,
              bullets: bullets(
                'Led the full rebrand of a $90M outdoor apparel company — logo, typography, packaging and retail — contributing to a <strong>22%</strong> YoY lift in DTC revenue.',
                'Built a Figma design system with 300+ components, cutting campaign production time by 40%.',
                'Art-directed 4 seasonal campaigns with photographers and copywriters, delivering 600+ assets on schedule.',
              ),
            },
            {
              id: uid('exp'),
              role: 'Designer',
              company: 'Studio Northlight',
              location: 'Seattle, WA',
              startDate: '2016-06',
              endDate: '2020-01',
              current: false,
              bullets: bullets(
                'Designed identity systems for 25+ clients across food, hospitality and tech; 3 projects recognized by Communication Arts.',
                'Presented concepts directly to client executives and iterated on feedback within 48-hour turnarounds.',
              ),
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'skills',
          title: 'Skills',
          visible: true,
          items: [
            { id: uid('skl'), name: 'Design', skills: ['Brand Identity', 'Typography', 'Packaging', 'Art Direction', 'Motion'] },
            { id: uid('skl'), name: 'Tools', skills: ['Figma', 'Adobe Illustrator', 'Photoshop', 'InDesign', 'After Effects'] },
          ],
        },
        {
          id: uid('sec'),
          type: 'education',
          title: 'Education',
          visible: true,
          items: [
            {
              id: uid('edu'),
              institution: 'Rhode Island School of Design',
              degree: 'BFA',
              field: 'Graphic Design',
              location: 'Providence, RI',
              gpa: '',
              startDate: '2012-09',
              endDate: '2016-05',
              current: false,
              bullets: [],
            },
          ],
        },
        {
          id: uid('sec'),
          type: 'awards',
          title: 'Recognition',
          visible: true,
          items: [
            { id: uid('awd'), title: 'Communication Arts Design Annual', issuer: 'Communication Arts', date: '2019', html: '' },
            { id: uid('awd'), title: 'Gold — Packaging', issuer: 'Graphis Design Awards', date: '2022', html: '' },
          ],
        },
      ],
      jobDescription: '',
    }),
  },
];
