import Link from "next/link";
import ScriptMenu from "@/components/script/ScriptMenu";
import SavedSeatPicker from "@/components/SavedSeatPicker";

export default function Home() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <h1 className="brand">Blood on the Clocktower</h1>
            <ScriptMenu />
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
          <h2 className="ribbon">How to play</h2>
          <p style={{ margin: 0 }}>
            Good players use their abilities, information, and discussion to
            find the Demon. Evil players work to keep the Demon safe. Good wins
            when the Demon dies. Evil usually wins when only two players are
            alive, including the Demon.
          </p>
          <p style={{ margin: "12px 0 0" }}>
            Dead players can keep talking and get one final vote, but can’t
            nominate.
          </p>
          <ol className="how-to-play">
            <li>The host starts a table and shares the invite link or code.</li>
            <li>
              Everyone joins on their own phone and secretly checks their role.
            </li>
            <li>
              At night, check your phone to see if you have something to do.
            </li>
            <li>
              During the day, talk it over, then nominate and vote on who to
              execute.
            </li>
            <li>Repeat until one team wins.</li>
          </ol>
          <p className="field-help" style={{ marginTop: 16 }}>
            For the full rules, see the{" "}
            <a
              className="underline"
              href="https://wiki.bloodontheclocktower.com/Rules_Explanation"
              target="_blank"
              rel="noreferrer"
            >
              Blood on the Clocktower wiki
            </a>
            .
          </p>
        </section>
        <footer className="site-footer">
          This is an unofficial hobby project. It is not affiliated with or
          endorsed by The Pandemonium Institute.
        </footer>
      </div>
    </main>
  );
}
