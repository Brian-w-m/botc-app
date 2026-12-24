import Link from "next/link";
import ScriptMenu from "@/components/script/ScriptMenu";
import SavedSeatPicker from "@/components/SavedSeatPicker";

export default function Home() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="brand">
              Nightfall
            </Link>
            <ScriptMenu />
          </div>
          <div style={{ marginTop: 28 }}>
            <p className="eyebrow">In-person social deduction</p>
            <h1 className="page-title page-title--display">Gather round</h1>
            <p className="page-subtitle">
              Play face to face while Nightfall runs the Storyteller flow on
              each player’s phone. Keep your role private, discuss together, and
              vote at the table.
            </p>
          </div>
        </div>
      </header>

      <div className="app-container app-container--narrow">
        <div className="stack">
          <Link href="/join" className="btn btn--full">
            Join a game
          </Link>
          <Link href="/create" className="btn btn--secondary btn--full">
            Start a new table
          </Link>
        </div>
        <div style={{ marginTop: 16 }}>
          <SavedSeatPicker />
        </div>
        <section className="panel" style={{ marginTop: 16 }}>
          <span className="ribbon">How to play</span>
          <h2 className="section-title">A game at your table</h2>
          <p className="section-subtitle">
            Stay together in person while Nightfall handles private roles,
            prompts, and the game’s timing on your phones.
          </p>
          <div className="divider" />
          <h3 className="section-title">Game basics</h3>
          <ul className="game-basics" style={{ marginTop: 12 }}>
            <li>
              <strong>Two hidden teams.</strong> Good players use their
              abilities, information, and discussion to find the Demon. Evil
              players work to keep the Demon safe.
            </li>
            <li>
              <strong>Different ways to win.</strong> Good wins when the Demon
              dies. Evil usually wins when only two players are alive, including
              the Demon.
            </li>
            <li>
              <strong>Death doesn’t remove you from the game.</strong> Dead
              players can keep talking and get one final vote, but can’t
              nominate.
            </li>
          </ul>
          <div className="divider" />
          <h3 className="section-title">How to play</h3>
          <ol className="how-to-play" style={{ marginTop: 14 }}>
            <li>
              <div>
                <strong>Set up the table</strong>
                <p>
                  The host starts a game, chooses a script, and shares the
                  invite link or room code with the group.
                </p>
              </div>
            </li>
            <li>
              <div>
                <strong>Check your role privately</strong>
                <p>
                  Everyone joins on their own phone. Keep your character,
                  alignment, and private information secret while you play.
                </p>
              </div>
            </li>
            <li>
              <div>
                <strong>Take turns at night</strong>
                <p>
                  Follow your private prompt. Some characters make a choice;
                  others receive information. Don’t reveal night actions while
                  they’re happening.
                </p>
              </div>
            </li>
            <li>
              <div>
                <strong>Discuss and nominate by day</strong>
                <p>
                  Share theories, truths, or bluffs. A living player can
                  nominate someone for execution; the nominator explains, then
                  the nominee can defend themselves.
                </p>
              </div>
            </li>
            <li>
              <div>
                <strong>Vote and repeat</strong>
                <p>
                  Vote as Nightfall counts around the table. The group returns
                  to night and day until a team wins. Dead players stay involved
                  and may use their one remaining vote.
                </p>
              </div>
            </li>
          </ol>
          <p className="field-help" style={{ marginTop: 16 }}>
            For the full rules, read the Blood on the Clocktower{" "}
            <a
              href="https://wiki.bloodontheclocktower.com/Rules_Explanation"
              target="_blank"
              rel="noreferrer"
            >
              rules explanation
            </a>{" "}
            and its guide to team{" "}
            <a
              href="https://wiki.bloodontheclocktower.com/Alignment"
              target="_blank"
              rel="noreferrer"
            >
              goals
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
