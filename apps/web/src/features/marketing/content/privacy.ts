import { legalCompany } from './legal-company';
import type { LegalDocument } from './legal-types';

const { name, address, email } = legalCompany;

export const privacy: LegalDocument = {
  eyebrow: 'Privacy policy',
  title: 'How MarketPilot handles your data',
  description:
    'What personal data MarketPilot collects, why we use it, who receives it, how long we keep it and how you can have it deleted. This includes data we receive from Meta (Instagram and Facebook) when you connect your accounts.',
  effective: '25 December 2026',
  contact: { heading: '16. Contact and Grievance Officer', role: 'Grievance Officer and privacy contact' },
  sections: [
    {
      id: 'who',
      heading: '1. Who we are',
      body: [
        `MarketPilot, at https://marketing.colabplatforms.ai (the Platform), is owned and operated by ${name}, ${address}, India (we, us, our).`,
        'This policy covers visitors, registered users, team members, people who contact us and businesses or people listed in Lead Finder.',
        'For your account and billing data we decide why and how data is used (we are the Data Fiduciary). For data about your staff, models, customers, followers or clients that you upload or connect, you are the Data Fiduciary and we process it on your instructions. If you are one of those people, please contact that business first; we will pass on any request that reaches us.',
      ],
    },
    {
      id: 'collect',
      heading: '2. Data we collect',
      body: [
        [
          'Account data: name, email address, password (stored only as a hash), screen language and email verification code. Used to create your account, verify you and sign you in.',
          'Google sign-up data: name, email address and Google account ID, if you choose Google sign-in. Used to sign you in.',
          'Session data: IP address and browser details for each signed-in session, and logs of use. Used for security, fraud prevention and fault fixing.',
          'Business and brand data: website and social links, products, prices, tone, brand rules and website content we analyse at your request. Used to build your brand profile and suggest content.',
          'Content: photos, videos, logos, text, prompts and chat messages, and the content generated for you. Used to create, store, schedule and publish your content.',
          'Meta data: see section 3. Used to publish and analyse as you ask.',
          'Team data: a team member’s name, email, role and activity. Used for shared workspaces and approvals.',
          'Billing data: plan, credits, invoices, GSTIN, the phone number given at checkout, payment status and transaction reference. Used for payments, refunds and tax records.',
          'Support data: messages, complaints and requests, including your phone number if you give it. Used to answer and resolve them.',
          'Cookie and pixel data: pages visited and device and browser details. See section 10.',
          'Lead Finder data: business listing details (section 9). Used to run the searches our customers request.',
        ],
        'We do not ask for your phone number at sign-up. We do not receive or store your card number, CVV, UPI PIN, net banking password or your Instagram or Facebook password. Please do not upload identity documents, health records, financial account details or biometric data.',
      ],
    },
    {
      id: 'meta',
      heading: '3. Data from Meta (Instagram and Facebook)',
      body: [
        '3.1 How we receive it. You connect your accounts on Meta’s own sign-in page. We receive data only for the permissions you grant there. Publishing to Instagram requires a business or creator account linked to a Facebook Page.',
        '3.2 What we receive:',
        [
          'Instagram account and Facebook Page details, such as IDs, name, username and profile picture.',
          'Access tokens that let us act for you, stored encrypted (AES-256-GCM).',
          'Posts and media on the connected accounts.',
          'Comments, engagement, audience and performance figures, to the extent the permissions you grant allow.',
        ],
        '3.3 What we use it for:',
        [
          'Showing which accounts you have connected.',
          'Publishing and scheduling images, carousels and reels that you or your authorised team member approve or schedule.',
          'Showing post analytics and performance.',
          'Learning your products and tone, to draft content and weekly plans for you.',
        ],
        '3.4 What we never do with it:',
        [
          'We do not sell, license or buy data received from Meta.',
          'We do not use it for our own advertising or share it with advertisers, data brokers or ad networks.',
          'We do not use it to train AI models.',
          'We do not use it for surveillance, to discriminate against anyone, or to decide anyone’s eligibility for credit, insurance, employment, housing or education.',
          'We do not use it to build profiles of individuals without valid consent, or try to re-identify anonymised data.',
          'We keep each customer’s data separate from that of other customers.',
        ],
        'We use this data only as described in this policy and as the Meta Platform Terms (https://developers.facebook.com/terms) and Developer Policies allow. Where a feature needs AI, relevant content may be processed by the providers in section 5 on our behalf.',
      ],
    },
    {
      id: 'delete',
      heading: '4. How to delete your data',
      body: [
        '4.1 Delete your Meta data immediately. Sign in, go to Settings, then Channels, and select “Delete my Meta data”. This deletes your Facebook and Instagram connections, access tokens and engagement data at once.',
        '4.2 Remove the app from Facebook or Instagram. You can also remove MarketPilot in your Facebook or Instagram settings (under Apps and websites, or Business integrations). When you remove it from Facebook, Meta notifies us, we act on the deletion request and you receive a confirmation code, which you can check on our [[dataDeletion|data deletion page]].',
        '4.3 Delete your whole account and all data. The account owner opens Settings, then Delete account, and confirms with a code we email. The account closes at once and nothing more is published. Signing in within 30 days restores it. After 30 days your account, posts, uploaded files (including files held by our media storage provider), conversations and Meta data are permanently deleted. There is no fee.',
        `If you cannot sign in, or you are not a registered user but believe we hold data about you, email ${email}. We complete the request within 30 days after verifying your identity, and confirm by email.`,
        '4.4 What may remain. Posts already published on Instagram or Facebook stay there until you remove them on those platforms. We keep only the records the law requires (section 7).',
      ],
    },
    {
      id: 'share',
      heading: '5. Who receives your data',
      body: [
        'We do not sell your personal data. We share it only with the recipients below, to the extent needed.',
        [
          'Meta (Instagram, Facebook): publishes and analyses as you ask, and receives Meta Pixel data (section 10).',
          'OpenRouter: gateway to most AI models we use.',
          'Anthropic (Claude): chat assistant, captions, content ideas, reel scripts, website analysis and Lead Finder email drafts.',
          'OpenAI: search of your brand memory (embeddings).',
          'Google (Gemini, Lyria): image generation and reel music.',
          'Kling, Alibaba (Wan), ByteDance (Seedance), Higgsfield: reel video generation.',
          'Sarvam: reel voiceovers.',
          'Exa: web research.',
          'Neon (database on AWS, Singapore): stores application data.',
          'Cloudinary: stores images and public media links. Uploaded and generated images are served from links that anyone holding the link can open.',
          'Vercel and our server hosting provider: run the website and application.',
          'Render (SellBird), Serper, Hunter and OpenStreetMap services: Lead Finder searches. For these, we send your name, business name, type, website, description, location and service areas.',
          'Cashfree: processes payments.',
          'Resend: sends emails.',
          'Google sign-in: optional login.',
        ],
        'AI providers and your content. Anthropic, OpenAI and Google Gemini process content with zero data retention and no training. Kling, Alibaba Wan and ByteDance Seedance do not train on it but may retain it. We have not configured data retention settings for Higgsfield, Google Lyria or Sarvam, so their own retention terms apply.',
        'We may also disclose data to a court, government agency or regulator where the law requires it, or to establish or defend a legal claim. If our business is sold or restructured, data may pass to the new owner under this policy, and we will tell you before it is used differently.',
      ],
    },
    {
      id: 'transfers',
      heading: '6. Transfers outside India',
      body: [
        'Several providers process data outside India, including in Singapore. We follow any restriction or condition the Indian Government places on such transfers under section 16 of the Digital Personal Data Protection Act, 2023 (DPDP Act) and rule 15 of the DPDP Rules, 2025.',
      ],
    },
    {
      id: 'keep',
      heading: '7. How long we keep data',
      body: [
        'We erase personal data when you withdraw consent or when it is no longer needed for its purpose, whichever comes first, unless a law requires us to keep it. We also delete it if we stop operating the Platform, or if Meta or the law requires us to.',
        [
          'Account, brand profile, uploads and generated content: while your account is active; removed within 30 days of closure or a valid deletion request.',
          'Meta connections, tokens and engagement data: until you delete them, disconnect or close your account. Disconnecting deletes the access token.',
          'Backups: overwritten within 90 days of removal.',
          'Registration information: at least 180 days after account closure (IT Rules).',
          'System and security logs: at least 180 days (CERT-In directions); one year where the DPDP Rules require.',
          'Invoices and accounting records: at least 8 financial years.',
          'Complaints and legal records: until resolved, then for the limitation period.',
          'Lead Finder records: while the customer’s project is active and 30 days after.',
        ],
        'From 13 May 2027, rule 8(3) of the DPDP Rules requires personal data, traffic data and processing logs to be kept for at least one year from processing, even after a deletion request. Any such copy is kept separate, access-restricted, used only as the law permits and then erased.',
      ],
    },
    {
      id: 'security',
      heading: '8. Security',
      body: [
        'Our safeguards include: passwords hashed with Argon2id; 15-minute access tokens and rotating refresh tokens, stored hashed, in HttpOnly cookies; limits on verification code attempts and resends; encrypted Meta tokens; separation of workspaces by database row-level security and role-based access; signature checks on payment and Meta callbacks; and blocking the website scanner from private network addresses. No system is completely secure. Read more on the [[security|Data and security]] page.',
        'If a personal data breach affects you, we will tell you without delay what happened, when, the likely consequences, what we are doing, what you can do and whom to contact. We will report to the Data Protection Board of India (with a detailed report within 72 hours, or any longer period it allows), to CERT-In and to Meta as the law and Meta’s terms require.',
      ],
    },
    {
      id: 'leads',
      heading: '9. Lead Finder',
      body: [
        'Lead Finder searches business listings from OpenStreetMap, Google Maps results obtained through Serper, and Hunter. It may collect a business’s name, phone number, website, location and published email address, and gives each listing a rule-based fit score. Some listings identify a person, such as a sole proprietor.',
        `If a listing is about you, email ${email} to see, correct or remove it, or to stop it appearing in future searches. You do not need an account. We keep only what is needed to honour your choice. A customer who downloads a listing is separately responsible for how it uses it.`,
      ],
    },
    {
      id: 'cookies',
      heading: '10. Cookies and Meta Pixel',
      body: [
        'We use essential cookies and browser storage to sign you in, keep your session, protect the Platform and remember your language, theme and cookie choice. Blocking essential cookies may stop you from signing in.',
        'We also use Meta Pixel, only if you accept it. Once accepted it may run on any page, including signed-in pages. It sends Meta information such as the page visited and your device and browser details, to measure visits and advertising. Meta uses this under its Privacy Policy (https://www.facebook.com/privacy/policy/). You can change your choice at any time with “Cookie choice” at the foot of the website, and through your Meta ad preferences.',
      ],
    },
    {
      id: 'rights',
      heading: '11. Legal basis, consent and your rights',
      body: [
        'We use personal data with your consent (section 6 of the DPDP Act) or for legitimate uses the Act lists (section 7), such as data you give us voluntarily for a stated purpose and compliance with law or court orders. Until the main DPDP duties begin on 13 May 2027, section 43A of the Information Technology Act, 2000 and the 2011 Sensitive Personal Data Rules also apply. We offer the rights below now.',
        [
          'Access: a summary of your data, how we use it and who we shared it with.',
          'Correction: correct, complete or update your data.',
          'Erasure: delete your data, unless the law requires us to keep it.',
          'Withdraw consent: as easily as you gave it. This does not affect earlier use, and features that need the data will stop working.',
          'Grievance redressal: complain about how we handled your data.',
          'Nomination: name someone to exercise your rights if you die or become incapable.',
        ],
        `To use a right, email ${email}. We may verify your identity. We acknowledge within 24 hours and aim to complete requests within 30 days, and never later than the law allows (90 days at most for a grievance). If we refuse, we will explain why.`,
        'You may also manage consent through a registered Consent Manager when available. Once the relevant provisions are in force, you may complain to the Data Protection Board of India after using our grievance process. You must give authentic information and not file false or frivolous complaints or impersonate others.',
      ],
    },
    {
      id: 'ai',
      heading: '12. AI',
      body: [
        'AI output supports your marketing decisions. We do not use it to make decisions that have legal effect on you. We do not use your content to train AI models. Provider practices are described in section 5.',
      ],
    },
    {
      id: 'children',
      heading: '13. Children',
      body: [
        'The Platform is only for people aged 18 or over. We do not knowingly create accounts for children, track them or direct advertising at them. Tell us if a child has registered and we will close the account and erase the data as the law allows. A customer who uploads a child’s image or data must first obtain verifiable consent from a parent or lawful guardian; the same applies to a person with a disability who has a lawful guardian.',
      ],
    },
    {
      id: 'marketing',
      heading: '14. Marketing messages',
      body: ['We send offers and product news only if you agree separately, and you can stop them at any time. You will still receive messages about security, billing and your account.'],
    },
    {
      id: 'changes',
      heading: '15. Changes',
      body: ['We will post any new version here with its date and tell you before a material change applies. Where a new purpose needs consent, we will ask for it.'],
    },
  ],
};
