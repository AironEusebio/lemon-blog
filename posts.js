// posts.js
// Sample posts for the test blog. `locked: true` means it requires
// an active subscription to read in full — everyone gets the excerpt.

module.exports = [
  {
    slug: 'welcome-to-the-archive',
    title: 'Welcome to the Archive',
    date: '2026-06-01',
    locked: false,
    excerpt: 'A short note on why this blog exists and what you\'ll find here.',
    body: `
      <p>This is a free post — anyone can read the whole thing. It exists mostly to prove that the "free preview" lane works the same as the "locked" lane, just without the paywall kicking in.</p>
      <p>If you're testing this app end to end: read this one first, then try opening a locked post while logged out, then subscribe and try again. That round trip is the whole point of the build.</p>
      <p>Everything below the fold on locked posts is real content — once you have an active subscription, it renders in full, no special tricks.</p>
    `,
  },
  {
    slug: 'the-quiet-discipline-of-editing',
    title: 'The Quiet Discipline of Editing',
    date: '2026-06-08',
    locked: true,
    excerpt: 'Editing is the part nobody asks about and the part that decides everything. Here\'s what changes once you stop thinking of it as cleanup.',
    body: `
      <p>Most people treat editing as the tax you pay after the real work is done. That framing is backwards. The cut is the work.</p>
      <p>When you trim a sentence from twenty words to nine, you're not making it smaller — you're finding out what it was actually trying to say. The extra eleven words were guesswork. The nine that remain are a decision.</p>
      <p>The same is true of a video timeline, a paragraph, or a thirty-day content calendar. The first pass is you talking to yourself. The edit is you talking to the reader.</p>
      <p>Three habits that changed how I edit:</p>
      <ul>
        <li>Read it out loud. Anything you stumble over, a reader stumbles over too.</li>
        <li>Cut the first sentence of every paragraph and see if it still works. Usually it does, and it's better.</li>
        <li>Set a hard ceiling before you start, not after. Constraints during the draft produce different (better) choices than constraints applied as cleanup.</li>
      </ul>
      <p>None of this is about being terse for its own sake. Some ideas need room. But almost nothing needs the room we instinctively give it on a first pass.</p>
    `,
  },
  {
    slug: 'why-niche-beats-broad',
    title: 'Why Niche Beats Broad (Most of the Time)',
    date: '2026-06-15',
    locked: true,
    excerpt: 'Broad audiences feel safer to build for. They almost never are. A look at what changes when you write for fifty people instead of fifty thousand.',
    body: `
      <p>There's a specific kind of fear that drives people toward broad content: the fear that narrowing the audience means shrinking the opportunity. It's an understandable fear, and it's almost always wrong.</p>
      <p>A piece written for "anyone interested in fitness" has to hedge every claim, qualify every recommendation, and ultimately say very little with confidence. A piece written for "intermediate lifters trying to break a bench press plateau without adding a fourth gym day" can be specific, opinionated, and useful in a way the broad version structurally cannot.</p>
      <p>The narrow piece will get fewer total readers. It will also convert far more of them — into subscribers, into customers, into people who trust the byline enough to click the next thing without re-evaluating from scratch.</p>
      <p>This is the actual mechanism behind "niche down" advice, which otherwise sounds like empty positioning talk. It's not about marketing theater. It's about how much real information you're able to put in a sentence once you know exactly who's reading it.</p>
    `,
  },
  {
    slug: 'a-short-note-on-consistency',
    title: 'A Short Note on Consistency',
    date: '2026-06-20',
    locked: false,
    excerpt: 'Consistency gets credited for a lot it doesn\'t deserve, and not enough credit for the one thing it actually does.',
    body: `
      <p>Consistency doesn't make mediocre work good. It makes whatever quality of work you're producing compound — for better or worse.</p>
      <p>If your content is unfocused, posting it every day for a year mostly produces a large, unfocused archive. The fix isn't more frequency. It's a clearer thesis, applied consistently second.</p>
      <p>Get the thesis right first. Then let consistency do what it's actually good at.</p>
    `,
  },
];

function getAllPosts() {
  return [...module.exports].sort((a, b) => new Date(b.date) - new Date(a.date));
}

function getPostBySlug(slug) {
  return module.exports.find((p) => p.slug === slug) || null;
}

module.exports.getAllPosts = getAllPosts;
module.exports.getPostBySlug = getPostBySlug;
