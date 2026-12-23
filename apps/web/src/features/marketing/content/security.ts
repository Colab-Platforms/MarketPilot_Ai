import type { LegalDocument } from './legal-types';

export const security: LegalDocument = {
  eyebrow: 'Data and security',
  title: 'How we keep your business data safe',
  description: 'What protects your data, what we do with your Instagram and Facebook connection, and how to have it removed.',
  sections: [
    {
      id: 'access',
      heading: 'Your Instagram and Facebook access',
      body: [
        [
          'You sign in on Meta’s own page. We never see or store your Facebook or Instagram password.',
          'The access tokens Meta gives us are encrypted before they are stored. They are never sent to your browser and never written to our logs.',
          'You choose which Pages and accounts to share, and you can disconnect them in Settings at any time. Disconnecting deletes the token.',
        ],
      ],
    },
    {
      id: 'control',
      heading: 'You stay in control',
      body: [
        [
          'MarketPilot does not publish a post unless you approved it, or you chose to let it publish automatically.',
          'What each person can do depends on their role in the workspace. Only owners, admins and managers can connect or disconnect accounts.',
          'The AI suggests, and our own checks decide what is allowed, such as your role, your settings and your credits. The AI cannot post or spend on its own.',
        ],
      ],
    },
    {
      id: 'separation',
      heading: 'Your data is kept apart',
      body: [
        'Every business’s data is separated from every other business’s inside the database itself, and each request is limited to the workspace of the person making it. We test for this on every release.',
      ],
    },
    {
      id: 'payments',
      heading: 'Payments',
      body: ['Payments are processed by Cashfree. Your card, UPI and bank details go to them and never reach our servers.'],
    },
    {
      id: 'delete',
      heading: 'Deleting your data',
      body: [
        'You can remove everything we hold from Meta yourself, in Settings, then Channels, with “Delete my Meta data”. You can also remove MarketPilot in your Facebook settings and Meta will tell us to delete it. To delete your whole account, ask us from the [[contact|contact page]]. The full steps and timelines are in our [[privacy|privacy policy]], and you can check a Meta request on the [[dataDeletion|data deletion page]].',
      ],
    },
    {
      id: 'report',
      heading: 'Reporting a problem',
      body: ['If you think you have found a security problem, please tell us through the [[contact|contact page]] before sharing it publicly. We will look at it quickly and tell you what we find.'],
    },
  ],
};
