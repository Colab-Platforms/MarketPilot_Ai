// The pillar categories a strategy chooses from (docs/CONTENT_STRATEGY.md section 6). A pillar is one
// category given a name, themes and ideas that belong to one business.

export const PILLAR_GROUPS = ['brand', 'education', 'sales', 'engagement'] as const;
export type PillarGroup = (typeof PILLAR_GROUPS)[number];

export const PILLAR_CATEGORIES = [
  'brand_story',
  'lifestyle',
  'behind_the_scenes',
  'educational',
  'insights',
  'tips',
  'showcase',
  'promotion',
  'social_proof',
  'interactive',
  'community',
  'entertainment',
] as const;
export type PillarCategory = (typeof PILLAR_CATEGORIES)[number];

interface CategoryInfo {
  group: PillarGroup;
  label: string;
  // What the model is told the category is for. The screens use their own translated labels.
  purpose: string;
  examples: string;
}

export const PILLAR_CATEGORY_INFO: Record<PillarCategory, CategoryInfo> = {
  brand_story: {
    group: 'brand',
    label: 'Brand storytelling',
    purpose: 'Communicate the identity, vision, mission, journey and values of the brand.',
    examples: 'how we started, founder story, behind the brand, company milestones',
  },
  lifestyle: {
    group: 'brand',
    label: 'Lifestyle and brand identity',
    purpose: 'Associate the brand with a lifestyle, emotion or aspiration.',
    examples: 'daily routines, aspirational moments, community culture, brand aesthetics',
  },
  behind_the_scenes: {
    group: 'brand',
    label: 'Culture and behind the scenes',
    purpose: 'Humanise the brand and show the people and processes behind it.',
    examples: 'team introductions, workplace culture, making process, daily operations',
  },
  educational: {
    group: 'education',
    label: 'Educational and informative',
    purpose: 'Teach something useful about the industry or product.',
    examples: 'how-to guides, tutorials, industry facts, product education',
  },
  insights: {
    group: 'education',
    label: 'Industry insights and thought leadership',
    purpose: 'Build credibility through opinions, research, trends and industry knowledge.',
    examples: 'market updates, expert opinions, industry developments, what is changing',
  },
  tips: {
    group: 'education',
    label: 'Tips and problem solving',
    purpose: 'Help the audience solve a specific problem.',
    examples: 'quick tips, mistakes to avoid, best practices, shortcuts',
  },
  showcase: {
    group: 'sales',
    label: 'Product and service showcase',
    purpose: 'Highlight products, services, features, benefits and what makes them different.',
    examples: 'demonstrations, feature highlights, launches, benefits',
  },
  promotion: {
    group: 'sales',
    label: 'Promotion and conversion',
    purpose: 'Ask the audience to take a commercial action.',
    examples: 'offers the business states, subscriptions, limited-time promotions, enquiry campaigns',
  },
  social_proof: {
    group: 'sales',
    label: 'Social proof and testimonials',
    purpose: 'Build trust through real customer experiences and evidence.',
    examples: 'customer reviews, testimonials, case studies, success stories',
  },
  interactive: {
    group: 'engagement',
    label: 'Interactive and engagement',
    purpose: 'Get the audience to reply, choose or take part.',
    examples: 'questions, quizzes, this or that, challenges, contests',
  },
  community: {
    group: 'engagement',
    label: 'Community and user-generated content',
    purpose: 'Make customers and followers part of the brand.',
    examples: 'customer features, community events, reposts, audience stories',
  },
  entertainment: {
    group: 'engagement',
    label: 'Entertainment and trending',
    purpose: 'Make the brand relatable and culturally relevant.',
    examples: 'memes, relatable situations, trends, light humour, topical moments',
  },
};
