/**
 * Linguistic resources for the heuristic ATS / JD / rewrite engines.
 * Kept as plain data so it can be shared between browser and server.
 */

export type VerbTone = 'leadership' | 'technical' | 'growth' | 'analysis' | 'communication' | 'creative' | 'efficiency';

export const ACTION_VERBS: Record<VerbTone, string[]> = {
  leadership: ['Led', 'Directed', 'Spearheaded', 'Championed', 'Orchestrated', 'Mentored', 'Coached', 'Headed', 'Mobilized', 'Steered', 'Oversaw', 'Galvanized', 'Unified', 'Owned', 'Drove'],
  technical: ['Architected', 'Engineered', 'Built', 'Developed', 'Implemented', 'Designed', 'Automated', 'Deployed', 'Programmed', 'Refactored', 'Migrated', 'Integrated', 'Debugged', 'Containerized', 'Instrumented', 'Shipped', 'Prototyped'],
  growth: ['Increased', 'Grew', 'Expanded', 'Accelerated', 'Boosted', 'Generated', 'Scaled', 'Launched', 'Captured', 'Doubled', 'Tripled', 'Lifted', 'Won', 'Secured'],
  analysis: ['Analyzed', 'Modeled', 'Forecasted', 'Quantified', 'Evaluated', 'Assessed', 'Audited', 'Researched', 'Identified', 'Diagnosed', 'Measured', 'Benchmarked', 'Validated', 'Investigated'],
  communication: ['Presented', 'Negotiated', 'Persuaded', 'Authored', 'Published', 'Partnered', 'Collaborated', 'Facilitated', 'Advised', 'Influenced', 'Briefed', 'Aligned', 'Consulted'],
  creative: ['Conceptualized', 'Crafted', 'Illustrated', 'Art-directed', 'Branded', 'Storyboarded', 'Curated', 'Reimagined', 'Composed', 'Styled', 'Visualized'],
  efficiency: ['Reduced', 'Streamlined', 'Optimized', 'Cut', 'Consolidated', 'Simplified', 'Eliminated', 'Accelerated', 'Standardized', 'Lowered', 'Saved', 'Reengineered', 'Decreased'],
};

export const ALL_ACTION_VERBS = new Set(
  Object.values(ACTION_VERBS)
    .flat()
    .map((v) => v.toLowerCase())
    .concat([
      'achieved', 'administered', 'aligned', 'boosted', 'centralized', 'co-founded', 'founded', 'created', 'delivered', 'established', 'executed',
      'expedited', 'fostered', 'improved', 'initiated', 'introduced', 'invented', 'maintained', 'managed', 'organized', 'pioneered', 'planned',
      'produced', 'recruited', 'redesigned', 'resolved', 'restructured', 'revamped', 'trained', 'transformed', 'upgraded', 'wrote', 'hired',
      'enabled', 'coordinated', 'conducted', 'contributed', 'operated', 'supported', 'prepared', 'reported', 'rebuilt', 're-modeled', 'remodeled',
      'cut', 'drafted', 'defined', 'prioritized', 'selected', 'translated', 'awarded', 'earned', 'ranked', 'taught', 'supervised', 'raised',
    ]),
);

/** Openers that describe duties rather than achievements. Ordered longest-first for stripping. */
export const WEAK_OPENERS = [
  'was responsible for',
  'were responsible for',
  'responsible for',
  'in charge of',
  'tasked with',
  'duties included',
  'duties include',
  'my role was to',
  'my role was',
  'helped to',
  'helped with',
  'helped',
  'assisted with',
  'assisted in',
  'assisted',
  'worked on',
  'worked with',
  'worked closely with',
  'involved in',
  'participated in',
  'took part in',
  'handled',
  'dealt with',
  'did',
  'got',
  'made',
  'tried to',
  'was involved in',
  'was part of',
  'part of a team that',
  'part of',
];

export const WEAK_VERBS = new Set(['helped', 'assisted', 'worked', 'handled', 'did', 'made', 'got', 'tried', 'participated', 'involved', 'utilized', 'used', 'responsible']);

export const FILLER_PHRASES: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, 'to'],
  [/\bsuccessfully\s+/gi, ''],
  [/\bvarious\s+/gi, ''],
  [/\ba number of\b/gi, 'several'],
  [/\bin a timely manner\b/gi, 'on time'],
  [/\bon a daily basis\b/gi, 'daily'],
  [/\bon a weekly basis\b/gi, 'weekly'],
  [/\bon a monthly basis\b/gi, 'monthly'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bat this point in time\b/gi, 'now'],
  [/\bfor the purpose of\b/gi, 'for'],
  [/\bwith the goal of\b/gi, 'to'],
  [/\butilized\b/gi, 'used'],
  [/\butilizing\b/gi, 'using'],
  [/\bvery\s+/gi, ''],
  [/\breally\s+/gi, ''],
  [/\bbasically\s+/gi, ''],
  [/\bactually\s+/gi, ''],
];

export const FIRST_PERSON = /\b(I|me|my|mine|myself|we|our|us)\b/;

export const PASSIVE_AUX = /\b(was|were|been|being|is|are|be|got)\s+(\w+ly\s+)?(\w+ed|built|done|made|led|run|shown|given|taken|written|chosen|known|seen|sent|kept|held|brought|bought|paid|set|won)\b/i;

export const BUZZWORDS = [
  'synergy', 'go-getter', 'think outside the box', 'results-driven', 'detail-oriented', 'team player', 'hard worker', 'self-starter',
  'dynamic', 'proactive', 'go-to person', 'best of breed', 'value add', 'rockstar', 'ninja', 'guru', 'passionate', 'hardworking', 'motivated',
];

/** Hard-skill dictionary used for JD keyword extraction. Multi-word phrases are matched as phrases. */
export const HARD_SKILLS: string[] = [
  // Languages
  'javascript', 'typescript', 'python', 'java', 'go', 'golang', 'rust', 'c++', 'c#', 'ruby', 'php', 'kotlin', 'swift', 'scala', 'r', 'sql', 'bash', 'html', 'css', 'sass', 'objective-c', 'dart', 'elixir', 'haskell', 'matlab', 'perl', 'lua', 'solidity',
  // Frameworks / libraries
  'react', 'react native', 'next.js', 'vue', 'angular', 'svelte', 'node.js', 'express', 'nestjs', 'django', 'flask', 'fastapi', 'spring', 'spring boot', 'rails', 'ruby on rails', '.net', 'asp.net', 'laravel', 'redux', 'graphql', 'rest', 'restful apis', 'grpc', 'tailwind', 'jquery', 'pandas', 'numpy', 'scikit-learn', 'tensorflow', 'pytorch', 'keras', 'spark', 'pyspark', 'hadoop', 'airflow', 'dbt', 'kafka', 'rabbitmq', 'celery', 'flutter', 'electron', 'webpack', 'vite', 'jest', 'cypress', 'playwright', 'selenium', 'junit', 'pytest', 'storybook',
  // Cloud / infra
  'aws', 'gcp', 'google cloud', 'azure', 'kubernetes', 'docker', 'terraform', 'ansible', 'helm', 'jenkins', 'github actions', 'gitlab ci', 'ci/cd', 'circleci', 'serverless', 'lambda', 'ec2', 's3', 'cloudformation', 'pulumi', 'linux', 'nginx', 'istio', 'prometheus', 'grafana', 'datadog', 'splunk', 'new relic', 'opentelemetry', 'elk', 'elasticsearch', 'cloudflare', 'vercel',
  // Data
  'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'dynamodb', 'cassandra', 'snowflake', 'bigquery', 'redshift', 'databricks', 'sqlite', 'oracle', 'sql server', 'etl', 'data warehousing', 'data modeling', 'data pipelines', 'tableau', 'power bi', 'looker', 'excel', 'vba', 'google analytics', 'amplitude', 'mixpanel', 'segment',
  // Concepts
  'distributed systems', 'microservices', 'system design', 'event-driven architecture', 'machine learning', 'deep learning', 'nlp', 'computer vision', 'llm', 'generative ai', 'data science', 'statistics', 'a/b testing', 'experimentation', 'algorithms', 'data structures', 'object-oriented programming', 'functional programming', 'api design', 'security', 'oauth', 'encryption', 'networking', 'observability', 'performance optimization', 'scalability', 'high availability', 'infrastructure as code', 'devops', 'sre', 'mlops', 'agile', 'scrum', 'kanban', 'tdd', 'unit testing', 'integration testing', 'code review', 'accessibility', 'wcag', 'responsive design', 'seo', 'pci compliance', 'soc 2', 'gdpr', 'hipaa',
  // Product / business
  'product strategy', 'roadmapping', 'roadmap', 'user research', 'product discovery', 'go-to-market', 'pricing', 'okrs', 'kpis', 'stakeholder management', 'jira', 'confluence', 'figma', 'sketch', 'miro', 'notion', 'salesforce', 'hubspot', 'crm', 'b2b', 'b2c', 'saas', 'plg', 'product-led growth', 'growth', 'retention', 'monetization', 'market research', 'competitive analysis', 'customer success', 'p&l',
  // Finance
  'financial modeling', 'forecasting', 'budgeting', 'variance analysis', 'fp&a', 'valuation', 'dcf', 'lbo', 'm&a', 'gaap', 'ifrs', 'accounting', 'audit', 'risk management', 'portfolio management', 'equity research', 'anaplan', 'netsuite', 'sap', 'oracle financials', 'bloomberg', 'capital markets', 'cash flow', 'financial reporting', 'cfa', 'cpa', 'treasury',
  // Design
  'adobe creative suite', 'photoshop', 'illustrator', 'indesign', 'after effects', 'premiere pro', 'brand identity', 'typography', 'art direction', 'ux design', 'ui design', 'interaction design', 'prototyping', 'wireframing', 'design systems', 'motion design', 'packaging', 'print design', 'visual design', 'user experience', 'usability testing',
  // Research / academia
  'grant writing', 'peer review', 'qualitative research', 'quantitative research', 'survey design', 'spss', 'stata', 'latex', 'teaching', 'curriculum development', 'clinical research', 'literature review',
];

export const SOFT_SKILLS: string[] = [
  'communication', 'leadership', 'collaboration', 'teamwork', 'problem solving', 'problem-solving', 'critical thinking', 'mentorship', 'mentoring',
  'cross-functional', 'stakeholder', 'ownership', 'adaptability', 'creativity', 'attention to detail', 'time management', 'prioritization',
  'decision making', 'negotiation', 'presentation', 'public speaking', 'empathy', 'customer focus', 'strategic thinking', 'coaching',
  'conflict resolution', 'influence', 'autonomy', 'initiative', 'accountability', 'curiosity', 'analytical', 'organizational', 'written communication',
  'verbal communication', 'interpersonal', 'self-motivated', 'fast-paced', 'ambiguity', 'growth mindset', 'on-call',
];

/** Canonical aliases: alias → canonical. Both directions are considered matches. */
export const SKILL_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  golang: 'go',
  k8s: 'kubernetes',
  postgres: 'postgresql',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  'amazon web services': 'aws',
  'node': 'node.js',
  nodejs: 'node.js',
  'react.js': 'react',
  reactjs: 'react',
  nextjs: 'next.js',
  'vue.js': 'vue',
  'ci/cd pipelines': 'ci/cd',
  'continuous integration': 'ci/cd',
  'machine-learning': 'machine learning',
  ml: 'machine learning',
  ai: 'generative ai',
  'rest apis': 'rest',
  'restful apis': 'rest',
  'roadmap': 'roadmapping',
  'a/b tests': 'a/b testing',
  'ab testing': 'a/b testing',
  'mentoring': 'mentorship',
  'problem-solving': 'problem solving',
  'ms excel': 'excel',
  'microsoft excel': 'excel',
  'powerbi': 'power bi',
  'event driven': 'event-driven architecture',
  'event-driven': 'event-driven architecture',
  'iac': 'infrastructure as code',
};

export const STOPWORDS = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each
  few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on
  once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too
  under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves etc via per across within including include
  includes required requirements preferred plus strong excellent ability experience years year role team work working join us company opportunity looking candidate responsibilities
  will must nice bonus ideal ideally knowledge understanding familiarity proficiency proficient skills skill using use new well across highly great good based help helping make
  world best build building own ensure across environment day level senior junior mid lead staff principal manager engineer position job description`
    .split(/\s+/)
    .filter(Boolean),
);
