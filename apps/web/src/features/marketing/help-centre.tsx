'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Button, cn } from '@marketpilot/ui';
import { helpQuestions, helpTopics, popularSearches, type HelpTopicId } from './content/help';
import { FaqList } from './faq-list';
import { PageHero } from './page-hero';
import { Container, Marker, focusRing } from './section';

function matches(text: string, query: string) {
  const haystack = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export function HelpCentre() {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<HelpTopicId | null>(null);
  const search = query.trim();
  const found = helpQuestions.filter((x) => (search ? matches(`${x.q} ${x.a}`, search) : !topic || x.topic === topic));
  const groups = helpTopics
    .map((t) => ({ ...t, questions: found.filter((x) => x.topic === t.id) }))
    .filter((g) => g.questions.length > 0);
  const topicButtons = [{ id: null, title: 'All questions' }, ...helpTopics];

  return (
    <>
      <PageHero
        eyebrow="Help centre"
        title={
          <>
            How can we <Marker>help?</Marker>
          </>
        }
        description="Straight answers about setting up MarketPilot, connecting Instagram and Facebook, making posts, your plan and your data."
      >
        <label className="flex w-full max-w-form items-center gap-2 rounded-lg border border-line bg-surface px-3">
          <Search className="size-4 text-ink-tertiary" aria-hidden="true" />
          <span className="sr-only">Search help</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search help"
            className={`h-control-lg min-w-0 flex-1 bg-transparent text-body ${focusRing}`}
          />
        </label>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-caption text-ink-tertiary">Popular:</span>
          {popularSearches.map((popular) => (
            <Button key={popular.label} variant="secondary" size="sm" onClick={() => setQuery(popular.query)}>
              {popular.label}
            </Button>
          ))}
        </div>
      </PageHero>

      <section aria-label="Answers" className="pb-16 md:pb-24">
        <Container className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
          <nav aria-label="Topics" className="flex flex-wrap gap-2 lg:sticky lg:top-6 lg:w-aside lg:shrink-0 lg:flex-col">
            {topicButtons.map((item) => {
              const selected = !search && topic === item.id;
              return (
                <button
                  key={item.title}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setTopic(item.id);
                    setQuery('');
                  }}
                  className={cn(
                    'min-h-touch rounded-md px-3 text-left text-body font-semibold',
                    selected ? 'bg-band text-tile-white' : 'bg-surface text-ink-secondary hover:text-ink',
                    focusRing,
                  )}
                >
                  {item.title}
                </button>
              );
            })}
          </nav>
          <div className="flex min-w-0 flex-1 flex-col gap-12">
            <p role="status" className="text-label font-semibold text-ink-tertiary">
              {found.length === 0 ? 'No answers match your search.' : `${found.length} ${found.length === 1 ? 'answer' : 'answers'}`}
            </p>
            {groups.map((group) => (
              <div key={group.id} id={`help-${group.id}`} className="flex scroll-mt-4 flex-col gap-3">
                <h2 className="font-display text-display font-extrabold">{group.title}</h2>
                <p className="text-body text-ink-tertiary">{group.summary}</p>
                <FaqList questions={group.questions} />
              </div>
            ))}
            <div className="flex flex-col items-start gap-3 rounded-xl bg-subtle p-6 md:flex-row md:items-center md:justify-between">
              <span className="flex flex-col">
                <b className="text-heading">Didn’t find your answer?</b>
                <span className="text-body text-ink-secondary">Send us a screenshot and we’ll sort it out with you, in English or Hindi.</span>
              </span>
              <Button asChild>
                <Link href="/contact">Contact us</Link>
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
