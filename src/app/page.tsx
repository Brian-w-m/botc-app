import Link from "next/link";
import ScriptMenu from "@/components/script/ScriptMenu";
import SavedSeatPicker from "@/components/SavedSeatPicker";

const steps = [
  "The host starts a table and shares the invite link or code.",
  "Everyone joins on their own phone and secretly checks their role.",
  "At night, check your phone to see if you have something to do.",
  "During the day, talk it over, then nominate and vote on who to execute.",
  "Repeat until one team wins.",
];

export default function Home() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <h1 className="page-title page-title--display">
              Blood on the Clocktower
            </h1>
            <ScriptMenu />
          </div>
        </div>
      </header>

      <div className="app-container app-container--narrow">
        <div className="stack">
          <SavedSeatPicker />
          <Link href="/join" className="btn btn--full">
            Join a game
          </Link>
          <Link href="/create" className="btn btn--secondary btn--full">
            Start a new table
          </Link>
        </div>
        <section className="section">
          <h2 className="section-title">How to play</h2>
          <div className="goals">
            <p>
              <strong className="goals__good">Good players</strong> use their
              abilities, information, and discussion to find the Demon. Good
              wins when the Demon dies.
            </p>
            <p>
              <strong className="goals__evil">Evil players</strong> work to keep
              the Demon safe. Evil usually wins when only two players are alive,
              including the Demon.
            </p>
          </div>
          <ol className="how-to-play">
            {steps.map((step) => (
              <li key={step}>
                <span className="how-to-play__text">{step}</span>
              </li>
            ))}
          </ol>
          <p style={{ margin: 0 }}>
            Dead players can keep talking and get one final vote, but can’t
            nominate.
          </p>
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
