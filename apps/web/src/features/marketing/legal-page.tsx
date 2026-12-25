import { PageHero } from './page-hero';
import { RichText } from './rich-text';
import { Container } from './section';
import { legalCompany, legalUpdated } from './content/legal-company';
import type { LegalBlock, LegalDocument } from './content/legal-types';

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') return <p><RichText text={block} /></p>;
  return (
    <ul className="flex list-disc flex-col gap-2 pl-6">
      {block.map((item) => (
        <li key={item}>
          <RichText text={item} />
        </li>
      ))}
    </ul>
  );
}

function CompanyDetails({ contact }: { contact: LegalDocument['contact'] }) {
  const { name, address, email, phone } = legalCompany;
  return (
    <section id="contact" aria-labelledby="legal-contact" className="flex scroll-mt-12 flex-col gap-4">
      <h2 id="legal-contact" className="font-display text-title text-ink">
        {contact?.heading ?? 'Who to write to'}
      </h2>
      <div className="flex flex-col gap-2">
        {contact ? <p>{contact.role}</p> : null}
        <p className="font-semibold text-ink">{name}</p>
        {address ? <p>{address}</p> : null}
        <p>
          {email ? (
            <a href={`mailto:${email}`} className="rounded-sm font-semibold text-ink underline underline-offset-4">
              {email}
            </a>
          ) : (
            <RichText text="Use the [[contact|contact page]] to reach us." />
          )}
        </p>
        {contact && phone ? (
          <p>
            <a href={`tel:${phone}`} className="rounded-sm font-semibold text-ink underline underline-offset-4">
              {phone}
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <>
      <PageHero eyebrow={document.eyebrow} title={document.title} description={document.description}>
        <p className="text-label text-ink-tertiary">
          {document.effective ? `Effective date ${document.effective}` : `Last updated ${legalUpdated}`}
        </p>
      </PageHero>
      <Container className="flex flex-col gap-12 py-12 md:py-16 lg:flex-row lg:gap-16">
        <nav aria-label="On this page" className="lg:sticky lg:top-8 lg:w-1/4 lg:shrink-0 lg:self-start">
          <ol className="m-0 flex list-none flex-col gap-2 p-0 text-body text-ink-secondary">
            {document.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="rounded-sm underline-offset-4 hover:text-ink hover:underline">
                  {section.heading}
                </a>
              </li>
            ))}
            {document.contact ? (
              <li>
                <a href="#contact" className="rounded-sm underline-offset-4 hover:text-ink hover:underline">
                  {document.contact.heading}
                </a>
              </li>
            ) : null}
          </ol>
        </nav>
        <article className="flex max-w-prose flex-col gap-12 text-lead text-ink-secondary">
          {document.sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-12 flex-col gap-4">
              <h2 id={`${section.id}-title`} className="font-display text-title text-ink">
                {section.heading}
              </h2>
              {section.body.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </section>
          ))}
          <CompanyDetails contact={document.contact} />
        </article>
      </Container>
    </>
  );
}
