import { legalCompany } from './legal-company';
import type { LegalDocument } from './legal-types';

const { name, address, email } = legalCompany;

export const terms: LegalDocument = {
  eyebrow: 'Terms of service',
  title: 'The terms for using MarketPilot',
  description: 'The agreement between you and us for using MarketPilot. Our privacy policy explains how we handle personal data.',
  effective: '25 December 2026',
  contact: { heading: '22. Contact and Grievance Officer', role: 'Grievance Officer' },
  sections: [
    {
      id: 'agreement',
      heading: '1. Agreement',
      body: [
        `1.1 MarketPilot, at https://marketing.colabplatforms.ai (the Platform), is owned and operated by ${name}, ${address} (we, us).`,
        '1.2 You accept these Terms by creating an account, where we link to them, or by using a paid Plan. This is an electronic contract under section 10A of the Information Technology Act, 2000 and the Indian Contract Act, 1872.',
        '1.3 Our [[privacy|Privacy Policy]] explains how we handle personal data. It is a notice, not a contract term.',
      ],
    },
    {
      id: 'definitions',
      heading: '2. Definitions',
      body: [
        [
          'You: the person or organisation holding the account.',
          'Connected Account: an Instagram professional account or Facebook Page you link.',
          'Customer Content: everything you or your team upload, enter or point us to.',
          'Output: content the Platform generates for you using AI.',
          'Credits: units used to pay for AI activities.',
          'Plan: your free or paid subscription.',
        ],
      ],
    },
    {
      id: 'account',
      heading: '3. Eligibility and account',
      body: [
        '3.1 You must be at least 18, competent to contract, and use the Platform for business, trade or professional purposes in India.',
        '3.2 If you act for an organisation, you confirm you have authority to bind it.',
        '3.3 Give accurate details, keep your password and verification codes secret, and tell us promptly of unauthorised use.',
        '3.4 You are responsible for your team members’ actions and must remove access when it is no longer needed.',
        '3.5 Agencies must have each client’s authority to upload its content, connect its accounts and publish for it, and remain liable to us.',
      ],
    },
    {
      id: 'service',
      heading: '4. The service',
      body: [
        '4.1 MarketPilot helps you build a brand profile, get content ideas and weekly plans, create captions, images and videos, schedule and publish to Instagram and Facebook, view analytics, study competitors, chat with an AI assistant and find business leads. Features depend on your Plan.',
        '4.2 Publishing depends on Meta’s approval and on Meta making its services available to us.',
        '4.3 Features described as coming soon or beta may change or never launch. Do not buy a Plan in reliance on them.',
        '4.4 We may change the Platform. If we remove a main paid feature during a period you have paid for, we will give 30 days’ notice where practicable.',
        '4.5 We do not guarantee followers, reach, leads, sales or ranking. Recommendations, scores and benchmarks are estimates.',
      ],
    },
    {
      id: 'publishing',
      heading: '5. Connected Accounts and publishing',
      body: [
        '5.1 By connecting an account you authorise us, as your agent for this limited purpose, to access it and publish, schedule, read and manage content only as needed for features you use. You may withdraw this by disconnecting.',
        '5.2 Content is published only after approval. An owner or administrator scheduling their own post counts as approval.',
        '5.3 If we introduce automatic publishing, it will stay off until you turn it on after a clear notice.',
        '5.4 Cancelling or undoing may not stop a post already being processed or remove copies or shares.',
      ],
    },
    {
      id: 'platforms',
      heading: '6. Meta platform rules',
      body: [
        '6.1 You must comply with the Meta Terms of Service, the Instagram Terms of Use, Meta’s Community Standards, Instagram’s Community Guidelines, Meta’s Advertising Standards where relevant, and Meta Platform Terms as they apply to your use.',
        '6.2 Meta may change its rules, limit access, reject posts or restrict accounts. We are not responsible for Meta’s decisions or outages.',
        '6.3 MarketPilot is not sponsored, endorsed or administered by Meta. Instagram and Facebook are trademarks of Meta Platforms, Inc.',
        '6.4 You may delete your Meta data under Settings, Channels, “Delete my Meta data”, as described in the [[privacy|Privacy Policy]].',
        '6.5 Scheduled posts can fail if a connection expires, a permission changes or Credits run out. Check time-critical posts yourself.',
      ],
    },
    {
      id: 'output',
      heading: '7. AI Output',
      body: [
        '7.1 AI can make mistakes and may produce material similar to that made for others. Output is not professional advice.',
        '7.2 Review all Output before use, especially prices, offers, dates, claims, translations and product images.',
        '7.3 You are the publisher and advertiser of what appears on your channels and must be able to prove every factual claim.',
        '7.4 Third-party AI providers’ usage rules may restrict what you can create.',
      ],
    },
    {
      id: 'content',
      heading: '8. Content and intellectual property',
      body: [
        '8.1 You keep your rights in Customer Content. You give us a non-exclusive, royalty-free licence to host, copy, adapt, process, transmit and publish it, in India and where our providers operate, only to provide, secure and support the Platform. It ends when the content is deleted, apart from lawful backups and records.',
        '8.2 Output created for you belongs to you once the Credits or fees are paid. To the extent we hold copyright in it, we assign it to you worldwide for its full term; the assignment does not lapse for non-use and section 19(4) of the Copyright Act, 1957 does not apply. This excludes third-party material, templates, stock items and software.',
        '8.3 We do not promise that Output is unique or protected by copyright.',
        '8.4 You confirm you have all rights and consents for Customer Content, including from anyone shown or named, and are authorised to have us analyse any website or profile you submit.',
        '8.5 We do not use Customer Content or Output to train AI models. Provider data practices are set out in the [[privacy|Privacy Policy]].',
        '8.6 We will not use your name, logo or content in our marketing without separate written consent, which you may withdraw.',
        '8.7 Use competitor insights only for market understanding. Do not copy creative work, misuse trademarks or make unprovable comparisons.',
        '8.8 We and our licensors own the Platform and the MarketPilot name. You receive a limited, non-exclusive, non-transferable right to use it. You may not copy, resell or reverse engineer it, except where the law gives a right that cannot be excluded.',
        '8.9 We may use your suggestions freely without identifying you.',
      ],
    },
    {
      id: 'use',
      heading: '9. Acceptable use',
      body: [
        '9.1 You must not host, display, upload, create, change, publish, send, store or share information that:',
        [
          'belongs to another person and that you have no right to use;',
          'is obscene, pornographic or paedophilic, invades privacy including bodily privacy, or insults or harasses on the basis of gender;',
          'is racially or ethnically objectionable, or promotes enmity between religious or caste groups with intent to incite violence;',
          'relates to or encourages money laundering, gambling or unlawful online games;',
          'harms a child;',
          'infringes a patent, trademark, copyright or other proprietary right;',
          'deceives about the origin of a message, or knowingly spreads clearly false or misleading information;',
          'impersonates another person;',
          'threatens India’s unity, integrity, defence, security, sovereignty, friendly foreign relations or public order, incites an offence, obstructs its investigation or insults another nation;',
          'contains malicious code; or',
          'breaks any law.',
        ],
        '9.2 You must not access other customers’ data, share your sign-in outside your team, bypass security, Credit or rate limits, scrape or use unauthorised bots, resell or white-label the Platform without written agreement (agencies may use it for clients), build a competing AI model or service from it, or try to defeat AI safety limits.',
        '9.3 Do not send spam. Contact people only where the law and channel allow.',
      ],
    },
    {
      id: 'media',
      heading: '10. AI-generated media and honest advertising',
      body: [
        '10.1 Never create or share synthetic content containing child sexual abuse material, non-consensual intimate imagery or sexually explicit material; false documents or records; help with explosives, arms or ammunition; or a deceptive depiction of a real person or event.',
        '10.2 Lawful synthetic images, video and audio that appear real must carry a clear and prominent AI-generated label (a spoken notice at the start of audio). The Platform does not currently add this label to exported or published media, so you must add it, and use Meta’s AI disclosure where it applies. Do not remove any label, watermark, metadata or identifier.',
        '10.3 Get written consent before using a real person’s image, voice, name or likeness, and verifiable parental or guardian consent for a child. Do not target advertising at children.',
        '10.4 AI product images must not misrepresent the product’s appearance, size, quantity, ingredients, certifications or condition.',
        '10.5 Follow the Consumer Protection Act, 2019, the 2022 misleading advertisement guidelines and the ASCI Code. No fake reviews or testimonials, false prices or offers, undisclosed paid partnerships, unlawful health claims, unprovable comparisons, unlawful use of national emblems, or advertising of banned products such as online money games, betting, tobacco, narcotics or alcohol (including surrogate advertising).',
        '10.6 Regulated sectors (including food, medicine, cosmetics, health, finance, education, real estate, legal and medical practice and political advertising) must hold the required licences and include required disclosures.',
        '10.7 Breaches may lead to immediate removal, suspension, preservation of evidence, lawful disclosure of your identity to a victim or their representative, reports to authorities and punishment under applicable law, including the Information Technology Act, 2000 and the Bharatiya Nyaya Sanhita, 2023. We will remind you of these rules at least once every three months.',
      ],
    },
    {
      id: 'payments',
      heading: '11. Plans, Credits and payment',
      body: [
        '11.1 Price, billing period, Credits and GST are shown before you pay. Prices are in Indian rupees, exclusive of GST (currently 18%), which is added at checkout. The checkout price prevails.',
        '11.2 Payments are one-time orders processed by Cashfree using the methods shown. Plans do not renew automatically; a Plan ends when the paid period ends unless you buy again.',
        '11.3 A tax invoice is issued for each payment. Provide your GSTIN before paying to claim input tax credit.',
        '11.4 How Credits are used is explained on the [[pricing|pricing page]]. Credits are not money, a wallet or a prepaid instrument and cannot be transferred or exchanged for cash.',
        '11.5 Monthly Plan Credits lapse when the 30-day period ends; if you renew or upgrade early, unused Credits carry into the new period. Top-up Credits do not expire while your account is open. The Free plan gives 20 Credits every 30 days.',
        '11.6 If an AI activity fails due to a Platform fault and produces no usable result, we restore the Credits. Disliking a result’s style does not qualify.',
        '11.7 Upgrades take effect at once on payment of the amount shown. You can move to a lower plan once the current paid period ends.',
        '11.8 Price changes apply only to future periods, with at least 30 days’ notice.',
      ],
    },
    {
      id: 'refunds',
      heading: '12. Cancellation and refunds',
      body: [
        '12.1 You may cancel at any time and keep your Plan until the paid period ends. Fees paid are non-refundable, except as set out in 12.2.',
        '12.2 We refund:',
        [
          'Duplicate or wrong charge: the duplicate or excess amount.',
          'Plan or Credits not added, and not fixed within 48 hours of your report: the full amount.',
          'Refund required by law, including for deficient service: the amount required.',
          'We stop the Platform or your Plan, or end your account without your breach: the unused part of the period and unused top-up Credits.',
          'You cancel because of a material adverse change to these Terms, or a valid objection to a new sub-processor: the unused part of the period.',
        ],
        '12.3 No refund is due for unused or partly used Plans, used or lapsed Credits, dislike of Output, marketing results, third-party platform problems, third-party charges, or accounts ended for serious breach, except where 12.2 applies.',
        `12.4 Email ${email} with your registered email, invoice number, payment date and reason, preferably within 30 days (a later request is not refused for that reason alone). We acknowledge within 48 hours, decide within 7 working days and pay approved refunds to the original method within 7 working days, with no fee. Banks may take longer. Refunds include GST to the extent the law allows adjustment.`,
      ],
    },
    {
      id: 'leads',
      heading: '13. Lead Finder',
      body: [
        '13.1 Lead Finder lists businesses from OpenStreetMap, Google Maps results via Serper, and Hunter. Records are not verified, and listed businesses have not agreed to be contacted. No minimum number of leads is promised.',
        '13.2 Use records only for your own lawful business-to-business prospecting. Do not sell, share or publish them, build a directory, use them for credit, employment or debt collection decisions, harass or profile individuals, contact people privately, send unconsented bulk or automated messages where consent is required, or remove source notices such as “© OpenStreetMap contributors”. Follow each source’s terms; OpenStreetMap data is under the Open Database License.',
        '13.3 For your outreach you are an independent Data Fiduciary and need a lawful ground, notice and a way to honour requests. Keep records secure, delete them when no longer needed, and within 7 days when we tell you of a removal request.',
        '13.4 Identify yourself, offer opt-out and act on it immediately. Calls and SMS must follow the TCCCPR, 2018, including DLT registration, templates, consent and preference checks. WhatsApp needs prior opt-in.',
        '13.5 AI email drafts are never sent automatically. We may limit Lead Finder if a source withdraws access or we receive credible complaints.',
      ],
    },
    {
      id: 'processing',
      heading: '14. Data processing terms',
      body: [
        '14.1 For personal data you give us about other people, you are the Data Fiduciary (or the processor for your client) and we are your Data Processor (or sub-processor). You must give notices, obtain consents and answer requests.',
        '14.2 The processing covers storing media, generating, publishing and analysing content and team workspaces, for your staff, models, customers, followers, commenters and business contacts (names, contacts, images, video, voice, posts, comments, profile and engagement data), for the life of your account and the deletion period.',
        '14.3 We process it only on your instructions (these Terms and your actions and settings), unless law requires otherwise. We do not sell it, use it for our own advertising or train AI on it. We restrict access, apply reasonable security safeguards, keep legally required logs and reasonably help you meet your obligations.',
        '14.4 You authorise the providers listed in the [[privacy|Privacy Policy]]. We remain responsible for them and give 15 days’ notice of new ones; you may object and cancel.',
        '14.5 Data may be processed outside India, subject to applicable restrictions. Tell us before uploading data that must stay in India.',
        '14.6 We notify you of a breach affecting your data without delay, and within 24 hours of confirming it.',
        '14.7 You may download content while your account is active. After you close it, sign in within 30 days to restore it and download your content, unless law or security risk prevents it; after that it is deleted as the Privacy Policy states.',
        '14.8 Once a year, or after a breach or regulator request, we will provide information showing compliance, and if insufficient, agree a proportionate audit on 30 days’ notice.',
      ],
    },
    {
      id: 'confidentiality',
      heading: '15. Confidentiality',
      body: [
        'Each party protects the other’s non-public business information and uses it only for this agreement, except information that is public, already known, independently developed, lawfully received or legally required to be disclosed.',
      ],
    },
    {
      id: 'termination',
      heading: '16. Suspension and termination',
      body: [
        '16.1 You may close your account at any time.',
        '16.2 We may suspend an account for suspected unlawful use or breach, security risk, overdue payment, or a requirement of a court, agency or third-party platform. Except in urgent cases or where law prevents it, we give reasons and 7 days to fix the problem. You may contest this with the Grievance Officer.',
        '16.3 We may terminate for serious, uncorrected or repeated breach, or stop the Platform on 60 days’ notice.',
        '16.4 On termination publishing stops, account connections are removed and unused Credits lapse, subject to section 12. Clauses that by nature survive continue.',
      ],
    },
    {
      id: 'liability',
      heading: '17. Warranties, indemnity and liability',
      body: [
        '17.1 We provide the Platform with reasonable skill and care. Otherwise, to the extent law allows, it is provided as available without promise of uninterrupted or error-free operation. Keep your own copies of files.',
        '17.2 If you use the Platform for business, you indemnify us against third-party claims and reasonable costs arising from your content, publications, breach of law or these Terms, or lack of client authority, except to the extent we caused them. We will notify you, let you join the defence and not bind you by settlement without consent, not to be unreasonably withheld.',
        '17.3 To the extent law allows, neither party is liable for indirect loss or loss of profit, revenue, goodwill, followers or expected savings.',
        '17.4 Our total liability in any 12-month period is limited to the higher of the fees you paid in the 12 months before the event and ₹10,000.',
        '17.5 Nothing limits liability for fraud, wilful misconduct, gross negligence, death or personal injury caused by negligence, refunds due, statutory penalties or compensation, or anything that cannot lawfully be limited.',
      ],
    },
    {
      id: 'consumer',
      heading: '18. Consumer rights',
      body: [
        'If you are a consumer under the Consumer Protection Act, 2019, nothing here removes your rights under it, including to approach a consumer commission where you live or work. Clause 17.2 does not apply to you.',
      ],
    },
    {
      id: 'complaints',
      heading: '19. Complaints and takedown',
      body: [
        '19.1 Anyone may complain, free of charge, to the Grievance Officer in section 22. Send your details and authority, a link or screenshot (or invoice number), the problem, the action sought and proof of rights. Do not send intimate images; a link or description is enough.',
        '19.2 Our time limits:',
        [
          'Acknowledgement: 24 hours.',
          'Intimate, sexual or morphed images, or artificial impersonation, reported by or for the person shown: reasonable steps to remove within 2 hours.',
          'Court order or authorised government notice: remove within 3 hours.',
          'Removal requests where the IT Rules require faster action: within 36 hours.',
          'Other complaints under the IT Rules: 7 days.',
          'Copyright complaint under the Copyright Rules, 2013: disable within 36 hours of complete notice, for up to 21 days unless a court order is received.',
          'Billing and service complaints: 1 month.',
        ],
        '19.3 We can remove content on MarketPilot, cancel scheduled posts and suspend accounts. Report content already on Instagram or Facebook to Meta too.',
        '19.4 You may appeal content decisions to the Grievance Appellate Committee (https://gac.gov.in) within 30 days, call the National Consumer Helpline on 1915, or report cybercrime at https://cybercrime.gov.in or 1930.',
      ],
    },
    {
      id: 'law',
      heading: '20. Law and disputes',
      body: [
        'The parties will try to settle disputes within 30 days of written notice, without preventing urgent court relief or shortening limitation periods. Indian law applies. Subject to section 18, courts at Mumbai, Maharashtra have exclusive jurisdiction.',
      ],
    },
    {
      id: 'changes',
      heading: '21. Changes and general',
      body: [
        '21.1 We post changes with their date and give 15 days’ notice of material changes by email or in your account, unless law requires faster action.',
        '21.2 Neither party is liable for events beyond reasonable control; this does not excuse payment already due.',
        '21.3 You may not transfer this agreement without consent. We may transfer it to a group company or business buyer with notice, without reducing your rights.',
        '21.4 Invalid clauses are severed; delay is not waiver. These Terms and any signed order form are the whole agreement, except for fraud. The English version prevails unless law says otherwise. Apart from clause 5.1, no agency or partnership is created.',
      ],
    },
  ],
};
