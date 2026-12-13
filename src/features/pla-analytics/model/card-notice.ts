/** One notice of a card: its hover line, and the glyph's test id while it is the card's only notice. */
export interface CardNotice {
  text: string;
  testId: string;
}

/** A notice the card has only sometimes: nothing (null, false, undefined) when it has nothing to say. */
export type CardNoticeEntry = CardNotice | null | false | undefined;

/** The notices that have something to say, in their order. */
export const shownNotices = (notices: readonly CardNoticeEntry[]): CardNotice[] => notices.filter((notice): notice is CardNotice => Boolean(notice));
