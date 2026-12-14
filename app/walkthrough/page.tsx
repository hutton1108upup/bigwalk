import Link from 'next/link';
import { evidenceMetadata } from '../../components/evidence-page';
import { JsonLd } from '../../components/json-ld';
import { SiteFooter, SiteHeader } from '../../components/site';
import { site, siteSectionBySlug, walkthroughHubGuides } from '../../lib/content.mjs';

const page = siteSectionBySlug('walkthrough')!;
const walkthroughGuides = walkthroughHubGuides();
const startPaths = page.startPaths ?? [];
const progression = page.progression ?? [];
const latestSourceCheck = walkthroughGuides
  .map((guide) => guide.updated)
  .slice()
  .sort()
  .at(-1);

function firstPrerequisite(guide: (typeof walkthroughGuides)[number]) {
  const prerequisite = guide.prerequisites[0];
  if (typeof prerequisite === 'string') return prerequisite;
  return prerequisite?.text ?? 'Open the route page for its checked starting state.';
}

export const metadata = evidenceMetadata(page);

export default function WalkthroughPage() {
  const walkthroughFaqs = [
    {
      question: 'How many towers are in Big Walk and what is the best tower order?',
      answer: 'Big Walk has 5 progression towers: Red Tower (Map Room), Blue Tower (Train), Green Tower (Chairlift), Yellow Tower (Underground Tunnels), and Black Tower (Vision & Black Key). After lowering the opening Crosswalk drawbridge, you can complete the four coloured towers in any order — most groups start with Red Tower for the Map Room, then unlock Green and Blue transport before tackling Black Tower.',
    },
    {
      question: 'How many puzzles and rewards are needed to beat Big Walk 100%?',
      answer: 'Each of the four coloured towers accepts any 5 standard red puzzle rewards, Black Tower requires 6 late-game rewards for the Black Key and first ending (Big Goodbye), and 100% completion (Big Game) requires combining all 7 post-game Purple Challenge rewards with 8 unused red rewards inside the 15-slot green completion building for the Silver / White Key.',
    },
    {
      question: 'Where are the secret Tunnel Salon (Big Makeover) and hidden Rave Room?',
      answer: 'Both sit inside the underground tunnel network unlocked by the Yellow Tower key: have a partner paint your walker shiny chrome in the Tunnel Salon for Big Makeover, then follow the central side passage into the hidden Rave Room dancefloor.',
    },
  ];
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: walkthroughFaqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: page.h1,
    description: page.description,
    url: `${site.url}/walkthrough`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: walkthroughGuides.length,
      itemListElement: walkthroughGuides.map((guide, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: guide.h1,
        item: `${site.url}/${guide.slug}`,
      })),
    },
  };

  const stuckEntries = walkthroughGuides.flatMap((guide) => (
    guide.commonFailures.slice(0, 2).map((failure) => ({ guide, failure }))
  ));

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={faqJsonLd} />
      <SiteHeader active="walkthrough" />
      <main className="walkthrough-hub">
        <div className="page-shell">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <ol><li><Link href="/">Home</Link></li><li aria-current="page">{page.h1}</li></ol>
          </nav>

          <header className="walkthrough-hub__hero">
            <h1>{page.h1}</h1>
            <p>{page.description}</p>
            <dl>
              <div><dt>Available walkthroughs</dt><dd>{walkthroughGuides.length}</dd></div>
              <div><dt>Latest source check</dt><dd>{latestSourceCheck}</dd></div>
            </dl>
          </header>

          <section className="walkthrough-start" aria-labelledby="walkthrough-start-heading">
            <p className="hint-block__kicker">START WITH YOUR CURRENT SITUATION</p>
            <h2 id="walkthrough-start-heading">Where should your group start?</h2>
            <div className="walkthrough-start__grid">
              {startPaths.map((path) => (
                <Link href={path.href} key={path.label}>
                  <span>{path.label}</span>
                  <strong>{path.title}</strong>
                  <p>{path.body}</p>
                  <small>Open the matching guide <span aria-hidden="true">-&gt;</span></small>
                </Link>
              ))}
            </div>
          </section>

          <section className="walkthrough-progression" aria-labelledby="walkthrough-progression-heading">
            <p className="hint-block__kicker">SPOILER-LIGHT PROGRESSION</p>
            <h2 id="walkthrough-progression-heading">A useful route through the full game</h2>
            <p>This is a navigation aid, not one mandatory universal order. After the fixed Crosswalk opening, choose routes and clean-up tasks that match your host world.</p>
            <ol>
              {progression.map((stage, index) => (
                <li key={stage.title}>
                  <Link href={stage.href}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <div><strong>{stage.title}</strong><p>{stage.body}</p></div>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section className="route-map" aria-labelledby="route-map-heading">
            <p className="hint-block__kicker">ROUTE MAP</p>
            <h2 id="route-map-heading">Route map</h2>
            <p>This map shows the currently documented guide paths and links their sources. It is a navigation aid, not a claim that every tower must be completed in one universal order.</p>
            <div className="route-map__flow" aria-label="Current walkthrough route paths">
              <Link href="/walkthrough/crosswalk"><span>Start here</span><strong>Crosswalk opening route</strong></Link>
              <span className="route-map__connector" aria-hidden="true">-&gt;</span>
              <div className="route-map__branches">
                <Link href="/walkthrough/red-tower-map-room"><span>Tower path</span><strong>Red Tower Map Room</strong></Link>
                <Link href="/walkthrough/blue-tower-train"><span>Tower path</span><strong>Blue Tower Train</strong></Link>
                <Link href="/walkthrough/green-tower-chairlift"><span>Tower path</span><strong>Green Tower Chairlift</strong></Link>
                <Link href="/walkthrough/yellow-tower-tunnels"><span>Tower path</span><strong>Yellow Tower Tunnels</strong></Link>
              </div>
            </div>
            <div className="route-map__references" aria-label="Island reference routes">
              <Link href="/walkthrough/secret-room-big-makeover"><span>Tunnel secret</span><strong>Big Makeover Salon &amp; Rave Room</strong></Link>
              <Link href="/walkthrough/radio-channels"><span>Island reference</span><strong>All Radio Channels</strong></Link>
              <Link href="/walkthrough/true-ending"><span>100% completion</span><strong>True Ending &amp; Silver Key</strong></Link>
            </div>
          </section>

          <section className="route-overview" aria-labelledby="tower-order-heading">
            <p className="hint-block__kicker">TOWER COUNT, ORDER &amp; REWARD REQUIREMENTS</p>
            <h2 id="tower-order-heading">All 5 Big Walk Towers &amp; Recommended Order</h2>
            <p>
              After clearing the fixed 4-reward Crosswalk opening, the four coloured towers can be unlocked in any sequence.
              Use this table to pick the utility network your group wants first:
            </p>
            <div className="table-wrap">
              <table className="guide-table">
                <thead>
                  <tr>
                    <th>Recommended Stage</th>
                    <th>Tower / Hub</th>
                    <th>Rewards Needed</th>
                    <th>What It Unlocks</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">1. Mandatory start</th>
                    <td><Link href="/walkthrough/crosswalk">Opening Crosswalk</Link></td>
                    <td>4 beach red rewards</td>
                    <td>Lowers the red drawbridge (<strong>Big Walk</strong> trophy) to open the main island.</td>
                  </tr>
                  <tr>
                    <th scope="row">2. Best first tower</th>
                    <td><Link href="/walkthrough/red-tower-map-room">Red Tower</Link></td>
                    <td>Any 5 red rewards</td>
                    <td>Opens the Map Room (<strong>Big View</strong>) with Portable Map, Compass &amp; completion flags.</td>
                  </tr>
                  <tr>
                    <th scope="row">3. Fast island travel</th>
                    <td><Link href="/walkthrough/blue-tower-train">Blue Tower</Link> &amp; <Link href="/walkthrough/green-tower-chairlift">Green Tower</Link></td>
                    <td>Any 5 red rewards each</td>
                    <td>Starts the loop Train (<strong>Big Ride</strong>) and highland Chairlift (<strong>Big Sit</strong> + <strong>Big Climb</strong> peak).</td>
                  </tr>
                  <tr>
                    <th scope="row">4. Underground shortcuts</th>
                    <td><Link href="/walkthrough/yellow-tower-tunnels">Yellow Tower</Link></td>
                    <td>Any 5 red rewards</td>
                    <td>Opens the rockface tunnels (<strong>Big Tunnel</strong>), <Link href="/walkthrough/secret-room-big-makeover">Tunnel Salon (<strong>Big Makeover</strong>) &amp; Rave Room</Link>.</td>
                  </tr>
                  <tr>
                    <th scope="row">5. Main finale</th>
                    <td><Link href="/walkthrough/black-tower">Black Tower</Link></td>
                    <td>6 late-game rewards</td>
                    <td>Triggers the one-player Vision, awards the Black Key for the Wall (<strong>Big Wall</strong>) &amp; <Link href="/puzzles/black-sphere">Black Sphere (<strong>Big Goodbye</strong>)</Link>.</td>
                  </tr>
                  <tr>
                    <th scope="row">6. Post-game 100%</th>
                    <td><Link href="/walkthrough/true-ending">15-Slot Green Building</Link></td>
                    <td>7 purple + 8 unused red</td>
                    <td>Forges the Silver / White Key after <Link href="/puzzles/purple-challenges">All 7 Purple Challenges</Link> for <strong>Big Game</strong>.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="route-center" aria-labelledby="route-center-heading">
            <p className="hint-block__kicker">COMPARE CURRENT ROUTES</p>
            <h2 id="route-center-heading">Choose the route that matches your session</h2>
            <div className="route-center__grid">
              {walkthroughGuides.map((guide) => (
                <article className="route-center-card" key={guide.slug}>
                  <p className="guide-card-category">{guide.category}</p>
                  <h3><Link href={`/${guide.slug}`}>{guide.h1}</Link></h3>
                  <dl>
                    <div>
                      <dt>Prerequisite</dt>
                      <dd>{firstPrerequisite(guide)}</dd>
                    </div>
                    <div><dt>Player count</dt><dd>{guide.playerCount}</dd></div>
                    <div><dt>Unlock result</dt><dd>{guide.goal}</dd></div>
                    <div><dt>Last verified</dt><dd>{guide.updated}</dd></div>
                  </dl>
                  <Link className="route-center-card__link" href={`/${guide.slug}`}>Open this route <span aria-hidden="true">-&gt;</span></Link>
                </article>
              ))}
            </div>
          </section>

          <section className="stuck-finder" aria-labelledby="stuck-finder-heading">
            <p className="hint-block__kicker">JUMP TO A RECOVERY STEP</p>
            <h2 id="stuck-finder-heading">Where are you stuck?</h2>
            <div className="stuck-finder__grid">
              {stuckEntries.map(({ guide, failure }) => (
                <Link href={`/${guide.slug}#recovery-${guide.slug.replaceAll('/', '-')}`} key={`${guide.slug}-${failure.problem}`}>
                  <span>{guide.area}</span>
                  <strong>{failure.problem}</strong>
                  <small>Open the checked recovery guidance <span aria-hidden="true">-&gt;</span></small>
                </Link>
              ))}
            </div>
          </section>

          <section className="route-overview" aria-labelledby="walkthrough-faq-heading">
            <p className="hint-block__kicker">FREQUENTLY ASKED QUESTIONS</p>
            <h2 id="walkthrough-faq-heading">Big Walk Tower Order &amp; Full Progression FAQ</h2>
            {walkthroughFaqs.map((faq) => (
              <div key={faq.question} style={{ marginBottom: '1rem' }}>
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
