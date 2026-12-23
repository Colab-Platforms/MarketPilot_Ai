import type { LegalDocument } from './legal-types';

export const privacy: LegalDocument = {
  eyebrow: 'Privacy policy',
  title: 'How MarketPilot handles your data',
  description:
    'What we collect, why we collect it, how long we keep it and how to have it deleted. This covers the MarketPilot website and app.',
  sections: [
    {
      id: 'who',
      heading: 'Who we are',
      body: [
        'MarketPilot is an AI marketing assistant that plans, writes and publishes social media posts for small businesses, creators and agencies in India. It is run by the company named at the end of this page, which decides how and why your data is used.',
        'In this policy, “you” is the person who signs up, and “your business data” is what you or your team put into MarketPilot or connect to it.',
      ],
    },
    {
      id: 'collect',
      heading: 'What we collect',
      body: [
        [
          'Account details: your name, email address or mobile number, sign-in method (a one-time code or Google), language and your role in a workspace.',
          'Business details: the website or Instagram link you give us, what we read from those pages (products, prices, offers, tone), the brand profile you confirm or edit, and the photos, logos and videos you upload.',
          'Your work in the app: posts, captions, calendar entries, approvals, leads, and your conversations with the MarketPilot assistant.',
          'Billing details: your plan, credit balance and the invoice details you give us for GST. Payments are taken by Cashfree. We do not see or store your card or UPI details.',
          'Technical data: device and browser type, IP address and error logs, used to keep the service working and secure.',
        ],
      ],
    },
    {
      id: 'meta',
      heading: 'What we get from Meta (Facebook and Instagram)',
      body: [
        'When you connect your accounts, you sign in on Meta’s own page and choose what to allow. We never see your Facebook or Instagram password. Through that connection we receive and store:',
        [
          'The Facebook Pages you choose to share, and any Instagram business or creator account linked to them: their IDs, names, usernames and profile pictures.',
          'An access token for each Page, which lets us publish and read results on your behalf. Tokens are encrypted before they are stored, are never sent to your browser and are never written to logs.',
          'The list of permissions you granted.',
          'The ID Meta gives us for you as a user, used only to match a deletion request from Meta to your data.',
          'For posts we publish for you: the post’s ID and link on Facebook or Instagram, and its engagement numbers (likes, comments, shares, saves, reach and views).',
        ],
        'We use this only to publish the posts you approve and to show you how they performed. We do not read your private messages, your friends list or your personal Facebook profile, and we do not use Meta data to build advertising profiles or sell it to anyone.',
      ],
    },
    {
      id: 'use',
      heading: 'How we use your data',
      body: [
        [
          'To run MarketPilot: plan posts, write captions, make images and reels, schedule and publish them after your approval.',
          'To learn your brand: your Brand profile and the choices you make on drafts help later drafts sound more like you.',
          'To measure results and show them to you.',
          'To bill you, send receipts and answer your questions.',
          'To keep the service secure, prevent misuse and fix faults.',
        ],
        'We do not sell your data and we do not show third-party ads inside MarketPilot.',
      ],
    },
    {
      id: 'share',
      heading: 'Who we share it with',
      body: [
        'We share data only with providers that help us run the service, and only what each needs:',
        [
          'AI providers, which receive the text and images needed to write or make a post. We send the minimum needed and ask providers not to keep it or train their models on it.',
          'Meta, when we publish or read results for the accounts you connected.',
          'Cashfree, which processes payments.',
          'Cloud hosting, file storage and email services that store and deliver your data and our messages.',
        ],
        'We may also disclose data if the law requires it, or to protect the safety of our users and service. If the company is ever sold or merged, your data would move with it under the same promises.',
      ],
    },
    {
      id: 'keep',
      heading: 'How long we keep it',
      body: [
        [
          'Meta access tokens: until you disconnect the account, delete your Meta data or remove MarketPilot in your Facebook settings. They are then deleted.',
          'Engagement numbers from Meta: refreshed for about 30 days after each post goes live, and deleted when you disconnect the account or delete your Meta data.',
          'Your posts, brand profile, uploads and conversations: until you ask us to delete your account.',
          'Billing records: as long as Indian tax and accounting law requires us to keep them.',
          'Backups and logs: removed on a short schedule after the data they hold is deleted.',
        ],
      ],
    },
    {
      id: 'delete',
      heading: 'Deleting your data',
      body: [
        'You can delete your data in any of these ways.',
        [
          'In MarketPilot: open Settings, then Channels. Disconnecting an account removes its token. “Delete my Meta data” removes every connected account and all engagement numbers we hold from Meta. This happens at once.',
          'From Facebook: remove MarketPilot under Settings, then Business Integrations. Meta tells us, and we delete the data connected to your Facebook user the same way. Meta gives you a confirmation code. You can check it on our [[dataDeletion|data deletion page]].',
          'Your whole account: ask us from the [[contact|contact page]], signed in or using the email or number on your account. We delete your workspace, posts, uploads and conversations within 30 days and confirm when it is done.',
        ],
        'Deleting your data from MarketPilot does not remove posts that are already live on Instagram or Facebook. Those stay on Meta until you delete them there.',
      ],
    },
    {
      id: 'rights',
      heading: 'Your rights',
      body: [
        'You can ask to see the data we hold about you, correct it, or have it deleted, and you can withdraw consent you gave us. Under India’s Digital Personal Data Protection Act, 2023 you may also nominate someone to act for you and make a complaint to us first, then to the Data Protection Board of India. Write to us using the details below and we will reply within 30 days.',
      ],
    },
    {
      id: 'security',
      heading: 'Keeping it safe',
      body: [
        'Each business’s data is kept apart from every other business’s, and access depends on your role in the workspace. Read how on the [[security|Data and security]] page. No system is perfectly safe, so if we learn of a breach affecting you, we will tell you and the authorities as the law requires.',
      ],
    },
    {
      id: 'children',
      heading: 'Children',
      body: ['MarketPilot is for businesses and is not meant for anyone under 18. We do not knowingly collect data from children.'],
    },
    {
      id: 'changes',
      heading: 'Changes to this policy',
      body: ['If we change this policy in a way that matters, we will tell you in the app or by email before it takes effect. The date at the top shows when it was last updated.'],
    },
  ],
};
