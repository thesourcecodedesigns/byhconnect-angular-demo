import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { HelpArticle, HelpCentre, HelpTopic, LegalPageId, SupportContact } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export const LEGAL_NAMES: Record<LegalPageId, string> = {
  terms: $localize`Terms of use`,
  privacy: $localize`Privacy policy`,
  about: $localize`About`,
};

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The help centre and the legal pages of the guest app. */
@Injectable({ providedIn: 'root' })
export class HelpService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly help = this.store.select('help');

  readonly topics = computed(() => this.help().topics);
  readonly articles = computed(() => this.help().articles);
  readonly contact = computed(() => this.help().contact);
  readonly pages = this.store.select('legal');

  // Answers -----------------------------------------------------------

  newArticle(topicId = this.topics()[0]?.id ?? ''): HelpArticle {
    return {
      id: '',
      topicId,
      group: this.topics().find((t) => t.id === topicId)?.groups[0] ?? '',
      question: '',
      answer: '',
      on: true,
      frequent: false,
      yes: 0,
      no: 0,
      updatedAt: '',
      updatedBy: '',
    };
  }

  articleProblem(a: HelpArticle): string | null {
    const topic = this.topics().find((t) => t.id === a.topicId);
    if (!topic?.groups.includes(a.group)) return $localize`Choose a topic and a group.`;
    if (!a.question.trim()) return $localize`Write the question.`;
    if (!a.answer.trim()) return $localize`Write the answer.`;
    return this.articles().some((x) => x.id !== a.id && same(x.question, a.question))
      ? $localize`Another answer has this question.`
      : null;
  }

  /** Votes start again when the answer changes, because they were about the old one. */
  saveArticle(a: HelpArticle): string | null {
    const problem = this.articleProblem(a);
    if (problem) return problem;
    const old = this.articles().find((x) => x.id === a.id);
    const answer = a.answer.trim();
    const next: HelpArticle = {
      ...a,
      id: a.id || newId('h'),
      question: a.question.trim(),
      answer,
      ...(old && old.answer !== answer ? { yes: 0, no: 0 } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: this.session.account()?.name ?? $localize`Unknown`,
    };
    this.change((h) => ({
      ...h,
      articles: old ? h.articles.map((x) => (x.id === a.id ? next : x)) : [...h.articles, next],
    }));
    this.log(
      $localize`${old ? $localize`Changed` : $localize`Added`}:word: the help answer “${next.question}:question:”`,
    );
    return null;
  }

  showArticle(a: HelpArticle, on: boolean): void {
    this.change((h) => ({
      ...h,
      articles: h.articles.map((x) => (x.id === a.id ? { ...x, on } : x)),
    }));
    this.log(
      $localize`${on ? $localize`Showed` : $localize`Hid`}:word: the help answer “${a.question}:question:”`,
    );
  }

  removeArticle(a: HelpArticle): void {
    this.change((h) => ({ ...h, articles: h.articles.filter((x) => x.id !== a.id) }));
    this.log($localize`Deleted the help answer “${a.question}:question:”`);
  }

  // Topics ------------------------------------------------------------

  count(topicId: string, group?: string): number {
    return this.articles().filter(
      (a) => a.topicId === topicId && (group === undefined || a.group === group),
    ).length;
  }

  topicProblem(t: HelpTopic): string | null {
    if (!t.name.trim()) return $localize`Write a name.`;
    if (this.topics().some((x) => x.id !== t.id && same(x.name, t.name)))
      return $localize`Another topic has this name.`;
    if (!t.groups.length) return $localize`Add at least one group.`;
    if (t.groups.some((g, i) => t.groups.findIndex((x) => same(x, g)) !== i))
      return $localize`Two groups have the same name.`;
    const used = this.topics()
      .find((x) => x.id === t.id)
      ?.groups.find((g) => !t.groups.includes(g) && this.count(t.id, g));
    return used ? $localize`Move the answers of “${used}:used:” to another group first.` : null;
  }

  saveTopic(t: HelpTopic): string | null {
    const problem = this.topicProblem(t);
    if (problem) return problem;
    const next = { ...t, id: t.id || newId('ht'), name: t.name.trim() };
    this.change((h) => ({
      ...h,
      topics: t.id ? h.topics.map((x) => (x.id === t.id ? next : x)) : [...h.topics, next],
    }));
    this.log(
      $localize`${t.id ? $localize`Changed` : $localize`Added`}:word: the help topic “${next.name}:name:”`,
    );
    return null;
  }

  removeTopic(t: HelpTopic): string | null {
    if (this.count(t.id)) return $localize`Move or delete the answers of this topic first.`;
    this.change((h) => ({ ...h, topics: h.topics.filter((x) => x.id !== t.id) }));
    this.log($localize`Deleted the help topic “${t.name}:name:”`);
    return null;
  }

  // Contact -----------------------------------------------------------

  contactProblem(c: SupportContact): string | null {
    if (!/^\+?[\d\s]{8,18}$/.test(c.phone.trim())) return $localize`Enter a phone number.`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()))
      return $localize`Enter an email address.`;
    return null;
  }

  saveContact(c: SupportContact): string | null {
    const problem = this.contactProblem(c);
    if (problem) return problem;
    const contact = {
      phone: c.phone.trim(),
      phoneHours: c.phoneHours.trim(),
      email: c.email.trim(),
      emailReply: c.emailReply.trim(),
    };
    this.change((h) => ({ ...h, contact }));
    this.log($localize`Changed the support phone and email`);
    return null;
  }

  // Legal pages -------------------------------------------------------

  saveDraft(id: LegalPageId, text: string): void {
    this.store.update('legal', (list) =>
      list.map((p) =>
        p.id === id ? { ...p, draft: text === p.versions.at(-1)!.text ? null : text } : p,
      ),
    );
  }

  /** Guests see it at once. Older versions are kept. */
  publish(id: LegalPageId, note: string): string | null {
    const page = this.pages().find((p) => p.id === id);
    if (!page || page.draft === null) return $localize`There is nothing new to publish.`;
    if (!page.draft.trim()) return $localize`Write the text first.`;
    if (!note.trim()) return $localize`Say what changed.`;
    const version = {
      at: new Date().toISOString(),
      by: this.session.account()?.name ?? $localize`Unknown`,
      note: note.trim(),
      text: page.draft.trim(),
    };
    this.store.update('legal', (list) =>
      list.map((p) =>
        p.id === id ? { ...p, draft: null, versions: [...p.versions, version] } : p,
      ),
    );
    this.log($localize`Published ${LEGAL_NAMES[id]}:id:: ${version.note}:note:`);
    return null;
  }

  private change(fn: (h: HelpCentre) => HelpCentre): void {
    this.store.update('help', fn);
  }

  private log(text: string): void {
    this.activity.log('help', text);
  }
}
